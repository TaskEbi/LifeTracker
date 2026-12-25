/**
 * Writes the look tour's pictures into the job log as base64 lines, so they can be read with
 * `gh api …/actions/jobs/<id>/logs` where the artifact store can't be reached.
 * `node tests/look/print.mjs --read <log file> <out dir>` turns a log back into pictures.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

const LINE = 60_000;
if (process.argv[2] === '--read') {
  const [log, out] = process.argv.slice(3);
  const files = new Map();
  for (const m of readFileSync(log, 'utf8').matchAll(/@@LOOK (\S+) (\d+) ([A-Za-z0-9+/=]+)/g)) {
    if (!files.has(m[1])) files.set(m[1], []);
    files.get(m[1])[Number(m[2])] = m[3];
  }
  for (const [name, parts] of files) {
    const to = resolve(out, name);
    if (!to.startsWith(resolve(out) + sep)) continue;
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, Buffer.from(parts.join(''), 'base64'));
  }
  console.log(`${files.size} pictures`);
} else {
  for (const f of readdirSync('look', { recursive: true }).map(String).filter((x) => x.endsWith('.jpg')).sort()) {
    const b = readFileSync(join('look', f)).toString('base64');
    for (let i = 0; i * LINE < b.length; i++) console.log(`@@LOOK ${f.split(sep).join('/')} ${i} ${b.slice(i * LINE, (i + 1) * LINE)}`);
  }
}
