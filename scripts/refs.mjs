// Resolve every [[client:path@needle|label]] citation against local pinned clones and write refs.lock.json.
// Usage: EVMCLIENTS_SRC=/workspace/evmclients-src node scripts/refs.mjs
//        node scripts/refs.mjs --prune   drops lock entries no current page cites, needs no clones
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, clients, pages, allRefs, refKey, readLock } from '../lib.mjs';
import { expand } from '../src/figs/index.mjs';

const usedKeys = () => {
  const used = new Set();
  for (const { src } of pages()) for (const r of allRefs(expand(src))) if (r.needle) used.add(refKey(r.client, r.path, r.needle));
  return used;
};

if (process.argv.includes('--prune')) {
  const lock = readLock();
  const used = usedKeys();
  const kept = Object.fromEntries(Object.entries(lock).filter(([k]) => used.has(k)));
  writeFileSync(join(ROOT, 'refs.lock.json'), JSON.stringify(kept, null, 1) + '\n');
  console.log(`pruned ${Object.keys(lock).length - Object.keys(kept).length} stale entries, ${Object.keys(kept).length} kept`);
  process.exit(0);
}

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
  for (const r of allRefs(expand(src))) {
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
