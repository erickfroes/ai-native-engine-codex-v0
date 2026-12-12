#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes } from '../games/farol-abissal/rules.mjs';
import {
  click, connectChrome, evaluate, launchChrome, observePage, optionsFrom,
  press, removeTempRoot, stopChrome, waitFor
} from './browser-cdp.mjs';

const artifact = new URL('../Farol-Abissal.html', import.meta.url);
const arrowKeys = {
  R: ['ArrowRight', 39],
  D: ['ArrowDown', 40],
  L: ['ArrowLeft', 37],
  U: ['ArrowUp', 38]
};

async function readState(cdp) {
  const state = await evaluate(cdp, `(() => {
    const { scene, moves, phase, lights } = document.getElementById('game').dataset;
    return { scene, moves, phase, lights };
  })()`);
  assert.ok(['menu', 'playing', 'complete'].includes(state.phase), 'Invalid #game data-phase');
  assert.match(state.moves ?? '', /^\d+$/, 'Invalid #game data-moves');
  assert.match(state.lights ?? '', /^[0-3]$/, 'Invalid #game data-lights');
  return { ...state, moves: Number(state.moves), lights: Number(state.lights) };
}

async function waitForMenu(cdp) {
  await waitFor(() => evaluate(cdp, `location.href === ${JSON.stringify(artifact.href)}
    && document.readyState === 'complete'
    && document.getElementById('game')?.dataset.phase === 'menu'`), 'loaded Farol menu');
  return readState(cdp);
}

async function move(cdp, direction) {
  const [key, keyCode] = arrowKeys[direction];
  await press(cdp, key, key, keyCode);
  return readState(cdp);
}

function checkMove(before, after, label) {
  assert.equal(after.phase, 'playing', label);
  assert.equal(after.scene, before.scene, label);
  assert.equal(after.moves, before.moves + 1, label);
}

async function finishRoute(cdp, route, initial, offset, expected) {
  let state = initial;
  for (let index = offset; index < route.length; index += 1) {
    const next = await move(cdp, route[index]);
    const label = `${initial.scene} move ${index + 1} (${route[index]})`;
    if (index === route.length - 1) {
      assert.equal(next.scene, expected.scene, label);
      assert.equal(next.phase, expected.phase, label);
    } else {
      checkMove(state, next, label);
    }
    state = next;
  }
  return state;
}

async function play(cdp) {
  const menu = await waitForMenu(cdp);
  await click(cdp, 'start');
  const recife = await readState(cdp);
  assert.equal(recife.scene, 'recife');
  assert.equal(recife.phase, 'playing');
  assert.equal(recife.moves, 0);
  assert.equal(recife.lights, 0);
  await click(cdp, 'board');

  const firstMove = await move(cdp, routes[0][0]);
  checkMove(recife, firstMove, 'first Recife move');
  const beforeUndo = await move(cdp, routes[0][1]);
  checkMove(firstMove, beforeUndo, 'move before undo');
  assert.equal(beforeUndo.lights, 1, 'second Recife move must collect the first light');
  await click(cdp, 'undo');
  const afterUndo = await readState(cdp);
  assert.deepEqual(afterUndo, firstMove, 'undo must restore the previous move count and lights');
  await click(cdp, 'retry');
  const afterRetry = await readState(cdp);
  assert.deepEqual(afterRetry, recife, 'retry must restart the current scene');
  const abismo = await finishRoute(cdp, routes[0], afterRetry, 0, { scene: 'abismo', phase: 'playing' });
  assert.equal(abismo.lights, 0);

  let beforeSave = abismo;
  const saveAt = 2;
  for (const direction of routes[1].slice(0, saveAt)) {
    const next = await move(cdp, direction);
    checkMove(beforeSave, next, 'Abismo move before save');
    beforeSave = next;
  }
  assert.equal(beforeSave.lights, 1, 'save must include the first Abismo light');
  await click(cdp, 'save');
  await cdp.send('Page.reload');
  const afterReload = await waitForMenu(cdp);
  await click(cdp, 'resume');
  const afterResume = await readState(cdp);
  assert.deepEqual(afterResume, beforeSave, 'resume must restore the saved Abismo state');
  const complete = await finishRoute(cdp, routes[1], afterResume, saveAt, { scene: 'abismo', phase: 'complete' });
  assert.equal(complete.lights, 3);

  await click(cdp, 'again');
  const afterAgain = await readState(cdp);
  assert.deepEqual(afterAgain, recife, 'again must restart the game at Recife');
  return { menu, recife, beforeUndo, afterUndo, afterRetry, abismo, beforeSave, afterReload, afterResume, complete, afterAgain };
}

