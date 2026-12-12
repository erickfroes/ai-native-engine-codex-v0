import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

import { validateWithSchema } from '../schema/mini-json-schema.mjs';
import { buildSceneStrictValidationReportV1 } from '../scene/build-scene-strict-validation-report-v1.mjs';
import { loadSceneFile } from '../scene/load-scene.mjs';
import { loadValidatedAssetManifestV1 } from '../assets/load-validated-asset-manifest-v1.mjs';
import { buildRenderSnapshotV1 } from '../render/build-render-snapshot-v1.mjs';
import { materializePortableExportAssetSrcV2 } from '../render/materialize-portable-export-asset-src-v2.mjs';
import { sha256Hex } from '../save/canonical-json.mjs';
import {
  createV2GameSessionV1,
  gameSessionFromStateSnapshotV1,
  gameSessionToStateSnapshotV1,
  stepV2GameSessionV1,
  validateV2GamePackV1
} from './v2-game-session-v1.mjs';
import { saveStateSnapshotV1, loadStateSnapshotSaveV1 } from '../save/state-snapshot-save.mjs';

export const V2_GAME_EXPORT_VERSION = 1;
const GAME_CELL_SIZE = 32;
const gameDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(gameDir, '../../../..');
const packSchemaPath = path.join(repoRoot, 'docs', 'schemas', 'v2-game-pack-v1.schema.json');

function resolvePackFile(packDir, relativePath, label) {
  if (typeof relativePath !== 'string' || relativePath.trim().length === 0 || path.isAbsolute(relativePath)) {
    throw new Error(`V2 game pack: ${label} must be a nonempty relative path`);
  }
  const resolved = path.resolve(packDir, relativePath);
  const relative = path.relative(packDir, resolved);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`V2 game pack: unsafe ${label}: ${relativePath}`);
  }
  return resolved;
}

function browserPack(pack) {
  return {
    gameVersion: pack.gameVersion,
    id: pack.id,
    title: pack.title,
    entrySceneId: pack.entrySceneId,
    scenes: pack.scenes.map(({ id, width, height, spawn, exit, nextSceneId, goal }) => ({
      id, width, height, spawn,
      ...(exit === undefined ? {} : { exit, nextSceneId }),
      ...(goal === undefined ? {} : { goal })
    }))
  };
}

function getSceneComponent(entity, kind) {
  return entity?.components?.find((component) => component.kind === kind);
}

function assertH09MarkerPosition(sceneEntry, scene, markerId, cell, label) {
  const marker = scene.entities.find((entity) => entity.id === markerId);
  if (!marker) {
    throw new Error(`V2 game pack: scene ${sceneEntry.id} missing ${label} marker ${markerId}`);
  }
  const transform = getSceneComponent(marker, 'transform');
  const fields = transform?.fields;
  const position = fields?.position && typeof fields.position === 'object'
    ? fields.position : fields;
  if (!Number.isSafeInteger(position?.x) || !Number.isSafeInteger(position?.y)) {
    throw new Error(`V2 game pack: scene ${sceneEntry.id} marker ${markerId} transform must have integer x/y`);
  }
  const expectedX = cell.x * GAME_CELL_SIZE;
  const expectedY = cell.y * GAME_CELL_SIZE;
  if (position.x !== expectedX || position.y !== expectedY) {
    throw new Error(`V2 game pack: scene ${sceneEntry.id} marker ${markerId} at (${position.x},${position.y}) does not match ${label} (${expectedX},${expectedY})`);
  }
}

function assertH09SceneMarkers(sceneEntry, scene) {
  const camera = scene.entities.find((entity) => getSceneComponent(entity, 'camera.viewport'));
  const cameraFields = getSceneComponent(camera, 'camera.viewport')?.fields;
  if (cameraFields && (cameraFields.x !== 0 || cameraFields.y !== 0)) {
    throw new Error(`V2 game pack: scene ${sceneEntry.id} camera.viewport origin must be (0,0)`);
  }
  if (sceneEntry.exit !== undefined) {
    assertH09MarkerPosition(sceneEntry, scene, `gate.${sceneEntry.nextSceneId}`, sceneEntry.exit, 'exit');
  }
  if (sceneEntry.goal !== undefined) {
    assertH09MarkerPosition(sceneEntry, scene, 'goal.lantern', sceneEntry.goal, 'goal');
  }
}

