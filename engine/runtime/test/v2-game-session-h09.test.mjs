import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createV2GameSessionV1,
  gameSessionFromStateSnapshotV1,
  gameSessionToStateSnapshotV1,
  stepV2GameSessionV1,
  validateV2GamePackV1,
  validateV2GameSessionV1
} from '../src/game/v2-game-session-v1.mjs';
import { assertStateSnapshotV1 } from './helpers/assertStateSnapshotV1.mjs';
import { validateWithSchema } from '../src/schema/mini-json-schema.mjs';

const sessionSchema = JSON.parse(readFileSync(path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '../../../docs/schemas/v2-game-session-v1.schema.json'
), 'utf8'));

function pack() {
  return {
    gameVersion: 1,
    id: 'h09-small-game',
    title: 'A small game',
    entrySceneId: 'first',
    scenes: [
      { id: 'first', scenePath: 'first.scene.json', width: 3, height: 2,
        spawn: { x: 0, y: 0 }, exit: { x: 2, y: 0 }, nextSceneId: 'last' },
      { id: 'last', scenePath: 'last.scene.json', width: 2, height: 2,
        spawn: { x: 0, y: 1 }, goal: { x: 1, y: 1 } }
    ]
  };
}

test('H09 starts, moves within bounds, transitions at authored exit and completes at goal', () => {
  const game = pack();
  const menu = createV2GameSessionV1(game);
  assert.deepEqual(menu, {
    gameSessionVersion: 1, gameId: game.id, phase: 'menu', sceneId: null,
    position: null, moves: 0, transitions: 0
  });

  const playing = stepV2GameSessionV1(game, menu, { type: 'start' });
  assert.deepEqual(playing.position, { x: 0, y: 0 });
  assert.equal(playing.sceneId, 'first');
  assert.equal(playing.moves, 0);
  assert.deepEqual(stepV2GameSessionV1(game, playing, { type: 'move', dx: -1, dy: 0 }), playing);

  const firstMove = stepV2GameSessionV1(game, playing, { type: 'move', dx: 1, dy: 0 });
  const transitioned = stepV2GameSessionV1(game, firstMove, { type: 'move', dx: 1, dy: 0 });
  assert.deepEqual(transitioned.position, { x: 0, y: 1 });
  assert.equal(transitioned.sceneId, 'last');
  assert.equal(transitioned.moves, 2);
  assert.equal(transitioned.transitions, 1);
  assert.equal(transitioned.phase, 'playing');

  const completed = stepV2GameSessionV1(game, transitioned, { type: 'move', dx: 1, dy: 0 });
  assert.equal(completed.phase, 'complete');
  assert.deepEqual(completed.position, { x: 1, y: 1 });
  assert.equal(completed.moves, 3);
  assert.equal(completed.transitions, 1);
  for (const state of [menu, playing, transitioned, completed]) {
    assert.deepEqual(validateWithSchema(state, sessionSchema), []);
  }
  assert.deepEqual(menu.position, null);
  assert.deepEqual(playing.position, { x: 0, y: 0 });
});

test('H09 session converts to valid StateSnapshot v1 and restores without sharing mutable state', () => {
  const game = pack();
  const started = stepV2GameSessionV1(game, createV2GameSessionV1(game), { type: 'start' });
  const moved = stepV2GameSessionV1(game, started, { type: 'move', dx: 1, dy: 0 });
  for (const state of [createV2GameSessionV1(game), moved]) {
    const snapshot = gameSessionToStateSnapshotV1(game, state);
    assertStateSnapshotV1(snapshot);
    assert.equal(snapshot.seed, 1);
    assert.equal(snapshot.tick, state.moves);
    assert.deepEqual(gameSessionFromStateSnapshotV1(game, JSON.parse(JSON.stringify(snapshot))), state);
    if (state.position !== null) {
      snapshot.entities[0].components['game.session'].position.x = 2;
      assert.equal(state.position.x, 1);
    }
  }
});

test('H09 rejects malformed pack, action, session and snapshot inputs', () => {
  const game = pack();
  const missingRef = pack();
  missingRef.scenes[0].nextSceneId = 'absent';
  assert.throws(() => validateV2GamePackV1(missingRef), /missing next scene absent/);
  const invalidSpawn = pack();
  invalidSpawn.scenes[0].spawn.x = 3;
  assert.throws(() => createV2GameSessionV1(invalidSpawn), /spawn must be inside scene first/);

  const menu = createV2GameSessionV1(game);
  assert.throws(() => stepV2GameSessionV1(game, menu, { type: 'move', dx: 1, dy: 0 }), /playing phase/);
  const playing = stepV2GameSessionV1(game, menu, { type: 'start' });
  assert.throws(() => stepV2GameSessionV1(game, playing, { type: 'move', dx: 1, dy: 1 }), /unit cardinal delta/);
  assert.throws(() => stepV2GameSessionV1(game, playing, { type: 'start' }), /menu phase/);
  assert.throws(() => validateV2GameSessionV1(game, { ...playing, sceneId: 'absent' }), /missing scene absent/);

  const snapshot = gameSessionToStateSnapshotV1(game, playing);
  assert.throws(() => gameSessionFromStateSnapshotV1(game, { ...snapshot, tick: 9 }), /tick does not match/);
  assert.throws(() => gameSessionFromStateSnapshotV1(game, { ...snapshot, seed: 2 }), /seed must be 1/);
  assert.throws(() => gameSessionFromStateSnapshotV1(game, { ...snapshot, scene: 'last' }), /scene does not match/);
});
