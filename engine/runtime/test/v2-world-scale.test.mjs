import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { snapshotStateV1 } from '../src/state/state-model-v1.mjs';
import { scaleWorld } from './helpers/scaleWorld.mjs';
import { runStateProcessor } from '../src/state/state-processor-registry-v1.mjs';
import { saveStateSnapshotV1, loadStateSnapshotSaveV1 } from '../src/save/state-snapshot-save.mjs';

const ticks = 600;

function simulate(world, until) {
  const start = performance.now();
  while (world.tick < until) {
    world.tick++;
    const result = runStateProcessor(world, 'movement.integrate');
    assert.equal(result.mutatedEntities.length, world.entities.length);
  }
  return performance.now() - start;
}

for (const count of [100, 500]) {
  test('V2 movement and checkpoint parity with ' + count + ' entities in one world', async context => {
    const reference = scaleWorld(count);
    const elapsed = simulate(reference, ticks);
    const expected = snapshotStateV1(reference);
    for (const entity of expected.entities) {
      const index = Number(entity.id.slice('courier-'.length));
      assert.deepEqual(entity.components.transform.fields, { x: index + 2 * ticks, y: (index % 2 ? -3 : 3) * ticks });
    }

    const outDir = await mkdtemp(join(tmpdir(), 'engine-world-scale-'));
    context.after(() => rm(outDir, { recursive: true, force: true }));
    const interrupted = scaleWorld(count);
    simulate(interrupted, ticks / 2);
    const saved = await saveStateSnapshotV1({ snapshot: snapshotStateV1(interrupted), outDir, contentVersion: 1 });
    const { snapshot } = await loadStateSnapshotSaveV1(saved.savePath);
    const restored = { stateVersion: 1, seed: snapshot.seed, scene: snapshot.scene,
      tick: snapshot.tick, entities: snapshot.entities };
    simulate(restored, ticks);
    assert.deepEqual(snapshotStateV1(restored), expected);
    context.diagnostic(JSON.stringify({ count, ticks, updates: count * ticks, simulationMs: elapsed,
      payloadBytes: (await readFile(saved.payloadPath)).length }));
  });
}
