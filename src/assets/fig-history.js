// Figure 07 runtime: the slider moves the marker along the log scale and re-labels each row's hit tier.
import { $, $$, fig } from './site.js';
import { register } from './ctrl.js';

const f = fig('history');
if (f) {
  const input = $('[data-role="k"]', f), out = $('[data-role="out"]', f);
  const rows = $$('.row[data-client]', f).map((r) => ({ k: $('[data-role="k"]', r), d: $('[data-role="d"]', r), tiers: $$('.tier', r) }));
  const render = (v) => {
    const n = Math.round(10 ** (v / 100 * 7));
    f.style.setProperty('--p', Math.log10(Math.max(1, n)) / 7 * 100);
    f.dataset.k = n;
    if (out) out.textContent = `${n.toLocaleString('en-US')} ${n === 1 ? 'block' : 'blocks'} back`;
    for (const r of rows) {
      const i = r.tiers.findIndex((t) => n >= +t.dataset.lo && n <= (t.dataset.hi === '' ? Infinity : +t.dataset.hi));
      r.tiers.forEach((t, j) => t.classList.toggle('hit', j === i));
      const t = r.tiers[i];
      if (!t) continue;
      if (r.k) { r.k.textContent = t.dataset.k; r.k.classList.toggle('err', t.dataset.none === '1'); }
      if (r.d) r.d.textContent = t.dataset.d;
    }
  };
  input?.addEventListener('input', () => render(+input.value));
  register('history', { set: ({ v = 0 } = {}) => { if (input) input.value = v; render(v); } });
}
