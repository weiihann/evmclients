import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ROOT, clients, pages, REF_RE, readLock, renderRef, allRefs } from './lib.mjs';
import { expand } from './src/figs/index.mjs';

export function build(out = join(ROOT, '_site')) {
  const lock = readLock();
  const assets = readdirSync(join(ROOT, 'src/assets')).sort();
  // Each URL carries a hash of the file, so a deploy never pairs new HTML with a stylesheet or script the CDN cached earlier.
  const url = (f) => `assets/${f}?v=${createHash('sha256').update(readFileSync(join(ROOT, 'src/assets', f))).digest('hex').slice(0, 10)}`;
  const css = ['style.css', ...assets.filter((f) => /^(fig-.*|landing)\.css$/.test(f))].map((f) => `\n<link rel="stylesheet" href="${url(f)}">`).join('');
  // Modules import each other by plain relative paths (./site.js); the import map sends those to the same hashed URLs.
  const imports = Object.fromEntries(assets.filter((f) => f.endsWith('.js')).map((f) => [`./assets/${f}`, `./${url(f)}`]));
  const js = `\n<script type="importmap">${JSON.stringify({ imports })}</script>` + [...assets.filter((f) => /^fig-.*\.js$/.test(f)), 'landing.js']
    .filter((f) => assets.includes(f)).map((f) => `\n<script type="module" src="${url(f)}"></script>`).join('');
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
  const foot = `<footer class="foot">
  <p>Every claim links to source at a pinned release: ${pins}.</p>
  <p>Something wrong or out of date? <a href="https://github.com/weiihann/evmclients/issues">Open an issue</a>.</p>
</footer>`;
  const outputs = {};
  for (const p of list) {
    const body = expand(p.body).replace(REF_RE, (raw) => renderRef(allRefs(raw)[0], lock));
    const html = layout
      .replaceAll('{{title}}', p.meta.title)
      .replaceAll('{{description}}', p.meta.description)
      .replace('{{nav}}', nav.replace(`data-page="${p.file}"`, `data-page="${p.file}" aria-current="page"`))
      .replace('{{foot}}', foot)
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
