import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  loadSceneFile,
  buildRenderSnapshotV1,
  renderBrowserPlayableDemoHtmlV1,
  createBrowserPlayableDemoMetadataV1,
  buildAudioBrowserPreviewMetadataV1,
  materializeBrowserDemoAssetSrcV1,
  BROWSER_PLAYABLE_DEMO_VERSION
} from '../src/index.mjs';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDir, '../../..');
const cliPath = path.join(repoRoot, 'engine', 'runtime', 'src', 'cli.mjs');
const mcpServerPath = path.join(repoRoot, 'tools', 'mcp-server', 'src', 'index.mjs');
const AUDIO_BROWSER_PREVIEW_DELTA_BUDGET_BYTES = 3 * 1024;
const BROWSER_UI_INPUT_PREVIEW_DELTA_BUDGET_BYTES = 3 * 1024;
const tutorialScenePath = path.join(repoRoot, 'scenes', 'tutorial.scene.json');
const v1Small2dScenePath = path.join(repoRoot, 'scenes', 'v1-small-2d.scene.json');
const audioGameFeedbackScenePath = path.join(repoRoot, 'scenes', 'audio-game-feedback.scene.json');
const audioGameFeedbackSceneMcpPath = './scenes/audio-game-feedback.scene.json';
const audioGameFeedbackEventBankPath = path.join(repoRoot, 'scenes', 'audio-game-feedback.audio-event-bank.json');
const audioGameFeedbackEventBankMcpPath = './scenes/audio-game-feedback.audio-event-bank.json';
const spriteScenePath = path.join(repoRoot, 'fixtures', 'assets', 'sprite.scene.json');
const validAssetManifestPath = path.join(repoRoot, 'fixtures', 'assets', 'valid.asset-manifest.json');
const visualSpriteScenePath = path.join(repoRoot, 'fixtures', 'assets', 'visual-sprite.scene.json');
const visualSpriteAssetManifestPath = path.join(repoRoot, 'fixtures', 'assets', 'visual-sprite.asset-manifest.json');
const prefabOnlyScenePath = path.join(repoRoot, 'engine', 'runtime', 'test', 'fixtures', 'prefab-usage-prefab-only.scene.json');
const prefabOnlySceneMcpPath = './engine/runtime/test/fixtures/prefab-usage-prefab-only.scene.json';
const tileLayerScenePath = path.join(repoRoot, 'fixtures', 'tile-layer.scene.json');
const portableEmptyVisualScenePath = path.join(
  repoRoot,
  'engine',
  'runtime',
  'test',
  'fixtures',
  'portable-empty-visual.scene.json'
);
const portableEmptyVisualSceneMcpPath = './engine/runtime/test/fixtures/portable-empty-visual.scene.json';
const movementBlockingTileBlockedScenePath = path.join(
  repoRoot,
  'engine',
  'runtime',
  'test',
  'fixtures',
  'movement-blocking-tile-blocked.scene.json'
);
const movementBlockingTileOpenScenePath = path.join(
  repoRoot,
  'engine',
  'runtime',
  'test',
  'fixtures',
  'movement-blocking-tile-open.scene.json'
);
const uiScreenPrefabScenePath = path.join(
  repoRoot,
  'engine',
  'runtime',
  'test',
  'fixtures',
  'ui-screen-prefab.scene.json'
);
const uiActionSemanticsScenePath = path.join(repoRoot, 'scenes', 'ui-action-semantics.scene.json');
const uiActionSemanticsSceneMcpPath = './scenes/ui-action-semantics.scene.json';
const uiProductionScenePath = path.join(repoRoot, 'scenes', 'ui-production-screens.scene.json');
const uiProductionSceneMcpPath = './scenes/ui-production-screens.scene.json';
const spriteAnimationIdleScenePath = path.join(
  repoRoot,
  'engine',
  'runtime',
  'test',
  'fixtures',
  'sprite-animation-idle.scene.json'
);
const unsafePrefabPathsScenePath = path.join(
  repoRoot,
  'engine',
  'runtime',
  'test',
  'fixtures',
  'invalid_prefab_unsafe_paths.scene.json'
);
const unsafePrefabPathsSceneMcpPath = './engine/runtime/test/fixtures/invalid_prefab_unsafe_paths.scene.json';

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
}

