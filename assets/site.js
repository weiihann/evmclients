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

// Phones: each wide diagram gets a button that opens it full size in a scrollable overlay.
(() => {
  const figs = [...document.querySelectorAll('.fig')].filter((f) => f.querySelector(':scope > svg.arch') && !f.querySelector(':scope > svg.arch.narrow'));
  if (!figs.length) return;
  const dlg = document.createElement('dialog');
  dlg.className = 'zoomer';
  dlg.innerHTML = '<div class="zbar"><span>Scroll to pan · turn the phone sideways for more room</span><button type="button">Close</button></div><div class="zbody"></div>';
  document.body.append(dlg);
  const body = dlg.querySelector('.zbody');
  dlg.querySelector('button').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { body.textContent = ''; });
  for (const fig of figs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zoom';
    btn.textContent = '⤢ View full size';
    btn.addEventListener('click', () => {
      const svg = fig.querySelector(':scope > svg.arch:not(.narrow)');
      body.append(svg.cloneNode(true));
      dlg.showModal();
    });
    fig.after(btn);
  }
})();
