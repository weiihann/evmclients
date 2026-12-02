// A scaled-down Geth that reads and writes one contract's storage, drawn as the structures that hold it.
// Model: every operation returns frames, each a state plus where it happened, a mark, one sentence and its sources.
// View: renders a state into the frame from src/figs/geth.mjs and animates from frame to frame.
import { $, $$ } from './site.js';

// Sizes keep Geth's proportions: the write buffer is a quarter of a memtable, and Pebble queues a batch of half a memtable or more on its own.
const TOY = { layers: 4, buffer: 3, clean: 6, mem: 12, large: 6, l0: 2, base: 6, file: 3, bloom: 16 };
// First two bytes of keccak256(slot index as a 32-byte word). Pebble orders slots by this hash, not by number.
const HASH = { 1: 'b10e', 2: '4057', 3: 'c257', 4: '8a35', 5: '036b', 6: 'f652', 7: 'a66c', 8: 'f3f7', 9: '6e15', 10: 'c65a', 11: '0175', 12: 'df69', 13: 'd7b6', 14: 'bb7b', 15: '8d11', 16: '1b68' };
// keccak256 of the toy contract's address, 0xc0ffee254729296a45a3885639ac7e10f9d54979.
const ACCOUNT = 'b473';
// Slots the reader can pick; 14 to 16 exist only as background data in the seed.
const SLOTS = 13;

const find = (list, slot) => list.find((e) => e.slot === slot);
const put = (list, e) => [...list.filter((x) => x.slot !== e.slot), e];
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byKey = (a, b) => cmp(a.h, b.h) || b.seq - a.seq;
const lo = (f) => f.kv[0].h;
const hi = (f) => f.kv.at(-1).h;
const overlaps = (f, from, to) => !(hi(f) < from || lo(f) > to);
const bits = (h) => [parseInt(h.slice(0, 2), 16) % TOY.bloom, parseInt(h.slice(2), 16) % TOY.bloom];
const filter = (f) => new Set(f.kv.flatMap((e) => bits(e.h)));
const maybe = (f, h) => { const set = filter(f); return bits(h).every((b) => set.has(b)); };
const union = (a, b) => [...new Set([...a, ...b])];
const paths = (slots) => (slots.length ? ['A', `A${ACCOUNT[0]}`, `A${ACCOUNT.slice(0, 2)}`, 'O', ...new Set(slots.map((n) => `O${HASH[n][0]}`))] : []);
const newest = (kv) => { const seen = new Set(); return [...kv].sort(byKey).filter((e) => !seen.has(e.h) && seen.add(e.h)); };
const chunk = (kv, n) => Array.from({ length: Math.ceil(kv.length / n) }, (_, i) => kv.slice(i * n, i * n + n));
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const slotList = (slots) => `${slots.length === 1 ? 'slot' : 'slots'} ${list([...slots].sort((a, b) => a - b).map(String))}`;

function seed() {
  let id = 0, seq = 0;
  const g = (slot, val) => ({ id: ++id, slot, val });
  const p = (slot, val) => ({ id: ++id, slot, val, h: HASH[slot], seq: ++seq });
  const file = (n, kv) => ({ id: n, kv: kv.sort(byKey) });
  const layer = (block, vers) => ({ block, vers, paths: paths(vers.map((e) => e.slot)) });
  const l6 = [file(1, [p(5, 50), p(2, 20), p(4, 40)]), file(2, [p(1, 10), p(3, 30), p(12, 120)])];
  const l5 = [file(3, [p(11, 110), p(15, 150)]), file(4, [p(8, 80)])];
  const l0 = [file(5, [p(7, 70), p(10, 100)])];
  const mem = [p(9, 90), p(15, 151), p(7, 71)].sort(byKey);
  const s = {
    block: 1010, tx: 2, file: 6, log: 43, mt: 2, op: null,
    dirty: [g(1, 11)], journal: [{ id: ++id, slot: 1, prev: 10 }], pending: [g(2, 21)],
    origin: [g(1, 10), g(2, 20), g(3, 30)], pre: [g(1, 10), g(2, 20), g(3, 30), g(4, 40)],
    layers: [layer(1006, [g(5, 51), g(14, 141)]), layer(1007, [g(16, 160)]), layer(1008, []), layer(1009, [g(5, 52)])],
    disk: {
      block: 1005,
      buf: { vers: [g(6, 60), g(14, 140)], paths: paths([6, 14]), layers: 3 },
      frozen: { vers: [g(7, 71), g(15, 151)], paths: paths([7, 15]), block: 1002, done: true },
      clean: [g(8, 80), g(7, 71), g(15, 151)],
    },
    wal: [{ id: 41, slots: 1, nodes: 5 }, { id: 42, slots: 2, nodes: 6 }],
    mem: { id: 2, kv: mem }, imm: [], l0, l5, l6,
  };
  s.id = id; s.seq = seq;
  return s;
}

const nid = (s) => ++s.id;

// Frames: at = the data-box it happens in; mark = hit | miss | act; probe = label carried to it; bits = bloom cells probed.
function recorder(s) {
  const frames = [];
  const f = (at, mark, say, cite = [], extra = {}) => frames.push({ at, mark, say, cite: [].concat(cite), s: structuredClone(s), ...extra });
  return { frames, f };
}

