import { writeFile } from 'node:fs/promises';
import { browserSource } from '../browser-source.mjs';
import { fileURLToPath } from 'node:url';
import { loadV2GamePackV1 } from '../../engine/runtime/src/game/v2-game-export-v1.mjs';
import { buildRenderSnapshotV1 } from '../../engine/runtime/src/render/build-render-snapshot-v1.mjs';
import { materializePortableExportAssetSrcV2 } from '../../engine/runtime/src/render/materialize-portable-export-asset-src-v2.mjs';

const local = file => new URL(file, import.meta.url);
const source = file => browserSource(local(file), file === 'rules.mjs' ? ['../route-save.mjs'] : []);
const { pack, scenesById, assetManifestPath } = await loadV2GamePackV1(fileURLToPath(local('farol.game-pack.json')));
const images = new Map();
for (const scene of pack.scenes) {
  const raw = await buildRenderSnapshotV1(scenesById[scene.id], { assetManifestPath });
  const snapshot = await materializePortableExportAssetSrcV2(raw, assetManifestPath);
  for (const id of ['mar', 'player.hero']) {
    const sprite = snapshot.drawCalls.find(call => call.id === id);
    if (!sprite?.assetSrc?.startsWith('data:image/png;base64,')) throw Error('Sprite ausente: ' + id);
    if (images.has(id) && images.get(id) !== sprite.assetSrc) throw Error('Sprite inconsistente: ' + id);
    images.set(id, sprite.assetSrc);
  }
}
const scripts = await Promise.all(['../../engine/runtime/src/game/v2-game-session-v1.mjs', 'rules.mjs', 'play.mjs'].map(source));
const html = (await source('screen.html'))
  .replace('@@SEA@@', () => images.get('mar'))
  .replace('@@SUB@@', () => images.get('player.hero'))
  .replace('@@PACK@@', () => JSON.stringify(pack).replaceAll('<', '\\u003c'))
  .replace('@@GAME@@', () => scripts.join('\n'));
await writeFile(local('../../Farol-Abissal.html'), html);
console.log('Farol-Abissal.html', Buffer.byteLength(html), 'bytes');
