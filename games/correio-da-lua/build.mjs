import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { browserSource } from '../browser-source.mjs';
import { loadValidatedAssetManifestV1 } from '../../engine/runtime/src/assets/load-validated-asset-manifest-v1.mjs';

const local = file => new URL(file, import.meta.url);
const source = file => browserSource(local(file));
const start = performance.now();
const core = '../../engine/runtime/src/game/v2-game-session-v1.mjs';
const campaign = await browserSource(local('campaign.mjs'), [core, '../route-save.mjs']);
const modules = [campaign, await source('art.mjs'), await source('music.mjs'), await source('play.mjs')];
const manifest = await loadValidatedAssetManifestV1(fileURLToPath(local('lua.asset-manifest.json')));
const art = manifest.assets.find(asset => asset.id === 'lua.noite');
if (art?.src !== 'noite.png') throw Error('Falta a ilustração lua.noite');
const image = await readFile(local(art.src), 'base64');
const html = (await source('index.html')).replace('@@ART@@', image).replace('@@SCRIPT@@', () => modules.join('\n'));
await writeFile(local('../../Correio-da-Lua.html'), html);
console.log(JSON.stringify({ bytes: Buffer.byteLength(html), sha256: createHash('sha256').update(html).digest('hex'),
  buildMs: Math.round(performance.now() - start) }));