export async function loadV2GamePackV1(manifestPath) {
  const absolutePath = path.resolve(manifestPath);
  const packDir = path.dirname(absolutePath);
  const pack = JSON.parse(await readFile(absolutePath, 'utf8'));
  const schema = JSON.parse(await readFile(packSchemaPath, 'utf8'));
  const registry = { 'v2-game-pack-v1.schema.json': { absolutePath: packSchemaPath, schema } };
  const issues = validateWithSchema(pack, schema, registry);
  if (issues.length > 0) {
    throw new Error(`V2 game pack schema invalid: ${issues.map(({ path: issuePath, message }) => `${issuePath}: ${message}`).join('; ')}`);
  }
  validateV2GamePackV1(pack);
  if (pack.scenes.length !== 2) {
    throw new Error('V2 game pack: H09 requires exactly two scenes');
  }
  const entry = pack.scenes.find((scene) => scene.id === pack.entrySceneId);
  const destination = pack.scenes.find((scene) => scene.id !== pack.entrySceneId);
  if (entry.nextSceneId !== destination.id || destination.goal === undefined) {
    throw new Error('V2 game pack: H09 requires an exit from the entry scene to the final goal scene');
  }
  const assetManifestPath = resolvePackFile(packDir, pack.assetManifestPath, 'assetManifestPath');
  await loadValidatedAssetManifestV1(assetManifestPath);

  const scenesById = {};
  for (const sceneEntry of pack.scenes) {
    const scenePath = resolvePackFile(packDir, sceneEntry.scenePath, `scene ${sceneEntry.id} path`);
    const strict = await buildSceneStrictValidationReportV1(scenePath);
    if (!strict.valid) {
      throw new Error(`V2 game pack: scene ${sceneEntry.id} invalid: ${strict.errors.map((item) => item.message).join('; ')}`);
    }
    const scene = await loadSceneFile(scenePath);
    assertH09SceneMarkers(sceneEntry, scene);
    scenesById[sceneEntry.id] = scene;
  }
  return { pack, scenesById, assetManifestPath, manifestPath: absolutePath };
}