// Pebble's point lookup: memtables newest first, then each L0 sublevel newest first (one file each in this toy), then one file per deeper level.
function pebbleGet(s, slot, f) {
  const h = HASH[slot];
  for (const m of [s.mem, ...[...s.imm].reverse()]) {
    const e = m.kv.find((x) => x.h === h);
    const at = m === s.mem ? 'mem' : `imm:${m.id}`;
    const what = m === s.mem ? 'the memtable' : 'the read-only memtable';
    if (e) { f(at, 'hit', `Found in ${what}: ${e.val}.`, 'pGetMem', { probe: `${h}…` }); return { e, at, where: m === s.mem ? 'the memtable' : 'a read-only memtable', tier: 'mem' }; }
    f(at, 'miss', `Not in ${what}.`, 'pGetMem', { probe: `${h}…` });
  }
  for (const file of [...s.l0].reverse()) {
    const at = `f:${file.id}`;
    if (h < lo(file) || h > hi(file)) { f(at, 'miss', `L0 file ${file.id} covers ${lo(file)}–${hi(file)}. The key is outside it, so the file is skipped.`, 'pGetL0', { probe: `${h}…` }); continue; }
    const ok = maybe(file, h);
    if (!ok) { f(at, 'miss', `L0 file ${file.id}: its bloom filter says no. Skipped without reading a block.`, ['pGetL0', 'pBloom'], { probe: `${h}…`, bits: { file: file.id, ok } }); continue; }
    const e = file.kv.find((x) => x.h === h);
    if (e) { f(at, 'hit', `L0 file ${file.id}: the bloom filter says maybe. The index points to a data block, and the key is there: ${e.val}.`, ['pGetL0', 'pIndexBlock'], { probe: `${h}…`, bits: { file: file.id, ok } }); return { e, at, where: `L0 file ${file.id}`, tier: 'l0' }; }
    f(at, 'miss', `L0 file ${file.id}: the bloom filter said maybe, but the block doesn’t have it. A false positive.`, ['pGetL0', 'pBloom'], { probe: `${h}…`, bits: { file: file.id, ok } });
  }
  f('l14', 'miss', 'L1 to L4 hold no files yet. Skipped.', 'pSkipEmpty', { probe: `${h}…` });
  for (const lvl of [5, 6]) {
    const file = s[`l${lvl}`].find((x) => lo(x) <= h && h <= hi(x));
    if (!file) { f(`l${lvl}`, 'miss', `L${lvl}: no file’s key range covers ${h}…, so nothing to read here.`, 'pOneFile', { probe: `${h}…` }); continue; }
    const at = `f:${file.id}`;
    const ok = lvl === 6 || maybe(file, h);
    const e = ok && file.kv.find((x) => x.h === h);
    if (lvl === 5 && !ok) { f(at, 'miss', `L5: only file ${file.id} covers the key. Its bloom filter says no.`, ['pOneFile', 'pBloom'], { probe: `${h}…`, bits: { file: file.id, ok } }); continue; }
    const how = lvl === 6 ? 'Reads skip the bloom filter at the bottom level. The index points to a data block' : 'The bloom filter says maybe. The index points to a data block';
    if (e) { f(at, 'hit', `L${lvl}: only file ${file.id} covers the key. ${how}: ${e.val}.`, lvl === 6 ? ['pOneFile', 'pNoBloomL6', 'noBloomL6'] : ['pOneFile', 'pIndexBlock'], { probe: `${h}…`, bits: lvl === 5 ? { file: file.id, ok } : null }); return { e, at, where: `L${lvl} file ${file.id}`, tier: `l${lvl}` }; }
    f(at, 'miss', `L${lvl}: file ${file.id} covers the key. ${how}, but the key isn’t in it.`, lvl === 6 ? 'pNoBloomL6' : 'pBloom', { probe: `${h}…`, bits: lvl === 5 ? { file: file.id, ok } : null });
  }
  return null;
}

// Below the block's own maps: the shared read cache, then the layer tree. Copies are kept on the way back up.
function reader(s, slot, f) {
  let e = find(s.pre, slot);
  if (e) { f('pre', 'hit', `In the prefetch cache: ${e.val}. The prefetcher already fetched it while running this block’s transactions ahead.`, ['pre', 'preShared']); return { val: e.val, at: 'pre', where: 'the prefetch cache', tier: 'geth' }; }
  f('pre', 'miss', 'Not in the prefetch cache either.', 'pre');
  const blocks = s.layers.filter((L) => find(L.vers, slot)).map((L) => L.block);
  let val, at, where, tier;
  if (blocks.length) {
    const b = blocks.at(-1);
    f('index', 'act', `The lookup index lists ${plural(blocks.length, 'block')} that changed slot ${slot}: ${list(blocks.map(String))}. Jump straight to the newest, without walking the layers above it.`, ['index', 'indexMap', 'tip']);
    e = find(s.layers.find((L) => L.block === b).vers, slot);
    f(`layer:${b}`, 'hit', `Found in diff layer ${b}: ${e.val}. Older versions further down are never read.`, 'layerRead');
    ({ val, at, where, tier } = { val: e.val, at: `layer:${b}`, where: `diff layer ${b}`, tier: 'layer' });
  } else {
    f('index', 'act', `The lookup index has no entry for slot ${slot}. No recent block changed it, so go to the disk layer.`, ['index', 'tip']);
    const hit = ['buf', 'frozen'].find((k) => s.disk[k] && find(s.disk[k].vers, slot));
    for (const k of ['buf', 'frozen']) {
      if (!s.disk[k]) continue;
      const name = k === 'buf' ? 'write buffer' : 'frozen buffer';
      if (k === hit) {
        e = find(s.disk[k].vers, slot);
        const why = k === 'buf' ? 'It hasn’t reached Pebble yet.' : s.disk.frozen.done ? 'Pebble has it too, but the buffer answers first.' : 'It is on its way to Pebble.';
        f(k, 'hit', `In the ${name}: ${e.val}. ${why}`, 'buffers');
        break;
      }
      f(k, 'miss', `Not in the ${name}.`, 'buffers');
    }
    if (hit) ({ val, at, where, tier } = { val: e.val, at: hit, where: hit === 'buf' ? 'the write buffer' : 'the frozen buffer', tier: 'disk' });
    else if ((e = find(s.disk.clean, slot))) {
      f('clean', 'hit', `In the clean cache: ${e.val}. It was read from Pebble, or written to it, recently.`, 'clean');
      ({ val, at, where, tier } = { val: e.val, at: 'clean', where: 'the clean cache', tier: 'disk' });
    } else {
      f('clean', 'miss', 'Not in the clean cache. Time to read the disk.', 'clean');
      f('mem', 'act', `Ask Pebble for slot ${slot}’s key: o · ${ACCOUNT}… (hash of the contract) · ${HASH[slot]}… (hash of the slot).`, ['disk', 'keySlot', 'slotHash'], { probe: `${HASH[slot]}…` });
      const r = pebbleGet(s, slot, f);
      ({ val, at, where, tier } = r ? { val: r.e.val, at: r.at, where: r.where, tier: r.tier } : { val: 0, at: 'l6', where: 'nowhere', tier: 'none' });
      if (!r) f('l6', 'miss', 'Pebble has no such key. A slot that was never written reads as 0.', 'disk', { probe: '0' });
      keepClean(s, slot, val);
      f('clean', 'act', `The clean cache keeps a copy of ${val}, so a later block’s read stops here.`, 'keepClean', { probe: `${val}` });
    }
  }
  s.pre = put(s.pre, { id: nid(s), slot, val });
  f('pre', 'act', 'The prefetch cache keeps a copy for the rest of the block.', 'keepPre', { probe: `${val}` });
  return { val, at, where, tier };
}

