// Shared helpers: citation parsing and rendering.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const ROOT = new URL('.', import.meta.url).pathname;
export const clients = JSON.parse(readFileSync(join(ROOT, 'clients.json'), 'utf8'));

// [[client:path]]  [[client:path@needle]]  [[client:path#L10-L20]]  optional |label
// Needles may contain single ']' (e.g. []byte) but not ']]' or '|'.
export const REF_RE = /\[\[([a-z]+):([^@#|\]\s]+)(?:@((?:[^|\]]|\](?!\]))+)|#L(\d+)(?:-L(\d+))?)?(?:\|((?:[^\]]|\](?!\]))+))?\]\]/g;

export function pages() {
  const dir = join(ROOT, 'src/pages');
  return readdirSync(dir).filter((f) => f.endsWith('.html')).sort()
    .map((f) => ({ file: f, src: readFileSync(join(dir, f), 'utf8') }));
}

export function refKey(client, path, needle) {
  return needle ? `${client}:${path}@${needle}` : `${client}:${path}`;
}

export function allRefs(src) {
  return [...src.matchAll(REF_RE)].map((m) => ({
    raw: m[0], client: m[1], path: m[2], needle: m[3], line: m[4] && +m[4], end: m[5] && +m[5], label: m[6],
  }));
}

export function readLock() {
  try { return JSON.parse(readFileSync(join(ROOT, 'refs.lock.json'), 'utf8')); } catch { return {}; }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderRef(r, lock) {
  const c = clients[r.client];
  if (!c) throw new Error(`unknown client in ${r.raw}`);
  let line = r.line, end = r.end;
  if (r.needle) {
    const hit = lock[refKey(r.client, r.path, r.needle)];
    if (!hit) throw new Error(`unresolved ref ${r.raw} (run npm run refs)`);
    line = hit.line;
  }
  const anchor = line ? `#L${line}${end ? `-L${end}` : ''}` : '';
  const dir = r.path.endsWith('/');
  const url = `https://github.com/${c.repo}/${dir ? 'tree' : 'blob'}/${c.commit}/${r.path.replace(/\/$/, '')}${anchor}`;
  const base = dir ? r.path : r.path.split('/').pop();
  const label = r.label || (line ? `${base}:${line}` : base);
  const title = `${c.name} ${c.tag} · ${r.path}${line ? ` line ${line}` : ''}`;
  return `<a class="src src-${r.client}" href="${esc(url)}" title="${esc(title)}">${esc(label).replace(/_/g, '_<wbr>').replace(/([a-z0-9])([A-Z])/g, '$1<wbr>$2')}</a>`;
}
