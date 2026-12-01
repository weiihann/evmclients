// Figure 03 runtime: the age slider walks each ladder top down. The first tier whose range covers the age
// answers. Tiers above it were checked, tiers below are never asked. The token slides to the answering tier.
import { $, $$, fig } from './site.js';
import { register } from './ctrl.js';

const CLASS = { holds: 'hit', maybe: 'maybe', stops: 'stop' };
// "0-127" or "128-Inf" from data-holds, data-maybe or data-stops.
const covers = (tier, rel, age) => {
  const v = tier.dataset[rel];
  if (v === undefined) return false;
  const [a, b] = v.split('-');
  return age >= +a && age <= (b === 'Inf' ? Infinity : +b);
};

const f = fig('read');
if (f) {
  const range = $('[data-role="age"]', f), out = $('[data-role="out"]', f);
  const cols = $$('.col', f), ticks = $$('.ticks span', f);
  const ages = (range?.dataset.ages ?? '').split(',').map(Number);

  const place = () => {
    for (const col of cols) {
      const tok = $('.tok', col), at = $('.tier.hit, .tier.maybe, .tier.stop', col) ?? $('.tier.entry', col);
      if (tok && at) tok.style.top = `${at.offsetTop + at.offsetHeight / 2}px`;
    }
  };
  const render = (i) => {
    const age = ages[i];
    f.dataset.stop = i;
    const text = `written ${age.toLocaleString('en-US')} ${age === 1 ? 'block' : 'blocks'} ago`;
    if (out) out.textContent = text;
    range?.setAttribute('aria-valuetext', text);
    ticks.forEach((t, j) => t.classList.toggle('on', j === i));
    for (const col of cols) {
      const tiers = $$('.tier', col);
      let h = -1, st = '';
      tiers.forEach((t, j) => { if (h < 0) for (const r in CLASS) if (covers(t, r, age)) { h = j; st = CLASS[r]; } });
      tiers.forEach((t, j) => {
        t.classList.remove('hit', 'maybe', 'stop', 'miss', 'skip');
        t.classList.add(h < 0 ? (j ? 'skip' : 'miss') : j < h ? 'miss' : j > h ? 'skip' : st);
      });
      col.dataset.state = h < 0 ? 'none' : st;
    }
    place();
  };

  range?.addEventListener('input', () => render(+range.value));
  const ro = new ResizeObserver(place);
  cols.forEach((c) => ro.observe(c));
  render(+(range?.value ?? 4));
  requestAnimationFrame(() => f.classList.add('ready'));
  register('read', { set: ({ stop = 4 } = {}) => { if (range) range.value = stop; render(stop); } });
}
