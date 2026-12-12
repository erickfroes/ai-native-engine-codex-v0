import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { extractInlineJson } from './helpers/extractInlineJson.mjs';

import {
  renderBrowserPlayableDemoHtmlV1,
  createBrowserPlayableDemoMetadataV1,
  loadSceneFile,
  buildRenderSnapshotV1,
  buildAudioBrowserPreviewMetadataV1,
  createAudioBrowserPreviewMetadataV1FromReport,
  materializeBrowserDemoAssetSrcV1,
  BROWSER_PLAYABLE_DEMO_VERSION,
  DEFAULT_BROWSER_PLAYABLE_STEP_PX
} from '../src/index.mjs';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDir, '../../..');
const v1Small2dScenePath = path.join(repoRoot, 'scenes', 'v1-small-2d.scene.json');
const audioGameFeedbackScenePath = path.join(repoRoot, 'scenes', 'audio-game-feedback.scene.json');
const audioGameFeedbackEventBankPath = path.join(repoRoot, 'scenes', 'audio-game-feedback.audio-event-bank.json');
const uiActionSemanticsScenePath = path.join(repoRoot, 'scenes', 'ui-action-semantics.scene.json');
const uiProductionScenePath = path.join(repoRoot, 'scenes', 'ui-production-screens.scene.json');
const prefabOnlyScenePath = path.join(
  repoRoot,
  'engine',
  'runtime',
  'test',
  'fixtures',
  'prefab-usage-prefab-only.scene.json'
);
const visualSpriteAssetManifestPath = path.join(repoRoot, 'fixtures', 'assets', 'visual-sprite.asset-manifest.json');
const playableLocalStateFixturePath = path.join(
  repoRoot,
  'fixtures',
  'browser-demo',
  'playable-local-state-hud-blocking.v1.json'
);

function extractInlineScript(html) {
  const match = html.match(/<script>\n([\s\S]*?)\n  <\/script>\n<\/body>/);
  assert.ok(match, 'expected inline script block');
  return match[1];
}

function createTrackedTextElement(initialValue = '') {
  let value = initialValue;
  return {
    writeCount: 0,
    get textContent() {
      return value;
    },
    set textContent(nextValue) {
      value = String(nextValue);
      this.writeCount += 1;
    }
  };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getTextElementWriteCounts(elements) {
  return Object.fromEntries(Object.entries(elements).map(([key, element]) => [key, element.writeCount]));
}

function createCanvasHarness(html, { audioContextUnavailable = false } = {}) {
  const script = extractInlineScript(html);
  const operations = [];
  const audioOperations = [];
  const imageInstances = [];
  const canvasListeners = new Map();
  const pauseButtonListeners = new Map();
  const resetButtonListeners = new Map();
  const exportStateButtonListeners = new Map();
  const importStateButtonListeners = new Map();
  const audioLiteEnableButtonListeners = new Map();
  const audioLiteTestButtonListeners = new Map();
  const animationFrames = [];
  const cancelledAnimationFrames = new Set();
  let nextAnimationFrameHandle = 1;
  const statusElement = { textContent: '' };
  const positionElement = { textContent: '' };
  const localStateTextArea = { value: '' };
  const saveLoadStatusElement = createTrackedTextElement('No local state exported.');
  const audioLiteStatusElement = createTrackedTextElement('Audio Lite disabled until user gesture.');
  const audioLiteEventCountElement = createTrackedTextElement('Audio events: 0');
  const genericElements = new Map();
  const gameplayHudElements = {
    entity: createTrackedTextElement(),
    tick: createTrackedTextElement(),
    position: createTrackedTextElement(),
    inputs: createTrackedTextElement(),
    blockedMoves: createTrackedTextElement(),
    lastInput: createTrackedTextElement(),
    lastResult: createTrackedTextElement(),
    rendering: createTrackedTextElement(),
    movementBlocking: createTrackedTextElement()
  };
  const dataElement = { textContent: extractInlineJson(html) };
  function readElementOpeningTag(id) {
    return html.match(new RegExp(`<[^>]*id="${escapeRegExp(id)}"[^>]*>`))?.[0] ?? '';
  }
  function readElementText(id) {
    const pattern = new RegExp(`<[^>]*id="${escapeRegExp(id)}"[^>]*>([^<]*)<\\/[^>]+>`);
    return html.match(pattern)?.[1] ?? '';
  }
  function createGenericElement(id) {
    const attributes = new Map();
    const listeners = new Map();
    const openingTag = readElementOpeningTag(id);
    for (const match of openingTag.matchAll(/\s([a-zA-Z0-9:-]+)(?:="([^"]*)")?/g)) {
      if (match[1] !== 'id') {
        attributes.set(match[1], match[2] ?? '');
      }
    }
    return {
      textContent: readElementText(id),
      setAttribute(name, value) {
        attributes.set(name, String(value));
      },
      removeAttribute(name) {
        attributes.delete(name);
      },
      getAttribute(name) {
        return attributes.get(name) ?? null;
      },
      hasAttribute(name) {
        return attributes.has(name);
      },
      addEventListener(eventName, handler) {
        listeners.set(eventName, handler);
      },
      click() {
        const handler = listeners.get('click');
        if (handler) {
          handler({ preventDefault() {} });
        }
      }
    };
  }
  function getGenericElementById(id) {
    let element = genericElements.get(id);
    if (!element) {
      element = createGenericElement(id);
      genericElements.set(id, element);
    }
    return element;
  }
  const pauseButton = {
    textContent: '',
    addEventListener(eventName, handler) {
      pauseButtonListeners.set(eventName, handler);
    },
    click() {
      const handler = pauseButtonListeners.get('click');
      if (handler) {
        handler({ preventDefault() {} });
      }
    }
  };
  const resetButton = {
    addEventListener(eventName, handler) {
      resetButtonListeners.set(eventName, handler);
    },
    click() {
      const handler = resetButtonListeners.get('click');
      if (handler) {
        handler({ preventDefault() {} });
      }
    }
  };
  const exportStateButton = {
    addEventListener(eventName, handler) {
      exportStateButtonListeners.set(eventName, handler);
    },
    click() {
      const handler = exportStateButtonListeners.get('click');
      if (handler) {
        handler({ preventDefault() {} });
      }
    }
  };
  const importStateButton = {
    addEventListener(eventName, handler) {
      importStateButtonListeners.set(eventName, handler);
    },
    click() {
      const handler = importStateButtonListeners.get('click');
      if (handler) {
        handler({ preventDefault() {} });
      }
    }
  };
  const audioLiteEnableButton = {
    addEventListener(eventName, handler) {
      audioLiteEnableButtonListeners.set(eventName, handler);
    },
    click() {
      const handler = audioLiteEnableButtonListeners.get('click');
      if (handler) {
        handler({ preventDefault() {} });
      }
    }
  };
  const audioLiteTestButton = {
    addEventListener(eventName, handler) {
      audioLiteTestButtonListeners.set(eventName, handler);
    },
    click() {
      const handler = audioLiteTestButtonListeners.get('click');
      if (handler) {
        handler({ preventDefault() {} });
      }
    }
  };
  const context2d = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 0,
    clearRect(...args) {
      operations.push({ method: 'clearRect', args });
    },
    fillRect(...args) {
      operations.push({ method: 'fillRect', fillStyle: this.fillStyle, args });
    },
    strokeRect(...args) {
      operations.push({ method: 'strokeRect', strokeStyle: this.strokeStyle, args });
    },
    drawImage(...args) {
      operations.push({ method: 'drawImage', args });
    }
  };
  const canvas = {
    width: 320,
    height: 180,
    focusedCount: 0,
    getContext(kind) {
      assert.equal(kind, '2d');
      return context2d;
    },
    addEventListener(eventName, handler) {
      canvasListeners.set(eventName, handler);
    },
    focus() {
      this.focusedCount += 1;
    }
  };

  class MockImage {
    constructor() {
      const state = {
        src: '',
        loaded: false,
        failed: false,
        onload: undefined,
        onerror: undefined
      };
      imageInstances.push(state);
      this._state = state;
      state.image = this;
    }

    set onload(handler) {
      this._state.onload = handler;
    }

    get onload() {
      return this._state.onload;
    }

    set onerror(handler) {
      this._state.onerror = handler;
    }

    get onerror() {
      return this._state.onerror;
    }

    set src(value) {
      this._state.src = value;
    }

    get src() {
      return this._state.src;
    }
  }

  vm.runInNewContext(script, {
    JSON,
    AudioContext: audioContextUnavailable ? undefined : class {
      constructor() {
        audioOperations.push('construct');
        this.state = 'suspended';
        this.currentTime = 0;
        this.destination = {};
      }
      resume() {
        audioOperations.push('resume');
        this.state = 'running';
        return Promise.resolve();
      }
      createOscillator() {
        audioOperations.push('oscillator');
        return {
          frequency: {},
          connect() {},
          start() { audioOperations.push('start'); },
          stop() { audioOperations.push('stop'); }
        };
      }
      createGain() {
        return { gain: {}, connect() {} };
      }
    },
    requestAnimationFrame(callback) {
      const handle = nextAnimationFrameHandle;
      nextAnimationFrameHandle += 1;
      animationFrames.push({ handle, callback });
      return handle;
    },
    cancelAnimationFrame(handle) {
      cancelledAnimationFrames.add(handle);
      const frameIndex = animationFrames.findIndex((frame) => frame.handle === handle);
      if (frameIndex !== -1) {
        animationFrames.splice(frameIndex, 1);
      }
    },
    Image: MockImage,
    document: {
      getElementById(id) {
        if (id === 'browser-playable-demo-data') {
          return dataElement;
        }
        if (id === 'browser-playable-demo-canvas') {
          return canvas;
        }
        if (id === 'browser-playable-demo-pause') {
          return pauseButton;
        }
        if (id === 'browser-playable-demo-reset') {
          return resetButton;
        }
        if (id === 'browser-playable-demo-status') {
          return statusElement;
        }
        if (id === 'browser-playable-demo-position') {
          return positionElement;
        }
        if (id === 'browser-playable-demo-export-state') {
          return exportStateButton;
        }
        if (id === 'browser-playable-demo-import-state') {
          return importStateButton;
        }
        if (id === 'browser-playable-demo-local-state') {
          return localStateTextArea;
        }
        if (id === 'browser-playable-demo-save-load-status') {
          return saveLoadStatusElement;
        }
        if (id === 'browser-gameplay-hud-entity') {
          return gameplayHudElements.entity;
        }
        if (id === 'browser-gameplay-hud-tick') {
          return gameplayHudElements.tick;
        }
        if (id === 'browser-gameplay-hud-position') {
          return gameplayHudElements.position;
        }
        if (id === 'browser-gameplay-hud-inputs') {
          return gameplayHudElements.inputs;
        }
        if (id === 'browser-gameplay-hud-blocked-moves') {
          return gameplayHudElements.blockedMoves;
        }
        if (id === 'browser-gameplay-hud-last-input') {
          return gameplayHudElements.lastInput;
        }
        if (id === 'browser-gameplay-hud-last-result') {
          return gameplayHudElements.lastResult;
        }
        if (id === 'browser-gameplay-hud-rendering') {
          return gameplayHudElements.rendering;
        }
        if (id === 'browser-gameplay-hud-movement-blocking') {
          return gameplayHudElements.movementBlocking;
        }
        if (id === 'browser-audio-lite-enable') {
          return audioLiteEnableButton;
        }
        if (id === 'browser-audio-lite-test') {
          return audioLiteTestButton;
        }
        if (id === 'browser-audio-lite-status') {
          return audioLiteStatusElement;
        }
        if (id === 'browser-audio-lite-event-count') {
          return audioLiteEventCountElement;
        }
        if (id.startsWith('browser-audio-preview-')) {
          return getGenericElementById(id);
        }
        if (id === 'browser-ui-input-preview-status' || id.startsWith('browser-ui-widget-')) {
          return getGenericElementById(id);
        }
        throw new Error(`unexpected element lookup: ${id}`);
      }
    }
  });

  return {
    audioOperations,
    animationFrames,
    canvas,
    canvasListeners,
    flushAnimationFrames(count, { startTimeMs = 1000 / 60, stepTimeMs = 1000 / 60 } = {}) {
      for (let index = 0; index < count; index += 1) {
        const frame = animationFrames.shift();
        assert.ok(frame, 'expected a scheduled animation frame');
        if (!cancelledAnimationFrames.has(frame.handle)) {
          frame.callback(startTimeMs + (index * stepTimeMs));
        }
      }
    },
    operations,
    genericElements,
    getGenericElementById,
    gameplayHudElements,
    audioLiteEnableButton,
    audioLiteEventCountElement,
    audioLiteStatusElement,
    audioLiteTestButton,
    importStateButton,
    imageInstances,
    localStateTextArea,
    pauseButton,
    positionElement,
    resetButton,
    saveLoadStatusElement,
    exportStateButton,
    statusElement
  };
}

