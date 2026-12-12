import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  loadSceneFile,
  buildRenderSnapshotV1,
  createBrowserPlayableDemoMetadataV1
} from '../src/index.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const mcpPath = path.join(repoRoot, 'tools/mcp-server/src/index.mjs');
const scenePath = path.join(repoRoot, 'scenes/codex-authoring-proof/proof.scene.json');
const prefabPath = path.join(repoRoot, 'scenes/codex-authoring-proof/prefabs/player-actor.prefab.json');
const rightIntentPath = path.join(repoRoot, 'scenes/codex-authoring-proof/input/move-right.intent.json');
const downIntentPath = path.join(repoRoot, 'scenes/codex-authoring-proof/input/move-down.intent.json');

function cli(command, ...args) {
  return spawnSync(process.execPath, [cliPath, command, ...args, '--json'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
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
      clientInfo: { name: 'codex-authoring-proof', version: '1.0.0' }
    });
    assert.equal(initialized.result.protocolVersion, '2025-06-18');
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    return await run(async (name, args) => {
      const response = await request('tools/call', { name, arguments: args });
      assert.ok(response.result, JSON.stringify(response));
      return response.result;
    });
  } finally {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }
}

test('Codex-authored prefab resolves into the blocking scene across CLI and MCP', async () => {
  const commands = [
    ['validate_prefab', 'validate-prefab', prefabPath],
    ['validate_scene_strict', 'validate-scene-strict', scenePath],
    ['inspect_prefab_usage_v2', 'inspect-prefab-usage-v2', scenePath]
  ];
  await withMcp(async (call) => {
    const preflight = await call('validate_scene', { path: scenePath });
    assert.equal(preflight.isError, false);
    assert.equal(preflight.structuredContent.valid, true);
    for (const [tool, command, target] of commands) {
      const mcp = await call(tool, { path: target });
      const result = cli(command, target);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(mcp.isError, false);
      assert.deepEqual(mcp.structuredContent, JSON.parse(result.stdout));
    }
    const usage = (await call('inspect_prefab_usage_v2', { path: scenePath })).structuredContent;
    assert.equal(usage.prefabs.length, 1);
    assert.equal(usage.prefabs[0].entityId, 'player.hero');
    assert.deepEqual(usage.prefabs[0].components.map(({ kind, source }) => [kind, source]), [
      ['transform', 'prefab'], ['visual.sprite', 'prefab'], ['collision.bounds', 'prefab']
    ]);
    assert.deepEqual(usage.prefabs[0].overrides, []);
    const right = (await call('inspect_movement_blocking', {
      path: scenePath, inputIntentPath: rightIntentPath
    })).structuredContent;
    const down = (await call('inspect_movement_blocking', {
      path: scenePath, inputIntentPath: downIntentPath
    })).structuredContent;
    assert.deepEqual(right, JSON.parse(cli('inspect-movement-blocking', scenePath,
      '--input-intent', rightIntentPath).stdout));
    assert.deepEqual(down, JSON.parse(cli('inspect-movement-blocking', scenePath,
      '--input-intent', downIntentPath).stdout));
    assert.equal(right.blocked, true);
    assert.deepEqual(right.final, right.from);
    assert.deepEqual(right.blockingEntities, ['map.room.tile.2.3']);
    assert.equal(down.blocked, false);
    assert.deepEqual(down.final, { x: 4, y: 9 });
  });

  const scene = await loadSceneFile(scenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const metadata = createBrowserPlayableDemoMetadataV1(scene, snapshot, {
    movementBlocking: true, gameplayHud: true
  });
  assert.equal(metadata.controllableEntityId, 'player.hero');
  assert.equal(metadata.stepPx, 4);
  assert.equal(metadata.movementBlocking.enabled, true);
  assert.ok(metadata.movementBlocking.controllableBounds);
  assert.ok(metadata.movementBlocking.blockers.some(({ id }) => id === 'map.room.tile.2.3'));
  const browser = cli('render-browser-demo', scenePath, '--movement-blocking', '--gameplay-hud');
  assert.equal(browser.status, 0, browser.stderr);
  assert.match(JSON.parse(browser.stdout).html, /browser-gameplay-hud-movement-blocking/);
});

test('blocking is opt-in and a missing prefab fails before browser HTML is returned', async () => {
  const blocked = cli('run-loop', scenePath, '--ticks', '1', '--movement-blocking',
    '--input-intent', rightIntentPath, '--trace');
  const free = cli('run-loop', scenePath, '--ticks', '1',
    '--input-intent', rightIntentPath, '--trace');
  assert.equal(blocked.status, 0, blocked.stderr);
  assert.equal(free.status, 0, free.stderr);
  assert.equal(JSON.parse(blocked.stdout).trace.systemsPerTick[0].systems[1].delta, 0);
  assert.equal(JSON.parse(free.stdout).trace.systemsPerTick[0].systems[1].delta, 1);

  const invalid = path.join(repoRoot, 'engine/runtime/test/fixtures/invalid_prefab_missing.scene.json');
  const strict = cli('validate-scene-strict', invalid);
  assert.equal(strict.status, 1);
  assert.equal(JSON.parse(strict.stdout).valid, false);
  const browser = cli('render-browser-demo', invalid, '--movement-blocking');
  assert.equal(browser.status, 1);
  assert.equal(browser.stdout.includes('<!DOCTYPE html>'), false);
});
