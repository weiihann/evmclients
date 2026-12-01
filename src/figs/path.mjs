// Figure: the execution path. One DOM, two views. `stop` shows one stage with the two chosen clients'
// call chains side by side under a pipeline that marks where the stage sits. `map` shows both clients'
// whole paths as swimlanes, seven stages wide. The pair is chosen in the header; deck.js owns it.
import { allRefs } from '../../lib.mjs';
import { stages, traces, traced } from '../data/path.mjs';
import { client, cites, esc, name, sources } from './ui.mjs';

const LANE = { read: 'SLOAD', write: 'SSTORE' };
// A hop shows its symbol, the file it lives in, and what it does with the value. Several hops in one lane
// often share a symbol (storage, storage, storage); the file is what tells them apart.
const where = (h) => h.file.split('/').pop().replace(/\.[a-z]+$/, '');
const hops = (list, lane) => (list?.length
  ? list.map((h, i) => `<li class="hop${h.sym === list[i - 1]?.sym ? ' dup' : ''}" data-lane="${lane}">${h.ref}<span class="where">${esc(where(h))}</span><span class="note">${esc(h.note)}</span></li>`).join('')
  : `<li class="none" data-lane="${lane}">not on this path</li>`);
const chain = (id, stage) => {
  const s = traces[id].stages[stage.id];
  return `<div ${client(id, 'chain')} data-stage="${stage.id}">
    <div class="who"><i class="dot"></i>${name(id)}</div>
    <ol class="hops" data-lane="read">${hops(s.read, 'read')}</ol><ol class="hops" data-lane="write">${hops(s.write, 'write')}</ol>
    <p class="take">${esc(s.take)}</p>
  </div>`;
};

export default function path() {
  const refs = cites(traces).flatMap(allRefs);
  const pick = (side) => `<label class="pk">${side}<select data-pick="${side}" aria-label="client ${side}">${traced.map((id) => `<option value="${id}">${name(id)}</option>`).join('')}</select></label>`;
  return `
<div class="fig-hd">
  <div class="t"><span class="kick" data-role="kick"></span><b data-role="title"></b><small data-role="q"></small></div>
  <div class="pair">${pick('A')}<span class="vs">vs</span>${pick('B')}</div>
</div>
<div class="fig-bd">
  <div class="pipe" data-role="pipe" aria-hidden="true">
    <i class="lane l-read"><i></i></i><i class="lane l-write"><i></i></i><i class="skip"></i>
    <ol>${stages.map((s) => `<li data-stop="${s.id}"${s.lane === 'write' ? '' : ' data-r'}${s.lane === 'read' ? '' : ' data-w'}><b>${s.title}</b><span>${s.lane === 'read' ? 'read only' : s.lane === 'write' ? 'write only' : LANE.read + ' · ' + LANE.write}</span></li>`).join('')}</ol>
  </div>
  <script type="application/json" data-role="meta">${JSON.stringify(stages).replace(/</g, '\\u003c')}</script>
  <div class="cols" data-role="cols">
    <div class="labels">${traced.map((id) => `<div ${client(id, 'who')} data-role="label"><i class="dot"></i>${name(id)}</div>`).join('')}</div>
    ${stages.map((s, c) => `<section class="grp" data-stage="${s.id}" style="--col:${c + 2}"><button class="grp-hd" type="button" data-go="${s.id}"><b>${s.title}</b><span>${s.lane === 'read' ? LANE.read : s.lane === 'write' ? LANE.write : 'both'}</span></button>${traced.map((id) => chain(id, s)).join('')}</section>`).join('')}
  </div>
  <div class="verdict" data-role="verdict"><p class="same"><b>Same</b><span></span></p><p class="vary"><b>Different</b><span></span></p></div>
</div>
<div class="fig-ft">
  <p class="cap">Every symbol links to its line in the pinned source. The chain reads top down, outermost call first.</p>
  ${sources(refs, `Sources · ${refs.length}`)}
</div>`;
}
