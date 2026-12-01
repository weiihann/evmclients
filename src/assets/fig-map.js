// Home figure runtime: hover or focus shows a component in the side panel. Play rides a dot down the
// block path with one SMIL animateMotion and steps the caption through the five stations.
import { $, $$, fig } from './site.js';

const f = fig('map');
if (f) {
  const pkg = $('.pkg', f), mo = $('[data-role="mo"]', f), cap = $('[data-role="cap"]', f), play = $('[data-value="play"]', f);
  const panel = { n: $('[data-role="pn"]', f), name: $('[data-role="pname"]', f), job: $('[data-role="pjob"]', f), q: $('[data-role="pq"]', f), st: $('[data-role="pst"]', f) };
  const steps = [
    ['engine', 'The consensus client hands over a block through engine_newPayload.'],
    ['import', 'Block import checks the header.'],
    ['evm', 'The EVM runs each transaction and reads and writes state.'],
    ['commitment', 'Commitment hashes the touched trie paths into the state root.'],
    ['db', 'State & Storage writes the block to memory and disk.'],
  ];
  const comp = (key) => $(`.box[data-box="${key}"]`, f)?.dataset.comp;
  const paint = (id) => {
    const d = $(`.box[data-comp="${id}"]`, f)?.dataset;
    if (!d) return;
    if (panel.n) panel.n.textContent = d.n;
    if (panel.name) panel.name.textContent = d.name;
    if (panel.job) panel.job.textContent = d.job;
    if (panel.q) panel.q.textContent = d.q;
    if (panel.st) panel.st.innerHTML = d.href ? `<a href="${d.href}">Open component ${d.n}</a>` : '<span>not yet covered</span>';
  };
  const light = (sel) => { $$('.lit', f).forEach((b) => b.classList.remove('lit')); $$(sel, f).forEach((b) => b.classList.add('lit')); };
  // Hover and focus light every box of the component, so State, Commitment and Database engine read as one.
  const show = (key) => { const id = comp(key); if (id) { paint(id); light(`[data-comp="${id}"]`); } };
  $$('.box', f).forEach((b) => {
    for (const ev of ['pointerover', 'mouseover']) b.addEventListener(ev, () => show(b.dataset.box));
    b.addEventListener('focus', () => show(b.dataset.box));
  });
  let timers = [];
  play?.addEventListener('click', () => {
    timers.forEach(clearTimeout); timers = [];
    const starts = (play.dataset.t || '').split(',').map(Number);
    play.setAttribute('aria-pressed', 'true');
    pkg?.classList.add('on');
    mo?.beginElement?.();
    steps.forEach(([key, text], i) => timers.push(setTimeout(() => {
      const id = comp(key);
      if (id) paint(id);
      light(`[data-box="${key}"]`);
      if (cap) cap.textContent = `${i + 1} of ${steps.length}. ${text}`;
    }, starts[i])));
    timers.push(setTimeout(() => play.setAttribute('aria-pressed', 'false'), +(play.dataset.end || 0)));
  });
}
