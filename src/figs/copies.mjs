// Figure 02: the read copy and the proof copy of state per client, side by side with their keys.
// The read copy answers execution with one lookup. The proof copy holds what the hasher walks.
import { copies as model, order } from '../data/state.mjs';
import { allRefs } from '../../lib.mjs';
import { client, cites, esc, name, sources } from './ui.mjs';

// `full` is undefined for the read copy, true for a proof copy with every node, false for branches only.
const box = (kind, { key, where, full }) => {
  const badge = full === undefined ? '' : `<span class="badge${full ? '' : ' part'}">${full ? 'all nodes' : 'branches only'}</span>`;
  return `<div class="box k-${kind}"><code class="key">${esc(key)}</code>${badge}<span class="where">${esc(where)}</span></div>`;
};

const link = '<svg class="link" viewBox="0 0 24 24" role="img" aria-label="written together"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

const rows = order.map((id) => { const c = model[id]; return `
    <div ${client(id, 'row')}>
      <div class="who"><i class="dot"></i>${name(id)}</div>
      ${box('cache', c.read)}
      ${link}
      ${box('disk', c.proof)}
    </div>`; }).join('');

export default function copies() {
  const refs = cites(model).flatMap(allRefs);
  return `
<div class="fig-hd">
  <div class="t">Two copies, two keys<small>The same account, stored once for reading and once for proving.</small></div>
  <div class="controls">
    <span class="ctl-lbl">show</span>
    <div class="seg" data-role="view">
      <button class="btn" data-value="keys" aria-pressed="true">keys</button>
      <button class="btn" data-value="where" aria-pressed="false">where</button>
    </div>
  </div>
</div>
<div class="fig-bd">
  <div class="grid">
    <div class="hd"><span></span><span class="sw k-cache">read copy</span><span>written together</span><span class="sw k-disk">proof copy</span></div>
    ${rows}
  </div>
</div>
<div class="fig-ft">
  <p class="cap">Both copies are written in the same step. The hasher reads the proof copy. Everything else reads the read copy.</p>
  ${sources(cites(model), `Sources · ${refs.length}`)}
</div>`;
}
