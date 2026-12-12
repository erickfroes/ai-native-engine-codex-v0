import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { exportPortableV2GameV1, runV2GameFlowV1 } from '../src/index.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const mcpPath = path.join(repoRoot, 'tools/mcp-server/src/index.mjs');
const packPath = path.join(repoRoot, 'scenes/v2-mini/v2-mini.game-pack.json');
const actions = [
  { type: 'start' },
  { type: 'move', dx: 1, dy: 0 },
  { type: 'move', dx: 1, dy: 0 },
  { type: 'move', dx: 1, dy: 0 },
  { type: 'move', dx: 1, dy: 0 },
  { type: 'move', dx: 1, dy: 0 }
];

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], { cwd: repoRoot, encoding: 'utf8' });
}

function createMcpClient() {
  const child = spawn(process.execPath, [mcpPath], { cwd: repoRoot, stdio: ['pipe', 'pipe', 'pipe'] });
  child.stderr.resume();
  const pending = new Map();
  let nextId = 1;
  let buffer = '';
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
  async function initialize() {
    const response = await request('initialize', {
      protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'h09-test', version: '1.0.0' }
    });
    assert.equal(response.result.protocolVersion, '2025-06-18');
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  }
  async function close() {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }
  return { request, initialize, close };
}

test('H09 flow, canonical save and standalone export align across runtime, CLI and MCP', async () => {
  const tempDir = await mkdtemp(path.join(repoRoot, '.h09-cross-'));
  const mcp = createMcpClient();
  try {
    await mcp.initialize();
    for (const scene of ['trail', 'grove']) {
      const response = await mcp.request('tools/call', {
        name: 'validate_scene', arguments: { path: `scenes/v2-mini/${scene}.scene.json` }
      });
      assert.equal(response.result.isError, false, `${scene} MCP scene validation`);
      assert.equal(response.result.structuredContent.valid, true);
    }

    const actionsPath = path.join(tempDir, 'actions.json');
    const saveOutDir = path.join(tempDir, 'save');
    await writeFile(actionsPath, JSON.stringify(actions), 'utf8');
    const runtime = await runV2GameFlowV1(packPath, actions, { saveOutDir });
    assert.equal(runtime.states.at(-1).phase, 'complete');
    assert.equal(runtime.states.at(-1).sceneId, 'grove');
    assert.equal(runtime.states.at(-1).transitions, 1);
    assert.deepEqual(runtime.restored, runtime.states.at(-1));

    const cli = runCli(['run-v2-game', packPath, '--actions', actionsPath, '--save-out', saveOutDir, '--json']);
    assert.equal(cli.status, 0, cli.stderr);
    assert.deepEqual(JSON.parse(cli.stdout), runtime);
    const mcpFlow = await mcp.request('tools/call', {
      name: 'run_v2_game', arguments: { path: packPath, actions, saveOutDir }
    });
    assert.equal(mcpFlow.result.isError, false, mcpFlow.result.content?.[0]?.text);
    assert.deepEqual(mcpFlow.result.structuredContent, runtime);

    const runtimeExport = await exportPortableV2GameV1(packPath, path.join(tempDir, 'runtime.html'));
    const cliExport = runCli(['export-v2-game', packPath, '--out', path.join(tempDir, 'cli.html'), '--json']);
    assert.equal(cliExport.status, 0, cliExport.stderr);
    const cliReport = JSON.parse(cliExport.stdout);
    const mcpExport = await mcp.request('tools/call', {
      name: 'export_v2_game', arguments: { path: packPath, outputPath: path.join(tempDir, 'mcp.html') }
    });
    assert.equal(mcpExport.result.isError, false, mcpExport.result.content?.[0]?.text);
    const mcpReport = mcpExport.result.structuredContent;
    for (const report of [cliReport, mcpReport]) {
      assert.equal(report.htmlHash, runtimeExport.htmlHash);
      assert.equal(report.sizeBytes, runtimeExport.sizeBytes);
      assert.deepEqual(report.scenes, runtimeExport.scenes);
      assert.equal(report.embeddedAssetCount, runtimeExport.embeddedAssetCount);
    }
    assert.equal(await readFile(cliReport.outputPath, 'utf8'), await readFile(runtimeExport.outputPath, 'utf8'));
    assert.equal(await readFile(mcpReport.outputPath, 'utf8'), await readFile(runtimeExport.outputPath, 'utf8'));
  } finally {
    await mcp.close();
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('H09 MCP catalog rejects malformed actions before dispatch', async () => {
  const mcp = createMcpClient();
  try {
    await mcp.initialize();
    const response = await mcp.request('tools/call', {
      name: 'run_v2_game', arguments: { path: packPath, actions: [{ type: 'move', dx: '1', dy: 0 }] }
    });
    assert.equal(response.result.isError, true);
    assert.equal(response.result.structuredContent.errorName, 'ToolInputError');
  } finally {
    await mcp.close();
  }
});

test('H09 pack marker mismatches fail consistently before flow and export across runtime, CLI and MCP', async (t) => {
  const tempDir = await mkdtemp(path.join(repoRoot, '.h09-marker-cross-'));
  t.after(async () => {
    assert.ok(path.resolve(tempDir).startsWith(repoRoot + path.sep));
    await rm(tempDir, { recursive: true, force: true });
  });
  const mcp = createMcpClient();
  try {
    await mcp.initialize();
    const cases = [
      {
        name: 'goal moved without its marker', sceneId: 'grove', markerId: 'goal.lantern',
        mutate: ({ pack }) => { pack.scenes[1].goal.x = 3; }
      },
      {
        name: 'exit moved without its marker', sceneId: 'trail', markerId: 'gate.grove',
        mutate: ({ pack }) => { pack.scenes[0].exit.x = 4; }
      },
      {
        name: 'goal marker missing', sceneId: 'grove', markerId: 'goal.lantern',
        mutate: ({ grove }) => { grove.entities = grove.entities.filter(({ id }) => id !== 'goal.lantern'); }
      },
      {
        name: 'exit marker missing', sceneId: 'trail', markerId: 'gate.grove',
        mutate: ({ trail }) => { trail.entities = trail.entities.filter(({ id }) => id !== 'gate.grove'); }
      },
      {
        name: 'goal marker transform missing', sceneId: 'grove', markerId: 'goal.lantern',
        mutate: ({ grove }) => {
          const sprite = grove.entities.find(({ id }) => id === 'player.hero').components.find(({ kind }) => kind === 'visual.sprite');
          grove.entities.find(({ id }) => id === 'goal.lantern').components = [structuredClone(sprite)];
        }
      },
      {
        name: 'goal marker transform has fractional pixels', sceneId: 'grove', markerId: 'goal.lantern',
        mutate: ({ grove }) => {
          grove.entities.find(({ id }) => id === 'goal.lantern').components[0].fields.x = 64.5;
        }
      },
      {
        name: 'camera viewport origin moves the visual marker', sceneId: 'trail',
        mutate: ({ trail }) => {
          trail.entities.find(({ id }) => id === 'camera.main').components[0].fields.x = 32;
        }
      }
    ];
    for (const [index, entry] of cases.entries()) {
      await t.test(entry.name, async () => {
        const caseDir = path.join(tempDir, String(index));
        await cp(path.dirname(packPath), caseDir, { recursive: true });
        const casePackPath = path.join(caseDir, 'v2-mini.game-pack.json');
        const files = {
          pack: JSON.parse(await readFile(casePackPath, 'utf8')),
          trail: JSON.parse(await readFile(path.join(caseDir, 'trail.scene.json'), 'utf8')),
          grove: JSON.parse(await readFile(path.join(caseDir, 'grove.scene.json'), 'utf8'))
        };
        entry.mutate(files);
        await Promise.all(Object.entries(files).map(([key, value]) => writeFile(
          path.join(caseDir, key === 'pack' ? 'v2-mini.game-pack.json' : `${key}.scene.json`),
          JSON.stringify(value), 'utf8'
        )));
        const markerError = entry.markerId
          ? new RegExp(`V2 game pack:.*scene ${entry.sceneId}.*${entry.markerId.replace('.', '\\.')}`, 'i')
          : /V2 game pack:.*scene trail.*camera\.viewport.*origin/i;
        for (const operation of [
          () => runV2GameFlowV1(casePackPath, actions),
          () => exportPortableV2GameV1(casePackPath, path.join(caseDir, 'runtime.html'))
        ]) {
          await assert.rejects(operation(), markerError);
        }
        for (const args of [
          ['run-v2-game', casePackPath, '--actions', path.join(caseDir, 'complete.actions.json'), '--json'],
          ['export-v2-game', casePackPath, '--out', path.join(caseDir, 'cli.html'), '--json']
        ]) {
          const cli = runCli(args);
          assert.notEqual(cli.status, 0, `${entry.name}: CLI unexpectedly succeeded`);
          assert.match(cli.stderr, markerError);
        }
        for (const { name, args } of [
          { name: 'run_v2_game', args: { path: casePackPath, actions } },
          { name: 'export_v2_game', args: { path: casePackPath, outputPath: path.join(caseDir, 'mcp.html') } }
        ]) {
          const response = await mcp.request('tools/call', { name, arguments: args });
          assert.equal(response.result.isError, true, `${entry.name}: ${name} unexpectedly succeeded`);
          assert.equal(response.result.structuredContent.errorName, 'Error');
          assert.match(response.result.structuredContent.errorMessage, markerError);
        }
        for (const name of ['runtime.html', 'cli.html', 'mcp.html']) {
          await assert.rejects(readFile(path.join(caseDir, name), 'utf8'), { code: 'ENOENT' });
        }
      });
    }
  } finally {
    await mcp.close();
  }
});
