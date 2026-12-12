import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkpoint, fromHandoff } from './progress.mjs';

const task = { id: 'main', owner: 'lead', state: 'READY', priority: 1, acceptance: 'load save', needs: [] };
const start = { id: 'main', state: 'IN_PROGRESS', proof: 'fixture' };
const validate = { id: 'main', state: 'VALIDATING', proof: 'patch' };
const done = { id: 'main', state: 'DONE', proof: 'tests' };
const fail = { id: 'main', action: 'test', input: 'v1', hypothesis: 'path', error: 'rename' };
const second = { ...fail, owner: 'worker', hypothesis: 'size', input: 'v2' };
const run = (...events) => checkpoint(events.map(event => JSON.stringify(event)));

test('checkpoint follows real handoff and rejects drift', async () => {
  const source = await readFile(new URL('../../docs/CODEX_HANDOFF.md', import.meta.url), 'utf8');
  const report = fromHandoff(source);
  assert.ok(report.accepted);
  assert.equal(report.failure, undefined);
  if (report.next) assert.throws(() => fromHandoff(source.replace(report.title, 'wrong')), /scheduler/);
});

test('guard persists failures across handoffs and skips blocked dependencies', () => {
  const history = [task, { ...task, id: 'dependent', needs: ['main'] }, { ...task, id: 'other', priority: 4 },
    start, fail, second];
  assert.equal(run(...history).tasks[0].stalls, 2);
  assert.ok(run(...history, validate).failure);
  assert.ok(run(...history, { ...fail, hypothesis: 'timing' }).failure);
  assert.ok(run(...history, { ...fail, basis: 'trace' }).failure);
  const report = run(...history, { ...fail, hypothesis: 'timing', basis: 'trace' });
  assert.equal(report.tasks[0].state, 'BLOCKED');
  assert.equal(report.metrics.failedAttempts, 3);
  assert.equal(report.tasks[0].repeatedActions, 1);
  assert.equal(report.next, 'other');
  const progress = run(...history, { ...fail, hypothesis: 'timing', basis: 'trace', proof: 'collision' });
  assert.equal(progress.tasks[0].stalls, 0);
});

test('reopen requires a reason and suspends dependents already in progress', () => {
  const history = [task, start, validate, done];
  const reopen = { id: 'main', state: 'READY', proof: 'failing test' };
  assert.ok(run(...history, reopen).failure);
  const resumed = [...history, { ...task, id: 'child', needs: ['main'] }, { ...start, id: 'child' },
    { ...reopen, reason: 'regression' }];
  assert.equal(run(...resumed).next, 'main');
  assert.ok(run(...resumed, { ...validate, id: 'child' }).failure);
});

test('replay stops at last valid event without selecting work on damaged input', () => {
  const report = checkpoint([JSON.stringify(task), '{', JSON.stringify(start)]);
  assert.equal(report.accepted, 1);
  assert.equal(report.next, null);
  assert.equal(report.tasks[0].state, 'READY');
  assert.ok(run(task, start, { ...validate, proof: ' FIXTURE ' }).failure);
  assert.ok(run(task, task).failure);
  assert.ok(run(task, { ...task, id: 'next', needs: ['missing'] }).failure);
});
