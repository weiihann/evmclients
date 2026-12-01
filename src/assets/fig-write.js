// Figure 04 runtime: import buttons advance every client's machine. Rows paint from the engine.
import { $, $$, fig, pressed } from './site.js';
import { register } from './ctrl.js';
import { crash, init, stage, step } from './write-sim.js';

const f = fig('write');
if (f) {
  const head = $('[data-role="head"]', f), cap = $('[data-role="cap"]', f);
  const imports = $$('[data-role="import"] .btn', f);
  const reset = $('[data-value="reset"]', f), crashBtn = $('[data-value="crash"]', f);
  const caps = {
    run: `Each cell is one block. Memory cells vanish on a crash. Every client moves its oldest cells to disk by its own rule. Geth holds flushed blocks in a ${$('[data-row="geth"]', f).dataset.buffer} MiB write buffer first. The simulation assumes 0.5 MiB of folded state per block, which is illustrative. A crash loses that buffer too.`,
    crash: 'Striped cells are lost. Each client restarts from its disk tip and recovers them. Press reset to run again.',
  };
  const rows = $$('[data-row]', f).map((el) => {
    const d = el.dataset;
    const ev = $('[data-role="event"]', el);
    return {
      el, cells: $$('.cell', el), s: init(), first: ev.textContent,
      sim: { rule: d.rule, depth: +d.depth, keep: +d.keep, finality: +d.finality, buffer: +d.buffer, perBlock: +d.perBlock, crash: d.crash },
      ui: { mem: $('[data-role="mem"] b', el), disk: $('[data-role="disk"] b', el), lost: $('[data-role="lost"]', el), lostN: $('[data-role="lost"] b', el),
        buf: $('[data-role="buffer"]', el), blocks: $('[data-role="buffer"] .blocks', el), mib: $('[data-role="buffer"] .mib b', el),
        batches: $('[data-role="batches"]', el), event: ev },
    };
  });
  let timer;
  const inRange = (r, b) => r && b >= r[0] && b <= r[1];
  const unflash = () => $$('.flash', f).forEach((c) => c.classList.remove('flash'));

  const paint = (r, ev) => {
    const base = r.s.head - r.cells.length + 1;
    r.cells.forEach((c, p) => {
      const b = base + p, k = stage(r.s, b);
      c.className = k ? `cell ${k}` : 'cell';
      if (ev && (inRange(ev.out, b) || inRange(ev.toDisk, b))) c.classList.add('flash');
    });
    r.ui.mem.textContent = r.s.mem;
    r.ui.disk.textContent = r.s.disk;
    if (r.ui.buf) {
      r.ui.blocks.textContent = r.s.buf;
      r.ui.mib.textContent = r.s.mib;
      r.ui.buf.style.setProperty('--p', `${(r.s.mib / r.sim.buffer) * 100}%`);
      r.ui.batches.textContent = r.s.batches ? `${r.s.batches} Pebble batch${r.s.batches === 1 ? '' : 'es'}` : '';
    }
  };

  const event = (r, ev) => {
    const n = ev.out ? ev.out[1] - ev.out[0] + 1 : 0;
    if (!n) return;
    const blocks = `${n} block${n === 1 ? '' : 's'}`;
    r.ui.event.textContent = ev.batches ? `buffer full, ${ev.batches === 1 ? 'one' : ev.batches} Pebble batch${ev.batches === 1 ? '' : 'es'}`
      : r.sim.buffer ? `flushed ${blocks} to the buffer`
      : r.sim.rule === 'fcu' ? `${blocks} durable`
      : r.sim.rule === 'depth' ? `flushed ${blocks}`
      : `persisted ${blocks}`;
  };

  const run = (n) => {
    clearTimeout(timer);
    for (const r of rows) { const ev = step(r.s, r.sim, n); if (!ev) return; paint(r, ev); event(r, ev); }
    head.textContent = `head ${rows[0].s.head}`;
    timer = setTimeout(unflash, 600);
  };

  const doCrash = () => {
    if (f.dataset.crash) return;
    f.dataset.crash = '1'; pressed([crashBtn], 'crash'); imports.forEach((b) => { b.disabled = true; });
    cap.textContent = caps.crash;
    clearTimeout(timer);
    for (const r of rows) {
      const ev = crash(r.s);
      paint(r, ev);
      r.ui.lost.hidden = !ev.lost; r.ui.lostN.textContent = ev.lost;
      r.ui.event.textContent = r.sim.crash; r.ui.event.classList.add('crash');
    }
    timer = setTimeout(unflash, 600);
  };

  const doReset = () => {
    delete f.dataset.crash; pressed([crashBtn], ''); imports.forEach((b) => { b.disabled = false; });
    cap.textContent = caps.run; head.textContent = 'head 0';
    clearTimeout(timer); unflash();
    for (const r of rows) {
      r.s = init(); paint(r);
      r.ui.lost.hidden = true; r.ui.event.textContent = r.first; r.ui.event.classList.remove('crash');
    }
  };

  cap.textContent = caps.run;
  imports.forEach((b) => b.addEventListener('click', () => run(+b.dataset.value)));
  reset.addEventListener('click', doReset);
  crashBtn.addEventListener('click', doCrash);
  register('write', { set: ({ head: h = 0, crashed = false } = {}) => { doReset(); if (h) run(h); if (crashed) doCrash(); } });
}
