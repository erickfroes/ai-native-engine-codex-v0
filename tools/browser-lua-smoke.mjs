#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { solutions } from '../games/correio-da-lua/routes.mjs';
import {
  click, connectChrome, evaluate, launchChrome, observePage, optionsFrom,
  press, removeTempRoot, stopChrome, waitFor
} from './browser-cdp.mjs';

const artifact = new URL('../Correio-da-Lua.html', import.meta.url);
const keys = { R: ['ArrowRight', 39], D: ['ArrowDown', 40], L: ['ArrowLeft', 37], U: ['ArrowUp', 38] };

async function readState(cdp) {
  const state = await evaluate(cdp, `({ ...document.querySelector('#game').dataset })`);
  const { phase, level, turns, letters, lives } = state;
  assert.ok(['menu', 'playing', 'complete'].includes(phase), `Invalid phase: ${phase}`);
  assert.match(level ?? '', /^(?:[1-9]|10)$/, 'Invalid level');
  assert.ok(/^\d+$/.test(turns ?? '') && Number.isSafeInteger(Number(turns)), 'Invalid turns');
  assert.match(letters ?? '', /^[0-3]$/, 'Invalid letters');
  assert.match(lives ?? '', /^[1-3]$/, 'Invalid lives');
  return { phase, level: Number(level), turns: Number(turns), letters: Number(letters), lives: Number(lives) };
}

async function waitForMenu(cdp, previousOrigin = null) {
  return waitFor(() => evaluate(cdp, `(() => {
    const loadMs = performance.getEntriesByType('navigation')[0]?.loadEventEnd;
    if (location.href !== ${JSON.stringify(artifact.href)} || !loadMs ||
        performance.timeOrigin === ${JSON.stringify(previousOrigin)} ||
        document.querySelector('#game')?.dataset.phase !== 'menu') return null;
    return { loadMs, timeOrigin: performance.timeOrigin };
  })()`), 'loaded Lua menu');
}

async function startFrames(cdp, level) {
  await evaluate(cdp, `new Promise(resolve => {
    const game = document.querySelector('#game');
    const sample = globalThis.__luaSmokeFrames = { frames: 0, first: 0, last: 0, id: 0 };
    const tick = time => {
      if (game.dataset.phase !== 'playing' || Number(game.dataset.level) !== ${level}) return;
      if (sample.frames === 0) sample.first = time;
      sample.last = time;
      sample.frames += 1;
      sample.id = requestAnimationFrame(tick);
      if (sample.frames === 2) resolve(true);
    };
    sample.id = requestAnimationFrame(tick);
  })`);
}

async function finishFrames(cdp, level) {
  const { frames, elapsedMs } = await evaluate(cdp, `(() => {
    const { id, frames, first, last } = globalThis.__luaSmokeFrames;
    cancelAnimationFrame(id);
    return { frames, elapsedMs: last - first };
  })()`);
  const heap = await cdp.send('Runtime.getHeapUsage');
  assert.ok(frames >= 2 && elapsedMs >= 1000, `Level ${level} has no usable frame sample`);
  return { level, frames, elapsedMs, observedFps: (frames - 1) * 1000 / elapsedMs, heap };
}

async function endurance(cdp) {
  const samples = [];
  for (let cycle = 1; cycle <= 30; cycle++) {
    const outcome = await evaluate(cdp, `(async () => {
      const game = document.getElementById('game');
      for (const route of ${JSON.stringify(solutions)}) {
        for (const key of route) document.querySelector('[data-key="' + key + '"]').click();
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      const state = { ...game.dataset };
      document.getElementById('again').click();
      return state;
    })()`);
    assert.equal(outcome.phase, 'complete');
    assert.equal(outcome.turns, '336');
    assert.equal(outcome.letters, '3');
    if (cycle === 1 || cycle % 5 === 0) {
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize, embedderHeapUsedSize } = await cdp.send('Runtime.getHeapUsage');
      samples.push({ cycle, usedSize, embedderHeapUsedSize });
    }
  }
  return samples;
}

async function checkRecovery(cdp) {
  for (const direction of 'RRRRRRRUUUUU') {
    const [key, code] = keys[direction];
    await press(cdp, key, key, code);
  }
  await click(cdp, 'bell');
  await press(cdp, 'ArrowRight', 'ArrowRight', 39);
  const inspect = () => evaluate(cdp, "({ ...document.getElementById('game').dataset })");
  const damaged = await inspect();
  assert.deepEqual(damaged, { phase: 'playing', level: '1', turns: '13', letters: '0', lives: '2',
    inventory: '1', freeze: '5', column: '1', row: '8' });
  const origin = await evaluate(cdp, 'performance.timeOrigin');
  await cdp.send('Page.reload');
  await waitForMenu(cdp, origin);
  await click(cdp, 'resume');
  assert.deepEqual(await inspect(), damaged);
  await evaluate(cdp, "localStorage.setItem('correio-da-lua:1', '{')");
  await click(cdp, 'home');
  assert.ok(await evaluate(cdp, "document.getElementById('resume').hidden && !!document.getElementById('notice').textContent"));
  await evaluate(cdp, "Storage.prototype.setItem = () => { throw new Error('storage unavailable'); }");
  await click(cdp, 'start');
  await press(cdp, 'ArrowRight', 'ArrowRight', 39);
  assert.equal((await readState(cdp)).turns, 1);
  assert.match(await evaluate(cdp, "document.getElementById('saving').textContent"), /Sem acesso/);
  return damaged;
}

