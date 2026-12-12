import { lstat, readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SCOPES = [
  { scope: 'local', directory: '.agents/skills', required: true },
  { scope: 'plugin', directory: 'plugins/engine-codex-integration/skills', required: false }
];
const REPO_DIRECTORIES = new Set([
  '.agents', '.codex', '.github', 'docs', 'engine', 'fixtures', 'plugins',
  'scenes', 'schemas', 'templates', 'tools'
]);
const REPO_FILES = new Set(['AGENTS.md', 'README.md', 'ROADMAP.md', 'SPEC.md', 'package.json']);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const length = (value) => [...value].length;
const portable = (value) => value.split(path.sep).join('/');

function withinRoot(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

async function containedPath(file, root) {
  const canonical = await realpath(file);
  if (!withinRoot(root, canonical)) throw Object.assign(new Error('path resolves outside repository root'), { code: 'OUTSIDE_ROOT' });
  return canonical;
}

async function readContained(file, root) {
  return readFile(await containedPath(file, root), 'utf8');
}

// Deliberately NOT a general YAML parser. Profile:
// - SKILL.md: only name/description, flat, single-line plain or quoted strings.
// - openai.yaml: only interface/policy mappings, children indented exactly 2 spaces.
//   interface: quoted display_name, short_description, default_prompt strings.
//   policy: optional allow_implicit_invocation, unquoted true/false.
// - Blank/comment lines and trailing comments are allowed. Single quotes use ''.
//   Double quotes use JSON string escapes; YAML-only escapes are not supported.
// - All other keys, nesting, flow/block values, tags, aliases, anchors and document
//   markers are explicit errors, including duplicates. Nothing is silently ignored.
// Inventory entries must be real directories, not symlinks/junctions. Linked files
// and parent paths are read only after resolving them inside the repository root.
function parseString(raw, quotedOnly, fail) {
  if (raw.startsWith('"') || raw.startsWith("'")) {
    const pattern = raw[0] === '"'
      ? /^"(?:[^"\\\x00-\x1f]|\\.)*"/
      : /^'(?:[^']|'')*'/;
    const token = raw.match(pattern)?.[0];
    if (!token || !/^(?:\s+#.*)?\s*$/.test(raw.slice(token.length))) {
      fail('malformed quoted string or unsupported YAML syntax');
      return undefined;
    }
    if (raw[0] === "'") return token.slice(1, -1).replaceAll("''", "'");
    try {
      return JSON.parse(token);
    } catch {
      fail('unsupported YAML escape; double-quoted strings use JSON escapes');
      return undefined;
    }
  }
  if (quotedOnly) {
    fail('must be a quoted string');
    return undefined;
  }
  const value = raw.replace(/(?:^|\s+)#.*$/, '').trim();
  if (!value || /^(?:true|false|null|~|yes|no|on|off|[-+]?(?:0[xob][0-9a-f_]+|\d[\d_]*(?:\.[\d_]*)?(?:e[-+]?[\d_]+)?|\.[\d_]+(?:e[-+]?[\d_]+)?)|[-+]?\.(?:inf|nan))$/i.test(value)) {
    fail('must be a string, not an empty, boolean, null or numeric YAML value');
    return undefined;
  }
  if (/^[\[\]{}&*!|>@`%?:,\-]/.test(value) || /:\s|[\x00-\x1f]/.test(value)) {
    fail('unsupported YAML syntax; expected a single-line flat string');
    return undefined;
  }
  return value;
}

function parseYaml(text, mode, issue, lineOffset = 0) {
  const result = Object.create(null);
  const seen = new Set();
  let section;
  const allowed = mode === 'frontmatter'
    ? new Set(['name', 'description'])
    : new Set(['interface', 'policy']);
  text.split('\n').forEach((line, index) => {
    const fail = (message) => issue(`line ${index + lineOffset + 1}: ${message}`);
    if (!line.trim() || /^ *#/.test(line)) return;
    if (line.includes('\t')) {
      fail('unsupported YAML syntax: tabs are not allowed');
      return;
    }
    const match = /^( *)([a-zA-Z_][a-zA-Z0-9_-]*):(?: +(.*))?$/.exec(line.trimEnd());
    if (!match) {
      fail('unsupported YAML syntax; expected key: value');
      return;
    }
    const [, indentation, key, raw = ''] = match;
    const depth = indentation.length;
    if (depth !== 0 && (mode === 'frontmatter' || depth !== 2 || !section)) {
      fail('unsupported YAML indentation; expected flat keys or 2-space mapping children');
      return;
    }
    if (depth === 0) section = undefined;
    const fullKey = depth === 0 ? key : `${section}.${key}`;
    if (seen.has(fullKey)) {
      fail(`duplicate YAML key: ${fullKey}`);
      return;
    }
    seen.add(fullKey);
    if (depth === 0 && !allowed.has(key)) {
      fail(`unsupported YAML key: ${key}`);
      return;
    }
    if (mode === 'frontmatter') {
      result[key] = parseString(raw, false, fail);
    } else if (depth === 0) {
      if (raw && !/^#/.test(raw)) {
        fail(`unsupported YAML syntax: ${key} must be a 2-space mapping`);
        return;
      }
      section = key;
      result[key] = Object.create(null);
    } else if (section === 'interface') {
      if (!['display_name', 'short_description', 'default_prompt'].includes(key)) {
        fail(`unsupported YAML key: ${fullKey}`);
      } else {
        result[section][key] = parseString(raw, true, fail);
      }
    } else if (key !== 'allow_implicit_invocation') {
      fail(`unsupported YAML key: ${fullKey}`);
    } else {
      const value = raw.replace(/\s+#.*$/, '').trim();
      if (!['true', 'false'].includes(value)) fail(`${fullKey} must be an unquoted boolean true/false`);
      else result[section][key] = value === 'true';
    }
  });
  return result;
}

function withoutFences(body) {
  let fence;
  return body.split('\n').map((line) => {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!fence && match) {
      fence = match[1];
      return '';
    }
    if (fence) {
      if (match && match[1][0] === fence[0] && match[1].length >= fence.length && !match[2].trim()) fence = undefined;
      return '';
    }
    return line;
  }).join('\n');
}

function hasPlaceholder(body) {
  const prose = withoutFences(body.replace(/<!--[\s\S]*?-->/g, ''))
    .replace(/(`+)([^\n]*?)\1(?!`)/g, '');
  // Scaffold markers, not didactic mentions of TODO or quoted examples.
  return /^\s*(?:(?:#{1,6}|[-*+]|\d+\.)\s+)?(?:TODO|TBD|FIXME)(?::[^\n]*|[.!]?)\s*$|\[(?:TODO|TBD|FIXME|INSERT|REPLACE|PLACEHOLDER)(?:[:\s][^\]\n]*)?\]|<placeholder>/im.test(prose);
}

function destinationAt(text, start) {
  if (text[start] === '<') {
    const end = text.indexOf('>', start + 1);
    return end < 0 ? null : text.slice(start + 1, end);
  }
  let depth = 0;
  let end = start;
  for (; end < text.length; end += 1) {
    const character = text[end];
    if (character === '\\') { end += 1; continue; }
    if (character === '(') depth += 1;
    if (character === ')') {
      if (depth === 0) break;
      depth -= 1;
    }
    if (/\s/.test(character) && depth === 0) break;
  }
  return depth === 0 ? text.slice(start, end) : null;
}

// Markdown destinations are relative to SKILL.md (leading / means repo root).
// Inline code is checked only when the whole span is a literal path: no commands,
// flags, whitespace, templates or globs. Repo-prefixed paths are root-relative;
// ./, ../ and skill resources (agents/scripts/references/assets) are skill-relative.
// Bare code filenames are checked only for known root files, not example basenames.
async function validatePaths(body, skillFile, root, rootEntries, issue) {
  const prose = withoutFences(body.replace(/<!--[\s\S]*?-->/g, ''));
  const references = new Map();
  const check = async (target, inline) => {
    if (!target || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target)) return;
    let literal = target.split(/[?#]/, 1)[0];
    try {
      literal = decodeURIComponent(literal).replace(/\\([\\()[\] ])/g, '$1');
    } catch {
      issue(`invalid percent encoding in local path: ${target}`);
      return;
    }
    if (!literal) return;
    let base = path.dirname(skillFile);
    if (inline) {
      if (/\s|[<>\[\]{}*?"'`$|;=]|\.\.\./.test(target)) return;
      const first = literal.split('/')[0];
      const repoPrefix = REPO_DIRECTORIES.has(first) || rootEntries.has(first);
      if (!repoPrefix && !REPO_FILES.has(literal) && !/^(?:\.\.?\/|\/|(?:agents|scripts|references|assets)\/)/.test(literal)
        && !/\/[^/]+\.[a-z0-9]+$/i.test(literal) && !literal.endsWith('/')) return;
      if (repoPrefix || REPO_FILES.has(literal) || !/^(?:\.\.?\/|(?:agents|scripts|references|assets)\/)/.test(literal)) base = root;
    }
    if (literal.startsWith('/')) { base = root; literal = literal.slice(1); }
    const absolute = path.resolve(base, literal);
    if (!withinRoot(root, absolute)) {
      issue(`local path escapes repository root: ${target}`);
      return;
    }
    const normalized = portable(path.relative(root, absolute));
    const identity = `${inline ? 'code' : 'link'}:${normalized}`;
    if (references.has(identity)) return;
    references.set(identity, true);
    try {
      const canonical = await realpath(absolute);
      if (!withinRoot(root, canonical)) issue(`local path resolves outside repository root: ${target}`);
      else {
        const info = await stat(absolute);
        if (!info.isFile() && !info.isDirectory()) issue(`local path is not a file or directory: ${target}`);
      }
    } catch (error) {
      issue(`local path not found or unreadable: ${normalized} (${error.code ?? 'IO_ERROR'})`);
    }
  };
  const spans = /(`+)([^\n]*?)\1(?!`)/g;
  for (const match of prose.matchAll(spans)) await check(match[2], true);
  const markdown = prose.replace(spans, '');
  for (const match of markdown.matchAll(/!?\[[^\]\n]*\]\([ \t]*/g)) {
    if (markdown[match.index - 1] !== '\\') await check(destinationAt(markdown, match.index + match[0].length), false);
  }
  for (const match of markdown.matchAll(/^ {0,3}\[[^\]\n]+\]:[ \t]*/gm)) {
    await check(destinationAt(markdown, match.index + match[0].length), false);
  }
}

