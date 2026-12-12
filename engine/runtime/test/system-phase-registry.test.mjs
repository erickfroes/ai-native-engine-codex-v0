import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getSystemPhaseRegistryV1,
  getSystemPhase,
  getKnownSystemPhase,
  listSystemPhases,
  assertSystemHasPhase,
  assertPhaseRegistryIntegrity,
  createPhasedLoopSchedulePreview
} from '../src/index.mjs';
import { assertSystemPhaseRegistryV1 } from './helpers/assertSystemPhaseRegistryV1.mjs';

test('system phase registry v1 has expected shape and mappings', () => {
  const registry = getSystemPhaseRegistryV1();
  assertSystemPhaseRegistryV1(registry);
});

test('system phase lookup helpers return expected values', () => {
  assert.equal(getSystemPhase('core.loop'), 'core');
  assert.equal(getSystemPhase('input.keyboard'), 'input');
  assert.equal(getSystemPhase('networking.replication'), 'networking');
  assert.equal(getSystemPhase('unknown.system'), undefined);

  assert.equal(getKnownSystemPhase('core.loop'), 'core');
  assert.equal(getKnownSystemPhase('unknown.system'), undefined);
  assert.equal(assertSystemHasPhase('core.loop'), 'core');
  assert.throws(() => assertSystemHasPhase('unknown.system'), /missing phase for known system/);
});

test('inherited system names have no phase or known-system preview metadata', () => {
  const inherited = ['toString', 'constructor', '__proto__'];
  for (const name of inherited) {
    assert.equal(getSystemPhase(name), undefined, name);
    assert.equal(getKnownSystemPhase(name), undefined, name);
    assert.throws(() => assertSystemHasPhase(name), /missing phase for known system/);
  }
  const preview = createPhasedLoopSchedulePreview({
    metadata: { name: 'inherited-system-phases' },
    systems: ['core.loop', ...inherited, 'input.keyboard', 'networking.replication']
  }, { ticks: 1, seed: 10 });
  assert.deepEqual(preview.systemsPerTick[0].systems.map(({ name, known, phase }) => [name, known, phase]), [
    ['core.loop', true, 'core'],
    ['toString', false, undefined],
    ['constructor', false, undefined],
    ['__proto__', false, undefined],
    ['input.keyboard', true, 'input'],
    ['networking.replication', true, 'networking']
  ]);
});

test('phase listing and integrity assertion are deterministic', () => {
  const first = listSystemPhases();
  const second = listSystemPhases();
  assert.deepEqual(first, second);
  assertPhaseRegistryIntegrity();
});