function assertBrowserDemoEnvelope(payload, {
  expectedScene = 'tutorial',
  expectedTick = 4,
  withAssetLoading = false,
  expectedAssetSrcPatterns = [
    /"assetSrc":"file:\/\/\/[^"]+images\/player\.png"/,
    /"assetSrc":"file:\/\/\/[^"]+images\/camera-icon\.png"/
  ]
} = {}) {
  assert.deepEqual(Object.keys(payload), ['browserDemoVersion', 'scene', 'tick', 'html']);
  assert.equal(payload.browserDemoVersion, 1);
  assert.equal(payload.scene, expectedScene);
  assert.equal(payload.tick, expectedTick);
  assert.equal('outputPath' in payload, false);
  assert.match(payload.html, /^<!DOCTYPE html>/);
  assert.match(payload.html, /<canvas id="browser-playable-demo-canvas"/);
  assert.match(payload.html, /tabindex="0"/);
  assert.match(payload.html, /aria-label="Browser playable demo canvas"/);
  if (withAssetLoading) {
    assert.match(payload.html, /new Image\(\)/);
    assert.match(payload.html, /drawImage\(/);
    assert.match(payload.html, /assetSrc/);
    for (const expectedAssetSrcPattern of expectedAssetSrcPatterns) {
      assert.match(payload.html, expectedAssetSrcPattern);
    }
  }
  assert.match(payload.html, /requestAnimationFrame\(renderFrame\)/);
  assert.match(payload.html, />Pause rendering<\/button>/);
  assert.match(payload.html, /Resume rendering/);
  assert.match(payload.html, />Reset position<\/button>/);
  assert.match(
    payload.html,
    /Click the canvas, then use Arrow Keys or WASD to move the highlighted rectangle by 4 px per keydown\./
  );
  assert.match(payload.html, /addEventListener\("keydown"/);
  assert.doesNotMatch(
    payload.html,
    /<script[^>]+src=|https?:\/\/|fetch\(|XMLHttpRequest|WebSocket|Date\.now|new Date|performance\.now|localStorage/
  );
}

function createMcpClient() {
  const child = spawn(process.execPath, [mcpServerPath], {
    cwd: repoRoot,
    stdio: ['pipe', 'pipe', 'pipe']
  });

  const pending = new Map();
  let nextId = 1;
  let buffer = '';

  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.trim()) {
        continue;
      }

      const message = JSON.parse(line);
      if (message.id !== undefined && pending.has(message.id)) {
        const { resolve } = pending.get(message.id);
        pending.delete(message.id);
        resolve(message);
      }
    }
  });

  child.stderr.resume();

  function request(method, params) {
    const id = nextId++;
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) })}\n`);
    return new Promise((resolve) => pending.set(id, { resolve }));
  }

  function notify(method, params) {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, ...(params ? { params } : {}) })}\n`);
  }

  async function close() {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }

  return { request, notify, close };
}

