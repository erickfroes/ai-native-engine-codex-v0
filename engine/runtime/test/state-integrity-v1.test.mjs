import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  canonicalJSONStringify, createSha256Checksum, createInitialStateFromScene,
  createStateModelV1FromScene, snapshotStateV1, loadSceneFile,
  saveStateSnapshotV1, loadStateSnapshotSaveV1, runDeterministicReplay,
  buildWorldSnapshotMessage
} from '../src/index.mjs';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.join(testDir, 'fixtures/state-integrity/special-own-keys.scene.json');
const tutorialPath = path.resolve(testDir, '../../../scenes/tutorial.scene.json');

async function specialScene() {
  return JSON.parse(await readFile(fixturePath, 'utf8'));
}

function assertOwnJsonCopy(actual, expected) {
  assert.deepEqual(actual, expected);
  if (expected === null || typeof expected !== 'object') return;
  assert.equal(Object.getPrototypeOf(actual), Array.isArray(expected) ? Array.prototype : Object.prototype);
  assert.notEqual(actual, expected);
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort());
  for (const key of Object.keys(expected)) {
    assert.equal(Object.hasOwn(actual, key), true, `missing own key ${key}`);
    assertOwnJsonCopy(actual[key], expected[key]);
  }
}

test('canonical JSON preserves special own keys at root, nested and array positions', async () => {
  const fields = (await specialScene()).entities[0].components[3].fields;
  const prototypeBefore = Object.getOwnPropertyDescriptors(Object.prototype);
  const serialized = canonicalJSONStringify(fields);
  assertOwnJsonCopy(JSON.parse(serialized), fields);
  assert.equal(canonicalJSONStringify(JSON.parse('{"__proto__":null}')), '{"__proto__":null}');
  assert.equal(canonicalJSONStringify(JSON.parse('{"__proto__":17}')), '{"__proto__":17}');
  assert.deepEqual(Object.getOwnPropertyDescriptors(Object.prototype), prototypeBefore);
});

test('canonical bytes and checksums distinguish changes confined to formerly lost properties', () => {
  for (const pair of [
    ['{"__proto__":{"value":1}}', '{"__proto__":{"value":2}}'],
    ['{"nested":{"__proto__":1}}', '{"nested":{"__proto__":2}}'],
    ['[{"__proto__":1}]', '[{"__proto__":2}]']
  ]) {
    const [left, right] = pair.map(JSON.parse);
    assert.notEqual(canonicalJSONStringify(left), canonicalJSONStringify(right));
    assert.notEqual(createSha256Checksum(left), createSha256Checksum(right));
  }
});

test('state and snapshot preserve own component kinds and recursively detached data', async () => {
  const scene = await specialScene();
  const prototypeBefore = Object.getOwnPropertyDescriptors(Object.prototype);
  const inputBefore = JSON.stringify(scene);
  const state = createStateModelV1FromScene(scene, { seed: 42 });
  const snapshot = snapshotStateV1(state);
  for (const component of scene.entities[0].components) {
    const { kind, ...payload } = component;
    assert.equal(Object.hasOwn(state.entities[0].components, kind), true, kind);
    assertOwnJsonCopy(state.entities[0].components[kind], payload);
    assertOwnJsonCopy(snapshot.entities[0].components[kind], state.entities[0].components[kind]);
  }
  assertOwnJsonCopy(state.resources.metadata, scene.metadata);
  snapshot.entities[0].components['custom.data'].fields.items[0].__proto__.value = 99;
  assert.equal(state.entities[0].components['custom.data'].fields.items[0].__proto__.value, 8);
  assert.equal(JSON.stringify(scene), inputBefore);
  assert.deepEqual(Object.getOwnPropertyDescriptors(Object.prototype), prototypeBefore);
});