async function validateInterface(file, name, root, errors) {
  const relative = portable(path.relative(root, file));
  let source;
  try {
    source = await readContained(file, root);
  } catch (error) {
    if (error.code === 'ENOENT') {
      try {
        await lstat(file);
      } catch (inspectionError) {
        if (inspectionError.code === 'ENOENT') return;
      }
    }
    errors.push({ path: relative, message: `cannot read interface metadata (${error.code ?? 'IO_ERROR'})` });
    return;
  }
  const issue = (message) => errors.push({ path: relative, message });
  const data = parseYaml(source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), 'interface', issue);
  for (const key of ['display_name', 'short_description', 'default_prompt']) {
    if (typeof data.interface?.[key] !== 'string' || !data.interface[key].trim()) issue(`interface.${key} must be a nonempty quoted string`);
  }
  const short = data.interface?.short_description;
  if (typeof short === 'string' && (length(short) < 25 || length(short) > 64)) issue('interface.short_description must contain 25-64 characters');
  const prompt = data.interface?.default_prompt;
  if (typeof prompt === 'string' && name && !new RegExp(`\\$${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-zA-Z0-9_-])`).test(prompt)) {
    issue(`interface.default_prompt must mention its own skill as $${name}`);
  }
}

/** Read-only structural gate. Paths in the report are repo-relative and ordinally sorted.
 * Invalid/unparsed name or description fields are null, not invented metadata.
 * Usage: await validateSkills({ root: '/checkout' }); this does not evaluate routing.
 */
