import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadV2GamePackV1 } from '../../engine/runtime/src/game/v2-game-export-v1.mjs';
import * as engine from '../../engine/runtime/src/game/v2-game-session-v1.mjs';
import { loadStateSnapshotSaveV1, saveStateSnapshotV1 } from '../../engine/runtime/src/save/state-snapshot-save.mjs';
import { dive, restoreDive, routes, levels } from './rules.mjs';

const { pack } = await loadV2GamePackV1(fileURLToPath(new URL('farol.game-pack.json', import.meta.url)));
const play = path => dive(pack, engine, path);

test('Farol validates both playable maps and completes on six lights', () => {
  for (const scene of pack.scenes) {
    const { map } = levels[scene.id];
    assert.equal(map.length, scene.height);
    assert.ok(map.every(line => line.length === scene.width));
    assert.equal(map.join('').match(/\*/g).length, 3);
    for (const cell of [scene.spawn, scene.exit ?? scene.goal]) assert.equal(map[cell.y][cell.x], '.');
  }
  const second = play(routes[0]);
  assert.equal(second.session.sceneId, 'abismo');
  assert.equal(second.air, levels.abismo.air);
  assert.equal(second.collected.size, 0);
  const win = play(routes.join(''));
  assert.equal(win.session.phase, 'complete');
  assert.equal(win.session.moves, 40);
  assert.equal(win.collected.size, 3);
  assert.throws(() => play(win.path + 'L'), /inválida/);
});

test('Farol rejects reefs, borders, shortcuts, empty tanks and duplicate collection', () => {
  assert.throws(() => play('L'), /bloqueada/);
  assert.throws(() => play('RRR'), /bloqueada/);
  assert.throws(() => play('RURURRURRRR'), /três luzes/);
  assert.equal(play('RUDU').collected.size, 1);
  assert.equal(play('RL'.repeat(13)).air, 0);
  assert.throws(() => play('RL'.repeat(13) + 'R'), /oxigênio/);
  assert.throws(() => play('X'), /inválida/);
});

test('Farol browser replay restores collected lights and rejects mismatches with a canonical snapshot', async context => {
  const outDir = await mkdtemp(join(tmpdir(), 'engine-farol-test-'));
  context.after(() => rm(outDir, { recursive: true, force: true }));
  const state = play(routes[0] + 'RR');
  const snapshot = engine.gameSessionToStateSnapshotV1(pack, state.session);
  const saved = await saveStateSnapshotV1({ snapshot, contentVersion: 1, outDir });
  const loaded = await loadStateSnapshotSaveV1(saved.savePath);
  const data = { version: 1, path: state.path, snapshot: loaded.snapshot };
  assert.deepEqual(restoreDive(pack, engine, data), state);
  assert.throws(() => restoreDive(pack, engine, { ...data, path: routes[0] }), /incompatível/);
  assert.throws(() => restoreDive(pack, engine, { ...data, version: 2 }), /inválido/);
  data.snapshot.tick++;
  assert.throws(() => restoreDive(pack, engine, data), /tick/);
});
