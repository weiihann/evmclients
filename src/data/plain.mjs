// Reader-facing text on the site names things in the reader's words. A function, type or file name is a
// code name, and the reader meets it only in a tooltip or the Sources drawer. Product and protocol names
// that a reader does know are allowed.
const ALLOW = new Set(['RocksDB', 'Pebble', 'MDBX', 'EVM', 'RLP', 'SLOAD', 'SSTORE', 'REVERT', 'CALL', 'CREATE', 'SELFDESTRUCT', 'EIP-2929', 'EIP-2200', 'KiB', 'MiB', 'GiB']);

export function plainProblem(text) {
  if (!text) return 'is missing';
  for (const raw of text.split(/\s+/)) {
    const tok = raw.replace(/^\W+|\W+$/g, '');
    if (!tok || ALLOW.has(tok)) continue;
    if (/_|::|\(/.test(tok)) return `"${tok}" looks like code`;
    if (/[a-z][A-Z]/.test(tok)) return `"${tok}" looks like a code name`;
    if (/\.(rs|go|nim|cs|java|js|ts)$/.test(tok)) return `"${tok}" is a file name`;
  }
  return null;
}

export const KINDS = {
  evm: 'the interpreter',
  block: "this block's memory",
  journal: 'the undo record',
  cache: 'memory across blocks',
  db: 'the database',
  root: 'hashing the trie',
  layer: 'a fresh layer in memory',
  disk: 'the write to disk',
};

export function kindProblem(kind) {
  return kind in KINDS ? null : `"${kind}" is not a kind (${Object.keys(KINDS).join(', ')})`;
}
