import { allRefs } from '../../lib.mjs';
import { stages, traces, traced, KINDS } from '../data/path.mjs';
import { client, esc, name } from './ui.mjs';

const LANE = { read: 'SLOAD', write: 'SSTORE' };
const hops = (list, lane) => (list?.length
  ? list.map((h, n) => `<li class="hop k-${h.kind}" data-lane="${lane}" data-kind="${h.kind}" style="--n:${n}" title="${esc(h.label)}"><i class="k" aria-hidden="true"></i>${h.link}<span class="note">${esc(h.note.replace(/\.?$/, '.'))}</span></li>`).join('')
  : `<li class="none" data-lane="${lane}">not on this path</li>`);
const chain = (id, stage) => {
  const s = traces[id].stages[stage.id];
  return `<div ${client(id, 'chain')} data-stage="${stage.id}">
    <div class="who"><i class="dot"></i>${name(id)}</div>
    <ol class="hops" data-lane="read">${hops(s.read, 'read')}</ol><ol class="hops" data-lane="write">${hops(s.write, 'write')}</ol>
    <p class="take">${esc(s.take)}</p>
  </div>`;
};
const drawer = () => traced.map((id) => `<div class="grp c-${id}"><b>${name(id)}</b>${stages.map((s) => { const st = traces[id].stages[s.id]; const r = [...st.read, ...st.write].map((h) => h.ref); return r.length ? `<span><i>${s.title}</i>${r.join(' ')}</span>` : ''; }).join('')}</div>`).join('');

export default function path() {
  const refs = traced.flatMap((id) => stages.flatMap((s) => [...traces[id].stages[s.id].read, ...traces[id].stages[s.id].write].map((h) => allRefs(h.ref)[0])));
  const pick = (side) => `<label class="pk">${side}<select data-pick="${side}" aria-label="client ${side}">${traced.map((id) => `<option value="${id}">${name(id)}</option>`).join('')}</select></label>`;
  return `
<div class="fig-hd">
  <div class="t"><b data-role="title"></b><small data-role="q"></small></div>
  <div class="pair">${pick('A')}<span class="vs">vs</span>${pick('B')}</div>
</div>
<div class="fig-bd">
  <div class="pipe" data-role="pipe" aria-hidden="true">
    <i class="lane l-read"><i></i></i><i class="lane l-write"><i></i></i><i class="skip"></i>
    <ol>${stages.map((s) => `<li data-stop="${s.id}"${s.lane === 'write' ? '' : ' data-r'}${s.lane === 'read' ? '' : ' data-w'}><b>${s.title}</b><span>${s.lane === 'read' ? 'read only' : s.lane === 'write' ? 'write only' : LANE.read + ' · ' + LANE.write}</span></li>`).join('')}</ol>
  </div>
  <ol class="flow" data-role="flow" aria-label="what happens at this stop"></ol>
  <script type="application/json" data-role="meta">${JSON.stringify({ stages, kinds: KINDS }).replace(/</g, '\\u003c')}</script>
  <div class="cols" data-role="cols">
    <div class="labels">${traced.map((id) => `<div ${client(id, 'who')} data-role="label"><i class="dot"></i>${name(id)}</div>`).join('')}</div>
    ${stages.map((s, c) => `<section class="grp" data-stage="${s.id}" style="--col:${c + 2}"><button class="grp-hd" type="button" data-go="${s.id}"><b>${s.title}</b><span>${s.lane === 'read' ? LANE.read : s.lane === 'write' ? LANE.write : 'both'}</span></button>${traced.map((id) => chain(id, s)).join('')}</section>`).join('')}
  </div>
  <div class="verdict" data-role="verdict"><p class="same"><b>Same</b><span></span></p><p class="vary"><b>Different</b><span></span></p></div>
</div>
<div class="fig-ft">
  <div class="leg" data-role="legend"></div>
  <button class="srcs" type="button" data-role="sources" aria-expanded="false">Sources · ${refs.length}</button>
  <div class="drawer" data-role="drawer" hidden>${drawer()}</div>
</div>`;
}
