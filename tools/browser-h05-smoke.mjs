#!/usr/bin/env node
// Real Chrome smoke for the opt-in Audio Browser Preview. No browser-test dependency is required.
// Usage: node tools/browser-h05-smoke.mjs [--chrome <path>] [--keep]

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const defaultChrome = process.platform === 'win32'
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : '/usr/bin/google-chrome';
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const scenePath = path.join(repoRoot, 'scenes/audio-game-feedback.scene.json');
const bankPath = path.join(repoRoot, 'scenes/audio-game-feedback.audio-event-bank.json');
const animationScenePath = path.join(repoRoot, 'engine/runtime/test/fixtures/sprite-animation-idle.scene.json');
const assetManifestPath = path.join(repoRoot, 'fixtures/assets/valid.asset-manifest.json');

function parseArguments(argv) {
  const options = { chrome: process.env.CHROME_PATH || defaultChrome, keep: false };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--chrome' && argv[index + 1]) {
      options.chrome = argv[++index];
    } else if (argv[index] === '--keep') {
      options.keep = true;
    } else {
      throw new Error(`Unknown or incomplete argument: ${argv[index]}`);
    }
  }
  return options;
}

async function waitFor(read, label, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const value = await read();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.id !== undefined) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        clearTimeout(pending.timeout);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result ?? {});
      } else {
        for (const listener of this.listeners.get(message.method) ?? []) listener(message.params ?? {});
      }
    });
    socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timeout);
        pending.reject(new Error(`CDP connection closed during ${pending.method}`));
      }
      this.pending.clear();
    });
  }

  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out opening CDP WebSocket')), 10000);
      socket.addEventListener('open', () => { clearTimeout(timeout); resolve(); }, { once: true });
      socket.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('CDP WebSocket failed')); }, { once: true });
    });
    return new CdpClient(socket);
  }

  on(method, listener) {
    const listeners = this.listeners.get(method) ?? [];
    listeners.push(listener);
    this.listeners.set(method, listeners);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timed out calling ${method}`));
      }, 10000);
      this.pending.set(id, { method, resolve, reject, timeout });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true
  });
  if (result.exceptionDetails) {
    throw new Error(`Browser evaluation failed: ${result.exceptionDetails.text}`);
  }
  return result.result.value;
}

async function click(cdp, id) {
  const point = await evaluate(cdp, `(() => {
    const element = document.getElementById(${JSON.stringify(id)});
    if (!element) throw new Error('Missing button: ' + ${JSON.stringify(id)});
    element.scrollIntoView({ block: 'center' });
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', {
      type, x: point.x, y: point.y, button: 'left', clickCount: 1
    });
  }
}

async function pressArrow(cdp, direction) {
  const keyCode = { ArrowDown: 40, ArrowRight: 39 }[direction];
  assert.ok(keyCode, `Unsupported key ${direction}`);
  for (const type of ['keyDown', 'keyUp']) {
    await cdp.send('Input.dispatchKeyEvent', {
      type, key: direction, code: direction,
      windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode
    });
  }
}

const audioInstrumentation = `(() => {
  const metrics = globalThis.__h05Audio = {
    nativeAvailable: false, constructors: 0, oscillators: 0,
    startAttempts: 0, starts: 0, resumeCalls: 0, contexts: []
  };
  const NativeAudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
  metrics.nativeAvailable = typeof NativeAudioContext === 'function';
  if (!metrics.nativeAvailable) return;
  class TrackedAudioContext extends NativeAudioContext {
    constructor(...args) {
      super(...args);
      metrics.constructors += 1;
      metrics.contexts.push(this);
    }
    createOscillator(...args) {
      const oscillator = super.createOscillator(...args);
      metrics.oscillators += 1;
      const nativeStart = oscillator.start.bind(oscillator);
      oscillator.start = (...startArgs) => {
        metrics.startAttempts += 1;
        const result = nativeStart(...startArgs);
        metrics.starts += 1;
        return result;
      };
      return oscillator;
    }
    resume(...args) {
      metrics.resumeCalls += 1;
      return super.resume(...args);
    }
  }
  globalThis.AudioContext = TrackedAudioContext;
  globalThis.webkitAudioContext = TrackedAudioContext;
})()`;

