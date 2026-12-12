#!/usr/bin/env node
// Diagnostic cost sample for the fixed two-scene H09 export; no timing gate.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildPortableV2GameV1 } from '../engine/runtime/src/game/v2-game-export-v1.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packPath = path.join(repoRoot, 'scenes/v2-mini/v2-mini.game-pack.json');
const warmups = 2;
const samples = 7;
const elapsed = [];
let reference;

for (let iteration = 0; iteration < warmups + samples; iteration += 1) {
  const started = process.hrtime.bigint();
  const { html: _html, ...report } = await buildPortableV2GameV1(packPath);
  const durationMs = Number(process.hrtime.bigint() - started) / 1_000_000;
  if (reference === undefined) reference = report;
  else assert.deepEqual(report, reference, 'export report drifted across identical builds');
  if (iteration >= warmups) elapsed.push(durationMs);
}

elapsed.sort((left, right) => left - right);
process.stdout.write(`${JSON.stringify({
  platform: process.platform,
  arch: process.arch,
  node: process.version,
  warmups,
  samples,
  buildMs: {
    min: Number(elapsed[0].toFixed(3)),
    median: Number(elapsed[Math.floor(samples / 2)].toFixed(3)),
    max: Number(elapsed.at(-1).toFixed(3))
  },
  gameId: reference.gameId,
  scenes: reference.scenes,
  embeddedAssetCount: reference.embeddedAssetCount,
  sizeBytes: reference.sizeBytes,
  htmlHash: reference.htmlHash
}, null, 2)}\n`);
