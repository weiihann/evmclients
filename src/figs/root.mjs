// Figure 06: when each client hashes the state root, how the work splits across threads, and what the hasher reads.
// Three panels share one play button. Bars grow, cells light in a wave and inputs fade in, all through CSS transitions.
import { order, root as data } from '../data/state.mjs';
import { client, cites, esc, name, sources } from './ui.mjs';

const nm = (id) => `<span class="nm"><i class="dot"></i>${name(id)}</span>`;
const d = (text, src, extra = '') => `<div class="d">${extra}${esc(text)} ${sources([src], 'source')}</div>`;

// Time runs 0 to 100 percent. Execution is 0 to 60. Hashing follows it or overlaps it.
const when = order.map((id, i) => {
  const w = data.when[id], during = w.mode === 'during';
  return `<div class="row" ${client(id)} style="--i:${i}">${nm(id)}
    <div class="track" role="img" aria-label="${esc(`${name(id)} hashes ${during ? 'during' : 'after'} execution`)}">
      <span class="bar b-exec k-disk" style="--l:0;--w:60">execute</span>
      ${w.warm === 'none' ? '<span class="warm">none</span>' : `<span class="bar b-warm k-cache" style="--l:3;--w:57">${esc(w.warm)}</span>`}
      <span class="bar b-hash k-mem" style="--l:${during ? 8 : 60};--w:${during ? 62 : 32}">hash</span>
    </div>${d(w.d, w.src)}</div>`;
}).join('');

// One cell per unit a client can hash in parallel. Lit cells are its default split.
const split = order.map((id) => {
  const p = data.parallel[id];
  const cells = Array.from({ length: p.grid }, (_, c) => `<i class="cell${c < p.on ? ' on' : ''}" style="--c:${c}"></i>`).join('');
  return `<div class="row" ${client(id)}>${nm(id)}
    <div class="grid${p.grid > 16 ? ' big' : ''}" role="img" aria-label="${p.on} of ${p.grid} units lit">${cells}</div>
    ${d(p.unit, p.src, `<b>${p.on} of ${p.grid}</b> `)}</div>`;
}).join('');

// Two inputs feed the hasher. Changed leaves are read in full, untouched siblings only as hashes.
const inputs = order.map((id, i) => {
  const p = data.inputs[id];
  return `<div class="row" ${client(id)} style="--i:${i}">${nm(id)}
    <div class="feeds"><div class="box k-mem"><b>leaves</b>${esc(p.leaves)}</div><div class="box k-disk"><b>untouched siblings</b>${esc(p.siblings)}</div></div>
    <svg class="feed" viewBox="0 0 24 48" aria-hidden="true"><path class="ar" d="M0 24H21"/></svg>
    <div class="box hl" style="--s:1">hasher</div>
    <svg class="feed" viewBox="0 0 24 48" aria-hidden="true"><path class="ar" d="M0 24H21"/></svg>
    <div class="box out" style="--s:2">root</div>
    ${d(p.d, p.src)}</div>`;
}).join('');

export default function root() {
  const refs = [...new Set(cites(data))];
  return `
<div class="fig-hd">
  <div class="t">Hash only what changed, in parallel<small>When the root hash runs, how it splits across threads, and what the hasher reads.</small></div>
  <div class="controls">
    <span class="ctl-lbl">view</span>
    <div class="seg" data-role="panel">
      <button class="btn" data-value="when" aria-pressed="true">when</button>
      <button class="btn" data-value="split" aria-pressed="false">split</button>
      <button class="btn" data-value="inputs" aria-pressed="false">inputs</button>
    </div>
    <button class="btn" data-value="play">▶ play</button>
  </div>
</div>
<div class="fig-bd">
  <div class="panel" data-panel="when">
    <div class="axis"><span></span><div class="track ax" aria-hidden="true"><span class="a" style="left:0">block arrives</span><span class="a a60">execution ends</span><span class="a a92">root ready</span></div><span></span></div>
    ${when}
  </div>
  <div class="panel" data-panel="split">
    <div class="hd"><span></span><span>parallel units</span><span>how the work splits</span></div>
    ${split}
  </div>
  <div class="panel" data-panel="inputs">
    <svg class="defs" width="0" height="0" aria-hidden="true"><defs><marker id="ah-root" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs></svg>
    ${inputs}
  </div>
  <div class="callout"><b>Fallback</b>${esc(data.fallback.d)} ${sources([data.fallback.src], 'source')}</div>
</div>
<div class="fig-ft">
  <p class="cap" data-cap="when">Five clients hash after execution ends. Four of them load trie nodes during it. Reth and ethrex hash while execution runs.</p>
  <p class="cap" data-cap="split">Every client but Nimbus splits the root hash across threads by default. Reth splits two nibbles down into up to 256 subtries.</p>
  <p class="cap" data-cap="inputs">Geth, Nethermind and Besu read leaves from trie nodes. Erigon, Reth and ethrex read them from flat tables. Nimbus reads leaf vertices. Siblings arrive as hashes.</p>
  ${sources(refs, `Sources · ${refs.length}`)}
</div>`;
}
