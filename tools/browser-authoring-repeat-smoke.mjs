#!/usr/bin/env node
// Real Chrome gate for the authored corridor; H09 has a separate smoke.
// Usage: node tools/browser-authoring-repeat-smoke.mjs [--chrome <path>] [--keep]
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  click, connectChrome, delay, evaluate, launchChrome, observePage, optionsFrom,
  press as dispatchKey, removeTempRoot, stopChrome, waitFor
} from './browser-cdp.mjs';
import {
  loadSceneFile, buildRenderSnapshotV1,
  createBrowserPlayableDemoMetadataV1, renderBrowserPlayableDemoHtmlV1
} from '../engine/runtime/src/index.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const canvasId = 'browser-playable-demo-canvas';
const cases = [
  { id: 'closed-cli', scene: 'closed', source: 'CLI', blocking: true, step: 4, blocked: true },
  { id: 'open-cli', scene: 'open', source: 'CLI', blocking: true, step: 4, blocked: false },
  { id: 'closed-default', scene: 'closed', source: 'CLI', blocking: false, step: 4, blocked: false },
  { id: 'closed-brief', scene: 'closed', source: 'runtime API', blocking: true, step: 1, blocked: true },
  { id: 'open-brief', scene: 'open', source: 'runtime API', blocking: true, step: 1, blocked: false },
  { id: 'closed-portable', scene: 'closed', source: 'CLI', portable: true, blocking: true, step: 4, blocked: true },
  { id: 'open-portable', scene: 'open', source: 'CLI', portable: true, blocking: true, step: 4, blocked: false }
];
async function press(cdp, code = 'ArrowRight') {
  const key = code === 'KeyD' ? 'd' : 'ArrowRight';
  const keyCode = code === 'KeyD' ? 68 : 39;
  await dispatchKey(cdp, code, key, keyCode);
}

// Wrap native Canvas calls for counts only; rendering and pixels remain Chrome's.
const canvasInstrumentation = `(() => {
  const metrics = globalThis.__corridorCanvas = { paints:0, fills:0, strokes:0, images:0, rects:[] };
  for (const method of ['clearRect','fillRect','strokeRect','drawImage']) {
    const native = CanvasRenderingContext2D.prototype[method];
    CanvasRenderingContext2D.prototype[method] = function(...args) {
      if (this.canvas.id === '${canvasId}') {
        if (method === 'clearRect') { metrics.paints++; metrics.rects=[]; metrics.frameImages=[]; }
        if (method === 'fillRect') { metrics.fills++; metrics.rects.push({bounds:args,fill:this.fillStyle}); }
        if (method === 'strokeRect') metrics.strokes++;
        if (method === 'drawImage') {
          metrics.images++;
          metrics.frameImages.push([args[0].src, ...args.slice(1)]);
        }
      }
      return native.apply(this,args);
    };
  }
})()`;

async function state(cdp) {
  const current = await evaluate(cdp, `(() => {
    const canvas=document.getElementById('${canvasId}');
    const text=(name)=>document.getElementById('browser-gameplay-hud-'+name).textContent;
    const match=/^x (-?\\d+), y (-?\\d+)$/.exec(text('position'));
    const x=Number(match[1]),y=Number(match[2]),context=canvas.getContext('2d');
    const pixel=(px,py)=>Array.from(context.getImageData(px,py,1,1).data);
    return {position:{x,y},entity:text('entity'),tick:Number(text('tick')),
      inputs:Number(text('inputs')),blockedMoves:Number(text('blocked-moves')),
      lastInput:text('last-input'),lastResult:text('last-result'),rendering:text('rendering'),
      blocking:text('movement-blocking'),focus:document.activeElement.id,
      width:canvas.width,height:canvas.height,metrics:globalThis.__corridorCanvas,
      playerPixel:pixel(x+2,y+4),gatePixel:pixel(14,4),backgroundPixel:pixel(20,20),
      png:canvas.toDataURL('image/png')};
  })()`);
  current.canvasSha256 = createHash('sha256').update(Buffer.from(current.png.split(',')[1], 'base64')).digest('hex');
  delete current.png;
  return current;
}

function checkCanvas(current, x, entry) {
  assert.deepEqual(current.position, { x, y: 0 });
  assert.equal(current.entity, 'player.hero');
  assert.equal(current.tick, 0);
  assert.deepEqual([current.width, current.height], [320, 180]);
  if (entry.portable) {
    assert.deepEqual(current.metrics.frameImages, [
      [entry.gateSrc, 8, 0, 8, 8],
      [entry.playerSrc, x, 0, 8, 8]
    ]);
    assert.deepEqual(current.metrics.rects, []);
    return;
  }
  assert.deepEqual(current.metrics.rects, [
    { bounds: [8, 0, 8, 8], fill: '#201a13' },
    { bounds: [x, 0, 8, 8], fill: '#b74f2a' }
  ]);
  assert.equal(current.metrics.images, 0);
  assert.equal(current.metrics.fills, current.metrics.paints * 2);
  assert.equal(current.metrics.strokes, current.metrics.paints * 2);
  assert.deepEqual(current.playerPixel, [183, 79, 42, 255]);
  assert.deepEqual(current.gatePixel, [32, 26, 19, 255]);
  assert.deepEqual(current.backgroundPixel, [0, 0, 0, 0]);
}

