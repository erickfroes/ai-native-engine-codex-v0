import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const serverPath = path.join(repoRoot, 'tools/mcp-server/src/index.mjs');

async function withClient(run) {
  const child = spawn(process.execPath, [serverPath], {
    cwd: repoRoot,
    stdio: ['pipe', 'pipe', 'pipe']
  });
  child.stderr.resume();
  let buffer = '';
  let nextId = 1;
  const pending = new Map();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const message = JSON.parse(line);
      if (pending.has(message.id)) {
        pending.get(message.id)(message);
        pending.delete(message.id);
      }
    }
  });
  function request(method, params) {
    const id = nextId++;
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    return new Promise((resolve) => pending.set(id, resolve));
  }
  try {
    await request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'h04b-test', version: '1.0.0' }
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    await run({
      request,
      call: (name, args) => request('tools/call', {
        name,
        ...(args === undefined ? {} : { arguments: args })
      })
    });
  } finally {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }
}

function assertInputError(response, pathFragment) {
  assert.equal(response.error, undefined);
  assert.equal(response.result.isError, true);
  assert.equal(response.result.structuredContent.errorName, 'ToolInputError');
  assert.ok(response.result.structuredContent.issues.some(({ path: issuePath }) =>
    issuePath === pathFragment), JSON.stringify(response.result));
}

test('all announced MCP tools reject extra arguments from their inputSchema', async () => {
  await withClient(async ({ request, call }) => {
    const listed = await request('tools/list');
    assert.ok(listed.result.tools.length >= 44);
    for (const tool of listed.result.tools) {
      assert.equal(tool.inputSchema.additionalProperties, false, tool.name);
      assertInputError(await call(tool.name, { debug: true }), '$.debug');
    }
  });
});

test('all announced MCP tools enforce their required keys before dispatch', async () => {
  await withClient(async ({ request, call }) => {
    const listed = await request('tools/list');
    for (const tool of listed.result.tools) {
      const firstRequired = tool.inputSchema.required[0];
      assertInputError(await call(tool.name, {}), `$.${firstRequired}`);
    }
  });
});

test('scene and render tools reject malformed argument shapes and property types', async () => {
  await withClient(async ({ call }) => {
    for (const name of ['validate_scene', 'validate_scene_strict', 'render_snapshot']) {
      assertInputError(await call(name), '$.path');
      for (const args of [null, [], 'bad']) {
        assertInputError(await call(name, args), '$');
      }
      assertInputError(await call(name, { path: 123 }), '$.path');
      assertInputError(await call(name, { path: './scenes/tutorial.scene.json', extra: true }), '$.extra');
    }
    assertInputError(await call('render_snapshot', {
      path: './scenes/tutorial.scene.json', tick: '1'
    }), '$.tick');
    assertInputError(await call('validate_scene', JSON.parse(
      '{"path":"./scenes/tutorial.scene.json","__proto__":{}}'
    )), '$.__proto__');
    assertInputError(await call('render_browser_demo', {
      path: './scenes/tutorial.scene.json', uiSystem: 'yes'
    }), '$.uiSystem');
    assertInputError(await call('keyboard_to_input_intent', {
      tick: 1, entityId: 'player', keys: [1]
    }), '$.keys[0]');
    assertInputError(await call('simulate_state', {
      path: './scenes/tutorial.scene.json', ticks: 1, processors: [false]
    }), '$.processors[0]');
  });
});

test('valid arguments and domain failures retain reports; unknown tool remains JSON-RPC error', async () => {
  await withClient(async ({ call }) => {
    const valid = await call('validate_scene', { path: './scenes/tutorial.scene.json' });
    assert.equal(valid.result.isError, false);
    assert.equal(valid.result.structuredContent.sceneValidationReportVersion, 1);
    const strict = await call('validate_scene_strict', { path: './scenes/tutorial.scene.json' });
    assert.equal(strict.result.isError, false);
    assert.equal(strict.result.structuredContent.sceneStrictValidationReportVersion, 1);
    const rendered = await call('render_snapshot', { path: './scenes/tutorial.scene.json' });
    assert.equal(rendered.result.isError, false);
    assert.ok(rendered.result.structuredContent);
    const semantic = await call('render_snapshot', {
      path: './scenes/tutorial.scene.json', width: 0
    });
    assert.equal(semantic.result.isError, true);
    assert.match(semantic.result.content[0].text, /`width` must be an integer >= 1/);
    assert.notEqual(semantic.result.structuredContent?.errorName, 'ToolInputError');
    const domain = await call('validate_scene_strict', {
      path: './engine/runtime/test/fixtures/invalid_duplicate_id.scene.json'
    });
    assert.equal(domain.result.isError, true);
    assert.equal(domain.result.structuredContent.sceneStrictValidationReportVersion, 1);
    assert.equal(domain.result.structuredContent.errorName, undefined);
    const unknown = await call('does_not_exist', {});
    assert.equal(unknown.error.code, -32602);
  });
});
