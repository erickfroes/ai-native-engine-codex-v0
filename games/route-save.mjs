export function restoreRoute(data, replayRoute, readSnapshot) {
  if (data?.version !== 1 || typeof data.path !== 'string') throw Error('Save inválido');
  const session = readSnapshot(data.snapshot);
  const state = replayRoute(data.path);
  if (JSON.stringify(session) !== JSON.stringify(state.session)) throw Error('Percurso incompatível com o save');
  return state;
}