function keepClean(s, slot, val) {
  s.disk.clean = put(s.disk.clean, { id: nid(s), slot, val });
  if (s.disk.clean.length > TOY.clean) s.disk.clean = s.disk.clean.slice(-TOY.clean);
}

// What a block's own maps say, before asking the reader: changes in this block, then values already read.
function committed(s, slot, f) {
  let e = find(s.pending, slot);
  if (e) { f('pending', 'hit', `Changed earlier in this block: ${e.val}.`, 'pending'); return { val: e.val, at: 'pending', where: 'this block’s changes', tier: 'geth' }; }
  f('pending', 'miss', 'Not changed earlier in this block.', 'pending');
  if ((e = find(s.origin, slot))) { f('origin', 'hit', `Already read this block: ${e.val}.`, 'origin'); return { val: e.val, at: 'origin', where: 'the values already read this block', tier: 'geth' }; }
  f('origin', 'miss', 'Not read yet this block.', 'origin');
  const r = reader(s, slot, f);
  s.origin = put(s.origin, { id: nid(s), slot, val: r.val });
  f('origin', 'act', 'The block keeps it too, so this block never asks again.', 'keepOrigin', { probe: `${r.val}` });
  return r;
}

function read(s0, slot) {
  const s = structuredClone(s0);
  s.op = { kind: 'read', slot };
  const { frames, f } = recorder(s);
  f('evm', 'act', `The contract runs SLOAD on slot ${slot}.`, 'sload', { probe: `slot ${slot}?` });
  const d = find(s.dirty, slot);
  let r;
  if (d) { f('dirty', 'hit', `This transaction already changed it: ${d.val}.`, 'dirty', { probe: `slot ${slot}?` }); r = { val: d.val, where: 'this transaction’s changes' }; }
  else { f('dirty', 'miss', 'This transaction hasn’t changed it.', 'dirty', { probe: `slot ${slot}?` }); r = committed(s, slot, (at, mark, say, cite, x = {}) => f(at, mark, say, cite, { probe: `slot ${slot}?`, ...x })); }
  s.op = { kind: 'read', slot, val: r.val };
  const checks = frames.filter((x) => x.mark !== 'act').length;
  const found = r.where === 'nowhere' ? 'Nothing holds it, so it reads as zero' : `Found in ${r.where}`;
  f('evm', 'hit', `SLOAD returns ${r.val}. ${found}, after ${plural(checks, 'check')}.`, 'sload', { probe: `${r.val}` });
  return { frames, end: s, title: `Read slot ${slot}`, sum: `${r.val} · ${r.where === 'nowhere' ? 'never written' : r.where} · ${plural(checks, 'check')}` };
}

function write(s0, slot) {
  const s = structuredClone(s0);
  const d = find(s.dirty, slot);
  const r = committed(s, slot, () => {});
  const cur = d ? d.val : r.val;
  const val = cur ? cur + 1 : slot * 10;
  s.op = { kind: 'write', slot, val };
  const pre = { ...structuredClone(s0), op: s.op };
  const { frames, f } = recorder(s);
  frames.push({ at: 'evm', mark: 'act', say: `The contract runs SSTORE: slot ${slot} = ${val}.`, cite: ['sstore'], s: pre, probe: `${slot} = ${val}` });
  const from = d ? 'this transaction’s own changes' : r.where;
  f(d ? 'dirty' : r.at, 'act', `First Geth reads the slot, the same way SLOAD does: ${cur}, from ${from}.`, ['readFirst'], { probe: `${cur}` });
  s.journal = [...s.journal, { id: nid(s), slot, prev: cur }];
  f('journal', 'act', `The undo log notes slot ${slot} was ${cur}. If the transaction reverts, Geth puts that back.`, 'journal', { probe: `${slot} was ${cur}` });
  s.dirty = put(s.dirty, { id: nid(s), slot, val });
  f('dirty', 'hit', `This transaction’s changes now hold slot ${slot} = ${val}. Nothing below moves until the transaction ends.`, 'setDirty', { probe: `${slot} = ${val}` });
  return { frames, end: s, title: `Write slot ${slot}`, sum: `${val} · this transaction’s changes` };
}

function finishTx(s, f) {
  const n = s.tx;
  if (s.dirty.length) {
    for (const e of s.dirty) s.pending = put(s.pending, e);
    const slots = s.dirty.map((e) => e.slot);
    s.dirty = [];
    f('pending', 'act', `Transaction ${n} ends. Its ${plural(slots.length, 'change')} (${slotList(slots)}) ${slots.length === 1 ? 'moves' : 'move'} into this block’s changes.`, 'finalise');
  } else f('dirty', 'miss', `Transaction ${n} ends without changing this contract.`, 'finalise');
  if (s.journal.length) { s.journal = []; f('journal', 'act', 'The undo log is cleared. A finished transaction can’t be reverted.', 'journalReset'); }
  s.tx++;
}

