// Figure keys runtime: presets, a free address and the account/slot toggle recompute the live bytes of every hashed part.
import { $, $$, fig, pressed } from './site.js';
import { register } from './ctrl.js';
import { keccak256, hexToBytes, bytesToHex } from './keccak.js';

const f = fig('keys');
if (f) {
  const input = $('[data-role="addr"]', f), out = $('[data-role="out"]', f);
  const presets = $$('[data-role="preset"] .btn', f), modes = $$('[data-role="mode"] .btn', f);
  const live = $$('[data-live]', f), rows = $$('.row', f);
  const SLOT = bytesToHex(keccak256(new Uint8Array(32)));
  const head = (hex) => `${hex.slice(0, 2)} ${hex.slice(2, 4)} …`;
  const VALID = /^(0x)?[0-9a-fA-F]{40}$/, PARTIAL = /^(0x)?[0-9a-fA-F]{0,40}$/;
  const mode = () => f.dataset.mode || 'account';
  // The last valid address. Before the first edit it is the pressed preset.
  const current = () => f.dataset.addr || presets.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.addr;
  const bad = () => { if (out) { out.classList.add('err'); out.textContent = 'enter 40 hex characters'; } input?.classList.add('err'); };
  let flash = 0;
  const render = (addr, m) => {
    f.dataset.addr = addr; f.dataset.mode = m;
    const addrHash = bytesToHex(keccak256(hexToBytes(addr.replace(/^0x/, ''))));
    const text = { addrhash: head(addrHash), addr: head(addr.slice(2)), slothash: head(SLOT), slot: head('00'.repeat(32)) };
    for (const el of live) {
      if (el.textContent === text[el.dataset.kind]) continue;
      el.textContent = text[el.dataset.kind]; el.classList.add('hit');
    }
    clearTimeout(flash); flash = setTimeout(() => $$('.hit', f).forEach((el) => el.classList.remove('hit')), 600);
    for (const r of rows) r.classList.toggle('dim', !!$('[data-kind="slothash"], [data-kind="slot"]', r) !== (m === 'slot'));
    if (out) { out.classList.remove('err'); out.textContent = m === 'slot' ? `slot 0 hash ${SLOT.slice(0, 8)}…` : `addr hash ${addrHash.slice(0, 8)}…`; }
    input?.classList.remove('err');
    pressed(modes, m); pressed(presets, presets.find((b) => b.dataset.addr.toLowerCase() === addr.toLowerCase())?.dataset.value ?? '');
  };
  presets.forEach((b) => b.addEventListener('click', () => { if (input) input.value = b.dataset.addr; render(b.dataset.addr, mode()); }));
  modes.forEach((b) => b.addEventListener('click', () => render(current(), b.dataset.value)));
  input?.addEventListener('input', () => {
    const v = input.value.trim();
    if (VALID.test(v)) render(`0x${v.replace(/^0x/, '')}`, mode());
    else if (!PARTIAL.test(v)) bad();
  });
  input?.addEventListener('change', () => { if (!VALID.test(input.value.trim())) bad(); });
  register('keys', { set: ({ addr, mode: m = 'account' } = {}) => { const a = addr ?? current(); if (input) input.value = a; render(a, m); } });
}
