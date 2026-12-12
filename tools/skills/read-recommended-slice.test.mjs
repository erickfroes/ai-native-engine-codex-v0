import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extractRecommendedSlice, readRecommendedSlice } from './read-recommended-slice.mjs';

const scriptPath = fileURLToPath(new URL('./read-recommended-slice.mjs', import.meta.url));
const example = '# Handoff\n\n## Linha de seguimento recomendada\n\n### `Proximo recorte`\n\nObjetivo atual.\n- [ ] Verificar comportamento.\n\n## Historico\n\nNao executar.\n';

test('recommendation follows the current handoff section, not historical slice names', async () => {
  assert.deepEqual(extractRecommendedSlice(example), {
    title: 'Proximo recorte', section: 'Objetivo atual.\n- [ ] Verificar comportamento.'
  });
  const current = await readRecommendedSlice();
  const content = await readFile(current.handoffPath, 'utf8');
  assert.deepEqual({ title: current.title, section: current.section }, extractRecommendedSlice(content));
  assert.match(current.continuePrompt, /\$continue-engine-slice/);
  assert.match(current.continuePrompt, /\$close-engine-slice/);
});

test('recommendation supports CRLF, BOM and fenced examples without false headings', () => {
  const fenced = '```markdown\n## Linha de seguimento recomendada\n### Fake\n```\n' + example;
  assert.deepEqual(extractRecommendedSlice('\uFEFF' + fenced.replace(/\n/g, '\r\n')), extractRecommendedSlice(example));
  const nestedExample = '```markdown\n```not-a-closing-fence\n## Linha de seguimento recomendada\n### Fake\n```\n' + example;
  assert.deepEqual(extractRecommendedSlice(nestedExample), extractRecommendedSlice(example));
  assert.equal(extractRecommendedSlice(example.replace('- [ ] Verificar comportamento.', '~~~text\n## Fake end\n~~~')).title, 'Proximo recorte');
});

test('recommendation fails closed for absent, duplicate, empty or ambiguous sections', () => {
  assert.throws(() => extractRecommendedSlice('# Historical slice only'), /exactly one/);
  assert.throws(() => extractRecommendedSlice(example + example), /exactly one/);
  assert.throws(() => extractRecommendedSlice(example.replace('### `Proximo recorte`', '')), /exactly one slice/);
  assert.throws(() => extractRecommendedSlice(example.replace('## Historico', '### Outra meta\n\n## Historico')), /exactly one slice/);
  assert.throws(() => extractRecommendedSlice('## Linha de seguimento recomendada\n### Empty\n## End'), /must not be empty/);
});

test('recommendation CLI reads a temporary handoff without modifying or executing it', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'engine-skills-next-'));
  const handoffPath = path.join(directory, 'handoff.md');
  try {
    await writeFile(handoffPath, example);
    const result = spawnSync(process.execPath, [scriptPath, '--handoff', handoffPath, '--json'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).title, 'Proximo recorte');
    assert.equal(await readFile(handoffPath, 'utf8'), example);
    const bad = spawnSync(process.execPath, [scriptPath, '--handoff'], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /incomplete argument/);
    await writeFile(handoffPath, '# No recommendation');
    const absent = spawnSync(process.execPath, [scriptPath, '--handoff', handoffPath], { encoding: 'utf8' });
    assert.equal(absent.status, 1);
    assert.match(absent.stderr, /exactly one/);
  } finally {
    assert.equal(path.dirname(directory), path.resolve(tmpdir()));
    assert.ok(path.basename(directory).startsWith('engine-skills-next-'));
    await rm(directory, { recursive: true, force: true });
  }
});
