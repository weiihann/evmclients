// The shape of one client's trace down the execution path. Copy to trace-<client>.mjs and fill it.
// Each stage has a `read` lane (the SLOAD path, outermost call first), a `write` lane (the SSTORE path),
// and `take`, one sentence on what this client does at this stage. A hop names the symbol, the file inside
// the client repo, a needle the build turns into a pinned line link, and a note of at most 14 words.
// The needle is the first line in the file that contains it, must be unique enough to land on the symbol,
// and must not contain | ]] # @ or a newline. A hop may set `repo` when the code lives in another pinned repo (Reth's
// EVM is `rethevm`). Run scripts/check-traces.mjs to see where every needle lands.

export default {
  id: 'geth',
  stages: {
    opcode: {
      read: [
        { sym: 'opSload', file: 'core/vm/instructions.go', needle: 'func opSload(', note: 'The interpreter asks the frame for a slot.' },
      ],
      write: [
        { sym: 'opSstore', file: 'core/vm/instructions.go', needle: 'func opSstore(', note: 'The interpreter hands the slot to the frame.' },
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
