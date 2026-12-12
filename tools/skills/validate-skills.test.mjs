import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSkills } from './validate-skills.mjs';

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CLI = fileURLToPath(new URL('./validate-skills.mjs', import.meta.url));
const TEMP_PREFIX = 'engine-skills-gate-test-';
const LOCAL = '.agents/skills';
const PLUGIN = 'plugins/engine-codex-integration/skills';
const DESCRIPTION = 'Validate a small workflow with explicit evidence.';
const BODY = 'Inspect the requested contract and verify the result.';

async function put(root, relative, content) {
  const file = path.join(root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}

function skillText({ name = 'sample', description = DESCRIPTION, body = BODY } = {}) {
  return `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`;
}

function interfaceText({ name = 'sample', short = 'Validate a small workflow safely', prompt = `Use $${name} to verify the workflow.`, policy = '' } = {}) {
  return `interface:\n  display_name: "Sample Workflow"\n  short_description: ${JSON.stringify(short)}\n  default_prompt: ${JSON.stringify(prompt)}\n${policy}`;
}

async function fixture(t, { plugin = true } = {}) {
  const base = await realpath(tmpdir());
  const sandbox = await mkdtemp(path.join(base, TEMP_PREFIX));
  const root = path.join(sandbox, 'repo');
  t.after(async () => {
    const target = path.resolve(sandbox);
    const relative = path.relative(base, target);
    // Verify the final Windows target before recursive cleanup, never a computed
    // parent or an unrelated temp directory. Node rm does not traverse junctions.
    assert.ok(relative && !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`));
    assert.equal(path.dirname(target), base);
    assert.ok(path.basename(target).startsWith(TEMP_PREFIX));
    assert.ok(path.basename(target).length > TEMP_PREFIX.length);
    await rm(target, { recursive: true, force: true });
  });
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText());
  if (plugin) await mkdir(path.join(root, PLUGIN), { recursive: true });
  return root;
}

function messages(report) {
  return report.errors.map((issue) => `${issue.path}: ${issue.message}`).join('\n');
}

async function snapshot(root, relative = '') {
  const result = [];
  const entries = await readdir(path.join(root, relative), { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const child = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) result.push(...await snapshot(root, child));
    else result.push([child, await readFile(path.join(root, child), 'utf8')]);
  }
  return result;
}

test('current repository inventory is discovered dynamically, with separate scopes', async () => {
  const report = await validateSkills({ root: REPO_ROOT });
  assert.equal(report.ok, true, messages(report));
  const expected = [];
  for (const [directory, scope] of [[LOCAL, 'local'], [PLUGIN, 'plugin']]) {
    const folders = await readdir(path.join(REPO_ROOT, directory), { withFileTypes: true });
    for (const folder of folders.filter((entry) => entry.isDirectory())) expected.push({ path: `${directory}/${folder.name}/SKILL.md`, scope });
  }
  expected.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  assert.deepEqual(report.skills.map(({ path, scope }) => ({ path, scope })), expected);
  assert.equal(report.localSkillCount, expected.filter((skill) => skill.scope === 'local').length);
  assert.equal(report.pluginSkillCount, expected.filter((skill) => skill.scope === 'plugin').length);
  assert.deepEqual(Object.keys(report), ['ok', 'localSkillCount', 'pluginSkillCount', 'skills', 'errors', 'warnings']);
});

test('valid gate is deterministic, read-only, and does not prescribe headings or names', async (t) => {
  const root = await fixture(t);
  await put(root, `${LOCAL}/zeta-9/SKILL.md`, skillText({ name: 'zeta-9' }));
  await put(root, `${PLUGIN}/bootstrap-new/SKILL.md`, skillText({ name: 'bootstrap-new' }));
  await put(root, `${LOCAL}/sample/agents/openai.yaml`, interfaceText({ policy: 'policy:\n  allow_implicit_invocation: false\n' }));
  const before = await snapshot(root);
  const first = await validateSkills({ root });
  assert.deepEqual(await validateSkills({ root }), first);
  assert.deepEqual(await snapshot(root), before);
  assert.deepEqual([first.ok, first.localSkillCount, first.pluginSkillCount], [true, 2, 1]);
  assert.deepEqual(first.skills[0], { name: 'sample', description: DESCRIPTION, path: `${LOCAL}/sample/SKILL.md`, scope: 'local' });
  assert.deepEqual(first.warnings, []);
});

test('optional plugin and optional interface metadata need not exist', async (t) => {
  const root = await fixture(t, { plugin: false });
  const report = await validateSkills({ root });
  assert.equal(report.ok, true, messages(report));
  assert.equal(report.pluginSkillCount, 0);
  assert.equal(report.warnings.length, 1);
  assert.equal(report.warnings[0].path, PLUGIN);
});

test('missing root, missing local collection, empty local collection and missing SKILL are explicit errors', async (t) => {
  const root = await fixture(t);
  assert.match(messages(await validateSkills({ root: path.join(root, 'absent') })), /cannot read repository root/);
  const empty = path.join(root, 'empty');
  await mkdir(empty);
  assert.match(messages(await validateSkills({ root: empty })), /cannot read skills directory/);
  await mkdir(path.join(empty, LOCAL), { recursive: true });
  assert.match(messages(await validateSkills({ root: empty })), /contains no skill folders/);
  await mkdir(path.join(root, LOCAL, 'missing'));
  const report = await validateSkills({ root });
  assert.equal(report.localSkillCount, 2);
  assert.match(messages(report), /missing\/SKILL.md: cannot read SKILL.md/);
});

test('name/folder mismatch and duplicate names across scopes fail', async (t) => {
  const root = await fixture(t);
  await put(root, `${PLUGIN}/another/SKILL.md`, skillText());
  const report = await validateSkills({ root });
  assert.equal(report.ok, false);
  assert.match(messages(report), /name must match folder: another/);
  assert.match(messages(report), /duplicate skill name: sample; first declared at/);
});

for (const [name, expected] of [
  ['Upper-case', /lowercase-hyphen/], ['under_score', /lowercase-hyphen/],
  ['bad--name', /lowercase-hyphen/], ['-leading', /string|lowercase-hyphen/],
  ['a'.repeat(65), /<=64/]
]) {
  test(`invalid name ${name.slice(0, 20)} fails`, async (t) => {
    const root = await fixture(t);
    await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ name }));
    assert.match(messages(await validateSkills({ root })), expected);
  });
}

test('length boundaries accept 64-character names and 1024-character descriptions', async (t) => {
  const root = await fixture(t);
  const name = 'a'.repeat(64);
  await put(root, `${LOCAL}/${name}/SKILL.md`, skillText({ name, description: 'x'.repeat(1024) }));
  assert.equal((await validateSkills({ root })).ok, true);
  await put(root, `${LOCAL}/${name}/SKILL.md`, skillText({ name, description: 'x'.repeat(1025) }));
  assert.match(messages(await validateSkills({ root })), /description must contain <=1024/);
});

for (const value of ['true', 'null', '12', '0xFF', '[text]', '{text: value}', '', '# comment without a value']) {
  test(`frontmatter rejects non-string value ${value || '(empty)'}`, async (t) => {
    const root = await fixture(t);
    await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ description: value }));
    const report = await validateSkills({ root });
    assert.equal(report.ok, false);
    assert.match(messages(report), /string|unsupported YAML/);
    assert.equal(report.skills[0].description, null);
  });
}

test('flat plain/quoted strings, comments, Unicode, BOM and CRLF are supported', async (t) => {
  const root = await fixture(t);
  const text = '\uFEFF---\n# comment\nname: "sample" # inline comment\ndescription: \'Artist\'\'s 2D caf\u00e9 # workflow\'\n---\nDifferent body without mandated headings.\n';
  await put(root, `${LOCAL}/sample/SKILL.md`, text.replaceAll('\n', '\r\n'));
  await put(root, `${LOCAL}/sample/agents/openai.yaml`, interfaceText({ short: 'x'.repeat(25) }).replace('"Sample Workflow"', "'Sample Workflow' # comment"));
  let report = await validateSkills({ root });
  assert.equal(report.ok, true, messages(report));
  assert.equal(report.skills[0].description, "Artist's 2D caf\u00e9 # workflow");
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ description: '2D workflow with plain strings' }));
  await put(root, `${LOCAL}/sample/agents/openai.yaml`, interfaceText({ short: 'x'.repeat(64) }));
  report = await validateSkills({ root });
  assert.equal(report.ok, true, messages(report));
});

for (const [front, expected] of [
  ['name: sample\nname: sample\ndescription: valid', /duplicate YAML key: name/],
  ['name: sample\ndescription: valid\ndescription: other', /duplicate YAML key: description/],
  ['name: sample\ndescription: valid\nextra: data', /unsupported YAML key: extra/],
  ['name: sample\ndescription: |\n  multiline', /unsupported YAML/],
  ['name: sample\ndescription: &anchor text', /unsupported YAML/],
  ['name: sample\ndescription: *anchor', /unsupported YAML/],
  ['name: sample\ndescription: !tag text', /unsupported YAML/],
  ['name: sample\ndescription: text: nested', /unsupported YAML/],
  ['name: sample\n  description: nested', /unsupported YAML indentation/],
  ['name: sample\n\tdescription: tabbed', /tabs are not allowed/],
  ['name: sample\ndescription: "unfinished', /malformed quoted string/],
  ['name: sample\ndescription: "bad\\q"', /unsupported YAML escape/],
  ['name: sample\ndescription: "good" trailing', /malformed quoted string/],
  ['name: sample\ndescription: valid\n...', /unsupported YAML syntax/],
  ['name: sample\ndescription: valid\n__proto__: data', /unsupported YAML key: __proto__/]
]) {
  test(`frontmatter profile fails explicitly: ${front.split('\n').at(-1)}`, async (t) => {
    const root = await fixture(t);
    await put(root, `${LOCAL}/sample/SKILL.md`, `---\n${front}\n---\n${BODY}`);
    assert.match(messages(await validateSkills({ root })), expected);
  });
}

test('missing required metadata and malformed delimiters fail', async (t) => {
  const root = await fixture(t);
  for (const source of [BODY, `---\nname: sample\n${BODY}`, ' ---\nname: sample\n---\nbody']) {
    await put(root, `${LOCAL}/sample/SKILL.md`, source);
    assert.match(messages(await validateSkills({ root })), /missing or malformed frontmatter/);
  }
  await put(root, `${LOCAL}/sample/SKILL.md`, `---\nname: sample\n---\n${BODY}`);
  assert.match(messages(await validateSkills({ root })), /description must be a nonempty string/);
});

test('empty/comment-only body and clear scaffold placeholders fail', async (t) => {
  const root = await fixture(t);
  for (const body of ['', '\n \n', '<!-- documentation pending -->']) {
    await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body }));
    assert.match(messages(await validateSkills({ root })), /body must not be empty/);
  }
  for (const body of ['TODO', 'TODO: write the steps', '## TBD', '- FIXME: finish', '[TODO: fill this section]', '[INSERT instructions]', '<placeholder>']) {
    await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body }));
    assert.match(messages(await validateSkills({ root })), /clear unfinished placeholder/, body);
  }
});

test('didactic TODO mentions and quoted scaffold examples are not unfinished placeholders', async (t) => {
  const root = await fixture(t);
  const body = 'Explain the terms TODO, TBD and FIXME; do not leave TODO markers in delivered work.\nAn example is `TODO: fill this section` or `[PLACEHOLDER]`.\n```text\nTODO: an example, not the workflow\n```\nFollow the actual verified steps.';
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body }));
  const report = await validateSkills({ root });
  assert.equal(report.ok, true, messages(report));
});

test('literal Markdown links and backtick repo/resource paths resolve correctly', async (t) => {
  const root = await fixture(t);
  await put(root, 'README.md', 'Root readme');
  await put(root, 'docs/guide (v1).md', 'Guide');
  await put(root, `${LOCAL}/sample/references/local.md`, 'Reference');
  await put(root, `${LOCAL}/sample/agents/openai.yaml`, interfaceText());
  const body = '[root](../../../README.md#intro) [encoded](/docs/guide%20(v1).md?view=1)\n[angle](</docs/guide (v1).md> "Guide")\n[local][guide]\n[guide]: references/local.md#steps "Reference"\n`README.md`, `docs/`, `references/local.md`, `./references/local.md`, `agents/openai.yaml`.\n[web](https://example.invalid/absent) [mail](mailto:test@example.invalid) [fragment](#heading) [relative-url](//example.invalid/absent).';
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body }));
  const report = await validateSkills({ root });
  assert.equal(report.ok, true, messages(report));
});

test('missing Markdown links/images/reference targets and literal code paths are errors', async (t) => {
  const root = await fixture(t);
  const body = '[missing](references/no.md) ![image](assets/no.png)\n[ref]: references/absent.md\n`docs/no.md` `engine/absent/` `README.md`';
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body }));
  const report = await validateSkills({ root });
  assert.equal(report.ok, false);
  assert.equal(report.errors.length, 6, messages(report));
  assert.match(messages(report), /references\/no.md/);
  assert.match(messages(report), /assets\/no.png/);
  assert.match(messages(report), /references\/absent.md/);
  assert.match(messages(report), /docs\/no.md/);
  assert.match(messages(report), /engine\/absent/);
});

test('commands/templates/globs/example basenames and code-block links are not literal paths', async (t) => {
  const root = await fixture(t);
  const body = '`node tools/missing.mjs --json`, `npm run missing -- --root docs/no`, `tools/missing.mjs --json`, `docs/*.md`, `docs/<name>.md`, `docs/${name}.md`, `docs/{name}.md`, `docs/example?.md`, `docs/[name].md`, `docs/.../path`, `.prefab.json`, `scene.json`, `runtime/CLI/MCP`, `I/O`.\n```sh\nnode tools/not-written.mjs\n[not a link](missing.md)\n```\n~~~text\n`docs/missing.md`\n~~~\n<!-- [comment](missing.md) -->';
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body }));
  const report = await validateSkills({ root });
  assert.equal(report.ok, true, messages(report));
});

test('local paths escaping root or with malformed encoding fail without external reads', async (t) => {
  const root = await fixture(t);
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body: '[escape](../../../../outside.md) [encoding](%ZZ.md)' }));
  const report = await validateSkills({ root });
  assert.match(messages(report), /escapes repository root/);
  assert.match(messages(report), /invalid percent encoding/);
});

for (const [change, expected] of [
  [(text) => text.replace('"Sample Workflow"', 'true'), /display_name.*quoted string/],
  [(text) => text.replace('"Sample Workflow"', '""'), /display_name.*nonempty/],
  [(text) => text.replace(/  default_prompt:.*\n/, ''), /default_prompt.*nonempty/],
  [(text) => text.replace('Use $sample', 'Use $other'), /must mention its own skill/],
  [(text) => text.replace('Use $sample', 'Use $sample-extra'), /must mention its own skill/],
  [(text) => `${text}  display_name: "Duplicate"\n`, /duplicate YAML key: interface.display_name/],
  [(text) => `${text}interface:\n`, /duplicate YAML key: interface/],
  [(text) => `${text}  unknown: "value"\n`, /unsupported YAML key: interface.unknown/],
  [(text) => `${text}dependencies:\n  tools: []\n`, /unsupported YAML key: dependencies/],
  [(text) => text.replace('interface:', 'interface: {}'), /must be a 2-space mapping/],
  [(text) => text.replace('  display_name:', '    display_name:'), /unsupported YAML indentation/],
  [(text) => `${text}policy:\n  allow_implicit_invocation: "false"\n`, /must be an unquoted boolean/],
  [(text) => `${text}policy:\n  allow_implicit_invocation: 1\n`, /must be an unquoted boolean/],
  [(text) => `${text}policy:\n  allow_implicit_invocation: true\n  allow_implicit_invocation: false\n`, /duplicate YAML key: policy.allow_implicit_invocation/],
  [(text) => `${text}policy:\n  unknown: false\n`, /unsupported YAML key: policy.unknown/]
]) {
  test(`interface profile negative: ${expected.source}`, async (t) => {
    const root = await fixture(t);
    await put(root, `${LOCAL}/sample/agents/openai.yaml`, change(interfaceText()));
    const report = await validateSkills({ root });
    assert.equal(report.ok, false);
    assert.match(messages(report), expected);
    assert.ok(report.errors.every((issue) => issue.path.endsWith('agents/openai.yaml')));
  });
}

test('short_description bounds are checked and policy true is accepted', async (t) => {
  const root = await fixture(t);
  for (const count of [24, 65]) {
    await put(root, `${LOCAL}/sample/agents/openai.yaml`, interfaceText({ short: 'x'.repeat(count) }));
    assert.match(messages(await validateSkills({ root })), /25-64 characters/);
  }
  await put(root, `${LOCAL}/sample/agents/openai.yaml`, interfaceText({ policy: 'policy:\n  allow_implicit_invocation: true # allowed\n' }));
  assert.equal((await validateSkills({ root })).ok, true);
});

test('inventory symlinks/junctions are explicit errors instead of silently omitted skills', async (t) => {
  const root = await fixture(t);
  const outside = path.join(path.dirname(root), 'outside');
  await put(outside, 'SKILL.md', skillText({ name: 'linked' }));
  await symlink(outside, path.join(root, LOCAL, 'linked'), 'junction');
  const report = await validateSkills({ root });
  assert.equal(report.ok, false);
  assert.match(messages(report), /linked: unsupported symbolic link in skills inventory/);
});

test('linked parents and metadata outside root are rejected before reading', async (t) => {
  const root = await fixture(t);
  const outside = path.join(path.dirname(root), 'outside');
  await put(outside, 'metadata/openai.yaml', interfaceText());
  await symlink(path.join(outside, 'metadata'), path.join(root, LOCAL, 'sample/agents'), 'junction');
  await put(outside, 'skills/linked/SKILL.md', skillText({ name: 'linked' }));
  await symlink(path.join(outside, 'skills'), path.join(root, PLUGIN, 'external'), 'junction');
  let report = await validateSkills({ root });
  assert.match(messages(report), /cannot read interface metadata \(OUTSIDE_ROOT\)/);
  assert.equal(report.ok, false);
  const otherRoot = path.join(path.dirname(root), 'other-repo');
  await mkdir(otherRoot);
  await symlink(outside, path.join(otherRoot, '.agents'), 'junction');
  report = await validateSkills({ root: otherRoot });
  assert.match(messages(report), /cannot read skills directory \(OUTSIDE_ROOT\)/);
});

test('file symlinks are contained when supported; junction coverage does not need Windows privilege', async (t) => {
  const root = await fixture(t);
  const outside = path.join(path.dirname(root), 'outside');
  await put(outside, 'SKILL.md', skillText({ name: 'linked-file' }));
  await mkdir(path.join(root, LOCAL, 'linked-file'));
  try {
    await symlink(path.join(outside, 'SKILL.md'), path.join(root, LOCAL, 'linked-file/SKILL.md'), 'file');
  } catch (error) {
    if (process.platform !== 'win32' || !['EPERM', 'EACCES'].includes(error.code)) throw error;
    t.diagnostic(`File symlink creation unavailable (${error.code}); outside-parent/metadata junction cases run separately.`);
    assert.match(messages(await validateSkills({ root })), /linked-file\/SKILL.md: cannot read SKILL.md \(ENOENT\)/);
    return;
  }
  assert.match(messages(await validateSkills({ root })), /cannot read SKILL.md \(OUTSIDE_ROOT\)/);
});

test('broken metadata links are not treated as absent optional files', async (t) => {
  const root = await fixture(t);
  const metadata = path.join(root, LOCAL, 'sample/agents/openai.yaml');
  await mkdir(path.dirname(metadata));
  // A dangling directory junction at the metadata path exercises lstat without
  // requiring Windows file-symlink privileges or deleting any fixture folder.
  await symlink(path.join(root, 'absent-metadata-target'), metadata, 'junction');
  assert.match(messages(await validateSkills({ root })), /cannot read interface metadata \(ENOENT\)/);
});

test('CLI JSON/readable modes, root override and exit codes agree with the function', async (t) => {
  const root = await fixture(t);
  const run = (args) => spawnSync(process.execPath, [CLI, ...args], { cwd: path.dirname(root), encoding: 'utf8' });
  let result = run(['--root', root, '--json']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.deepEqual(JSON.parse(result.stdout), await validateSkills({ root }));
  result = run(['--readable', '--root', root]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /PASS \(1 local, 0 plugin\)/);
  await put(root, `${LOCAL}/sample/SKILL.md`, skillText({ body: 'TODO: finish the workflow' }));
  result = run(['--json', '--root', root]);
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).ok, false);
  result = run(['--root', root]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /FAIL|clear unfinished placeholder/);
  for (const args of [['--json', '--root'], ['--json', '--unknown'], ['--root', path.join(root, 'absent'), '--json']]) {
    result = run(args);
    assert.equal(result.status, 1, result.stderr);
    assert.equal(JSON.parse(result.stdout).ok, false);
  }
  result = run(['--help']);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Read-only structural validation/);
});
