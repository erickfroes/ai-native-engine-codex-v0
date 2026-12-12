#!/usr/bin/env node
// Exercise the exported H09 HTML in real Chrome after copying only that HTML.
// Usage: node tools/browser-h09-smoke.mjs [--pack <path>] [--chrome <path>] [--keep]
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const defaultPackPath = path.join(repoRoot, 'scenes/v2-mini/v2-mini.game-pack.json');
const defaultChrome = process.platform === 'win32'
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : '/usr/bin/google-chrome';

function optionsFrom(argv) {
  const options = { chrome: process.env.CHROME_PATH || defaultChrome,
    packPath: defaultPackPath, keep: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--chrome' && argv[i + 1]) options.chrome = argv[++i];
    else if (argv[i] === '--pack' && argv[i + 1]) options.packPath = path.resolve(repoRoot, argv[++i]);
    else if (argv[i] === '--keep') options.keep = true;
    else throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
  }
  return options;
}

async function waitFor(read, label, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = await read();
      if (result) return result;
    } catch (error) { lastError = error; }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.id !== undefined) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        clearTimeout(pending.timer);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result ?? {});
      } else {
        for (const listener of this.listeners.get(message.method) ?? []) listener(message.params ?? {});
      }
    });
    socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) pending.reject(new Error(`CDP closed during ${pending.method}`));
      this.pending.clear();
    });
  }

  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP WebSocket timeout')), 10000);
      socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('CDP WebSocket failed')); }, { once: true });
    });
    return new CdpClient(socket);
  }

  on(method, listener) {
    this.listeners.set(method, [...(this.listeners.get(method) ?? []), listener]);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timeout`));
      }, 10000);
      this.pending.set(id, { method, resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() { this.socket.close(); }
}

async function evaluate(cdp, expression) {
  const value = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (value.exceptionDetails) throw new Error(`Browser evaluation: ${value.exceptionDetails.text}`);
  return value.result.value;
}

async function click(cdp, id) {
  const point = await evaluate(cdp, `(() => {
    const element = document.getElementById(${JSON.stringify(id)});
    if (!element) throw new Error('Missing button');
    element.scrollIntoView({block:'center'});
    const rect = element.getBoundingClientRect();
    return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
  })()`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
  }
}

async function pressRight(cdp) {
  for (const type of ['keyDown', 'keyUp']) {
    await cdp.send('Input.dispatchKeyEvent', {
      type, key: 'ArrowRight', code: 'ArrowRight',
      windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39
    });
  }
}

async function state(cdp) {
  return evaluate(cdp, `(() => ({
    ...document.body.dataset,
    status: document.getElementById('game-status').textContent,
    hudScene: document.getElementById('hud-scene').textContent,
    hudMoves: document.getElementById('hud-moves').textContent,
    menuHidden: document.getElementById('menu-panel').hidden,
    gameHidden: document.getElementById('game-panel').hidden,
    imageDraws: globalThis.__h09Images?.draws ?? 0,
    imageLoads: globalThis.__h09Images?.loads ?? 0,
    canvasPaints: globalThis.__h09Images?.paints ?? 0,
    canvasFills: globalThis.__h09Images?.fills ?? 0,
    canvasStrokes: globalThis.__h09Images?.strokes ?? 0,
    saveText: document.getElementById('save-data').value
  }))()`);
}

const imageInstrumentation = `(() => {
  const metrics = globalThis.__h09Images = { loads: 0, draws: 0, paints: 0, fills: 0, strokes: 0 };
  const NativeImage = globalThis.Image;
  globalThis.Image = function(...args) {
    const image = new NativeImage(...args);
    image.addEventListener('load', () => { metrics.loads += 1; });
    return image;
  };
  globalThis.Image.prototype = NativeImage.prototype;
  const nativeDraw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(...args) {
    metrics.draws += 1;
    return nativeDraw.apply(this, args);
  };
  const nativeFill = CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect = function(x, y, width, height) {
    if (this.canvas.id === 'game-canvas') {
      metrics.fills += 1;
      if (x === 0 && y === 0 && width === this.canvas.width && height === this.canvas.height) {
        metrics.paints += 1;
      }
    }
    return nativeFill.call(this, x, y, width, height);
  };
  const nativeStroke = CanvasRenderingContext2D.prototype.strokeRect;
  CanvasRenderingContext2D.prototype.strokeRect = function(...args) {
    if (this.canvas.id === 'game-canvas') metrics.strokes += 1;
    return nativeStroke.apply(this, args);
  };
})()`;

function rightwardRoute(pack) {
  const entry = pack.scenes.find((scene) => scene.id === pack.entrySceneId);
  const destination = pack.scenes.find((scene) => scene.id === entry?.nextSceneId);
  assert.ok(entry && destination?.goal, 'smoke requires an entry scene and final goal scene');
  const toExit = entry.exit?.x - entry.spawn.x;
  const toGoal = destination.goal.x - destination.spawn.x;
  assert.ok(Number.isInteger(toExit) && toExit > 0 && entry.exit.y === entry.spawn.y,
    'smoke supports a rightward entry route');
  assert.ok(Number.isInteger(toGoal) && toGoal > 0 && destination.goal.y === destination.spawn.y,
    'smoke supports a rightward goal route');
  return { entry, destination, toExit, toGoal };
}

async function runBrowser(cdp, url, pack) {
  const route = rightwardRoute(pack);
  const errors = [];
  const resourceFailures = [];
  const requests = [];
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    errors.push(exceptionDetails?.exception?.description ?? exceptionDetails?.text ?? 'Unknown exception');
  });
  cdp.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') errors.push(args.map((arg) => arg.value ?? arg.description).join(' '));
  });
  cdp.on('Network.loadingFailed', ({ errorText }) => {
    if (errorText !== 'net::ERR_ABORTED') resourceFailures.push(errorText);
  });
  cdp.on('Network.requestWillBeSent', ({ request }) => requests.push(request.url));
  await Promise.all([cdp.send('Page.enable'), cdp.send('Runtime.enable'), cdp.send('Network.enable')]);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: imageInstrumentation });
  await cdp.send('Page.navigate', { url });
  await waitFor(async () => {
    const current = await state(cdp);
    return current.gamePhase === 'menu' ? current : null;
  }, 'menu');
  const initial = await state(cdp);
  assert.equal(initial.menuHidden, false);
  assert.equal(initial.gameHidden, true);
  await click(cdp, 'start-game');
  const trail = await waitFor(async () => {
    const current = await state(cdp);
    return current.gamePhase === 'playing' && current.sceneId === route.entry.id
      && current.assetReady === 'true' && current.imageDraws > 0 ? current : null;
  }, 'trail and inline sprite');
  assert.equal(trail.playerX, String(route.entry.spawn.x));
  assert.ok(trail.canvasPaints >= 1, 'starting the game must paint the scene');
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal((await state(cdp)).canvasPaints, trail.canvasPaints,
    'idle game must not redraw continuously');
  for (let i = 0; i < route.toExit; i += 1) await pressRight(cdp);
  const grove = await waitFor(async () => {
    const current = await state(cdp);
    return current.sceneId === route.destination.id && current.transitions === '1' ? current : null;
  }, 'real scene transition');
  assert.equal(grove.playerX, String(route.destination.spawn.x));
  assert.equal(grove.moves, String(route.toExit));
  assert.ok(grove.canvasPaints >= trail.canvasPaints + route.toExit,
    'each entry move must paint the changed game state');
  assert.ok(Number(grove.audioCues) >= 1, 'transition gesture must trigger a Web Audio cue');
  await click(cdp, 'save-game');
  const saved = await state(cdp);
  const parsed = JSON.parse(saved.saveText);
  assert.equal(parsed.stateSnapshotVersion, 1);
  assert.equal(parsed.scene, route.destination.id);
  assert.equal(parsed.entities[0].components['game.session'].transitions, 1);

  await cdp.send('Page.reload', { ignoreCache: true });
  await waitFor(async () => (await state(cdp)).gamePhase === 'menu', 'menu after reload');
  await evaluate(cdp, `document.getElementById('save-data').value = ${JSON.stringify(saved.saveText)}`);
  await click(cdp, 'load-game');
  const loaded = await waitFor(async () => {
    const current = await state(cdp);
    return current.sceneId === route.destination.id && current.moves === String(route.toExit)
      ? current : null;
  }, 'saved grove state');
  assert.equal(loaded.playerX, String(route.destination.spawn.x));
  assert.equal(loaded.gamePhase, 'playing');
  await evaluate(cdp, `document.getElementById('save-data').value = ${JSON.stringify(
    JSON.stringify({ ...parsed, tick: 99 })
  )}`);
  await click(cdp, 'load-game');
  const rejectedLoad = await state(cdp);
  assert.match(rejectedLoad.status, /^Load failed:/);
  assert.equal(rejectedLoad.gamePhase, 'playing');
  assert.equal(rejectedLoad.sceneId, route.destination.id);
  assert.equal(rejectedLoad.moves, String(route.toExit));
  assert.equal(rejectedLoad.playerX, String(route.destination.spawn.x));
  for (let i = 0; i < route.toGoal; i += 1) await pressRight(cdp);
  const complete = await waitFor(async () => {
    const current = await state(cdp);
    return current.gamePhase === 'complete' ? current : null;
  }, 'game completion');
  assert.equal(complete.sceneId, route.destination.id);
  assert.equal(complete.playerX, String(route.destination.goal.x));
  assert.equal(complete.moves, String(route.toExit + route.toGoal));
  assert.ok(Number(complete.audioCues) >= 1, 'goal gesture must trigger a Web Audio cue');
  assert.equal(complete.hudScene, route.destination.id);
  assert.equal(complete.hudMoves, String(route.toExit + route.toGoal));
  await click(cdp, 'save-game');
  const savedComplete = JSON.parse((await state(cdp)).saveText);
  assert.equal(savedComplete.entities[0].components['game.session'].phase, 'complete');
  assert.deepEqual(errors, [], 'browser script/console errors');
  assert.deepEqual(resourceFailures, [], 'browser resource failures');
  assert.ok(requests.every((request) => request === url || request.startsWith('data:')),
    `artifact made an external request: ${JSON.stringify(requests)}`);
  return {
    initial: { phase: initial.gamePhase, menuHidden: initial.menuHidden },
    trail: { scene: trail.sceneId, spriteLoads: trail.imageLoads, spriteDraws: trail.imageDraws,
      canvasPaints: trail.canvasPaints },
    transitioned: { scene: grove.sceneId, moves: grove.moves, transitions: grove.transitions,
      audioCues: Number(grove.audioCues), canvasPaints: grove.canvasPaints },
    restored: { scene: loaded.sceneId, moves: loaded.moves, position: [loaded.playerX, loaded.playerY] },
    rejectedLoad: { status: rejectedLoad.status, scene: rejectedLoad.sceneId,
      moves: rejectedLoad.moves },
    complete: { scene: complete.sceneId, moves: complete.moves, position: [complete.playerX, complete.playerY],
      audioCues: Number(complete.audioCues), canvasPaints: complete.canvasPaints,
      canvasFills: complete.canvasFills, canvasStrokes: complete.canvasStrokes },
    pageErrors: errors, resourceFailures,
    requests: { html: requests.filter((request) => request === url).length,
      inlineAssets: requests.filter((request) => request.startsWith('data:')).length,
      external: requests.filter((request) => request !== url && !request.startsWith('data:')).length }
  };
}

async function main() {
  const options = optionsFrom(process.argv.slice(2));
  assert.ok(existsSync(options.chrome), `Chrome executable not found: ${options.chrome}`);
  const pack = JSON.parse(await readFile(options.packPath, 'utf8'));
  rightwardRoute(pack);
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'engine-h09-browser-'));
  const buildDir = path.join(tempRoot, 'build');
  const isolatedDir = path.join(tempRoot, 'isolated');
  const profilePath = path.join(tempRoot, 'chrome-profile');
  let chrome;
  let cdp;
  let chromeStderr = '';
  try {
    const { mkdir } = await import('node:fs/promises');
    await Promise.all([mkdir(buildDir), mkdir(isolatedDir)]);
    const sourceHtml = path.join(buildDir, 'game.html');
    const isolatedHtml = path.join(isolatedDir, 'game.html');
    const build = spawnSync(process.execPath, [
      cliPath, 'export-v2-game', options.packPath, '--out', sourceHtml, '--json'
    ], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    assert.equal(build.status, 0, `H09 export failed: ${build.stderr || build.error?.message}`);
    await copyFile(sourceHtml, isolatedHtml);
    const html = await readFile(isolatedHtml, 'utf8');
    assert.ok(html.includes('data:image/'), 'export must inline its image asset');
    const htmlBytes = (await stat(isolatedHtml)).size;

    chrome = spawn(options.chrome, [
      '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--remote-debugging-port=0', `--user-data-dir=${profilePath}`,
      '--window-size=1280,900', 'about:blank'
    ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    chrome.on('error', (error) => { chromeStderr += error.message; });
    chrome.stderr.on('data', (chunk) => { chromeStderr += chunk.toString(); });
    const port = await waitFor(async () => {
      const lines = (await readFile(path.join(profilePath, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/);
      return Number(lines[0]) || null;
    }, 'Chrome DevTools port');
    const [version, pages] = await Promise.all([
      fetch(`http://127.0.0.1:${port}/json/version`).then((response) => response.json()),
      fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json())
    ]);
    const page = pages.find((candidate) => candidate.type === 'page');
    assert.ok(page?.webSocketDebuggerUrl, 'Chrome did not expose a page target');
    cdp = await CdpClient.connect(page.webSocketDebuggerUrl);
    const browserResult = await runBrowser(cdp, pathToFileURL(isolatedHtml).href, pack);
    process.stdout.write(`${JSON.stringify({
      ok: true, browser: version.Browser, node: process.version,
      gameId: pack.id,
      artifact: options.keep ? isolatedHtml : 'isolated temporary HTML',
      htmlBytes, ...browserResult
    }, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.stack ?? error}\n`);
    if (chromeStderr) process.stderr.write(`Chrome stderr:\n${chromeStderr.slice(-4000)}\n`);
    process.exitCode = 1;
  } finally {
    cdp?.close();
    if (chrome?.pid) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      } else chrome.kill('SIGTERM');
    }
    if (!options.keep) {
      assert.ok(path.resolve(tempRoot).startsWith(path.resolve(os.tmpdir()) + path.sep),
        'Refusing to remove a path outside the temp directory');
      await rm(tempRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } else process.stderr.write(`H09 browser artifacts kept in ${tempRoot}\n`);
  }
}

await main();