function checkMove(current, entry, code) {
  checkCanvas(current, entry.blocked ? 0 : entry.step, entry);
  assert.equal(current.inputs, entry.blocked ? 0 : 1);
  assert.equal(current.blockedMoves, entry.blocked ? 1 : 0);
  assert.equal(current.lastResult, entry.blocked ? 'blocked' : 'moved');
  assert.equal(current.lastInput, code);
  assert.equal(current.focus, canvasId);
}

async function runCase(cdp, entry, artifactPath, observation) {
  const url = pathToFileURL(artifactPath).href;
  await cdp.send('Page.navigate', { url });
  await waitFor(() => evaluate(cdp, `location.href===${JSON.stringify(url)}
    && document.readyState==='complete' && !!document.getElementById('browser-gameplay-hud-position')
    && JSON.parse(document.getElementById('browser-playable-demo-data').textContent).renderSnapshot.scene
      ===${JSON.stringify(`codex-authoring-repeat-${entry.scene}`)}`), entry.id);
  const payload = await evaluate(cdp, `JSON.parse(document.getElementById('browser-playable-demo-data').textContent)`);
  assert.equal(payload.metadata.stepPx, entry.step);
  assert.equal(payload.metadata.movementBlocking?.enabled === true, entry.blocking);
  if (!entry.blocking) assert.equal(Object.hasOwn(payload.metadata, 'movementBlocking'), false);
  const kind = entry.portable ? 'sprite' : 'rect';
  assert.deepEqual(payload.renderSnapshot.drawCalls.map(call => call.kind), [kind, kind]);
  if (entry.portable) {
    assert.ok(payload.renderSnapshot.drawCalls.every(call => call.assetSrc.startsWith('data:image/png;base64,')));
    const imageSource = async file => 'data:image/png;base64,' +
      (await readFile(path.join(repoRoot, 'fixtures/assets/images', file))).toString('base64');
    entry = { ...entry, gateSrc: await imageSource('camera-icon.png'), playerSrc: await imageSource('player.png') };
    await waitFor(() => evaluate(cdp, 'globalThis.__corridorCanvas.frameImages?.length === 2'), 'both sprites');
  }
  await click(cdp, canvasId);
  const initial = await state(cdp);
  checkCanvas(initial, 0, entry);
  assert.equal(initial.blocking, entry.blocking ? 'enabled' : 'disabled');
  assert.equal(initial.lastResult, 'idle');
  assert.equal(initial.focus, canvasId);
  await press(cdp);
  const moved = await state(cdp);
  checkMove(moved, entry, 'ArrowRight');
  if (entry.portable) {
    await click(cdp, 'browser-playable-demo-export-state');
    await click(cdp, 'browser-playable-demo-reset');
    assert.equal((await state(cdp)).lastResult, 'reset');
    await click(cdp, 'browser-playable-demo-import-state');
    assert.equal(await evaluate(cdp, "document.getElementById('browser-playable-demo-save-load-status').textContent"),
      'Local state imported.');
    const restored = await state(cdp);
    checkMove(restored, entry, 'ArrowRight');
    assert.equal(restored.canvasSha256, moved.canvasSha256);
  }
  if (entry.blocked) assert.equal(moved.canvasSha256, initial.canvasSha256);
  else assert.notEqual(moved.canvasSha256, initial.canvasSha256);
  const screenshot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(artifactPath.replace(/\.html$/, '.png'), Buffer.from(screenshot.data, 'base64'));

  await click(cdp, 'browser-playable-demo-reset');
  const reset = await state(cdp);
  checkCanvas(reset, 0, entry);
  assert.equal(reset.canvasSha256, initial.canvasSha256);
  assert.equal(reset.inputs, 0);
  assert.equal(reset.blockedMoves, 0);
  assert.equal(reset.lastInput, 'none');
  assert.equal(reset.lastResult, 'reset');
  assert.equal(reset.focus, canvasId);

  await click(cdp, 'browser-playable-demo-pause');
  const paused = await state(cdp);
  assert.equal(paused.rendering, 'paused');
  assert.equal(paused.focus, 'browser-playable-demo-pause');
  await delay(200);
  assert.equal((await state(cdp)).metrics.paints, paused.metrics.paints, 'paused RAF must stay idle');
  await press(cdp);
  const unfocused = await state(cdp);
  assert.deepEqual(unfocused, paused, 'keyboard on the pause button must not reach canvas');
  await click(cdp, canvasId);
  await press(cdp, 'KeyD');
  const wasd = await state(cdp);
  checkMove(wasd, entry, 'KeyD');
  assert.equal(wasd.rendering, 'paused');
  assert.equal(wasd.metrics.paints, paused.metrics.paints + 1, 'paused input still paints once');
  assert.equal(wasd.canvasSha256, moved.canvasSha256);
  await click(cdp, 'browser-playable-demo-reset');
  const pausedReset = await state(cdp);
  checkCanvas(pausedReset, 0, entry);
  assert.equal(pausedReset.rendering, 'paused');
  assert.equal(pausedReset.metrics.paints, wasd.metrics.paints + 1);
  await click(cdp, 'browser-playable-demo-pause');
  await waitFor(async () => (await state(cdp)).metrics.paints > pausedReset.metrics.paints + 1, 'resumed RAF');
  assert.equal((await state(cdp)).rendering, 'running');
  assert.deepEqual(observation.errors, [], `${entry.id}: page/console errors`);
  assert.deepEqual(observation.failures, [], `${entry.id}: resource failures`);
  assert.ok(observation.requests.includes(url), 'navigation request must be observed');
  const inlineImages = new Set(payload.renderSnapshot.drawCalls.map(call => call.assetSrc).filter(src => src?.startsWith('data:image/png;base64,')));
  assert.ok(observation.requests.every((request) => request === url || inlineImages.has(request)),
    `${entry.id}: unexpected requests ${JSON.stringify(observation.requests)}`);
  return { ...entry, htmlBytes: Buffer.byteLength(await readFile(artifactPath)),
    initial, afterArrowRight: moved, reset, afterPausedKeyD: wasd,
    focusIsolation: true, pauseResume: true, pausedRedrawsPerInput: 1,
    errors: observation.errors, resourceFailures: observation.failures,
    requests: { document: observation.requests.filter(request => request === url).length,
      inline: observation.requests.filter(request => inlineImages.has(request)).length, external: 0 } };
}

