// The shape of one client's trace down the execution path. Copy to trace-<client>.mjs and fill it.
// Each stage has a `read` lane (the SLOAD path, outermost call first), a `write` lane (the SSTORE path),
// and `take`, one sentence of at most 25 words on what this client does at this stage, in the reader's
// words. A hop is one place the value stops
// or one thing that happens to it:
//   kind    evm | block | journal | cache | db | root | layer | disk (the colour of its box)
//   label   2 to 5 words naming the place or the action, in the reader's words; cards read top down,
//           the read lane outermost call first
//   note    at most 14 words on what happens to the value here, in the reader's words
//   sym     the function or method as written in the source; shown only in the Sources drawer
//   file    the path inside the client repo
//   needle  a substring of the one line where `sym` sits; the first line containing it must be that
//           line, and it must not contain | ]] # @ or a newline. Add `repo: 'rethevm'` for Reth's EVM.
// `label` and `note` carry no function, type or file names; `node scripts/check-traces.mjs` enforces it
// and prints every hop as `[kind] label — note` next to the line it lands on.

export default {
  id: 'geth',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Reads the slot number and asks this block for its value.', sym: 'opSload', file: 'core/vm/instructions.go', needle: 'func opSload(' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Reads the slot number and the new value, checks gas, then writes.', sym: 'opSstore', file: 'core/vm/instructions.go', needle: 'func opSstore(' },
      ],
      take: 'Both opcodes go through the same frame object into the block state.',
    },
    block: { read: [], write: [], take: '' },
    cache: { read: [], write: [], take: '' },
    db: { read: [], write: [], take: '' },
    root: { read: [], write: [], take: '' },
    commit: { read: [], write: [], take: '' },
    flush: { read: [], write: [], take: '' },
  },
};
