import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const defaultChrome = process.platform === 'win32'
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : '/usr/bin/google-chrome';
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function optionsFrom(argv) {
  const options = { chrome: process.env.CHROME_PATH || defaultChrome, keep: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--chrome' && argv[i + 1]) options.chrome = argv[++i];
    else if (argv[i] === '--keep') options.keep = true;
    else throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
  }
  return options;
}

export async function waitFor(read, label) {
  const deadline = Date.now() + 15000;
  let lastError;
  while (Date.now() < deadline) {
    try { const result = await read(); if (result) return result; }
    catch (error) { lastError = error; }
    await delay(50);
  }
  throw new Error(`Timed out waiting for ${label}: ${lastError?.message ?? 'not ready'}`);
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
        clearTimeout(pending.timer);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result ?? {});
      } else {
        for (const listener of this.listeners.get(message.method) ?? []) listener(message.params ?? {});
      }
    });
    socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error(`CDP closed during ${pending.method}`));
      }
      this.pending.clear();
    });
  }

  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { socket.close(); reject(new Error('CDP connection timeout')); }, 10000);
      socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('CDP connection failed')); }, { once: true });
    });
    return new CdpClient(socket);
  }

  on(method, listener) { this.listeners.set(method, [...(this.listeners.get(method) ?? []), listener]); }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`CDP ${method} timeout`)); }, 10000);
      this.pending.set(id, { method, resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { this.socket.close(); }
}

export async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}

export async function click(cdp, id) {
  const point = await evaluate(cdp, `(() => {
    const element = document.getElementById(${JSON.stringify(id)});
    element.scrollIntoView({block:'center'});
    const rect = element.getBoundingClientRect();
    return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
  })()`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
  }
}

export async function press(cdp, code, key, keyCode) {
  for (const type of ['keyDown', 'keyUp']) {
    await cdp.send('Input.dispatchKeyEvent', { type, key, code,
      windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  }
}

export function launchChrome(executable, profilePath, extraArgs = []) {
  const session = { stderr: '' };
  const chrome = spawn(executable, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${profilePath}`, '--window-size=1280,900', ...extraArgs, 'about:blank'
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  chrome.on('error', (error) => { session.stderr += error.message; });
  chrome.stderr.on('data', (chunk) => { session.stderr += chunk.toString(); });
  session.process = chrome;
  return session;
}

export async function connectChrome(profilePath) {
  const port = await waitFor(async () => Number((await readFile(path.join(profilePath, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]), 'Chrome port');
  const [version, pages] = await Promise.all([
    fetch(`http://127.0.0.1:${port}/json/version`).then((response) => response.json()),
    fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json())
  ]);
  const cdp = await CdpClient.connect(pages.find((candidate) => candidate.type === 'page').webSocketDebuggerUrl);
  return { cdp, version };
}

export function observePage(cdp, currentObservation) {
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    currentObservation()?.errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
  });
  cdp.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') currentObservation()?.errors.push(args.map((arg) => arg.value ?? arg.description).join(' '));
  });
  cdp.on('Network.loadingFailed', ({ errorText }) => { currentObservation()?.failures.push(errorText); });
  cdp.on('Network.requestWillBeSent', ({ request }) => { currentObservation()?.requests.push(request.url); });
}

export function stopChrome(cdp, chrome) {
  cdp?.close();
  if (chrome?.pid) {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else chrome.kill('SIGTERM');
  }
}

export async function removeTempRoot(tempRoot) {
  assert.ok(path.resolve(tempRoot).startsWith(path.resolve(os.tmpdir()) + path.sep), 'Refusing to remove non-temp path');
  await rm(tempRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
