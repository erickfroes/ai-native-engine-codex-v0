import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildVisualRegressionBaselineReportV1 } from '../src/render/build-visual-regression-baseline-report-v1.mjs';
import { buildPortableV2GameV1, exportPortableV2GameV1, loadV2GamePackV1,
  runV2GameFlowV1 } from '../src/game/v2-game-export-v1.mjs';
import { loadStateSnapshotSaveV1 } from '../src/save/state-snapshot-save.mjs';
import { validateWithSchema } from '../src/schema/mini-json-schema.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const gameDir = path.join(repoRoot, 'scenes/v2-mini');
const packPath = path.join(gameDir, 'v2-mini.game-pack.json');
const manifestPath = path.join(gameDir, 'assets/hero.asset-manifest.json');
const baseline = JSON.parse(await readFile(path.join(repoRoot,
  'fixtures/v2-regression/lantern-trail.baseline.json'), 'utf8'));
const visualSchema = JSON.parse(await readFile(path.join(repoRoot,
  'docs/schemas/visual-regression-baseline-report-v1.schema.json'), 'utf8'));

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function withCopyOfGame(t) {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'engine-v2-matrix-'));
  t.after(async () => {
    assert.ok(path.resolve(tempDir).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(tempDir, { recursive: true, force: true });
  });
  await cp(gameDir, tempDir, { recursive: true });
  return tempDir;
}

test('V2 matrix pins the two structural visual reports and the PNG bytes', async () => {
  assert.equal(baseline.baselineVersion, 1);
  for (const sceneId of ['trail', 'grove']) {
    const report = await buildVisualRegressionBaselineReportV1(
      path.join(gameDir, `${sceneId}.scene.json`), { assetManifestPath: manifestPath }
    );
    assert.deepEqual(validateWithSchema(report, visualSchema), []);
    assert.deepEqual(report, baseline.visual[sceneId]);
  }
  const png = await readFile(path.join(gameDir, 'assets/player.png'));
  assert.deepEqual({ sizeBytes: png.length, sha256: sha256(png) }, baseline.asset['player.sprite']);
});

test('V2 matrix pins portable HTML bytes after line-ending normalization', async () => {
  const { html, ...report } = await buildPortableV2GameV1(packPath);
  assert.deepEqual(report, baseline.export);
  assert.equal(sha256(Buffer.from(html, 'utf8')), report.htmlHash);
  assert.equal(Buffer.byteLength(html, 'utf8'), report.sizeBytes);
  assert.equal(html.includes('\r'), false, 'inline source must use stable LF line endings');
  assert.equal((html.match(/data:image\/png;base64,/g) ?? []).length, 2);
  assert.equal(html.includes('file:///'), false);
});

test('V2 matrix rejects a missing sprite before creating an export', async (t) => {
  const tempDir = await withCopyOfGame(t);
  const { unlink } = await import('node:fs/promises');
  await unlink(path.join(tempDir, 'assets/player.png'));
  const outputPath = path.join(tempDir, 'missing-asset.html');
  await assert.rejects(exportPortableV2GameV1(path.join(tempDir, 'v2-mini.game-pack.json'),
    outputPath), /ENOENT/);
  assert.equal(existsSync(outputPath), false);
});

test('V2 matrix rejects malformed pack fields under the published schema', async (t) => {
  const tempDir = await withCopyOfGame(t);
  const copiedPackPath = path.join(tempDir, 'v2-mini.game-pack.json');
  const pack = JSON.parse(await readFile(copiedPackPath, 'utf8'));
  pack.unexpected = true;
  await writeFile(copiedPackPath, JSON.stringify(pack));
  await assert.rejects(loadV2GamePackV1(copiedPackPath), /schema invalid.*unexpected/);
  delete pack.unexpected;
  pack.scenes[0].width = '5';
  await writeFile(copiedPackPath, JSON.stringify(pack));
  await assert.rejects(loadV2GamePackV1(copiedPackPath), /schema invalid.*width/);
});

test('V2 matrix keeps save fields opt-in and rejects a tampered H09 save', async (t) => {
  const actions = [{ type: 'start' },
    ...Array.from({ length: 3 }, () => ({ type: 'move', dx: 1, dy: 0 }))];
  const withoutSave = await runV2GameFlowV1(packPath, actions);
  assert.deepEqual(Object.keys(withoutSave), ['gameFlowVersion', 'gameId', 'states', 'snapshot']);
  assert.equal(withoutSave.states.at(-1).sceneId, 'grove');

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'engine-v2-save-matrix-'));
  t.after(async () => {
    assert.ok(path.resolve(tempDir).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(tempDir, { recursive: true, force: true });
  });
  const withSave = await runV2GameFlowV1(packPath, actions, { saveOutDir: tempDir });
  assert.deepEqual(Object.keys(withSave), [
    'gameFlowVersion', 'gameId', 'states', 'snapshot',
    'savePath', 'payloadPath', 'save', 'restored'
  ]);
  assert.deepEqual(withSave.restored, withSave.states.at(-1));
  const envelope = JSON.parse(await readFile(withSave.savePath, 'utf8'));
  envelope.checksum = '0'.repeat(64);
  await writeFile(withSave.savePath, JSON.stringify(envelope));
  await assert.rejects(loadStateSnapshotSaveV1(withSave.savePath), /checksum mismatch/);
});