export async function runV2GameFlowV1(manifestPath, actions, options = {}) {
  if (!Array.isArray(actions)) throw new TypeError('runV2GameFlowV1: actions must be an array');
  const { pack } = await loadV2GamePackV1(manifestPath);
  let state = createV2GameSessionV1(pack);
  const states = [state];
  for (const action of actions) {
    state = stepV2GameSessionV1(pack, state, action);
    states.push(state);
  }
  const snapshot = gameSessionToStateSnapshotV1(pack, state);
  let save;
  let restored;
  if (options.saveOutDir !== undefined) {
    save = await saveStateSnapshotV1({ snapshot, outDir: options.saveOutDir, contentVersion: 1 });
    const loaded = await loadStateSnapshotSaveV1(save.savePath);
    restored = gameSessionFromStateSnapshotV1(pack, loaded.snapshot);
  }
  return {
    gameFlowVersion: 1,
    gameId: pack.id,
    states,
    snapshot,
    ...(save === undefined ? {} : {
      savePath: save.savePath,
      payloadPath: save.payloadPath,
      save: save.envelope,
      restored
    })
  };
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function jsonForScript(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

export async function buildPortableV2GameV1(manifestPath) {
  const { pack, scenesById, assetManifestPath } = await loadV2GamePackV1(manifestPath);
  const snapshotsByScene = {};
  for (const sceneEntry of pack.scenes) {
    const raw = await buildRenderSnapshotV1(scenesById[sceneEntry.id], { assetManifestPath });
    if (raw.viewport.width !== sceneEntry.width * 32 || raw.viewport.height !== sceneEntry.height * 32) {
      throw new Error(`V2 game pack: scene ${sceneEntry.id} viewport must match its 32px grid`);
    }
    const snapshot = await materializePortableExportAssetSrcV2(raw, assetManifestPath);
    const player = snapshot.drawCalls.find((drawCall) => drawCall.id === 'player.hero');
    if (player?.kind !== 'sprite' || !player.assetSrc?.startsWith('data:')) {
      throw new Error(`V2 game pack: scene ${sceneEntry.id} needs an embedded player.hero sprite`);
    }
    snapshotsByScene[sceneEntry.id] = snapshot;
  }
  // Inline source bytes must not depend on the checkout's line-ending policy.
  const coreSource = (await readFile(path.join(gameDir, 'v2-game-session-v1.mjs'), 'utf8')).replace(/\r\n?/g, '\n');
  const adapterSource = (await readFile(path.join(gameDir, 'v2-game-browser-adapter-v1.mjs'), 'utf8')).replace(/\r\n?/g, '\n');
  const title = escapeHtml(pack.title);
  const data = jsonForScript({ pack: browserPack(pack), snapshotsByScene });
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>
body{margin:0;background:#111b25;color:#f2f4f5;font:16px system-ui,sans-serif}main{max-width:760px;margin:24px auto;padding:20px}
h1{margin:0 0 8px}p{line-height:1.4}button{background:#f2c879;border:0;border-radius:5px;color:#18202a;padding:10px 16px;margin:4px;cursor:pointer;font-weight:700}
button:focus-visible,textarea:focus-visible{outline:3px solid #8ad6ff}canvas{display:block;background:#193c40;image-rendering:pixelated;width:min(100%,640px);height:auto;border:3px solid #f2c879}
#game-panel[hidden],#menu-panel[hidden]{display:none}#game-status{min-height:1.5em}textarea{box-sizing:border-box;width:100%;min-height:95px;background:#0d1720;color:#fff;border:1px solid #6e8794;padding:8px}
.hud{display:flex;gap:20px;margin:10px 0}.hint{font-size:14px;color:#c4d9df}
</style></head><body><main><h1>${title}</h1>
<section id="menu-panel"><p>Find the lantern beyond the trail.</p><button id="start-game">Start game</button></section>
<section id="game-panel" hidden><div class="hud"><strong>Scene: <span id="hud-scene"></span></strong><strong>Moves: <span id="hud-moves"></span></strong></div>
<canvas id="game-canvas" width="160" height="96" tabindex="0" aria-label="Game map"></canvas>
<p class="hint">Move with arrow keys or WASD. Reach the gate, then find the lantern.</p></section>
<button id="save-game">Save</button><button id="load-game">Load</button>
<label for="save-data">Save payload (StateSnapshot v1)</label><textarea id="save-data" spellcheck="false"></textarea>
<p id="game-status" role="status" aria-live="polite"></p></main>
<script id="game-data" type="application/json">${data}</script>
<script type="module">
${coreSource}
${adapterSource}
</script></body></html>`;
  return {
    gameExportVersion: V2_GAME_EXPORT_VERSION,
    gameId: pack.id,
    scenes: pack.scenes.map((scene) => scene.id),
    embeddedAssetCount: Object.values(snapshotsByScene).flatMap((snapshot) => snapshot.drawCalls)
      .filter((drawCall) => drawCall.kind === 'sprite' && drawCall.assetSrc?.startsWith('data:')).length,
    sizeBytes: Buffer.byteLength(html, 'utf8'),
    htmlHash: sha256Hex(html),
    html
  };
}

export async function exportPortableV2GameV1(manifestPath, outputPath) {
  if (typeof outputPath !== 'string' || outputPath.trim().length === 0) {
    throw new Error('exportPortableV2GameV1: outputPath must be a nonempty string');
  }
  const built = await buildPortableV2GameV1(manifestPath);
  const absolutePath = path.resolve(outputPath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, built.html, 'utf8');
  const { html: _html, ...report } = built;
  return { ...report, outputPath: absolutePath };
}
