// Usage: EVMCLIENTS_SRC=/path/to/clones node scripts/check-traces.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, clients } from '../lib.mjs';
import { plainProblem, kindProblem } from '../src/data/plain.mjs';

const SRC = process.env.EVMCLIENTS_SRC || '/workspace/evmclients-src';
const dir = join(ROOT, 'src/data');
const bad = [];
let hops = 0;
for (const f of readdirSync(dir).filter((x) => /^trace-(?!template).*\.mjs$/.test(x)).sort()) {
  const trace = (await import(`${dir}/${f}`)).default;
  const id = trace.id;
  if (!clients[id]) bad.push(`${f}: unknown client ${id}`);
  for (const [stage, lanes] of Object.entries(trace.stages)) {
    for (const [lane, list] of Object.entries(lanes)) {
      if (lane === 'take') {
        if (typeof list !== 'string' || !list) bad.push(`${id}.${stage}.take is empty`);
        else { if (list.split(/\s+/).length > 25) bad.push(`${id}.${stage}.take over 25 words`); const p = plainProblem(list); if (p) bad.push(`${id}.${stage}.take ${p}`); }
        continue;
      }
      for (const hop of list) {
        hops++;
        const where = `${id}.${stage}.${lane} ${hop.sym}`;
        for (const c of ['|', ']]', '#', '@', '\n']) if (hop.needle.includes(c)) bad.push(`${where}: needle contains ${JSON.stringify(c)}`);
        const base = hop.repo ?? id;
        if (!clients[base]) bad.push(`${where}: unknown repo ${base}`);
        const file = join(SRC, base, hop.file);
        if (!existsSync(file)) { bad.push(`${where}: no file ${hop.file}`); continue; }
        const lines = readFileSync(file, 'utf8').split('\n');
        const idx = lines.findIndex((l) => l.includes(hop.needle));
        if (idx < 0) { bad.push(`${where}: needle not found in ${hop.file}`); continue; }
        const text = lines[idx].trim();
        if (!text.includes(hop.sym)) bad.push(`${where}: landed on a line without the symbol: ${text.slice(0, 80)}`);
        if (!hop.label) bad.push(`${where}: no label`);
        else if (hop.label.split(/\s+/).length < 2 || hop.label.split(/\s+/).length > 5) bad.push(`${where}: label needs 2 to 5 words: ${hop.label}`);
        for (const field of ['label', 'note']) { const p = plainProblem(hop[field]); if (p) bad.push(`${where}: ${field} ${p}`); }
        const kp = kindProblem(hop.kind); if (kp) bad.push(`${where}: ${kp}`);
        console.log(`${base} ${stage}/${lane} ${hop.file}:${idx + 1}  ${text.slice(0, 110)}\n    [${hop.kind}] ${hop.label} — ${hop.note}`);
      }
    }
  }
}
if (bad.length) { console.error(`FAIL (${bad.length})\n${bad.join('\n')}`); process.exit(1); }
console.log(`ok: ${hops} hops resolve to lines that carry their symbol`);
