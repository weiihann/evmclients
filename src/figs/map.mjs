// Home figure: the eight components of an execution client and the path a block takes through them.
// No data module exists yet, so the component table lives here. Every box carries its component's
// fields as data attributes, and the runtime builds the side panel from them.
import { esc } from './ui.mjs';

const comps = {
  state: { n: '01', name: 'State & Storage', job: 'stores accounts, storage slots and the trie data, and computes the state root', q: 'Where does a balance live, and how does it get there?', href: 'state.html' },
  import: { n: '02', name: 'Block import', job: 'validates a payload, runs it, and makes it the head', q: 'What happens between newPayload and the canonical chain?' },
  evm: { n: '03', name: 'EVM', job: 'executes each transaction', q: 'How does a transaction change state?' },
  sync: { n: '04', name: 'Sync', job: 'downloads history and state from peers', q: 'How does a new node catch up?' },
  txpool: { n: '05', name: 'Transaction pool', job: 'holds pending transactions', q: 'Which transactions wait to be included?' },
  net: { n: '06', name: 'Networking', job: 'finds peers and speaks devp2p', q: 'How do clients talk to each other?' },
  engine: { n: '07', name: 'Engine API', job: 'takes orders from the consensus client', q: 'Who decides which block is next?' },
  rpc: { n: '08', name: 'JSON-RPC', job: 'answers wallets and apps', q: 'How does the outside world read state?' },
};
const H = 56;
// ext boxes sit outside the client. State, Commitment and Database engine share the state component.
const boxes = [
  { key: 'other', x: 20, y: 12, w: 180, t: 'Other nodes', s: 'the p2p network', ext: true },
  { key: 'consensus', x: 400, y: 12, w: 200, t: 'Consensus client', s: 'picks the head', ext: true },
  { key: 'wallets', x: 780, y: 12, w: 170, t: 'Wallets, apps', s: 'HTTP · WS · IPC', ext: true },
  { key: 'net', comp: 'net', x: 20, y: 108, w: 180, t: 'Networking', s: 'devp2p · eth · snap' },
  { key: 'engine', comp: 'engine', x: 380, y: 108, w: 240, t: 'Engine API', s: 'newPayload · forkchoiceUpdated' },
  { key: 'rpc', comp: 'rpc', x: 780, y: 108, w: 170, t: 'JSON-RPC', s: 'eth · debug · trace' },
  { key: 'sync', comp: 'sync', x: 20, y: 204, w: 180, t: 'Sync', s: 'headers · bodies · state' },
  { key: 'import', comp: 'import', x: 380, y: 204, w: 240, t: 'Block import', s: 'validate · execute · commit' },
  { key: 'txpool', comp: 'txpool', x: 20, y: 300, w: 180, t: 'Transaction pool', s: 'pending · blobs' },
  { key: 'evm', comp: 'evm', x: 380, y: 300, w: 240, t: 'EVM', s: 'interpreter · precompiles' },
  { key: 'commitment', comp: 'state', x: 210, y: 396, w: 170, t: 'Commitment', s: 'trie · state root' },
  { key: 'state', comp: 'state', x: 400, y: 396, w: 200, t: 'State', s: 'accounts · storage · trie' },
  { key: 'db', comp: 'state', x: 210, y: 492, w: 410, t: 'Database engine', s: 'key-value store · immutable files' },
];
const arrows = [
  'M500 68 V106', // consensus → engine
  'M500 164 V202', // engine → import
  'M500 260 V298', // import → evm
  'M500 356 V394', // evm → state
  'M400 424 H382', // state → commitment
  'M500 452 V490', 'M295 452 V490', // state and commitment → db
  'M110 68 V106', 'M110 164 V202', 'M200 232 H378', // other → net → sync → import
  'M865 68 V106', // wallets → rpc
];
const dashed = ['M200 328 H300 V136 H378', 'M865 164 V424 H602']; // txpool → engine, rpc → state