function extractControlledPosition(statusText) {
  const match = statusText.match(/at \((-?\d+), (-?\d+)\)/);
  assert.ok(match, `expected controlled position in status: ${statusText}`);
  return [Number(match[1]), Number(match[2])];
}

function createTutorialSnapshot() {
  return {
    renderSnapshotVersion: 1,
    scene: 'tutorial',
    tick: 4,
    viewport: {
      width: 320,
      height: 180
    },
    drawCalls: [
      { kind: 'rect', id: 'camera.main', x: 0, y: 4, width: 16, height: 16, layer: 0 },
      { kind: 'rect', id: 'player.hero', x: 0, y: 0, width: 16, height: 16, layer: 0 }
    ]
  };
}

function createMovementBlockedScene() {
  return {
    version: 1,
    metadata: { name: 'movement-blocking-blocked-fixture' },
    systems: ['core.loop'],
    entities: [
      {
        id: 'player.hero',
        components: [
          {
            kind: 'transform',
            version: 1,
            replicated: false,
            fields: { x: 0, y: 0 }
          },
          {
            kind: 'collision.bounds',
            version: 1,
            replicated: false,
            fields: { width: 8, height: 8, solid: true }
          }
        ]
      },
      {
        id: 'wall.block',
        components: [
          {
            kind: 'transform',
            version: 1,
            replicated: false,
            fields: { x: 8, y: 0 }
          },
          {
            kind: 'collision.bounds',
            version: 1,
            replicated: false,
            fields: { width: 8, height: 8, solid: true }
          }
        ]
      }
    ],
    assetRefs: []
  };
}

function createMovementOpenScene() {
  const scene = createMovementBlockedScene();
  scene.metadata.name = 'movement-blocking-open-fixture';
  scene.entities[1].components[0].fields.x = 20;
  return scene;
}

function createAudioLiteScene() {
  const scene = createMovementBlockedScene();
  scene.metadata.name = 'audio-lite-browser-fixture';
  scene.entities.push(
    {
      id: 'audio.step',
      components: [
        {
          kind: 'audio.clip',
          version: 1,
          replicated: false,
          fields: {
            clipId: 'sfx.step',
            kind: 'sfx',
            volume: 0.75,
            trigger: 'onMove'
          }
        }
      ]
    },
    {
      id: 'audio.bump',
      components: [
        {
          kind: 'audio.clip',
          version: 1,
          replicated: false,
          fields: {
            clipId: 'sfx.bump',
            kind: 'sfx',
            trigger: 'onBlockedMove'
          }
        }
      ]
    },
    {
      id: 'audio.start',
      components: [
        {
          kind: 'audio.clip',
          version: 1,
          replicated: false,
          fields: {
            clipId: 'music.start',
            kind: 'music',
            loop: true,
            trigger: 'onDemoStart'
          }
        }
      ]
    },
    {
      id: 'audio.manual',
      components: [
        {
          kind: 'audio.clip',
          version: 1,
          replicated: false,
          fields: {
            clipId: 'sfx.manual',
            kind: 'sfx',
            trigger: 'manual'
          }
        }
      ]
    }
  );
  return scene;
}

function createSpriteAnimationScene() {
  return {
    version: 1,
    metadata: { name: 'sprite-animation-browser-fixture' },
    systems: ['core.loop'],
    entities: [
      {
        id: 'player.hero',
        components: [
          {
            kind: 'transform',
            version: 1,
            replicated: false,
            fields: { x: 0, y: 0 }
          },
          {
            kind: 'visual.sprite',
            version: 1,
            replicated: false,
            fields: {
              assetId: 'player.sprite',
              width: 16,
              height: 16
            }
          },
          {
            kind: 'visual.sprite.animation',
            version: 1,
            replicated: false,
            fields: {
              animationId: 'player.idle',
              assetId: 'player.sprite',
              frameWidth: 16,
              frameHeight: 16,
              frames: [
                { x: 0, y: 0 },
                { x: 16, y: 0 }
              ],
              fps: 8,
              loop: true,
              state: 'idle'
            }
          }
        ]
      }
    ],
    assetRefs: []
  };
}

function createUiSystemScene() {
  return {
    version: 1,
    metadata: { name: 'ui-system-browser-fixture' },
    systems: ['core.loop'],
    entities: [
      {
        id: 'camera.main',
        components: [
          {
            kind: 'camera.viewport',
            version: 1,
            replicated: false,
            fields: { x: 4, y: 0, width: 64, height: 48 }
          }
        ]
      },
      {
        id: 'player.hero',
        components: [
          {
            kind: 'transform',
            version: 1,
            replicated: false,
            fields: { x: 4, y: 0 }
          }
        ]
      },
      {
        id: 'ui.hidden',
        components: [
          {
            kind: 'ui.screen',
            version: 1,
            replicated: false,
            fields: {
              screenId: 'hud.hidden',
              active: false,
              layer: 0,
              widgets: [
                {
                  id: 'hidden.label',
                  kind: 'label',
                  text: 'Hidden',
                  x: 0,
                  y: 0
                }
              ]
            }
          }
        ]
      },
      {
        id: 'ui.title',
        components: [
          {
            kind: 'ui.screen',
            version: 1,
            replicated: false,
            fields: {
              screenId: 'hud.title',
              layer: 1,
              widgets: [
                {
                  id: 'title.label',
                  kind: 'label',
                  text: 'Ready',
                  x: 8,
                  y: 4
                }
              ]
            }
          }
        ]
      },
      {
        id: 'ui.hud',
        components: [
          {
            kind: 'ui.screen',
            version: 1,
            replicated: false,
            fields: {
              screenId: 'hud.main',
              layer: 10,
              widgets: [
                {
                  id: 'hud.root',
                  kind: 'panel',
                  x: 0,
                  y: 0,
                  width: 64,
                  height: 16,
                  children: [
                    {
                      id: 'score.label',
                      kind: 'label',
                      text: 'Score: 000',
                      x: 4,
                      y: 4
                    }
                  ]
                }
              ]
            }
          }
        ]
      }
    ],
    assetRefs: []
  };
}

function createMovementTileBlockedScene() {
  return {
    version: 1,
    metadata: { name: 'movement-blocking-tile-blocked-fixture' },
    systems: ['core.loop'],
    entities: [
      {
        id: 'player.hero',
        components: [
          {
            kind: 'transform',
            version: 1,
            replicated: false,
            fields: { x: 0, y: 0 }
          },
          {
            kind: 'collision.bounds',
            version: 1,
            replicated: false,
            fields: { width: 8, height: 8, solid: true }
          }
        ]
      },
      {
        id: 'map.walls',
        components: [
          {
            kind: 'tile.layer',
            version: 1,
            replicated: false,
            fields: {
              tileWidth: 8,
              tileHeight: 8,
              columns: 2,
              rows: 1,
              tiles: [[0, 1]],
              palette: {
                0: { kind: 'empty' },
                1: { kind: 'rect', solid: true }
              }
            }
          }
        ]
      }
    ],
    assetRefs: []
  };
}

function createMovementCameraTileBlockedScene() {
  return {
    version: 1,
    metadata: { name: 'movement-blocking-camera-tile-blocked-fixture' },
    systems: ['core.loop'],
    entities: [
      {
        id: 'camera.main',
        components: [
          {
            kind: 'camera.viewport',
            version: 1,
            replicated: false,
            fields: { x: 4, y: 0, width: 64, height: 48 }
          }
        ]
      },
      {
        id: 'player.hero',
        components: [
          {
            kind: 'transform',
            version: 1,
            replicated: false,
            fields: { x: 4, y: 0 }
          },
          {
            kind: 'collision.bounds',
            version: 1,
            replicated: false,
            fields: { width: 4, height: 8, solid: true }
          }
        ]
      },
      {
        id: 'map.walls',
        components: [
          {
            kind: 'tile.layer',
            version: 1,
            replicated: false,
            fields: {
              tileWidth: 8,
              tileHeight: 8,
              columns: 2,
              rows: 1,
              tiles: [[0, 1]],
              palette: {
                0: { kind: 'empty' },
                1: { kind: 'rect', solid: true }
              }
            }
          }
        ]
      }
    ],
    assetRefs: []
  };
}

function createMovementBlockingSnapshot(sceneName = 'movement-blocking-blocked-fixture') {
  return {
    renderSnapshotVersion: 1,
    scene: sceneName,
    tick: 0,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'rect', id: 'player.hero', x: 0, y: 0, width: 16, height: 16, layer: 0 },
      { kind: 'rect', id: 'wall.block', x: 8, y: 0, width: 16, height: 16, layer: 0 }
    ]
  };
}

function createMovementTileBlockingSnapshot() {
  return {
    renderSnapshotVersion: 1,
    scene: 'movement-blocking-tile-blocked-fixture',
    tick: 0,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'rect', id: 'map.walls.tile.0.1', x: 8, y: 0, width: 8, height: 8, layer: 0 },
      { kind: 'rect', id: 'player.hero', x: 0, y: 0, width: 16, height: 16, layer: 0 }
    ]
  };
}

