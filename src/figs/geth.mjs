// Geth's storage machine: the static frame. fig-geth.js fills every [data-fill] from its model and animates reads and writes through it.
import { cite } from '../data/geth.mjs';
import { esc } from './ui.mjs';

const box = (id, title, sub, inner = `<div class="gs-chips" data-fill="${id}"></div>`) =>
  `<div class="gs-box" data-box="${id}"><div class="gs-hd"><b>${title}</b><span>${sub}</span></div>${inner}</div>`;

const meter = (id) => `<span class="gs-meter" data-meter="${id}"><i></i><output></output></span>`;

const row = (id, name, sub, content, cls = '') =>
  `<div class="gs-row${cls}" data-row="${id}"><div class="gs-lbl"><b>${name}</b><span>${sub}</span></div><div class="gs-cnt">${content}</div></div>`;

const level = (id, name, sub) => row(id, name, sub, `<div class="gs-range" data-fill="${id}-range"></div><div class="gs-files" data-box="${id}" data-fill="${id}"></div>`, ' gs-lvl');

const machine = [
  '<div class="gs-tier">Geth · in memory</div>',
  row('evm', 'EVM', 'runs the contract', `<div class="gs-evm" data-box="evm">
    <div class="gs-storehd"><b>Contract storage</b><span>Numbered slots, each holding one value. Pick the slot to follow.</span></div>
    <div class="gs-slots" data-fill="slots" role="radiogroup" aria-label="Storage slot to follow"></div>
    <p class="gs-seldesc" data-fill="seldesc"></p>
    <div class="gs-run" data-probe="evm" data-fill="run"></div>
  </div>`),
  row('block', 'This block', 'dropped when the block ends', [
    box('dirty', 'This transaction', 'slots it changed', '<div class="gs-chips" data-fill="dirty"></div><div class="gs-undo" data-box="journal"><b>undo log</b><div class="gs-chips" data-fill="journal"></div></div>'),
    box('pending', 'This block', 'earlier transactions’ changes'),
    box('origin', 'Read this block', 'values already fetched'),
    box('pre', 'Prefetch cache', 'filled ahead by the prefetcher'),
  ].join('<i class="gs-arr" aria-hidden="true">›</i>'), ' gs-maps'),
  row('layers', 'Diff layers', 'one per block; Geth keeps 128, the toy 4', [
    box('index', 'Lookup index', 'slot → blocks that changed it', '<div class="gs-index" data-fill="index"></div>'),
    '<div class="gs-stack" data-box="layers" data-fill="layers"></div>',
  ].join('')),
  row('disk', 'Disk layer', '<span data-fill="diskblock"></span>', [
    box('buf', 'Write buffer', `old layers merged ${meter('buf')}`),
    box('frozen', 'Frozen buffer', '<span data-fill="frozen-sub">written to Pebble</span>'),
    box('clean', 'Clean cache', `recent disk reads ${meter('clean')}`),
  ].join('<i class="gs-arr" aria-hidden="true">›</i>'), ' gs-maps'),
  '<div class="gs-tier pb">Pebble · in memory <small>only slot keys shown; trie nodes share the tree</small></div>',
  row('mem', 'Memtable', 'skip list sorted by key', `<div class="gs-mems" data-fill="mem"></div>`),
  '<div class="gs-tier pb">Pebble · on disk</div>',
  row('wal', 'WAL', 'append-only log', '<div class="gs-wal" data-box="wal" data-fill="wal"></div>'),
  row('axis', '', 'each file’s key range', '<div class="gs-axis"><span>0000</span><span>4000</span><span>8000</span><span>c000</span><span>ffff</span></div>', ' gs-axisrow'),
  level('l0', 'L0', 'files may overlap; newest first'),
  row('l14', 'L1–L4', 'empty for now', '<div class="gs-empty" data-box="l14">A small database has no files here. Pebble fills the bottom level first and adds levels above it as it grows.</div>', ' gs-thin'),
  level('l5', 'L5', 'base level; no overlaps'),
  level('l6', 'L6', 'bottom level; no bloom check'),
].join('\n');

