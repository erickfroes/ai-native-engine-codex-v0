import { execFileSync } from 'node:child_process';
import { lstatSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function inventory(root, days = 30, now = Date.now()) {
  if (!Number.isSafeInteger(days) || days < 0) throw Error('Expected nonnegative retention days');
  const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0'));
  const report = { files: 0, bytes: 0, days, skipped: [], artifacts: [] };
  function visit(directory) {
    for (const name of readdirSync(path.join(root, directory))) {
      if (name === '.git') continue;
      const relative = path.posix.join(directory, name);
      const info = lstatSync(path.join(root, relative));
      if (info.isDirectory()) {
        visit(relative);
      } else if (info.isFile()) {
        report.files++;
        report.bytes += info.size;
        if (/^(tmp|coverage|dist|build|\.cache)\//.test(relative) || relative.endsWith('.log')) {
          const ageDays = Math.floor((now - info.mtimeMs) / 86400000);
          report.artifacts.push({ relative, bytes: info.size, ageDays, tracked: tracked.has(relative),
            review: !tracked.has(relative) && ageDays >= days });
        }
      } else report.skipped.push(relative);
    }
  }
  visit('');
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  console.log(JSON.stringify(inventory(root, Number(process.argv[2] ?? 30)), null, 2));
}