async function checkTouch(cdp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const bounds = await evaluate(cdp, `(() => {
    const rect = document.getElementById('board').getBoundingClientRect();
    return { x: rect.left + 40, y: rect.top + 60, right: rect.right, bottom: rect.bottom };
  })()`);
  assert.ok(bounds.right <= 390 && bounds.bottom <= 844);
  for (const type of ['touchStart', 'touchMove', 'touchEnd']) {
    const touchPoints = type === 'touchEnd' ? [] :
      [{ x: bounds.x + (type === 'touchMove' ? 60 : 0), y: bounds.y }];
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  }
  await waitFor(async () => (await readState(cdp)).moves === 1, 'swipe right');
  return readState(cdp);
}

async function main() {
  const options = optionsFrom(process.argv.slice(2));
  assert.equal(options.keep, false, 'The Farol smoke always removes its temporary profile');
  assert.ok(existsSync(options.chrome), `Chrome executable not found: ${options.chrome}`);
  assert.ok(existsSync(artifact), `Farol export not found: ${fileURLToPath(artifact)}`);
  assert.ok(
    Array.isArray(routes) && routes.length === 2 &&
      routes.every(route => typeof route === 'string' && /^[RDLU]{3,}$/.test(route)),
    'Expected two RDLU solution routes with at least two moves before each scene ends'
  );

  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'engine-farol-browser-'));
  const profilePath = path.join(tempRoot, 'chrome-profile');
  const observation = { errors: [], failures: [], requests: [] };
  let chrome, cdp;
  let report;
  try {
    chrome = launchChrome(options.chrome, profilePath, ['--disable-background-networking']);
    const connection = await connectChrome(profilePath);
    cdp = connection.cdp;
    observePage(cdp, () => observation);
    cdp.on('Network.webSocketCreated', ({ url }) => observation.requests.push(url));
    await Promise.all([cdp.send('Page.enable'), cdp.send('Runtime.enable'), cdp.send('Network.enable')]);
    await cdp.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'ws://*', 'wss://*', 'ftp://*'] });
    const navigation = await cdp.send('Page.navigate', { url: artifact.href });
    assert.equal(navigation.errorText, undefined, 'Farol file navigation failed');
    const states = await play(cdp);
    states.afterSwipe = await checkTouch(cdp);
    const documents = observation.requests.filter(url => url === artifact.href);
    const unexpected = observation.requests.filter(url => url !== artifact.href && !/^(data|blob):/.test(url));
    assert.deepEqual(unexpected, [], 'Farol attempted requests outside the standalone export');
    assert.deepEqual(observation.errors, [], 'Farol page/console errors');
    assert.deepEqual(observation.failures, [], 'Farol resource failures');
    assert.equal(documents.length, 2, 'Expected initial navigation and reload of the Farol file');
    report = { ok: true, browser: connection.version.Browser, node: process.version,
      platform: `${process.platform}/${process.arch}`, surface: 'isolated headless Chrome / CDP / file://',
      artifact: fileURLToPath(artifact), routeLengths: routes.map(route => route.length), states,
      errors: observation.errors, resourceFailures: observation.failures,
      requests: { document: documents.length, inline: observation.requests.length - documents.length, external: 0 } };
  } catch (error) {
    process.stderr.write(`${error.stack ?? error}\n${JSON.stringify(observation.errors)}\n${(chrome?.stderr ?? '').slice(-4000)}\n`);
    process.exitCode = 1;
  } finally {
    stopChrome(cdp, chrome?.process);
    await removeTempRoot(tempRoot);
  }
  if (report) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

await main();
