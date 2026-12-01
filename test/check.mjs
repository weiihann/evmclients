// Site checks: build, then verify citations, links, anchors and HTML tag balance.
import { existsSync, readFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build.mjs';
import { ROOT, pages, allRefs, readLock, refKey, clients } from '../lib.mjs';
import { expand } from '../src/figs/index.mjs';
import { cites } from '../src/cites.mjs';

const fails = [];
const fail = (m) => fails.push(m);
const out = mkdtempSync(join(tmpdir(), 'evmclients-'));
const { outputs } = build(out);

// 1. citations: every needle ref is locked, every lock entry is used, clients are known
const lock = readLock();
const used = new Set();
for (const r of await cites()) {
  const file = r.file ?? 'src/data';
  if (!clients[r.client]) fail(`${file}: unknown client ${r.client}`);
  if (r.label && r.label.includes('|')) fail(`${file}: citation label contains '|' (needle has a pipe?): ${r.raw}`);
  if (r.needle) {
    const k = refKey(r.client, r.path, r.needle);
    used.add(k);
    if (!lock[k]) fail(`${file}: unresolved citation ${r.raw}`);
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

{
  const { keccak256, utf8, hexToBytes, bytesToHex } = await import('../src/assets/keccak.js');
  const vectors = [['', 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'],
    ['abc', '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45'],
    ['d8dA6BF26964aF9D7eEd9e03E53415D37aA96045', '06e120c2c3547c60ee47f712d32e5acf38b35d1cc62e23b055a69bb88284c281'],
    ['0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', '06e120c2c3547c60ee47f712d32e5acf38b35d1cc62e23b055a69bb88284c281']];
  for (const [input, want] of vectors) {
    const got = bytesToHex(keccak256(/^(0x)?[0-9a-fA-F]{40}$/.test(input) ? hexToBytes(input) : utf8(input)));
    if (got !== want) fail(`keccak256(${JSON.stringify(input)}) = ${got}`);
  }
  if (bytesToHex(keccak256(new Uint8Array(32))) !== '290decd9548b62a8d60345a988386fc84ba6bc95484008f6362f93160ef3e563') fail('keccak256(bytes32(0))');
}

// the toy trie must commit to its leaves: a changed balance has to move the root
{
  const { demo, nibbleOf, leafHash, branchHash, hex } = await import('../src/assets/trie-demo.js');
  const root = (bobBal) => branchHash(Array.from({ length: 16 }, (_, i) => { const a = demo.find((x) => nibbleOf(x.addr) === i); return a ? leafHash(a.id, a.id === 'bob' ? bobBal : a.bal) : new Uint8Array(32); }));
  if (hex(root(50)) === hex(root(60))) fail('trie demo: the root does not change when a leaf changes');
  if (new Set(demo.map((a) => nibbleOf(a.addr))).size !== demo.length) fail('trie demo: two accounts share a first nibble');
}

// 4. every stylesheet's braces balance; one unclosed block silently drops every rule after it
for (const f of readdirSync(join(ROOT, 'src/assets')).filter((f) => f.endsWith('.css'))) {
  let depth = 0;
  for (const c of readFileSync(join(ROOT, 'src/assets', f), 'utf8')) { if (c === '{') depth++; else if (c === '}') depth--; }
  if (depth !== 0) fail(`${f}: braces unbalanced (depth ${depth} at end)`);
}

if (fails.length) { console.error(`FAIL (${fails.length})\n` + fails.join('\n')); process.exit(1); }
console.log(`ok: ${Object.keys(outputs).length} pages, ${used.size} pinned citations (${verified} re-verified against local clones)`);
