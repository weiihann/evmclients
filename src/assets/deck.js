// The deck: one figure on stage at a time, walked with prev, next and play. Each step names a figure
// and the state to put it in. Figures register their `set` in ctrl.js; this file only moves between steps.
import { $, $$ } from './site.js';
import { controllers } from './ctrl.js';

const data = JSON.parse($('#deck-data')?.textContent ?? 'null');
if (data) {
  const deck = $('.deck'), stage = $('.stage', deck), say = $('[data-role="say"]', deck), pos = $('[data-role="pos"]', deck), bar = $('.bar > i', deck);
  const nodes = $$('.strip .node', deck);
  const prev = $('[data-role="prev"]', deck), next = $('[data-role="next"]', deck), play = $('[data-role="play"]', deck);
  const path = controllers.get('path');
  const steps = data.flatMap((s, si) => s.steps.map((st) => ({ ...st, section: s.title, si })));
  const hash = () => `#${i + 1}${path ? ':' + path.pair().join(':') : ''}`;
  let i = 0, timer = 0;
  // The deck fills what the top bar leaves, whatever height the bar takes once it wraps.
  const fit = () => deck.style.setProperty('--vh', `${innerHeight - $('.top').offsetHeight}px`);
  fit(); addEventListener('resize', fit); document.fonts?.ready.then(fit);

  const pause = () => { clearTimeout(timer); play.setAttribute('aria-pressed', 'false'); play.textContent = '▶ play'; };
  const show = (n, { auto = false } = {}) => {
    i = Math.max(0, Math.min(steps.length - 1, n));
    const st = steps[i];
    nodes.forEach((el, j) => { el.classList.toggle('on', j === i); el.classList.toggle('done', j < i); });
    nodes[i]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    stage.dataset.stage = st.fig;
    $$('[data-fig]', stage).forEach((el) => { el.hidden = el.dataset.fig !== st.fig; });
    say.classList.add("out"); setTimeout(() => { say.textContent = st.say; say.classList.remove("out"); }, 120); deck.dataset.section = st.section;
    pos.textContent = `${i + 1} / ${steps.length}`;
    bar.style.width = `${((i + 1) / steps.length) * 100}%`;
    history.replaceState(null, '', hash());
    controllers.get(st.fig)?.set(st.state ?? {});
    if (auto) timer = setTimeout(() => (i < steps.length - 1 ? show(i + 1, { auto: true }) : pause()), st.hold ?? 5200);
  };
  const start = () => { if (i >= steps.length - 1) show(0); play.setAttribute('aria-pressed', 'true'); play.textContent = '❚❚ pause'; clearTimeout(timer); timer = setTimeout(() => (i < steps.length - 1 ? show(i + 1, { auto: true }) : pause()), 800); };

  prev.addEventListener('click', () => { pause(); show(i - 1); });
  next.addEventListener('click', () => { pause(); show(i + 1); });
  play.addEventListener('click', () => (play.getAttribute('aria-pressed') === 'true' ? pause() : start()));
  nodes.forEach((el, j) => el.addEventListener('click', () => { pause(); show(j); }));
  stage.addEventListener('input', pause);
  stage.addEventListener('click', (e) => { if (e.target.closest('button, input, a, summary')) pause(); });
  stage.addEventListener('pair', () => history.replaceState(null, '', hash()));
  stage.addEventListener('click', (e) => { const go = e.target.closest('[data-go]'); if (!go) return; pause(); show(steps.findIndex((st) => st.state.stage === go.dataset.go)); });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, button, summary')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); pause(); show(i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); pause(); show(i - 1); }
    else if (e.key === ' ') { e.preventDefault(); play.getAttribute('aria-pressed') === 'true' ? pause() : start(); }
  });

  const [step, a, b] = location.hash.slice(1).split(':');
  if (path && a && b && a !== b && $$(`[data-pick="A"] option[value="${a}"], [data-pick="B"] option[value="${b}"]`, stage).length === 2) path.setPair(a, b);
  show(Math.min(steps.length - 1, Math.max(0, (+step || 1) - 1)));
  addEventListener('hashchange', () => { const n = +location.hash.slice(1).split(':')[0] - 1; if (n !== i) { pause(); show(n); } });
}
