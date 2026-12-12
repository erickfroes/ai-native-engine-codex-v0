import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildPortableV2GameV1,
  exportPortableV2GameV1,
  loadV2GamePackV1,
  runV2GameFlowV1
} from '../src/game/v2-game-export-v1.mjs';
import { assertStateSnapshotV1 } from './helpers/assertStateSnapshotV1.mjs';

const fixtureDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../scenes/v2-mini');
const fixturePack = path.join(fixtureDir, 'v2-mini.game-pack.json');
const actionsToGrove = [
  { type: 'start' },
  ...Array.from({ length: 3 }, () => ({ type: 'move', dx: 1, dy: 0 }))
];

test('H09 pack loads two strictly valid scenes and exports one self-contained HTML', async (t) => {
  const { pack, scenesById } = await loadV2GamePackV1(fixturePack);
  assert.deepEqual(pack.scenes.map((scene) => scene.id), ['trail', 'grove']);
  assert.deepEqual(Object.keys(scenesById), ['trail', 'grove']);

  const built = await buildPortableV2GameV1(fixturePack);
  assert.equal(built.gameExportVersion, 1);
  assert.deepEqual(built.scenes, ['trail', 'grove']);
  assert.ok(built.embeddedAssetCount >= 2);
  assert.ok(built.html.includes('data:image/png;base64,'));
  assert.ok(built.html.includes('gameSessionFromStateSnapshotV1'));
  assert.ok(built.html.includes('id="menu-panel"'));
  assert.ok(built.html.includes('id="game-panel"'));
  assert.equal(built.sizeBytes, Buffer.byteLength(built.html, 'utf8'));
  assert.match(built.htmlHash, /^[0-9a-f]{64}$/);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'engine-h09-export-test-'));
  t.after(() => rm(tempDir, { recursive: true, force: true }));
  const outputPath = path.join(tempDir, 'game.html');
  const report = await exportPortableV2GameV1(fixturePack, outputPath);
  assert.equal(report.outputPath, outputPath);
  assert.equal(report.htmlHash, built.htmlHash);
  assert.equal(await readFile(outputPath, 'utf8'), built.html);
});

test('H09 CLI flow persists the transitioned session through the canonical Savegame v1 envelope', async (t) => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'engine-h09-save-test-'));
  t.after(() => rm(tempDir, { recursive: true, force: true }));
  const result = await runV2GameFlowV1(fixturePack, actionsToGrove, { saveOutDir: tempDir });
  assert.equal(result.states.length, actionsToGrove.length + 1);
  assert.equal(result.states.at(-1).sceneId, 'grove');
  assert.equal(result.states.at(-1).transitions, 1);
  assertStateSnapshotV1(result.snapshot);
  assert.deepEqual(result.restored, result.states.at(-1));
  assert.equal(result.save.saveVersion, 1);
  assert.equal(result.save.contentVersion, 1);
  assert.equal(JSON.parse(await readFile(result.savePath, 'utf8')).checksum, result.save.checksum);
  assert.equal(JSON.parse(await readFile(result.payloadPath, 'utf8')).scene, 'grove');
});

test('H09 pack refuses broken references and paths escaping the pack directory', async (t) => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'engine-h09-invalid-pack-'));
  t.after(() => rm(tempDir, { recursive: true, force: true }));
  await cp(fixtureDir, tempDir, { recursive: true });
  const packPath = path.join(tempDir, 'v2-mini.game-pack.json');
  const pack = JSON.parse(await readFile(packPath, 'utf8'));
  pack.scenes[0].nextSceneId = 'missing';
  await writeFile(packPath, JSON.stringify(pack));
  await assert.rejects(loadV2GamePackV1(packPath), /missing next scene missing/);

  pack.scenes[0].nextSceneId = 'grove';
  pack.scenes[0].scenePath = '../outside.scene.json';
  await writeFile(packPath, JSON.stringify(pack));
  await assert.rejects(loadV2GamePackV1(packPath), /unsafe scene trail path/);

  pack.scenes[0].scenePath = 'trail.scene.json';
  pack.entrySceneId = 'grove';
  await writeFile(packPath, JSON.stringify(pack));
  await assert.rejects(loadV2GamePackV1(packPath), /exit from the entry scene to the final goal scene/);
});