const action = (id, name, sub, extra = '') =>
  `<button class="btn gs-act" type="button" data-act="${id}"${extra}><b>${name}</b><span${sub.fill ? ` data-fill="${sub.fill}"` : ''}>${sub.text}</span></button>`;

const controls = `<div class="gs-bar">
  <div class="gs-grp go"><span class="gs-gl">the contract runs</span><div>
    ${action('read', 'Read', { fill: 'read-sub', text: 'SLOAD' })}
    ${action('write', 'Write', { fill: 'write-sub', text: 'SSTORE' })}
  </div></div>
  <div class="gs-grp"><span class="gs-gl">then time moves on</span><div>
    ${action('endtx', 'End transaction', { text: 'its changes join this block' })}
    ${action('endblock', 'End block', { text: 'its changes become a diff layer' })}
    ${action('auto', 'Autoplay', { text: 'run block after block' }, ' aria-pressed="false"')}
  </div></div>
  <button class="btn gs-reset" type="button" data-act="reset">Reset</button>
</div>`;

const transport = (short) => `<div class="gs-tp${short ? ' sm' : ''}" role="group" aria-label="Step through">
    <button class="btn" type="button" data-act="back" disabled${short ? ' data-short aria-label="Back"' : ''}>${short ? '‹' : '‹ Back'}</button>
    <button class="btn gs-play" type="button" data-act="play" disabled${short ? ' data-short' : ''}>${short ? '▶' : '▶ Play'}</button>
    <button class="btn" type="button" data-act="next" disabled${short ? ' data-short aria-label="Next"' : ''}>${short ? '›' : 'Next ›'}</button>
    <output data-role="count"></output>${short ? '' : `
    <button class="btn gs-fast" type="button" data-act="fast" aria-pressed="false">Fast</button>`}
  </div>`;

const scale = [
  ['Diff layers', '4', '128', 'max128'],
  ['Write buffer', '3 slots', '64 MiB', 'bufSize'],
  ['Clean cache', '6 slots', '16 MiB', 'cleanSize'],
  ['Memtable', '12 keys', '4 × 256 MB', 'memtables'],
  ['L0 threshold', '2 files', '2 (Pebble’s default: 4)', 'l0two'],
  ['Bloom filter', '16 bits per file', '10 bits per key', 'bloom10'],
];

