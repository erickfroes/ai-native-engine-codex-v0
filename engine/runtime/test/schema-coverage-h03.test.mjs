import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { validateWithSchema } from '../src/schema/mini-json-schema.mjs';
import { loadSchemaRegistry } from '../src/schema/registry.mjs';
import { validateAssetManifestV1, validateInputIntentV1 } from '../src/index.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

async function json(relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), 'utf8'));
}

function hasError(errors, pathFragment) {
  assert.ok(errors.some((error) => error.path.includes(pathFragment)),
    `expected ${pathFragment} in ${JSON.stringify(errors)}`);
}

test('all published schemas use only supported keywords and resolvable references', async () => {
  const files = (await Promise.all(['schemas', 'docs/schemas'].map(async (directory) =>
    (await readdir(path.join(repoRoot, directory))).filter((name) => name.endsWith('.json'))
      .map((name) => `${directory}/${name}`)))).flat();
  assert.ok(files.length >= 44);
  const registry = Object.fromEntries(await Promise.all(files.map(async (file) => {
    const schema = await json(file);
    return [file, { fileName: path.basename(file), schema }];
  })));
  for (const file of files) {
    assert.doesNotThrow(() => validateWithSchema(null, registry[file].schema, registry), file);
  }
});

test('prefab and component conditions reject version, flags, limits and unknown fields', async () => {
  const registry = await loadSchemaRegistry();
  const prefab = await json('scenes/prefabs/player-actor.prefab.json');
  const schema = registry['prefab.schema.json'].schema;
  assert.deepEqual(validateWithSchema(prefab, schema, registry), []);

  for (const [mutate, expectedPath] of [
    [(copy) => { copy.prefabVersion = 999; }, '$.prefabVersion'],
    [(copy) => { copy.components[1].version = 999; }, '$.components[1].version'],
    [(copy) => { copy.components[1].replicated = true; }, '$.components[1].replicated'],
    [(copy) => { copy.components[1].fields.width = 0; }, '$.components[1].fields.width'],
    [(copy) => { copy.components[1].fields.extra = true; }, '$.components[1].fields.extra']
  ]) {
    const mutated = structuredClone(prefab);
    mutate(mutated);
    hasError(validateWithSchema(mutated, schema, registry), expectedPath);
  }
});

test('tile palette and audio volume enforce oneOf, property schemas and numeric limits', async () => {
  const registry = await loadSchemaRegistry();
  const schema = registry['component.schema.json'].schema;
  const tile = {
    kind: 'tile.layer', version: 1, replicated: false,
    fields: {
      tileWidth: 16, tileHeight: 16, columns: 1, rows: 1,
      tiles: [[0]], palette: { '0': { kind: 'empty' } }
    }
  };
  assert.deepEqual(validateWithSchema(tile, schema, registry), []);
  for (const [mutate, expectedPath] of [
    [(copy) => { copy.fields.tiles[0][0] = false; }, '$.fields.tiles[0][0]'],
    [(copy) => { copy.fields.palette = {}; }, '$.fields.palette'],
    [(copy) => { copy.fields.palette['0'] = { kind: 'unknown' }; }, '$.fields.palette.0']
  ]) {
    const mutated = structuredClone(tile);
    mutate(mutated);
    hasError(validateWithSchema(mutated, schema, registry), expectedPath);
  }
  const audio = { kind: 'audio.clip', version: 1, replicated: false,
    fields: { clipId: 'click', kind: 'sfx', volume: 0.5 } };
  assert.deepEqual(validateWithSchema(audio, schema, registry), []);
  for (const volume of ['loud', -0.1, 1.1]) {
    const mutated = structuredClone(audio);
    mutated.fields.volume = volume;
    hasError(validateWithSchema(mutated, schema, registry), '$.fields.volume');
  }
  const invalidTrigger = structuredClone(audio);
  invalidTrigger.fields.trigger = 'unknown-policy';
  hasError(validateWithSchema(invalidTrigger, schema, registry), '$.fields.trigger');
});

test('unions, local refs, patterns and exact minimum string length are enforced', async () => {
  const reportSchema = await json('docs/schemas/scene-validation-report-v1.schema.json');
  const report = {
    sceneValidationReportVersion: 1, scene: 'tutorial', valid: false,
    errors: [{ code: 'bad', message: 'bad' }], warnings: [], systems: []
  };
  assert.deepEqual(validateWithSchema(report, reportSchema, {}), []);
  report.errors[0].code = 7;
  hasError(validateWithSchema(report, reportSchema, {}), '$.errors[0].code');
  assert.deepEqual(validateWithSchema(null, { type: ['object', 'null'] }, {}), []);
  hasError(validateWithSchema(123, { type: ['object', 'null'] }, {}), '$');
  assert.deepEqual(validateWithSchema('', { type: ['string', 'null'] }, {}), []);
  hasError(validateWithSchema('', { type: ['string', 'null'], minLength: 1 }, {}), '$');
  hasError(validateWithSchema('ab', { type: 'string', minLength: 3 }, {}), '$');
  hasError(validateWithSchema('bad-hash', { type: 'string', pattern: '^[a-f0-9]{64}$' }, {}), '$');
});

