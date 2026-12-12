import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractRecommendedSlice } from './read-recommended-slice.mjs';

const transitions = {
  BACKLOG: ['READY', 'DEFERRED'],
  READY: ['IN_PROGRESS', 'BLOCKED', 'DEFERRED'],
  IN_PROGRESS: ['VALIDATING', 'BLOCKED'],
  VALIDATING: ['DONE', 'IN_PROGRESS', 'BLOCKED'],
  BLOCKED: ['READY'],
  DEFERRED: ['READY'],
  DONE: ['READY']
};

function key(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Expected nonempty text');
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function eligible(tasks, task, seen = new Set()) {
  if (seen.has(task.id)) return true;
  seen.add(task.id);
  return task.needs.every(dep => tasks.get(dep).state === 'DONE' && eligible(tasks, tasks.get(dep), seen));
}

function applyEvent(tasks, event) {
  const { id, state, proof, owner, hypothesis, action, input, error } = event;
  key(id);
  const previous = tasks.get(id);
  if (!previous) {
    const { priority, needs, acceptance } = event;
    key(owner);
    key(acceptance);
    if (!['BACKLOG', 'READY', 'DEFERRED'].includes(state) || !Number.isSafeInteger(priority)
      || !Array.isArray(needs) || needs.some(dep => !tasks.has(dep))) throw Error('Invalid definition or dependency order');
    return { ...event, stalls: 0, attempts: [], proofs: [], reopens: 0 };
  }
  const task = structuredClone(previous);
  if (state !== undefined && !Object.hasOwn(transitions, state)) throw Error('Invalid state');
  if (task.stalls >= 2 && state === 'VALIDATING') throw Error('Evidence required after stalls');
  if (owner !== undefined) {
    key(owner);
    task.owner = owner;
  }
  if (state && !transitions[task.state].includes(state)) throw Error('Invalid transition');
  if (!['DEFERRED', 'BLOCKED', 'READY'].includes(state) && !eligible(tasks, task)) throw Error('Pending dependency');
  if (task.state === 'DONE') {
    if (!['regression', 'requirement', 'dependency', 'unmet'].includes(event.reason)) throw Error('Missing reopen reason');
    task.reopens++;
  }
  if (!state || action !== undefined) {
    if (!['IN_PROGRESS', 'VALIDATING'].includes(task.state) || state) throw Error('Unexpected attempt');
    const attempt = { action: key(action), input: key(input), hypothesis: key(hypothesis), owner: task.owner };
    const repeated = task.attempts.filter(old => old.input === attempt.input && old.action === attempt.action);
    if (repeated.length) task.repeatedActions = (task.repeatedActions ?? 0) + 1;
    if (task.stalls >= 2 || repeated.length || task.attempts.some(old => old.error && old.hypothesis === attempt.hypothesis)) {
      key(event.basis);
      if (task.attempts.some(old => old.hypothesis === attempt.hypothesis)) throw Error('New hypothesis required');
    }
    if (!proof) {
      attempt.error = key(error);
      task.stalls++;
      if (task.stalls >= 3) {
        task.state = 'BLOCKED';
        task.blocker = error;
      }
    }
    task.attempts.push(attempt);
  }
  if (state === 'BLOCKED') {
    key(error);
    task.blocker = error;
  } else if (state || proof) {
    const evidence = key(proof);
    if (task.proofs.includes(evidence)) throw Error('Duplicate evidence');
    task.proofs.push(evidence);
    if (!state || state === 'DONE') task.stalls = 0;
    if (task.state === 'BLOCKED') delete task.blocker;
  }
  if (state) task.state = state;
  return task;
}

export function checkpoint(lines) {
  const tasks = new Map();
  let accepted = 0;
  let failure;
  for (const line of lines) {
    try {
      const task = applyEvent(tasks, JSON.parse(line));
      tasks.set(task.id, task);
      accepted++;
    } catch (error) {
      failure = { event: accepted + 1, message: error.message };
      break;
    }
  }
  const active = ['VALIDATING', 'IN_PROGRESS', 'READY'];
  const queue = [...tasks.values()].filter(task => active.includes(task.state) && eligible(tasks, task))
    .sort((first, second) => active.indexOf(first.state) - active.indexOf(second.state) || first.priority - second.priority);
  const records = [...tasks.values()];
  const metrics = {
    done: records.filter(task => task.state === 'DONE').length,
    blocked: records.filter(task => task.state === 'BLOCKED').length,
    failedAttempts: records.flatMap(task => task.attempts).filter(attempt => attempt.error).length,
    reopens: records.reduce((count, task) => count + task.reopens, 0)
  };
  return { accepted, failure, next: failure ? null : queue[0]?.id ?? null, metrics, tasks: records };
}

export function fromHandoff(markdown) {
  const blocks = [...markdown.matchAll(/^```jsonl progress\r?\n([\s\S]*?)^```\r?$/gm)];
  if (blocks.length !== 1) throw Error('Expected one progress block');
  const report = checkpoint(blocks[0][1].trim().split(/\r?\n/));
  const { title } = extractRecommendedSlice(markdown);
  if (report.next && !title.startsWith(report.next + ' ')) throw Error('Handoff differs from scheduler: ' + report.next);
  return { ...report, title };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trimEnd();
  const report = fromHandoff(await readFile(path.join(root, 'docs/CODEX_HANDOFF.md'), 'utf8'));
  const changes = git('status', '--porcelain', '-uall').split('\n').filter(Boolean);
  console.log(JSON.stringify({ ...report, head: git('rev-parse', 'HEAD'), changed: changes.length }, null, 2));
  if (report.failure) process.exitCode = 1;
}
