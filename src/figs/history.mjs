// Figure 07: how far behind the head each client can still read state, on one log scale.
// A slider moves a marker across seven rows. Each row shows the tier that answers at that depth,
// whether that tier is on by default, and the note a retention flag adds. The runtime reads the
// tier ranges from data attributes, so the browser never imports the data model.
import { history as model, order } from '../data/state.mjs';
import { client, name, sources, cites, legend, esc } from './ui.mjs';

const DECADES = 7; // the scale runs from 1 to 10,000,000 blocks
const pct = (n) => Math.log10(Math.max(1, n)) / DECADES * 100;
const right = (hi) => (hi === Infinity ? 100 : pct(hi + 1)); // a tier ends where the next one begins
const hit = (tiers, k) => tiers.findIndex((t) => k >= t.range[0] && k <= t.range[1]);
const ticks = [[1, '1'], [128, '128'], [1000, '1k'], [64000, '64k'], [1000000, '1M']];

const row = (id) => {
  const c = model[id], i = hit(c.tiers, 1), t = c.tiers[i];
  const tiers = c.tiers.map((tr, j) => {
    const [lo, hi] = tr.range;
    const tag = tr.archive && (/opt-in/i.test(tr.k) ? 'opt-in' : 'archive');
    return `<span class="tier k-${tr.kind}${tr.archive ? ' arch' : ''}${tr.none ? ' none' : ''}${j === i ? ' hit' : ''}" data-lo="${lo}" data-hi="${hi === Infinity ? '' : hi}" data-k="${esc(tr.k)}" data-d="${esc(tr.d)}"${tr.none ? ' data-none="1"' : ''} style="width:${(right(hi) - pct(lo)).toFixed(2)}%" title="${esc(tr.d)}"><span class="tl">${esc(tr.k)}</span>${tag ? `<b class="tg">${tag}</b>` : ''}</span>`;
  }).join('');
  const r = c.retention;
  const rt = r ? `<div class="rt">${r.full ? `<span class="rng" style="width:${pct(r.full[1] + 1).toFixed(2)}%"><b>${esc(r.d.split(' ')[0])}</b></span>` : ''}<div class="rtn">${esc(r.d)}${sources([r.src], 'source')}</div></div>` : '';
  return `<div ${client(id, 'row')}>
  <div class="nm"><i class="dot"></i><b>${name(id)}</b><small>${esc(c.default)}</small></div>
  <div class="bc"><div class="bar">${tiers}</div>${rt}</div>
  <div class="hitc"><b data-role="k"${t.none ? ' class="err"' : ''}>${esc(t.k)}</b><span data-role="d">${esc(t.d)}</span></div>
</div>`;
};

export default function history() {
  const srcs = cites(model), n = srcs.reduce((a, s) => a + (s.match(/\[\[/g) || []).length, 0);
  return `
<div class="fig-hd">
  <div class="t">How far back each client can read state<small>Blocks behind the head on a log scale from 1 to 10 million. Move the slider to change the depth.</small></div>
  <div class="controls">
    <span class="ctl-lbl">how far back</span>
    <input type="range" min="0" max="100" step="1" value="0" data-role="k" aria-label="Blocks behind the head, on a log scale from 1 to 10 million">
    <output class="readout" data-role="out">1 block back</output>
  </div>
</div>
<div class="fig-bd">
  <div class="rows">
    <div class="row axr"><span></span><div class="ax">${ticks.map(([n, l]) => `<span class="tick" style="left:${pct(n).toFixed(2)}%">${l}</span>`).join('')}<span class="ax-l">blocks behind the head</span></div><span class="hd-r">at this depth</span></div>
    <div class="body">
      ${order.map(row).join('')}
      <i class="mark" data-role="mark" aria-hidden="true"></i>
    </div>
  </div>
</div>
<div class="fig-ft">
  <p class="cap">Each bar is one client's read path behind the head. The marker names the tier that answers at that depth. Dashed tiers need an archive or opt-in flag. Striped tiers do not serve state at all.</p>
  ${legend([['mem', 'memory'], ['hist', 'history'], ['arch', 'archive or opt-in'], ['none', 'not available']])}
  ${sources(srcs, `Sources · ${n}`)}
</div>`;
}
