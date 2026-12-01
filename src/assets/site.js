// Shared page behavior: the client filter, the chapter rail, scroll progress and chapter reveal.
// Figures import the helpers; nothing here knows about a specific figure.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const fig = (name) => document.querySelector(`[data-fig="${name}"]`);
// Reflect a segmented control's value on its buttons.
export const pressed = (buttons, value) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === value)));

document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-focus-client]');
  if (!chip) return;
  const id = chip.dataset.focusClient;
  if (id === 'all' || document.body.dataset.focus === id) delete document.body.dataset.focus; else document.body.dataset.focus = id;
  $$('[data-focus-client]').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.focusClient === (document.body.dataset.focus || 'all'))));
});

const bar = $('.progress > i');
const onScroll = () => { const h = document.documentElement; bar.style.width = `${(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100}%`; };
addEventListener('scroll', onScroll, { passive: true });
onScroll();

const links = $$('.toc a');
const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
const active = new IntersectionObserver((entries) => {
  for (const en of entries) if (en.isIntersecting) {
    links.forEach((a) => a.classList.toggle('active', a === byId.get(en.target.id)));
  }
}, { rootMargin: '-15% 0px -75% 0px' });
byId.forEach((_, id) => { const s = document.getElementById(id); if (s) active.observe(s); });

const reveal = new IntersectionObserver((entries) => entries.forEach((en) => en.isIntersecting && en.target.classList.add('in')), { rootMargin: '0px 0px -8% 0px' });
$$('.chap').forEach((s) => reveal.observe(s));
