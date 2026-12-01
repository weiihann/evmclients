// Shared page behavior and helpers. Figures import these; nothing here knows about a specific figure.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const fig = (name) => document.querySelector(`[data-fig="${name}"]`);
export const pressed = (buttons, value) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === value)));

// The client parameter. Picking a client dims it everywhere and, on a deck, leaves only that client's
// row or column on stage. Picking it again, or "all", returns to the comparison.
const setFocus = (id) => {
  if (!id || id === 'all') delete document.body.dataset.focus; else document.body.dataset.focus = id;
  const cur = document.body.dataset.focus;
  $$('[data-focus-client]').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.focusClient === (cur || 'all'))));
  const deck = $('.deck');
  if (!deck) return;
  deck.toggleAttribute('data-solo', !!cur);
  $$('[data-client]', deck).forEach((el) => { el.hidden = !!cur && el.dataset.client !== cur; });
};
document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-focus-client]');
  if (!chip) return;
  setFocus(chip.dataset.focusClient === document.body.dataset.focus ? 'all' : chip.dataset.focusClient);
});
