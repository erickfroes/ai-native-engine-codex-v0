import { readFile } from 'node:fs/promises';

export async function browserSource(url, dependencies = []) {
  let source = (await readFile(url, 'utf8')).replaceAll('\r\n', '\n');
  for (const file of dependencies) {
    const reference = "from '" + file + "'";
    if (!source.includes(reference)) throw Error('Import ausente em ' + url.pathname + ' para ' + file);
    const code = await browserSource(new URL(file, url));
    source = source.replace(reference, "from 'data:text/javascript;base64," + Buffer.from(code).toString('base64') + "'");
  }
  return source;
}
