// Figure 04: the block machine. Every client imports the same blocks. Each row shows where the
// newest 160 live by that client's own rule. The rules run in the browser (src/assets/write-sim.js).
import { write as model, order } from '../data/state.mjs';
import { persistDepth } from '../assets/write-sim.js';
import { client, cites, esc, legend, name, sources } from './ui.mjs';

const CELLS = 160;
const badge = (sim) => ({
  depth: `flushes past ${sim.depth} layers`,
  finality: `persists after finality, ${sim.depth} deep`,
  fcu: 'durable on every fcu',
  threshold: `persists past ${sim.depth}, keeps ${sim.keep}`,
})[sim.rule];
const firstEvent = (sim) => `${{ depth: 'first flush', finality: 'first persist', fcu: 'first durable block', threshold: 'first persist' }[sim.rule]} at block ${sim.rule === 'fcu' ? 2 : persistDepth(sim) + 1}`;
const kindName = { mem: 'memory', cache: 'cache', disk: 'disk', file: 'file', hist: 'history' };

function row(id) {
  const { steps, sim, note } = model[id];
  const path = steps.map((s, i) => `<li class="k-${s.kind}"><span class="n">${i + 1}</span><span class="tx"><b>${esc(s.k)}</b> ${esc(s.d)} ${sources([s.src], 'source')}</span></li>`).join('')
    + (note ? `<li class="note"><span class="n"></span><span class="tx">${esc(note.d)} ${sources([note.src], 'source')}</span></li>` : '');
  return `
  <div ${client(id, 'row')} data-row="${id}" data-rule="${sim.rule}" data-depth="${sim.depth}" data-keep="${sim.keep}" data-finality="${sim.finality ?? 0}" data-buffer="${sim.buffer ?? 0}" data-per-block="${sim.perBlock ?? 0}" data-crash="${esc(sim.crash)}">
    <div class="who"><b><i class="dot"></i>${name(id)}</b><span class="badge">${badge(sim)}</span></div>
    <div class="track" aria-hidden="true">${'<i class="cell"></i>'.repeat(CELLS)}</div>
    <div class="counters">
      <span data-role="mem">in memory <b>0</b></span>
      <span data-role="disk">on disk <b>0</b></span>
      ${sim.buffer ? `<div class="buf" data-role="buffer"><span>buffer <b class="blocks">0</b> blocks</span><span class="bufline"><i class="gauge"><i></i></i><span class="mib"><b>0</b> of ${sim.buffer} MiB</span></span></div>
      <span data-role="batches"></span>` : ''}
      <span data-role="lost" hidden>lost <b>0</b></span>
    </div>
    <p class="event" data-role="event">${firstEvent(sim)}</p>
    <details class="path"><summary>write path, ${steps.length} steps</summary><ol>${path}</ol></details>
  </div>`;
}

export default function write() {
  const refs = cites(model);
  const kinds = [...new Set(order.flatMap((id) => model[id].steps.map((s) => s.kind)))];
  const buffer = model.geth.sim.buffer;
  return `
<div class="fig-hd">
  <div class="t">The block machine<small>Import blocks and watch each client's memory window fill, then flush</small></div>
  <div class="controls">
    <div class="seg" data-role="import">
      <button class="btn" data-value="1" aria-label="import 1 block">▶ block</button>
      <button class="btn" data-value="10" aria-label="import 10 blocks">▶▶ 10</button>
      <button class="btn" data-value="100" aria-label="import 100 blocks">▶▶▶ 100</button>
    </div>
    <button class="btn" data-value="reset" aria-label="reset">⟲</button>
    <button class="btn" data-value="crash" aria-pressed="false">⚡ crash</button>
    <output class="readout" data-role="head">head 0</output>
  </div>
</div>
<div class="fig-bd">
  <div class="key">${legend([['mem', 'in memory'], ['cache', 'write buffer'], ['disk', 'on disk'], ['lost', 'lost']])}<span class="hint">${CELLS} blocks, newest on the right · Geth\'s buffer fill assumes 0.5 MiB per block, illustrative</span></div>
  <div class="rows">${order.map(row).join('')}</div>
</div>
<div class="fig-ft">
  <p class="cap" data-role="cap"></p>
  <div class="kinds"><span class="ctl-lbl">write path steps</span>${legend(kinds.map((k) => [k, kindName[k]]))}</div>
  ${sources(refs, `Sources · ${refs.length}`)}
</div>`;
}