test('save/load retains special own keys and detects tampering of __proto__ data', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'engine-state-integrity-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const scene = await specialScene();
  // Build the input independently of the state-copy implementation under test.
  const snapshot = {
    stateSnapshotVersion: 1, scene: 'state-integrity', seed: 42, tick: 0,
    entities: [{ id: scene.entities[0].id, components: Object.fromEntries(
      scene.entities[0].components.map(({ kind, ...payload }) => [kind, payload])
    ) }]
  };
  const saved = await saveStateSnapshotV1({ snapshot, outDir: directory, contentVersion: 1 });
  const loaded = await loadStateSnapshotSaveV1(saved.savePath);
  assertOwnJsonCopy(loaded.snapshot, snapshot);
  assert.equal(loaded.envelope.saveVersion, 1);
  const payload = JSON.parse(await readFile(saved.payloadPath, 'utf8'));
  payload.entities[0].components['custom.data'].fields.__proto__.integrityMarker = 'tampered';
  await writeFile(saved.payloadPath, JSON.stringify(payload));
  await assert.rejects(loadStateSnapshotSaveV1(saved.savePath), /checksum mismatch/);
});

test('world snapshot retains special fields and replay signature covers them', async () => {
  const scene = await specialScene();
  const message = buildWorldSnapshotMessage(scene, { tick: 3 });
  for (const component of scene.entities[0].components) {
    assert.deepEqual(message.payload.entities[0].components.find(({ kind }) => kind === component.kind).fields, component.fields);
  }
  const first = runDeterministicReplay(scene, { ticks: 3, seed: 42 });
  const changed = await specialScene();
  changed.entities[0].components[3].fields.__proto__.integrityMarker = 'changed';
  const second = runDeterministicReplay(changed, { ticks: 3, seed: 42 });
  assert.notEqual(first.replaySignature, second.replaySignature);
  assert.equal(first.replaySignature, runDeterministicReplay(scene, { ticks: 3, seed: 42 }).replaySignature);
});

test('ordinary canonical bytes, tutorial snapshot checksum and replay signature keep their baseline', async () => {
  const plain = JSON.parse('{"z":[3,{"b":true,"a":null}],"a":{"y":2,"x":"stable"}}');
  assert.equal(canonicalJSONStringify(plain), '{"a":{"x":"stable","y":2},"z":[3,{"a":null,"b":true}]}');
  assert.equal(createSha256Checksum(plain), 'sha256:ec32c74ec0093d3f98f77328bef8d1eb83589a41317d8c8d153830f7c464c19e');
  assert.equal(createSha256Checksum(snapshotStateV1(await createInitialStateFromScene(tutorialPath))),
    'sha256:bb21a270b15b8a2650ed64150e1336fdd9ea7c256adf927977e1bd6551abcae7');
  assert.equal(runDeterministicReplay(await loadSceneFile(tutorialPath), { ticks: 3, seed: 42 }).replaySignature,
    '2b609d7324f0e828538515d1e4d8c256ce103b35763f1f5436c643bc5bce3d62');
});

test('legacy normalization of undefined, nonfinite numbers and unsupported roots is unchanged', () => {
  const sparse = [];
  sparse[2] = undefined;
  assert.equal(canonicalJSONStringify({ omitted: undefined, values: [undefined, NaN, Infinity, -Infinity], sparse }),
    '{"sparse":[null,null,null],"values":[null,null,null,null]}');
  assert.throws(() => canonicalJSONStringify(undefined), /unsupported root value/);
  assert.throws(() => canonicalJSONStringify(1n), /unsupported value type/);
});

test('legacy save without lost fields loads but a checksum omitting present __proto__ data fails', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'engine-state-integrity-legacy-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const snapshot = {
    stateSnapshotVersion: 1, scene: 'legacy', seed: 42, tick: 0,
    entities: [{ id: 'entity', components: { custom: { fields: { value: 1 } } } }]
  };
  const saved = await saveStateSnapshotV1({ snapshot, outDir: directory, contentVersion: 1 });
  assert.deepEqual((await loadStateSnapshotSaveV1(saved.savePath)).snapshot, snapshot);
  const withPreviouslyIgnoredData = JSON.parse(JSON.stringify(snapshot));
  withPreviouslyIgnoredData.entities[0].components.custom.fields = JSON.parse('{"value":1,"__proto__":{"value":99}}');
  await writeFile(saved.payloadPath, JSON.stringify(withPreviouslyIgnoredData));
  await assert.rejects(loadStateSnapshotSaveV1(saved.savePath), /checksum mismatch/);
});