test('relative document references use the referenced schema for nested validation', async () => {
  const schema = await json('docs/schemas/state-simulation-report-v1.schema.json');
  const snapshotSchema = await json('docs/schemas/state-snapshot-v1.schema.json');
  const registry = { 'state-snapshot-v1.schema.json': { schema: snapshotSchema } };
  const snapshot = { stateSnapshotVersion: 1, scene: 'tutorial', seed: 7, tick: 0, entities: [] };
  const report = {
    stateSimulationReportVersion: 1, scene: 'tutorial', ticks: 0, seed: 7,
    ticksExecuted: 0, processors: [], initialSnapshot: snapshot,
    finalSnapshot: structuredClone(snapshot), steps: []
  };
  assert.deepEqual(validateWithSchema(report, schema, registry), []);
  report.finalSnapshot.stateSnapshotVersion = 999;
  hasError(validateWithSchema(report, schema, registry), '$.finalSnapshot.stateSnapshotVersion');
});

test('own properties satisfy required and additionalProperties rules', () => {
  hasError(validateWithSchema({}, { type: 'object', required: ['toString'] }, {}), '$.toString');
  for (const name of ['constructor', 'toString', '__proto__']) {
    const value = Object.fromEntries([[name, 1]]);
    hasError(validateWithSchema(value, { type: 'object', additionalProperties: false }, {}), `$.${name}`);
  }
});

test('unknown validation keyword fails even inside a conditional branch not taken', () => {
  const schema = { type: 'object', properties: { kind: { type: 'string' } },
    if: { properties: { kind: { const: 'special' } } },
    then: { properties: { score: { minimun: 1 } } } };
  assert.throws(() => validateWithSchema({ kind: 'ordinary' }, schema, {}), /unsupported schema keyword.*minimun/i);
  assert.throws(() => validateWithSchema([], { type: 'array', items: false }, {}), /unsupported schema keyword value.*items/i);
  assert.throws(() => validateWithSchema(1, { type: 'number', minimum: '0' }, {}), /invalid schema keyword value.*minimum/i);
  assert.throws(() => validateWithSchema({}, { $ref: 'typo/scene-validation-report-v1.schema.json' }, {
    'scene-validation-report-v1.schema.json': { schema: { type: 'object' } }
  }), /Schema reference not found/);
});

test('public asset and input validators reject mutated published versions', async () => {
  const asset = await json('fixtures/assets/valid.asset-manifest.json');
  assert.equal((await validateAssetManifestV1(asset)).ok, true);
  asset.assetManifestVersion = 999;
  hasError((await validateAssetManifestV1(asset)).errors, '$.assetManifestVersion');

  const input = { inputIntentVersion: 1, tick: 1, entityId: 'player',
    actions: [{ type: 'move', axis: { x: 1, y: 0 } }] };
  assert.equal((await validateInputIntentV1(input)).ok, true);
  input.inputIntentVersion = 999;
  hasError((await validateInputIntentV1(input)).errors, '$.inputIntentVersion');
  input.inputIntentVersion = 1;
  input.actions[0].axis.x = 2;
  hasError((await validateInputIntentV1(input)).errors, '$.actions[0].axis.x');
});

test('CLI and MCP return the same schema error for invalid input intent version', async (t) => {
  const directory = await mkdtemp(path.join(repoRoot, '.tmp-schema-h03-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'bad.intent.json');
  await writeFile(file, JSON.stringify({ inputIntentVersion: 999, tick: 1,
    entityId: 'player', actions: [{ type: 'move', axis: { x: 1, y: 0 } }] }));
  const cli = spawnSync(process.execPath,
    ['engine/runtime/src/cli.mjs', 'validate-input-intent', file, '--json'],
    { cwd: repoRoot, encoding: 'utf8', timeout: 15000 });
  assert.equal(cli.status, 1, cli.stderr);
  const cliReport = JSON.parse(cli.stdout);
  hasError(cliReport.errors, '$.inputIntentVersion');

  const child = spawn(process.execPath, ['tools/mcp-server/src/index.mjs'],
    { cwd: repoRoot, stdio: ['pipe', 'pipe', 'pipe'] });
  child.stderr.resume();
  child.stdout.setEncoding('utf8');
  let buffer = '';
  const pending = new Map();
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const message = JSON.parse(line);
      const entry = pending.get(message.id);
      if (entry) {
        pending.delete(message.id);
        clearTimeout(entry.timer);
        entry.resolve(message);
      }
    }
  });
  t.after(async () => {
    for (const entry of pending.values()) clearTimeout(entry.timer);
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
  });
  let nextId = 0;
  function request(method, params) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`MCP timeout: ${method}`)); }, 15000);
      pending.set(id, { resolve, reject, timer });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }
  const init = await request('initialize', { protocolVersion: '2025-06-18',
    capabilities: {}, clientInfo: { name: 'schema-h03-test', version: '1' } });
  assert.equal(init.result.protocolVersion, '2025-06-18');
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  const response = await request('tools/call', { name: 'validate_input_intent',
    arguments: { path: path.relative(repoRoot, file) } });
  assert.equal(response.result.isError, true);
  assert.deepEqual(response.result.structuredContent.errors, cliReport.errors);
});
