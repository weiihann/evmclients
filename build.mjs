// Static build: src/pages/*.html -> _site/*.html, wrapping each page in src/layout.html,
// filling <figure data-fig="x"> from src/figs/ and expanding [[client:path@needle|label]] citations
// into commit-pinned GitHub links. A page with `deck` in its meta also gets a step track and data.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, clients, pages, REF_RE, readLock, renderRef, allRefs } from './lib.mjs';
import { expand } from './src/figs/index.mjs';
import { chips } from './src/figs/ui.mjs';
import { sections } from './src/data/steps.mjs';

// One node per step, a section label before the first step of each section.
function trackFor() {
  return sections.map((s) => s.steps.map((st, j) => `<li class="node">${j ? '' : `<span class="sec">${s.title}</span>`}<button type="button" aria-label="${st.say.replace(/"/g, '&quot;')}"></button></li>`).join('')).join('');
}

export function build(out = join(ROOT, '_site')) {
  const lock = readLock();
  // Every figure ships its own fig-*.css and fig-*.js; the layout links whatever exists.
  const assets = readdirSync(join(ROOT, 'src/assets')).sort();
  const css = assets.filter((f) => /^(fig-.*|deck|landing)\.css$/.test(f)).map((f) => `\n<link rel="stylesheet" href="assets/${f}">`).join('');
  const js = ['site.js', ...assets.filter((f) => /^fig-.*\.js$/.test(f)), 'deck.js', 'landing.js'].filter((f) => assets.includes(f)).map((f) => `\n<script type="module" src="assets/${f}"></script>`).join('');
  const layout = readFileSync(join(ROOT, 'src/layout.html'), 'utf8').replaceAll('{{css}}', css).replaceAll('{{js}}', js);
  const list = pages().map((p) => {
    const m = p.src.match(/^<!--\s*(\{.*?\})\s*-->/s);
    if (!m) throw new Error(`${p.file}: missing meta comment`);
    return { ...p, meta: JSON.parse(m[1]), body: p.src.slice(m[0].length) };
  }).sort((a, b) => a.meta.order - b.meta.order);
  const nav = list.map((p) => `<a href="${p.file === 'index.html' ? './' : p.file}" data-page="${p.file}">${p.meta.nav}</a>`).join('');
  const pins = Object.values(clients).map((c) =>
    `<a href="https://github.com/${c.repo}/tree/${c.commit}">${c.name} ${c.tag}</a>`).join(' · ');

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const foot = (p) => (p.meta.deck ? '' : `<footer class="foot">
  <p>Every claim links to source at a pinned release: ${pins}.</p>
  <p>Something wrong or out of date? <a href="https://github.com/weiihann/evmclients/issues">Open an issue</a>.</p>
</footer>`);
  const outputs = {};
  for (const p of list) {
    const body = expand(p.body)
      .replace('{{deck}}', p.meta.deck ? JSON.stringify(sections).replace(/</g, '\\u003c') : '')
      .replace('{{track}}', p.meta.deck ? trackFor() : '')
      .replace('{{pins}}', p.meta.deck ? pins : '')
      .replace(REF_RE, (raw) => renderRef(allRefs(raw)[0], lock));
    const html = layout
      .replaceAll('{{title}}', p.meta.title)
      .replaceAll('{{description}}', p.meta.description)
      .replace('{{nav}}', nav.replace(`data-page="${p.file}"`, `data-page="${p.file}" aria-current="page"`))
      .replace('{{chips}}', p.meta.clients ? chips() : '')
      .replace('{{foot}}', foot(p))
      .replace('{{body}}', body);
    writeFileSync(join(out, p.file), html);
    outputs[p.file] = html;
  }
  cpSync(join(ROOT, 'src/assets'), join(out, 'assets'), { recursive: true });
  writeFileSync(join(out, '.nojekyll'), '');
  return { outputs, list };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { list } = build();
  console.log(`built ${list.length} pages -> _site/`);
}
