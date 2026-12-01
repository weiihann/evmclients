// Every citation the site can render: those in expanded pages plus every string in the data model.
// The test, the lock pruner and the resolver all share this, so figures can cite without a page.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, pages, allRefs } from '../lib.mjs';
import { expand } from './figs/index.mjs';

export async function cites() {
  const out = [];
  for (const { file, src } of pages()) for (const r of allRefs(expand(src))) out.push({ file, ...r });
  const dir = join(ROOT, 'src/data');
  const walk = (v) => {
    if (typeof v === 'string') out.push(...allRefs(v));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.mjs'))) walk(await import(pathToFileURL(join(dir, f)).href));
  return out;
}