function endTx(s0) {
  const s = structuredClone(s0);
  s.op = { kind: 'endtx', tx: s.tx };
  const { frames, f } = recorder(s);
  finishTx(s, f);
  return { frames, end: s, title: `End transaction ${s0.tx}`, sum: `transaction ${s.tx} is next` };
}

function endBlock(s0) {
  const s = structuredClone(s0);
  const b = s.block;
  s.op = { kind: 'endblock', block: b };
  const { frames, f } = recorder(s);
  if (s.dirty.length || s.journal.length) finishTx(s, f);
  const slots = s.pending.map((e) => e.slot);
  f('pending', 'act', slots.length
    ? `Block ${b} ends. Geth hashes its changes: this contract’s storage trie first, then the account trie. Out comes the state root.`
    : `Block ${b} ends. This contract didn’t change, but Geth still hashes the account trie for the state root.`, ['hashStorage', 'hashAccount']);
  const L = { block: b, vers: s.pending, paths: paths(slots) };
  s.layers = [...s.layers, L];
  s.pending = [];
  f(`layer:${b}`, 'act', slots.length
    ? `Commit: the changed slots and ${plural(L.paths.length, 'new trie node')} become diff layer ${b}, on top of the stack.`
    : `Commit: block ${b} still gets a diff layer, holding the other accounts it changed.`, ['commit', 'addLayer', 'layerStates', 'layerNodes']);
  if (slots.length) f('index', 'act', `The lookup index adds block ${b} under ${slotList(slots)}.`, 'addIndex');
  let frozen = false;
  if (s.layers.length > TOY.layers) {
    const [bottom] = s.layers;
    s.layers = s.layers.slice(1);
    const buf = s.disk.buf;
    for (const e of bottom.vers) buf.vers = put(buf.vers, e);
    buf.paths = union(buf.paths, bottom.paths);
    buf.layers++;
    s.disk.block = bottom.block;
    f('buf', 'act', `That makes ${TOY.layers + 1} diff layers, one more than the toy keeps (Geth keeps 128). The oldest, block ${bottom.block}, merges into the disk layer’s write buffer.`, ['keep128', 'merge']);
    if (buf.vers.length > TOY.buffer) { freeze(s, f); frozen = true; }
  }
  s.block++; s.tx = 1; s.dirty = []; s.journal = []; s.origin = []; s.pre = [];
  f('origin', 'act', `Block ${s.block} starts with empty maps and an empty prefetch cache. Nothing read last block is kept here.`, ['newState', 'perBlock']);
  if (frozen) writeFrozen(s, f);
  return { frames, end: s, title: `End block ${b}`, sum: `block ${s.block} is next` };
}

function freeze(s, f) {
  const fr = { ...s.disk.buf, block: s.disk.block, done: false };
  s.disk.frozen = fr;
  s.disk.buf = { vers: [], paths: [], layers: 0 };
  f('frozen', 'act', `The write buffer holds ${fr.vers.length} slots, past its limit of ${TOY.buffer} (Geth: 64 MiB). It freezes, and an empty buffer takes its place. Writing it out happens in the background.`, ['capSync', 'full', 'freeze', 'frozen', 'background']);
}

function writeFrozen(s, f) {
  const fr = s.disk.frozen;
  const batch = fr.vers.map((e) => ({ id: nid(s), slot: e.slot, val: e.val, h: HASH[e.slot], seq: ++s.seq })).sort(byKey);
  const large = batch.length >= TOY.large;
  if (!large && s.mem.kv.length + batch.length > TOY.mem) {
    s.imm = [...s.imm, s.mem];
    s.mem = { id: ++s.mt, kv: [] };
    s.wal = [];
    f('mem', 'act', `The memtable can’t fit the batch. It turns read-only, and a new memtable starts with a new log file.`, 'pRotate');
  }
  s.wal = [...s.wal, { id: s.log++, slots: batch.length, nodes: fr.paths.length }];
  f('wal', 'act', `In the background, Geth hands Pebble the frozen buffer as one batch: ${plural(batch.length, 'slot')} and ${plural(fr.paths.length, 'trie node')}. Pebble appends it to the write-ahead log. Geth doesn’t wait for the disk to sync.`, ['batch', 'pWal', 'noSync'], { probe: 'batch' });
  if (large) {
    s.imm = [...s.imm, s.mem, { id: ++s.mt, kv: batch, large: true }];
    s.mem = { id: ++s.mt, kv: [] };
    s.wal = [];
    f('mem', 'act', `The batch is ${batch.length} keys, at least half a memtable (toy: ${TOY.large}). Pebble doesn’t copy it in. The memtable turns read-only, the batch queues right behind it as its own read-only table, and a new memtable starts.`, ['pLarge', 'pRotate']);
  } else {
    s.mem.kv = [...s.mem.kv, ...batch].sort(byKey);
    f('mem', 'act', 'Then each key goes into the memtable at its place in key order. An older version of a key stays, right after the newer one.', ['pApply', 'pSkiplist', 'pAppendOnly']);
  }
  for (const e of fr.vers) keepClean(s, e.slot, e.val);
  s.disk.frozen.done = true;
  f('clean', 'act', 'The written values go into the clean cache too. The frozen buffer stays readable until the next flush replaces it.', ['flushClean', 'buffers']);
  if (s.imm.length) flushMem(s, f);
}

