const SESSION_KEYS = ['gameSessionVersion', 'gameId', 'phase', 'sceneId', 'position', 'moves', 'transitions'];

function assert(condition, message) {
  if (!condition) throw new Error(`V2 game session v1: ${message}`);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function has(value, key) {
  return Object.hasOwn(value, key);
}

function isId(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function assertPosition(position, scene, label) {
  assert(isObject(position), `${label} must be an object`);
  assert(Number.isSafeInteger(position.x) && Number.isSafeInteger(position.y), `${label} coordinates must be integers`);
  assert(position.x >= 0 && position.x < scene.width && position.y >= 0 && position.y < scene.height,
    `${label} must be inside scene ${scene.id}`);
}

function sceneById(pack, sceneId) {
  return pack.scenes.find((scene) => scene.id === sceneId);
}

function copyState(state) {
  return {
    gameSessionVersion: 1,
    gameId: state.gameId,
    phase: state.phase,
    sceneId: state.sceneId,
    position: state.position === null ? null : { x: state.position.x, y: state.position.y },
    moves: state.moves,
    transitions: state.transitions
  };
}

function copyPosition(position) {
  return { x: position.x, y: position.y };
}

export function validateV2GamePackV1(pack) {
  assert(isObject(pack), 'pack must be an object');
  assert(pack.gameVersion === 1, 'pack.gameVersion must be 1');
  assert(isId(pack.id), 'pack.id must be a nonempty string');
  assert(isId(pack.entrySceneId), 'pack.entrySceneId must be a nonempty string');
  assert(Array.isArray(pack.scenes) && pack.scenes.length > 0, 'pack.scenes must be a nonempty array');

  const ids = new Set();
  for (const scene of pack.scenes) {
    assert(isObject(scene), 'each scene must be an object');
    assert(isId(scene.id), 'scene.id must be a nonempty string');
    assert(!ids.has(scene.id), `duplicate scene id ${scene.id}`);
    ids.add(scene.id);
    assert(Number.isSafeInteger(scene.width) && scene.width > 0, `scene ${scene.id} width must be a positive integer`);
    assert(Number.isSafeInteger(scene.height) && scene.height > 0, `scene ${scene.id} height must be a positive integer`);
    assertPosition(scene.spawn, scene, `scene ${scene.id} spawn`);
    const hasExit = has(scene, 'exit');
    const hasNext = has(scene, 'nextSceneId');
    assert(hasExit === hasNext, `scene ${scene.id} exit and nextSceneId must be provided together`);
    if (hasExit) {
      assertPosition(scene.exit, scene, `scene ${scene.id} exit`);
      assert(isId(scene.nextSceneId), `scene ${scene.id} nextSceneId must be a nonempty string`);
    }
    if (has(scene, 'goal')) assertPosition(scene.goal, scene, `scene ${scene.id} goal`);
  }

  assert(ids.has(pack.entrySceneId), `entry scene ${pack.entrySceneId} does not exist`);
  for (const scene of pack.scenes) {
    if (has(scene, 'nextSceneId')) {
      assert(ids.has(scene.nextSceneId), `scene ${scene.id} references missing next scene ${scene.nextSceneId}`);
    }
  }
  return pack;
}

export function createV2GameSessionV1(pack) {
  validateV2GamePackV1(pack);
  return {
    gameSessionVersion: 1,
    gameId: pack.id,
    phase: 'menu',
    sceneId: null,
    position: null,
    moves: 0,
    transitions: 0
  };
}

export function validateV2GameSessionV1(pack, state) {
  validateV2GamePackV1(pack);
  assert(isObject(state), 'state must be an object');
  assert(Object.keys(state).length === SESSION_KEYS.length && SESSION_KEYS.every((key) => has(state, key)),
    'state must contain exactly the session fields');
  assert(state.gameSessionVersion === 1, 'state.gameSessionVersion must be 1');
  assert(state.gameId === pack.id, 'state.gameId does not match pack.id');
  assert(['menu', 'playing', 'complete'].includes(state.phase), 'state.phase is invalid');
  assert(isCount(state.moves), 'state.moves must be a nonnegative safe integer');
  assert(isCount(state.transitions) && state.transitions <= state.moves,
    'state.transitions must be a nonnegative safe integer no greater than moves');

  if (state.phase === 'menu') {
    assert(state.sceneId === null && state.position === null && state.moves === 0 && state.transitions === 0,
      'menu state must have no scene, position, moves or transitions');
    return state;
  }

  const scene = sceneById(pack, state.sceneId);
  assert(scene !== undefined, `state references missing scene ${state.sceneId}`);
  assertPosition(state.position, scene, 'state.position');
  if (state.phase === 'complete') {
    assert(has(scene, 'goal') && state.position.x === scene.goal.x && state.position.y === scene.goal.y,
      'complete state must be at the scene goal');
  }
  return state;
}

export function stepV2GameSessionV1(pack, state, action) {
  validateV2GameSessionV1(pack, state);
  assert(isObject(action), 'action must be an object');
  if (action.type === 'start') {
    assert(state.phase === 'menu', 'start requires menu phase');
    const scene = sceneById(pack, pack.entrySceneId);
    return { ...copyState(state), phase: 'playing', sceneId: scene.id, position: copyPosition(scene.spawn) };
  }

  assert(action.type === 'move', `unsupported action ${action.type}`);
  assert(state.phase === 'playing', 'move requires playing phase');
  assert(Number.isSafeInteger(action.dx) && Number.isSafeInteger(action.dy)
    && Math.abs(action.dx) + Math.abs(action.dy) === 1,
  'move must use a unit cardinal delta');

  const scene = sceneById(pack, state.sceneId);
  const position = { x: state.position.x + action.dx, y: state.position.y + action.dy };
  if (position.x < 0 || position.x >= scene.width || position.y < 0 || position.y >= scene.height) {
    return copyState(state);
  }

  const next = { ...copyState(state), position, moves: state.moves + 1 };
  assert(Number.isSafeInteger(next.moves), 'move counter exceeded safe integer range');
  if (has(scene, 'exit') && position.x === scene.exit.x && position.y === scene.exit.y) {
    const destination = sceneById(pack, scene.nextSceneId);
    next.sceneId = destination.id;
    next.position = copyPosition(destination.spawn);
    next.transitions += 1;
  } else if (has(scene, 'goal') && position.x === scene.goal.x && position.y === scene.goal.y) {
    next.phase = 'complete';
  }
  return next;
}

export function gameSessionToStateSnapshotV1(pack, state) {
  validateV2GameSessionV1(pack, state);
  return {
    stateSnapshotVersion: 1,
    scene: state.sceneId ?? pack.entrySceneId,
    seed: 1,
    tick: state.moves,
    entities: [{ id: 'game.session', components: { 'game.session': copyState(state) } }]
  };
}

export function gameSessionFromStateSnapshotV1(pack, snapshot) {
  validateV2GamePackV1(pack);
  assert(isObject(snapshot) && snapshot.stateSnapshotVersion === 1, 'snapshot must be StateSnapshot v1');
  assert(snapshot.seed === 1, 'snapshot.seed must be 1');
  assert(Array.isArray(snapshot.entities) && snapshot.entities.length === 1, 'snapshot must have one game.session entity');
  const entity = snapshot.entities[0];
  assert(isObject(entity) && entity.id === 'game.session' && isObject(entity.components)
    && Object.keys(entity.components).length === 1 && has(entity.components, 'game.session'),
  'snapshot must contain only the game.session component');
  const state = entity.components['game.session'];
  validateV2GameSessionV1(pack, state);
  assert(snapshot.scene === (state.sceneId ?? pack.entrySceneId), 'snapshot.scene does not match session');
  assert(snapshot.tick === state.moves, 'snapshot.tick does not match session moves');
  return copyState(state);
}
