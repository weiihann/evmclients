# evmclients

How Ethereum execution clients differ, one component at a time. Diagrams first, every claim linked to the exact source line at a pinned release.

Live: https://weiihann.github.io/evmclients/

## What's on the site

| Page | Covers |
|---|---|
| Overview | the eight parts every client has, as clickable blocks. Follow a block down the core. State & Storage opens; the rest are next. Where each part lives in each codebase sits in a drawer at the bottom |
| State & Storage | the execution path of a storage slot in 12 steps: SLOAD and SSTORE through this block's memory, the cross-block cache and the database, then through the state root, commit and flush. Pick two clients, then press play or step with the arrows. The first and last steps show both whole paths as a map |

One figure, built from a shared data model, renders every step. Each client's path is a trace file of hops, and every hop is a plain-language card whose label links to its line in the pinned source. Function names appear only in the Sources drawer. The earlier text-heavy deep dives remain in the git history.

## Pinned versions

From [`clients.json`](clients.json). Every citation resolves against these commits.

| Client | Language | Repo | Tag | Commit |
|---|---|---|---|---|
| Geth | Go | [`ethereum/go-ethereum`](https://github.com/ethereum/go-ethereum) | `v1.17.10` | [`1df30b1`](https://github.com/ethereum/go-ethereum/tree/1df30b18d9ed35ee9d28ffd4648442c2204554ad) |
| Nethermind | C# | [`NethermindEth/nethermind`](https://github.com/NethermindEth/nethermind) | `2.2.2` | [`be20112`](https://github.com/NethermindEth/nethermind/tree/be201120899ea9cdaab1444b89878c56d1a5a4ad) |
| Besu | Java | [`hyperledger/besu`](https://github.com/hyperledger/besu) | `26.11.3` | [`88978bb`](https://github.com/hyperledger/besu/tree/88978bb4849f97fc0413636d243bbbe0b90c47f1) |
| Erigon | Go | [`erigontech/erigon`](https://github.com/erigontech/erigon) | `v3.8.2` | [`8a3f3b2`](https://github.com/erigontech/erigon/tree/8a3f3b2c7a34429f101e9a9d05b861120c8e4d77) |
| Reth | Rust | [`paradigmxyz/reth`](https://github.com/paradigmxyz/reth) | `v2.11.0` | [`b9abbcc`](https://github.com/paradigmxyz/reth/tree/b9abbcc1b982755baa9021e6874e2e58936ca65f) |
| evm2 (Reth's EVM) | Rust | [`alloy-rs/evm2`](https://github.com/alloy-rs/evm2) | `66687c1` | [`66687c1`](https://github.com/alloy-rs/evm2/tree/66687c18b34d3bdbb899f5eb7605070615c03475) |
| ethrex | Rust | [`lambdaclass/ethrex`](https://github.com/lambdaclass/ethrex) | `v32.0.0` | [`9a1184a`](https://github.com/lambdaclass/ethrex/tree/9a1184a9d94b4db0221ce7b980d9c71ac558aeb0) |
| Nimbus | Nim | [`status-im/nimbus-eth1`](https://github.com/status-im/nimbus-eth1) | `v0.4.4` | [`7219184`](https://github.com/status-im/nimbus-eth1/tree/721918411e26d0a73f33d69f4967be9b84bccf59) |

To bump a client, change its `tag` and `commit`, re-clone it, run `npm run refs`, and fix any citation whose needle no longer matches.

## Layout

- `src/pages/*.html`: one page per component. The first line is a JSON meta comment (title, nav label, order, `deck` for a step walk).
- `src/data/path.mjs`: the seven stages of the execution path (opcode, this block, cross-block cache, database, root, commit, flush). Each stage has the question it answers, what every client does there, and what varies.
- `src/data/trace-<client>.mjs`: one client's path through the stages. A hop has a `kind` (the colour of its card), a `label` and a `note` in the reader's words, and the `sym`, `file` and `needle` that pin it to a line. `src/data/plain.mjs` lints `label`, `note` and `take` for code names. `src/data/trace-template.mjs` shows the shape.
- `src/data/steps.mjs` is the walk: per step the figure, the state to put it in, and one line of narration.
- `src/figs/<name>.mjs`: a figure's build-time HTML, default export, auto-registered. `src/assets/fig-<name>.js` is its browser runtime and `src/assets/fig-<name>.css` its styles. Both are auto-linked. A runtime registers a `set(state)` in `src/assets/ctrl.js`, and `src/assets/deck.js` drives the walk through it. The pair of clients on a State & Storage step lives in the URL as `#step:A:B`.
- `src/assets/fonts/`: Inter and JetBrains Mono, SIL Open Font License.
- Citations are written as `[[client:path@needle|label]]` (first line containing `needle`), `[[client:path#L10-L20]]` or `[[client:dir/]]`.
  `npm run refs` resolves needles to line numbers against local clones and writes `refs.lock.json`. `node scripts/refs.mjs --prune` drops lock entries that no page or data file cites, without clones.
- `scripts/fetch-sources.sh [dir] [id...]` shallow-fetches each client at its pinned commit into `<dir>/<id>`, default `$HOME/dev/evmclients-src`. `scripts/check-traces.mjs` prints every hop as `[kind] label — note` next to the line it lands on, and fails when the line does not carry the hop's symbol or the text contains a code name.
- `npm run build` writes `_site/`. `.github/workflows/pages.yml` runs the tests, builds, and publishes `_site/` to the `gh-pages` branch on every push to `main`.

## Run it and test it

Needs Node 22 and Python 3 (for the local server).

```sh
npm test            # citations locked, every traced hop's symbol on its locked line, links and anchors resolve, ids unique, tags and CSS braces balanced
npm run serve       # build, then serve _site at http://localhost:8765
```

`npm test` works without the client sources. To resolve new citations and re-verify every cited line against the source, fetch each client at its pinned commit and run:

```sh
sh scripts/fetch-sources.sh                 # into $HOME/dev/evmclients-src
export EVMCLIENTS_SRC=$HOME/dev/evmclients-src
npm run refs && npm test     # "N re-verified against local clones" equals the citation count
node scripts/check-traces.mjs # every hop lands on a line that carries its symbol
```

To add a client, copy `src/data/trace-template.mjs` to `src/data/trace-<client>.mjs`, add the client to `clients.json`, trace its paths in the source, and run the three commands above until both checks pass.