test('browser playable demo stays aligned across runtime, CLI and MCP for the same scene options', async () => {
  const tick = 4;
  const width = 320;
  const height = 180;
  const scene = await loadSceneFile(tutorialScenePath);
  const snapshot = await buildRenderSnapshotV1(scene, { tick, width, height });
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    tutorialScenePath,
    '--tick',
    String(tick),
    '--width',
    String(width),
    '--height',
    String(height),
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: './scenes/tutorial.scene.json',
        tick,
        width,
        height
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope);
    assertBrowserDemoEnvelope(cliEnvelope);
    assertBrowserDemoEnvelope(mcpEnvelope);
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.equal(runtimeEnvelope.html, cliEnvelope.html);
    assert.equal(runtimeEnvelope.html, mcpEnvelope.html);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo default keeps empty drawCalls aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(portableEmptyVisualScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    portableEmptyVisualScenePath,
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: portableEmptyVisualSceneMcpPath
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'portable-empty-visual-fixture',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'portable-empty-visual-fixture',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'portable-empty-visual-fixture',
      expectedTick: 0
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.match(runtimeEnvelope.html, /"drawCalls":\[\]/);
    assert.match(runtimeEnvelope.html, /data-controllable-entity=""/);
    assert.match(runtimeEnvelope.html, /Position: none/);
    assert.match(runtimeEnvelope.html, /No controllable rect/);
    assert.doesNotMatch(runtimeEnvelope.html, /"movementBlocking":/);
    assert.doesNotMatch(runtimeEnvelope.html, /"gameplayHud":/);
    assert.doesNotMatch(runtimeEnvelope.html, /"playableSaveLoad":/);
    assert.doesNotMatch(runtimeEnvelope.html, /"audioLite":/);
    assert.doesNotMatch(runtimeEnvelope.html, /"uiSystem":/);
    assert.doesNotMatch(runtimeEnvelope.html, /"spriteAnimation":/);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo Audio Browser Preview v1 opt-in stays aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(audioGameFeedbackScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const defaultRuntimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
    })
  };
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
        audioBrowserPreview: await buildAudioBrowserPreviewMetadataV1(audioGameFeedbackEventBankPath, {
          sceneAbsolutePath: audioGameFeedbackScenePath
        })
      })
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    audioGameFeedbackScenePath,
    '--audio-event-bank',
    audioGameFeedbackEventBankPath,
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: audioGameFeedbackSceneMcpPath,
        audioEventBankPath: audioGameFeedbackEventBankMcpPath
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'audio-game-feedback',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'audio-game-feedback',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'audio-game-feedback',
      expectedTick: 0
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.match(runtimeEnvelope.html, /id="browser-audio-preview"/);
    assert.match(runtimeEnvelope.html, /browser-audio-preview-event-scene\.start/);
    assert.match(runtimeEnvelope.html, /browser-audio-preview-event-ui\.navigate/);
    assert.match(runtimeEnvelope.html, /browser-audio-preview-event-ui\.activate/);
    assert.match(runtimeEnvelope.html, /browser-audio-preview-event-player\.move/);
    assert.match(runtimeEnvelope.html, /browser-audio-preview-event-player\.blocked/);
    assert.match(runtimeEnvelope.html, /browser-audio-preview-event-manual\.preview/);
    assert.equal(
      Buffer.byteLength(runtimeEnvelope.html, 'utf8') - Buffer.byteLength(defaultRuntimeEnvelope.html, 'utf8') <=
        AUDIO_BROWSER_PREVIEW_DELTA_BUDGET_BYTES,
      true
    );
    assert.doesNotMatch(runtimeEnvelope.html, /"audioLite":/);
    assert.doesNotMatch(runtimeEnvelope.html, /browser-audio-lite/);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo with asset manifest stays aligned across runtime, CLI and MCP', async () => {
  const tick = 4;
  const width = 64;
  const height = 48;
  const scene = await loadSceneFile(spriteScenePath);
  const snapshot = materializeBrowserDemoAssetSrcV1(await buildRenderSnapshotV1(scene, {
    tick,
    width,
    height,
    assetManifestPath: validAssetManifestPath
  }), validAssetManifestPath);

  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    spriteScenePath,
    '--tick',
    String(tick),
    '--width',
    String(width),
    '--height',
    String(height),
    '--asset-manifest',
    validAssetManifestPath,
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: './fixtures/assets/sprite.scene.json',
        tick,
        width,
        height,
        assetManifestPath: './fixtures/assets/valid.asset-manifest.json'
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'sprite-fixture',
      expectedTick: 4,
      withAssetLoading: true
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'sprite-fixture',
      expectedTick: 4,
      withAssetLoading: true
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'sprite-fixture',
      expectedTick: 4,
      withAssetLoading: true
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.equal(runtimeEnvelope.html, cliEnvelope.html);
    assert.equal(runtimeEnvelope.html, mcpEnvelope.html);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo with visual.sprite and asset manifest stays aligned across runtime, CLI and MCP', async () => {
  const tick = 4;
  const width = 64;
  const height = 48;
  const scene = await loadSceneFile(visualSpriteScenePath);
  const snapshot = materializeBrowserDemoAssetSrcV1(await buildRenderSnapshotV1(scene, {
    tick,
    width,
    height,
    assetManifestPath: visualSpriteAssetManifestPath
  }), visualSpriteAssetManifestPath);

  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    visualSpriteScenePath,
    '--tick',
    String(tick),
    '--width',
    String(width),
    '--height',
    String(height),
    '--asset-manifest',
    visualSpriteAssetManifestPath,
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: './fixtures/assets/visual-sprite.scene.json',
        tick,
        width,
        height,
        assetManifestPath: './fixtures/assets/visual-sprite.asset-manifest.json'
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;
    const visualSpriteAssetSrcPatterns = [
      /"assetSrc":"file:\/\/\/[^"]+images\/player\.png"/
    ];

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'visual-sprite-fixture',
      expectedTick: 4,
      withAssetLoading: true,
      expectedAssetSrcPatterns: visualSpriteAssetSrcPatterns
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'visual-sprite-fixture',
      expectedTick: 4,
      withAssetLoading: true,
      expectedAssetSrcPatterns: visualSpriteAssetSrcPatterns
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'visual-sprite-fixture',
      expectedTick: 4,
      withAssetLoading: true,
      expectedAssetSrcPatterns: visualSpriteAssetSrcPatterns
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.equal(runtimeEnvelope.html, cliEnvelope.html);
    assert.equal(runtimeEnvelope.html, mcpEnvelope.html);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo keeps fully inherited prefab-backed sprite assetSrc aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(prefabOnlyScenePath);
  const snapshot = materializeBrowserDemoAssetSrcV1(
    await buildRenderSnapshotV1(scene, {
      assetManifestPath: visualSpriteAssetManifestPath
    }),
    visualSpriteAssetManifestPath
  );

  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    prefabOnlyScenePath,
    '--asset-manifest',
    visualSpriteAssetManifestPath,
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: prefabOnlySceneMcpPath,
        assetManifestPath: './fixtures/assets/visual-sprite.asset-manifest.json'
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;
    const expectedAssetSrcPatterns = [/"assetSrc":"file:\/\/\/[^"]+images\/player\.png"/];

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'prefab-usage-prefab-only-fixture',
      expectedTick: 0,
      withAssetLoading: true,
      expectedAssetSrcPatterns
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'prefab-usage-prefab-only-fixture',
      expectedTick: 0,
      withAssetLoading: true,
      expectedAssetSrcPatterns
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'prefab-usage-prefab-only-fixture',
      expectedTick: 0,
      withAssetLoading: true,
      expectedAssetSrcPatterns
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.equal(runtimeEnvelope.html, cliEnvelope.html);
    assert.equal(runtimeEnvelope.html, mcpEnvelope.html);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo with tile.layer stays aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(tileLayerScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot)
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    tileLayerScenePath,
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: './fixtures/tile-layer.scene.json'
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'tile-layer-fixture',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'tile-layer-fixture',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'tile-layer-fixture',
      expectedTick: 0
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.match(runtimeEnvelope.html, /data-controllable-entity="map\.ground\.tile\.0\.0"/);
    assert.match(runtimeEnvelope.html, /"id":"map\.ground\.tile\.0\.0"/);
    assert.match(runtimeEnvelope.html, /"id":"map\.ground\.tile\.2\.3"/);
    assert.match(runtimeEnvelope.html, /fillRect\(/);
    assert.match(runtimeEnvelope.html, /strokeRect\(/);
    assert.doesNotMatch(runtimeEnvelope.html, /fetch\(|XMLHttpRequest|WebSocket|<script[^>]+src=|<link[^>]+href=/);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo movementBlocking stays aligned across runtime, CLI and MCP', async () => {
  const testCases = [
    {
      scenePath: movementBlockingTileBlockedScenePath,
      mcpPath: './engine/runtime/test/fixtures/movement-blocking-tile-blocked.scene.json',
      expectedScene: 'movement-blocking-tile-blocked-fixture',
      expectedTileId: 'map.walls.tile.0.1'
    },
    {
      scenePath: movementBlockingTileOpenScenePath,
      mcpPath: './engine/runtime/test/fixtures/movement-blocking-tile-open.scene.json',
      expectedScene: 'movement-blocking-tile-open-fixture',
      expectedTileId: 'map.walls.tile.0.2'
    }
  ];

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    for (const testCase of testCases) {
      const scene = await loadSceneFile(testCase.scenePath);
      const snapshot = await buildRenderSnapshotV1(scene);
      const runtimeEnvelope = {
        browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
        scene: snapshot.scene,
        tick: snapshot.tick,
        html: renderBrowserPlayableDemoHtmlV1({
          title: `${snapshot.scene} Browser Playable Demo`,
          renderSnapshot: snapshot,
          metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { movementBlocking: true })
        })
      };

      const cliResult = runCli([
        'render-browser-demo',
        testCase.scenePath,
        '--movement-blocking',
        '--json'
      ]);

      assert.equal(cliResult.status, 0, cliResult.stderr);
      const cliEnvelope = JSON.parse(cliResult.stdout);

      const mcpResponse = await mcp.request('tools/call', {
        name: 'render_browser_demo',
        arguments: {
          path: testCase.mcpPath,
          movementBlocking: true
        }
      });

      assert.equal(mcpResponse.result.isError, false);
      const mcpEnvelope = mcpResponse.result.structuredContent;

      assertBrowserDemoEnvelope(runtimeEnvelope, {
        expectedScene: testCase.expectedScene,
        expectedTick: 0
      });
      assertBrowserDemoEnvelope(cliEnvelope, {
        expectedScene: testCase.expectedScene,
        expectedTick: 0
      });
      assertBrowserDemoEnvelope(mcpEnvelope, {
        expectedScene: testCase.expectedScene,
        expectedTick: 0
      });
      assert.deepEqual(runtimeEnvelope, cliEnvelope);
      assert.deepEqual(runtimeEnvelope, mcpEnvelope);
      assert.match(runtimeEnvelope.html, /"movementBlocking":/);
      assert.match(runtimeEnvelope.html, new RegExp(`"id":"${testCase.expectedTileId.replaceAll('.', '\\.')}"`));
    }
  } finally {
    await mcp.close();
  }
});

