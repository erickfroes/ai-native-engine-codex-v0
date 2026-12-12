import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

export function extractRecommendedSlice(markdown) {
  const lines = markdown.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  const sections = [];
  let fence;
  // Ignore headings inside examples; only actual ATX headings delimit the section.
  for (let index = 0; index < lines.length; index += 1) {
    const marker = lines[index].match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      continue;
    }
    if (fence) continue;
    const heading = lines[index].match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) sections.push({ level: heading[1].length, text: heading[2], index });
  }
  const matches = sections.filter(({ level, text }) => level === 2 && text === 'Linha de seguimento recomendada');
  if (matches.length !== 1) {
    throw new Error('Handoff must contain exactly one "Linha de seguimento recomendada" section');
  }
  const start = matches[0].index;
  const end = sections.find(({ level, index }) => index > start && level <= 2)?.index ?? lines.length;
  const candidates = sections.filter(({ level, index }) => index > start && index < end && level === 3);
  if (candidates.length !== 1) {
    throw new Error('Recommended section must identify exactly one slice with a level-3 heading');
  }
  const title = candidates[0].text.replace(/^`(.+)`$/, '$1').trim();
  const section = lines.slice(candidates[0].index + 1, end).join('\n').trim();
  if (!title || !section) throw new Error('Recommended slice title and instructions must not be empty');
  return { title, section };
}

export async function readRecommendedSlice(handoffPath = path.join(repoRoot, 'docs/CODEX_HANDOFF.md')) {
  const absolutePath = path.resolve(handoffPath);
  const recommendation = extractRecommendedSlice(await readFile(absolutePath, 'utf8'));
  return {
    handoffPath: absolutePath,
    ...recommendation,
    continuePrompt: 'Use $continue-engine-slice para executar o menor recorte recomendado em docs/CODEX_HANDOFF.md; ao concluir, use $close-engine-slice.'
  };
}

async function main(args) {
  let handoffPath;
  let json = false;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--json') json = true;
    else if (args[index] === '--handoff' && args[index + 1] && !args[index + 1].startsWith('--')) handoffPath = args[++index];
    else throw new Error(`Unsupported or incomplete argument: ${args[index]}`);
  }
  const report = await readRecommendedSlice(handoffPath);
  console.log(json ? JSON.stringify(report, null, 2) : `${report.title}\n\n${report.section}\n\n${report.continuePrompt}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`skills:next: ${error.message}`);
    process.exitCode = 1;
  });
}
