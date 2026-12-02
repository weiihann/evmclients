import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clients } from '../../lib.mjs';
import { plainProblem, kindProblem } from './plain.mjs';

export { KINDS } from './plain.mjs';

// The seven clients in display order. rethevm is Reth's EVM, a second repo, not a client.
const order = Object.keys(clients).filter((id) => id !== 'rethevm');

const ROOT = new URL('.', import.meta.url).pathname;

export const stages = [
  { id: 'opcode', lane: 'both', title: 'The opcode', q: 'The EVM runs SLOAD or SSTORE. What is the first call out of the interpreter?', flow: { read: ['the opcode reads the slot number', 'asks this block for the value'], write: ['the opcode reads the slot and the new value', 'checks the gas rules', 'hands both to this block'] }, same: 'One handler per opcode and one call into this block\'s state. SSTORE reads the current and original value first, for gas.', vary: 'what takes the call (a state object, a host, a world state) and how much of the gas logic sits in the handler' },
  { id: 'block', lane: 'both', title: 'This block', q: 'A block touches the same slots many times, and a REVERT must undo its writes. Where does the block keep what it touched?', flow: { read: ['touched earlier in this block?', 'yes: the map answers', 'no: go on to memory across blocks'], write: ['the new value goes into the map', 'the undo record notes the old value', 'REVERT: the old values come back'] }, same: 'A map holds every slot written so far, and what each write replaced is kept for REVERT, by a journal or by copy-on-write. A snapshot marks where the call frame began.', vary: 'the unit of the map (whole accounts or single slots) and whether one object serves the block or each transaction gets its own' },
  { id: 'cache', lane: 'read', title: 'Cross-block cache', q: 'Most reads hit slots written in the last few blocks. What remembers those without the disk?', flow: { read: ['ask the newest layer', 'then the next, one by one', 'found: answer', 'not found: the database'] }, same: 'A layer that outlives the block is asked before any disk read.', vary: 'one layered index or several separate caches, and whether reads fill it or only writes do' },
  { id: 'db', lane: 'read', title: 'The database', q: 'Nothing in memory. What is read from disk, and under which key?', flow: { read: ['build the key from the address and the slot', 'one lookup in the store', 'the value'] }, same: 'One lookup in a key-value store, under a key derived from the address and the slot.', vary: 'the engine (Pebble, RocksDB, MDBX plus files) and the key: hashed, plain, or split around the slot' },
  { id: 'root', lane: 'write', title: 'The root', q: 'The block is done and the header needs a state root. How do the dirty slots become a hash?', flow: { write: ['the changed slots', 'update their storage tries', 'hash up to the account trie', 'the state root'] }, same: 'The touched storage tries update first, then the account trie above them. Untouched paths are referenced by their old hash.', vary: 'when it runs, during execution or after, and how the work is split across threads' },
  { id: 'commit', lane: 'write', title: 'Commit', q: 'The root matches the header. Where does the block\'s state land now?', flow: { write: ["the block's changes", 'a new layer in memory', 'later blocks read through it'] }, same: 'Into a recent layer in memory that later blocks read through. At most a recovery log reaches the database.', vary: 'what the layer holds (a trie diff, a flat snapshot, a trie log, plain writes) and whether one layer is one block' },
  { id: 'flush', lane: 'write', title: 'Flush', q: 'When does that layer reach disk, and what triggers it?', flow: { write: ['many layers in memory', 'one write', 'disk'] }, same: 'A trigger folds the recent layers into one durable write.', vary: 'the trigger: a block count, a buffer size, or the forkchoice update' },
];

for (const st of stages) for (const steps of Object.values(st.flow)) for (const step of steps) { const p = plainProblem(step); if (p) throw new Error(`stage ${st.id}: flow ${p}`); if (step.split(/\s+/).length > 9) throw new Error(`stage ${st.id}: flow step over 9 words`); }
export const byId = Object.fromEntries(stages.map((s) => [s.id, s]));

export const traces = {};
for (const f of readdirSync(ROOT).filter((x) => /^trace-(?!template).*\.mjs$/.test(x)).sort()) {
  const t = (await import(pathToFileURL(join(ROOT, f)).href)).default;
  if (!order.includes(t.id)) throw new Error(`${f}: unknown client ${t.id}`);
  for (const [stage, lanes] of Object.entries(t.stages)) {
    if (!byId[stage]) throw new Error(`${f}: unknown stage ${stage}`);
    if (lanes.take.split(/\s+/).length > 25) throw new Error(`${f}: ${stage}: take over 25 words`);
    { const p = plainProblem(lanes.take); if (p) throw new Error(`${f}: ${stage}: take ${p}`); }
    for (const lane of ['read', 'write']) {
      if (byId[stage].lane !== 'both' && byId[stage].lane !== lane && lanes[lane]?.length) throw new Error(`${f}: ${stage} has no ${lane} lane`);
      for (const hop of lanes[lane] ?? []) {
        for (const c of ['|', ']]', '#', '@', '\n']) if (hop.needle.includes(c)) throw new Error(`${f}: ${hop.sym}: needle contains ${JSON.stringify(c)}`);
        if (hop.note.split(/\s+/).length > 14) throw new Error(`${f}: ${hop.sym}: note over 14 words`);
        const words = hop.label.split(/\s+/).length;
        if (words < 2 || words > 5) throw new Error(`${f}: ${hop.sym}: label needs 2 to 5 words`);
        if (/[|]/.test(hop.label) || hop.label.includes(']]')) throw new Error(`${f}: ${hop.sym}: label contains a citation delimiter`);
        for (const field of ['label', 'note']) { const p = plainProblem(hop[field]); if (p) throw new Error(`${f}: ${hop.sym}: ${field} ${p}`); }
        const kp = kindProblem(hop.kind); if (kp) throw new Error(`${f}: ${hop.sym}: ${kp}`);
        const target = `${hop.repo ?? t.id}:${hop.file}@${hop.needle}`;
        hop.ref = `[[${target}|${hop.sym}]]`;
        hop.link = `[[${target}|${hop.label}]]`;
      }
    }
  }
  traces[t.id] = t;
}

export const traced = order.filter((id) => traces[id]);
