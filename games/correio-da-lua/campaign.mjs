import { restoreRoute } from '../route-save.mjs';
import { createV2GameSessionV1, stepV2GameSessionV1, gameSessionToStateSnapshotV1, gameSessionFromStateSnapshotV1 } from '../../engine/runtime/src/game/v2-game-session-v1.mjs';

export const width = 16;
export const height = 10;
export const names = ['Bosque do Sino', 'Lago das Fadas', 'Pinheiros de Jade', 'Vale das Brumas',
  'Pomar de Âmbar', 'Trilha do Orvalho', 'Jardim de Prata', 'Colina dos Ventos', 'Vila Estelar', 'Mirante da Lua'];
export const pack = {
  gameVersion: 1, id: 'correio-da-lua', entrySceneId: 'lua-1',
  scenes: names.map((name, index) => {
    const destination = { x: width - 1, y: index % 2 ? 8 : 1 };
    return { id: 'lua-' + (index + 1), width, height, spawn: { x: 0, y: index % 2 ? 1 : 8 },
      ...index === names.length - 1 ? { goal: destination } : { exit: destination, nextSceneId: 'lua-' + (index + 2) } };
  })
};
export const moves = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
export const cell = position => position.y * width + position.x;
export const point = index => ({ x: index % width, y: Math.floor(index / width) });
export const distance = (first, second) => Math.abs(first.x - second.x) + Math.abs(first.y - second.y);

function forest(scene, index) {
  let seed = 9127 + index * 743;
  function random(limit) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * limit);
  }
  const terrain = Array.from({ length: width * height }, () => 'ground' + random(8));
  const walls = new Map();
  for (let column = 2; column < width - 1; column += 3) {
    const gap = random(height - 1);
    const shortcut = random(height);
    for (let row = 0; row < height; row++) {
      if (row === gap || row === gap + 1 || row === shortcut || random(10) > 6 + index / 4) continue;
      walls.set(row * width + column, random(3) ? 'tree' + random(6) : 'rock' + random(4));
    }
  }
  const free = new Set(terrain.keys());
  for (const key of walls.keys()) free.delete(key);
  const target = cell(scene.exit ?? scene.goal);
  free.delete(target);
  free.delete(cell(scene.spawn));
  function place(min, max) {
    const options = [...free].filter(key => key % width >= min && key % width <= max);
    const key = options[random(options.length)];
    free.delete(key);
    return key;
  }
  const letters = [place(1, 4), place(5, 9), place(10, 14)];
  const bells = [place(1, 5), place(7, 12)];
  const owls = Array.from({ length: 1 + Math.floor(index / 3) }, () => place(6, 14));
  const flowers = Array.from({ length: 14 }, () => [place(0, 15), random(5) ? 'flower' + random(4) : 'mushroom']);
  return { terrain, walls, target, letters, bells, owls, flowers };
}

export const forests = pack.scenes.map(forest);

function enter(session, inventory, path) {
  const stage = session.transitions;
  return { session, stage, path, checkpoint: path.length, letters: [], picked: [], inventory,
    lives: 3, freeze: 0, owls: forests[stage].owls, event: 'enter' };
}

export function begin() {
  return enter(stepV2GameSessionV1(pack, createV2GameSessionV1(pack), { type: 'start' }), 1, '');
}

function chase(state, player, forest) {
  const occupied = new Set(state.owls);
  return state.owls.map((key, index) => {
    const origin = point(key);
    if ((state.session.moves + index) % 2 || distance(player, origin) > 5) return key;
    const choices = Object.values(moves).map(([dx, dy]) => ({ x: origin.x + dx, y: origin.y + dy }))
      .filter(pos => pos.x >= 0 && pos.x < width && pos.y >= 0 && pos.y < height &&
        !forest.walls.has(cell(pos)) && !occupied.has(cell(pos)) && cell(pos) !== forest.target &&
        distance(player, pos) < distance(player, origin));
    if (!choices.length) return key;
    const chosen = cell(choices[0]);
    occupied.delete(key);
    occupied.add(chosen);
    return chosen;
  });
}

export function advance(state, key) {
  if (state.session.phase !== 'playing' || !state.lives || state.path.length >= 20000) return state;
  if (key === 'B') {
    if (!state.inventory || state.freeze) return state;
    return { ...state, inventory: state.inventory - 1, freeze: 6, path: state.path + key, event: 'bell' };
  }
  if (!Object.hasOwn(moves, key)) return state;
  const [dx, dy] = moves[key];
  const forest = forests[state.stage];
  const session = stepV2GameSessionV1(pack, state.session, { type: 'move', dx, dy });
  if (session.moves === state.session.moves) return state;
  const path = state.path + key;
  if (session.phase === 'complete' || session.transitions !== state.stage) {
    if (state.letters.length !== 3) return state;
    if (session.phase === 'complete') return { ...state, session, path, event: 'complete' };
    return enter(session, state.inventory, path);
  }
  const location = cell(session.position);
  if (forest.walls.has(location)) return state;
  const owls = state.freeze ? state.owls : chase(state, session.position, forest);
  const next = { ...state, session, path, owls, freeze: Math.max(0, state.freeze - 1), event: 'move' };
  if (!state.freeze && (state.owls.includes(location) || owls.includes(location))) {
    next.lives--;
    next.owls = forest.owls;
    next.session.position = { ...pack.scenes[state.stage].spawn };
    next.event = 'hit';
    return next;
  }
  if (forest.letters.includes(location) && !state.letters.includes(location)) {
    next.letters = [...state.letters, location];
    next.event = 'letter';
  } else if (forest.bells.includes(location) && !state.picked.includes(location)) {
    next.picked = [...state.picked, location];
    next.inventory++;
    next.event = 'pickup';
  }
  return next;
}

export function replay(path) {
  if (typeof path !== 'string' || path.length > 20000) throw Error('Percurso inválido');
  let state = begin();
  for (const key of path) {
    const next = advance(state, key);
    if (next === state) throw Error('Passo inválido');
    state = next;
  }
  return state;
}

export function saveCampaign(state) {
  return { version: 1, path: state.path, snapshot: gameSessionToStateSnapshotV1(pack, state.session) };
}

export function loadCampaign(data) {
  if (data?.version !== 1) throw Error('Versão inválida');
  return restoreRoute(data, replay, snapshot => gameSessionFromStateSnapshotV1(pack, snapshot));
}