function createMovementCameraTileBlockingSnapshot() {
  return {
    renderSnapshotVersion: 1,
    scene: 'movement-blocking-camera-tile-blocked-fixture',
    tick: 0,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'rect', id: 'map.walls.tile.0.1', x: 4, y: 0, width: 8, height: 8, layer: 0 },
      { kind: 'rect', id: 'player.hero', x: 0, y: 0, width: 8, height: 8, layer: 0 }
    ]
  };
}

function createSpriteSnapshot() {
  return {
    renderSnapshotVersion: 1,
    scene: 'sprite-scene',
    tick: 2,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'sprite', id: 'player.hero', assetId: 'player.sprite', x: 0, y: 0, width: 16, height: 16, layer: 0 },
      { kind: 'rect', id: 'camera.frame', x: 20, y: 4, width: 12, height: 12, layer: 1 }
    ]
  };
}

function createSpriteSnapshotWithAssetSources() {
  return {
    renderSnapshotVersion: 1,
    scene: 'sprite-scene',
    tick: 2,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'sprite', id: 'player.hero', assetId: 'player.sprite', assetSrc: 'images/player.png', x: 0, y: 0, width: 16, height: 16, layer: 0 }
    ]
  };
}

function createSpriteSnapshotWithFailingAssetSources() {
  return {
    renderSnapshotVersion: 1,
    scene: 'sprite-scene',
    tick: 2,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'sprite', id: 'player.hero', assetId: 'player.sprite', assetSrc: 'images/missing.png', x: 0, y: 0, width: 16, height: 16, layer: 0 }
    ]
  };
}

function createTileLayerSnapshot() {
  return {
    renderSnapshotVersion: 1,
    scene: 'tile-layer-fixture',
    tick: 0,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'rect', id: 'map.ground.tile.0.0', x: 0, y: 0, width: 16, height: 16, layer: -10 },
      { kind: 'rect', id: 'map.ground.tile.0.1', x: 16, y: 0, width: 16, height: 16, layer: -10 },
      { kind: 'rect', id: 'map.ground.tile.1.0', x: 0, y: 16, width: 16, height: 16, layer: -10 }
    ]
  };
}

function createCameraViewportSnapshot() {
  return {
    renderSnapshotVersion: 1,
    scene: 'camera-viewport-fixture',
    tick: 0,
    viewport: {
      width: 160,
      height: 90
    },
    drawCalls: [
      { kind: 'rect', id: 'map.ground.tile.0.0', x: -8, y: -4, width: 16, height: 16, layer: -10 },
      { kind: 'rect', id: 'map.ground.tile.0.1', x: 8, y: -4, width: 16, height: 16, layer: -10 },
      { kind: 'sprite', id: 'player.hero', assetId: 'player.sprite', x: 22, y: 36, width: 20, height: 24, layer: 2 }
    ]
  };
}

function createMultiSpriteSnapshotWithEscapedAssetSources() {
  return {
    renderSnapshotVersion: 1,
    scene: 'sprite-scene',
    tick: 2,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      {
        kind: 'sprite',
        id: 'player.hero',
        assetId: 'player.sprite',
        assetSrc: 'images/player & "hero" </script><script>alert("x")</script>.png',
        x: 0,
        y: 0,
        width: 16,
        height: 16,
        layer: 0
      },
      {
        kind: 'sprite',
        id: 'camera.icon',
        assetId: 'camera.icon',
        assetSrc: 'images/camera-icon.png',
        x: 20,
        y: 4,
        width: 12,
        height: 12,
        layer: 1
      }
    ]
  };
}

function assertNoForbiddenBrowserDemoHtmlSurface(html) {
  assert.doesNotMatch(
    html,
    /<script[^>]+src=|<link[^>]+href=|fetch\(|XMLHttpRequest|WebSocket|import\(|setTimeout|setInterval|Date\.now|new Date|performance\.now|toISOString|localStorage|sessionStorage|IndexedDB/
  );
}

test('renderBrowserPlayableDemoHtmlV1 returns deterministic HTML with canvas and keyboard capture', () => {
  const htmlA = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero',
      stepPx: DEFAULT_BROWSER_PLAYABLE_STEP_PX
    }
  });
  const htmlB = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero',
      stepPx: DEFAULT_BROWSER_PLAYABLE_STEP_PX
    }
  });

  assert.equal(htmlA, htmlB);
  assert.match(htmlA, /^<!DOCTYPE html>/);
  assert.match(htmlA, /<canvas id="browser-playable-demo-canvas"/);
  assert.match(htmlA, /tabindex="0"/);
  assert.match(htmlA, /<section class="frame" aria-labelledby="browser-playable-demo-instructions-title">/);
  assert.match(htmlA, /<h2 id="browser-playable-demo-instructions-title">tutorial Browser Playable Demo<\/h2>/);
  assert.match(htmlA, /Click the canvas and use WASD or Arrow Keys to move\./);
  assert.match(htmlA, /<ul class="controls-list" aria-label="Controls">/);
  assert.match(htmlA, /W or ArrowUp moves up by 4 px\./);
  assert.match(htmlA, /A or ArrowLeft moves left by 4 px\./);
  assert.match(htmlA, /S or ArrowDown moves down by 4 px\./);
  assert.match(htmlA, /D or ArrowRight moves right by 4 px\./);
  assert.match(
    htmlA,
    /aria-describedby="browser-playable-demo-instructions browser-playable-demo-status"/
  );
  assert.match(htmlA, /<p id="browser-playable-demo-position" class="hud" aria-live="polite">Position: x 0, y 0<\/p>/);
  assert.match(htmlA, /function updatePositionHud\(\)/);
  assert.match(htmlA, /positionElement\.textContent = "Position: x " \+ controlled\.x \+ ", y " \+ controlled\.y;/);
  assert.match(htmlA, /<button id="browser-playable-demo-reset" type="button" aria-controls="browser-playable-demo-canvas">Reset position<\/button>/);
  assert.match(htmlA, /function resetControlledPosition\(\)/);
  assert.match(htmlA, /resetButton\.addEventListener\("click"/);
  assert.doesNotMatch(htmlA, /localStorage/);
  assert.match(htmlA, /addEventListener\("keydown"/);
  assert.match(htmlA, /id="browser-playable-demo-pause"/);
  assert.match(htmlA, /requestAnimationFrame\(renderFrame\)/);
  assert.match(htmlA, /scheduleRedrawLoop\(\)/);
  assert.match(htmlA, /id="browser-playable-demo-reset"/);
  assert.match(htmlA, /ArrowRight/);
  assert.match(htmlA, /KeyD/);
  assert.match(htmlA, /ArrowLeft/);
  assert.match(htmlA, /KeyA/);
  assert.match(htmlA, /ArrowUp/);
  assert.match(htmlA, /KeyW/);
  assert.match(htmlA, /ArrowDown/);
  assert.match(htmlA, /KeyS/);
  assert.match(htmlA, /4 px per keydown/);
  assert.match(htmlA, /Pause rendering/);
  assert.match(htmlA, />Reset position<\/button>/);
  assert.doesNotMatch(htmlA, /<script[^>]+src=/);
  assertNoForbiddenBrowserDemoHtmlSurface(htmlA);
  assert.equal(BROWSER_PLAYABLE_DEMO_VERSION, 1);
});

test('renderBrowserPlayableDemoHtmlV1 keeps canvas focus affordances and stable local instructions', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero',
      stepPx: DEFAULT_BROWSER_PLAYABLE_STEP_PX
    }
  });
  const harness = createCanvasHarness(html);
  const click = harness.canvasListeners.get('click');
  const focusCountBeforeClick = harness.canvas.focusedCount;

  assert.match(html, /tabindex="0"/);
  assert.match(html, /aria-label="Browser playable demo canvas"/);
  assert.match(
    html,
    /Click the canvas, then use Arrow Keys or WASD to move the highlighted rectangle by 4 px per keydown\./
  );
  assert.match(html, />Pause rendering<\/button>/);
  assert.match(html, />Reset position<\/button>/);
  assert.equal(typeof click, 'function');

  click();

  assert.equal(harness.canvas.focusedCount, focusCountBeforeClick + 1);
});

test('renderBrowserPlayableDemoHtmlV1 renders deterministic empty HTML when drawCalls is empty', () => {
  const renderSnapshot = {
    renderSnapshotVersion: 1,
    scene: 'empty-scene',
    tick: 0,
    viewport: {
      width: 32,
      height: 24
    },
    drawCalls: []
  };

  const first = renderBrowserPlayableDemoHtmlV1({
    title: 'empty-scene Browser Playable Demo',
    renderSnapshot
  });
  const second = renderBrowserPlayableDemoHtmlV1({
    title: 'empty-scene Browser Playable Demo',
    renderSnapshot
  });

  assert.equal(first, second);
  assert.match(
    first,
    /<canvas id="browser-playable-demo-canvas" data-browser-demo-version="1" data-scene="empty-scene" data-tick="0" data-controllable-entity="" width="32" height="24" tabindex="0"/
  );
  assert.ok(first.includes('"drawCalls":[]'));
  assert.match(first, /No controllable rect\. Step 4 px\./);
  assert.match(first, /<button id="browser-playable-demo-reset" type="button" aria-controls="browser-playable-demo-canvas" disabled>Reset position<\/button>/);
});

test('renderBrowserPlayableDemoHtmlV1 escapes HTML and JSON payload safely', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'Arena <Demo> & "alpha"',
    renderSnapshot: {
      renderSnapshotVersion: 1,
      scene: 'arena </script><script>alert("x")</script> & "alpha"',
      tick: 2,
      viewport: {
        width: 64,
        height: 48
      },
      drawCalls: [
        {
          kind: 'rect',
          id: 'player </script><script>alert("id")</script> & "ally"',
          x: 1,
          y: 2,
          width: 3,
          height: 4,
          layer: 0
        }
      ]
    },
    metadata: {
      controllableEntityId: 'player </script><script>alert("id")</script> & "ally"'
    }
  });

  assert.match(html, /<title>Arena &lt;Demo&gt; &amp; &quot;alpha&quot;<\/title>/);
  assert.match(html, /<h1>Arena &lt;Demo&gt; &amp; &quot;alpha&quot;<\/h1>/);
  assert.match(
    html,
    /data-scene="arena &lt;\/script&gt;&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; &quot;alpha&quot;"/
  );
  assert.ok(
    html.includes(
      '"scene":"arena \\u003C/script\\u003E\\u003Cscript\\u003Ealert(\\"x\\")\\u003C/script\\u003E \\u0026 \\"alpha\\""'
    )
  );
  assert.ok(
    html.includes(
      '"id":"player \\u003C/script\\u003E\\u003Cscript\\u003Ealert(\\"id\\")\\u003C/script\\u003E \\u0026 \\"ally\\""'
    )
  );
  assert.doesNotMatch(html, /<\/script><script>/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|https?:\/\//);
  assertNoForbiddenBrowserDemoHtmlSurface(html);
});

