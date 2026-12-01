// Figure root runtime: the view buttons swap the panel and play replays it. CSS does the animation.
import { $, $$, fig, pressed } from './site.js';
import { register } from './ctrl.js';

const f = fig('root');
if (f) {
  const tabs = $$('[data-role="panel"] .btn', f), playBtn = $('[data-value="play"]', f);
  // Paint the reset state once, then drop it, so every transition runs from its start value.
  const play = () => { f.dataset.play = 'reset'; void f.offsetWidth; delete f.dataset.play; };
  tabs.forEach((b) => b.addEventListener('click', () => { f.dataset.panel = b.dataset.value; pressed(tabs, b.dataset.value); play(); }));
  playBtn?.addEventListener('click', play);
  if (typeof IntersectionObserver === 'function') {
    const seen = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { seen.disconnect(); play(); } });
    seen.observe(f);
  } else play();
  register('root', { set: ({ panel = 'when', replay = true } = {}) => { f.dataset.panel = panel; pressed(tabs, panel); if (replay) play(); } });
}
