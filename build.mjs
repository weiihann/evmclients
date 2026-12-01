// Static build: src/pages/*.html -> _site/*.html, wrapping each page in src/layout.html,
// filling <figure data-fig="x"> from src/figs/ and expanding [[client:path@needle|label]] citations
// into commit-pinned GitHub links.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, clients, pages, REF_RE, readLock, renderRef, allRefs } from './lib.mjs';
import { expand } from './src/figs/index.mjs';
import { chips } from './src/figs/ui.mjs';

const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// The rail lists a page's chapters: every <section class="chap" id="…" data-n="…"> with its first <h2>.
function railFor(body) {
  let out = '';
  for (const m of body.matchAll(/<section\b([^>]*)>/g)) {
    if (!/\bclass="[^"]*\bchap\b/.test(m[1])) continue;
    const id = m[1].match(/\bid="([^"]+)"/)?.[1], n = m[1].match(/\bdata-n="([^"]+)"/)?.[1] ?? '';
    const h2 = body.slice(m.index).match(/<h2>([\s\S]*?)<\/h2>/);
    out += `<a href="#${id}"><b>${n}</b><span>${h2 ? strip(h2[1]) : id}</span></a>`;
  }
  return out ? `<nav class="toc" aria-label="Chapters">${out}</nav>` : '';
}

export function build(out = join(ROOT, '_site')) {
  const lock = readLock();
  // Every figure ships its own fig-*.css and fig-*.js; the layout links whatever exists.
  const assets = readdirSync(join(ROOT, 'src/assets')).sort();
  const css = assets.filter((f) => /^fig-.*\.css$/.test(f)).map((f) => `\n<link rel="stylesheet" href="assets/${f}">`).join('');
  const js = assets.filter((f) => /^fig-.*\.js$/.test(f)).map((f) => `\n<script type="module" src="assets/${f}"></script>`).join('');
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
  const outputs = {};
  for (const p of list) {
    const body = expand(p.body).replace(REF_RE, (raw) => renderRef(allRefs(raw)[0], lock));
    const rail = railFor(body) + (p.meta.clients ? `<div class="lbl">Focus a client</div>${chips()}` : '');
    const html = layout
      .replaceAll('{{title}}', p.meta.title)
      .replaceAll('{{description}}', p.meta.description)
      .replace('{{nav}}', nav.replace(`data-page="${p.file}"`, `data-page="${p.file}" aria-current="page"`))
      .replace('{{rail}}', rail)
      .replace('{{pins}}', pins)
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
