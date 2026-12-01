// Shared helpers for figure generators.
import { clients } from '../../lib.mjs';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const name = (id) => clients[id].name;

// `<div class="c-geth" data-client="geth">`: the client's colour arrives as --c, its id as data-client.
export const client = (id, cls = '') => `class="c-${id}${cls ? ' ' + cls : ''}" data-client="${id}"`;

export const sources = (list, label = 'Sources') =>
  `<details class="srcs"><summary>${label}</summary><div>${list.filter(Boolean).join(' ')}</div></details>`;

export const cites = (node) => {
  const out = [];
  const walk = (v) => {
    if (typeof v === 'string') { if (v.includes('[[')) out.push(v); return; }
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(node);
  return out;
};
