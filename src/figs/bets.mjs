// Figure 08: the five decisions every client made differently, as a grid of labeled cells.
// Each cell draws its own label (a window bar, engine dots, a key or proof badge) and carries the
// full label in title. Citations sit in one drawer under the grid, never inline.
import { bets as model, order } from '../data/state.mjs';
import { client, name, sources, cites, esc } from './ui.mjs';

const Q = { window: 'How long in memory?', engines: 'How many engines?', keys: 'Hashed or plain?', proof: 'What is kept for the root?', history: 'How is old state served?' };
const KIND = { hashed: 'cache', plain: 'file', none: 'hist' };
const pct = (n) => (n / 128 * 100).toFixed(1);

// How each axis turns its label into a drawing plus text.
const draw = {
  window: (l) => {
    const r = l.match(/(\d+)\s+to\s+(\d+)/), n = +l.match(/\d+/)[0];
    const [from, to] = r ? [+r[1], +r[2]] : [0, n];
    return `<div class="wbar">${to ? `<i style="left:${pct(from)}%;width:${pct(to - from)}%"></i>` : ''}</div><span>${esc(l)}</span>`;
  },
  engines: (l) => `<div class="engs">${l.split('+').map((p) => `<i class="k-${/file|freezer/i.test(p) ? 'disk' : 'cache'}"></i>`).join('')}</div><span>${esc(l)}</span>`,
  keys: (l) => { const [h, ...rest] = l.split(', '); return `<span class="bdg k-${KIND[h] ?? 'hist'}">${esc(h)}</span>${rest.length ? `<span>${esc(rest.join(', '))}</span>` : ''}`; },
  proof: (l) => `<span class="bdg k-${/^full/.test(l) ? 'disk' : 'hist'}">${esc(l.replace(/ only$/, ''))}</span>`,
  history: (l) => `<span>${esc(l)}</span>`,
};

const head = `<div class="row hd"><div class="nm"></div>${model.axes.map((a) => `<button class="hd-b" data-axis="${a}" data-value="${a}" aria-pressed="false"><small>${a}</small>${Q[a]}</button>`).join('')}</div>`;
const row = (id) => `<div ${client(id, 'row')}><div class="nm"><i class="dot"></i>${name(id)}</div>${model.axes.map((a) => { const [l] = model.cells[id][a]; return `<div class="cell" data-axis="${a}" title="${esc(l)}">${draw[a](l)}</div>`; }).join('')}</div>`;

export default function bets() {
  const srcs = cites(model), n = srcs.reduce((a, s) => a + (s.match(/\[\[/g) || []).length, 0);
  return `
<div class="fig-hd">
  <div class="t">Seven designs, five decisions<small>Click a question to light its column. The source for every cell sits in the drawer below.</small></div>
</div>
<div class="fig-bd"><div class="grid">${head}${order.map(row).join('')}</div></div>
<div class="fig-ft">
  <p class="cap">Hashed keys and a full trie are the majority. Erigon, Reth and ethrex keep less than the full trie for the root. Hover a cell to read its full label.</p>
  ${sources(srcs, `Sources · ${n}`)}
</div>`;
}
