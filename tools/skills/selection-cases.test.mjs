import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

test('skill selection cases use unique prompts, existing routes and disjoint expectations', async () => {
  const dataset = JSON.parse(await readFile(new URL('../../fixtures/skills/selection-cases.json', import.meta.url), 'utf8'));
  const entries = await readdir(new URL('../../.agents/skills/', import.meta.url), { withFileTypes: true });
  const names = new Set(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name));
  assert.equal(dataset.version, 1);
  const ids = new Set();
  const prompts = new Set();
  const covered = new Set();
  for (const entry of dataset.cases) {
    assert.ok(typeof entry.id === 'string' && entry.id.length > 0);
    assert.ok(typeof entry.prompt === 'string' && entry.prompt.trim().length > 0);
    assert.equal(ids.has(entry.id), false, `duplicate case: ${entry.id}`);
    assert.equal(prompts.has(entry.prompt), false, `duplicate prompt: ${entry.id}`);
    ids.add(entry.id);
    prompts.add(entry.prompt);
    for (const field of ['required', 'forbidden']) {
      assert.ok(Array.isArray(entry[field]));
      assert.equal(new Set(entry[field]).size, entry[field].length);
      for (const name of entry[field]) assert.ok(names.has(name), `${entry.id}: unknown skill ${name}`);
    }
    for (const name of entry.required) {
      assert.equal(entry.forbidden.includes(name), false, `${entry.id}: contradictory expectation`);
      covered.add(name);
    }
  }
  assert.ok(dataset.cases.some((entry) => entry.required.length === 0), 'negative controls required');
  for (const name of names) assert.ok(covered.has(name), `no positive routing case for ${name}`);
});