async function play(cdp) {
  const initialLoad = await waitForMenu(cdp);
  assert.equal((await readState(cdp)).phase, 'menu');
  await click(cdp, 'start');
  const initial = await readState(cdp);
  assert.deepEqual(initial, { phase: 'playing', level: 1, turns: 0, letters: 0, lives: initial.lives });
  assert.ok(await evaluate(cdp, `(() => {
    const board = document.querySelector('#board');
    return board instanceof HTMLCanvasElement && board.width > 0 && board.height > 0 &&
      board.getBoundingClientRect().width > 0 && board.getBoundingClientRect().height > 0;
  })()`), 'Expected a visible, sized #board canvas');

  const levels = [];
  let state = initial;
  let reload;
  for (const [index, route] of solutions.entries()) {
    const level = index + 1;
    await startFrames(cdp, level);
    for (const [step, direction] of Array.from(route).entries()) {
      await new Promise(resolve => setTimeout(resolve, 1100 / (route.length - 1)));
      const [key, keyCode] = keys[direction];
      await press(cdp, key, key, keyCode);
      const next = await readState(cdp);
      const label = `Level ${level}, move ${step + 1} (${direction})`;
      const end = step === route.length - 1;
      assert.equal(next.turns, state.turns + 1, `${label}: cumulative turns`);
      assert.equal(next.phase, end && level === 10 ? 'complete' : 'playing', `${label}: phase`);
      assert.equal(next.level, end && level < 10 ? level + 1 : level, `${label}: level`);
      if (next.level !== level) assert.equal(next.letters, 0, `${label}: new level letters`);
      state = next;
    }
    levels.push(await finishFrames(cdp, level));
    if (level === 2) {
      const before = state;
      await cdp.send('Page.reload');
      const { loadMs } = await waitForMenu(cdp, initialLoad.timeOrigin);
      await click(cdp, 'resume');
      state = await readState(cdp);
      assert.deepEqual(state, before, 'Resume must restore the automatic save after level 2');
      reload = { loadMs, resumed: state };
    }
  }
  assert.equal(state.letters, 3, 'Completion requires all three letters');
  await click(cdp, 'again');
  const restarted = await readState(cdp);
  assert.deepEqual(restarted, initial, 'Again must restart the game at level 1');
  return { loadMs: initialLoad.loadMs, reload, levels, complete: state, restarted };
}

const options = optionsFrom(process.argv.slice(2));
assert.equal(options.keep, false, 'The Lua smoke always cleans up its isolated Chrome profile');
assert.ok(existsSync(options.chrome), `Chrome executable not found: ${options.chrome}`);
assert.ok(existsSync(artifact), `Lua export not found: ${fileURLToPath(artifact)}`);
assert.ok(Array.isArray(solutions) && solutions.length === 10 &&
  [...solutions].every(route => typeof route === 'string' && /^[RDLU]+$/.test(route)), 'Expected ten RDLU routes');

const profile = await mkdtemp(path.join(os.tmpdir(), 'engine-lua-browser-'));
const observation = { errors: [], warnings: [], failures: [], requests: [] };
let chrome, cdp;
try {
  chrome = launchChrome(options.chrome, profile, ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND']);
  const connection = await connectChrome(profile);
  cdp = connection.cdp;
  observePage(cdp, () => observation);
  cdp.on('Network.webSocketCreated', ({ url }) => observation.requests.push(url));
  cdp.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'warning') observation.warnings.push(args.map(arg => arg.value ?? arg.description));
    if (type === 'assert') observation.errors.push(args.map(arg => arg.value ?? arg.description));
  });
  cdp.on('Log.entryAdded', ({ entry }) => {
    if (entry.level === 'error') observation.errors.push(entry.text);
  });
  await Promise.all(['Page', 'Runtime', 'Network', 'Log'].map(domain => cdp.send(`${domain}.enable`)));
  await cdp.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'ws://*', 'wss://*', 'ftp://*'] });
  const navigation = await cdp.send('Page.navigate', { url: artifact.href });
  assert.equal(navigation.errorText, undefined, 'Lua file navigation failed');
  const result = await play(cdp);
  const samples = await endurance(cdp);
  const restored = await checkRecovery(cdp);
  const documents = observation.requests.filter(url => url === artifact.href);
  const external = observation.requests.filter(url => url !== artifact.href && !/^(data|blob):/.test(url));
  assert.deepEqual(external, [], 'Lua attempted requests outside its standalone export');
  assert.deepEqual(observation.errors, [], 'Lua page or console errors');
  assert.deepEqual(observation.failures, [], 'Lua resource failures');
  assert.equal(documents.length, 3, 'Expected initial navigation and two reloads');
  console.log(JSON.stringify({ ok: true, browser: connection.version.Browser, artifact: fileURLToPath(artifact),
    routeLengths: solutions.map(route => route.length), ...result, samples, restored, consoleWarnings: observation.warnings,
    errors: observation.errors, resourceFailures: observation.failures,
    requests: { document: documents.length, external: external.length } }, null, 2));
} catch (error) {
  console.error(error, observation.errors, observation.failures, (chrome?.stderr ?? '').slice(-4000));
  process.exitCode = 1;
} finally {
  stopChrome(cdp, chrome?.process);
  await removeTempRoot(profile);
}
