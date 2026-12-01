// Figure registry. A page declares <figure class="fig" data-fig="name"></figure> and the build fills it.
// Every figure renders from src/data/state.mjs, so the seven clients stay consistent across the page.
import { trie } from './trie.mjs';

export const figs = { trie };

const RE = /<figure\b([^>]*\bdata-fig="([\w-]+)"[^>]*)>\s*<\/figure>/g;

export function expand(body) {
  return body.replace(RE, (m, attrs, name) => {
    if (!figs[name]) throw new Error(`unknown figure "${name}"`);
    return `<figure${attrs}>${figs[name]()}</figure>`;
  });
}
