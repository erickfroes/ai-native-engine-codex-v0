const byId = id => document.getElementById(id);
const board = byId('board');
const canvas = board.getContext('2d');
const scenery = document.createElement('canvas');
scenery.width = board.width;
scenery.height = board.height;
const sprites = makeArt();
const score = soundtrack();
const slot = 'correio-da-lua:1';
const fireflies = Array.from({ length: 112 }, (_, index) => ({
  left: index * 101 % board.width, top: index * 59 % board.height, speed: 3 + index % 9
}));
let expedition;
let paintedStage;
let playingSound = true;
let animation;
let finger;
let lastSave;

function drawSprite(target, id, key, offset = 0) {
  const position = point(key);
  target.drawImage(sprites.get(id), position.x * size, position.y * size + offset);
}

function drawFrame(time) {
  const forest = forests[expedition.stage];
  if (paintedStage !== expedition.stage) {
    const layer = scenery.getContext('2d');
    forest.terrain.forEach((id, key) => drawSprite(layer, id, key));
    for (const [key, id] of [...forest.walls, ...forest.flowers]) drawSprite(layer, id, key);
    paintedStage = expedition.stage;
  }
  canvas.drawImage(scenery, 0, 0);
  const bob = Math.round(Math.sin(time / 280) * 2);
  drawSprite(canvas, 'house', forest.target);
  if (expedition.letters.length === 3) {
    const destination = point(forest.target);
    canvas.strokeStyle = '#ffdc68';
    canvas.lineWidth = 3;
    canvas.strokeRect(destination.x * size + 2, destination.y * size + 2, 44, 44);
  }
  for (const key of forest.letters) {
    if (!expedition.letters.includes(key)) drawSprite(canvas, 'letter', key, bob);
  }
  for (const key of forest.bells) {
    if (!expedition.picked.includes(key)) drawSprite(canvas, 'bell', key, -bob);
  }
  canvas.globalAlpha = expedition.freeze ? .38 : 1;
  for (const key of expedition.owls) drawSprite(canvas, 'owl', key, expedition.freeze ? 0 : bob);
  canvas.globalAlpha = 1;
  drawSprite(canvas, 'fox', cell(expedition.session.position));
  canvas.fillStyle = '#fff794';
  for (const spark of fireflies) {
    canvas.globalAlpha = .35 + .3 * Math.sin(time / 550 + spark.left);
    const left = spark.left + 10 * Math.sin(time / 1900 + spark.top);
    const top = (spark.top + time * spark.speed / 1000) % board.height;
    canvas.fillRect(Math.floor(left), Math.floor(top), 2, 2);
  }
  canvas.globalAlpha = 1;
  animation = requestAnimationFrame(drawFrame);
}

function save() {
  try {
    if (expedition.session.phase === 'complete') {
      localStorage.removeItem(slot);
      lastSave = null;
    } else if (expedition.lives) {
      lastSave = saveCampaign(expedition);
      localStorage.setItem(slot, JSON.stringify(lastSave));
    }
    byId('saving').textContent = 'Salvo automaticamente';
  } catch {
    byId('saving').textContent = 'Sem acesso ao armazenamento';
  }
}

