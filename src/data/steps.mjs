// The State & Storage walk: two opcodes, seven stops, two clients at a time. One line per step, the
// state the figure is put in, and `hold`, how long play waits before the default.
// A step is one stop on the path, read (SLOAD) or write (SSTORE), or the whole map.

export const sections = [
  { title: 'The path', steps: [
    { fig: 'path', state: { view: 'map', title: 'The common path', q: 'SLOAD walks the first four stops. SSTORE walks the first two, then the last three. Click a column to open it.' }, say: 'Two opcodes touch storage. SLOAD reads a slot, SSTORE writes one. Every client walks the same seven stops between the opcode and the disk. Pick two.' },
  ] },
  { title: 'A read', steps: [
    { fig: 'path', state: { view: 'stop', stage: 'opcode', lane: 'read' }, say: 'SLOAD. One handler, one call into this block\'s state. The interpreter never talks to the database.' },
    { fig: 'path', state: { view: 'stop', stage: 'block', lane: 'read' }, say: 'Touched earlier in this block? The block\'s own map answers. No cache, no disk.' },
    { fig: 'path', state: { view: 'stop', stage: 'cache', lane: 'read' }, say: 'Not in this block. The memory that outlives the block is asked next. Most reads stop here.' },
    { fig: 'path', state: { view: 'stop', stage: 'db', lane: 'read' }, say: 'Nothing in memory. One lookup in the store, under a key built from the address and the slot.' },
  ] },
  { title: 'A write', steps: [
    { fig: 'path', state: { view: 'stop', stage: 'opcode', lane: 'write' }, say: 'SSTORE. Same door as SLOAD, after the gas rules. The current and original values decide the refund.' },
    { fig: 'path', state: { view: 'stop', stage: 'block', lane: 'write' }, say: 'The write lands in the block\'s map and the journal records what it replaced. Nothing leaves memory.' },
    { fig: 'path', state: { view: 'stop', stage: 'block', lane: 'write', kick: 'revert · REVERT' }, say: 'REVERT. The journal replays backwards to the transaction\'s snapshot. The slot is what it was.', hold: 6000 },
  ] },
  { title: 'End of block', steps: [
    { fig: 'path', state: { view: 'stop', stage: 'root', lane: 'write' }, say: 'Block done. The touched storage tries update, then the account trie above them. The header must match the hash.' },
    { fig: 'path', state: { view: 'stop', stage: 'commit', lane: 'write' }, say: 'The root matched. The block\'s state becomes a recent layer that the next blocks read through.' },
  ] },
  { title: 'Later', steps: [
    { fig: 'path', state: { view: 'stop', stage: 'flush', lane: 'write' }, say: 'Later, a trigger folds the recent layers into one durable write.' },
  ] },
  { title: 'Differences', steps: [
    { fig: 'path', state: { view: 'map', title: 'Where they differ', q: 'Same seven stops. The lit columns are where the two clients made a different call.', lit: ['cache', 'db', 'root', 'commit', 'flush'] }, say: 'Strip the names and the two clients made the same walk. The lit columns are where they made a different call.' },
  ] },
];
