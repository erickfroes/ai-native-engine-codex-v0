import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildMovementBlockingReportV1 } from '../src/collision/build-movement-blocking-report-v1.mjs';
import { buildVisualRegressionBaselineReportV1 } from '../src/render/build-visual-regression-baseline-report-v1.mjs';
import { buildRenderSnapshotV1 } from '../src/render/build-render-snapshot-v1.mjs';
import { buildPrefabUsageReportV2 } from '../src/scene/build-prefab-usage-report-v2.mjs';
import { sha256Hex } from '../src/save/canonical-json.mjs';
import { validateWithSchema } from '../src/schema/mini-json-schema.mjs';
import { buildPortableHtmlGameExportV2, simulateStateV1, saveStateSnapshotV1, loadStateSnapshotSaveV1 } from '../src/index.mjs';
import { extractInlineJson } from './helpers/extractInlineJson.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const fixtureDir = path.join(repoRoot, 'scenes/codex-authoring-repeat');
const baseline = JSON.parse(await readFile(path.join(repoRoot,
  'fixtures/v2-regression/codex-authoring-repeat.baseline.json'), 'utf8'));
const visualSchema = JSON.parse(await readFile(path.join(repoRoot,
  'docs/schemas/visual-regression-baseline-report-v1.schema.json'), 'utf8'));
const intent = JSON.parse(await readFile(path.join(fixtureDir,
  'input/move-right.intent.json'), 'utf8'));

function scenePath(directory, name) {
  return path.join(directory, `${name}.scene.json`);
}

function portablePrefabUsage(report) {
  const { absolutePath, prefabs, ...head } = report;
  return {
    ...head,
    prefabs: prefabs.map(({ prefabAbsolutePath, ...entry }) => entry)
  };
}

async function matrixDirectory(t) {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'engine-v2-authoring-matrix-'));
  t.after(async () => {
    assert.ok(path.resolve(tempRoot).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(tempRoot, { recursive: true, force: true });
  });
  return tempRoot;
}

async function withFixtureCopy(t) {
  const copyDir = path.join(await matrixDirectory(t), 'fixture');
  await cp(fixtureDir, copyDir, { recursive: true });
  return copyDir;
}

test('corridor saves preserve prefab collision and reject a changed solid flag', async (context) => {
  const outDir = await matrixDirectory(context);
  for (const name of ['closed', 'open']) {
    const { finalSnapshot } = await simulateStateV1(scenePath(fixtureDir, name), { ticks: 1, seed: 7 });
    const saved = await saveStateSnapshotV1({ snapshot: finalSnapshot, outDir, contentVersion: 1 });
    const { snapshot } = await loadStateSnapshotSaveV1(saved.savePath);
    assert.deepEqual(snapshot, finalSnapshot);
    const gate = snapshot.entities.find(entity => entity.id === 'gate.corridor');
    const bounds = gate.components['collision.bounds'].fields;
    assert.equal(bounds.solid, name === 'closed');
    bounds.solid = !bounds.solid;
    await writeFile(saved.payloadPath, JSON.stringify(snapshot));
    await assert.rejects(loadStateSnapshotSaveV1(saved.savePath), /checksum mismatch/);
  }
});

test('portable corridor embeds both PNGs and preserves the gate override', async (context) => {
  const directory = await matrixDirectory(context);
  const assetManifestPath = path.join(repoRoot, 'fixtures/assets/corridor.asset-manifest.json');
  const expected = [];
  for (const [entity, file] of [['gate.corridor', 'camera-icon.png'], ['player.hero', 'player.png']]) {
    const image = await readFile(path.join(repoRoot, 'fixtures/assets/images', file));
    expected.push([entity, 'data:image/png;base64,' + image.toString('base64')]);
  }
  const options = { assetManifestPath, movementBlocking: true, gameplayHud: true, playableSaveLoad: true };
  for (const name of ['closed', 'open']) {
    const result = await buildPortableHtmlGameExportV2(scenePath(fixtureDir, name), options);
    assert.equal(result.embeddedAssetCount, 2);
    const { metadata, renderSnapshot } = JSON.parse(extractInlineJson(result.html));
    assert.equal(metadata.playableSaveLoad.enabled, true);
    assert.equal(metadata.movementBlocking.enabled, true);
    assert.deepEqual(metadata.movementBlocking.blockers.map(blocker => blocker.id),
      name === 'closed' ? ['gate.corridor'] : []);
    assert.deepEqual(renderSnapshot.drawCalls.map(call => [call.id, call.assetSrc]), expected);
  }
  const copiedManifest = path.join(directory, 'corridor.asset-manifest.json');
  await cp(assetManifestPath, copiedManifest);
  await cp(path.join(repoRoot, 'fixtures/assets/images/player.png'), path.join(directory, 'images/player.png'));
  await assert.rejects(buildPortableHtmlGameExportV2(scenePath(fixtureDir, 'open'),
    { ...options, assetManifestPath: copiedManifest }), /ENOENT.*camera-icon\.png/);
});