test('renderBrowserPlayableDemoHtmlV1 preserves snapshot order for multiple rect draw calls', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'multi-rect Browser Playable Demo',
    renderSnapshot: {
      renderSnapshotVersion: 1,
      scene: 'multi-rect',
      tick: 2,
      viewport: {
        width: 64,
        height: 48
      },
      drawCalls: [
        {
          kind: 'rect',
          id: 'background',
          x: 0,
          y: 0,
          width: 64,
          height: 48,
          layer: -1
        },
        {
          kind: 'rect',
          id: 'mid',
          x: 10,
          y: 12,
          width: 20,
          height: 8,
          layer: 1
        },
        {
          kind: 'rect',
          id: 'front',
          x: 14,
          y: 18,
          width: 6,
          height: 6,
          layer: 9
        }
      ]
    },
    metadata: {
      controllableEntityId: 'mid'
    }
  });

  assert.ok(html.indexOf('"id":"background"') < html.indexOf('"id":"mid"'));
  assert.ok(html.indexOf('"id":"mid"') < html.indexOf('"id":"front"'));
  assert.match(
    html,
    /<canvas id="browser-playable-demo-canvas" data-browser-demo-version="1" data-scene="multi-rect" data-tick="2" data-controllable-entity="mid" width="64" height="48" tabindex="0"/
  );
});

test('renderBrowserPlayableDemoHtmlV1 renders tile layer rect drawCalls with Canvas 2D primitives', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tile-layer-fixture Browser Playable Demo',
    renderSnapshot: createTileLayerSnapshot()
  });
  const harness = createCanvasHarness(html);

  assert.match(html, /fillRect\(/);
  assert.match(html, /strokeRect\(/);
  assertNoForbiddenBrowserDemoHtmlSurface(html);
  assert.ok(html.indexOf('"id":"map.ground.tile.0.0"') < html.indexOf('"id":"map.ground.tile.1.0"'));
  assert.equal(harness.imageInstances.length, 0);
  assert.equal(harness.operations.some((entry) => entry.method === 'drawImage'), false);

  const fillRects = harness.operations.filter((entry) => entry.method === 'fillRect');
  const strokeRects = harness.operations.filter((entry) => entry.method === 'strokeRect');
  assert.ok(fillRects.some((entry) => entry.args.join(',') === '0,0,16,16'));
  assert.ok(fillRects.some((entry) => entry.args.join(',') === '16,0,16,16'));
  assert.ok(fillRects.some((entry) => entry.args.join(',') === '0,16,16,16'));
  assert.equal(strokeRects.length >= 3, true);
});

test('renderBrowserPlayableDemoHtmlV1 renders camera-shifted drawCalls without extra camera logic', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'camera-viewport-fixture Browser Playable Demo',
    renderSnapshot: createCameraViewportSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);

  assert.match(html, /"viewport":\{"height":90,"width":160\}/);
  assert.match(html, /"id":"map\.ground\.tile\.0\.0"/);
  assert.match(html, /"x":-8,"y":-4/);
  assert.match(html, /"id":"player\.hero"/);
  assert.match(html, /"assetId":"player\.sprite"/);

  const fillRects = harness.operations.filter((entry) => entry.method === 'fillRect');
  assert.ok(fillRects.some((entry) => entry.args.join(',') === '-8,-4,16,16'));
  assert.ok(fillRects.some((entry) => entry.args.join(',') === '8,-4,16,16'));
  assert.ok(fillRects.some((entry) => entry.args.join(',') === '22,36,20,24'));
});

test('renderBrowserPlayableDemoHtmlV1 accepts sprite drawCalls and keeps deterministic rect fallback behavior', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'sprite-scene Browser Playable Demo',
    renderSnapshot: createSpriteSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.ok(html.includes('"kind":"sprite"'));
  assert.ok(html.includes('"assetId":"player.sprite"'));

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  const highlightedRects = harness.operations.filter(
    (entry) => entry.method === 'fillRect' && entry.fillStyle === '#b74f2a'
  );
  assert.deepEqual(highlightedRects[0].args, [0, 0, 16, 16]);
  assert.deepEqual(highlightedRects[1].args, [4, 0, 16, 16]);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(4, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 creates sprite images and uses drawImage after they load', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'sprite-scene Browser Playable Demo',
    renderSnapshot: createSpriteSnapshotWithAssetSources(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.equal(harness.imageInstances.length, 1);
  assert.equal(harness.imageInstances[0].src, 'images/player.png');

  const fallbackDrawsBeforeLoad = harness.operations.filter((entry) => entry.method === 'drawImage').length;
  assert.equal(fallbackDrawsBeforeLoad, 0);
  assert.ok(harness.operations.some((entry) => entry.method === 'fillRect'), 'expected image fallback before load');

  harness.operations.length = 0;
  assert.equal(typeof harness.imageInstances[0].onload, 'function');
  harness.imageInstances[0].onload();

  const drawImageCalls = harness.operations.filter((entry) => entry.method === 'drawImage');
  assert.equal(drawImageCalls.length, 1);
  assert.equal(typeof keydown, 'function');

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  const drawImageCallsAfterInput = harness.operations.filter((entry) => entry.method === 'drawImage');
  assert.ok(drawImageCallsAfterInput.length > drawImageCalls.length);
});

test('renderBrowserPlayableDemoHtmlV1 consumes Sprite Animation v1 as an opt-in local sprite-sheet animation', () => {
  const scene = createSpriteAnimationScene();
  const snapshot = createSpriteSnapshotWithAssetSources();
  const defaultHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'sprite-animation-browser-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
  });
  const animatedHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'sprite-animation-browser-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { spriteAnimation: true })
  });
  const harness = createCanvasHarness(animatedHtml);

  assert.doesNotMatch(defaultHtml, /"spriteAnimation":/);
  assert.match(animatedHtml, /"spriteAnimation":\{/);
  assert.match(animatedHtml, /"scene":"sprite-animation-browser-fixture"/);

  harness.operations.length = 0;
  assert.equal(typeof harness.imageInstances[0].onload, 'function');
  harness.imageInstances[0].onload();

  const initialDrawImageCalls = harness.operations.filter((entry) => entry.method === 'drawImage');
  assert.equal(initialDrawImageCalls.length, 1);
  assert.deepEqual(initialDrawImageCalls[0].args, [harness.imageInstances[0].image, 0, 0, 16, 16, 0, 0, 16, 16]);

  harness.operations.length = 0;
  harness.flushAnimationFrames(2, { startTimeMs: 10_000, stepTimeMs: 125 });

  const animatedDrawImageCalls = harness.operations.filter((entry) => entry.method === 'drawImage');
  assert.ok(animatedDrawImageCalls.length >= 1);
  assert.deepEqual(animatedDrawImageCalls[0].args, [harness.imageInstances[0].image, 0, 0, 16, 16, 0, 0, 16, 16]);
  assert.deepEqual(animatedDrawImageCalls[1].args, [harness.imageInstances[0].image, 16, 0, 16, 16, 0, 0, 16, 16]);

  harness.operations.length = 0;
  harness.resetButton.click();
  harness.flushAnimationFrames(2, { startTimeMs: 20_000, stepTimeMs: 125 });
  const resetDrawImageCalls = harness.operations.filter((entry) => entry.method === 'drawImage');
  assert.deepEqual(resetDrawImageCalls.slice(0, 3).map((entry) => entry.args[1]), [0, 0, 16]);

  harness.pauseButton.click();
  harness.operations.length = 0;
  harness.pauseButton.click();
  harness.flushAnimationFrames(2, { startTimeMs: 30_000, stepTimeMs: 125 });
  const resumedDrawImageCalls = harness.operations.filter((entry) => entry.method === 'drawImage');
  assert.deepEqual(resumedDrawImageCalls.slice(0, 3).map((entry) => entry.args[1]), [16, 16, 0]);
});

test('renderBrowserPlayableDemoHtmlV1 falls back visually when sprite image fails to load', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'sprite-fallback Browser Playable Demo',
    renderSnapshot: createSpriteSnapshotWithFailingAssetSources(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);

  assert.equal(harness.imageInstances.length, 1);
  assert.equal(harness.imageInstances[0].src, 'images/missing.png');
  harness.operations.length = 0;
  assert.equal(typeof harness.imageInstances[0].onerror, 'function');
  harness.imageInstances[0].onerror();

  const fallbackRects = harness.operations.filter((entry) => entry.method === 'fillRect');
  assert.ok(fallbackRects.some((entry) => entry.fillStyle === '#b74f2a'), 'expected fallback rect stroke on load error');
});

test('renderBrowserPlayableDemoHtmlV1 safely embeds escaped assetSrc and isolates multiple sprite image states', () => {
  const firstAssetSrc = 'images/player & "hero" </script><script>alert("x")</script>.png';
  const secondAssetSrc = 'images/camera-icon.png';
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'sprite-escape Browser Playable Demo',
    renderSnapshot: createMultiSpriteSnapshotWithEscapedAssetSources(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const inlineJson = extractInlineJson(html);
  const harness = createCanvasHarness(html);

  assertNoForbiddenBrowserDemoHtmlSurface(html);
  assert.doesNotMatch(html, /<\/script><script>/);
  assert.match(inlineJson, /\\u0026/);
  assert.match(inlineJson, /\\u003C\/script\\u003E\\u003Cscript\\u003Ealert/);
  assert.deepEqual(
    harness.imageInstances.map((image) => image.src),
    [firstAssetSrc, secondAssetSrc]
  );

  assert.equal(harness.operations.filter((entry) => entry.method === 'drawImage').length, 0);
  assert.ok(
    harness.operations.some(
      (entry) => entry.method === 'fillRect' && entry.args.join(',') === '0,0,16,16'
    ),
    'expected fallback rect before first sprite load'
  );
  assert.ok(
    harness.operations.some(
      (entry) => entry.method === 'fillRect' && entry.args.join(',') === '20,4,12,12'
    ),
    'expected fallback rect before second sprite load'
  );

  harness.operations.length = 0;
  harness.imageInstances[1].onerror();

  assert.equal(harness.operations.filter((entry) => entry.method === 'drawImage').length, 0);
  assert.ok(
    harness.operations.some(
      (entry) => entry.method === 'fillRect' && entry.args.join(',') === '20,4,12,12'
    ),
    'expected failed second sprite to keep rect fallback'
  );

  harness.operations.length = 0;
  harness.imageInstances[0].onload();

  assert.equal(harness.operations.filter((entry) => entry.method === 'drawImage').length, 1);
  assert.ok(
    harness.operations.some(
      (entry) => entry.method === 'fillRect' && entry.args.join(',') === '20,4,12,12'
    ),
    'expected failed second sprite fallback after first sprite load'
  );
});

test('renderBrowserPlayableDemoHtmlV1 keeps fully inherited prefab-backed sprite assetSrc local and stable with assetManifestPath', async () => {
  const scene = await loadSceneFile(prefabOnlyScenePath);
  const snapshot = materializeBrowserDemoAssetSrcV1(
    await buildRenderSnapshotV1(scene, {
      assetManifestPath: visualSpriteAssetManifestPath
    }),
    visualSpriteAssetManifestPath
  );
  const html = renderBrowserPlayableDemoHtmlV1({
    title: `${snapshot.scene} Browser Playable Demo`,
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
  });
  const harness = createCanvasHarness(html);

  assertNoForbiddenBrowserDemoHtmlSurface(html);
  assert.match(html, /prefab-usage-prefab-only-fixture Browser Playable Demo/);
  assert.match(html, /"assetId":"player\.sprite"/);
  assert.match(html, /"assetSrc":"file:\/\/\/[^"]+images\/player\.png"/);
  assert.equal(harness.imageInstances.length, 1);
  assert.match(harness.imageInstances[0].src, /^file:\/\/\/.*images\/player\.png$/);

  harness.operations.length = 0;
  assert.equal(typeof harness.imageInstances[0].onload, 'function');
  harness.imageInstances[0].onload();

  const drawImageCalls = harness.operations.filter((entry) => entry.method === 'drawImage');
  assert.ok(drawImageCalls.length >= 1);
  assert.deepEqual(drawImageCalls[0].args.slice(-4), [4, 3, 16, 16]);
});

test('renderBrowserPlayableDemoHtmlV1 falls back to the first rect when player.hero is absent', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'fallback Browser Playable Demo',
    renderSnapshot: {
      renderSnapshotVersion: 1,
      scene: 'fallback-scene',
      tick: 1,
      viewport: {
        width: 64,
        height: 48
      },
      drawCalls: [
        { kind: 'rect', id: 'camera.main', x: 0, y: 4, width: 16, height: 16, layer: 0 },
        { kind: 'rect', id: 'npc.guide', x: 10, y: 12, width: 8, height: 8, layer: 1 }
      ]
    },
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.equal(typeof keydown, 'function');
  assert.match(html, /data-controllable-entity="camera\.main"/);

  keydown({
    code: 'ArrowDown',
    preventDefault() {}
  });

  assert.match(harness.statusElement.textContent, /Controlled rect camera\.main at \(0, 8\)/);
});

