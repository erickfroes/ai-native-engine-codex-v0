const engine = { createV2GameSessionV1, stepV2GameSessionV1, gameSessionFromStateSnapshotV1 };
const element = id => document.getElementById(id);
const board = element('board');
const context = board.getContext('2d');
const game = element('game');
const slot = 'farol-abissal:v1';
let state;
let audio;
let sound = true;
let touch;
let facing = 1;

for (let index = 0; index < 22; index++) {
  const bubble = document.createElement('i');
  const size = 3 + index % 7 * 2;
  bubble.style.cssText = 'left:' + index * 4.7 + '%;width:' + size + 'px;height:' + size +
    'px;animation-duration:' + (8 + index % 9) + 's;animation-delay:-' + index * 1.7 + 's';
  document.querySelector('.bubbles').append(bubble);
}

function chime(...notes) {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    notes.forEach((frequency, index) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + index * .11;
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(.001, start);
      gain.gain.exponentialRampToValueAtTime(.09, start + .02);
      gain.gain.exponentialRampToValueAtTime(.001, start + .4);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + .41);
    });
  } catch {
    sound = false;
    updateSound();
  }
}

function updateSound() {
  element('sound').textContent = sound ? 'Som ligado' : 'Som desligado';
  element('sound').setAttribute('aria-pressed', String(sound));
}

function circle(left, top, radius, fill) {
  context.fillStyle = fill;
  context.beginPath();
  context.arc(left, top, radius, 0, Math.PI * 2);
  context.fill();
}

