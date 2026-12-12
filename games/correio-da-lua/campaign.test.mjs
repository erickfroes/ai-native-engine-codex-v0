import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadValidatedAssetManifestV1 } from '../../engine/runtime/src/assets/load-validated-asset-manifest-v1.mjs';
import { advance, begin, forests, height, loadCampaign, pack, replay, saveCampaign, width } from './campaign.mjs';
import { solutions } from './routes.mjs';

test('Lua pins terrain, obstacles, spawn items, illustration and portable image bytes', async () => {
  const digest = data => createHash('sha256').update(data).digest('hex');
  const layout = JSON.stringify(forests, (key, value) => value instanceof Map ? [...value] : value);
  assert.equal(digest(layout), '8faba744853ae3065bb563283e1911c4e840345062b2d70a5505a095360ae6f9');
  const manifest = await loadValidatedAssetManifestV1(fileURLToPath(new URL('lua.asset-manifest.json', import.meta.url)));
  const image = await readFile(new URL(manifest.assets[0].src, import.meta.url));
  assert.equal(digest(image), '4c54101f9263a72e58832b98eb5c8e7ab1ad427f516a1bb0077282062f4f770a');
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [manifest.assets[0].width, manifest.assets[0].height]);
  const html = await readFile(new URL('../../Correio-da-Lua.html', import.meta.url), 'utf8');
  assert.equal(html.split(image.toString('base64')).length, 2);
  assert.doesNotMatch(html, /@@(?:ART|SCRIPT)@@/);
});

test('ten forests are traversable and reload at every stage retains deliveries and inventory', () => {
  assert.equal(forests.length, 10);
  assert.equal(solutions.length, 10);
  let state = begin();
  for (const [index, forest] of forests.entries()) {
    assert.equal(forest.terrain.length, width * height);
    const pieces = [...forest.letters, ...forest.bells, ...forest.owls, ...forest.walls.keys(), forest.target];
    assert.equal(new Set(pieces).size, pieces.length);
    assert.equal(state.stage, index);
    assert.equal(state.letters.length, 0);
    for (const key of solutions[index]) {
      const next = advance(state, key);
      assert.equal(next.session.moves, state.session.moves + 1);
      if (next.stage !== index || next.event === 'complete') assert.equal(state.letters.length, 3);
      state = next;
    }
    assert.deepEqual(loadCampaign(JSON.parse(JSON.stringify(saveCampaign(state)))), state);
  }
  assert.equal(state.session.phase, 'complete');
  assert.equal(state.session.transitions, 9);
  assert.equal(state.session.moves, 336);
  assert.equal(state.inventory, 4);
  assert.equal(advance(state, 'L'), state);
});

test('turns, bell cooldown, patrol and damage are deterministic', () => {
  const initial = begin();
  assert.equal(advance(initial, 'L'), initial);
  assert.equal(advance(initial, 'X'), initial);
  const path = 'RRRRRRRUUUUU';
  const hit = replay(path);
  assert.equal(hit.event, 'hit');
  assert.equal(hit.lives, 2);
  assert.deepEqual(hit.session.position, pack.scenes[0].spawn);
  const safe = replay(path.slice(0, 6) + 'B' + path.slice(6));
  assert.equal(safe.lives, 3);
  assert.equal(safe.freeze, 0);
  assert.deepEqual(safe.picked, [87]);
  assert.equal(safe.inventory, 1);
  const empty = replay('BRLRLRL');
  assert.equal(empty.inventory, 0);
  assert.equal(advance(empty, 'B'), empty);
  const lost = replay(path.repeat(3));
  assert.equal(lost.lives, 0);
  assert.equal(lost.inventory, 2);
  assert.equal(advance(lost, 'R'), lost);
  assert.deepEqual(replay(lost.path.slice(0, lost.checkpoint)), initial);
  const frozen = replay('BR');
  assert.equal(frozen.freeze, 5);
  assert.deepEqual(frozen.owls, initial.owls);
  assert.equal(advance(frozen, 'B'), frozen);
  assert.deepEqual(loadCampaign(saveCampaign(frozen)), frozen);
  assert.equal(initial.path, '');
});

test('invalid routes, unsupported saves and inconsistent session snapshots fail closed', () => {
  assert.throws(() => replay('L'), /Passo/);
  assert.throws(() => replay('R'.repeat(20001)), /Percurso/);
  const save = saveCampaign(replay('RR'));
  assert.throws(() => loadCampaign({ ...save, version: 0 }), /Versão/);
  assert.throws(() => loadCampaign({ ...save, path: 'R' }), /incompatível/);
  save.snapshot.tick++;
  assert.throws(() => loadCampaign(save), /tick/);
});
