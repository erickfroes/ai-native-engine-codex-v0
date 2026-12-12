import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { toolCatalog } from '../src/tool-catalog.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const tutorial = { path: 'scenes/tutorial.scene.json' };

test('Codex MCP stdio exposes the catalog and validates tutorial without writing files', { timeout: 60_000 }, async (t) => {
  const server = spawn(process.execPath, ['tools/mcp-server/src/index.mjs'], {
    cwd: root,
    stdio: ['pipe', 'pipe', 'inherit']
  });
  t.after(() => server.kill());
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  let nextId = 1;
  function send(message) {
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  }
  async function request(method, params) {
    const id = nextId++;
    send({ id, method, params });
    const { value, done } = await lines.next();
    assert.equal(done, false, `MCP closed before replying to ${method}`);
    const reply = JSON.parse(value);
    assert.equal(reply.id, id);
    assert.equal(reply.error, undefined);
    return reply.result;
  }
  const init = await request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'codex-integration-test', version: '1.0.0' }
  });
  assert.equal(init.protocolVersion, '2025-06-18');
  assert.equal(init.serverInfo.name, 'ai-engine-tools');
  send({ method: 'notifications/initialized' });
  const { tools } = await request('tools/list');
  const names = tools.map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(names, toolCatalog.map(({ name }) => name));
  const words = new Set(init.instructions.split(/[^a-zA-Z0-9_]+/));
  for (const name of names) assert.ok(words.has(name), `Missing tool in instructions: ${name}`);
  t.diagnostic(`${init.serverInfo.name} ${init.serverInfo.version} · ${names.length} tools`);

  for (const [name, versionKey] of [
    ['validate_scene', 'sceneValidationReportVersion'],
    ['validate_scene_strict', 'sceneStrictValidationReportVersion']
  ]) {
    const result = await request('tools/call', { name, arguments: tutorial });
    assert.equal(result.isError, false);
    assert.equal(result.structuredContent[versionKey], 1);
    assert.equal(result.structuredContent.valid, true);
    assert.deepEqual(result.structuredContent.errors, []);
  }
  const invalid = await request('tools/call', {
    name: 'validate_scene', arguments: { ...tutorial, debug: true }
  });
  assert.equal(invalid.isError, true);
  assert.equal(invalid.structuredContent.errorName, 'ToolInputError');
  assert.ok(invalid.structuredContent.issues.some(({ path }) => path === '$.debug'));

  // Exercise the arguments shipped to players of the reference game.
  const skill = await readFile(new URL('../../../plugins/engine-codex-integration/skills/engine-playtest/SKILL.md', import.meta.url), 'utf8');
  const args = JSON.parse(skill.match(/```json\s+([\s\S]*?)```/)[1]);
  assert.deepEqual(Object.keys(args).sort(), ['actions', 'path']);
  assert.equal(args.path, 'scenes/v2-mini/v2-mini.game-pack.json');
  for (const scene of ['trail', 'grove']) {
    for (const name of ['validate_scene', 'validate_scene_strict']) {
      const report = await request('tools/call', { name, arguments: { path: `scenes/v2-mini/${scene}.scene.json` } });
      assert.equal(report.isError, false);
      assert.equal(report.structuredContent.valid, true);
    }
  }
  const game = await request('tools/call', { name: 'run_v2_game', arguments: args });
  assert.equal(game.isError, false);
  const { phase, sceneId, transitions } = game.structuredContent.states.at(-1);
  assert.deepEqual({ phase, sceneId, transitions }, { phase: 'complete', sceneId: 'grove', transitions: 1 });
  t.diagnostic(`engine-playtest · ${phase} · ${sceneId} · transitions=${transitions}`);
});
