// Figure 03: where a read for one account stops in each client, by how long ago the key was written.
// Each column is a ladder, walked top down by the age slider. The first tier whose range covers the age answers.
import { read as model, order } from '../data/state.mjs';
import { allRefs } from '../../lib.mjs';
import { client, cites, esc, legend, name, sources } from './ui.mjs';

// The eight slider stops, in blocks since the key was last written.
const ages = [0, 1, 10, 60, 127, 128, 1000, 1000000];
const REL = { holds: 'newest', maybe: 'maybe', stops: 'not available' };
const attr = ([a, b]) => `${a}-${b === Infinity ? 'Inf' : b}`;
const words = ([a, b]) => (b === Infinity ? `${a}+` : a === b ? `${a}` : `${a} to ${b}`);
const short = (n) => (n >= 1e6 ? `${n / 1e6}M` : n >= 1000 ? `${n / 1000}k` : `${n}`);

const tier = (t, cls = '') => {
  const ranges = Object.keys(REL).filter((r) => t[r]);
  const attrs = ranges.map((r) => `data-${r}="${attr(t[r])}"`).join(' ');
  const pills = ranges.map((r) => `<span class="rng ${r}">${REL[r]} ${words(t[r])} blocks</span>`).join('');
  return `<div class="tier${t.kind ? ` k-${t.kind}` : ''}${cls}"${attrs ? ` ${attrs}` : ''}${t.alt ? ' data-alt' : ''}><b>${esc(t.k)}</b><span class="d">${esc(t.d)}</span>${pills ? `<span class="rngs">${pills}</span>` : ''}</div>`;
};

const col = (id) => { const c = model[id]; return `
    <div ${client(id, 'col')}>
      <div class="who"><i class="dot"></i>${name(id)}</div>
      <div class="ladder">${tier(c.entry, ' entry')}${c.layers.map((l) => tier(l)).join('')}</div>
      ${c.note ? `<div class="fn"><p>${esc(c.note.d)}</p>${sources([c.note.src], 'source')}</div>` : ''}
      <i class="tok" aria-hidden="true"></i>
    </div>`; };

export default function read() {
  const refs = cites(model).flatMap(allRefs);
  const kinds = legend([['mem', 'memory'], ['cache', 'cache'], ['disk', 'disk'], ['file', 'file'], ['hist', 'history'], ['entry', 'RPC entry']]);
  const states = legend([['hit', 'answers'], ['maybe', 'may answer'], ['stop', 'not available'], ['miss', 'checked, no hit'], ['skip', 'not checked']]);
  return `
<div class="fig-hd">
  <div class="t">Follow one read through the layers<small>eth_getBalance at the chain head. The slider sets how long ago the key was written.</small></div>
  <div class="controls">
    <span class="ctl-lbl">key age</span>
    <div class="slider">
      <input type="range" min="0" max="${ages.length - 1}" step="1" value="4" data-role="age" data-ages="${ages.join(',')}" aria-label="Blocks since the key was last written">
      <div class="ticks" aria-hidden="true">${ages.map((a) => `<span>${short(a)}</span>`).join('')}</div>
    </div>
    <output class="readout" data-role="out">written 127 blocks ago</output>
  </div>
</div>
<div class="fig-bd">
  <div class="bar">${kinds}${states}</div>
  <div class="ladders">${order.map(col).join('')}</div>
</div>
<div class="fig-ft">
  <p class="cap">The first layer that has the key wins. Dashed tiers only answer in some modes.</p>
  ${sources(cites(model), `Sources · ${refs.length}`)}
</div>`;
}
