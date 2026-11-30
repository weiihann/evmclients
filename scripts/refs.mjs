// Resolve every [[client:path@needle]] citation against local pinned clones and write refs.lock.json.
// Usage: EVMCLIENTS_SRC=/workspace/evmclients-src node scripts/refs.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, clients, pages, allRefs, refKey } from '../lib.mjs';

const SRC = process.env.EVMCLIENTS_SRC || '/workspace/evmclients-src';
const errors = [];
for (const [id, c] of Object.entries(clients)) {
  const dir = join(SRC, id);
  if (!existsSync(dir)) { errors.push(`missing clone ${dir}`); continue; }
  const head = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (head !== c.commit) errors.push(`${id}: clone at ${head}, clients.json pins ${c.commit}`);
}
const lock = {};
for (const { file, src } of pages()) {
  for (const r of allRefs(src)) {
    const f = join(SRC, r.client, r.path);
    if (!existsSync(f)) { errors.push(`${file}: ${r.raw}: file not found`); continue; }
    if (r.path.endsWith("/")) continue;
    const lines = readFileSync(f, 'utf8').split('\n');
    if (r.line && (r.line > lines.length || (r.end && r.end > lines.length))) errors.push(`${file}: ${r.raw}: line out of range`);
    if (!r.needle) continue;
    const idx = lines.findIndex((l) => l.includes(r.needle));
    if (idx < 0) { errors.push(`${file}: ${r.raw}: needle not found`); continue; }
    lock[refKey(r.client, r.path, r.needle)] = { line: idx + 1 };
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const sorted = Object.fromEntries(Object.keys(lock).sort().map((k) => [k, lock[k]]));
writeFileSync(join(ROOT, 'refs.lock.json'), JSON.stringify(sorted, null, 1) + '\n');
console.log(`resolved ${Object.keys(sorted).length} citations`);