test('renderBrowserPlayableDemoHtmlV1 moves the nominated controllable rect by the fixed step', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.equal(typeof keydown, 'function');
  assert.equal(harness.canvas.focusedCount > 0, true);

  let prevented = false;
  keydown({
    code: 'ArrowRight',
    preventDefault() {
      prevented = true;
    }
  });

  assert.equal(prevented, true);
  const highlightedRects = harness.operations.filter(
    (entry) => entry.method === 'fillRect' && entry.fillStyle === '#b74f2a'
  );
  assert.deepEqual(highlightedRects[0].args, [0, 0, 16, 16]);
  assert.deepEqual(highlightedRects[1].args, [4, 0, 16, 16]);
  assert.equal(harness.positionElement.textContent, 'Position: x 4, y 0');
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(4, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 keeps blocked scenes freely movable without movementBlocking metadata', () => {
  const snapshot = createMovementBlockingSnapshot();
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'movement-blocking-blocked-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(createMovementBlockedScene(), snapshot)
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.doesNotMatch(html, /"movementBlocking"/);
  assert.doesNotMatch(html, /"gameplayHud"/);
  assert.doesNotMatch(html, /browser-gameplay-hud/);

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 4, y 0');
  assert.match(harness.statusElement.textContent, /Inputs 1/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(4, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 embeds Browser Gameplay HUD Lite only when gameplayHud metadata is enabled', () => {
  const snapshot = createTutorialSnapshot();
  const metadata = createBrowserPlayableDemoMetadataV1(
    {
      entities: [
        { id: 'player.hero' },
        { id: 'camera.main' }
      ]
    },
    snapshot,
    { gameplayHud: true }
  );
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.deepEqual(metadata, {
    controllableEntityId: 'player.hero',
    stepPx: 4,
    gameplayHud: {
      enabled: true,
      movementBlockingEnabled: false,
      snapshotTick: 4
    }
  });
  assert.match(html, /id="browser-gameplay-hud"/);
  assert.match(html, /"gameplayHud":\{"enabled":true,"movementBlockingEnabled":false,"snapshotTick":4\}/);
  assert.equal(harness.gameplayHudElements.entity.textContent, 'player.hero');
  assert.equal(harness.gameplayHudElements.tick.textContent, '4');
  assert.equal(harness.gameplayHudElements.position.textContent, 'x 0, y 0');
  assert.equal(harness.gameplayHudElements.inputs.textContent, '0');
  assert.equal(harness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(harness.gameplayHudElements.lastInput.textContent, 'none');
  assert.equal(harness.gameplayHudElements.lastResult.textContent, 'idle');
  assert.equal(harness.gameplayHudElements.rendering.textContent, 'running');
  assert.equal(harness.gameplayHudElements.movementBlocking.textContent, 'disabled');

  const hudWriteCountsAfterInitialRender = getTextElementWriteCounts(harness.gameplayHudElements);
  harness.flushAnimationFrames(3);
  assert.deepEqual(getTextElementWriteCounts(harness.gameplayHudElements), hudWriteCountsAfterInitialRender);

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.gameplayHudElements.position.textContent, 'x 4, y 0');
  assert.equal(harness.gameplayHudElements.inputs.textContent, '1');
  assert.equal(harness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(harness.gameplayHudElements.lastInput.textContent, 'ArrowRight');
  assert.equal(harness.gameplayHudElements.lastResult.textContent, 'moved');

  keydown({
    code: 'KeyQ',
    preventDefault() {
      assert.fail('invalid local inputs must not call preventDefault');
    }
  });

  assert.equal(harness.gameplayHudElements.inputs.textContent, '1');
  assert.equal(harness.gameplayHudElements.lastInput.textContent, 'KeyQ');
  assert.equal(harness.gameplayHudElements.lastResult.textContent, 'ignored');

  harness.pauseButton.click();
  assert.equal(harness.gameplayHudElements.rendering.textContent, 'paused');
  harness.pauseButton.click();
  assert.equal(harness.gameplayHudElements.rendering.textContent, 'running');

  harness.resetButton.click();
  assert.equal(harness.gameplayHudElements.position.textContent, 'x 0, y 0');
  assert.equal(harness.gameplayHudElements.inputs.textContent, '0');
  assert.equal(harness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(harness.gameplayHudElements.lastInput.textContent, 'none');
  assert.equal(harness.gameplayHudElements.lastResult.textContent, 'reset');
});

test('renderBrowserPlayableDemoHtmlV1 embeds Playable Save/Load Lite only when metadata is enabled', () => {
  const snapshot = createTutorialSnapshot();
  const scene = {
    entities: [
      { id: 'player.hero' },
      { id: 'camera.main' }
    ]
  };
  const defaultMetadata = createBrowserPlayableDemoMetadataV1(scene, snapshot);
  const defaultHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: defaultMetadata
  });
  const saveLoadMetadata = createBrowserPlayableDemoMetadataV1(scene, snapshot, { playableSaveLoad: true });
  const saveLoadHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: saveLoadMetadata
  });

  assert.equal('playableSaveLoad' in defaultMetadata, false);
  assert.doesNotMatch(defaultHtml, /"playableSaveLoad":/);
  assert.doesNotMatch(defaultHtml, /browser-playable-save-load/);
  assert.deepEqual(saveLoadMetadata.playableSaveLoad, {
    enabled: true,
    kind: 'browser.playable-demo.local-state',
    version: 1
  });
  assert.match(saveLoadHtml, /id="browser-playable-save-load"/);
  assert.match(saveLoadHtml, /id="browser-playable-demo-export-state"/);
  assert.match(saveLoadHtml, /id="browser-playable-demo-import-state"/);
  assert.match(saveLoadHtml, /id="browser-playable-demo-local-state"/);
  assert.match(
    saveLoadHtml,
    /"playableSaveLoad":\{"enabled":true,"kind":"browser\.playable-demo\.local-state","version":1\}/
  );
  assertNoForbiddenBrowserDemoHtmlSurface(saveLoadHtml);
});

test('renderBrowserPlayableDemoHtmlV1 omits Playable Save/Load Lite controls without a controllable entity', () => {
  const renderSnapshot = {
    renderSnapshotVersion: 1,
    scene: 'empty-scene',
    tick: 0,
    viewport: {
      width: 32,
      height: 24
    },
    drawCalls: []
  };
  const metadata = createBrowserPlayableDemoMetadataV1(
    {
      entities: []
    },
    renderSnapshot,
    { playableSaveLoad: true }
  );
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'empty-scene Browser Playable Demo',
    renderSnapshot,
    metadata
  });

  assert.equal(metadata.playableSaveLoad.enabled, true);
  assert.doesNotMatch(html, /"playableSaveLoad":/);
  assert.doesNotMatch(html, /browser-playable-save-load/);
  assertNoForbiddenBrowserDemoHtmlSurface(html);
});