export async function validateSkills({ root = DEFAULT_ROOT } = {}) {
  const report = { ok: false, localSkillCount: 0, pluginSkillCount: 0, skills: [], errors: [], warnings: [] };
  const names = new Map();
  let rootEntries;
  try {
    root = await realpath(path.resolve(root));
    rootEntries = new Set(await readdir(root));
  } catch (error) {
    report.errors.push({ path: '.', message: `cannot read repository root (${error.code ?? 'IO_ERROR'})` });
    return report;
  }
  for (const { scope, directory, required } of SCOPES) {
    let entries;
    try {
      entries = await readdir(await containedPath(path.join(root, directory), root), { withFileTypes: true });
    } catch (error) {
      const collection = !required && error.code === 'ENOENT' ? report.warnings : report.errors;
      collection.push({ path: directory, message: `${required ? 'cannot read skills directory' : 'optional plugin skills directory absent or unreadable'} (${error.code ?? 'IO_ERROR'})` });
      continue;
    }
    for (const entry of entries.filter((item) => item.isSymbolicLink()).sort((a, b) => compare(a.name, b.name))) {
      report.errors.push({ path: `${directory}/${entry.name}`, message: 'unsupported symbolic link in skills inventory; expected a real skill directory' });
    }
    const folders = entries.filter((entry) => entry.isDirectory()).sort((a, b) => compare(a.name, b.name));
    if (required && folders.length === 0) report.errors.push({ path: directory, message: 'local skills directory contains no skill folders' });
    report[scope === 'local' ? 'localSkillCount' : 'pluginSkillCount'] = folders.length;
    for (const folder of folders) {
      const relative = `${directory}/${folder.name}/SKILL.md`;
      const absolute = path.join(root, relative);
      const issue = (message) => report.errors.push({ path: relative, message });
      const skill = { name: null, description: null, path: relative, scope };
      report.skills.push(skill);
      let source;
      try {
        source = (await readContained(absolute, root)).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
      } catch (error) {
        issue(`cannot read SKILL.md (${error.code ?? 'IO_ERROR'})`);
        continue;
      }
      const lines = source.split('\n');
      const closing = lines.findIndex((line, index) => index > 0 && line === '---');
      if (lines[0] !== '---' || closing < 0) {
        issue('missing or malformed frontmatter; expected opening and closing --- lines');
        continue;
      }
      const metadata = parseYaml(lines.slice(1, closing).join('\n'), 'frontmatter', issue, 1);
      for (const key of ['name', 'description']) {
        if (typeof metadata[key] !== 'string' || !metadata[key].trim()) issue(`frontmatter ${key} must be a nonempty string`);
        if (typeof metadata[key] === 'string') skill[key] = metadata[key];
      }
      if (skill.name !== null) {
        if (length(skill.name) > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skill.name)) issue('name must be <=64 characters in lowercase-hyphen convention');
        if (skill.name !== folder.name) issue(`name must match folder: ${folder.name}`);
        if (names.has(skill.name)) issue(`duplicate skill name: ${skill.name}; first declared at ${names.get(skill.name)}`);
        else names.set(skill.name, relative);
      }
      if (skill.description !== null && length(skill.description) > 1024) issue('description must contain <=1024 characters');
      const body = lines.slice(closing + 1).join('\n');
      const visibleBody = body.replace(/<!--[\s\S]*?-->/g, '').trim();
      if (!visibleBody) issue('skill body must not be empty');
      if (hasPlaceholder(body)) issue('skill body contains a clear unfinished placeholder');
      await validatePaths(body, absolute, root, rootEntries, issue);
      await validateInterface(path.join(path.dirname(absolute), 'agents/openai.yaml'), skill.name, root, report.errors);
    }
  }
  report.skills.sort((a, b) => compare(a.path, b.path));
  for (const collection of [report.errors, report.warnings]) collection.sort((a, b) => compare(a.path, b.path) || compare(a.message, b.message));
  report.ok = report.errors.length === 0;
  return report;
}

