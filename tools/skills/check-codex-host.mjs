// Opt-in host probe. The normal test suite needs Node only, not a Codex installation.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { toolCatalog } from '../mcp-server/src/tool-catalog.mjs';
import { validateSkills } from './validate-skills.mjs';

const cwd = fileURLToPath(new URL('../../', import.meta.url));
const serverName = 'ai_engine_tools';
const cli = (...args) => execFileSync('codex', args, { cwd, encoding: 'utf8', timeout: 30_000, windowsHide: true });
const version = cli('--version').trim();
const config = JSON.parse(cli('mcp', 'get', serverName, '--json'));
assert.equal(config.enabled, true);
const { type, command, args, cwd: serverCwd } = config.transport;
assert.equal(type, 'stdio');
assert.equal(command, 'node');
assert.deepEqual(args, ['tools/mcp-server/src/index.mjs']);
assert.equal(serverCwd, '.', 'Open the project at its root and check the MCP working directory');
const report = await validateSkills({ root: cwd });
assert.ok(report.ok, JSON.stringify(report.errors));
const expected = report.skills.filter(s => s.scope === 'local').map(s => s.name).sort();

// Without a thread, the app server can omit project-level MCP configuration.
// Pass just the verified transport to this process, never credentials or global overrides.
const transport = `mcp_servers.${serverName}={command="${command}",args=${JSON.stringify(args)},cwd="${serverCwd}"}`;
const child = spawn('codex', ['app-server', '-c', transport], {
  cwd, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true
});
const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
let nextId = 0;
function send(message) {
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
}
async function request(method, params) {
  const id = ++nextId;
  send({ id, method, params });
  for (;;) {
    const { value, done } = await lines.next();
    assert.ok(!done, `Codex closed or timed out during ${method}`);
    const response = JSON.parse(value);
    if (response.id !== id) continue;
    if (response.error) throw new Error(`${method}: ${response.error.message}`);
    return response.result;
  }
}
const timeout = setTimeout(() => child.kill(), 60_000);
try {
  await request('initialize', {
    clientInfo: { name: 'engine-integration-check', version: '1.0.0' },
    capabilities: { experimentalApi: true }
  });
  send({ method: 'initialized', params: {} });
  const inventory = await request('skills/list', { cwds: [cwd], forceReload: true });
  const found = inventory.data.flatMap(d => d.skills.filter(s => s.scope === 'repo' && s.enabled !== false).map(s => s.name));
  assert.deepEqual(expected.filter(name => !found.includes(name)), [], 'Missing or disabled project skills');
  const status = await request('mcpServerStatus/list', { serverName, detail: 'toolsAndAuthOnly' });
  const server = status.data.find(s => s.name === serverName);
  assert.ok(server, 'Project MCP server missing from Codex inventory');
  const names = Object.keys(server.tools).sort();
  assert.deepEqual(names, toolCatalog.map(t => t.name).sort());
  console.log(JSON.stringify({ version, explicitTransport: true, localSkills: expected.length, serverName, tools: names.length }));
} finally {
  clearTimeout(timeout);
  child.stdin.end();
  child.kill();
}