test('renderBrowserPlayableDemoHtmlV1 exports and imports Playable Save/Load Lite local state', async () => {
  const scene = await loadSceneFile(v1Small2dScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'v1-small-2d Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      movementBlocking: true,
      gameplayHud: true,
      playableSaveLoad: true
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');
  const keydownEvent = (code) => ({ code, preventDefault() {} });

  assertNoForbiddenBrowserDemoHtmlSurface(html);
  assert.match(html, /id="browser-gameplay-hud"/);
  assert.match(html, /id="browser-playable-save-load"/);
  assert.equal(harness.saveLoadStatusElement.textContent, 'No local state exported.');

  harness.exportStateButton.click();
  const initialState = JSON.parse(harness.localStateTextArea.value);

  assert.deepEqual(initialState, {
    version: 1,
    kind: 'browser.playable-demo.local-state',
    sceneId: 'v1-small-2d',
    tick: 0,
    controlledEntityId: 'player.hero',
    positions: [{ entityId: 'player.hero', x: 0, y: 8 }],
    options: {
      movementBlocking: true,
      gameplayHud: true,
      playableSaveLoad: true
    },
    gameplayHud: {
      inputs: 0,
      blockedMoves: 0,
      lastInput: 'none',
      lastResult: 'idle'
    }
  });
  assert.equal(harness.saveLoadStatusElement.textContent, 'Local state exported.');

  keydown(keydownEvent('ArrowDown'));
  harness.exportStateButton.click();
  const movedState = JSON.parse(harness.localStateTextArea.value);

  assert.deepEqual(movedState.positions, [{ entityId: 'player.hero', x: 0, y: 12 }]);
  assert.deepEqual(movedState.gameplayHud, {
    inputs: 1,
    blockedMoves: 0,
    lastInput: 'ArrowDown',
    lastResult: 'moved'
  });

  keydown(keydownEvent('ArrowDown'));
  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 16');
  assert.equal(harness.gameplayHudElements.inputs.textContent, '2');

  const fixtureState = JSON.parse(await readFile(playableLocalStateFixturePath, 'utf8'));
  harness.localStateTextArea.value = JSON.stringify(fixtureState, null, 2);
  harness.importStateButton.click();

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 8');
  assert.equal(harness.gameplayHudElements.position.textContent, 'x 0, y 8');
  assert.equal(harness.gameplayHudElements.inputs.textContent, '1');
  assert.equal(harness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(harness.gameplayHudElements.lastInput.textContent, 'ArrowDown');
  assert.equal(harness.gameplayHudElements.lastResult.textContent, 'moved');
  assert.equal(harness.saveLoadStatusElement.textContent, 'Local state imported.');

  const partialState = {
    ...movedState,
    gameplayHud: undefined,
    positions: [{ entityId: 'player.hero', x: 0, y: 16 }]
  };
  delete partialState.gameplayHud;
  harness.localStateTextArea.value = JSON.stringify(partialState, null, 2);
  harness.importStateButton.click();

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 16');
  assert.equal(harness.gameplayHudElements.position.textContent, 'x 0, y 16');
  assert.equal(harness.gameplayHudElements.inputs.textContent, '0');
  assert.equal(harness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(harness.gameplayHudElements.lastInput.textContent, 'none');
  assert.equal(harness.gameplayHudElements.lastResult.textContent, 'loaded');

  harness.localStateTextArea.value = '{';
  harness.importStateButton.click();
  assert.match(harness.saveLoadStatusElement.textContent, /^Import failed:/);
  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 16');

  const importGuardCases = [
    [{ ...movedState, version: 2 }, 'version must be 1'],
    [{ ...movedState, kind: 'savegame' }, 'kind is unsupported'],
    [{ ...movedState, sceneId: 'other-scene' }, 'sceneId does not match this demo'],
    [{ ...movedState, tick: 1 }, 'tick does not match this demo'],
    [{ ...movedState, controlledEntityId: 'npc.other' }, 'controlledEntityId does not match this demo'],
    [
      {
        ...movedState,
        options: {
          movementBlocking: true,
          gameplayHud: false,
          playableSaveLoad: true
        }
      },
      'options.gameplayHud does not match this demo'
    ]
  ];

  for (const [state, expectedError] of importGuardCases) {
    harness.localStateTextArea.value = JSON.stringify(state, null, 2);
    harness.importStateButton.click();
    assert.equal(harness.saveLoadStatusElement.textContent, `Import failed: ${expectedError}`);
    assert.equal(harness.positionElement.textContent, 'Position: x 0, y 16');
  }

  const blockedState = {
    ...movedState,
    positions: [{ entityId: 'player.hero', x: 8, y: 8 }]
  };
  harness.localStateTextArea.value = JSON.stringify(blockedState, null, 2);
  harness.importStateButton.click();

  assert.equal(harness.saveLoadStatusElement.textContent, 'Import failed: position is blocked in this demo');
  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 16');
});

test('renderBrowserPlayableDemoHtmlV1 rejects gameplay HUD metadata when movementBlocking state drifts', () => {
  const snapshot = createTutorialSnapshot();

  assert.throws(
    () =>
      renderBrowserPlayableDemoHtmlV1({
        title: 'tutorial Browser Playable Demo',
        renderSnapshot: snapshot,
        metadata: {
          controllableEntityId: 'player.hero',
          stepPx: DEFAULT_BROWSER_PLAYABLE_STEP_PX,
          gameplayHud: {
            enabled: true,
            movementBlockingEnabled: true,
            snapshotTick: snapshot.tick
          }
        }
      }),
    /metadata\.gameplayHud\.movementBlockingEnabled.*metadata\.movementBlocking\.enabled/
  );
});

test('renderBrowserPlayableDemoHtmlV1 embeds UI System v1 as an opt-in screen-space overlay', () => {
  const scene = createUiSystemScene();
  const snapshot = {
    renderSnapshotVersion: 1,
    scene: 'ui-system-browser-fixture',
    tick: 0,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: [
      { kind: 'rect', id: 'player.hero', x: 0, y: 0, width: 8, height: 8, layer: 0 }
    ]
  };
  const defaultHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'ui-system-browser-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
  });
  const uiHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'ui-system-browser-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { uiSystem: true })
  });

  assert.doesNotMatch(defaultHtml, /"uiSystem":/);
  assert.doesNotMatch(defaultHtml, /id="browser-ui-system"/);
  assert.match(uiHtml, /"uiSystem":\{"enabled":true,"scene":"ui-system-browser-fixture"/);
  assert.match(uiHtml, /id="browser-ui-system"/);
  assert.match(uiHtml, /data-screen-id="hud\.title"/);
  assert.match(uiHtml, /data-screen-id="hud\.main"/);
  assert.match(uiHtml, /id="browser-ui-widget-hud\.title-title\.label" data-widget-id="title\.label"/);
  assert.match(uiHtml, /id="browser-ui-widget-hud\.main-hud\.root" data-widget-id="hud\.root"/);
  assert.match(uiHtml, /id="browser-ui-widget-hud\.main-score\.label" data-widget-id="score\.label"/);
  assert.match(uiHtml, />Ready<\/div>/);
  assert.match(uiHtml, />Score: 000<\/div>/);
  assert.doesNotMatch(uiHtml, /data-screen-id="hud\.hidden"/);
  assert.doesNotMatch(uiHtml, /id="browser-ui-widget-hud\.hidden-hidden\.label"/);
  assert.ok(uiHtml.indexOf('data-screen-id="hud.title"') < uiHtml.indexOf('data-screen-id="hud.main"'));
  assert.match(uiHtml, /id="browser-ui-widget-hud\.title-title\.label"[^>]+left:12\.5%;top:8\.333333333333332%/);
  assert.doesNotMatch(uiHtml, /"uiInputStepReportVersion":/);
  assert.doesNotMatch(uiHtml, /"uiExplicitInputStepReportVersion":/);
  assert.doesNotMatch(uiHtml, /"uiExplicitInputVersion":/);
});

test('renderBrowserPlayableDemoHtmlV1 enables Browser UI Input Preview v1 only with explicit metadata', async () => {
  const scene = await loadSceneFile(uiActionSemanticsScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const uiSystemHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'ui-action-semantics Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { uiSystem: true })
  });
  const previewHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'ui-action-semantics Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      uiSystem: true,
      browserUiInputPreview: true
    })
  });

  assert.doesNotMatch(uiSystemHtml, /"browserUiInputPreview":/);
  assert.doesNotMatch(uiSystemHtml, /browser-ui-input-preview/);
  assert.doesNotMatch(uiSystemHtml, /uiKey/);
  assert.doesNotMatch(uiSystemHtml, /uiP=payload\.metadata\.browserUiInputPreview/);
  assert.doesNotMatch(uiSystemHtml, /browserUiInputPreviewEnabled/);
  assert.match(previewHtml, /"browserUiInputPreview":\{"actionCandidates":\[/);
  assert.match(previewHtml, /"browserUiInputPreviewVersion":1/);
  assert.match(previewHtml, /"sourceUiExplicitInputStepReportVersion":1/);
  assert.match(previewHtml, /"uiExplicitInputVersion":1/);
  assert.match(previewHtml, /id="browser-ui-input-preview-status"/);
  assert.match(previewHtml, /data-ui-preview-action-id="menu\.start-mission"/);
  assert.match(previewHtml, /data-ui-preview-action-id="menu\.continue-mission"/);
  assert.match(previewHtml, /id="browser-ui-widget-menu\.main-menu\.start"[^>]+data-ui-preview-focus="true"/);
  assert.doesNotMatch(previewHtml, /id="browser-ui-widget-hud\.main-hud\.score"[^>]+data-ui-preview-action-id/);
  assert.equal(Buffer.byteLength(previewHtml, 'utf8') - Buffer.byteLength(uiSystemHtml, 'utf8') <= 3 * 1024, true);
  assertNoForbiddenBrowserDemoHtmlSurface(previewHtml);
});