function flushMem(s, f) {
  const kv = s.imm.flatMap((m) => m.kv);
  const n = s.imm.length;
  s.imm = [];
  const file = { id: s.file++, kv: newest(kv) };
  s.l0 = [...s.l0, file];
  const dropped = kv.length - file.kv.length;
  f(`f:${file.id}`, 'act', `In the background, ${n === 1 ? 'the read-only memtable is' : 'the read-only tables are'} written out as L0 file ${file.id}.${dropped ? ` ${plural(dropped, 'older version')} of rewritten keys ${dropped === 1 ? 'is' : 'are'} dropped.` : ''}`, ['pFlush', 'pDrop']);
  if (s.l0.length >= TOY.l0) compactL0(s, f);
}

function compactL0(s, f) {
  const from = s.l0.map(lo).sort()[0], to = s.l0.map(hi).sort().at(-1);
  const over = s.l5.filter((x) => overlaps(x, from, to));
  const kv = [...s.l0, ...over].flatMap((x) => x.kv);
  const out = chunk(newest(kv), TOY.file).map((c) => ({ id: s.file++, kv: c }));
  s.l0 = [];
  s.l5 = [...s.l5.filter((x) => !over.includes(x)), ...out].sort((a, b) => cmp(lo(a), lo(b)));
  f('l5', 'act', `L0 now has ${TOY.l0} files, the toy’s trigger. Geth sets Pebble’s L0 threshold to 2 instead of the default 4, so L0 is compacted early and stays shallow. Compaction merges the files with ${plural(over.length, 'overlapping L5 file')} into sorted L5 files. Only the newest version of each key survives.`, ['l0two', 'l0why', 'pL0Default', 'pDrop']);
  while (s.l5.reduce((n, x) => n + x.kv.length, 0) > TOY.base) compactBase(s, f);
}

function compactBase(s, f) {
  const cost = (x) => s.l6.filter((y) => overlaps(y, lo(x), hi(x))).reduce((n, y) => n + y.kv.length, 0);
  const pick = [...s.l5].sort((a, b) => cost(a) - cost(b))[0];
  const over = s.l6.filter((y) => overlaps(y, lo(pick), hi(pick)));
  const out = chunk(newest([...pick.kv, ...over.flatMap((y) => y.kv)]), TOY.file).map((c) => ({ id: s.file++, kv: c }));
  s.l5 = s.l5.filter((x) => x !== pick);
  s.l6 = [...s.l6.filter((y) => !over.includes(y)), ...out].sort((a, b) => cmp(lo(a), lo(b)));
  f('l6', 'act', `L5 is past its size target (toy: ${TOY.base} keys; each level is about 10× the one above). File ${pick.id} merges down into L6 with ${plural(over.length, 'overlapping file')}.`, ['pMultiplier', 'pDrop']);
}

// What a read of a slot would return right now, where it would stop, and which part of the machine that is: the storage strip draws this.
function locate(s, slot) {
  const d = find(s.dirty, slot);
  if (d) return { val: d.val, where: 'this transaction’s changes', tier: 'geth' };
  return committed(structuredClone(s), slot, () => {});
}

const root = $('[data-role="gs"]');
if (root) mount(root);