const noAudioContext = `(() => {
  globalThis.AudioContext = undefined;
  globalThis.webkitAudioContext = undefined;
  globalThis.__h05AudioFallback = true;
})()`;

const imageInstrumentation = `(() => {
  const metrics = globalThis.__h05Images = { loaded: [], failed: 0, draws: [] };
  const NativeImage = globalThis.Image;
  function TrackedImage(...args) {
    const image = new NativeImage(...args);
    image.addEventListener('load', () => metrics.loaded.push({
      width: image.naturalWidth, height: image.naturalHeight
    }));
    image.addEventListener('error', () => { metrics.failed += 1; });
    return image;
  }
  TrackedImage.prototype = NativeImage.prototype;
  globalThis.Image = TrackedImage;
  const nativeDrawImage = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(...args) {
    if (metrics.draws.length < 2000) {
      metrics.draws.push({ sourceX: args.length === 9 ? args[1] : null, atMs: performance.now() });
    }
    return nativeDrawImage.apply(this, args);
  };
})()`;

const brokenImageSource = `(() => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    get() { return descriptor.get.call(this); },
    set() { return descriptor.set.call(this, 'data:image/png;base64,broken'); }
  });
  globalThis.__h05BrokenImage = true;
})()`;

const snapshotExpression = `(() => {
  const canvas = document.getElementById('browser-playable-demo-canvas');
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let canvasHash = 2166136261;
  for (let index = 0; index < pixels.length; index += 1) {
    canvasHash = Math.imul(canvasHash ^ pixels[index], 16777619);
  }
  const audio = globalThis.__h05Audio;
  return {
    audioStatus: document.getElementById('browser-audio-preview-status').textContent,
    position: document.getElementById('browser-playable-demo-position').textContent,
    activeElement: document.activeElement?.id,
    canvasHash: canvasHash >>> 0,
    audio: audio ? {
      nativeAvailable: audio.nativeAvailable,
      constructors: audio.constructors,
      oscillators: audio.oscillators,
      startAttempts: audio.startAttempts,
      starts: audio.starts,
      resumeCalls: audio.resumeCalls,
      states: audio.contexts.map((context) => context.state)
    } : null,
    fallbackInstalled: globalThis.__h05AudioFallback === true,
    audioContextType: typeof globalThis.AudioContext
  };
})()`;

async function snapshot(cdp) {
  return evaluate(cdp, snapshotExpression);
}

async function waitForPage(cdp) {
  await waitFor(async () => evaluate(cdp, `document.readyState === 'complete' &&
    !!document.getElementById('browser-audio-preview-status') &&
    !!document.getElementById('browser-playable-demo-canvas')`), 'browser demo page');
}

async function visualSnapshot(cdp) {
  return evaluate(cdp, `(() => {
    const images = globalThis.__h05Images;
    return {
      loaded: images.loaded,
      failed: images.failed,
      draws: images.draws,
      position: document.getElementById('browser-playable-demo-position').textContent,
      activeElement: document.activeElement?.id,
      brokenImageInstalled: globalThis.__h05BrokenImage === true
    };
  })()`);
}

async function screenshotHash(cdp) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  return createHash('sha256').update(Buffer.from(data, 'base64')).digest('hex');
}

