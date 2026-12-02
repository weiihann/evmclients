# evmclients

How Ethereum execution clients differ, one component at a time. Diagrams first, every claim linked to the exact source line at a pinned release.

Live: https://weiihann.github.io/evmclients/

## What's on the site

| Page | Covers |
|---|---|
| Overview | the eight parts every client has, as clickable blocks. Follow a block down the core. State & Storage opens; the rest are next. Where each part lives in each codebase sits in a drawer at the bottom |
| State & Storage | Geth only, for now. Every structure that holds a contract's storage, drawn as itself: this transaction's changes and undo log, the block's maps and prefetch cache, the diff layers and their lookup index, the disk layer's write buffer, frozen buffer and clean cache, then Pebble's memtable, WAL and levels. The contract's storage sits on top as numbered slots, each coloured by where a read would find it; pick one to follow. Read it and watch the lookup stop at the first structure that has it. Write it and push it down with End transaction, End block or Autoplay until it is flushed and compacted. Pause, Back and Next (or the arrow keys) walk through any action one step at a time. Under the machine: one slot's bytes in Pebble, and the inside of one file |

The machine is a scaled-down model of Geth with Geth's proportions; a table under it gives each toy size next to the real one. Every step it narrates links to the line that makes it true. Other clients come back one at a time. The seven-client path walk this replaced is in the git history at `ddd46c1`.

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
| Pebble (Geth's database) | Go | [`cockroachdb/pebble`](https://github.com/cockroachdb/pebble) | `v2.1.4` | [`2066be1`](https://github.com/cockroachdb/pebble/tree/2066be17d8122d056e0e1edf2d8a4213708f966c) |

To bump a client, change its `tag` and `commit`, re-clone it, run `npm run refs`, and fix any citation whose needle no longer matches.

## Layout

- `src/pages/*.html`: one page per component. The first line is a JSON meta comment (title, description, nav label, order).
- `src/figs/<name>.mjs`: a figure's build-time HTML, default export, auto-registered. `src/assets/fig-<name>.js` is its browser runtime and `src/assets/fig-<name>.css` its styles. Both are auto-linked.
- `src/data/geth.mjs`: every fact the State & Storage figures show, as a citation keyed by name. `src/figs/geth.mjs` draws the machine's frame and renders the citations into a hidden bank; `src/assets/fig-geth.js` holds the model (each read or write returns frames: a state, where it happened, hit or miss, one sentence and its citation keys) and animates them, cloning each step's links from the bank. `src/figs/gethdisk.mjs` is the static zoom under it.
- `src/assets/fonts/`: Inter and JetBrains Mono, SIL Open Font License.
- Citations are written as `[[client:path@needle|label]]` (first line containing `needle`), `[[client:path#L10-L20]]` or `[[client:dir/]]`.
  `npm run refs` resolves needles to line numbers against local clones and writes `refs.lock.json`. `node scripts/refs.mjs --prune` drops lock entries that no page or data file cites, without clones.
- `scripts/fetch-sources.sh [dir] [id...]` shallow-fetches each repo in `clients.json` at its pinned commit into `<dir>/<id>`, default `$HOME/dev/evmclients-src`.
- `npm run build` writes `_site/`. `.github/workflows/pages.yml` runs the tests, builds, and publishes `_site/` to the `gh-pages` branch on every push to `main`.

## Run it and test it

Needs Node 22 and Python 3 (for the local server).

```sh
npm test            # citations locked and re-verified, links and anchors resolve, ids unique, tags and CSS braces balanced
npm run serve       # build, then serve _site at http://localhost:8765
```

`npm test` works without the client sources. To resolve new citations and re-verify every cited line against the source, fetch each client at its pinned commit and run:

```sh
sh scripts/fetch-sources.sh                 # into $HOME/dev/evmclients-src
export EVMCLIENTS_SRC=$HOME/dev/evmclients-src
npm run refs && npm test     # "N re-verified against local clones" equals the citation count
```
