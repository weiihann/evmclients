// Client focus: clicking a client chip dims the other clients' columns and rows.
document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-focus-client]');
  if (!chip) return;
  const id = chip.dataset.focusClient;
  const next = document.body.dataset.focus === id || id === 'all' ? '' : id;
  if (next) document.body.dataset.focus = next; else delete document.body.dataset.focus;
  document.querySelectorAll('[data-focus-client]').forEach((c) =>
    c.setAttribute('aria-pressed', String(c.dataset.focusClient === (next || 'all'))));
});