test('renderBrowserPlayableDemoHtmlV1 drives Browser UI Input Preview v1 from canvas keyboard input', async () => {
  const scene = await loadSceneFile(uiActionSemanticsScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'ui-action-semantics Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      uiSystem: true,
      browserUiInputPreview: true
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');
  const statusElement = harness.getGenericElementById('browser-ui-input-preview-status');
  const startElement = harness.getGenericElementById('browser-ui-widget-menu.main-menu.start');
  const continueElement = harness.getGenericElementById('browser-ui-widget-menu.main-menu.continue');
  let prevented = false;

  assert.equal(startElement.getAttribute('data-ui-preview-focus'), 'true');
  assert.equal(continueElement.hasAttribute('data-ui-preview-focus'), false);
  assert.equal(statusElement.textContent, 'UI focus: menu.start-mission');

  keydown({
    code: 'ArrowDown',
    preventDefault() {
      prevented = true;
    }
  });

  assert.equal(prevented, true);
  assert.equal(startElement.hasAttribute('data-ui-preview-focus'), false);
  assert.equal(continueElement.getAttribute('data-ui-preview-focus'), 'true');
  assert.equal(statusElement.textContent, 'UI focus: menu.continue-mission');
  assert.equal(harness.positionElement.textContent, 'Position: none');

  keydown({
    code: 'Enter',
    preventDefault() {}
  });

  assert.equal(continueElement.getAttribute('data-ui-preview-activated'), 'true');
  assert.equal(statusElement.textContent, 'UI activated: menu.continue-mission');
});

test('renderBrowserPlayableDemoHtmlV1 keeps Browser UI Input Preview v1 local no-op for screens without actions', async () => {
  const scene = await loadSceneFile(uiProductionScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'ui-production-screens Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      uiSystem: true,
      browserUiInputPreview: true
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');
  const statusElement = harness.getGenericElementById('browser-ui-input-preview-status');

  assert.match(html, /"browserUiInputPreview":\{"actionCandidates":\[\]/);
  assert.match(html, /NO_ACTIONS_AVAILABLE/);
  assert.equal(statusElement.textContent, 'UI focus: none');

  keydown({
    code: 'ArrowDown',
    preventDefault() {}
  });

  assert.equal(statusElement.textContent, 'UI preview noop: no actions');
  assert.equal(harness.positionElement.textContent, 'Position: none');
});

test('renderBrowserPlayableDemoHtmlV1 lets movement continue when Browser UI Input Preview v1 has no actions', () => {
  const scene = createUiSystemScene();
  const snapshot = {
    renderSnapshotVersion: 1,
    scene: 'ui-system-no-actions-controllable',
    tick: 0,
    viewport: { width: 64, height: 48 },
    drawCalls: [
      { kind: 'rect', id: 'player.hero', x: 4, y: 0, width: 8, height: 8, layer: 0 }
    ]
  };
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'ui-system no actions Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      uiSystem: true,
      browserUiInputPreview: true
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');
  const statusElement = harness.getGenericElementById('browser-ui-input-preview-status');

  assert.match(html, /"browserUiInputPreview":\{"actionCandidates":\[\]/);
  assert.equal(harness.positionElement.textContent, 'Position: x 4, y 0');

  keydown({
    code: 'ArrowDown',
    preventDefault() {}
  });

  assert.equal(statusElement.textContent, 'UI preview noop: no actions');
  assert.equal(harness.positionElement.textContent, 'Position: x 4, y 4');
});

test('createBrowserPlayableDemoMetadataV1 requires UI System for Browser UI Input Preview v1', () => {
  const scene = createUiSystemScene();
  const snapshot = {
    renderSnapshotVersion: 1,
    scene: 'ui-system-browser-fixture',
    tick: 0,
    viewport: {
      width: 64,
      height: 48
    },
    drawCalls: []
  };

  assert.throws(
    () => createBrowserPlayableDemoMetadataV1(scene, snapshot, { browserUiInputPreview: true }),
    /metadata\.browserUiInputPreview.*metadata\.uiSystem/
  );
});

test('renderBrowserPlayableDemoHtmlV1 blocks movement against solid entity bounds when movementBlocking is enabled', () => {
  const scene = createMovementBlockedScene();
  const snapshot = createMovementBlockingSnapshot();
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'movement-blocking-blocked-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { movementBlocking: true })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.match(html, /"movementBlocking":\{"blockers":\[\{"height":8,"id":"wall\.block","width":8,"x":8,"y":0\}\],"controllableBounds":\{"height":8,"offsetX":0,"offsetY":0,"width":8\},"enabled":true\}/);

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 0');
  assert.match(harness.statusElement.textContent, /Inputs 0/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(0, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 increments Browser Gameplay HUD Lite blocked moves with movementBlocking enabled', () => {
  const scene = createMovementBlockedScene();
  const snapshot = createMovementBlockingSnapshot();
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'movement-blocking-blocked-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      movementBlocking: true,
      gameplayHud: true
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.match(html, /"gameplayHud":\{"enabled":true,"movementBlockingEnabled":true,"snapshotTick":0\}/);
  assert.equal(harness.gameplayHudElements.movementBlocking.textContent, 'enabled');

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 0');
  assert.equal(harness.gameplayHudElements.position.textContent, 'x 0, y 0');
  assert.equal(harness.gameplayHudElements.inputs.textContent, '0');
  assert.equal(harness.gameplayHudElements.blockedMoves.textContent, '1');
  assert.equal(harness.gameplayHudElements.lastInput.textContent, 'ArrowRight');
  assert.equal(harness.gameplayHudElements.lastResult.textContent, 'blocked');
});

test('renderBrowserPlayableDemoHtmlV1 embeds Audio Lite only when audioLite metadata is enabled', () => {
  const scene = createAudioLiteScene();
  const snapshot = createMovementBlockingSnapshot('audio-lite-browser-fixture');
  const defaultHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-lite-browser-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
  });
  const audioHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-lite-browser-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      audioLite: true,
      movementBlocking: true
    })
  });

  assertNoForbiddenBrowserDemoHtmlSurface(defaultHtml);
  assert.doesNotMatch(defaultHtml, /"audioLite":/);
  assert.doesNotMatch(defaultHtml, /browser-audio-lite/);

  assertNoForbiddenBrowserDemoHtmlSurface(audioHtml);
  assert.match(audioHtml, /id="browser-audio-lite"/);
  assert.match(audioHtml, /"audioLite":\{"clips":\[/);
  assert.match(audioHtml, /"clipId":"sfx\.step"/);
  assert.match(audioHtml, /"trigger":"onBlockedMove"/);
  assert.match(audioHtml, /Audio Lite disabled until user gesture/);
});

test('renderBrowserPlayableDemoHtmlV1 records Audio Lite diagnostic cues for manual, moved and blocked events', () => {
  const scene = createAudioLiteScene();
  const snapshot = createMovementBlockingSnapshot('audio-lite-browser-fixture');
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-lite-browser-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      audioLite: true,
      movementBlocking: true
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.equal(harness.audioLiteEventCountElement.textContent, 'Audio events: 0');
  assert.equal(harness.audioLiteStatusElement.textContent, 'Audio Lite disabled until user gesture.');

  harness.audioLiteEnableButton.click();

  assert.equal(harness.audioLiteEventCountElement.textContent, 'Audio events: 1');
  assert.match(harness.audioLiteStatusElement.textContent, /onDemoStart/);

  harness.audioLiteTestButton.click();
  assert.equal(harness.audioLiteEventCountElement.textContent, 'Audio events: 2');
  assert.match(harness.audioLiteStatusElement.textContent, /manual/);

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 0');
  assert.equal(harness.audioLiteEventCountElement.textContent, 'Audio events: 3');
  assert.match(harness.audioLiteStatusElement.textContent, /onBlockedMove/);

  keydown({
    code: 'ArrowDown',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 4');
  assert.equal(harness.audioLiteEventCountElement.textContent, 'Audio events: 4');
  assert.match(harness.audioLiteStatusElement.textContent, /onMove/);
});

test('renderBrowserPlayableDemoHtmlV1 embeds Audio Browser Preview v1 only when audioBrowserPreview metadata is enabled', async () => {
  const scene = await loadSceneFile(audioGameFeedbackScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const defaultHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-game-feedback Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
  });
  const previewHtml = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-game-feedback Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      audioBrowserPreview: await buildAudioBrowserPreviewMetadataV1(audioGameFeedbackEventBankPath, {
        sceneAbsolutePath: audioGameFeedbackScenePath
      })
    })
  });

  assertNoForbiddenBrowserDemoHtmlSurface(defaultHtml);
  assert.doesNotMatch(defaultHtml, /"audioBrowserPreview":/);
  assert.doesNotMatch(defaultHtml, /browser-audio-preview/);

  assertNoForbiddenBrowserDemoHtmlSurface(previewHtml);
  assert.match(previewHtml, /id="browser-audio-preview"/);
  assert.match(previewHtml, /browser-audio-preview-event-scene\.start/);
  assert.match(previewHtml, /browser-audio-preview-event-ui\.navigate/);
  assert.match(previewHtml, /browser-audio-preview-event-ui\.activate/);
  assert.match(previewHtml, /browser-audio-preview-event-player\.move/);
  assert.match(previewHtml, /browser-audio-preview-event-player\.blocked/);
  assert.match(previewHtml, /browser-audio-preview-event-manual\.preview/);
  assert.equal(Buffer.byteLength(previewHtml, 'utf8') - Buffer.byteLength(defaultHtml, 'utf8') <= 3 * 1024, true);
});

test('renderBrowserPlayableDemoHtmlV1 records Audio Browser Preview v1 cues for manual and ui events', async () => {
  const scene = await loadSceneFile(audioGameFeedbackScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-game-feedback Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      uiSystem: true,
      browserUiInputPreview: true,
      audioBrowserPreview: await buildAudioBrowserPreviewMetadataV1(audioGameFeedbackEventBankPath, {
        sceneAbsolutePath: audioGameFeedbackScenePath
      })
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');
  const previewStatusElement = harness.getGenericElementById('browser-audio-preview-status');

  assert.equal(previewStatusElement.textContent, 'Preview waits for input.');
  assert.deepEqual(harness.audioOperations, []);

  harness.getGenericElementById('browser-audio-preview-event-scene.start').click();
  assert.equal(previewStatusElement.textContent, 'Preview: scene.start (1).');
  assert.deepEqual(harness.audioOperations, ['construct', 'resume', 'oscillator', 'start', 'stop']);

  keydown({
    code: 'ArrowDown',
    preventDefault() {}
  });
  assert.equal(previewStatusElement.textContent, 'Preview: ui.navigate (2).');

  keydown({
    code: 'Enter',
    preventDefault() {}
  });
  assert.equal(previewStatusElement.textContent, 'Preview: ui.activate (3).');

  harness.getGenericElementById('browser-audio-preview-event-manual.preview').click();
  assert.equal(previewStatusElement.textContent, 'Preview: manual.preview (4).');
});

test('renderBrowserPlayableDemoHtmlV1 reports silent fallback when AudioContext is unavailable', async () => {
  const scene = await loadSceneFile(audioGameFeedbackScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-game-feedback Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      audioBrowserPreview: await buildAudioBrowserPreviewMetadataV1(audioGameFeedbackEventBankPath, {
        sceneAbsolutePath: audioGameFeedbackScenePath
      })
    })
  });
  const harness = createCanvasHarness(html, { audioContextUnavailable: true });
  harness.getGenericElementById('browser-audio-preview-event-manual.preview').click();
  assert.equal(harness.getGenericElementById('browser-audio-preview-status').textContent, 'Audio unavailable: manual.preview (1).');
  assert.deepEqual(harness.audioOperations, []);
});

test('renderBrowserPlayableDemoHtmlV1 records Audio Browser Preview v1 cues for movement events', async () => {
  const scene = await loadSceneFile(audioGameFeedbackScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'audio-game-feedback Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      movementBlocking: true,
      audioBrowserPreview: await buildAudioBrowserPreviewMetadataV1(audioGameFeedbackEventBankPath, {
        sceneAbsolutePath: audioGameFeedbackScenePath
      })
    })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');
  const previewStatusElement = harness.getGenericElementById('browser-audio-preview-status');

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });
  assert.equal(previewStatusElement.textContent, 'Preview: player.blocked (1).');

  keydown({
    code: 'ArrowDown',
    preventDefault() {}
  });
  assert.equal(previewStatusElement.textContent, 'Preview: player.move (2).');
});

