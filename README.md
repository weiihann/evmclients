# evmclients

How Ethereum execution clients differ, one component at a time, heavy on diagrams.
Clients: Geth, Nethermind, Besu, Erigon, Reth (Ethrex and Nimbus-eth1 planned).

Live: https://weiihann.github.io/evmclients/

## Rules

- Every claim links to source at a pinned release (`clients.json`).
- Anything not traced is marked `unverified`.

## Layout

- `src/pages/*.html`: one page per component. The first line is a JSON meta comment.
- `src/layout.html`, `src/assets/`: shared shell, CSS, JS.
- Citations are written as `[[client:path@needle|label]]`, `[[client:path#L10-L20]]` or `[[client:dir/]]`.
  `npm run refs` resolves needles to line numbers against local clones and writes `refs.lock.json`.
- `npm test` checks every citation is locked (and re-verifies lines when the clones exist), plus links, anchors and markup.
- `npm run build` writes `_site/`. A workflow publishes it to the `gh-pages` branch on every push to `main`.

## Working locally

```sh
# clone each client at the commit in clients.json into $EVMCLIENTS_SRC/<client>
export EVMCLIENTS_SRC=/path/to/clones
npm run refs && npm test && npm run serve   # http://localhost:8765
```
