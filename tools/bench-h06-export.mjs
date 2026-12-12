#!/usr/bin/env node

// Run from the repository root: node tools/bench-h06-export.mjs
// Counts calls to fs/promises.readFile made by the asset materializer, not physical disk reads.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import { buildPortableHtmlGameExportV2 } from '../engine/runtime/src/export/portable-html-export-v2.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const materializerPath = path.join(repoRoot, 'engine/runtime/src/render/materialize-portable-export-asset-src-v2.mjs');
const manifestPath = path.join(repoRoot, 'fixtures/assets/valid.asset-manifest.json');
const scenePath = path.join(repoRoot, 'fixtures/assets/visual-sprite.scene.json');
const sampleCount = 7;
const warmupCount = 2;
const spriteCount = 100;

async function loadInstrumentedMaterializer() {
  const source = await readFile(materializerPath, 'utf8');
  const importLine = "import { readFile } from 'node:fs/promises';";
  assert.ok(source.includes(importLine), 'materializer readFile import changed; update the benchmark hook');
  const hook = [
    "import { readFile as actualReadFile } from 'node:fs/promises';",
    'const readFile = async (...args) => {',
    '  globalThis.__h06ReadCount += 1;',
    '  const bytes = await actualReadFile(...args);',
    '  globalThis.__h06ReadBytes += bytes.byteLength;',
    '  return bytes;',
    '};'
  ].join('\n');
  const instrumented = source.replace(importLine, hook);
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(instrumented).toString('base64')}`;
  return import(moduleUrl);
}

function createSnapshot(assetSrcForIndex) {
  return {
    scene: 'h06-read-baseline',
    drawCalls: Array.from({ length: spriteCount }, (_, index) => ({
      kind: 'sprite',
      assetId: assetSrcForIndex(index) === 'images/player.png' ? 'player.sprite' : 'camera.icon',
      assetSrc: assetSrcForIndex(index),
      entityId: `sprite.${index}`,
      x: index,
      y: 0,
      width: 16,
      height: 16,
      layer: 0
    }))
  };
}

async function createScene(assetIdForIndex) {
  const template = JSON.parse(await readFile(scenePath, 'utf8'));
  template.metadata.name = 'h06-100-one-asset';
  template.entities = Array.from({ length: spriteCount }, (_, index) => ({
    ...structuredClone(template.entities[0]),
    id: `sprite.${String(index).padStart(3, '0')}`,
    components: structuredClone(template.entities[0].components).map((component) => {
      if (component.kind === 'transform') {
        return { ...component, fields: { position: { x: index, y: 0 } } };
      }
      if (component.kind === 'visual.sprite') {
        return { ...component, fields: { ...component.fields, assetId: assetIdForIndex(index) } };
      }
      return component;
    })
  }));
  return template;
}

function summarize(samples) {
  const sorted = samples.map((sample) => sample.ms).sort((left, right) => left - right);
  return {
    minMs: sorted[0],
    medianMs: sorted[Math.floor(sorted.length / 2)],
    maxMs: sorted[sorted.length - 1]
  };
}

async function measureScenario(name, assetSrcForIndex, assetIdForIndex, materialize) {
  const snapshot = createSnapshot(assetSrcForIndex);
  const samples = [];
  for (let index = 0; index < warmupCount + sampleCount; index += 1) {
    globalThis.__h06ReadCount = 0;
    globalThis.__h06ReadBytes = 0;
    const start = performance.now();
    const result = await materialize(snapshot, manifestPath);
    const ms = Number((performance.now() - start).toFixed(3));
    const uniqueDataUrls = new Set(result.drawCalls.map((drawCall) => drawCall.assetSrc)).size;
    assert.equal(result.drawCalls.length, spriteCount);
    if (index >= warmupCount) {
      samples.push({
        readFileCalls: globalThis.__h06ReadCount,
        bytesRead: globalThis.__h06ReadBytes,
        uniqueDataUrls,
        ms
      });
    }
  }

  const scene = await createScene(assetIdForIndex);
  const start = performance.now();
  const exported = await buildPortableHtmlGameExportV2(scene, { assetManifestPath: manifestPath });
  const fullExportMs = Number((performance.now() - start).toFixed(3));
  assert.equal(exported.embeddedAssetCount, spriteCount);
  assert.equal(exported.sizeBytes, Buffer.byteLength(exported.html, 'utf8'));
  assert.equal(exported.htmlHash, createHash('sha256').update(exported.html).digest('hex'));

  return {
    name,
    spriteCount,
    uniqueAssetPaths: new Set(snapshot.drawCalls.map((drawCall) => drawCall.assetSrc)).size,
    materializer: { warmups: warmupCount, samples, ...summarize(samples) },
    fullExport: {
      sizeBytes: exported.sizeBytes,
      htmlHash: exported.htmlHash,
      embeddedAssetCount: exported.embeddedAssetCount,
      ms: fullExportMs,
      note: 'One sample; not a performance threshold.'
    }
  };
}

const { materializePortableExportAssetSrcV2 } = await loadInstrumentedMaterializer();
const scenarios = [
  await measureScenario(
    '100 sprites / 1 asset',
    () => 'images/player.png',
    () => 'player.sprite',
    materializePortableExportAssetSrcV2
  ),
  await measureScenario(
    '100 sprites / 2 assets (50 each)',
    (index) => index % 2 === 0 ? 'images/player.png' : 'images/camera-icon.png',
    (index) => index % 2 === 0 ? 'player.sprite' : 'camera.icon',
    materializePortableExportAssetSrcV2
  )
];

console.log(JSON.stringify({
  environment: { node: process.version, platform: process.platform, arch: process.arch, cpus: os.cpus().length },
  method: 'In-memory readFile wrapper in materializer module; fresh per-call cache, warm OS cache after two warmups.',
  caveat: 'Time includes asset read, data URL conversion and draw-call cloning; it is not frame time. Calls count JS readFile invocations, not physical disk I/O.',
  scenarios
}, null, 2));