function star(size, color) {
  context.fillStyle = color;
  context.beginPath();
  for (let point = 0; point < 8; point++) {
    const angle = Math.PI / 4 * point;
    const radius = point % 2 ? size * .35 : size;
    context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  context.closePath();
  context.fill();
}

function reef(seed) {
  context.save();
  context.scale(seed % 2 ? 1 : -1, 1);
  for (const [left, top, radius] of [[-22,14,27],[16,15,32],[31,28,17],[-6,35,17]]) {
    circle(left, top, radius, '#031b2c');
    circle(left, top - 4, radius - 3, '#295468');
    circle(left, top + 2, radius - 5, '#15354b');
  }
  context.lineCap = 'round';
  for (const [shift, color] of [[5,'#812e3e'],[0,'#fc7259']]) {
    context.strokeStyle = color;
    context.lineWidth = 10;
    context.beginPath();
    for (const branch of [[[0,24],[0,-7],[9,-28],[7,-40]],[[0,-1],[-25,-16],[-26,-34]],
      [[4,-16],[28,-20],[33,-31]],[[-24,-19],[-37,-23]],[[0,14],[27,4],[28,-4]]]) {
      branch.forEach(([left, top], index) => index ? context.lineTo(left, top + shift) : context.moveTo(left, top + shift));
    }
    context.stroke();
  }
  for (const [left, top] of [[7,-40],[-26,-34],[33,-31]]) circle(left, top, 5, '#ffb777');
  context.restore();
}

function beacon(ready) {
  context.save();
  context.fillStyle = '#ffefc4';
  context.beginPath();
  context.moveTo(-22,33);
  context.lineTo(-12,-14);
  context.lineTo(12,-14);
  context.lineTo(22,33);
  context.fill();
  context.fillStyle = '#e86148';
  context.fillRect(-17,4,34,11);
  context.fillRect(-22,-17,44,6);
  context.fillStyle = '#0b1e32';
  context.fillRect(-14,-38,28,21);
  context.fillRect(-25,32,50,6);
  context.fillStyle = ready ? '#ffe987' : '#6b94a2';
  context.shadowColor = '#ffd535';
  context.shadowBlur = ready ? 32 : 0;
  context.fillRect(-10,-34,20,16);
  context.fillStyle = '#ff7e52';
  context.beginPath();
  context.moveTo(-20,-37);
  context.lineTo(0,-51);
  context.lineTo(20,-37);
  context.fill();
  context.restore();
}

function paint() {
  if (!state || state.session.phase !== 'playing') return;
  const { session, collected } = state;
  const scene = expedition.scenes.find(entry => entry.id === session.sceneId);
  const target = scene.exit ?? scene.goal;
  const level = levels[scene.id];
  const water = context.createLinearGradient(0, 0, 0, board.height);
  water.addColorStop(0, scene.exit ? '#126778' : '#264771');
  water.addColorStop(1, scene.exit ? '#03283c' : '#110f34');
  context.fillStyle = water;
  context.fillRect(0, 0, board.width, board.height);
  level.map.forEach((line, row) => [...line].forEach((tile, column) => {
    const cell = row * scene.width + column;
    context.save();
    context.translate(column * 120 + 60, row * 120 + 60);
    context.beginPath();
    context.roundRect(-56, -56, 112, 112, 20);
    context.fillStyle = tile === '#' ? '#00132988' : '#98f8f50c';
    context.fill();
    context.strokeStyle = '#b4ffff25';
    context.lineWidth = 2;
    context.stroke();
    if (tile === '#') reef(cell);
    else if (tile === '*' && !collected.has(cell)) {
      context.shadowColor = '#ffc934';
      context.shadowBlur = 30;
      circle(0, 0, 31, '#ffb32b44');
      star(29, '#ffe876');
      star(15, '#fffdd2');
    } else if (column === target.x && row === target.y) beacon(collected.size === 3);
    else circle(0, 0, 4, '#a2ede843');
    context.restore();
  }));
  context.save();
  context.translate(60 + session.position.x * 120, 60 + session.position.y * 120);
  context.scale(facing, 1);
  context.shadowBlur = 12;
  context.shadowColor = '#000b23';
  context.drawImage(element('sub'), -55, -37, 110, 74);
  context.restore();
}

function show(message) {
  const { session, collected, air, checkpoint, path } = state;
  const level = levels[session.sceneId];
  const complete = session.phase === 'complete';
  Object.assign(game.dataset, { phase: session.phase, scene: session.sceneId, moves: session.moves, lights: collected.size });
  element('menu').hidden = true;
  element('ending').hidden = !complete;
  element('mission').hidden = complete;
  if (complete) {
    element('score').textContent = 'Seis luzes recuperadas em ' + session.moves + ' movimentos. ' +
      (session.moves === 40 ? 'Rota perfeita!' : 'Consegue fazer o percurso em 40?');
    return;
  }
  element('zone').textContent = level.name;
  element('depth').textContent = (session.transitions ? '02' : '01') + ' / 02 · ' + level.depth + ' m';
  element('pearls').textContent = '✦'.repeat(collected.size) + '◇'.repeat(3 - collected.size);
  element('pearls').ariaLabel = collected.size + ' de 3 luzes';
  element('oxygen').textContent = 'O₂ ' + air + '/' + level.air;
  element('oxygen').classList.toggle('low', air <= 5);
  element('undo').disabled = path.length === checkpoint;
  element('notice').textContent = !air ? 'Sem oxigênio! Desfaça um passo ou reinicie a etapa.' :
    message || (collected.size === 3 ? 'Luzes reunidas! Alcance o farol.' : 'Recolha as três luzes ✦ e evite os corais vermelhos.');
  paint();
}

function move(key) {
  if (game.dataset.phase !== 'playing') return;
  const before = state;
  try {
    state = dive(expedition, engine, state.path + key);
  } catch (error) {
    element('notice').textContent = error.message;
    chime(130);
    return;
  }
  if (key === 'L' || key === 'R') facing = directions[key][0];
  const crossed = state.session.sceneId !== before.session.sceneId;
  if (state.session.phase === 'complete') chime(392, 494, 587, 784, 988, 1175);
  else if (crossed) chime(330, 494, 660);
  else if (state.collected.size > before.collected.size) chime(740, 988);
  else chime(260);
  show(crossed ? 'Tanque recarregado! Reúna as três últimas luzes.' : '');
}

function menu() {
  Object.assign(game.dataset, { phase: 'menu', scene: '', moves: 0, lights: 0 });
  element('mission').hidden = element('ending').hidden = true;
  element('menu').hidden = false;
  element('warning').textContent = '';
  try { element('resume').hidden = !localStorage.getItem(slot); }
  catch { element('resume').hidden = true; }
}

function start() {
  facing = 1;
  state = dive(expedition, engine);
  show();
  board.focus({ preventScroll: true });
  chime(330, 494);
}

element('start').onclick = element('again').onclick = start;
element('home').onclick = element('back').onclick = menu;
element('sound').onclick = () => { sound = !sound; updateSound(); chime(440); };
element('undo').onclick = () => {
  if (state.path.length > state.checkpoint) state = dive(expedition, engine, state.path.slice(0, -1));
  show();
};
element('retry').onclick = () => {
  facing = 1;
  state = dive(expedition, engine, state.path.slice(0, state.checkpoint));
  show('Etapa reiniciada. Tanque cheio!');
};
element('save').onclick = () => {
  try {
    const snapshot = gameSessionToStateSnapshotV1(expedition, state.session);
    localStorage.setItem(slot, JSON.stringify({ version: 1, path: state.path, snapshot }));
    element('notice').textContent = 'Partida salva neste navegador. Use Continuar no menu.';
    chime(494, 660);
  } catch {
    element('notice').textContent = 'O navegador bloqueou o armazenamento local.';
  }
};
element('resume').onclick = () => {
  try {
    state = restoreDive(expedition, engine, JSON.parse(localStorage.getItem(slot)));
    show('Partida restaurada.');
  } catch {
    element('warning').textContent = 'Save inválido. Inicie uma nova expedição.';
  }
};
document.querySelectorAll('[data-dir]').forEach(button => button.onclick = () => move(button.dataset.dir));
const keys = { ArrowRight: 'R', ArrowLeft: 'L', ArrowUp: 'U', ArrowDown: 'D', KeyD: 'R', KeyA: 'L', KeyW: 'U', KeyS: 'D' };
document.addEventListener('keydown', event => {
  if (game.dataset.phase !== 'playing' || event.ctrlKey || event.metaKey || event.altKey) return;
  if (keys[event.code]) {
    event.preventDefault();
    if (!event.repeat) move(keys[event.code]);
  }
});
board.onpointerdown = event => {
  board.setPointerCapture(event.pointerId);
  touch = [event.clientX, event.clientY];
};
board.onpointerup = event => {
  if (!touch) return;
  const dx = event.clientX - touch[0];
  const dy = event.clientY - touch[1];
  touch = undefined;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
};
board.onpointercancel = () => { touch = undefined; };
element('sub').onload = paint;
menu();
