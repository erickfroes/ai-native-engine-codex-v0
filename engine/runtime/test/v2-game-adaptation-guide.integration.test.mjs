import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, cp, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadV2GamePackV1 } from '../src/game/v2-game-export-v1.mjs';
import { buildRenderSnapshotV1 } from '../src/render/build-render-snapshot-v1.mjs';
import { buildSceneStrictValidationReportV1 } from '../src/scene/build-scene-strict-validation-report-v1.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const originalDir = path.join(repoRoot, 'scenes/v2-mini');
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const mcpPath = path.join(repoRoot, 'tools/mcp-server/src/index.mjs');

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: repoRoot, encoding: 'utf8', timeout: 15000
  });
}

function runMcpCalls(calls) {
  const messages = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: {
      protocolVersion: '2025-06-18', capabilities: {},
      clientInfo: { name: 'v2-guide-test', version: '1.0.0' }
    } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    ...calls.map((params, index) => ({ jsonrpc: '2.0', id: index + 2,
      method: 'tools/call', params }))
  ];
  const result = spawnSync(process.execPath, [mcpPath], {
    cwd: repoRoot, encoding: 'utf8', timeout: 15000,
    input: `${messages.map((message) => JSON.stringify(message)).join('\n')}\n`
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return result.stdout.trim().split(/\r?\n/).filter(Boolean)
    .map((line) => JSON.parse(line)).filter((reply) => reply.id > 1)
    .sort((left, right) => left.id - right.id);
}

test('Codex-first guide adaptation changes a copied goal and asset, then runs/save-loads/exports across CLI and MCP', async () => {
  const copyDir = await mkdtemp(path.join(repoRoot, '.v2-guide-test-'));
  try {
    await cp(originalDir, copyDir, { recursive: true });
    const packPath = path.join(copyDir, 'v2-mini.game-pack.json');
    const grovePath = path.join(copyDir, 'grove.scene.json');
    const manifestPath = path.join(copyDir, 'assets/hero.asset-manifest.json');
    const actionsPath = path.join(copyDir, 'complete.actions.json');
    const saveOutDir = path.join(copyDir, 'save');

    const pack = JSON.parse(await readFile(packPath, 'utf8'));
    pack.id = 'lantern-trail-long-grove';
    pack.title = 'Lantern Trail: Long Grove';
    pack.scenes[1].goal.x = 3;
    await writeFile(packPath, `${JSON.stringify(pack, null, 2)}\n`);

    const grove = JSON.parse(await readFile(grovePath, 'utf8'));
    grove.metadata.name = 'v2-mini-long-grove';
    const marker = grove.entities.find((entity) => entity.id === 'goal.lantern');
    marker.components.find((component) => component.kind === 'transform').fields.x = 96;
    await writeFile(grovePath, `${JSON.stringify(grove, null, 2)}\n`);

    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    manifest.assets[0].src = 'player-remix.png';
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await copyFile(path.join(copyDir, 'assets/player.png'),
      path.join(copyDir, 'assets/player-remix.png'));
    await unlink(path.join(copyDir, 'assets/player.png'));

    const actions = JSON.parse(await readFile(actionsPath, 'utf8'));
    actions.push({ type: 'move', dx: 1, dy: 0 });
    await writeFile(actionsPath, `${JSON.stringify(actions, null, 2)}\n`);

    for (const sceneId of ['trail', 'grove']) {
      const strict = await buildSceneStrictValidationReportV1(path.join(copyDir,
        `${sceneId}.scene.json`));
      assert.equal(strict.valid, true, `${sceneId} strict validation`);
    }
    const loaded = await loadV2GamePackV1(packPath);
    assert.equal(loaded.pack.id, pack.id);
    const renderedGrove = await buildRenderSnapshotV1(grovePath,
      { assetManifestPath: manifestPath });
    assert.equal(renderedGrove.drawCalls.find((call) => call.id === 'goal.lantern').x, 96);

    const cliFlow = runCli(['run-v2-game', packPath, '--actions', actionsPath,
      '--save-out', saveOutDir, '--json']);
    assert.equal(cliFlow.status, 0, cliFlow.stderr);
    const flow = JSON.parse(cliFlow.stdout);
    assert.deepEqual({ phase: flow.states.at(-1).phase, sceneId: flow.states.at(-1).sceneId,
      position: flow.states.at(-1).position, moves: flow.states.at(-1).moves,
      transitions: flow.states.at(-1).transitions }, {
      phase: 'complete', sceneId: 'grove', position: { x: 3, y: 1 }, moves: 6, transitions: 1
    });
    assert.deepEqual(flow.restored, flow.states.at(-1));

    const outputPath = path.join(copyDir, 'long-grove.html');
    const cliExport = runCli(['export-v2-game', packPath, '--out', outputPath, '--json']);
    assert.equal(cliExport.status, 0, cliExport.stderr);
    const exported = JSON.parse(cliExport.stdout);
    const html = await readFile(outputPath, 'utf8');
    assert.ok(html.includes('data:image/png;base64,'));
    assert.equal(exported.embeddedAssetCount, 2);

    const mcpOutputPath = path.join(copyDir, 'mcp-long-grove.html');
    const replies = runMcpCalls([
      { name: 'validate_scene', arguments: { path: grovePath } },
      { name: 'run_v2_game', arguments: { path: packPath, actions, saveOutDir } },
      { name: 'export_v2_game', arguments: { path: packPath, outputPath: mcpOutputPath } }
    ]);
    assert.equal(replies.length, 3);
    assert.equal(replies[0].result.isError, false);
    assert.equal(replies[1].result.isError, false);
    assert.deepEqual(replies[1].result.structuredContent, flow);
    assert.equal(replies[2].result.isError, false);
    assert.equal(replies[2].result.structuredContent.htmlHash, exported.htmlHash);
    assert.equal(await readFile(mcpOutputPath, 'utf8'), html);
  } finally {
    assert.ok(path.resolve(copyDir).startsWith(repoRoot + path.sep));
    await rm(copyDir, { recursive: true, force: true });
  }
});
