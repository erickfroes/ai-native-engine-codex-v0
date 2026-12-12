import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import {
  loadSceneFile,
  buildMovementBlockingReportV1,
  buildRenderSnapshotV1,
  createBrowserPlayableDemoMetadataV1
} from '../src/index.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const mcpPath = path.join(repoRoot, 'tools/mcp-server/src/index.mjs');
const fixtureDir = path.join(repoRoot, 'scenes/codex-authoring-repeat');
const prefabPath = path.join(fixtureDir, 'prefabs/corridor-gate.prefab.json');
const intentPath = path.join(fixtureDir, 'input/move-right.intent.json');
const cases = [
  { name: 'closed', blocked: true, delta: 0, overrides: [] },
  { name: 'open', blocked: false, delta: 1, overrides: ['collision.bounds'] }
];

function scenePath(name) {
  return path.join(fixtureDir, `${name}.scene.json`);
}

function cli(command, ...args) {
  const result = spawnSync(process.execPath, [cliPath, command, ...args, '--json'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, `${command}: ${result.stderr || result.stdout}`);
  return JSON.parse(result.stdout);
}

async function withMcp(run) {
  const child = spawn(process.execPath, [mcpPath], {
    cwd: repoRoot,
    stdio: ['pipe', 'pipe', 'pipe']
  });
  child.stderr.resume();
  let buffer = '';
  let nextId = 1;
  const pending = new Map();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const message = JSON.parse(line);
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    }
  });
  function request(method, params) {
    const id = nextId++;
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    return new Promise((resolve) => pending.set(id, resolve));
  }
  try {
    const initialized = await request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'codex-authoring-repeat', version: '1.0.0' }
    });
    assert.equal(initialized.result.protocolVersion, '2025-06-18');
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    return await run(async (name, args) => {
      const response = await request('tools/call', { name, arguments: args });
      assert.ok(response.result, JSON.stringify(response));
      assert.equal(response.result.isError, false, JSON.stringify(response.result));
      return response.result.structuredContent;
    });
  } finally {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }
}

test('a second Codex prefab brief changes blocking only through an authored override', async () => {
  const closedDocument = JSON.parse(await readFile(scenePath('closed'), 'utf8'));
  const openDocument = JSON.parse(await readFile(scenePath('open'), 'utf8'));
  assert.deepEqual(openDocument.entities[0], closedDocument.entities[0]);
  assert.deepEqual(openDocument.entities[1].components, [{
    kind: 'collision.bounds',
    version: 1,
    replicated: false,
    fields: { width: 8, height: 8, solid: false }
  }]);
  const withoutOverride = structuredClone(openDocument);
  withoutOverride.metadata.name = closedDocument.metadata.name;
  delete withoutOverride.entities[1].components;
  assert.deepEqual(withoutOverride, closedDocument);

  await withMcp(async (call) => {
    const prefab = await call('validate_prefab', { path: prefabPath });
    assert.equal(prefab.ok, true);
    assert.deepEqual(prefab, cli('validate-prefab', prefabPath));

    for (const entry of cases) {
      const scene = scenePath(entry.name);
      const preflight = await call('validate_scene', { path: scene });
      assert.equal(preflight.valid, true);
      assert.deepEqual(preflight, cli('validate-scene', scene));

      const strict = await call('validate_scene_strict', { path: scene });
      assert.equal(strict.valid, true);
      assert.deepEqual(strict, cli('validate-scene-strict', scene));

      const usage = await call('inspect_prefab_usage_v2', { path: scene });
      assert.deepEqual(usage, cli('inspect-prefab-usage-v2', scene));
      assert.equal(usage.prefabs.length, 1);
      assert.equal(usage.prefabs[0].entityId, 'gate.corridor');
      assert.deepEqual(usage.prefabs[0].components.map(({ source }) => source),
        entry.blocked ? ['prefab', 'prefab', 'prefab'] : ['prefab', 'prefab', 'entity']);
      assert.deepEqual(usage.prefabs[0].overriddenComponents, entry.overrides);

      const blocking = await call('inspect_movement_blocking', {
        path: scene,
        inputIntentPath: intentPath
      });
      assert.deepEqual(blocking, cli('inspect-movement-blocking', scene,
        '--input-intent', intentPath));
      assert.equal(blocking.blocked, entry.blocked);
      assert.deepEqual(blocking.from, { x: 0, y: 0 });
      assert.deepEqual(blocking.candidate, { x: 1, y: 0 });
      assert.deepEqual(blocking.final, { x: entry.delta, y: 0 });
      assert.deepEqual(blocking.blockingEntities,
        entry.blocked ? ['gate.corridor'] : []);
    }
  });
});

test('removing the open-scene override restores blocking in the consumer', async () => {
  for (const entry of cases) {
    const scene = scenePath(entry.name);
    const loop = cli('run-loop', scene, '--ticks', '1', '--movement-blocking',
      '--input-intent', intentPath, '--trace');
    assert.equal(loop.trace.systemsPerTick[0].systems[1].delta, entry.delta);

    const resolved = await loadSceneFile(scene);
    const snapshot = await buildRenderSnapshotV1(resolved);
    const metadata = createBrowserPlayableDemoMetadataV1(resolved, snapshot, {
      movementBlocking: true
    });
    assert.equal(metadata.controllableEntityId, 'player.hero');
    assert.equal(metadata.movementBlocking.enabled, true);
    assert.equal(metadata.movementBlocking.blockers.some(({ id }) => id === 'gate.corridor'),
      entry.blocked);

    const browser = cli('render-browser-demo', scene, '--movement-blocking');
    assert.match(browser.html, /<!DOCTYPE html>/i);
    assert.match(browser.html, /gate\.corridor/);
  }

  const openDocument = JSON.parse(await readFile(scenePath('open'), 'utf8'));
  delete openDocument.entities[1].components;
  const removedOverridePath = path.join(fixtureDir,
    `open-without-override-${randomUUID()}.scene.json`);
  try {
    await writeFile(removedOverridePath, JSON.stringify(openDocument), 'utf8');
    const inputIntent = JSON.parse(await readFile(intentPath, 'utf8'));
    const restored = await buildMovementBlockingReportV1(removedOverridePath, { inputIntent });
    assert.equal(restored.blocked, true);
    assert.deepEqual(restored.final, { x: 0, y: 0 });
    assert.deepEqual(restored.blockingEntities, ['gate.corridor']);
  } finally {
    await unlink(removedOverridePath).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
});
