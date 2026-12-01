// Figure 02 runtime: the keys/where toggle swaps which line of each box carries the emphasis.
import { $$, fig, pressed } from './site.js';
import { register } from './ctrl.js';

const f = fig('copies');
if (f) {
  const btns = $$('[data-role="view"] .btn', f);
  f.dataset.view = 'keys';
  btns.forEach((b) => b.addEventListener('click', () => { pressed(btns, b.dataset.value); f.dataset.view = b.dataset.value; }));
  register('copies', { set: ({ view = 'keys' } = {}) => { pressed(btns, view); f.dataset.view = view; } });
}
