// This source is appended to v2-game-session-v1.mjs in one inline module.
// The session core owns gameplay; this adapter owns only browser presentation.
const gameData = JSON.parse(document.getElementById('game-data').textContent);
const gamePack = gameData.pack;
const sceneSnapshots = gameData.snapshotsByScene;
const gameCanvas = document.getElementById('game-canvas');
const gameContext = gameCanvas.getContext('2d');
const gameStatus = document.getElementById('game-status');
const menuPanel = document.getElementById('menu-panel');
const gamePanel = document.getElementById('game-panel');
const saveData = document.getElementById('save-data');
const saveStorageKey = `v2-game-session-v1:${gamePack.id}`;
const spriteImages = new Map();
let gameState = createV2GameSessionV1(gamePack);
let audioContext;
let audioCues = 0;

function paintScene() {
  if (gameState.sceneId === null) return;
  const snapshot = sceneSnapshots[gameState.sceneId];
  if (!snapshot || !Array.isArray(snapshot.drawCalls)) {
    throw new Error(`Missing render snapshot for ${gameState.sceneId}`);
  }
  gameCanvas.width = snapshot.viewport.width;
  gameCanvas.height = snapshot.viewport.height;
  gameContext.fillStyle = '#101e27';
  gameContext.fillRect(0, 0, gameCanvas.width, gameCanvas.height);

  for (const call of snapshot.drawCalls) {
    const x = call.id === 'player.hero' ? gameState.position.x * 32 : call.x;
    const y = call.id === 'player.hero' ? gameState.position.y * 32 : call.y;
    const image = call.kind === 'sprite' ? spriteImages.get(call.assetSrc) : undefined;
    if (image?.ready) {
      gameContext.drawImage(image.element, x, y, call.width, call.height);
      continue;
    }
    gameContext.fillStyle = call.id === 'player.hero' ? '#f6cf64'
      : call.id.startsWith('goal.') ? '#e5b859'
        : call.id.startsWith('gate.') ? '#71d5b1'
          : gameState.sceneId === 'grove' ? '#285d51' : '#3b5260';
    gameContext.fillRect(x, y, call.width, call.height);
    gameContext.strokeStyle = 'rgba(255,255,255,.16)';
    gameContext.strokeRect(x + .5, y + .5, call.width - 1, call.height - 1);
  }
}

function preloadSprites() {
  for (const snapshot of Object.values(sceneSnapshots)) {
    for (const call of snapshot.drawCalls ?? []) {
      if (call.kind !== 'sprite' || typeof call.assetSrc !== 'string' || spriteImages.has(call.assetSrc)) continue;
      const item = { element: new Image(), ready: false };
      spriteImages.set(call.assetSrc, item);
      item.element.addEventListener('load', () => {
        item.ready = true;
        showGameState();
      });
      item.element.addEventListener('error', () => showGameState());
      item.element.src = call.assetSrc;
    }
  }
}

function showGameState(message) {
  const active = gameState.phase !== 'menu';
  menuPanel.hidden = active;
  gamePanel.hidden = !active;
  document.getElementById('hud-scene').textContent = gameState.sceneId ?? 'Menu';
  document.getElementById('hud-moves').textContent = String(gameState.moves);
  gameStatus.textContent = message ?? (gameState.phase === 'complete'
    ? 'Goal reached! Lantern Trail complete.'
    : active ? 'Use WASD or arrow keys to move.' : 'Start the game to explore.');
  Object.assign(document.body.dataset, {
    gamePhase: gameState.phase,
    sceneId: gameState.sceneId ?? '',
    playerX: gameState.position === null ? '' : String(gameState.position.x),
    playerY: gameState.position === null ? '' : String(gameState.position.y),
    moves: String(gameState.moves),
    transitions: String(gameState.transitions),
    assetReady: String([...spriteImages.values()].some((image) => image.ready)),
    audioCues: String(audioCues)
  });
  if (active) paintScene();
}

function playFeedback(kind) {
  const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof AudioContextClass !== 'function') return;
  try {
    audioContext ??= new AudioContextClass();
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = kind === 'goal' ? 880 : 560;
    volume.gain.setValueAtTime(0.09, audioContext.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.14);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.14);
    audioCues += 1;
  } catch {
    // Audio is feedback only; gameplay remains usable without Web Audio.
  }
}

document.getElementById('start-game').addEventListener('click', () => {
  if (gameState.phase !== 'menu') return;
  gameState = stepV2GameSessionV1(gamePack, gameState, { type: 'start' });
  showGameState();
  gameCanvas.focus();
});

document.addEventListener('keydown', (event) => {
  if (gameState.phase !== 'playing' || event.target === saveData) return;
  const direction = {
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
    ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
    ArrowDown: [0, 1], s: [0, 1], S: [0, 1]
  }[event.key];
  if (!direction) return;
  event.preventDefault();
  const prior = gameState;
  gameState = stepV2GameSessionV1(gamePack, gameState, {
    type: 'move', dx: direction[0], dy: direction[1]
  });
  if (gameState.transitions > prior.transitions) playFeedback('transition');
  if (gameState.phase === 'complete') playFeedback('goal');
  showGameState();
});

document.getElementById('save-game').addEventListener('click', () => {
  const snapshot = gameSessionToStateSnapshotV1(gamePack, gameState);
  const json = JSON.stringify(snapshot, null, 2);
  saveData.value = json;
  try { localStorage.setItem(saveStorageKey, json); } catch { /* file: storage may be disabled */ }
  showGameState('StateSnapshot v1 saved locally. Copy the JSON to keep it.');
  gameCanvas.focus();
});

document.getElementById('load-game').addEventListener('click', () => {
  let json = saveData.value.trim();
  if (!json) {
    try { json = localStorage.getItem(saveStorageKey) ?? ''; } catch { /* storage may be disabled */ }
  }
  try {
    if (!json) throw new Error('No saved StateSnapshot v1 found.');
    gameState = gameSessionFromStateSnapshotV1(gamePack, JSON.parse(json));
    saveData.value = json;
    showGameState('StateSnapshot v1 loaded.');
    if (gameState.phase !== 'menu') gameCanvas.focus();
  } catch (error) {
    showGameState(`Load failed: ${error.message}`);
  }
});

preloadSprites();
showGameState();
