// Path figure runtime: keeps the chosen pair, puts a step's view, stage and lane on stage, and marks
// how far each lane has travelled in the pipeline. The pair lives here; deck.js mirrors it into the URL.
import { $, $$ } from './site.js';
import { register } from './ctrl.js';

const fig = $('[data-fig="path"]');
if (fig) {
  const meta = JSON.parse($('[data-role="meta"]', fig).textContent);
  const byId = Object.fromEntries(meta.map((s) => [s.id, s]));
  const stops = $$('.pipe li', fig), chains = $$('[data-stage] .chain', fig), labels = $$('[data-role="label"]', fig);
  const selA = $('[data-pick="A"]', fig), selB = $('[data-pick="B"]', fig);
  const cols = $('[data-role="cols"]', fig), pipe = $('[data-role="pipe"]', fig);
  const kick = $('[data-role="kick"]', fig), title = $('[data-role="title"]', fig), q = $('[data-role="q"]', fig);
  const verdict = $('.verdict', fig);
  let pair = ['geth', 'reth'];

  const place = () => {
    const [a, b] = pair;
    selA.value = a; selB.value = b;
    selA.className = `c-${a}`; selB.className = `c-${b}`;
    chains.forEach((el) => {
      const on = pair.includes(el.dataset.client);
      el.hidden = !on;
      if (!on) return;
      const r = pair.indexOf(el.dataset.client) + 2;
      el.style.order = r; el.style.setProperty('--row', r);
    });
    labels.forEach((el) => { el.hidden = !pair.includes(el.dataset.client); if (!el.hidden) el.style.setProperty('--row', pair.indexOf(el.dataset.client) + 2); });
    fig.dispatchEvent(new CustomEvent('pair', { bubbles: true }));
  };
  const pick = (side, id) => {
    if (side === 'A' && id === pair[1]) pair = [id, pair[0]]; else if (side === 'B' && id === pair[0]) pair = [pair[1], id]; else pair[side === 'A' ? 0 : 1] = id;
    place();
  };
  selA.addEventListener('change', () => pick('A', selA.value));
  selB.addEventListener('change', () => pick('B', selB.value));

  register('path', {
    pair: () => pair,
    setPair: (a, b) => { pair = [a, b]; place(); },
    set(st) {
      const i = st.view === 'map' ? -1 : meta.findIndex((s) => s.id === st.stage);
      const s = byId[st.stage];
      fig.dataset.view = st.view; fig.dataset.lane = st.lane ?? '';
      const lane = i < 0 ? '' : st.lane;
      pipe.style.setProperty('--pr', lane === 'read' ? (Math.min(i, 3) + 0.5) / meta.length : 0);
      pipe.style.setProperty('--pw', lane === 'write' ? (i + 0.5) / meta.length : 0);
      pipe.toggleAttribute('data-dim', i >= 0);
      stops.forEach((el, k) => {
        el.classList.toggle('on', k === i);
        el.classList.toggle('lit', i < 0 && (st.lit ?? []).includes(el.dataset.stop));
      });
      $$('[data-stage]', fig).forEach((el) => { el.dataset.on = i >= 0 && el.dataset.stage === st.stage; });
      fig.toggleAttribute('data-dim', i < 0 && !!st.lit);
      chains.forEach((el) => el.classList.toggle('lit', i < 0 && (st.lit ?? []).includes(el.dataset.stage)));
      $$('.grp-hd', fig).forEach((el) => el.toggleAttribute('data-lit', i < 0 && (st.lit ?? []).includes(el.dataset.go)));
      kick.dataset.lane = st.lane ?? '';
      kick.textContent = st.kick ?? (i < 0 ? 'the whole path' : `stop ${i + 1} of ${meta.length} · ${st.lane === 'write' ? 'a write, SSTORE' : 'a read, SLOAD'}`);
      title.textContent = st.title ?? (i < 0 ? 'The common path' : s.title);
      q.textContent = st.q ?? (i < 0 ? '' : s.q);
      verdict.hidden = i < 0;
      if (i >= 0) { $('.same span', verdict).textContent = s.same; $('.vary span', verdict).textContent = s.vary; }
      cols.scrollTop = 0;
    },
  });
  place();
}
