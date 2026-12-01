// Figure registry. A page declares <figure class="fig" data-fig="name"></figure> and the build fills it
// with the default export of src/figs/<name>.mjs. Every figure renders from src/data/state.mjs,
// so the seven clients stay consistent across the page. Drop a file in, it is live.
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));
export const figs = {};
for (const f of readdirSync(here).filter((f) => f.endsWith('.mjs') && !/^(index|ui)\.mjs$/.test(f))) {
  figs[f.replace(/\.mjs$/, '')] = (await import(`./${f}`)).default;
}

const RE = /<figure\b([^>]*\bdata-fig="([\w-]+)"[^>]*)>\s*<\/figure>/g;

export function expand(body) {
  return body.replace(RE, (m, attrs, name) => {
    if (!figs[name]) throw new Error(`unknown figure "${name}"`);
    return `<figure${attrs}>${figs[name]()}</figure>`;
  });
}