function show(message) {
  const { session, stage, lives, freeze, inventory, letters, event } = expedition;
  const won = session.phase === 'complete';
  const phase = lives ? session.phase : 'lost';
  Object.assign(byId('game').dataset, { phase, level: stage + 1, turns: session.moves, letters: letters.length,
    lives, inventory, freeze, column: session.position.x, row: session.position.y });
  byId('menu').hidden = true;
  byId('stage').hidden = won;
  byId('win').hidden = !won;
  save();
  if (won) {
    cancelAnimationFrame(animation);
    animation = undefined;
    byId('result').textContent = 'Luma atravessou dez bosques em ' + session.moves + ' passos. Todas as cartas chegaram a tempo!';
    return;
  }
  if (!animation) drawFrame(performance.now());
  byId('chapter').textContent = 'Noite ' + String(stage + 1).padStart(2, '0') + ' / 10';
  byId('place').textContent = names[stage];
  byId('lives').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives);
  byId('mail').textContent = '✉ ' + letters.length + '/3';
  byId('turns').textContent = session.moves + ' passos';
  byId('bell').textContent = freeze ? 'Pausa · ' + freeze : 'Tocar sino × ' + inventory;
  byId('bell').disabled = !inventory || !!freeze || !lives;
  const feedback = {
    letter: 'Mais uma carta na bolsa!',
    hit: 'Uma coruja te pegou! Você manteve as cartas.',
    pickup: 'Um sino para a bolsa! Guarde para uma passagem difícil.',
    bell: 'Corujas paralisadas. Pode atravessar!',
    enter: 'Encontre as três cartas douradas e leve-as à caixa vermelha.'
  };
  byId('message').textContent = !lives ? 'Sem vidas. Recomece a fase para tentar de novo.' :
    message || (letters.length === 3 ? 'Entrega pronta! Vá até a caixa vermelha.' :
      feedback[event] || 'As corujas se aproximam a cada dois passos. Desvie ou use o sino.');
}

function act(key) {
  if (byId('game').dataset.phase !== 'playing') return;
  const next = advance(expedition, key);
  if (next === expedition) {
    byId('message').textContent = key === 'B' ? 'Sino indisponível.' : 'Caminho fechado. Contorne os obstáculos ou recolha as cartas.';
    return;
  }
  expedition = next;
  score.cue(next.event);
  show();
}

function menu() {
  cancelAnimationFrame(animation);
  animation = undefined;
  byId('game').dataset.phase = 'menu';
  byId('stage').hidden = byId('win').hidden = true;
  byId('menu').hidden = false;
  byId('resume').hidden = true;
  byId('notice').textContent = '';
  try {
    const stored = localStorage.getItem(slot);
    if (stored) {
      lastSave = JSON.parse(stored);
      const saved = loadCampaign(lastSave);
      byId('resume').textContent = 'Continuar · ' + (saved.stage + 1) + '/10';
      byId('resume').hidden = false;
    }
  } catch { byId('notice').textContent = 'Não foi possível recuperar a jornada neste navegador.'; }
}

function soundMode(enabled) {
  playingSound = score.enable(enabled);
  byId('sound').textContent = playingSound ? '♫ Som ligado' : '♫ Som desligado';
  byId('sound').setAttribute('aria-pressed', String(playingSound));
}

function launch(state) {
  expedition = state;
  soundMode(playingSound);
  score.cue('enter');
  show('Encontre as três cartas douradas e leve-as à caixa vermelha.');
}

byId('start').onclick = () => {
  if (!byId('resume').hidden && !confirm('Substituir a jornada salva e voltar à primeira noite?')) return;
  launch(begin());
};
byId('again').onclick = () => launch(begin());
byId('resume').onclick = () => launch(loadCampaign(lastSave));
byId('sound').onclick = () => soundMode(!playingSound);
byId('retry').onclick = () => launch(replay(expedition.path.slice(0, expedition.checkpoint)));
byId('home').onclick = byId('back').onclick = menu;
byId('bell').onclick = () => act('B');
for (const button of document.querySelectorAll('[data-key]')) button.onclick = () => act(button.dataset.key);
const shortcuts = { ArrowUp: 'U', ArrowRight: 'R', ArrowDown: 'D', ArrowLeft: 'L',
  KeyW: 'U', KeyD: 'R', KeyS: 'D', KeyA: 'L', KeyB: 'B' };
document.addEventListener('keydown', event => {
  const key = shortcuts[event.code];
  if (!key || event.altKey || event.metaKey || event.ctrlKey || byId('game').dataset.phase !== 'playing') return;
  event.preventDefault();
  if (!event.repeat) act(key);
});
board.onpointerdown = event => {
  board.setPointerCapture(event.pointerId);
  finger = [event.clientX, event.clientY];
};
board.onpointerup = event => {
  if (!finger) return;
  const dx = event.clientX - finger[0];
  const dy = event.clientY - finger[1];
  finger = undefined;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 12) act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
};
board.onpointercancel = () => { finger = undefined; };
menu();
