// Figure 05: the database key each client derives from one address or one storage slot, drawn to scale in bytes.
// Hashed parts carry the first two bytes of the real keccak-256, so a new address changes every hashed key at once.
import { keccak256, hexToBytes, bytesToHex } from '../assets/keccak.js';
import { order, keys as layouts, keyParts } from '../data/state.mjs';
import { client, cites, esc, legend, name, sources } from './ui.mjs';

const PRESETS = {
  vitalik: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
  weth: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  burn: '0x000000000000000000000000000000000000dEaD',
};
const KIND_CLASS = { prefix: 'prefix', addrhash: 'cache', addr: 'file', slothash: 'mem', slot: 'mem', path: 'hist' };
const head = (hex) => `${hex.slice(0, 2)} ${hex.slice(2, 4)} …`;

export default function keys() {
  const addr = PRESETS.vitalik;
  const addrHash = bytesToHex(keccak256(hexToBytes(addr.slice(2))));
  const live = { addrhash: head(addrHash), addr: head(addr.slice(2)), slothash: head(bytesToHex(keccak256(new Uint8Array(32)))), slot: head('00'.repeat(32)) };
  // A part with its own label shows that. Otherwise a hashed or plain part shows its live bytes.
  const part = (p) => {
    const bytes = p.label ? null : live[p.kind];
    return `<span class="pt" data-kind="${p.kind}"${bytes ? ' data-live="1" data-role="bytes"' : ''} style="flex:${p.bytes}" title="${esc(keyParts[p.kind])} · ${p.bytes} B">${esc(bytes ?? p.label ?? keyParts[p.kind])}</span>`;
  };
  const row = (id, i, r) => `<div class="row" data-row="${id}-${i}">
    <span class="rn">${esc(r.name)}</span>
    <div class="strip">${r.parts.map(part).join('')}</div>
    <span class="tot" data-role="total">${r.parts.reduce((s, p) => s + p.bytes, 0)} B</span>
    ${sources([r.src], 'source')}${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
  </div>`;
  const block = (id) => `<section class="blk" ${client(id)}>
    <div class="nm"><i class="dot"></i>${name(id)}</div>
    <div class="rows">${layouts[id].map((r, i) => row(id, i, r)).join('')}</div>
  </section>`;
  const refs = [...new Set(cites(layouts))];
  return `
<div class="fig-hd">
  <div class="t">The same account, seven keys<small>Segment width is bytes. Hashed parts show the first two bytes of the real hash.</small></div>
  <div class="controls">
    <span class="ctl-lbl">address</span>
    <div class="seg" data-role="preset">${Object.entries(PRESETS).map(([k, a]) => `<button class="btn" data-value="${k}" data-addr="${a}" aria-pressed="${k === 'vitalik'}">${k}</button>`).join('')}</div>
    <input class="addr" type="text" data-role="addr" value="${addr}" aria-label="Address, 40 hex characters" spellcheck="false" autocomplete="off" autocapitalize="off">
    <span class="ctl-lbl">keys</span>
    <div class="seg" data-role="mode">
      <button class="btn" data-value="account" aria-pressed="true">account</button>
      <button class="btn" data-value="slot" aria-pressed="false">storage slot</button>
    </div>
    <output class="readout" data-role="out">addr hash ${addrHash.slice(0, 8)}…</output>
  </div>
</div>
<div class="fig-bd">
  ${legend(Object.entries(keyParts).map(([k, t]) => [KIND_CLASS[k], t]))}
  <div class="keys">${order.map(block).join('')}</div>
</div>
<div class="fig-ft">
  <p class="cap" data-cap="account">Geth, Nethermind, Besu, Reth and ethrex hash the address into the key. Erigon stores it plain. Nimbus keys trie vertices by ID.</p>
  <p class="cap" data-cap="slot">Only storage rows carry a slot. Geth, Nethermind, Besu and Reth hash it. Erigon stores it plain.</p>
  ${sources(refs, `Sources · ${refs.length}`)}
</div>`;
}