test('createBrowserPlayableDemoMetadataV1 rejects Audio Browser Preview v1 together with Audio Lite', async () => {
  const scene = await loadSceneFile(audioGameFeedbackScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const audioBrowserPreview = await buildAudioBrowserPreviewMetadataV1(audioGameFeedbackEventBankPath, {
    sceneAbsolutePath: audioGameFeedbackScenePath
  });

  assert.throws(
    () => createBrowserPlayableDemoMetadataV1(scene, snapshot, {
      audioLite: true,
      audioBrowserPreview
    }),
    /metadata\.audioLite.*metadata\.audioBrowserPreview/
  );
});

test('Audio Browser Preview v1 rejects mismatched scenes, duplicate and unsupported events', async () => {
  await assert.rejects(
    buildAudioBrowserPreviewMetadataV1(audioGameFeedbackEventBankPath, {
      sceneAbsolutePath: v1Small2dScenePath
    }),
    /audio event bank scene mismatch/
  );

  const baseReport = {
    ok: true,
    scene: 'audio-game-feedback',
    sceneAbsolutePath: audioGameFeedbackScenePath,
    banks: [
      { events: [{ eventId: 'scene.start' }] },
      { events: [{ eventId: 'scene.start' }] }
    ]
  };
  assert.throws(() => createAudioBrowserPreviewMetadataV1FromReport(baseReport), /duplicate audio browser preview eventId/);
  assert.throws(
    () => createAudioBrowserPreviewMetadataV1FromReport({
      ...baseReport,
      banks: [{ events: [{ eventId: 'unsupported.event' }] }]
    }),
    /unsupported audio browser preview eventId/
  );
});

test('renderBrowserPlayableDemoHtmlV1 rejects invalid Audio Browser Preview metadata', async () => {
  const scene = await loadSceneFile(audioGameFeedbackScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const render = (audioBrowserPreview) => renderBrowserPlayableDemoHtmlV1({
    title: 'audio-game-feedback Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: { audioBrowserPreview }
  });
  assert.throws(() => render({ enabled: true, audioBrowserPreviewVersion: 2, events: [] }), /audioBrowserPreviewVersion/);
  assert.throws(() => render({ enabled: true, audioBrowserPreviewVersion: 1, events: ['scene.start', 'scene.start'] }), /must be unique/);
});

test('renderBrowserPlayableDemoHtmlV1 preserves all canonical V1 small 2D browser modes', async () => {
  const scene = await loadSceneFile(v1Small2dScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const renderCanonicalDemo = (overrides = {}) =>
    renderBrowserPlayableDemoHtmlV1({
      title: 'v1-small-2d Browser Playable Demo',
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, overrides)
    });
  const createKeydownEvent = (code) => ({ code, preventDefault() {} });

  const defaultHtml = renderCanonicalDemo();
  const defaultHarness = createCanvasHarness(defaultHtml);
  const defaultKeydown = defaultHarness.canvasListeners.get('keydown');

  assertNoForbiddenBrowserDemoHtmlSurface(defaultHtml);
  assert.doesNotMatch(defaultHtml, /"gameplayHud":/);
  assert.doesNotMatch(defaultHtml, /"movementBlocking":/);

  defaultKeydown(createKeydownEvent('ArrowRight'));

  assert.equal(defaultHarness.positionElement.textContent, 'Position: x 4, y 8');
  assert.match(defaultHarness.statusElement.textContent, /Inputs 1/);

  const blockingHtml = renderCanonicalDemo({ movementBlocking: true });
  const blockingHarness = createCanvasHarness(blockingHtml);
  const blockingKeydown = blockingHarness.canvasListeners.get('keydown');

  assertNoForbiddenBrowserDemoHtmlSurface(blockingHtml);
  assert.match(
    blockingHtml,
    /"movementBlocking":\{"blockers":\[\{"height":4,"id":"map\.ground\.tile\.2\.3","width":4,"x":8,"y":8\},\{"height":8,"id":"wall\.block","width":8,"x":20,"y":8\}\],"controllableBounds":\{"height":8,"offsetX":0,"offsetY":0,"width":8\},"enabled":true\}/
  );

  blockingKeydown(createKeydownEvent('ArrowRight'));
  assert.equal(blockingHarness.positionElement.textContent, 'Position: x 0, y 8');
  assert.match(blockingHarness.statusElement.textContent, /Inputs 0/);

  blockingKeydown(createKeydownEvent('ArrowDown'));
  assert.equal(blockingHarness.positionElement.textContent, 'Position: x 0, y 12');
  assert.match(blockingHarness.statusElement.textContent, /Inputs 1/);

  const hudHtml = renderCanonicalDemo({ gameplayHud: true });
  const hudHarness = createCanvasHarness(hudHtml);
  const hudKeydown = hudHarness.canvasListeners.get('keydown');

  assertNoForbiddenBrowserDemoHtmlSurface(hudHtml);
  assert.match(hudHtml, /id="browser-gameplay-hud"/);
  assert.doesNotMatch(hudHtml, /"movementBlocking":/);
  assert.equal(hudHarness.gameplayHudElements.position.textContent, 'x 0, y 8');
  assert.equal(hudHarness.gameplayHudElements.movementBlocking.textContent, 'disabled');

  hudKeydown(createKeydownEvent('ArrowRight'));

  assert.equal(hudHarness.gameplayHudElements.position.textContent, 'x 4, y 8');
  assert.equal(hudHarness.gameplayHudElements.inputs.textContent, '1');
  assert.equal(hudHarness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(hudHarness.gameplayHudElements.lastResult.textContent, 'moved');

  const blockingHudHtml = renderCanonicalDemo({ movementBlocking: true, gameplayHud: true });
  const blockingHudHarness = createCanvasHarness(blockingHudHtml);
  const blockingHudKeydown = blockingHudHarness.canvasListeners.get('keydown');

  assertNoForbiddenBrowserDemoHtmlSurface(blockingHudHtml);
  assert.match(blockingHudHtml, /id="browser-gameplay-hud"/);
  assert.match(blockingHudHtml, /"gameplayHud":\{"enabled":true,"movementBlockingEnabled":true,"snapshotTick":0\}/);
  assert.match(blockingHudHtml, /"movementBlocking":/);
  assert.equal(blockingHudHarness.gameplayHudElements.position.textContent, 'x 0, y 8');
  assert.equal(blockingHudHarness.gameplayHudElements.inputs.textContent, '0');
  assert.equal(blockingHudHarness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(blockingHudHarness.gameplayHudElements.movementBlocking.textContent, 'enabled');

  blockingHudKeydown(createKeydownEvent('ArrowRight'));

  assert.equal(blockingHudHarness.positionElement.textContent, 'Position: x 0, y 8');
  assert.equal(blockingHudHarness.gameplayHudElements.position.textContent, 'x 0, y 8');
  assert.equal(blockingHudHarness.gameplayHudElements.inputs.textContent, '0');
  assert.equal(blockingHudHarness.gameplayHudElements.blockedMoves.textContent, '1');
  assert.equal(blockingHudHarness.gameplayHudElements.lastInput.textContent, 'ArrowRight');
  assert.equal(blockingHudHarness.gameplayHudElements.lastResult.textContent, 'blocked');

  blockingHudKeydown(createKeydownEvent('ArrowDown'));

  assert.equal(blockingHudHarness.positionElement.textContent, 'Position: x 0, y 12');
  assert.equal(blockingHudHarness.gameplayHudElements.position.textContent, 'x 0, y 12');
  assert.equal(blockingHudHarness.gameplayHudElements.inputs.textContent, '1');
  assert.equal(blockingHudHarness.gameplayHudElements.blockedMoves.textContent, '1');
  assert.equal(blockingHudHarness.gameplayHudElements.lastInput.textContent, 'ArrowDown');
  assert.equal(blockingHudHarness.gameplayHudElements.lastResult.textContent, 'moved');

  blockingHudHarness.resetButton.click();

  assert.equal(blockingHudHarness.positionElement.textContent, 'Position: x 0, y 8');
  assert.equal(blockingHudHarness.gameplayHudElements.position.textContent, 'x 0, y 8');
  assert.equal(blockingHudHarness.gameplayHudElements.inputs.textContent, '0');
  assert.equal(blockingHudHarness.gameplayHudElements.blockedMoves.textContent, '0');
  assert.equal(blockingHudHarness.gameplayHudElements.lastResult.textContent, 'reset');
});

test('renderBrowserPlayableDemoHtmlV1 allows open movement when movementBlocking is enabled', () => {
  const scene = createMovementOpenScene();
  const snapshot = createMovementBlockingSnapshot('movement-blocking-open-fixture');
  snapshot.drawCalls[1].x = 20;
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'movement-blocking-open-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { movementBlocking: true })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 4, y 0');
  assert.match(harness.statusElement.textContent, /Inputs 1/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(4, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 blocks movement against solid tile.layer tiles when movementBlocking is enabled', () => {
  const scene = createMovementTileBlockedScene();
  const snapshot = createMovementTileBlockingSnapshot();
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'movement-blocking-tile-blocked-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { movementBlocking: true })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.match(html, /"id":"map\.walls\.tile\.0\.1"/);

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 0');
  assert.match(harness.statusElement.textContent, /Inputs 0/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(0, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 blocks camera-shifted tile bounds in screen coordinates when movementBlocking is enabled', () => {
  const scene = createMovementCameraTileBlockedScene();
  const snapshot = createMovementCameraTileBlockingSnapshot();
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'movement-blocking-camera-tile-blocked-fixture Browser Playable Demo',
    renderSnapshot: snapshot,
    metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { movementBlocking: true })
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  assert.match(html, /"id":"map\.walls\.tile\.0\.1"/);
  assert.match(html, /"x":4,"y":0/);
  assert.match(html, /"controllableBounds":\{"height":8,"offsetX":0,"offsetY":0,"width":4\}/);

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  assert.equal(harness.positionElement.textContent, 'Position: x 0, y 0');
  assert.match(harness.statusElement.textContent, /Inputs 0/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(0, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 ignores invalid keydown events without moving the controlled rect', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');
  const initialPosition = extractControlledPosition(harness.statusElement.textContent);
  let prevented = false;

  keydown({
    code: 'KeyQ',
    preventDefault() {
      prevented = true;
    }
  });

  assert.equal(prevented, false);
  assert.deepEqual(extractControlledPosition(harness.statusElement.textContent), initialPosition);
  assert.match(harness.statusElement.textContent, /Inputs 0/);
});

test('renderBrowserPlayableDemoHtmlV1 keeps redrawing through requestAnimationFrame without moving state on its own', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const initialOperationCount = harness.operations.length;

  assert.equal(harness.animationFrames.length, 1);

  harness.flushAnimationFrames(3);

  assert.equal(harness.animationFrames.length, 1);
  assert.ok(harness.operations.length > initialOperationCount);
  assert.match(harness.statusElement.textContent, /Inputs 0/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(0, 0\)/);
});

test('renderBrowserPlayableDemoHtmlV1 toggles pause and resume for the local redraw loop without moving state', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });

  const movedPosition = extractControlledPosition(harness.statusElement.textContent);

  assert.equal(harness.pauseButton.textContent, 'Pause rendering');
  assert.equal(harness.animationFrames.length, 1);

  harness.pauseButton.click();

  assert.equal(harness.pauseButton.textContent, 'Resume rendering');
  assert.equal(harness.animationFrames.length, 0);
  assert.deepEqual(extractControlledPosition(harness.statusElement.textContent), movedPosition);

  harness.pauseButton.click();

  assert.equal(harness.pauseButton.textContent, 'Pause rendering');
  assert.equal(harness.animationFrames.length, 1);
  harness.flushAnimationFrames(1);
  assert.deepEqual(extractControlledPosition(harness.statusElement.textContent), movedPosition);
});

test('renderBrowserPlayableDemoHtmlV1 reset button restores the initial rect position and HUD', () => {
  const html = renderBrowserPlayableDemoHtmlV1({
    title: 'tutorial Browser Playable Demo',
    renderSnapshot: createTutorialSnapshot(),
    metadata: {
      controllableEntityId: 'player.hero'
    }
  });
  const harness = createCanvasHarness(html);
  const keydown = harness.canvasListeners.get('keydown');

  keydown({
    code: 'ArrowRight',
    preventDefault() {}
  });
  keydown({
    code: 'ArrowDown',
    preventDefault() {}
  });

  assert.match(harness.statusElement.textContent, /Inputs 2/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(4, 4\)/);

  harness.resetButton.click();

  assert.match(harness.statusElement.textContent, /Inputs 0/);
  assert.match(harness.statusElement.textContent, /Controlled rect player\.hero at \(0, 0\)/);
  const highlightedRects = harness.operations.filter(
    (entry) => entry.method === 'fillRect' && entry.fillStyle === '#b74f2a'
  );
  assert.deepEqual(highlightedRects.at(-1).args, [0, 0, 16, 16]);
});

test('createBrowserPlayableDemoMetadataV1 picks the first scene rect before falling back to snapshot order', () => {
  const metadata = createBrowserPlayableDemoMetadataV1(
    {
      entities: [
        { id: 'player.hero' },
        { id: 'camera.main' }
      ]
    },
    createTutorialSnapshot()
  );

  assert.deepEqual(metadata, {
    controllableEntityId: 'player.hero',
    stepPx: 4
  });
});
