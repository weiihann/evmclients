// The rule engine of the write figure. Memory, the write buffer and disk each hold a contiguous
// run of blocks, so one client's machine is a few counts. Pure: no DOM, so node can test it.
// `sim` is a client's `sim` object from src/data/state.mjs.

export const init = () => ({ head: 0, mem: 0, buf: 0, disk: 0, batches: 0, mib: 0, crashed: false });

// A block persists once it is both `finality` and `depth` blocks behind the head.
export const persistDepth = (sim) => Math.max(sim.depth, sim.finality ?? 0);

// Import n blocks under the client's rule. Every block lands in memory first. Then the rule
// decides how many of the oldest blocks leave it on this import. Geth's rule feeds them into a
// write buffer that reaches disk as one batch once it holds `buffer` MiB. Returns what moved as
// inclusive block ranges, or null while crashed.
export function step(s, sim, n = 1) {
  if (s.crashed) return null;
  const ev = { n, out: null, toDisk: null, batches: 0 };
  const depth = persistDepth(sim);
  // The newest `keep` blocks stay in memory: `keep` for the threshold rule, the window itself otherwise.
  const keep = sim.rule === 'threshold' ? sim.keep : depth;
  for (let i = 0; i < n; i++) {
    s.head++; s.mem++;
    let leave = 0;
    if (sim.rule === 'fcu') leave = s.mem - 1;
    else if (s.mem > depth) leave = s.mem - keep;
    if (!leave) continue;
    const lo = s.head - s.mem + 1;
    s.mem -= leave;
    ev.out = [ev.out ? ev.out[0] : lo, lo + leave - 1];
    if (!sim.buffer) { s.disk += leave; ev.toDisk = ev.out; continue; }
    s.buf += leave; s.mib += leave * sim.perBlock;
    if (s.mib + 1e-9 < sim.buffer) continue;
    ev.toDisk = [ev.toDisk ? ev.toDisk[0] : s.head - s.mem - s.buf + 1, s.head - s.mem];
    s.disk += s.buf; s.buf = 0; s.mib = 0; s.batches++; ev.batches++;
  }
  return ev;
}

// The process dies. Memory and the write buffer are gone. Imports stay blocked until reset.
export function crash(s) {
  const lost = s.mem + s.buf;
  const ev = { lost, out: lost ? [s.head - lost + 1, s.head] : null };
  s.mem = 0; s.buf = 0; s.mib = 0; s.crashed = true;
  return ev;
}

// Where block b lives right now: '' before import, then mem, buffer or disk, or lost after a crash.
// Disk is always the run of blocks 1..disk, so after a crash everything above block `disk` is lost.
export function stage(s, b) {
  if (b < 1) return '';
  if (s.crashed) return b > s.disk ? 'lost' : 'disk';
  return b > s.head - s.mem ? 'mem' : b > s.head - s.mem - s.buf ? 'buffer' : 'disk';
}
