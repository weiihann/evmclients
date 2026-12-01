// The toy world of the trie figure: four accounts whose keccak(address) starts with a distinct nibble.
// Shared by the build (first paint) and the browser (every later step).
import { keccak256, hexToBytes, utf8 } from './keccak.js';

export const demo = [
  { id: 'alice', name: 'Alice', addr: '0x0000000000000000000000000000000000000004', bal: 100 },
  { id: 'bob', name: 'Bob', addr: '0x0000000000000000000000000000000000000018', bal: 50 },
  { id: 'vault', name: 'Vault', addr: '0x0000000000000000000000000000000000000011', bal: 0, sub: 'contract · slot 0 = 42' },
  { id: 'dave', name: 'Dave', addr: '0x0000000000000000000000000000000000000023', bal: 7 },
];
export const keyHash = (addr) => keccak256(hexToBytes(addr));
export const nibbleOf = (addr) => keyHash(addr)[0] >> 4;
export const keyHex = (addr) => [...keyHash(addr).slice(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const leafHash = (id, bal) => keccak256(utf8(`account ${id} balance ${bal}`));
// A branch node commits to its 16 slots; an empty slot is 32 zero bytes.
export const branchHash = (slots) => keccak256(new Uint8Array(slots.flatMap((s) => [...s])));
export const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