async function runAnimationSmoke(cdp, fileUrl) {
  const errors = [];
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    errors.push(exceptionDetails?.exception?.description ?? exceptionDetails?.text ?? 'Unknown exception');
  });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: imageInstrumentation });
  await cdp.send('Page.navigate', { url: fileUrl });
  await waitFor(async () => evaluate(cdp, `document.readyState === 'complete' &&
    !!document.getElementById('browser-playable-demo-canvas') && !!globalThis.__h05Images`),
  'sprite animation page');
  const loaded = await waitFor(async () => {
    const current = await visualSnapshot(cdp);
    return current.loaded.length > 0 && current.draws.length > 0 ? current : null;
  }, 'real sprite image load and Canvas draw');
  assert.equal(loaded.failed, 0);
  assert.ok(loaded.loaded[0].width >= 32 && loaded.loaded[0].height >= 16,
    'fixture sprite sheet must contain both 16-pixel frames');
  await waitFor(async () => {
    const current = await visualSnapshot(cdp);
    return current.draws.at(-1)?.sourceX === 16 ? current : null;
  }, 'second sprite frame');

  // Pause native rAF before taking the reset baseline, so no in-flight frame races with the click.
  await click(cdp, 'browser-playable-demo-pause');
  assert.equal(await evaluate(cdp, `document.getElementById('browser-playable-demo-pause').textContent`),
    'Resume rendering');
  const beforeReset = await visualSnapshot(cdp);
  const drawCount = beforeReset.draws.length;
  await click(cdp, 'browser-playable-demo-reset');
  const immediate = await waitFor(async () => {
    const current = await visualSnapshot(cdp);
    return current.draws.length > drawCount ? current : null;
  }, 'immediate animation reset frame');
  assert.equal(immediate.draws[drawCount].sourceX, 0,
    'the synchronous reset redraw must use the first sprite frame');
  assert.equal(immediate.activeElement, 'browser-playable-demo-canvas');
  const firstFrameScreenshot = await screenshotHash(cdp);
  await click(cdp, 'browser-playable-demo-pause');
  assert.equal(await evaluate(cdp, `document.getElementById('browser-playable-demo-pause').textContent`),
    'Pause rendering');
  const afterFrames = await waitFor(async () => {
    const current = await visualSnapshot(cdp);
    return current.draws.slice(drawCount + 1).some((draw) => draw.sourceX === 16)
      ? current : null;
  }, 'post-reset animation progression', 5000);
  const postResetDraws = afterFrames.draws.slice(drawCount);
  const nextSecondFrame = postResetDraws.findIndex((draw) => draw.sourceX === 16);
  assert.ok(nextSecondFrame >= 2, 'at least one subsequent first-frame redraw must precede frame two');
  assert.ok(postResetDraws.slice(0, nextSecondFrame).every((draw) => draw.sourceX === 0));
  assert.ok(postResetDraws[nextSecondFrame].atMs - postResetDraws[0].atMs >= 100,
    'the sprite clock must restart rather than restore its previous phase');

  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: brokenImageSource });
  await cdp.send('Page.reload', { ignoreCache: true });
  await waitFor(async () => evaluate(cdp, `document.readyState === 'complete' &&
    !!document.getElementById('browser-playable-demo-canvas') &&
    globalThis.__h05BrokenImage === true && !!globalThis.__h05Images`),
  'broken-image fallback page');
  const broken = await waitFor(async () => {
    const current = await visualSnapshot(cdp);
    return current.failed > 0 ? current : null;
  }, 'image load failure');
  const fallbackScreenshot = await screenshotHash(cdp);
  assert.equal(broken.loaded.length, 0, 'broken image must not load');
  assert.equal(broken.draws.length, 0, 'fallback must not call drawImage');
  assert.notEqual(fallbackScreenshot, firstFrameScreenshot,
    'real loaded sprite and fallback rectangle must render differently');
  assert.deepEqual(errors, [], 'sprite page script exceptions');

  return {
    image: { loaded: loaded.loaded, failed: loaded.failed, drawImageCalls: loaded.draws.length },
    animation: {
      resetFirstSourceX: postResetDraws[0].sourceX,
      subsequentFirstFrameDraws: nextSecondFrame,
      nextSecondFrameSourceX: postResetDraws[nextSecondFrame].sourceX,
      elapsedToNextFrameMs: Math.round(postResetDraws[nextSecondFrame].atMs - postResetDraws[0].atMs)
    },
    fallback: {
      imageFailures: broken.failed,
      drawImageCalls: broken.draws.length,
      screenshotChanged: fallbackScreenshot !== firstFrameScreenshot
    },
    pageErrors: errors
  };
}