const sources = [
  ['Reading a slot', [
    ['The EVM reads a slot with SLOAD and writes one with SSTORE.', ['sload', 'sstore']],
    ['A read checks this transaction’s changes, then this block’s, then values already read this block.', ['dirty', 'pending', 'origin', 'reader']],
    ['Next comes the block’s read cache, shared with the prefetcher that runs the block’s transactions ahead. Whatever a read fetches is kept for the rest of the block.', ['pre', 'preShared', 'keepPre', 'keepOrigin']],
    ['The lookup index names the newest recent block that changed the slot, so the read jumps straight to that diff layer. With no such block it goes to the disk layer.', ['index', 'indexMap', 'tip', 'layerRead']],
    ['The disk layer checks its write buffer, then the frozen buffer, then the clean cache, then Pebble. A value read from Pebble is kept in the clean cache.', ['buffers', 'clean', 'disk', 'keepClean']],
    ['While Geth is still building this flat copy of the state, a slot it hasn’t reached yet is read by walking the trie instead. The machine shows a node that has finished.', ['notCovered', 'trieFallback']],
    ['A slot’s key in Pebble is “o” + hash of the contract + hash of the slot. The value is stored with its leading zeros trimmed, RLP-encoded. Writing zero deletes the key.', ['keySlot', 'slotHash', 'encodeSlot', 'zeroDeletes']],
  ]],
  ['Reading inside Pebble', [
    ['Memtables from newest to oldest, then each L0 sublevel, then at most one file per deeper level. Empty levels are skipped.', ['pGetMem', 'pGetL0', 'pSkipEmpty', 'pOneFile']],
    ['Each file has a bloom filter, 10 bits per key in Geth, about 1% false positives. Reads skip it at L6.', ['bloom10', 'pBloom', 'noBloomL6', 'pNoBloomL6']],
    ['A file is data blocks, a filter block, an index block and a footer.', ['pDataBlock', 'pFilterBlock', 'pIndexBlock', 'pFooter']],
  ]],
  ['Writing a slot', [
    ['A write first reads the slot, notes the old value in the undo log, then marks the slot changed in this transaction.', ['readFirst', 'journal', 'setDirty', 'undoDirty']],
    ['When a transaction ends, its changes join the block’s changes and the undo log is cleared.', ['finalise', 'journalReset']],
    ['When the block ends, Geth hashes each changed contract’s storage trie, then the account trie. That gives the state root.', ['hashStorage', 'hashAccount']],
    ['Each block runs on a fresh set of maps and a fresh prefetch cache.', ['newState', 'perBlock']],
    ['The changed slots and trie nodes become a new diff layer, and the lookup index learns which slots it holds.', ['commit', 'addLayer', 'layerStates', 'layerNodes', 'addIndex']],
    ['Geth keeps 128 diff layers. The oldest one past that merges into the disk layer’s write buffer.', ['max128', 'keep128', 'merge']],
    ['Past 64 MiB the buffer freezes and goes to Pebble as one batch. The written values also land in the clean cache.', ['bufSize', 'full', 'freeze', 'frozen', 'diskFields', 'batch', 'flushClean', 'cleanSize']],
  ]],
  ['Writing inside Pebble', [
    ['A batch is appended to the WAL, then inserted into the memtable, a skip list kept sorted by key that only grows.', ['pWal', 'pApply', 'pSkiplist', 'pAppendOnly']],
    ['Geth does not wait for the WAL to reach the disk. It syncs in the background every 500 KB.', ['noSync', 'walSync']],
    ['Geth runs four 256 MB memtables by default and stalls writes at eight.', ['memtables', 'stall']],
    ['A full memtable turns read-only and is flushed into new L0 files. A batch of half a memtable or more skips the memtable and queues as its own read-only table.', ['pRotate', 'pFlush', 'pLarge', 'pLargeAt']],
    ['Geth sets Pebble’s L0 compaction threshold to 2 instead of the default 4, so L0 is compacted early. Compaction merges files and drops versions that newer ones shadow.', ['l0two', 'l0why', 'pL0Default', 'pDrop']],
    ['A small database compacts L0 straight into the bottom level. Each level is about 10× the one above it. Target file sizes start at 16 MB in L0.', ['pBase', 'pMultiplier', 'fileSizes']],
    ['Other keys share the same tree: “a” for accounts, “A” for account trie nodes, “O” for storage trie nodes.', ['keyAccount', 'keyAccountNode', 'keyStorageNode']],
  ]],
];

export default () => `<div class="gs" data-role="gs">
${controls}
<div class="gs-main">
  <div class="gs-mach" data-role="mach">
${machine}
    <div class="gs-ov" data-role="ov" aria-hidden="true"></div>
    <div class="gs-now"><p data-role="now"></p>${transport(true)}</div>
  </div>
  <aside class="gs-log">
    <div class="gs-log-hd"><b data-role="title"></b><span data-role="sum"></span></div>
    ${transport(false)}
    <ol data-role="log" aria-live="polite"></ol>
  </aside>
</div>
<div class="gs-ft">
  <table class="gs-scale"><caption>Scaled down to fit</caption><thead><tr><th></th><th>toy</th><th>Geth</th></tr></thead><tbody>
${scale.map(([what, toy, real, c]) => `    <tr><th>${what}</th><td>${toy}</td><td>${real} ${cite[c]}</td></tr>`).join('\n')}
  </tbody></table>
  <details class="srcs"><summary>sources</summary><div>
${sources.map(([title, items]) => `    <h4>${esc(title)}</h4><ul>${items.map(([say, keys]) => `<li>${esc(say)} ${keys.map((k) => cite[k]).join(' ')}</li>`).join('')}</ul>`).join('\n')}
  </div></details>
</div>
<div hidden data-role="bank">${Object.entries(cite).map(([k, v]) => `<span data-c="${k}">${v}</span>`).join('')}</div>
</div>`;