function mount(root) {
  const mach = $('[data-role="mach"]', root), ov = $('[data-role="ov"]', root), bank = $('[data-role="bank"]', root);
  const logEl = $('[data-role="log"]', root), titleEl = $('[data-role="title"]', root), sumEl = $('[data-role="sum"]', root), now = $('[data-role="now"]', root);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPEED = { normal: { step: 1700, move: 520, pop: 340 }, fast: { step: 420, move: 220, pop: 170 }, auto: { step: 320, move: 180, pop: 150 } };
  // cur: the action on screen and the frame shown. paused stays set across actions until Play, so a reader who steps keeps stepping.
  let state = seed(), shown = state, marks = new Map(), sel = 12, fast = false, paused = false, auto = null, cur = null, timer = 0, probeAt = null;
  const T = () => (auto ? SPEED.auto : fast ? SPEED.fast : SPEED.normal);

  const probe = document.createElement('div');
  probe.className = 'gs-probe';
  probe.hidden = true;
  ov.append(probe);

  const fill = (name, html) => { for (const el of $$(`[data-fill="${name}"]`, root)) el.innerHTML = html; };
  const chip = (e, k) => `<span class="ch" data-k="${k}:${e.id}" data-slot="${e.slot}"><b>${e.slot}</b><span>${e.val}</span></span>`;
  const chips = (xs, k) => xs.map((e) => chip(e, k)).join('');
  const key = (e) => `<span class="ch p" data-k="p:${e.id}" data-slot="${e.slot}" title="slot ${e.slot}, key o · ${ACCOUNT}… · ${e.h}…"><b>${e.h}</b><span>${e.val}</span></span>`;
  const nodes = (x) => (x.paths.length ? `<span class="gs-nodes">+${plural(x.paths.length, 'trie node')}</span>` : '');
  const meter = (name, n, max) => {
    const m = $(`[data-meter="${name}"]`, root);
    m.querySelector('i').style.setProperty('--f', Math.min(1, n / max));
    m.querySelector('output').textContent = `${n}/${max}`;
    m.classList.toggle('over', n > max);
  };
  const pos = (h) => (parseInt(h, 16) / 0xffff) * 100;
  const sst = (x, lvl) => {
    const set = filter(x);
    const cells = Array.from({ length: TOY.bloom }, (_, i) => `<i${set.has(i) ? ' class="on"' : ''} data-bit="${i}"></i>`).join('');
    return `<div class="gs-sst l${lvl}" data-box="f:${x.id}"><div class="gs-sh"><b>file ${x.id}</b><span>${lo(x)}–${hi(x)}</span></div><div class="gs-bloom${lvl === 6 ? ' off' : ''}" title="${lvl === 6 ? 'bloom filter, not checked by reads at L6' : 'bloom filter'}">${cells}</div><div class="gs-chips">${x.kv.map(key).join('')}</div></div>`;
  };
  const ranges = (files, lvl) => files.map((x, i) => `<i class="l${lvl}" style="left:${pos(lo(x))}%;width:${Math.max(0.8, pos(hi(x)) - pos(lo(x)))}%;${lvl === 0 ? `top:${i * 6}px` : ''}"></i>`).join('');

  // The contract's storage as the EVM sees it: one cell per slot, its value, and a bar in the colour of the row a read would stop in.
  function storage(s) {
    const here = Array.from({ length: SLOTS }, (_, i) => locate(s, i + 1));
    fill('slots', here.map((r, i) => {
      const n = i + 1, on = n === sel;
      return `<button type="button" class="gs-slot t-${r.tier}${on ? ' sel' : ''}" data-pick="${n}" role="radio" aria-checked="${on}" title="slot ${n} = ${r.val}, found in ${r.where}"><b>${n}</b><span>${r.val}</span></button>`;
    }).join(''));
    const h = here[sel - 1];
    fill('seldesc', h.where === 'nowhere'
      ? `Slot <b>${sel}</b> was never written. A read finds nothing and returns 0.`
      : `Slot <b>${sel}</b> holds <b>${h.val}</b>. A read finds it in <b class="t-${h.tier}">${h.where}</b>.`);
    fill('read-sub', `SLOAD slot ${sel}`);
    fill('write-sub', `SSTORE slot ${sel}`);
  }

  function run(s) {
    const o = s.op;
    const op = !o ? '<span class="gs-idle">waiting for SLOAD or SSTORE</span>'
      : o.kind === 'read' ? `<code>SLOAD</code> slot ${o.slot}${o.val !== undefined ? ` <b>→ ${o.val}</b>` : ''}`
      : o.kind === 'write' ? `<code>SSTORE</code> slot ${o.slot} = ${o.val}`
      : o.kind === 'endtx' ? `transaction ${o.tx} ended`
      : `block ${o.block} ended · state root computed`;
    const first = Math.max(1, s.tx - 3);
    const txs = Array.from({ length: s.tx - first + 1 }, (_, i) => first + i)
      .map((n) => (n < s.tx ? `<span class="gs-tx">tx ${n} ✓</span>` : `<span class="gs-tx now">tx ${n} running</span>`)).join('');
    return `<span class="gs-blk">block <b>${s.block}</b></span><span class="gs-txs">${first > 1 ? '<span class="gs-tx">…</span>' : ''}${txs}</span><span class="gs-op">${op}</span>`;
  }

  function render(s) {
    storage(s);
    fill('run', run(s));
    fill('dirty', chips(s.dirty, 'w'));
    fill('journal', s.journal.map((j) => `<span class="ch j" data-k="j:${j.id}" data-slot="${j.slot}"><b>${j.slot}</b><span>was ${j.prev}</span></span>`).join(''));
    fill('pending', chips(s.pending, 'w'));
    fill('origin', chips(s.origin, 'o'));
    fill('pre', chips(s.pre, 'r'));
    const ix = new Map();
    for (const L of s.layers) for (const e of L.vers) ix.set(e.slot, [...(ix.get(e.slot) || []), L.block]);
    fill('index', [...ix].sort((a, b) => a[0] - b[0]).map(([n, bs]) => `<div class="gs-ix" data-slot="${n}"><b>${n}</b><span>${bs.join(', ')}</span></div>`).join('') || '<span class="gs-none">empty</span>');
    fill('layers', [...s.layers].reverse().map((L) => `<div class="gs-layer" data-box="layer:${L.block}"><span class="gs-ln">block ${L.block}</span><div class="gs-chips">${chips(L.vers, 'w') || '<span class="gs-none">no change to this contract</span>'}</div>${nodes(L)}</div>`).join(''));
    fill('diskblock', `state as of block ${s.disk.block}`);
    fill('buf', chips(s.disk.buf.vers, 'w') + nodes(s.disk.buf));
    meter('buf', s.disk.buf.vers.length, TOY.buffer);
    const fz = s.disk.frozen;
    fill('frozen', fz ? chips(fz.vers, 'w') + nodes(fz) : '<span class="gs-none">none yet</span>');
    fill('frozen-sub', !fz ? 'waits for a full buffer' : fz.done ? `written, block ${fz.block}; kept until the next flush` : 'being written to Pebble');
    fill('clean', chips(s.disk.clean, 'c'));
    meter('clean', s.disk.clean.length, TOY.clean);
    fill('mem', [
      `<div class="gs-mem" data-box="mem"><div class="gs-mh"><b>memtable ${s.mem.id}</b><span>takes writes</span><span class="gs-meter mt"><i style="--f:${Math.min(1, s.mem.kv.length / TOY.mem)}"></i><output>${s.mem.kv.length}/${TOY.mem}</output></span></div><div class="gs-chips">${s.mem.kv.map(key).join('') || '<span class="gs-none">empty</span>'}</div></div>`,
      ...[...s.imm].reverse().map((m) => `<div class="gs-mem ro" data-box="imm:${m.id}"><div class="gs-mh"><b>memtable ${m.id}</b><span>read-only, waiting to flush</span></div><div class="gs-chips">${m.kv.map(key).join('')}</div></div>`),
    ].join(''));
    fill('wal', s.wal.map((w) => `<span class="gs-rec" data-k="wal:${w.id}"><b>#${w.id}</b> ${plural(w.slots, 'slot')} + ${plural(w.nodes, 'node')}</span>`).join('') || '<span class="gs-none">new log, empty</span>');
    for (const lvl of [0, 5, 6]) {
      const files = s[`l${lvl}`];
      fill(`l${lvl}`, (lvl === 0 ? [...files].reverse() : files).map((x) => sst(x, lvl)).join('') || '<span class="gs-none">no files</span>');
      fill(`l${lvl}-range`, ranges(files, lvl));
    }
    for (const el of $$('[data-slot]', mach)) el.classList.toggle('sel', +el.dataset.slot === sel);
    applyMarks();
  }

  function applyMarks() {
    for (const b of $$('.gs-bdg', mach)) b.remove();
    for (const [at, m] of marks) {
      const el = $(`[data-box="${at}"]`, mach);
      if (el) el.insertAdjacentHTML('beforeend', `<i class="gs-bdg ${m.mark}">${m.n}</i>`);
    }
  }

  // FLIP: every keyed chip slides from where it was; new ones pop in; gone ones fade where they were.
  function rects() {
    const base = mach.getBoundingClientRect(), m = new Map();
    for (const el of $$('[data-k]', mach)) { const r = el.getBoundingClientRect(); m.set(el.dataset.k, { x: r.left - base.left, y: r.top - base.top, w: r.width, html: el.outerHTML }); }
    return m;
  }
  function show(s, animate) {
    const before = animate && !reduced ? rects() : null;
    shown = s;
    render(s);
    if (!before) return;
    const base = mach.getBoundingClientRect(), seen = new Set(), t = T();
    for (const el of $$('[data-k]', mach)) {
      const k = el.dataset.k, o = before.get(k), r = el.getBoundingClientRect();
      seen.add(k);
      if (!o) { el.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], { duration: t.pop, easing: 'ease-out' }); continue; }
      const dx = o.x - (r.left - base.left), dy = o.y - (r.top - base.top);
      if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px,${dy}px)`, zIndex: 6 }, { transform: 'none', zIndex: 6 }], { duration: t.move * 1.4, easing: 'cubic-bezier(.3,.7,.2,1)' });
    }
    for (const [k, o] of before) {
      if (seen.has(k)) continue;
      const tmp = document.createElement('div');
      tmp.innerHTML = o.html;
      const g = tmp.firstElementChild;
      g.classList.add('gs-ghost');
      g.removeAttribute('data-k');
      g.removeAttribute('data-slot');
      Object.assign(g.style, { left: `${o.x}px`, top: `${o.y}px`, width: `${o.w}px` });
      ov.append(g);
      g.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.5)' }], { duration: t.pop * 1.5, easing: 'ease-in', fill: 'forwards' }).onfinish = () => g.remove();
    }
  }

  function center(at) {
    const el = $(`[data-probe="${at}"]`, mach) ?? $(`[data-box="${at}"]`, mach);
    if (!el) return null;
    const b = mach.getBoundingClientRect(), r = el.getBoundingClientRect();
    // A short box (one diff layer) would be covered by a probe on its top edge; park the probe at its right end.
    if (r.height < 48) return { el, x: r.right - b.left - 70, y: r.top - b.top + r.height / 2 };
    return { el, x: r.left - b.left + Math.min(r.width / 2, 140), y: r.top - b.top };
  }
  function move(at, label) {
    const c = center(at);
    if (!c) return;
    follow(c.el);
    probe.textContent = label;
    probe.hidden = false;
    const to = `translate(${c.x}px, ${c.y}px) translate(-50%, -50%)`;
    const from = probeAt;
    probeAt = to;
    probe.style.transform = to;
    if (!reduced && from && from !== to) probe.animate([{ transform: from }, { transform: to }], { duration: T().move, easing: 'cubic-bezier(.4,0,.2,1)' });
  }
  // Keeps the step in view while the reader watches one action; autoplay leaves the page where the reader put it.
  function follow(el) {
    const m = mach.getBoundingClientRect();
    if (auto || m.bottom < 0 || m.top > innerHeight) return;
    const r = el.getBoundingClientRect(), top = 72, bottom = innerHeight - (matchMedia('(max-width: 1180px)').matches ? 150 : 24);
    if (r.top < top) scrollBy({ top: r.top - top - 60, behavior: reduced ? 'auto' : 'smooth' });
    else if (r.bottom > bottom) scrollBy({ top: r.bottom - bottom + 60, behavior: reduced ? 'auto' : 'smooth' });
  }
  function pulse(at, mark) {
    const el = $(`[data-box="${at}"]`, mach);
    if (!el || reduced) return;
    el.classList.remove('flash-hit', 'flash-miss', 'flash-act');
    void el.offsetWidth;
    el.classList.add(`flash-${mark}`);
  }

  const cites = (keys) => keys.map((k) => $(`[data-c="${k}"]`, bank)?.innerHTML ?? '').join(' ');

  // Shows frame i of the current action. Stepping back trims the log; stepping on adds the next line.
  function go(i) {
    const { op } = cur, back = i < cur.i;
    cur.i = i;
    const fr = op.frames[i];
    marks = new Map(op.frames.slice(0, i + 1).map((x, k) => [x.at, { n: k + 1, mark: x.mark }]));
    show(fr.s, true);
    if (fr.bits) for (const b of bits(HASH[fr.s.op?.slot] ?? '0000')) $(`[data-box="f:${fr.bits.file}"] [data-bit="${b}"]`, mach)?.classList.add(fr.bits.ok ? 'q' : 'qx');
    if (back) while (logEl.children.length > i + 1) logEl.lastElementChild.remove();
    else logEl.insertAdjacentHTML('beforeend', `<li class="${fr.mark}" data-at="${fr.at}"><i>${i + 1}</i><p>${fr.say}</p><span class="gs-src">${cites(fr.cite)}</span></li>`);
    for (const li of $$('li.now', logEl)) li.classList.remove('now');
    logEl.lastElementChild?.classList.add('now');
    logEl.scrollTop = logEl.scrollHeight;
    now.innerHTML = `<i class="${fr.mark}">${i + 1}</i><span>${fr.say}</span>`;
    pulse(fr.at, fr.mark);
    if (fr.probe) move(fr.at, fr.probe);
    else { probe.hidden = true; probeAt = null; }
    if (i === op.frames.length - 1) { state = op.end; sumEl.textContent = op.sum; }
    else sumEl.textContent = '';
    transport();
  }

  function schedule() {
    clearTimeout(timer);
    if (paused || !cur) return;
    const t = T();
    if (cur.i < cur.op.frames.length - 1) timer = setTimeout(() => { go(cur.i + 1); schedule(); }, t.step + t.move);
    else if (auto) timer = setTimeout(nextAuto, t.step);
  }

  // A new action starts from where the last one ends, even if the reader stopped it halfway.
  function begin(make, brief = false) {
    clearTimeout(timer);
    if (cur) state = cur.op.end;
    let op = make(state);
    if (brief) op = { ...op, frames: op.frames.slice(-1) };
    cur = { op, i: -1 };
    logEl.innerHTML = '';
    titleEl.textContent = op.title;
    probe.hidden = true;
    probeAt = null;
    go(0);
    schedule();
  }

  function transport() {
    const n = cur ? cur.op.frames.length : 0, i = cur ? cur.i : -1, end = !!cur && i === n - 1;
    for (const c of $$('[data-role="count"]', root)) c.textContent = cur ? `step ${i + 1} of ${n}` : '';
    for (const b of $$('[data-act="back"]', root)) b.disabled = !cur || i <= 0;
    for (const b of $$('[data-act="next"]', root)) b.disabled = !cur || (end && !auto);
    const [icon, word] = !cur ? ['▶', 'Play'] : end && !auto ? ['↺', 'Replay'] : paused ? ['▶', 'Play'] : ['⏸', 'Pause'];
    for (const b of $$('[data-act="play"]', root)) {
      b.disabled = !cur;
      b.textContent = b.hasAttribute('data-short') ? icon : `${icon} ${word}`;
      b.setAttribute('aria-label', word);
    }
  }

  // Autoplay: two transactions per block, each writing at most one slot, so a batch stays under half a memtable,
  // as Geth's 64 MiB buffer does against 256 MB memtables. Writes and transaction ends show only their last step.
  function* autoOps() {
    for (;;) {
      for (let t = 0; t < 2; t++) {
        if (Math.random() < 0.75) {
          const n = 1 + Math.floor(Math.random() * SLOTS);
          sel = n;
          yield [(s) => write(s, n), true];
        }
        yield [endTx, true];
      }
      yield [endBlock, false];
    }
  }
  function nextAuto() { if (auto) begin(...auto.next().value); }
  function setAuto(on) {
    auto = on ? autoOps() : null;
    $('[data-act="auto"]', root).setAttribute('aria-pressed', String(on));
    transport();
  }

  const last = () => cur && cur.i === cur.op.frames.length - 1;
  const actions = {
    read: () => begin((s) => read(s, sel)),
    write: () => begin((s) => write(s, sel)),
    endtx: () => begin(endTx),
    endblock: () => begin(endBlock),
    reset: () => { clearTimeout(timer); cur = null; paused = false; state = seed(); marks = new Map(); probe.hidden = true; probeAt = null; intro(); show(state, false); transport(); },
    fast: (b) => { fast = !fast; b.setAttribute('aria-pressed', String(fast)); },
    auto: () => {
      if (auto) { setAuto(false); return; }
      setAuto(true);
      paused = false;
      if (!cur || last()) nextAuto();
      else schedule();
    },
    play: () => {
      if (!cur) return;
      if (last() && !auto) { paused = false; go(0); schedule(); return; }
      paused = !paused;
      if (paused) clearTimeout(timer);
      else schedule();
      transport();
    },
    next: () => {
      if (!cur) return;
      paused = true;
      clearTimeout(timer);
      if (!last()) go(cur.i + 1);
      else if (auto) nextAuto();
      transport();
    },
    back: () => {
      if (!cur || cur.i === 0) return;
      paused = true;
      clearTimeout(timer);
      go(cur.i - 1);
    },
  };

  function intro() {
    logEl.innerHTML = `<li class="intro">
      <p><b>Pick a slot</b> in the contract’s storage, then <b>Read</b> or <b>Write</b> it. Each step lights up the structure it touches: green found the slot, grey didn’t, blue moved something.</p>
      <p><b>Pause</b>, <b>Back</b> and <b>Next</b> walk through it one step at a time. The ← and → keys do too.</p>
      <p>A block runs transactions one after another. <b>End transaction</b> keeps a transaction’s changes for its block. <b>End block</b> hashes the block and turns its changes into a diff layer. End a few blocks to watch a change sink toward disk.</p>
    </li>`;
    titleEl.textContent = 'How Geth stores one slot';
    sumEl.textContent = '';
    now.innerHTML = '<span>Pick a slot, then press Read or Write.</span>';
  }

  root.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (btn) {
      if (['read', 'write', 'endtx', 'endblock', 'reset'].includes(btn.dataset.act)) setAuto(false);
      actions[btn.dataset.act](btn);
      return;
    }
    const p = ev.target.closest('[data-pick]') ?? ev.target.closest('.ch[data-slot]');
    const n = p && +(p.dataset.pick ?? p.dataset.slot);
    if (n && n <= SLOTS) { sel = n; render(shown); }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest?.('input, select, textarea, [contenteditable]')) return;
    const r = root.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    if (ev.key === 'ArrowRight') { actions.next(); ev.preventDefault(); }
    else if (ev.key === 'ArrowLeft') { actions.back(); ev.preventDefault(); }
  });
  logEl.addEventListener('pointerover', (ev) => {
    const li = ev.target.closest('li[data-at]');
    for (const el of $$('.gs-focus', mach)) el.classList.remove('gs-focus');
    if (li) $(`[data-box="${li.dataset.at}"]`, mach)?.classList.add('gs-focus');
  });
  logEl.addEventListener('pointerleave', () => { for (const el of $$('.gs-focus', mach)) el.classList.remove('gs-focus'); });

  intro();
  show(state, false);
  transport();
}
