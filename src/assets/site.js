// Shared page behavior and helpers. Figures import these; nothing here knows about a specific figure.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
