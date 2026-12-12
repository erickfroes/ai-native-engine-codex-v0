export const routes = ["RURURRURRDDDRDRUUUU","RRDRRURRDRLDDDDLRURRD"];
export const levels = {
  recife: {
    name: 'Recife das Brasas', depth: 120, air: 26,
    map: ["...#..*..",".#...#.#.",".*.#...#.","...##....",".#...#.*.","...#....."]
  },
  abismo: {
    name: 'Fenda Azul', depth: 680, air: 25,
    map: ["..*#...#.",".#...#.*.",".#.###.#.","...#...#.","##...#...","...#.*.#."]
  }
};

export const directions = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] };

export function dive(pack, engine, path = '') {
  if (typeof path !== 'string' || path.length > levels.recife.air + levels.abismo.air) {
    throw Error('Rota inválida');
  }
  let session = engine.stepV2GameSessionV1(pack, engine.createV2GameSessionV1(pack), { type: 'start' });
  let checkpoint = 0;
  const collected = new Set();
  for (const [index, key] of [...path].entries()) {
    const level = levels[session.sceneId];
    if (index - checkpoint >= level.air) throw Error('Sem oxigênio. Desfaça um passo ou reinicie a etapa.');
    if (!Object.hasOwn(directions, key) || session.phase !== 'playing') throw Error('Rota inválida');
    const [dx, dy] = directions[key];
    const column = session.position.x + dx;
    const row = session.position.y + dy;
    const tile = level.map[row]?.[column];
    if (!tile || tile === '#') throw Error('Passagem bloqueada. Contorne o recife.');
    const next = engine.stepV2GameSessionV1(pack, session, { type: 'move', dx, dy });
    if (tile === '*') collected.add(row * level.map[0].length + column);
    if (next.sceneId !== session.sceneId || next.phase === 'complete') {
      if (collected.size !== 3) throw Error('Recolha as três luzes antes de entrar no farol.');
      if (next.sceneId !== session.sceneId) {
        checkpoint = index + 1;
        collected.clear();
      }
    }
    session = next;
  }
  return { session, path, checkpoint, collected, air: levels[session.sceneId].air - (path.length - checkpoint) };
}

export function restoreDive(pack, engine, saved) {
  if (saved?.version !== 1 || typeof saved.path !== 'string') throw Error('Save inválido');
  const state = dive(pack, engine, saved.path);
  const restored = engine.gameSessionFromStateSnapshotV1(pack, saved.snapshot);
  if (JSON.stringify(restored) !== JSON.stringify(state.session)) throw Error('Rota incompatível com o save');
  return state;
}
