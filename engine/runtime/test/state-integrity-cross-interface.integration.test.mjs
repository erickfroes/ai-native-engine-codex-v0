import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  createInitialStateFromScene, snapshotStateV1, loadSceneFile,
  runDeterministicReplay, loadStateSnapshotSaveV1, buildWorldSnapshotMessage
} from '../src/index.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const fixture = 'engine/runtime/test/fixtures/state-integrity/special-own-keys.scene.json';

function cli(...args) {
  const result = spawnSync(process.execPath, ['engine/runtime/src/cli.mjs', ...args, '--json'], {
    cwd: repoRoot, encoding: 'utf8', timeout: 15000
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

async function mcpClient(t) {
  const child = spawn(process.execPath, ['tools/mcp-server/src/index.mjs'], {
    cwd: repoRoot, stdio: ['pipe', 'pipe', 'pipe']
  });
  const pending = new Map();
  let id = 0;
  let buffer = '';
  child.stderr.resume();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const message = JSON.parse(line);
      const entry = pending.get(message.id);
      if (entry) {
        clearTimeout(entry.timer);
        pending.delete(message.id);
        entry.resolve(message);
      }
    }
  });
  function request(method, params) {
    const requestId = ++id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(requestId); reject(new Error(`MCP timeout: ${method}`)); }, 15000);
      pending.set(requestId, { resolve, reject, timer });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params })}\n`);
    });
  }
  t.after(async () => {
    for (const entry of pending.values()) clearTimeout(entry.timer);
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
  });
  const init = await request('initialize', {
    protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'state-integrity-test', version: '1' }
  });
  assert.equal(init.result.protocolVersion, '2025-06-18');
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  return async (name, args) => {
    const response = await request('tools/call', { name, arguments: args });
    assert.equal(response.result?.isError, false, JSON.stringify(response));
    return response.result.structuredContent;
  };
}

test('special own component data survives runtime, CLI and MCP snapshots and save/load', async (t) => {
  const call = await mcpClient(t);
  assert.equal((await call('validate_scene', { path: fixture })).valid, true);
  const scene = JSON.parse(await readFile(path.join(repoRoot, fixture), 'utf8'));
  const expected = {
    stateSnapshotVersion: 1, scene: 'state-integrity', seed: 42, tick: 0,
    entities: [{ id: 'special.entity', components: Object.fromEntries(
      scene.entities[0].components.map(({ kind, ...payload }) => [kind, payload])
    ) }]
  };
  const runtime = snapshotStateV1(await createInitialStateFromScene(path.join(repoRoot, fixture), { seed: 42 }));
  assert.deepEqual(runtime, expected);
  assert.deepEqual(cli('inspect-state', fixture, '--seed', '42'), expected);
  assert.deepEqual(await call('inspect_state', { path: fixture, seed: 42 }), expected);

  const directory = await mkdtemp(path.join(repoRoot, '.tmp-state-integrity-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const cliSave = cli('save-state', fixture, '--ticks', '0', '--seed', '42', '--out', path.join(directory, 'cli'));
  const mcpLoaded = await call('load_save', { path: path.relative(repoRoot, cliSave.savePath) });
  assert.deepEqual(mcpLoaded.snapshot, expected);
  const mcpSave = await call('save_state_snapshot', {
    path: fixture, ticks: 0, seed: 42, outDir: path.relative(repoRoot, path.join(directory, 'mcp'))
  });
  assert.deepEqual(cli('load-save', mcpSave.savePath).snapshot, expected);
  assert.deepEqual((await loadStateSnapshotSaveV1(mcpSave.savePath)).snapshot, expected);
  assert.equal(cliSave.save.checksum, mcpSave.save.checksum);
});

test('replay signature and world snapshot data agree across runtime, CLI and MCP', async (t) => {
  const call = await mcpClient(t);
  const scene = await loadSceneFile(path.join(repoRoot, fixture));
  const runtime = runDeterministicReplay(scene, { ticks: 3, seed: 42 });
  assert.equal(cli('run-replay', fixture, '--ticks', '3', '--seed', '42').replaySignature, runtime.replaySignature);
  assert.equal((await call('run_replay', { path: fixture, ticks: 3, seed: 42 })).replaySignature, runtime.replaySignature);
  const world = buildWorldSnapshotMessage(scene);
  assert.deepEqual(cli('emit-world-snapshot', fixture), world);
  assert.deepEqual((await call('emit_world_snapshot', { path: fixture })).snapshot, world);
  const special = runtime.snapshot.payload.entities[0].components.find(({ kind }) => kind === 'custom.data');
  assert.equal(Object.hasOwn(special.fields, '__proto__'), true);
  assert.equal(special.fields.__proto__.integrityMarker, 'root');
});
