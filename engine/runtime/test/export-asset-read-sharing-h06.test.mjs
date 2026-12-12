import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const manifestPath = path.join(repoRoot, 'fixtures/assets/valid.asset-manifest.json');
const reads = [];
const originalReadFile = fs.promises.readFile;
fs.promises.readFile = async (...args) => {
  reads.push(path.resolve(args[0]));
  return originalReadFile(...args);
};
const { materializePortableExportAssetSrcV2 } = await import('../src/render/materialize-portable-export-asset-src-v2.mjs');
fs.promises.readFile = originalReadFile;

function spriteSnapshot(assetSources) {
  return {
    renderSnapshotVersion: 1,
    scene: 'h06-read-sharing',
    tick: 0,
    viewport: { width: 100, height: 100 },
    drawCalls: assetSources.map((assetSrc, index) => ({
      kind: 'sprite',
      id: `sprite.${index}`,
      assetId: `asset.${index}`,
      assetSrc,
      x: index,
      y: 0,
      width: 1,
      height: 1,
      layer: 0
    }))
  };
}

test('H06 shares one asset read across 100 concurrent sprites per materialization', async () => {
  reads.length = 0;
  const original = spriteSnapshot(Array(100).fill('images/player.png'));
  const first = await materializePortableExportAssetSrcV2(original, manifestPath);

  assert.equal(reads.length, 1);
  assert.equal(new Set(first.drawCalls.map((drawCall) => drawCall.assetSrc)).size, 1);
  assert.match(first.drawCalls[0].assetSrc, /^data:image\/png;base64,/);
  assert.equal(original.drawCalls[0].assetSrc, 'images/player.png');
  assert.equal(first.drawCalls.length, 100);

  await materializePortableExportAssetSrcV2(original, manifestPath);
  assert.equal(reads.length, 2, 'cache must be local to each materialization');
});

test('H06 keeps distinct assets separate and preserves inline data URLs', async () => {
  reads.length = 0;
  const sources = [
    ...Array(50).fill('images/player.png'),
    ...Array(50).fill('images/camera-icon.png'),
    'data:image/png;base64,already-inline'
  ];
  const result = await materializePortableExportAssetSrcV2(spriteSnapshot(sources), manifestPath);

  assert.equal(reads.length, 2);
  assert.equal(new Set(reads).size, 2);
  assert.notEqual(result.drawCalls[0].assetSrc, result.drawCalls[50].assetSrc);
  assert.equal(result.drawCalls[100].assetSrc, sources[100]);
});

test('H06 propagates a missing asset error and does not cache it across calls', async () => {
  reads.length = 0;
  const snapshot = spriteSnapshot(Array(100).fill('images/missing-h06.png'));
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await assert.rejects(
      materializePortableExportAssetSrcV2(snapshot, manifestPath),
      (error) => error?.code === 'ENOENT' && error.path.endsWith('missing-h06.png')
    );
    assert.equal(reads.length, attempt);
  }
});