test('browser playable demo UI System v1 stays opt-in and aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(uiScreenPrefabScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { uiSystem: true })
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    uiScreenPrefabScenePath,
    '--ui-system',
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const defaultCliResult = runCli([
    'render-browser-demo',
    uiScreenPrefabScenePath,
    '--json'
  ]);

  assert.equal(defaultCliResult.status, 0, defaultCliResult.stderr);
  const defaultCliEnvelope = JSON.parse(defaultCliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: './engine/runtime/test/fixtures/ui-screen-prefab.scene.json',
        uiSystem: true
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'ui-screen-prefab-fixture',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'ui-screen-prefab-fixture',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'ui-screen-prefab-fixture',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(defaultCliEnvelope, {
      expectedScene: 'ui-screen-prefab-fixture',
      expectedTick: 0
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.match(runtimeEnvelope.html, /"uiSystem":\{"enabled":true,"scene":"ui-screen-prefab-fixture"/);
    assert.match(runtimeEnvelope.html, /id="browser-ui-system"/);
    assert.match(runtimeEnvelope.html, /data-screen-id="hud\.main"/);
    assert.match(runtimeEnvelope.html, />Score: 000<\/div>/);
    assert.match(runtimeEnvelope.html, />Lives: 3<\/div>/);
    assert.doesNotMatch(defaultCliEnvelope.html, /"uiSystem":/);
    assert.doesNotMatch(defaultCliEnvelope.html, /browser-ui-system/);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo renders production UI screens without coupling HUD Lite or inactive pause', async () => {
  const scene = await loadSceneFile(uiProductionScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { uiSystem: true })
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    uiProductionScenePath,
    '--ui-system',
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: uiProductionSceneMcpPath,
        uiSystem: true
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'ui-production-screens',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'ui-production-screens',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'ui-production-screens',
      expectedTick: 0
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.match(runtimeEnvelope.html, /"uiSystem":\{"enabled":true,"scene":"ui-production-screens"/);
    assert.match(runtimeEnvelope.html, /data-screen-id="hud\.main"/);
    assert.match(runtimeEnvelope.html, /data-screen-id="menu\.main"/);
    assert.match(runtimeEnvelope.html, />Skyline Rescue<\/div>/);
    assert.match(runtimeEnvelope.html, />Score 000<\/div>/);
    assert.doesNotMatch(runtimeEnvelope.html, /data-screen-id="pause\.overlay"/);
    assert.doesNotMatch(runtimeEnvelope.html, /id="browser-gameplay-hud"/);
    assert.doesNotMatch(runtimeEnvelope.html, /id="browser-playable-save-load"/);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo Browser UI Input Preview v1 stays opt-in and aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(uiActionSemanticsScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const runtimeUiSystemEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { uiSystem: true })
    })
  };
  const runtimePreviewEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
        uiSystem: true,
        browserUiInputPreview: true
      })
    })
  };

  const cliUiSystemResult = runCli([
    'render-browser-demo',
    uiActionSemanticsScenePath,
    '--ui-system',
    '--json'
  ]);
  const cliPreviewResult = runCli([
    'render-browser-demo',
    uiActionSemanticsScenePath,
    '--ui-system',
    '--ui-input-preview',
    '--json'
  ]);

  assert.equal(cliUiSystemResult.status, 0, cliUiSystemResult.stderr);
  assert.equal(cliPreviewResult.status, 0, cliPreviewResult.stderr);

  const cliUiSystemEnvelope = JSON.parse(cliUiSystemResult.stdout);
  const cliPreviewEnvelope = JSON.parse(cliPreviewResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpUiSystemResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: uiActionSemanticsSceneMcpPath,
        uiSystem: true
      }
    });
    const mcpPreviewResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: uiActionSemanticsSceneMcpPath,
        uiSystem: true,
        uiInputPreview: true
      }
    });

    assert.equal(mcpUiSystemResponse.result.isError, false);
    assert.equal(mcpPreviewResponse.result.isError, false);

    const mcpUiSystemEnvelope = mcpUiSystemResponse.result.structuredContent;
    const mcpPreviewEnvelope = mcpPreviewResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeUiSystemEnvelope, {
      expectedScene: 'ui-action-semantics',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliUiSystemEnvelope, {
      expectedScene: 'ui-action-semantics',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpUiSystemEnvelope, {
      expectedScene: 'ui-action-semantics',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(runtimePreviewEnvelope, {
      expectedScene: 'ui-action-semantics',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliPreviewEnvelope, {
      expectedScene: 'ui-action-semantics',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpPreviewEnvelope, {
      expectedScene: 'ui-action-semantics',
      expectedTick: 0
    });

    assert.deepEqual(runtimeUiSystemEnvelope, cliUiSystemEnvelope);
    assert.deepEqual(runtimeUiSystemEnvelope, mcpUiSystemEnvelope);
    assert.deepEqual(runtimePreviewEnvelope, cliPreviewEnvelope);
    assert.deepEqual(runtimePreviewEnvelope, mcpPreviewEnvelope);

    const uiSystemHtml = runtimeUiSystemEnvelope.html;
    const previewHtml = runtimePreviewEnvelope.html;
    assert.match(uiSystemHtml, /"uiSystem":\{"enabled":true,"scene":"ui-action-semantics"/);
    assert.match(previewHtml, /"uiSystem":\{"enabled":true,"scene":"ui-action-semantics"/);
    assert.doesNotMatch(uiSystemHtml, /"browserUiInputPreview":/);
    assert.doesNotMatch(uiSystemHtml, /browser-ui-input-preview/);
    assert.doesNotMatch(uiSystemHtml, /data-ui-preview-action-id=/);
    assert.doesNotMatch(uiSystemHtml, /data-ui-preview-focus=/);
    assert.doesNotMatch(uiSystemHtml, /uiP=payload\.metadata\.browserUiInputPreview/);
    assert.match(previewHtml, /"browserUiInputPreview":\{"actionCandidates":\[/);
    assert.match(previewHtml, /"browserUiInputPreviewVersion":1/);
    assert.match(previewHtml, /"sourceUiExplicitInputStepReportVersion":1/);
    assert.match(previewHtml, /"uiExplicitInputVersion":1/);
    assert.match(previewHtml, /id="browser-ui-input-preview-status"/);
    assert.match(previewHtml, /data-ui-preview-action-id="menu\.start-mission"/);
    assert.match(previewHtml, /data-ui-preview-action-id="menu\.continue-mission"/);
    assert.match(previewHtml, /data-ui-preview-focus="true"/);
    assert.equal(
      Buffer.byteLength(previewHtml, 'utf8') - Buffer.byteLength(uiSystemHtml, 'utf8') <=
        BROWSER_UI_INPUT_PREVIEW_DELTA_BUDGET_BYTES,
      true
    );
  } finally {
    await mcp.close();
  }
});

test('browser playable demo rejects Browser UI Input Preview v1 without uiSystem across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(uiActionSemanticsScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);

  assert.throws(
    () => createBrowserPlayableDemoMetadataV1(scene, snapshot, { browserUiInputPreview: true }),
    /metadata\.browserUiInputPreview.*metadata\.uiSystem/
  );

  const cliResult = runCli([
    'render-browser-demo',
    uiActionSemanticsScenePath,
    '--ui-input-preview',
    '--json'
  ]);

  assert.notEqual(cliResult.status, 0);
  assert.match(cliResult.stderr, /--ui-input-preview requires --ui-system/);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: uiActionSemanticsSceneMcpPath,
        uiInputPreview: true
      }
    });

    assert.equal(mcpResponse.result.isError, true);
    assert.match(
      mcpResponse.result.content[0].text,
      /render_browser_demo: `uiInputPreview` requires `uiSystem: true`\./
    );
  } finally {
    await mcp.close();
  }
});

test('browser playable demo rejects Audio Browser Preview v1 together with Audio Lite across CLI and MCP', async () => {
  const cliResult = runCli([
    'render-browser-demo',
    audioGameFeedbackScenePath,
    '--audio-event-bank',
    audioGameFeedbackEventBankPath,
    '--audio-lite',
    '--json'
  ]);

  assert.notEqual(cliResult.status, 0);
  assert.match(
    cliResult.stderr,
    /render-browser-demo: --audio-lite cannot be combined with --audio-event-bank in Audio Browser Preview v1/
  );

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: audioGameFeedbackSceneMcpPath,
        audioEventBankPath: audioGameFeedbackEventBankMcpPath,
        audioLite: true
      }
    });

    assert.equal(mcpResponse.result.isError, true);
    assert.match(
      mcpResponse.result.content[0].text,
      /render_browser_demo: `audioLite` cannot be combined with `audioEventBankPath` in Audio Browser Preview v1\./
    );
  } finally {
    await mcp.close();
  }
});

