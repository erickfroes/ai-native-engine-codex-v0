import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { buildSceneStrictValidationReportV1, validateLoopScene } from '../src/index.mjs';
import { validateWithSchema } from '../src/schema/mini-json-schema.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const cliPath = path.join(repoRoot, 'engine/runtime/src/cli.mjs');
const mcpPath = path.join(repoRoot, 'tools/mcp-server/src/index.mjs');
const fixture = (name) => path.join(repoRoot, 'engine/runtime/test/fixtures', name);
const tutorial = path.join(repoRoot, 'scenes/tutorial.scene.json');
const reportSchemaPath = path.join(repoRoot, 'docs/schemas/scene-strict-validation-report-v1.schema.json');
const reportSchema = JSON.parse(readFileSync(reportSchemaPath, 'utf8'));
const reportRegistry = {
  'scene-strict-validation-report-v1.schema.json': {
    absolutePath: reportSchemaPath,
    schema: reportSchema
  }
};

async function callMcp(scenePath, toolName = 'validate_scene_strict') {
  const child = spawn(process.execPath, [mcpPath], {
    cwd: repoRoot,
    stdio: ['pipe', 'pipe', 'pipe']
  });
  child.stderr.resume();
  let buffer = '';
  const pending = new Map();
  let nextId = 1;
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
    const initialized = await request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'node-test', version: '1.0.0' }
    });
    assert.equal(initialized.result.protocolVersion, '2025-06-18');
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    return await request('tools/call', { name: toolName, arguments: { path: scenePath } });
  } finally {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }
}

function assertStrictReport(report, scenePath, valid) {
  assert.deepEqual(Object.keys(report).sort(), [
    'errors', 'scene', 'sceneStrictValidationReportVersion', 'systems', 'valid', 'warnings'
  ]);
  assert.equal(report.sceneStrictValidationReportVersion, 1);
  assert.equal(report.scene, scenePath);
  assert.equal(report.valid, valid);
  assert.deepEqual(validateWithSchema(report, reportSchema, reportRegistry, '$', []), []);
  for (const entry of [...report.errors, ...report.warnings]) {
    assert.deepEqual(Object.keys(entry).sort(),
      Object.hasOwn(entry, 'system') ? ['code', 'message', 'path', 'system'] : ['code', 'message', 'path']);
  }
}

