// keccak-256 (the Ethereum hash, original Keccak padding), dependency-free.
// Lanes are BigInt. Slow by hash-library standards and fine for the handful of hashes a figure shows.

const RC = [1n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n];
// Rotation offsets r[x][y].
const ROT = [[0, 36, 3, 41, 18], [1, 44, 10, 45, 2], [62, 6, 43, 15, 61], [28, 55, 25, 21, 56], [27, 20, 39, 8, 14]];
const M = (1n << 64n) - 1n;
const rotl = (v, n) => n ? ((v << BigInt(n)) | (v >> BigInt(64 - n))) & M : v;

function keccakF(A) {
  for (let rc = 0; rc < 24; rc++) {
    const C = [], D = [], B = new Array(25);
    for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
    for (let x = 0; x < 5; x++) D[x] = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x + 5 * y] ^= D[x];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(A[x + 5 * y], ROT[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x + 5 * y] = B[x + 5 * y] ^ (~B[(x + 1) % 5 + 5 * y] & B[(x + 2) % 5 + 5 * y]);
    A[0] ^= RC[rc];
  }
}

export function keccak256(bytes) {
  const rate = 136, n = Math.ceil((bytes.length + 1) / rate), padded = new Uint8Array(n * rate);
  padded.set(bytes);
  padded[bytes.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const A = new Array(25).fill(0n);
  for (let b = 0; b < n; b++) {
    for (let l = 0; l < rate / 8; l++) {
      let v = 0n;
      for (let i = 7; i >= 0; i--) v = (v << 8n) | BigInt(padded[b * rate + l * 8 + i]);
      A[l] ^= v;
    }
    keccakF(A);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) out[i * 8 + j] = Number((A[i] >> BigInt(8 * j)) & 0xffn);
  return out;
}

export const hexToBytes = (h) => { const s = h.replace(/^0x/, ''); const p = s.padStart(s.length + (s.length % 2), '0'); return Uint8Array.from({ length: p.length / 2 }, (_, i) => parseInt(p.slice(2 * i, 2 * i + 2), 16)); };
export const bytesToHex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
export const utf8 = (s) => new TextEncoder().encode(s);
