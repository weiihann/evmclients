// Figure 08 runtime: a header button lights its column, so one decision can be read across all clients.
import { $, $$, fig, pressed } from './site.js';
import { register } from './ctrl.js';

const f = fig('bets');
if (f) {
  const heads = $$('.hd-b', f), cells = $$('[data-axis]', f);
  heads.forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    pressed(heads, on ? b.dataset.value : '');
    b.classList.toggle('on', on);
    cells.forEach((c) => c.classList.toggle('on', on && c.dataset.axis === b.dataset.axis));
  }));
  register('bets', { set: ({ axis } = {}) => { pressed(heads, axis ?? ''); heads.forEach((b) => b.classList.toggle('on', b.dataset.value === axis)); cells.forEach((c) => c.classList.toggle('on', !!axis && c.dataset.axis === axis)); } });
}
