// Shared helpers for figure generators.
import { clients } from '../../lib.mjs';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const name = (id) => clients[id].name;
export const tag = (id, c = '') => clients[id].tag;

// `<div class="c-geth" data-client="geth">` so the global client filter can dim it.
export const client = (id, cls = '') => `class="c-${id}${cls ? ' ' + cls : ''}" data-client="${id}"`;

// Collapsible source pills. Keeps citations one click away without filling the diagram.
export const sources = (list, label = 'Sources') =>
  `<details class="srcs"><summary>${label}</summary><div>${list.filter(Boolean).join(' ')}</div></details>`;

// All citations inside one object or array of the data model.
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

export const legend = (items) => `<div class="legend">${items.map(([k, t]) => `<span class="lg-${k}">${t}</span>`).join('')}</div>`;

// A chip group for the global client filter. Mirrors update together through body[data-focus].
export const chips = (extra = '') => `<div class="chips" ${extra}>
<button class="chip" data-focus-client="all" aria-pressed="true">all</button>
${Object.keys(clients).map((id) => `<button class="chip c-${id}" data-focus-client="${id}" aria-pressed="false">${id}</button>`).join('')}
</div>`;

export const hex = (n, w = 2) => n.toString(16).padStart(w, '0');
