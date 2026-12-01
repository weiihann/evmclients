// The execution path: seven stages every client walks between an SLOAD or SSTORE and the disk,
// and each client's trace through them. A trace file (src/data/trace-<client>.mjs) holds the hops
// a tracer read in that client's source; this file adds the citation each hop renders as and the
// stage text that is true for every client.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clients } from '../../lib.mjs';

// The seven clients in display order. rethevm is Reth's EVM, a second repo, not a client.
export const order = Object.keys(clients).filter((id) => id !== 'rethevm');

export const ROOT = new URL('.', import.meta.url).pathname;

export const stages = [
  { id: 'opcode', lane: 'both', title: 'The opcode', q: 'The EVM runs SLOAD or SSTORE. What is the first call out of the interpreter?', same: 'One handler per opcode and one call into this block\'s state. SSTORE reads the current and original value first, for gas.', vary: 'what takes the call (a state object, a host, a world state) and how much of the gas logic sits in the handler' },
  { id: 'block', lane: 'both', title: 'This block', q: 'A block touches the same slots many times, and a REVERT must undo its writes. Where does the block keep what it touched?', same: 'A map holds every slot written so far and a journal records what each write replaced. A snapshot is a position in that journal.', vary: 'the unit of the map (whole accounts or single slots) and whether one object serves the block or each transaction gets its own' },
  { id: 'cache', lane: 'read', title: 'Cross-block cache', q: 'Most reads hit slots written in the last few blocks. What remembers those without the disk?', same: 'A memory layer that outlives the block is asked before any disk read.', vary: 'one layered index or several separate caches, and whether reads fill it or only writes do' },
  { id: 'db', lane: 'read', title: 'The database', q: 'Nothing in memory. What is read from disk, and under which key?', same: 'One lookup in a key-value store, under a key derived from the address and the slot.', vary: 'the engine (Pebble, RocksDB, MDBX plus files) and the key: hashed, plain, or split around the slot' },
  { id: 'root', lane: 'write', title: 'The root', q: 'The block is done and the header needs a state root. How do the dirty slots become a hash?', same: 'The touched storage tries update first, then the account trie above them. Untouched paths are referenced by their old hash.', vary: 'when it runs, during execution or after, and how the work is split across threads' },
  { id: 'commit', lane: 'write', title: 'Commit', q: 'The root matches the header. Where does the block\'s state land now?', same: 'Into a recent layer in memory that later blocks read through. Nothing reaches the database yet.', vary: 'what the layer holds (a trie diff, a flat snapshot, a trie log, plain writes) and whether one layer is one block' },
  { id: 'flush', lane: 'write', title: 'Flush', q: 'When does that layer reach disk, and what triggers it?', same: 'A trigger folds the recent layers into one durable write, so a block is never written to disk twice.', vary: 'the trigger: a block count, a buffer size, or the forkchoice update' },
];

export const byId = Object.fromEntries(stages.map((s) => [s.id, s]));

// Every trace file present, in client order. A hop's `ref` is the citation it renders as.
export const traces = {};
for (const f of readdirSync(ROOT).filter((x) => /^trace-(?!template).*\.mjs$/.test(x)).sort()) {
  const t = (await import(pathToFileURL(join(ROOT, f)).href)).default;
  if (!order.includes(t.id)) throw new Error(`${f}: unknown client ${t.id}`);
  for (const [stage, lanes] of Object.entries(t.stages)) {
    if (!byId[stage]) throw new Error(`${f}: unknown stage ${stage}`);
    for (const lane of ['read', 'write']) {
      if (byId[stage].lane !== 'both' && byId[stage].lane !== lane && lanes[lane]?.length) throw new Error(`${f}: ${stage} has no ${lane} lane`);
      for (const hop of lanes[lane] ?? []) hop.ref = `[[${hop.repo ?? t.id}:${hop.file}@${hop.needle}|${hop.sym}]]`;
    }
  }
  traces[t.id] = t;
}

export const traced = order.filter((id) => traces[id]);
