// Figure 01 runtime: step buttons recompute the toy trie's hashes; the read toggle lights the path.
import { $, $$, fig, pressed } from './site.js';
import { register } from './ctrl.js';
import { demo, nibbleOf, leafHash, branchHash, hex } from './trie-demo.js';

const f = fig('trie');
if (f) {
  const steps = $$('[data-role="steps"] .btn', f), reads = $$('[data-role="read"] .btn', f);
  const out = $('[data-role="out"]', f), cap = $('[data-role="cap"]', f), rootEl = $('[data-role="root"]', f);
  const caps = {
    1: 'Each account is encoded and hashed. The leaf hash commits to every field in it.',
    2: 'The root node has 16 slots. Each account goes into the slot of its first key nibble. The other 12 stay empty.',
    3: 'The hash of the branch node is the state root. Every block header carries it, so every client can check it.',
    4: 'Bob gets 10 ETH. His leaf hash, slot 3 and the root change. Alice, Vault and Dave keep their hashes.',
  };
  const outs = { 1: '4 leaves hashed', 2: '4 of 16 slots filled', 3: '5 nodes hashed', 4: '2 of 5 nodes re-hashed' };
  const readCaps = {
    trie: 'The walk fetches the root node, follows slot a, fetches the leaf. Two nodes here, about 7 to 9 on mainnet.',
    flat: 'Hash the address, look the key up, done. No node on the way. This is why every client keeps a flat copy.',
  };
  let timers = [];
  const render = (step, read) => {
    timers.forEach(clearTimeout); timers = [];
    $$('.hot', f).forEach((el) => el.classList.remove('hot'));
    const changed = step !== +(f.dataset.step || 0);
    f.dataset.step = step; f.dataset.read = read;
    const bal = step >= 4 ? 60 : 50;
    $('[data-leaf="bob"] [data-role="bal"]', f).textContent = `balance ${bal}`;
    $('[data-row="bob"] span', f).textContent = bal;
    const accs = demo.map((a) => ({ ...a, bal: a.id === 'bob' ? bal : a.bal }));
    for (const a of accs) $(`[data-leaf="${a.id}"] .hash`, f).textContent = `leaf 0x${hex(leafHash(a.id, a.bal)).slice(0, 6)}…`;
    const slots = Array.from({ length: 16 }, (_, i) => { const a = accs.find((x) => nibbleOf(x.addr) === i); return a ? leafHash(a.id, a.bal) : new Uint8Array(32); });
    slots.forEach((s, i) => { if (s.some((b) => b)) $(`[data-cell="${i.toString(16)}"] .h`, f).textContent = hex(s).slice(0, 2); });
    rootEl.textContent = `0x${hex(branchHash(slots)).slice(0, 8)}…`;
    out.textContent = read === 'trie' ? '2 node reads' : read === 'flat' ? '1 lookup' : outs[step];
    cap.textContent = readCaps[read] ?? caps[step];
    if (step === 4 && changed) {
      ['[data-leaf="bob"]', '[data-cell="3"]', '.rootnode', '.hdr'].forEach((s, i) =>
        timers.push(setTimeout(() => $(s, f).classList.add('hot'), 200 + i * 320)));
      timers.push(setTimeout(() => $$('.hot', f).forEach((el) => el.classList.remove('hot')), 2400));
    }
  };
  steps.forEach((b) => b.addEventListener('click', () => { pressed(steps, b.dataset.value); render(+b.dataset.value, f.dataset.read || 'none'); }));
  reads.forEach((b) => b.addEventListener('click', () => { pressed(reads, b.dataset.value); render(+(f.dataset.step || 1), b.dataset.value); }));
  register('trie', { set: ({ step = 1, read = 'none' } = {}) => { pressed(steps, String(step)); pressed(reads, read); render(step, read); } });
  f.dataset.step = 1; f.dataset.read = 'none'; cap.textContent = caps[1];
}
