import { $, $$ } from './site.js';
import { register } from './ctrl.js';

const fig = $('[data-fig="path"]');
if (fig) {
  const { stages: meta, kinds } = JSON.parse($('[data-role="meta"]', fig).textContent);
  const byId = Object.fromEntries(meta.map((s) => [s.id, s]));
  const stops = $$('.pipe li', fig), chains = $$('[data-stage] .chain', fig), labels = $$('[data-role="label"]', fig);
  const selA = $('[data-pick="A"]', fig), selB = $('[data-pick="B"]', fig);
  const cols = $('[data-role="cols"]', fig), pipe = $('[data-role="pipe"]', fig), legend = $('[data-role="legend"]', fig);
  const title = $('[data-role="title"]', fig), q = $('[data-role="q"]', fig);
  const verdict = $('.verdict', fig), flow = $('[data-role="flow"]', fig);
  const sources = $('[data-role="sources"]', fig), drawer = $('[data-role="drawer"]', fig);
  sources.addEventListener('click', () => { const open = drawer.hidden; drawer.hidden = !open; sources.setAttribute('aria-expanded', String(open)); });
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
    setPair: (a, b) => { if (a === b || !labels.some((el) => el.dataset.client === a) || !labels.some((el) => el.dataset.client === b)) return false; pair = [a, b]; place(); return true; },
    set(st) {
      const i = st.view === 'map' ? -1 : meta.findIndex((s) => s.id === st.stage);
      const s = byId[st.stage];
      const lane = i < 0 ? '' : st.lane;
      fig.dataset.view = st.view; fig.dataset.lane = lane;
      pipe.style.setProperty('--fill-read', lane === 'read' ? (Math.min(i, 3) + 0.5) / meta.length : 0);
      pipe.style.setProperty('--fill-write', lane === 'write' ? (i + 0.5) / meta.length : 0);
      pipe.toggleAttribute('data-dim', i >= 0);
      stops.forEach((el, k) => el.classList.toggle('on', k === i));
      fig.toggleAttribute('data-dim', i < 0 && !!st.lit);
      $$('[data-stage]', fig).forEach((el) => { el.dataset.on = i >= 0 && el.dataset.stage === st.stage; });
      chains.forEach((el) => el.classList.toggle('lit', i < 0 && (st.lit ?? []).includes(el.dataset.stage)));
      $$('.grp-hd', fig).forEach((el) => el.toggleAttribute('data-lit', i < 0 && (st.lit ?? []).includes(el.dataset.go)));
      title.textContent = st.title ?? (i < 0 ? 'The common path' : s.title);
      q.textContent = st.q ?? (i < 0 ? '' : s.q);
      verdict.hidden = i < 0;
      flow.innerHTML = i < 0 ? '' : (s.flow[lane] ?? []).map((step) => `<li>${step}</li>`).join('');
      fig.style.setProperty('--lane-c', lane === 'write' ? 'var(--write)' : 'var(--read)');
      if (i >= 0) { $('.same span', verdict).textContent = s.same; $('.vary span', verdict).textContent = s.vary; }
      cols.scrollTop = 0;
      const shown = new Set(), present = new Set();
      chains.forEach((el) => {
        if (el.hidden || (i >= 0 && el.dataset.stage !== st.stage)) return;
        $$('.hop', el).forEach((h) => {
          if (i >= 0 && h.dataset.lane !== lane) return;
          shown.add(h); present.add(h.dataset.kind);
        });
      });
      legend.innerHTML = [...present].map((k) => `<span class="k-${k}"><i></i>${kinds[k]}</span>`).join('');
      shown.forEach((el) => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
    },
  });
  place();
}