async function main() {
  const options = optionsFrom(process.argv.slice(2));
  assert.ok(existsSync(options.chrome), `Chrome executable not found: ${options.chrome}`);
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'engine-authoring-browser-'));
  const profilePath = path.join(tempRoot, 'chrome-profile');
  let chrome, cdp, activeObservation;
  try {
    for (const entry of cases) {
      const scenePath = path.join(repoRoot, 'scenes/codex-authoring-repeat', `${entry.scene}.scene.json`);
      const outPath = path.join(tempRoot, `${entry.id}.html`);
      if (entry.source === 'CLI') {
        const command = entry.portable ? 'export-portable-html-game' : 'render-browser-demo';
        const result = spawnSync(process.execPath, [cliPath, command, scenePath,
          ...(entry.portable ? ['--asset-manifest', './fixtures/assets/corridor.asset-manifest.json', '--playable-save-load'] : []),
          ...(entry.blocking ? ['--movement-blocking'] : []), '--gameplay-hud', '--out', outPath, '--json'
        ], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 15000 });
        assert.equal(result.status, 0, `demo generation: ${result.stderr || result.error?.message}`);
      } else {
        const scene = await loadSceneFile(scenePath);
        const renderSnapshot = await buildRenderSnapshotV1(scene);
        const metadata = createBrowserPlayableDemoMetadataV1(scene, renderSnapshot, {
          stepPx: entry.step, movementBlocking: true, gameplayHud: true
        });
        await writeFile(outPath, renderBrowserPlayableDemoHtmlV1({ title: entry.id, renderSnapshot, metadata }));
      }
    }
    chrome = launchChrome(options.chrome, profilePath);
    const connection = await connectChrome(profilePath);
    cdp = connection.cdp;
    const { version } = connection;
    observePage(cdp, () => activeObservation);
    await Promise.all([cdp.send('Page.enable'), cdp.send('Runtime.enable'), cdp.send('Network.enable')]);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: canvasInstrumentation });
    const results = [];
    for (const entry of cases) {
      activeObservation = { errors: [], failures: [], requests: [] };
      results.push(await runCase(cdp, entry, path.join(tempRoot, `${entry.id}.html`), activeObservation));
    }
    assert.equal(results[0].initial.canvasSha256, results[1].initial.canvasSha256,
      'solid override must preserve initial pixels');
    const portable = results.filter(result => result.portable);
    assert.equal(portable[0].initial.canvasSha256, portable[1].initial.canvasSha256);
    const report = { ok: true, browser: version.Browser, node: process.version,
      platform: `${process.platform}/${process.arch}`, surface: 'isolated headless Chrome / CDP / file://',
      artifacts: options.keep ? tempRoot : 'isolated temporary HTML/screenshots (removed after run)', results };
    await writeFile(path.join(tempRoot, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.stack ?? error}\n${(chrome?.stderr ?? '').slice(-4000)}\n`);
    process.exitCode = 1;
  } finally {
    stopChrome(cdp, chrome?.process);
    if (!options.keep) {
      await removeTempRoot(tempRoot);
    } else process.stderr.write(`Corridor browser artifacts kept in ${tempRoot}\n`);
  }
}

await main();
