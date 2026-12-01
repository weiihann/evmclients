// The State & Storage walk. One line per step, the figure on stage, and the state it is put in.
// `hold` is how long play waits on the step, in milliseconds, before the default.

const VITALIK = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

export const sections = [
  { title: 'Two copies', steps: [
    { fig: 'copies', state: { view: 'keys' }, say: 'Every client keeps state twice. A flat table answers reads. Trie data recomputes the root.' },
    { fig: 'copies', state: { view: 'where' }, say: 'The flat copy is one key per account. Hash the address, look it up, done.' },
  ] },
  { title: 'The trie', steps: [
    { fig: 'trie', state: { step: 1 }, say: 'Each account is encoded and hashed. The hash is a leaf. The hashes here are real keccak of a toy encoding.' },
    { fig: 'trie', state: { step: 2 }, say: 'Leaves hang under the first nibble of their key. Sixteen slots, four used.' },
    { fig: 'trie', state: { step: 3 }, say: 'Hash the branch. That is the state root every block header carries.' },
    { fig: 'trie', state: { step: 4 }, say: 'Pay Bob. His leaf, slot 3 and the root change. Nothing else does.' },
    { fig: 'trie', state: { step: 4, read: 'trie' }, say: 'Reading Alice through the trie fetches the root, then her leaf. One node per level.' },
    { fig: 'trie', state: { step: 4, read: 'flat' }, say: 'Reading Alice from the flat table is one lookup. That is why the second copy exists.' },
  ] },
  { title: 'A read', steps: [
    { fig: 'read', state: { stop: 0 }, say: 'eth_getBalance at the head. The account was written in this block. Memory answers.' },
    { fig: 'read', state: { stop: 4 }, say: 'Written 127 blocks ago. Still inside the memory window of four clients.' },
    { fig: 'read', state: { stop: 5 }, say: 'Written 128 blocks ago. The window closes. Nimbus answers not available.' },
    { fig: 'read', state: { stop: 7 }, say: 'Written a million blocks ago. Disk, or Erigon\'s frozen files.' },
  ] },
  { title: 'A write', steps: [
    { fig: 'write', state: { head: 1 }, say: 'Import one block. Every client holds it in memory first.' },
    { fig: 'write', state: { head: 128 }, say: '128 blocks later, four clients still hold all of it in memory.' },
    { fig: 'write', state: { head: 129 }, say: 'Block 129. Geth, Nethermind, ethrex and Nimbus move their oldest layer down.' },
    { fig: 'write', state: { head: 300 }, say: '300 blocks. Reth persisted 46 at a time. Geth\'s buffer flushed once.' },
    { fig: 'write', state: { head: 300, crashed: true }, say: 'Crash. What memory held is gone. Each client restarts from its disk tip.', hold: 7000 },
  ] },
  { title: 'Keys', steps: [
    { fig: 'keys', state: { addr: VITALIK, mode: 'account' }, say: 'The same address, seven keys. Five clients hash it. Erigon keeps it plain. Nimbus keeps no flat key.' },
    { fig: 'keys', state: { addr: VITALIK, mode: 'slot' }, say: 'A storage slot adds keccak(slot). Nethermind splits the address hash around it.' },
  ] },
  { title: 'The root', steps: [
    { fig: 'root', state: { panel: 'when' }, say: 'Reth and ethrex hash while the block executes. The other five hash after.' },
    { fig: 'root', state: { panel: 'split' }, say: 'Five clients split the work at the root\'s 16 children, Reth two nibbles down. Nimbus hashes on one thread by default. Lit cells are illustrative.' },
    { fig: 'root', state: { panel: 'inputs' }, say: 'Geth, Nethermind and Besu read leaves from the trie. Erigon and Reth read flat state.' },
  ] },
  { title: 'Old state', steps: [
    { fig: 'history', state: { v: 0 }, say: 'Read state one block back. Four clients answer from memory. Three from history.' },
    { fig: 'history', state: { v: 31 }, say: '148 blocks back. ethrex and Nimbus are out.' },
    { fig: 'history', state: { v: 100 }, say: 'Ten million blocks back. Only archive tiers answer.' },
  ] },
  { title: 'Decisions', steps: [
    { fig: 'bets', state: {}, say: 'Strip the details and each client made five calls. Here they are side by side.' },
  ] },
];
