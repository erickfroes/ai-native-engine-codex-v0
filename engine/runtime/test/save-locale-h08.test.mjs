import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { inspect } from 'node:util';

import { canonicalJSONStringify, createSha256Checksum } from '../src/save/canonical-json.mjs';
import {
  loadStateSnapshotSaveV1,
  saveStateSnapshotV1,
  saveStateSnapshotV1WithFileOps
} from '../src/save/state-snapshot-save.mjs';
import { buildWorldSnapshotMessage } from '../src/network/world-snapshot.mjs';
import { runDeterministicReplay } from '../src/replay/run-deterministic-replay.mjs';

const saveFileName = 'state-snapshot-v1.savegame.json';

async function tempDir(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'engine-h08-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

function snapshot(tick) {
  return { stateSnapshotVersion: 1, scene: 'h08', seed: 7, tick, entities: [] };
}

function failEnvelopePublication(savePath) {
  return {
    writeFile,
    rename: async (from, to) => {
      if (to === savePath) {
        throw new Error('injected envelope publication failure');
      }
      await rename(from, to);
    },
    rm
  };
}

async function assertConcurrentSaves(outDir, writes, expectedStatuses) {
  const settled = await Promise.allSettled(writes.map(({ promise }) => promise));
  const outcomes = settled.map((result, index) => ({ ...result, tick: writes[index].tick }));
  const successful = outcomes.filter(({ status }) => status === 'fulfilled');
  const savePath = path.join(outDir, saveFileName);

  const integrity = await Promise.allSettled([
    (async () => {
      const loaded = await loadStateSnapshotSaveV1(savePath);
      const winner = successful.find(({ tick }) => tick === loaded.snapshot.tick);
      assert.ok(winner, `published envelope points to tick ${loaded.snapshot.tick} without a successful writer`);
      assert.deepEqual(loaded.snapshot, snapshot(winner.tick));
      assert.deepEqual(loaded.envelope, winner.value.envelope);
      assert.equal(loaded.payloadPath, winner.value.payloadPath);
    })(),
    ...successful.map(async ({ tick, value }) => {
      const expected = snapshot(tick);
      assert.equal(value.savePath, savePath, `save path for tick ${tick}`);
      assert.equal(value.envelope.checksum, createSha256Checksum(expected), `checksum for tick ${tick}`);
      assert.equal(value.payloadPath, path.join(outDir, value.envelope.payloadRef), `payload path for tick ${tick}`);
      assert.equal(await readFile(value.payloadPath, 'utf8'), `${canonicalJSONStringify(expected)}\n`,
        `payload bytes for tick ${tick}`);
    }),
    (async () => {
      const temporaries = (await readdir(outDir)).filter((name) => name.endsWith('.tmp'));
      assert.deepEqual(temporaries, [], 'save temporaries remaining after both writes');
    })()
  ]);

  assert.deepEqual({
    statuses: outcomes.map(({ status }) => status),
    integrityFailures: integrity.flatMap(({ status, reason }) => status === 'rejected' ? [reason.stack] : [])
  }, {
    statuses: expectedStatuses,
    integrityFailures: []
  }, inspect({ platform: process.platform, arch: process.arch, node: process.version, outDir, outcomes }, { depth: null }));

  return settled;
}

test('failed envelope publication preserves the previous complete save and permits a retry', async (t) => {
  const outDir = await tempDir(t);
  const previous = await saveStateSnapshotV1({ snapshot: snapshot(1), outDir, contentVersion: 1 });
  const previousEnvelopeBytes = await readFile(previous.savePath, 'utf8');
  const previousPayloadBytes = await readFile(previous.payloadPath, 'utf8');

  await assert.rejects(
    saveStateSnapshotV1WithFileOps(
      { snapshot: snapshot(2), outDir, contentVersion: 1 },
      failEnvelopePublication(previous.savePath)
    ),
    /injected envelope publication failure/
  );

  assert.equal(await readFile(previous.savePath, 'utf8'), previousEnvelopeBytes);
  assert.equal(await readFile(previous.payloadPath, 'utf8'), previousPayloadBytes);
  assert.equal((await loadStateSnapshotSaveV1(previous.savePath)).snapshot.tick, 1);
  assert.equal((await readdir(outDir)).some((name) => name.endsWith('.tmp')), false);

  const next = await saveStateSnapshotV1({ snapshot: snapshot(2), outDir, contentVersion: 1 });
  assert.notEqual(next.envelope.payloadRef, previous.envelope.payloadRef);
  assert.equal((await loadStateSnapshotSaveV1(next.savePath)).snapshot.tick, 2);
});

test('failed first envelope publication does not expose an incomplete save', async (t) => {
  const outDir = await tempDir(t);
  const savePath = path.join(outDir, saveFileName);

  await assert.rejects(
    saveStateSnapshotV1WithFileOps(
      { snapshot: snapshot(1), outDir, contentVersion: 1 },
      failEnvelopePublication(savePath)
    ),
    /injected envelope publication failure/
  );

  assert.equal((await readdir(outDir)).includes(path.basename(savePath)), false);
  assert.equal((await readdir(outDir)).some((name) => name.endsWith('.tmp')), false);
});

test('failed payload publication leaves the previous save loadable', async (t) => {
  const outDir = await tempDir(t);
  const previous = await saveStateSnapshotV1({ snapshot: snapshot(1), outDir, contentVersion: 1 });
  const previousEnvelopeBytes = await readFile(previous.savePath, 'utf8');
  const fileOps = {
    writeFile,
    rename: async () => { throw new Error('injected payload publication failure'); },
    rm
  };

  await assert.rejects(
    saveStateSnapshotV1WithFileOps({ snapshot: snapshot(2), outDir, contentVersion: 1 }, fileOps),
    /injected payload publication failure/
  );
  assert.equal(await readFile(previous.savePath, 'utf8'), previousEnvelopeBytes);
  assert.equal((await loadStateSnapshotSaveV1(previous.savePath)).snapshot.tick, 1);
  assert.equal((await readdir(outDir)).some((name) => name.endsWith('.tmp')), false);
});

test('overlapping publications never rename to the same destination simultaneously', async (t) => {
  const outDir = await tempDir(t);
  const active = new Set();
  const overlaps = [];
  const fileOps = {
    writeFile,
    rm,
    async rename(from, to) {
      if (active.has(to)) overlaps.push(to);
      active.add(to);
      try {
        await new Promise(resolve => setTimeout(resolve, 30));
        await rename(from, to);
      } finally {
        active.delete(to);
      }
    }
  };
  const results = await Promise.allSettled([1, 1, 2].map(tick =>
    saveStateSnapshotV1WithFileOps({ snapshot: snapshot(tick), outDir, contentVersion: 1 }, fileOps)
  ));
  assert.deepEqual(overlaps, []);
  for (const result of results) assert.equal(result.status, 'fulfilled', result.reason?.message);
  assert.ok([1, 2].includes((await loadStateSnapshotSaveV1(path.join(outDir, saveFileName))).snapshot.tick));
});

test('concurrent saves publish only complete payloads and a complete last envelope', async (t) => {
  const outDir = await tempDir(t);
  const writes = [1, 2].map((tick) => ({
    tick,
    promise: saveStateSnapshotV1({ snapshot: snapshot(tick), outDir, contentVersion: 1 })
  }));
  await assertConcurrentSaves(outDir, writes, ['fulfilled', 'fulfilled']);
});

test('concurrent saves keep the successful envelope when another writer rejects', async (t) => {
  const outDir = await tempDir(t);
  const savePath = path.join(outDir, saveFileName);
  const successfulWrite = saveStateSnapshotV1({ snapshot: snapshot(2), outDir, contentVersion: 1 });
  const rejectedWrite = saveStateSnapshotV1WithFileOps(
    { snapshot: snapshot(1), outDir, contentVersion: 1 },
    {
      ...failEnvelopePublication(savePath),
      async writeFile(file, ...args) {
        if (path.basename(file).startsWith('.' + saveFileName)) await successfulWrite;
        await writeFile(file, ...args);
      }
    }
  );

  const [rejected] = await assertConcurrentSaves(outDir, [
    { tick: 1, promise: rejectedWrite },
    { tick: 2, promise: successfulWrite }
  ], ['rejected', 'fulfilled']);
  assert.equal(rejected.reason.message, 'injected envelope publication failure');
});

test('loader still accepts a legacy v1 envelope with the fixed payload filename', async (t) => {
  const outDir = await tempDir(t);
  const oldSnapshot = snapshot(3);
  const payloadRef = 'state-snapshot-v1.payload.json';
  const savePath = path.join(outDir, saveFileName);
  const envelope = {
    saveVersion: 1,
    contentVersion: 1,
    seed: oldSnapshot.seed,
    checksum: createSha256Checksum(oldSnapshot),
    payloadRef
  };
  await writeFile(path.join(outDir, payloadRef), `${canonicalJSONStringify(oldSnapshot)}\n`, 'utf8');
  await writeFile(savePath, `${canonicalJSONStringify(envelope)}\n`, 'utf8');

  const loaded = await loadStateSnapshotSaveV1(savePath);
  assert.deepEqual(loaded.snapshot, oldSnapshot);
  assert.deepEqual(loaded.envelope, envelope);
});

test('world snapshot ordering and replay signature are independent of locale collation', () => {
  const component = (kind) => ({ kind, version: 1, replicated: true, fields: {} });
  const scene = {
    metadata: { name: 'locale-h08' },
    systems: [],
    entities: [
      { id: 'ä', components: [component('ä'), component('z')] },
      { id: 'z', components: [component('ä'), component('z')] }
    ]
  };
  const originalLocaleCompare = String.prototype.localeCompare;
  const results = [];
  assert.notEqual(
    Math.sign(new Intl.Collator('en-US').compare('ä', 'z')),
    Math.sign(new Intl.Collator('sv-SE').compare('ä', 'z'))
  );

  try {
    for (const locale of ['en-US', 'sv-SE']) {
      const collator = new Intl.Collator(locale);
      String.prototype.localeCompare = function compareUsingLocale(other) {
        return collator.compare(this, other);
      };
      const message = buildWorldSnapshotMessage(scene, { tick: 0 });
      const replay = runDeterministicReplay(scene, { ticks: 0, seed: 7 });
      results.push({ message, signature: replay.replaySignature });
    }
  } finally {
    String.prototype.localeCompare = originalLocaleCompare;
  }

  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[0].message.payload.entities.map((entity) => entity.id), ['z', 'ä']);
  assert.deepEqual(results[0].message.payload.entities[0].components.map((item) => item.kind), ['z', 'ä']);
});