test('browser playable demo Sprite Animation v1 stays opt-in and aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(spriteAnimationIdleScenePath);
  const snapshot = materializeBrowserDemoAssetSrcV1(
    await buildRenderSnapshotV1(scene, { assetManifestPath: validAssetManifestPath }),
    validAssetManifestPath
  );
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, { spriteAnimation: true })
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    spriteAnimationIdleScenePath,
    '--asset-manifest',
    validAssetManifestPath,
    '--sprite-animation',
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const defaultCliResult = runCli([
    'render-browser-demo',
    spriteAnimationIdleScenePath,
    '--asset-manifest',
    validAssetManifestPath,
    '--json'
  ]);

  assert.equal(defaultCliResult.status, 0, defaultCliResult.stderr);
  const defaultCliEnvelope = JSON.parse(defaultCliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: './engine/runtime/test/fixtures/sprite-animation-idle.scene.json',
        assetManifestPath: './fixtures/assets/valid.asset-manifest.json',
        spriteAnimation: true
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    const expectedAssetSrcPatterns = [/"assetSrc":"file:\/\/\/[^"]+images\/player\.png"/];
    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'sprite-animation-idle-fixture',
      expectedTick: 0,
      withAssetLoading: true,
      expectedAssetSrcPatterns
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'sprite-animation-idle-fixture',
      expectedTick: 0,
      withAssetLoading: true,
      expectedAssetSrcPatterns
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'sprite-animation-idle-fixture',
      expectedTick: 0,
      withAssetLoading: true,
      expectedAssetSrcPatterns
    });
    assertBrowserDemoEnvelope(defaultCliEnvelope, {
      expectedScene: 'sprite-animation-idle-fixture',
      expectedTick: 0,
      withAssetLoading: true,
      expectedAssetSrcPatterns
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.match(runtimeEnvelope.html, /"spriteAnimation":\{/);
    assert.match(runtimeEnvelope.html, /"scene":"sprite-animation-idle-fixture"/);
    assert.match(runtimeEnvelope.html, /"animationId":"player\.idle"/);
    assert.doesNotMatch(defaultCliEnvelope.html, /"spriteAnimation":/);
  } finally {
    await mcp.close();
  }
});