async function runSmoke(cdp, fileUrl) {
  const pageErrors = [];
  const consoleErrors = [];
  const resourceFailures = [];
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    pageErrors.push(exceptionDetails?.exception?.description ?? exceptionDetails?.text ?? 'Unknown exception');
  });
  cdp.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') consoleErrors.push(args?.map((arg) => arg.value ?? arg.description).join(' ') ?? 'Unknown console error');
  });
  cdp.on('Network.loadingFailed', ({ errorText }) => resourceFailures.push(errorText));

  await Promise.all([cdp.send('Page.enable'), cdp.send('Runtime.enable'), cdp.send('Network.enable')]);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: audioInstrumentation });
  await cdp.send('Page.navigate', { url: fileUrl });
  await waitForPage(cdp);

  const initial = await snapshot(cdp);
  assert.equal(initial.audio.nativeAvailable, true, 'Chrome must expose native AudioContext');
  assert.equal(initial.audio.constructors, 0, 'audio must not start before a gesture');
  assert.equal(initial.audioStatus, 'Preview waits for input.');

  await click(cdp, 'browser-audio-preview-event-manual.preview');
  const manual = await waitFor(async () => {
    const current = await snapshot(cdp);
    return current.audioStatus.includes('manual.preview') ? current : null;
  }, 'manual audio preview');
  assert.equal(manual.activeElement, 'browser-playable-demo-canvas');
  assert.ok(manual.audio.constructors >= 1, 'a real AudioContext must be constructed after the click');
  assert.ok(manual.audio.oscillators >= 1, 'a real oscillator must be created after the click');
  assert.ok(manual.audio.starts >= 1, 'a real oscillator must start after the click');
  const running = await waitFor(async () => {
    const current = await snapshot(cdp);
    return current.audio.states.includes('running') ? current : null;
  }, 'running AudioContext');

  await pressArrow(cdp, 'ArrowDown');
  const moved = await waitFor(async () => {
    const current = await snapshot(cdp);
    return current.position !== initial.position && current.audioStatus.includes('player.move')
      ? current : null;
  }, 'keyboard movement and cue');
  assert.notEqual(moved.canvasHash, initial.canvasHash, 'movement must change real Canvas pixels');
  assert.ok(moved.audio.starts > manual.audio.starts, 'movement must play another cue');

  await click(cdp, 'browser-playable-demo-reset');
  const reset = await waitFor(async () => {
    const current = await snapshot(cdp);
    return current.position === initial.position && current.canvasHash === initial.canvasHash
      ? current : null;
  }, 'position and Canvas reset');
  assert.equal(reset.activeElement, 'browser-playable-demo-canvas');

  await pressArrow(cdp, 'ArrowRight');
  const blocked = await waitFor(async () => {
    const current = await snapshot(cdp);
    return current.audioStatus.includes('player.blocked') ? current : null;
  }, 'blocked movement cue');
  assert.equal(blocked.position, initial.position, 'wall must block movement');
  assert.ok(blocked.audio.starts > reset.audio.starts, 'blocked move must play another cue');

  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: noAudioContext });
  await cdp.send('Page.reload', { ignoreCache: true });
  await waitForPage(cdp);
  const fallbackInitial = await snapshot(cdp);
  assert.equal(fallbackInitial.fallbackInstalled, true);
  assert.equal(fallbackInitial.audioContextType, 'undefined');
  await click(cdp, 'browser-audio-preview-event-manual.preview');
  const fallback = await waitFor(async () => {
    const current = await snapshot(cdp);
    return current.audioStatus.includes('manual.preview') ? current : null;
  }, 'silent AudioContext fallback');
  assert.equal(fallback.audio.constructors, 0, 'fallback must not construct AudioContext');
  assert.equal(fallback.audio.starts, 0, 'fallback must not start an oscillator');

  assert.deepEqual(pageErrors, [], 'browser script exceptions');
  assert.deepEqual(consoleErrors, [], 'browser console errors');
  assert.deepEqual(resourceFailures, [], 'browser resource failures');

  return {
    realAudio: {
      initialContexts: initial.audio.constructors,
      afterGesture: running.audio,
      manualStatus: manual.audioStatus,
      movementStatus: moved.audioStatus,
      blockedStatus: blocked.audioStatus
    },
    canvas: {
      initialHash: initial.canvasHash,
      movedHash: moved.canvasHash,
      resetHash: reset.canvasHash,
      initialPosition: initial.position,
      movedPosition: moved.position,
      resetPosition: reset.position
    },
    fallback: { status: fallback.audioStatus, audioContextType: fallback.audioContextType },
    pageErrors, consoleErrors, resourceFailures
  };
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  assert.ok(existsSync(options.chrome), `Chrome executable not found: ${options.chrome}`);
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'engine-h05-browser-'));
  const profilePath = path.join(tempRoot, 'chrome-profile');
  const htmlPath = path.join(tempRoot, 'audio-browser-demo.html');
  const animationHtmlPath = path.join(tempRoot, 'sprite-animation-browser-demo.html');
  let chrome;
  let cdp;
  let chromeStderr = '';
  try {
    const build = spawnSync(process.execPath, [
      cliPath, 'render-browser-demo', scenePath,
      '--audio-event-bank', bankPath, '--movement-blocking',
      '--out', htmlPath, '--json'
    ], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    assert.equal(build.status, 0, `Demo generation failed: ${build.stderr || build.error?.message}`);
    const htmlBytes = (await stat(htmlPath)).size;
    const animationBuild = spawnSync(process.execPath, [
      cliPath, 'render-browser-demo', animationScenePath,
      '--asset-manifest', assetManifestPath, '--sprite-animation',
      '--out', animationHtmlPath, '--json'
    ], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    assert.equal(animationBuild.status, 0,
      `Sprite demo generation failed: ${animationBuild.stderr || animationBuild.error?.message}`);
    const animationHtmlBytes = (await stat(animationHtmlPath)).size;

    chrome = spawn(options.chrome, [
      '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--remote-debugging-port=0', `--user-data-dir=${profilePath}`,
      '--window-size=1280,900', 'about:blank'
    ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    chrome.on('error', (error) => { chromeStderr += error.message; });
    chrome.stderr.on('data', (chunk) => { chromeStderr += chunk.toString(); });
    const port = await waitFor(async () => {
      const lines = (await readFile(path.join(profilePath, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/);
      return Number(lines[0]) || null;
    }, 'Chrome DevTools port');
    const [version, pages] = await Promise.all([
      fetch(`http://127.0.0.1:${port}/json/version`).then((response) => response.json()),
      fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json())
    ]);
    const page = pages.find((candidate) => candidate.type === 'page');
    assert.ok(page?.webSocketDebuggerUrl, 'Chrome did not expose a page target');
    cdp = await CdpClient.connect(page.webSocketDebuggerUrl);
    const result = await runSmoke(cdp, pathToFileURL(htmlPath).href);
    const animation = await runAnimationSmoke(cdp, pathToFileURL(animationHtmlPath).href);
    process.stdout.write(`${JSON.stringify({
      ok: true,
      browser: version.Browser,
      node: process.version,
      artifact: options.keep ? htmlPath : 'generated temporary HTML',
      htmlBytes,
      animationHtmlBytes,
      animation,
      ...result
    }, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.stack ?? error}\n`);
    if (chromeStderr) process.stderr.write(`Chrome stderr:\n${chromeStderr.slice(-4000)}\n`);
    process.exitCode = 1;
  } finally {
    cdp?.close();
    if (chrome?.pid) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      } else {
        chrome.kill('SIGTERM');
      }
    }
    if (!options.keep) {
      const root = path.resolve(os.tmpdir()) + path.sep;
      assert.ok(path.resolve(tempRoot).startsWith(root), 'Refusing to remove a path outside the temp directory');
      await rm(tempRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } else {
      process.stderr.write(`H05 browser artifacts kept in ${tempRoot}\n`);
    }
  }
}

await main();