test('second V2 fixture pins visual, prefab origin and movement independently of H09', async () => {
  assert.equal(baseline.baselineVersion, 1);
  const prefab = JSON.parse(await readFile(path.join(fixtureDir,
    'prefabs/corridor-gate.prefab.json'), 'utf8'));
  assert.equal(sha256Hex(prefab), baseline.prefab.canonicalSha256);

  const snapshots = [];
  for (const name of ['closed', 'open']) {
    const scene = scenePath(fixtureDir, name);
    const visual = await buildVisualRegressionBaselineReportV1(scene);
    assert.deepEqual(validateWithSchema(visual, visualSchema), []);
    assert.deepEqual(visual, baseline.scenes[name].visual);
    assert.deepEqual(portablePrefabUsage(await buildPrefabUsageReportV2(scene)),
      baseline.scenes[name].prefabUsage);
    assert.deepEqual(await buildMovementBlockingReportV1(scene, { inputIntent: intent }),
      baseline.scenes[name].movement);
    snapshots.push(await buildRenderSnapshotV1(scene));
  }

  assert.deepEqual(snapshots[0].drawCalls, snapshots[1].drawCalls,
    'the collision override changes movement, not the drawn gate');
  assert.equal(baseline.scenes.closed.movement.blocked, true);
  assert.equal(baseline.scenes.open.movement.blocked, false);
});

test('removing the open override restores the inherited blocker without changing the drawing', async (t) => {
  const copyDir = await withFixtureCopy(t);
  const openPath = scenePath(copyDir, 'open');
  const document = JSON.parse(await readFile(openPath, 'utf8'));
  delete document.entities[1].components;
  await writeFile(openPath, JSON.stringify(document), 'utf8');

  assert.deepEqual(await buildVisualRegressionBaselineReportV1(openPath),
    baseline.scenes.open.visual);
  const usage = portablePrefabUsage(await buildPrefabUsageReportV2(openPath));
  assert.deepEqual(usage.prefabs[0].overriddenComponents, []);
  assert.equal(usage.prefabs[0].components[2].source, 'prefab');
  const movement = await buildMovementBlockingReportV1(openPath, { inputIntent: intent });
  assert.deepEqual({ blocked: movement.blocked, final: movement.final,
    blockingEntities: movement.blockingEntities }, {
    blocked: true, final: { x: 0, y: 0 }, blockingEntities: ['gate.corridor']
  });
});

test('moving the inherited gate in a copied prefab changes both drawing and blocking', async (t) => {
  const copyDir = await withFixtureCopy(t);
  const prefabPath = path.join(copyDir, 'prefabs/corridor-gate.prefab.json');
  const prefab = JSON.parse(await readFile(prefabPath, 'utf8'));
  prefab.components[0].fields.x = 9;
  await writeFile(prefabPath, JSON.stringify(prefab), 'utf8');

  const closedPath = scenePath(copyDir, 'closed');
  const visual = await buildVisualRegressionBaselineReportV1(closedPath);
  assert.notEqual(visual.snapshotHash, baseline.scenes.closed.visual.snapshotHash);
  assert.notEqual(visual.svgHash, baseline.scenes.closed.visual.svgHash);
  const movement = await buildMovementBlockingReportV1(closedPath, { inputIntent: intent });
  assert.deepEqual({ blocked: movement.blocked, final: movement.final,
    blockingEntities: movement.blockingEntities }, {
    blocked: false, final: { x: 1, y: 0 }, blockingEntities: []
  });
});
