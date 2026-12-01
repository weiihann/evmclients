// Figure 01: a four-account Merkle Patricia Trie, built step by step, with real keccak-256 hashes.
// Step 1 encodes the leaves, 2 fills the root's 16 slots, 3 hashes the branch into the header,
// 4 pays Bob and re-hashes his path. A read toggle compares the trie walk with one flat lookup.
import { demo, nibbleOf, keyHex, leafHash, branchHash, hex } from '../assets/trie-demo.js';
import { sources } from './ui.mjs';

const leaves = demo.map((a) => ({ ...a, nib: nibbleOf(a.addr), key: keyHex(a.addr), h: hex(leafHash(a.id, a.bal)).slice(0, 6) }));
const slots = Array.from({ length: 16 }, (_, i) => { const l = leaves.find((x) => x.nib === i); return l ? leafHash(l.id, l.bal) : new Uint8Array(32); });
const root = hex(branchHash(slots)).slice(0, 8);
const cellX = (i) => 280 + i * 25;
const leafX = [30, 265, 500, 735];

export default function trie() {
  const cells = Array.from({ length: 16 }, (_, i) => {
    const l = leaves.find((x) => x.nib === i);
    return `<g class="cell" data-cell="${i.toString(16)}"><rect x="${cellX(i)}" y="148" width="24" height="24" rx="5"/><text class="h" x="${cellX(i) + 12}" y="164" text-anchor="middle">${l ? l.h.slice(0, 2) : ''}</text><text class="n" x="${cellX(i) + 12}" y="186" text-anchor="middle">${i.toString(16)}</text></g>`;
  }).join('');
  const leafBoxes = leaves.map((l, i) => `
    <g class="leaf" data-leaf="${l.id}">
      <rect class="bx" x="${leafX[i]}" y="320" width="200" height="100" rx="12"/>
      <text x="${leafX[i] + 14}" y="346" font-weight="600" font-size="14">${l.name}</text>
      <text class="s" x="${leafX[i] + 14}" y="365">${l.addr.slice(0, 6)}…${l.addr.slice(-4)}</text>
      <text data-role="bal" x="${leafX[i] + 14}" y="387" font-size="12">${l.sub ?? `balance ${l.bal}`}</text>
      <text class="s hash" x="${leafX[i] + 14}" y="409">leaf 0x${l.h}…</text>
    </g>`).join('');
  const links = leaves.map((l, i) => `<path class="link" data-link="${l.id}" d="M${cellX(l.nib) + 12} 194 V 258 H ${leafX[i] + 100} V 316"/>`).join('');
  const rows = leaves.map((l) => `<div class="flat-r" data-row="${l.id}"><code>${l.key}…</code><b>${l.name}</b><span>${l.sub ? 'slot 0 = 42' : l.bal}</span></div>`).join('');

  return `
<div class="fig-hd">
  <div class="t">Build the root, then change one account<small>Hashes are real keccak-256 of a simplified encoding. Keys are shortened to one nibble.</small></div>
  <div class="controls">
    <span class="ctl-lbl">step</span>
    <div class="seg" data-role="steps">
      <button class="btn" data-value="1" aria-pressed="true">1 encode</button>
      <button class="btn" data-value="2" aria-pressed="false">2 branch</button>
      <button class="btn" data-value="3" aria-pressed="false">3 root</button>
      <button class="btn" data-value="4" aria-pressed="false">4 pay Bob</button>
    </div>
    <span class="ctl-lbl">read Alice</span>
    <div class="seg" data-role="read">
      <button class="btn" data-value="none" aria-pressed="true">off</button>
      <button class="btn" data-value="trie" aria-pressed="false">trie walk</button>
      <button class="btn" data-value="flat" aria-pressed="false">flat lookup</button>
    </div>
    <output class="readout" data-role="out">4 leaves hashed</output>
  </div>
</div>
<div class="fig-bd">
  <svg class="trie" viewBox="0 0 960 436" role="img" aria-label="Four accounts under a 16-slot branch node whose hash is the state root">
    <defs><marker id="ah-trie" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>
    <g class="hdr">
      <rect class="bx hl" x="300" y="12" width="360" height="64" rx="12"/>
      <text class="s" x="322" y="38">block header</text>
      <text class="s" x="322" y="62">state root</text>
      <text class="rootv" data-role="root" x="638" y="52" text-anchor="end">0x${root}…</text>
    </g>
    <path class="ar" d="M480 126 V 80" style="marker-end:url(#ah-trie)"/>
    <text class="s" x="280" y="118">root: a branch node with 16 slots, one per first nibble</text>
    <g class="rootnode">
      <rect class="bx" x="280" y="126" width="400" height="68" rx="12"/>
      ${cells}
    </g>
    <g class="links">${links}</g>
    <text class="s" x="30" y="240">accounts, keyed by keccak(address)</text>
    ${leafBoxes}
  </svg>
  <div class="flat">
    <div class="flat-t">the flat copy <span>key → value, one lookup each</span></div>
    <div class="flat-grid">${rows}</div>
  </div>
</div>
<div class="fig-ft">
  <p class="cap" data-role="cap"></p>
  ${sources(['[[geth:trie/trie.go@h := newHasher(t.unhashed >= 100)|trie.go]]', '[[reth:crates/trie/sparse/src/arena/mod.rs@/// Nodes are lazily revealed from proof data via [`SparseTrie::reveal_nodes`]. Each node is|reveal_nodes]]'], 'How clients hash the trie')}
</div>`;
}