// The dot holds at each named station, then rides on at a constant speed. State is a waypoint only.
const route = [['engine', 500, 136], ['import', 500, 232], ['evm', 500, 328], [null, 500, 424], ['commitment', 295, 424], ['db', 295, 520]];
const cum = [0];
for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + Math.hypot(route[i][1] - route[i - 1][1], route[i][2] - route[i - 1][2]));
const total = cum.at(-1), HOLD = 1.1, TRAVEL = 2, END = 1.6;
const kt = [], kp = [], starts = [];
let t = 0;
for (let i = 0; i < route.length; i++) {
  if (i > 0) t += (cum[i] - cum[i - 1]) / total * TRAVEL;
  kt.push(t); kp.push(cum[i] / total);
  if (!route[i][0]) continue;
  starts.push(t);
  if (i < route.length - 1) { t += HOLD; kt.push(t); kp.push(cum[i] / total); }
}
t += END; kt.push(t); kp.push(1);
const f4 = (a) => a.map((x) => x.toFixed(4)).join(';');

const rect = (b) => `<rect class="bx${b.ext ? ' ext' : ''}" x="${b.x}" y="${b.y}" width="${b.w}" height="${H}" rx="12"/>`;
const box = (b) => {
  if (b.ext) return `<g class="ext">${rect(b)}</g>`;
  const c = comps[b.comp];
  return `<g class="box${c.href ? '' : ' soon'}${c.href ? ' lit' : ''}" data-box="${b.key}" data-comp="${b.comp}" data-n="${c.n}" data-name="${esc(c.name)}" data-job="${esc(c.job)}" data-q="${esc(c.q)}"${c.href ? ` data-href="${c.href}"` : ''} tabindex="0">${rect(b)}</g>`;
};
const label = (b) => {
  const on = b.comp && comps[b.comp].href;
  return `<g class="label${b.comp && !on ? ' soon' : ''}${on ? ' lit' : ''}" data-box="${b.key}"><text class="t" x="${b.x + b.w / 2}" y="${b.y + 25}" text-anchor="middle">${esc(b.t)}</text><text class="s" x="${b.x + b.w / 2}" y="${b.y + 44}" text-anchor="middle">${esc(b.s)}</text></g>`;
};

export default function map() {
  const first = comps.state;
  return `
<div class="fig-hd">
  <div class="t">The eight components of an execution client<small>Hover or focus a box to read its job. Dimmed boxes are not covered yet.</small></div>
  <div class="controls"><button class="btn" data-value="play" aria-pressed="false" data-t="${starts.map((s) => Math.round(s * 1000)).join(',')}" data-end="${Math.round(t * 1000)}">▶ follow a block</button></div>
</div>
<div class="fig-bd">
  <div class="map-bd">
    <svg class="map" viewBox="0 0 960 600" role="img" aria-label="An execution client drawn as boxes. Other nodes feed Networking and Sync. The consensus client drives the Engine API, Block import and the EVM. The EVM updates State, Commitment hashes it into the state root, and the Database engine stores it. JSON-RPC serves wallets and apps.">
      <defs><marker id="ah-map" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>
      <g class="ars">${arrows.map((d) => `<path class="ar" d="${d}"/>`).join('')}${dashed.map((d) => `<path class="ar d" d="${d}"/>`).join('')}</g>
      <text class="s" x="208" y="321">payload</text><text class="s" x="730" y="417" text-anchor="middle">reads</text>
      ${boxes.filter((b) => !b.ext).map(box).join('')}
      ${boxes.filter((b) => b.ext).map(box).join('')}
      <circle class="pkg" r="7"><animateMotion data-role="mo" dur="${t.toFixed(2)}s" begin="indefinite" fill="freeze" calcMode="linear" keyTimes="${f4(kt.map((x) => x / t))}" keyPoints="${f4(kp)}" path="M500 136 V424 H295 V520"/></circle>
      <g class="labels">${boxes.map(label).join('')}<text class="s" x="20" y="586">dashed boxes sit outside the client</text><text class="s" x="940" y="586" text-anchor="end">dimmed boxes are not covered yet</text></g>
    </svg>
    <aside class="panel" aria-live="polite">
      <p class="pn" data-role="pn">${first.n}</p>
      <p class="pname" data-role="pname">${esc(first.name)}</p>
      <p class="pjob" data-role="pjob">${esc(first.job)}</p>
      <p class="pq"><small>answers</small><span data-role="pq">${esc(first.q)}</span></p>
      <p class="pst" data-role="pst"><a href="${first.href}">Open component ${first.n}</a></p>
    </aside>
  </div>
</div>
<div class="fig-ft"><p class="cap" data-role="cap">Press "follow a block" to trace the main path from the consensus client to disk. The transaction pool and JSON-RPC arrows are dashed because they carry a payload or a read, not the block itself.</p></div>`;
}
