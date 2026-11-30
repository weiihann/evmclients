# evmclients

How Ethereum execution clients differ, one component at a time, heavy on diagrams.
Every claim links to the exact source line at a pinned release.

Live: https://weiihann.github.io/evmclients/

## What's on the site

| Page | Covers |
|---|---|
| Overview | the eight parts every client has, an at-a-glance table, and where each part lives in each codebase |
| Storage | read and write paths, on-disk key layouts, how old state is served |
| State root | when and how each client hashes the trie, and how it parallelises the work |
| Block import | `newPayload` to canonical head, reorgs, catching up |
| Sync | snap, full, staged and snapshot-download strategies |
| Txpool | admission, sub-pools, eviction, replacement, gossip |
| Networking | RLPx, discovery, peer limits, eth and snap protocol versions |
| EVM | interpreter dispatch, gas, state access, precompiles, parallel execution, tracing |
| Engine API | ports, JWT, call ordering, payload building, method versions |
| JSON-RPC | defaults, limits, block tags, `eth_getLogs`, tracing namespaces |

The deep dives compare Geth, Nethermind, Besu, Erigon and Reth. ethrex and Nimbus have columns in every
at-a-glance table and on the overview; their deeper sections are not written yet.
Anything that was not traced in source is marked "not traced" or "none found" on the page.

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
| Nimbus | Nim | [`status-im/nimbus-eth1`](https://github.com/status-im/nimbus-eth1) | `v0.4.4` | [`7219184`](https://github.com/status-im/nimbus-eth1/tree/721918411e26d0a73f33d69d4967be9b84bccf59) |

To bump a client, change its `tag` and `commit`, re-clone it, run `npm run refs`, and fix any citation whose needle no longer matches.

## Layout

- `src/pages/*.html`: one page per component. The first line is a JSON meta comment (title, nav label, order).
- `src/layout.html`, `src/assets/`: shared shell, CSS and JS (client focus chips, full-size diagram dialog).
- Citations are written as `[[client:path@needle|label]]` (first line containing `needle`), `[[client:path#L10-L20]]` or `[[client:dir/]]`.
  `npm run refs` resolves needles to line numbers against local clones and writes `refs.lock.json`.
- `npm run build` writes `_site/`. `.github/workflows/pages.yml` runs the tests, builds, and publishes `_site/` to the `gh-pages` branch on every push to `main`.

## Run it and test it

Needs Node 22 and Python 3 (for the local server).

```sh
npm test            # every citation is locked, links and anchors resolve, markup is sane
npm run serve       # build, then serve _site at http://localhost:8765
```

`npm test` works without the client sources. To also re-verify every cited line against the source, clone each
client at its pinned commit into `$EVMCLIENTS_SRC/<id>` (ids are the keys in `clients.json`) and run:

```sh
export EVMCLIENTS_SRC=/path/to/clones
npm run refs && npm test   # "N re-verified against local clones" should equal the citation count
```