test('browser playable demo fails predictably across runtime, CLI and MCP for unsafe prefab path references', async () => {
  await assert.rejects(
    () => loadSceneFile(unsafePrefabPathsScenePath),
    /Scene validation failed/
  );

  const cliResult = runCli([
    'render-browser-demo',
    unsafePrefabPathsScenePath,
    '--json'
  ]);

  assert.notEqual(cliResult.status, 0);
  assert.match(cliResult.stderr, /SceneValidationError: Scene validation failed for/);
  assert.match(cliResult.stderr, /invalid_prefab_unsafe_paths\.scene\.json/);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: unsafePrefabPathsSceneMcpPath
      }
    });

    assert.equal(mcpResponse.result.isError, true);
    assert.equal(mcpResponse.result.structuredContent.ok, false);
    assert.equal(mcpResponse.result.structuredContent.errorName, 'SceneValidationError');
    assert.match(mcpResponse.result.content[0].text, /Scene validation failed for/);
    assert.match(mcpResponse.result.structuredContent.errorMessage, /invalid_prefab_unsafe_paths\.scene\.json/);
  } finally {
    await mcp.close();
  }
});

test('browser gameplay HUD lite stays opt-in and aligned across runtime, CLI and MCP', async () => {
  const scene = await loadSceneFile(v1Small2dScenePath);
  const snapshot = await buildRenderSnapshotV1(scene);
  const runtimeEnvelope = {
    browserDemoVersion: BROWSER_PLAYABLE_DEMO_VERSION,
    scene: snapshot.scene,
    tick: snapshot.tick,
    html: renderBrowserPlayableDemoHtmlV1({
      title: `${snapshot.scene} Browser Playable Demo`,
      renderSnapshot: snapshot,
      metadata: createBrowserPlayableDemoMetadataV1(scene, snapshot, {
        gameplayHud: true,
        movementBlocking: true
      })
    })
  };

  const cliResult = runCli([
    'render-browser-demo',
    v1Small2dScenePath,
    '--gameplay-hud',
    '--movement-blocking',
    '--json'
  ]);

  assert.equal(cliResult.status, 0, cliResult.stderr);
  const cliEnvelope = JSON.parse(cliResult.stdout);

  const defaultCliResult = runCli([
    'render-browser-demo',
    v1Small2dScenePath,
    '--json'
  ]);

  assert.equal(defaultCliResult.status, 0, defaultCliResult.stderr);
  const defaultCliEnvelope = JSON.parse(defaultCliResult.stdout);

  const mcp = createMcpClient();
  try {
    const initResponse = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initResponse.result.protocolVersion, '2025-06-18');
    mcp.notify('notifications/initialized');

    const mcpResponse = await mcp.request('tools/call', {
      name: 'render_browser_demo',
      arguments: {
        path: './scenes/v1-small-2d.scene.json',
        gameplayHud: true,
        movementBlocking: true
      }
    });

    assert.equal(mcpResponse.result.isError, false);
    const mcpEnvelope = mcpResponse.result.structuredContent;

    assertBrowserDemoEnvelope(runtimeEnvelope, {
      expectedScene: 'v1-small-2d',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(cliEnvelope, {
      expectedScene: 'v1-small-2d',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(mcpEnvelope, {
      expectedScene: 'v1-small-2d',
      expectedTick: 0
    });
    assertBrowserDemoEnvelope(defaultCliEnvelope, {
      expectedScene: 'v1-small-2d',
      expectedTick: 0
    });
    assert.deepEqual(runtimeEnvelope, cliEnvelope);
    assert.deepEqual(runtimeEnvelope, mcpEnvelope);
    assert.match(runtimeEnvelope.html, /"gameplayHud":\{"enabled":true,"movementBlockingEnabled":true,"snapshotTick":0\}/);
    assert.match(runtimeEnvelope.html, /id="browser-gameplay-hud"/);
    assert.match(runtimeEnvelope.html, /"movementBlocking":/);
    assert.match(runtimeEnvelope.html, /"id":"map\.ground\.tile\.2\.3"/);
    assert.doesNotMatch(defaultCliEnvelope.html, /"gameplayHud":/);
    assert.doesNotMatch(defaultCliEnvelope.html, /browser-gameplay-hud/);
  } finally {
    await mcp.close();
  }
});
