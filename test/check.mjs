// Site checks: build, then verify citations, links, anchors and HTML tag balance.
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build.mjs';
import { pages, allRefs, readLock, refKey, clients } from '../lib.mjs';
import { expand } from '../src/figs/index.mjs';

const fails = [];
const fail = (m) => fails.push(m);
const out = mkdtempSync(join(tmpdir(), 'evmclients-'));
const { outputs } = build(out);

// 1. citations: every needle ref is locked, every lock entry is used, clients are known
const lock = readLock();
const used = new Set();
for (const { file, src } of pages()) {
  for (const r of allRefs(expand(src))) {
    if (!clients[r.client]) fail(`${file}: unknown client ${r.client}`);
    if (r.label && r.label.includes('|')) fail(`${file}: citation label contains '|' (needle has a pipe?): ${r.raw}`);
    if (r.needle) {
      const k = refKey(r.client, r.path, r.needle);
      used.add(k);
      if (!lock[k]) fail(`${file}: unresolved citation ${r.raw}`);
    }
  }
}
for (const k of Object.keys(lock)) if (!used.has(k)) fail(`refs.lock.json: stale entry ${k}`);

// 2. optional: when pinned clones exist locally, confirm each locked line still holds its needle
const SRC = process.env.EVMCLIENTS_SRC || '/workspace/evmclients-src';
let verified = 0;
for (const [k, { line }] of Object.entries(lock)) {
  const m = k.match(/^([a-z]+):([^@]+)@(.*)$/s);
  const f = join(SRC, m[1], m[2]);
  if (!existsSync(f)) continue;
  const text = readFileSync(f, 'utf8').split('\n')[line - 1] ?? '';
  if (!text.includes(m[3])) fail(`citation drift: ${k} not on line ${line}`);
  verified++;
}

// 3. rendered HTML: no raw citation syntax, anchors/links resolve, ids unique, tags balanced
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
  'path', 'line', 'rect', 'circle', 'polygon', 'polyline', 'ellipse', 'stop', 'use']);
for (const [file, html] of Object.entries(outputs)) {
  if (html.includes('[[') || html.includes(']]')) fail(`${file}: unrendered citation syntax`);
  if (/\{\{\w+\}\}/.test(html)) fail(`${file}: unfilled template slot`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) fail(`${file}: duplicate ids ${[...new Set(dup)].join(', ')}`);
  for (const [, href] of html.matchAll(/\shref="([^"]+)"/g)) {
    if (/^(https?:|mailto:)/.test(href)) continue;
    const [path, hash] = href.split('#');
    const target = path === '' ? file : path === './' ? 'index.html' : path;
    if (!outputs[target] && !existsSync(join(out, target))) { fail(`${file}: broken link ${href}`); continue; }
    if (hash && outputs[target] && !new RegExp(`\\sid="${hash}"`).test(outputs[target])) fail(`${file}: missing anchor ${href}`);
  }
  for (const [, src] of html.matchAll(/\ssrc="([^"]+)"/g)) if (!/^https?:/.test(src) && !existsSync(join(out, src))) fail(`${file}: missing asset ${src}`);
  const stack = [];
  const clean = html.replace(/<!--.*?-->/gs, '').replace(/<(script|style)\b[^>]*>.*?<\/\1>/gs, '');
  for (const [tag, close, name, , self] of clean.matchAll(/<(\/?)([a-zA-Z][\w-]*)\b([^>]*?)(\/?)>/g)) {
    const n = name.toLowerCase();
    if (self || VOID.has(n) || n === '!doctype') continue;
    if (!close) { stack.push(n); continue; }
    const top = stack.pop();
    if (top !== n) { fail(`${file}: tag mismatch, expected </${top}> got ${tag}`); break; }
  }
  if (stack.length) fail(`${file}: unclosed tags ${stack.slice(-5).join(',')}`);
}

if (fails.length) { console.error(`FAIL (${fails.length})\n` + fails.join('\n')); process.exit(1); }
console.log(`ok: ${Object.keys(outputs).length} pages, ${used.size} pinned citations (${verified} re-verified against local clones)`);