async function assertParity(scenePath, valid) {
  const runtime = await buildSceneStrictValidationReportV1(scenePath);
  const cli = spawnSync(process.execPath, [cliPath, 'validate-scene-strict', scenePath, '--json'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
  const mcp = await callMcp(scenePath);
  assert.equal(cli.status, valid ? 0 : 1, cli.stderr);
  assert.equal(mcp.result.isError, !valid);
  assertStrictReport(runtime, scenePath, valid);
  assert.deepEqual(JSON.parse(cli.stdout), runtime);
  assert.deepEqual(mcp.result.structuredContent, runtime);
  return runtime;
}

test('strict report accepts tutorial and prefab scenes across runtime, CLI and MCP', async () => {
  const tutorialReport = await assertParity(tutorial, true);
  assert.deepEqual(tutorialReport.errors, []);
  assert.deepEqual(tutorialReport.systems.map(({ name }) => name), [
    'core.loop', 'input.keyboard', 'networking.replication'
  ]);
  await assertParity(fixture('prefab-usage-prefab-only.scene.json'), true);
});

test('strict report combines systems and invariant failures with stable paths', async () => {
  const combined = await assertParity(fixture('invalid_strict_combined.scene.json'), false);
  assert.deepEqual(combined.errors.map(({ code, path: issuePath }) => [code, issuePath]), [
    ['SCENE_SYSTEM_UNKNOWN', '$.systems[1]'],
    ['SCENE_INVARIANT_INVALID', '$.entities[1].id'],
    ['SCENE_INVARIANT_INVALID', '$.entities[1].components[1].kind']
  ]);
  const duplicate = await assertParity(fixture('invalid_duplicate_id.scene.json'), false);
  assert.deepEqual(duplicate.errors.map(({ code, path: issuePath }) => [code, issuePath]), [
    ['SCENE_INVARIANT_INVALID', '$.entities[1].id'],
    ['SCENE_INVARIANT_INVALID', '$.entities[1].components[1].kind'],
    ['SCENE_INVARIANT_INVALID', '$.systems']
  ]);
  const unknown = await assertParity(fixture('invalid_unknown_system.scene.json'), false);
  assert.deepEqual(unknown.errors.map(({ code, path: issuePath, system }) => [code, issuePath, system]), [
    ['SCENE_SYSTEM_UNKNOWN', '$.systems[1]', 'unknown.system']
  ]);
  const inherited = await assertParity(fixture('invalid_inherited_systems.scene.json'), false);
  assert.deepEqual(inherited.errors.map(({ system }) => system), ['toString', 'constructor', '__proto__']);
  const missingSystems = await assertParity(fixture('invalid_missing_systems.scene.json'), false);
  assert.ok(missingSystems.errors.some(({ code, path: issuePath }) =>
    code === 'SCENE_SYSTEMS_MISSING' && issuePath === '$.systems'));
  const emptySystems = await assertParity(path.join(repoRoot, 'scenes/invalid/empty-systems.scene.json'), false);
  assert.ok(emptySystems.errors.some(({ code, path: issuePath }) =>
    code === 'SCENE_SYSTEMS_EMPTY' && issuePath === '$.systems'));
});

test('strict report rejects missing, wrong-type and null entities without an exception', async () => {
  for (const [name, expectedPath] of [
    ['invalid_missing_entities.scene.json', '$.entities'],
    ['invalid_entities_type.scene.json', '$.entities'],
    ['invalid_null_scene.scene.json', '$']
  ]) {
    const result = await assertParity(fixture(name), false);
    assert.ok(result.errors.some(({ code, path: issuePath }) =>
      code === 'SCENE_SCHEMA_INVALID' && issuePath === expectedPath));
  }
});

test('strict report structures malformed, missing-file and unsafe-prefab failures', async () => {
  const malformed = await assertParity(fixture('invalid_malformed.scene.json'), false);
  assert.deepEqual(malformed.errors.map(({ code, path: issuePath }) => [code, issuePath]), [
    ['SCENE_JSON_MALFORMED', '$']
  ]);
  const missing = await assertParity(fixture('does-not-exist.scene.json'), false);
  assert.deepEqual(missing.errors.map(({ code, path: issuePath }) => [code, issuePath]), [
    ['SCENE_FILE_NOT_FOUND', '$']
  ]);
  const unsafe = await assertParity(fixture('invalid_prefab_unsafe_paths.scene.json'), false);
  assert.deepEqual(unsafe.errors.map(({ code, path: issuePath }) => [code, issuePath]), [
    ['SCENE_PREFAB_INVALID', '$.entities[0].prefab'],
    ['SCENE_PREFAB_INVALID', '$.entities[1].prefab'],
    ['SCENE_PREFAB_INVALID', '$.entities[2].prefab'],
    ['SCENE_PREFAB_INVALID', '$.entities[3].prefab']
  ]);
  const unresolved = await assertParity(fixture('invalid_prefab_missing.scene.json'), false);
  assert.ok(unresolved.errors.some(({ code, path: issuePath }) =>
    code === 'SCENE_PREFAB_INVALID' && issuePath === '$.entities[0].prefab'));
});

test('legacy preflight remains the default runtime, CLI and MCP contract', async () => {
  const scenePath = fixture('invalid_duplicate_id.scene.json');
  const runtime = await validateLoopScene(scenePath);
  const cli = spawnSync(process.execPath, [cliPath, 'validate-scene', scenePath, '--json'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
  const mcp = await callMcp(scenePath, 'validate_scene');
  assert.equal(runtime.sceneValidationReportVersion, 1);
  assert.equal(runtime.valid, true);
  assert.equal(cli.status, 0);
  assert.equal(mcp.result.isError, false);
  assert.deepEqual(JSON.parse(cli.stdout), runtime);
  assert.deepEqual(mcp.result.structuredContent, runtime);
});
