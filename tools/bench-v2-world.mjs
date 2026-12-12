import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scaleWorld } from '../engine/runtime/test/helpers/scaleWorld.mjs';
import { runStateProcessor } from '../engine/runtime/src/state/state-processor-registry-v1.mjs';
import { snapshotStateV1 } from '../engine/runtime/src/state/state-model-v1.mjs';
import { saveStateSnapshotV1, loadStateSnapshotSaveV1 } from '../engine/runtime/src/save/state-snapshot-save.mjs';
import { launchChrome, connectChrome, optionsFrom, evaluate, waitFor, delay, stopChrome, removeTempRoot } from './browser-cdp.mjs';

function p95(values) {
  return values.sort((first, second) => first - second)[Math.ceil(values.length * .95) - 1];
}

function animate(world, integrate, sprite) {
  const display = document.querySelector('canvas').getContext('2d');
  display.imageSmoothingEnabled = false;
  const intervals = [];
  let previous;
  function frame(now) {
    if (previous !== undefined) intervals.push(now - previous);
    previous = now;
    world.tick++;
    const { mutatedEntities } = integrate(world, 'movement.integrate');
    if (mutatedEntities.length !== world.entities.length) throw Error('Missing updates');
    display.clearRect(0, 0, 960, 540);
    for (const [index, entity] of world.entities.entries()) {
      const position = entity.components.transform.fields;
      display.drawImage(sprite, (position.x * 17) % 936, ((position.y + index * 47) % 516 + 516) % 516, 24, 24);
    }
    globalThis.sample = { tick: world.tick, intervals, first: world.entities[0].components.transform.fields };
    if (!globalThis.stopped) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const root = await mkdtemp(join(tmpdir(), 'engine-world-load-'));
let chrome, client;
try {
  const processor = await readFile(new URL('../engine/runtime/src/state/state-processor-registry-v1.mjs', import.meta.url), 'utf8');
  const art = await readFile(new URL('../games/correio-da-lua/art.mjs', import.meta.url), 'utf8');
  chrome = launchChrome(optionsFrom(process.argv.slice(2)).chrome, join(root, 'profile'));
  const connection = await connectChrome(join(root, 'profile'));
  client = connection.cdp;
  const results = [];
  for (const count of [100, 500]) {
    const world = scaleWorld(count);
    const file = join(root, count + '.html');
    await writeFile(file, '<canvas width="960" height="540"></canvas><script type="module">\n' +
      processor + '\n' + art + '\n(' + animate.toString() + ')(' + JSON.stringify(world) +
      ', runStateProcessor, makeArt().get("fox"));<\/script>');
    const url = pathToFileURL(file).href;
    await client.send('Page.navigate', { url });
    await waitFor(() => evaluate(client, 'location.href===' + JSON.stringify(url) + ' && globalThis.sample?.tick > 10'), 'animation');
    const latencies = [];
    for (let round = 0; round < 30; round++) {
      await delay(2000);
      const tick = await evaluate(client, 'sample.tick');
      while (world.tick < tick) {
        world.tick++;
        runStateProcessor(world, 'movement.integrate');
      }
      const start = performance.now();
      const snapshot = snapshotStateV1(world);
      const saved = await saveStateSnapshotV1({ snapshot, contentVersion: 1, outDir: root });
      const loaded = await loadStateSnapshotSaveV1(saved.savePath);
      latencies.push(performance.now() - start);
      assert.deepEqual(loaded.snapshot, snapshot);
    }
    const { tick, intervals, first } = await evaluate(client, '(globalThis.stopped=true, sample)');
    assert.deepEqual(first, { x: tick * 2, y: tick * 3 });
    assert.ok(intervals.reduce((sum, delta) => sum + delta, 0) >= 60000);
    const result = { count, tick, p95FrameMs: p95(intervals), p95SaveLoadMs: p95(latencies) };
    results.push(result);
    console.log(JSON.stringify({ browser: connection.version.Browser, ...result }));
  }
  assert.ok(results.every(result => result.p95FrameMs <= 33.4 && result.p95SaveLoadMs <= 100));
} finally {
  stopChrome(client, chrome?.process);
  await removeTempRoot(root);
}