async function main(args) {
  let root = DEFAULT_ROOT;
  let argumentError;
  const json = args.includes('--json');
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--json' || argument === '--readable') continue;
    if (argument === '--root' && args[index + 1] && !args[index + 1].startsWith('--')) root = args[++index];
    else if (argument === '--help') {
      process.stdout.write('Usage: node tools/skills/validate-skills.mjs [--root <directory>] [--json | --readable]\nRead-only structural validation; not a model-routing evaluation.\n');
      return;
    } else argumentError = `unknown argument or missing value: ${argument}`;
  }
  const report = argumentError
    ? { ok: false, localSkillCount: 0, pluginSkillCount: 0, skills: [], errors: [{ path: '.', message: argumentError }], warnings: [] }
    : await validateSkills({ root });
  if (json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  else {
    const lines = [`Skills validation: ${report.ok ? 'PASS' : 'FAIL'} (${report.localSkillCount} local, ${report.pluginSkillCount} plugin)`];
    for (const skill of report.skills) lines.push(`  [${skill.scope}] ${skill.name ?? '(invalid)'}: ${skill.path}`);
    for (const [label, issues] of [['ERROR', report.errors], ['WARNING', report.warnings]]) {
      for (const issue of issues) lines.push(`${label} ${issue.path}: ${issue.message}`);
    }
    process.stdout.write(`${lines.join('\n')}\n`);
  }
  process.exitCode = report.ok ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
