// Landing: the follow button walks a block down the core column, one caption per stop.
import { $, $$ } from './site.js';

const btn = $('[data-role="follow"]'), cap = $('[data-role="cap"]');
if (btn && cap) {
  const stops = [
    ['engine', '1 of 5. The consensus client hands over a block through engine_newPayload.'],
    ['import', '2 of 5. Block import checks the header.'],
    ['evm', '3 of 5. The EVM runs each transaction and reads and writes state.'],
    ['state', '4 of 5. Commitment hashes the touched trie paths into the state root.'],
    ['state', '5 of 5. State & Storage writes the block to memory and disk. Open it to walk the whole path.'],
  ];
  let timers = [];
  const light = (id) => $$('.blk').forEach((b) => b.classList.toggle('lit', b.dataset.comp === id));
  btn.addEventListener('click', () => {
    timers.forEach(clearTimeout); timers = [];
    light('');
    btn.setAttribute('aria-pressed', 'true');
    stops.forEach(([id, text], i) => timers.push(setTimeout(() => { light(id); cap.textContent = text; }, 500 + i * 1500)));
    timers.push(setTimeout(() => { btn.setAttribute('aria-pressed', 'false'); }, 500 + stops.length * 1500));
  });
}
