// State and storage facts per client, at the releases pinned in clients.json.
// Every `src` is a citation the build expands into a pinned source link.
// Diagrams in src/figs/ render from this file. Nothing here is rendered by hand twice.

export const order = ['geth', 'nethermind', 'besu', 'erigon', 'reth', 'ethrex', 'nimbus'];

// Where each client keeps the read copy and the proof copy of state.
export const copies = {
  geth: {
    read: { key: '"a" + keccak(address)', where: 'flat snapshot in the path database', src: '[[geth:core/rawdb/schema.go@SnapshotAccountPrefix = []byte("a")|schema.go]]' },
    proof: { key: 'path in the trie', where: 'all trie nodes, path scheme by default', full: true, src: '[[geth:core/rawdb/accessors_trie.go@return PathScheme, nil // use default scheme for empty database|accessors_trie.go]]' },
  },
  nethermind: {
    read: { key: 'keccak(address)[0..20]', where: 'RocksDB flat Account column', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs@State: Account data keyed by truncated address hash (20 bytes)|BaseFlatPersistence.cs]]' },
    proof: { key: 'path in the trie', where: 'all trie nodes, in the same snapshot bundle', full: true, src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs@StateTree tree = new(new StateTrieStoreAdapter(_snapshotBundle), _logManager)|FlatWorldStateScope.cs]]' },
  },
  besu: {
    read: { key: 'keccak(address)', where: 'RocksDB ACCOUNT_INFO_STATE', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/flat/BonsaiFullFlatDbStrategy.java@storage.get(ACCOUNT_INFO_STATE, accountHash.getBytes().toArrayUnsafe()).map(Bytes::wrap);|BonsaiFullFlatDbStrategy.java]]' },
    proof: { key: 'location in the trie', where: 'all trie nodes (Bonsai)', full: true, src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/trienode/TrieNodeKey.java@A trie node is keyed by its location (nibble path) in the world state trie|TrieNodeKey.java]]' },
  },
  erigon: {
    read: { key: 'the plain 20-byte address', where: 'accounts domain', src: '[[erigon:execution/state/rw_v3.go@func (r *ReaderV3) ReadAccountByPlainAddr(|rw_v3.go]]' },
    proof: { key: 'nibble prefix', where: 'branch data only, in the commitment domain. No trie nodes.', full: false, src: '[[erigon:execution/commitment/commitmentdb/commitment_context.go@return sdc.putter.DomainPut(kv.CommitmentDomain, prefix, data, sdc.txNum, prevData)|commitment_context.go]]' },
  },
  reth: {
    read: { key: 'keccak(address)', where: 'MDBX HashedAccounts', src: '[[reth:crates/storage/storage-overlay/src/provider.rs@.get_by_encoded_key::<tables::HashedAccounts>(&hashed_address)|provider.rs]]' },
    proof: { key: 'nibble path', where: 'branch nodes only, in AccountsTrie and StoragesTrie', full: false, src: '[[reth:crates/storage/db-api/src/tables/mod.rs@type Value = BranchNodeCompact;|BranchNodeCompact]]' },
  },
  ethrex: {
    read: { key: 'keccak(address) as 64 nibbles', where: 'flat leaf tables in RocksDB', src: '[[ethrex:crates/storage/trie.rs@account leaf at 65 bytes, storage leaf at 131 bytes|trie.rs]]' },
    proof: { key: 'path in the trie', where: 'inner nodes only, in trie tables', full: false, src: '[[ethrex:crates/storage/api/tables.rs@pub const ACCOUNT_TRIE_NODES: &str = "account_trie_nodes";|tables.rs]]' },
  },
  nimbus: {
    read: { key: 'none on disk', where: 'an in-memory cache maps account paths to leaves', src: '[[nimbus:execution_chain/db/aristo/aristo_desc.nim@accLeaves*: ConcurrentLruCache[Hash32, CachedAccLeaf]|aristo_desc.nim]]' },
    proof: { key: '(root vertex ID, vertex ID)', where: 'all trie vertices, in a RocksDB column family', full: true, src: '[[nimbus:execution_chain/db/core_db/backend/aristo_rocksdb.nim@@[($AristoCFs.VtxCF, acfOpts)] & KvtCFs.items().toSeq().mapIt(($it, kcfOpts))|aristo_rocksdb.nim]]' },
  },
};

// The read path for eth_getBalance at the head. `holds` is the range of "blocks since this key was
// last written" for which the layer holds the newest version. `maybe` marks a layer that may hold it.
export const read = {
  geth: {
    entry: { k: 'RPC: state at the block root', d: 'Opens a StateDB at the header root, or falls back to the historical reader.', src: '[[geth:internal/ethapi/api.go@func (api *BlockChainAPI) GetBalance(|GetBalance]] [[geth:eth/api_backend.go@stateDb, err = b.eth.BlockChain().HistoricState(|api_backend.go]]' },
    layers: [
      { kind: 'mem', k: 'Live state objects', d: 'Accounts this StateDB already loaded.', src: '[[geth:core/state/statedb.go@if obj := s.stateObjects[addr]; obj != nil {|statedb.go]]' },
      { kind: 'mem', k: 'Diff layers, up to 128', d: 'One in-memory layer per recent block. An index jumps to the newest layer that changed the account.', src: '[[geth:triedb/pathdb/layertree.go@func (tree *layerTree) lookupAccount(|lookupAccount]] [[geth:triedb/pathdb/config.go@maxDiffLayers = 128|config.go]]', holds: [0, 127] },
      { kind: 'mem', k: 'Disk-layer write buffer', d: 'State merged from old diff layers, not yet flushed.', src: '[[geth:triedb/pathdb/disklayer.go@func (dl *diskLayer) account(|disklayer.go]]', maybe: [128, Infinity] },
      { kind: 'cache', k: 'Clean state cache', d: 'A fastcache of flat values read from disk.', src: '[[geth:triedb/pathdb/disklayer.go@if blob, found := dl.states.HasGet(nil, hash[:]); found {|disklayer.go]]' },
      { kind: 'disk', k: 'Pebble, flat account', d: 'Key "a" + keccak(address).', src: '[[geth:triedb/pathdb/disklayer.go@blob := rawdb.ReadAccountSnapshot(dl.db.diskdb, hash)|ReadAccountSnapshot]]', maybe: [128, Infinity] },
      { kind: 'disk', k: 'Fallback: trie walk', d: 'Last in the reader list, used when flat data cannot answer.', src: '[[geth:core/state/database_mpt.go@// Configure the trie reader, which is expected to be available as the|database_mpt.go]]', alt: true },
    ],
  },
  nethermind: {
    entry: { k: 'RPC: snapshot bundle for the block', d: 'The flat reader gathers a read-only bundle of snapshots for the block state ID.', src: '[[nethermind:src/Nethermind/Nethermind.JsonRpc/Modules/Eth/EthRpcModule.cs@public Task<ResultWrapper<UInt256?>> eth_getBalance(|eth_getBalance]] [[nethermind:src/Nethermind/Nethermind.State.Flat/FlatStateReader.cs@using ReadOnlySnapshotBundle reader = GatherForRead(baseBlock);|FlatStateReader.cs]]' },
    layers: [
      { kind: 'mem', k: 'In-memory snapshots, newest first', d: 'Each snapshot holds the keys written between two states. Some cover one block, compacted ones cover many.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/ReadOnlySnapshotBundle.cs@for (int i = snapshots.Count - 1; i >= 0; i--)|ReadOnlySnapshotBundle.cs]] [[nethermind:src/Nethermind/Nethermind.State.Flat/Snapshot.cs@Snapshot are written keys between state From to state To.|Snapshot.cs]]', holds: [0, 127] },
      { kind: 'file', k: 'Persisted-snapshot tier', d: 'Snapshots moved to sorted on-disk tables. Still above RocksDB, serves deep reorgs.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/ReadOnlySnapshotBundle.cs@persistedSnapshots.TryGetAccount(address, out Account? persistedAccount)|ReadOnlySnapshotBundle.cs]] [[nethermind:src/Nethermind/Nethermind.State.Flat/PersistedSnapshots/PersistedSnapshot.cs@A persisted snapshot backed by a single-level|PersistedSnapshot.cs]]', maybe: [128, Infinity] },
      { kind: 'disk', k: 'RocksDB flat Account column', d: 'Key: the first 20 bytes of keccak(address).', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/ReadOnlySnapshotBundle.cs@Account? account = persistenceReader.GetAccount(address);|persistenceReader]] [[nethermind:src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs@State: Account data keyed by truncated address hash (20 bytes)|BaseFlatPersistence.cs]]', maybe: [128, Infinity] },
    ],
    note: { d: 'Nodes that already have a trie-based state DB keep using it. Only fresh syncs use the flat DB by default.', src: '[[nethermind:src/Nethermind/Nethermind.Db/IFlatDbConfig.cs@A node that already has a patricia-trie state DB keeps using it regardless of this setting|IFlatDbConfig.cs]]' },
  },
  besu: {
    entry: { k: 'RPC: world state for the block', d: 'Asks the world-state archive for the block state without moving the head.', src: '[[besu:ethereum/api/src/main/java/org/hyperledger/besu/ethereum/api/query/BlockchainQueries.java@.getWorldState(withBlockHeaderAndNoUpdateNodeHead(blockHeader))|BlockchainQueries.java]]' },
    layers: [
      { kind: 'mem', k: 'Cached world state, rolled to the block', d: 'Takes the cached state for the block, or the nearest one, and rolls it with trie logs. Refuses blocks 512 or more behind the head.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/provider/PathBasedWorldStateProvider.java@.or(() -> worldStateCacheManager.getNearestWorldState(blockHeader))|PathBasedWorldStateProvider.java]] [[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/worldstate/ExtraStorageConfiguration.java@long DEFAULT_MAX_LAYERS_TO_LOAD = 512;|512]]' },
      { kind: 'mem', k: 'Layered storage', d: 'An in-memory layer over a snapshot of the database.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/BonsaiWorldStateLayerStorage.java@public Optional<Bytes> getAccount(final Hash accountHash) {|BonsaiWorldStateLayerStorage.java]]' },
      { kind: 'cache', k: 'Cross-block cache, off by default', d: 'A versioned account and slot cache that survives across blocks.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/worldstate/ExtraStorageConfiguration.java@boolean DEFAULT_BONSAI_CROSS_BLOCK_CACHE_ENABLED = false;|ExtraStorageConfiguration.java]]' },
      { kind: 'disk', k: 'RocksDB ACCOUNT_INFO_STATE', d: 'Key: keccak(address). A direct read in full flat mode, the default.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/flat/BonsaiFullFlatDbStrategy.java@storage.get(ACCOUNT_INFO_STATE, accountHash.getBytes().toArrayUnsafe()).map(Bytes::wrap);|BonsaiFullFlatDbStrategy.java]] [[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/worldstate/ExtraStorageConfiguration.java@boolean DEFAULT_FULL_FLAT_DB_ENABLED = true;|full flat default]]', holds: [0, Infinity] },
      { kind: 'disk', k: 'Trie fallback, partial flat mode', d: 'A missing flat entry is resolved through trie nodes stored by location.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/flat/BonsaiPartialFlatDbStrategy.java@after a snapsync/fastsync we only have the trie branches.|BonsaiPartialFlatDbStrategy.java]]', alt: true },
    ],
  },
  erigon: {
    entry: { k: 'RPC: latest or historical reader', d: 'The latest block uses a reader backed by a state cache. Older blocks get a history reader pinned to a transaction number.', src: '[[erigon:rpc/jsonrpc/eth_accounts.go@func (api *APIImpl) GetBalance(|GetBalance]] [[erigon:rpc/rpchelper/helper.go@return CreateLatestCachedStateReader(cacheView, tx), nil|helper.go]]' },
    layers: [
      { kind: 'cache', k: 'RPC state cache view', d: 'A cache view bound to the read transaction.', src: '[[erigon:rpc/rpchelper/helper.go@cacheView, err := stateCache.View(ctx, tx)|helper.go]]' },
      { kind: 'disk', k: 'MDBX accounts domain', d: 'Key: the plain 20-byte address. Checked before the files.', src: '[[erigon:execution/state/rw_v3.go@func (r *ReaderV3) ReadAccountByPlainAddr(|rw_v3.go]] [[erigon:db/state/domain.go@v, foundStep, found, err = dt.getLatestFromDb(key, roTx, maxStep)|domain.go]]', holds: [0, Infinity] },
      { kind: 'file', k: 'Frozen .kv files, newest to oldest', d: 'On a database miss, each file existence filter (.kvei) is checked before its index and data are read.', src: '[[erigon:db/state/domain.go@// Walk newest→oldest; skip files starting strictly after maxTxNum so a key\'s|getLatestFromFiles]] [[erigon:db/state/domain.go@//  - .kvei - key -> existence (bloom filter)|file schema]]', maybe: [0, Infinity] },
    ],
    note: { d: 'During block execution, reads check the in-memory write batch before the database.', src: '[[erigon:db/state/execctx/domain_shared.go@v, step, ok = sd.mem.GetLatest(domain, key)|domain_shared.go]]' },
  },
  reth: {
    entry: { k: 'RPC: state provider for the block', d: 'If the block is still in memory, its state comes from the in-memory canonical chain. Otherwise from the database.', src: '[[reth:crates/rpc/rpc-eth-api/src/helpers/state.rs@self.spawn_blocking_io_with_state(block_id.unwrap_or_default(), |state.rs]] [[reth:crates/storage/provider/src/providers/blockchain_provider.rs@if let Some(state) = self.canonical_in_memory_state.state_by_hash(hash) {|blockchain_provider.rs]]' },
    layers: [
      { kind: 'mem', k: 'Execution overlay', d: 'Accounts changed by executed blocks above the database tip.', src: '[[reth:crates/storage/storage-overlay/src/provider.rs@if let Some(account) = overlay.accounts().get(address) {|provider.rs]]', holds: [0, 4], maybe: [5, 49] },
      { kind: 'hist', k: 'History lookup, older blocks only', d: 'The history index says whether the value is in a changeset or in current state.', src: '[[reth:crates/storage/storage-overlay/src/provider.rs@HistoryInfo::InChangeset(changeset_block_number) => self|provider.rs]]', alt: true },
      { kind: 'disk', k: 'MDBX HashedAccounts', d: 'Key: keccak(address). v1 datadirs read PlainAccountState by address instead.', src: '[[reth:crates/storage/storage-overlay/src/provider.rs@.get_by_encoded_key::<tables::HashedAccounts>(&hashed_address)|provider.rs]]', holds: [50, Infinity], maybe: [0, 49] },
    ],
    note: { d: 'Block execution reads through a cross-block execution cache first.', src: '[[reth:crates/engine/execution-cache/src/lib.rs@Cross-block execution cache for payload processing.|execution-cache]]' },
  },
  ethrex: {
    entry: { k: 'RPC: StateView at the state root', d: 'Opens a StateView at the root, or None when the node does not have that state.', src: '[[ethrex:crates/storage/store.rs@/// Opens a [`StateView`] of `state_root`, or `None` when the node does not|store.rs]]' },
    layers: [
      { kind: 'mem', k: 'Diff layer for the block', d: 'One layer per block, kept in a layer cache.', src: '[[ethrex:crates/storage/layering.rs@pub struct TrieLayerCache {|TrieLayerCache]]', holds: [0, 127] },
      { kind: 'disk', k: 'RocksDB flat leaf tables', d: 'Written 128 blocks behind the head. Account key: keccak(address) as 64 nibbles plus a terminator.', src: '[[ethrex:crates/storage/store.rs@pub const DB_COMMIT_THRESHOLD: usize = 128;|store.rs]] [[ethrex:crates/storage/trie.rs@account leaf at 65 bytes, storage leaf at 131 bytes|trie.rs]]', holds: [128, Infinity] },
    ],
  },
  nimbus: {
    entry: { k: 'RPC: state from the forked chain', d: 'State queries read the per-block frames above the base.', src: '[[nimbus:execution_chain/core/chain/forked_chain.nim@# so we can answer state queries about history that deep.|forked_chain.nim]]' },
    layers: [
      { kind: 'mem', k: 'Frames above the base', d: 'One frame per block above a base kept at least 128 blocks behind the head.', src: '[[nimbus:execution_chain/core/chain/forked_chain.nim@BaseDistance = 128\'u64|forked_chain.nim]]', holds: [0, 127] },
      { kind: 'cache', k: 'Leaf cache', d: 'An in-memory cache maps account paths to leaves. No flat table on disk.', src: '[[nimbus:execution_chain/db/aristo/aristo_desc.nim@accLeaves*: ConcurrentLruCache[Hash32, CachedAccLeaf]|aristo_desc.nim]]' },
      { kind: 'hist', k: 'Below the base', d: 'The RPC answers "Historical data not available".', src: '[[nimbus:execution_chain/rpc/server_api.nim@return err("Historical data not available")|server_api.nim]]', stops: [128, Infinity] },
    ],
  },
};

// The write path for one imported block, and the rule the block machine simulates.
// rule: depth = fold once more than `depth` blocks are in memory, keep = blocks left in memory after a persist,
// fcu = durable on every forkchoiceUpdated, finality = persist once final and at least `depth` deep.
export const write = {
  geth: {
    steps: [
      { kind: 'mem', k: 'Commit the StateDB.', d: 'Hash the dirty tries and collect changed nodes and flat values.', src: '[[geth:core/state/statedb.go@root := s.IntermediateRoot(rules)|statedb.go]]' },
      { kind: 'disk', k: 'Block data in parallel.', d: 'Block, receipts and preimages go to the database in their own batch.', src: '[[geth:core/blockchain.go@rawdb.WriteBlock(batch, block)|blockchain.go]]' },
      { kind: 'mem', k: 'New diff layer.', d: 'Trie nodes and state become a layer on top of the parent.', src: '[[geth:core/state/database_mpt.go@return db.triedb.Update(update.Root, update.OriginRoot, update.BlockNumber, update.Nodes, &triedb.StateSet{|database_mpt.go]]' },
      { kind: 'mem', k: 'Cap at 128.', d: 'Layers beyond 128 fold into the disk layer.', src: '[[geth:triedb/pathdb/database.go@return db.tree.cap(root, maxDiffLayers)|database.go]]' },
      { kind: 'hist', k: 'History first.', d: 'State history for the folded layer is written before any state, so a crash can roll back.', src: '[[geth:triedb/pathdb/disklayer.go@// Construct and store the histories first. If crash happens after storing|disklayer.go]]' },
      { kind: 'mem', k: 'Merge into the buffer.', d: 'The layer merges into the disk layer write buffer.', src: '[[geth:triedb/pathdb/disklayer.go@combined := dl.buffer.commit(bottom.nodes.nodeSet, bottom.states.stateSet)|disklayer.go]]' },
      { kind: 'disk', k: 'Flush when full.', d: 'A full buffer (64 MiB default) is frozen and written as one Pebble batch.', src: '[[geth:triedb/pathdb/buffer.go@// Flush all mutations in a single batch|buffer.go]] [[geth:triedb/pathdb/config.go@defaultBufferSize = 64 * 1024 * 1024|config.go]]' },
    ],
    sim: { rule: 'depth', depth: 128, keep: 0, buffer: 64, perBlock: 0.5, crash: 'Diff layers exist only in memory. A crash re-executes the blocks above the flushed buffer.' },
  },
  nethermind: {
    steps: [
      { kind: 'mem', k: 'Write buffer.', d: 'Execution writes into a mutable snapshot bundle.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/SnapshotBundle.cs@A mutable bundle wrapping a|SnapshotBundle.cs]]' },
      { kind: 'mem', k: 'Commit to a snapshot.', d: 'The block changes become a new snapshot from the parent state ID to the new one.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs@(Snapshot? newSnapshot, TransientResource? cachedResource) = _snapshotBundle.CollectAndApplySnapshot(_currentStateId, newStateId, shouldAddSnapshot);|FlatWorldStateScope.cs]]' },
      { kind: 'mem', k: 'Compact.', d: 'Snapshots merge into larger ones every 32 blocks by default.', src: '[[nethermind:src/Nethermind/Nethermind.Db/FlatDbConfig.cs@public ulong CompactSize { get; set; } = 32;|CompactSize]]' },
      { kind: 'disk', k: 'Persist on finality.', d: 'Once finality passes a boundary, the snapshot up to it goes to RocksDB. At least 128 blocks stay in memory.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs@// ---- Phase 1: persistence to RocksDB ----|PersistenceManager.cs]] [[nethermind:src/Nethermind/Nethermind.Db/FlatDbConfig.cs@public ulong MinReorgDepth { get; set; } = 128;|MinReorgDepth]]' },
      { kind: 'disk', k: 'One batch, many columns.', d: 'Accounts, storage and trie-node columns go out in one RocksDB write batch.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/Persistence/RocksDbPersistence.cs@IColumnsWriteBatch<FlatDbColumns> batch = db.StartWriteBatch();|RocksDbPersistence.cs]]' },
      { kind: 'file', k: 'Long non-finality.', d: 'If finality stalls, older snapshots move to the persisted tier, which covers up to 90,000 blocks.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs@// ---- Phase 2: conversion to the persisted-snapshot tier ----|PersistenceManager.cs]] [[nethermind:src/Nethermind/Nethermind.Db/FlatDbConfig.cs@public ulong LongFinalityMaxReorgDepth { get; set; } = 90000;|90000]]' },
    ],
    sim: { rule: 'finality', depth: 128, keep: 0, finality: 64, crash: 'Snapshots above the persisted point exist only in memory. A crash re-executes from there.' },
  },
  besu: {
    steps: [
      { kind: 'mem', k: 'Accumulate.', d: 'Transactions update an in-memory accumulator of account, storage and code changes.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/worldview/accumulator/BonsaiWorldStateUpdateAccumulator.java|BonsaiWorldStateUpdateAccumulator.java]]' },
      { kind: 'mem', k: 'Persist each block.', d: 'During newPayload this runs on a frozen copy of the parent state. The on-disk head moves at forkchoiceUpdated.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/mainnet/AbstractBlockProcessor.java@worldState.persist(blockHeader, stateRootCommitter);|AbstractBlockProcessor.java]]' },
      { kind: 'mem', k: 'Compute the root.', d: 'From the accumulator, in parallel by default.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/worldview/PathBasedWorldState.java@final StateRootComputation computation = committer.compute(this, blockHeader, accumulator);|PathBasedWorldState.java]] [[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/worldstate/ExtraStorageConfiguration.java@boolean DEFAULT_PARALLEL_STATE_ROOT_COMPUTATION = true;|parallel default]]' },
      { kind: 'hist', k: 'Trie log first.', d: 'The block trie log, the before and after of everything it changed, is saved before the state.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/worldview/PathBasedWorldState.java@// Trie log first, ahead of composed state, in case of an abnormal shutdown.|PathBasedWorldState.java]]' },
      { kind: 'disk', k: 'Commit.', d: 'Flat values and trie nodes keyed by location go to RocksDB together.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/worldview/PathBasedWorldState.java@stateUpdater.commitComposedOnly();|PathBasedWorldState.java]] [[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/trienode/TrieNodeKey.java@A trie node is keyed by its location (nibble path) in the world state trie|TrieNodeKey.java]]' },
      { kind: 'disk', k: 'Prune trie logs.', d: 'At least 512 are kept. Pruning runs in windows of 5,000.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/worldstate/ExtraStorageConfiguration.java@long MINIMUM_TRIE_LOG_RETENTION_LIMIT = DEFAULT_MAX_LAYERS_TO_LOAD;|retention]] [[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/trielog/TrieLogPruner.java|TrieLogPruner.java]]' },
    ],
    sim: { rule: 'fcu', depth: 1, keep: 0, crash: 'A block validated but not yet made head is dropped. The head itself is on disk.' },
  },
  erigon: {
    steps: [
      { kind: 'mem', k: 'Buffer in memory.', d: 'Execution writes go to the shared domains in-memory batch.', src: '[[erigon:db/state/execctx/domain_shared.go@mem               kv.TemporalMemBatch|domain_shared.go]]' },
      { kind: 'mem', k: 'Commit per block near the head.', d: 'Inside the reorg window the root is computed after every block. Further back, roots are batched.', src: '[[erigon:execution/stagedsync/exec3_serial.go@if !dbg.BatchCommitments|exec3_serial.go]] [[erigon:execution/stagedsync/exec3.go@return blockNum+cfg.syncCfg.MaxReorgDepth >= maxBlockNum|reorg window]]' },
      { kind: 'disk', k: 'Flush to MDBX.', d: 'At the head, every successful forkchoiceUpdated flushes memory and commits one MDBX transaction.', src: '[[erigon:execution/execmodule/forkchoice.go@commitTimings, err := e.runForkchoiceFlushCommit(currentContext, roTx)|forkchoice.go]] [[erigon:node/ethconfig/config.go@ParallelStateFlushing:    true,|ParallelStateFlushing]]' },
      { kind: 'file', k: 'Build files.', d: 'Once MDBX holds more than one step past the newest files, the step is collated into immutable files. A step is 390,625 transactions.', src: '[[erigon:db/state/aggregator.go@if (txNum + 1) <= visMin+a.stepSize.Load() {|aggregator.go]] [[erigon:db/config3/config3.go@const DefaultStepSize = LegacyStepSize / 4 // 390_625|config3.go]]' },
      { kind: 'file', k: 'Merge.', d: 'Small files merge into larger ones, up to 256 steps per file.', src: '[[erigon:db/state/aggregator.go@func (a *Aggregator) MergeLoop(|MergeLoop]] [[erigon:db/config3/config3.go@const DefaultStepsInFrozenFile = LegacyStepsInFrozenFile * 4 // 256|256 steps]]' },
      { kind: 'disk', k: 'Prune MDBX.', d: 'Data already frozen into files is pruned from MDBX in small batches.', src: '[[erigon:db/state/aggregator.go@func (at *AggregatorRoTx) PruneSmallBatches(|PruneSmallBatches]]' },
    ],
    sim: { rule: 'fcu', depth: 1, keep: 0, crash: 'The block executed since the last forkchoiceUpdated is lost. It is re-executed.' },
  },
  reth: {
    steps: [
      { kind: 'mem', k: 'Execute and keep in memory.', d: 'Validated blocks join the in-memory canonical chain.', src: '[[reth:crates/chain-state/src/in_memory.rs@/// This tracks blocks and their state that haven\'t been persisted to disk yet but are part of the|in_memory.rs]]' },
      { kind: 'mem', k: 'Threshold.', d: 'Above 50 canonical blocks in memory, persistence starts. It persists up to 5 blocks behind the head.', src: '[[reth:crates/engine/primitives/src/config.rs@pub const DEFAULT_PERSISTENCE_THRESHOLD: u64 = 50;|threshold 50]] [[reth:crates/engine/primitives/src/config.rs@pub const DEFAULT_MEMORY_BLOCK_BUFFER_TARGET: u64 = 5;|buffer target 5]]' },
      { kind: 'mem', k: 'Hand off.', d: 'A persistence service on its own OS thread saves the batch.', src: '[[reth:crates/engine/tree/src/persistence.rs@/// This should be spawned in its own thread with [`std::thread::spawn`], since this performs|persistence.rs]]' },
      { kind: 'file', k: 'Three backends in parallel.', d: 'Static files, RocksDB and MDBX are written concurrently.', src: '[[reth:crates/storage/provider/src/providers/database/provider.rs@// Write to all backends in parallel.|provider.rs]]' },
      { kind: 'disk', k: 'State in single batches.', d: 'Hashed state and trie updates for the whole range are written once, not per block.', src: '[[reth:crates/storage/provider/src/providers/database/provider.rs@// Write all hashed state and trie updates in single batches.|provider.rs]]' },
    ],
    sim: { rule: 'threshold', depth: 50, keep: 5, crash: 'Blocks above the database tip are lost, between 5 and 50 of them. The engine tree re-executes them.' },
    note: { d: 'With storage v2, receipts, senders and changesets go to static files, and history indexes go to RocksDB.', src: '[[reth:crates/storage/db-api/src/models/metadata.rs@/// - Account and storage changesets in static files|metadata.rs]]' },
  },
  ethrex: {
    steps: [
      { kind: 'mem', k: 'One diff layer per block.', d: 'Each block adds a layer to the trie layer cache.', src: '[[ethrex:crates/storage/layering.rs@pub struct TrieLayerCache {|TrieLayerCache]]' },
      { kind: 'mem', k: 'Journal the reverse diff.', d: 'Per-block reverse-diff entries go to disk so reorgs deeper than memory can unwind.', src: '[[ethrex:crates/storage/journal.rs@//! Per-block reverse-diff entries persisted to disk so reorgs deeper than the|journal.rs]]' },
      { kind: 'disk', k: 'Commit 128 blocks behind.', d: 'The disk tip is written 128 blocks behind the head.', src: '[[ethrex:crates/storage/store.rs@pub const DB_COMMIT_THRESHOLD: usize = 128;|store.rs]]' },
      { kind: 'disk', k: 'Prune at finality.', d: 'State history entries at or below the new finalized number are pruned.', src: '[[ethrex:crates/storage/store.rs@// Prune every STATE_HISTORY entry at or below the new finalized number|store.rs]]' },
    ],
    sim: { rule: 'depth', depth: 128, keep: 0, crash: 'Layers above the disk tip are lost. The reverse-diff journal covers reorgs, not reads.' },
  },
  nimbus: {
    steps: [
      { kind: 'mem', k: 'A frame per block.', d: 'Each block adds a frame above the base. The base stays at least 128 blocks behind the head.', src: '[[nimbus:execution_chain/core/chain/forked_chain.nim@BaseDistance = 128\'u64|forked_chain.nim]]' },
      { kind: 'disk', k: 'Persist in batches.', d: 'Frames below the base distance are persisted to the Aristo trie in batches.', src: '[[nimbus:execution_chain/core/chain/forked_chain.nim@# so we can answer state queries about history that deep.|forked_chain.nim]]' },
    ],
    sim: { rule: 'depth', depth: 128, keep: 0, crash: 'Frames above the base are lost and re-executed.' },
  },
};

// Key layouts, in bytes. parts: kind in prefix | addrhash | addr | slothash | slot | path, bytes = length, live = computed from the picked address or slot.
export const keyParts = {
  prefix: 'Fixed prefix byte', addrhash: 'keccak(address)', addr: 'Plain address', slothash: 'keccak(slot)', slot: 'Plain slot', path: 'Path in the trie',
};
export const keys = {
  geth: [
    { name: 'Flat account', parts: [{ kind: 'prefix', bytes: 1, label: 'a', text: 'a' }, { kind: 'addrhash', bytes: 32 }], src: '[[geth:core/rawdb/schema.go@SnapshotAccountPrefix = []byte("a")|schema.go]]' },
    { name: 'Flat storage slot', parts: [{ kind: 'prefix', bytes: 1, label: 'o', text: 'o' }, { kind: 'addrhash', bytes: 32 }, { kind: 'slothash', bytes: 32 }], src: '[[geth:core/rawdb/schema.go@SnapshotStoragePrefix = []byte("o")|schema.go]]' },
    { name: 'Account trie node', parts: [{ kind: 'prefix', bytes: 1, label: 'A', text: 'A' }, { kind: 'path', bytes: 33, label: 'path, ≤ 64 nibbles packed' }], src: '[[geth:core/rawdb/schema.go@TrieNodeStoragePrefix = []byte("O")|schema.go]]' },
  ],
  nethermind: [
    { name: 'Flat account', parts: [{ kind: 'addrhash', bytes: 20, label: 'keccak(address)[0..20]' }], src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs@State: Account data keyed by truncated address hash (20 bytes)|BaseFlatPersistence.cs]]' },
    { name: 'Flat storage slot', parts: [{ kind: 'addrhash', bytes: 4, label: 'addr hash 0..4' }, { kind: 'slothash', bytes: 32 }, { kind: 'addrhash', bytes: 16, label: 'addr hash 4..20' }], note: 'The address hash is split around the slot so RocksDB can shorten index keys.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs@// <4-byte-address><32-byte-slot><16-byte-address>|BaseFlatPersistence.cs]]' },
    { name: 'Storage trie node', parts: [{ kind: 'addrhash', bytes: 4, label: 'addr' }, { kind: 'path', bytes: 8, label: 'path, ≤ 15 nibbles' }, { kind: 'addrhash', bytes: 16, label: 'addr' }], note: 'State-trie nodes use 3 bytes for paths up to 5 nibbles and 8 bytes up to 15.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/Persistence/BaseTriePersistence.cs@exploits the fact that a vast majority of the key\'s TreePath have a length less than 15|BaseTriePersistence.cs]]' },
  ],
  besu: [
    { name: 'Flat account', parts: [{ kind: 'addrhash', bytes: 32 }], src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/flat/BonsaiFlatDbStrategy.java@TrieBytes.concat(accountHash.getBytes(), slotHash.getBytes()).toArrayUnsafe(),|BonsaiFlatDbStrategy.java]]' },
    { name: 'Flat storage slot', parts: [{ kind: 'addrhash', bytes: 32 }, { kind: 'slothash', bytes: 32 }], src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/flat/BonsaiFlatDbStrategy.java@TrieBytes.concat(accountHash.getBytes(), slotHash.getBytes()).toArrayUnsafe(),|BonsaiFlatDbStrategy.java]]' },
    { name: 'Trie node', parts: [{ kind: 'addrhash', bytes: 32, label: 'keccak(account), 0 for the account trie' }, { kind: 'path', bytes: 32, label: 'location' }], src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/trienode/TrieNodeKey.java@hash of the owning account followed by its location|TrieNodeKey.java]]' },
  ],
  erigon: [
    { name: 'Account', parts: [{ kind: 'addr', bytes: 20 }], note: 'Nothing is hashed on the way in. Hashing happens when the commitment is computed.', src: '[[erigon:execution/state/rw_v3.go@composite [length.Addr + length.Hash]byte|rw_v3.go]]' },
    { name: 'Storage slot', parts: [{ kind: 'addr', bytes: 20 }, { kind: 'slot', bytes: 32 }], src: '[[erigon:execution/state/rw_v3.go@composite [length.Addr + length.Hash]byte|rw_v3.go]]' },
  ],
  reth: [
    { name: 'HashedAccounts', parts: [{ kind: 'addrhash', bytes: 32, label: 'keccak(address)' }], note: 'Plain address on v1 datadirs.', src: '[[reth:crates/storage/storage-overlay/src/provider.rs@.get_by_encoded_key::<tables::HashedAccounts>(&hashed_address)|provider.rs]]' },
    { name: 'HashedStorages', parts: [{ kind: 'addrhash', bytes: 32, label: 'keccak(address), key' }, { kind: 'slothash', bytes: 32, label: 'keccak(slot), dup-sort subkey' }], note: 'An MDBX dup-sort table: one key per account, sorted subkeys for its slots.', src: '[[reth:crates/storage/db-api/src/tables/mod.rs@table HashedStorages {|tables/mod.rs]]' },
    { name: 'AccountsTrie', parts: [{ kind: 'path', bytes: 32, label: 'nibble path, branch nodes only' }], src: '[[reth:crates/storage/db-api/src/tables/mod.rs@type Value = BranchNodeCompact;|BranchNodeCompact]]' },
  ],
  ethrex: [
    { name: 'Account leaf', parts: [{ kind: 'addrhash', bytes: 64, label: 'keccak(address), one nibble per byte' }, { kind: 'prefix', bytes: 1, label: 'terminator' }], note: 'Storage leaves are 131 bytes, prefixed by the account hash.', src: '[[ethrex:crates/storage/trie.rs@account leaf at 65 bytes, storage leaf at 131 bytes|trie.rs]] [[ethrex:crates/storage/layering.rs@pub fn apply_prefix(prefix: Option<H256>, path: Nibbles) -> Nibbles {|layering.rs]]' },
    { name: 'Inner trie node', parts: [{ kind: 'addrhash', bytes: 64, label: 'account hash nibbles, storage tries only' }, { kind: 'path', bytes: 64, label: 'path nibbles' }], src: '[[ethrex:crates/storage/api/tables.rs@pub const ACCOUNT_TRIE_NODES: &str = "account_trie_nodes";|tables.rs]]' },
  ],
  nimbus: [
    { name: 'Trie vertex', parts: [{ kind: 'path', bytes: 32, label: 'root vertex ID' }, { kind: 'path', bytes: 8, label: 'vertex ID' }], note: 'No flat key. Vertices are keyed by (root, vertex ID), not by hash or path.', src: '[[nimbus:execution_chain/db/aristo/aristo_desc/desc_identifiers.nim@RootedVertexID* = tuple[root, vid: VertexID]|desc_identifiers.nim]] [[nimbus:execution_chain/db/aristo/aristo_init/rocks_db/rdb_put.nim@dsc.put(rvid.blobify().data(), vtxBuf.data(), rdb.vtxCol.handle()).isOkOr:|rdb_put.nim]]' },
  ],
};

// The state root: when hashing runs, how work is split, and where the hasher reads its inputs.
export const root = {
  when: {
    geth: { mode: 'after', warm: 'prefetch trie paths', d: 'After execution. A prefetcher loads trie paths during it.', src: '[[geth:core/blockchain.go@// The prefetcher warms trie node paths in the background.|blockchain.go]] [[geth:core/state/trie_prefetcher.go@func newTriePrefetcher(|trie_prefetcher.go]]' },
    nethermind: { mode: 'after', warm: 'pre-warm', d: 'After execution, at block end. A pre-warmer fills caches ahead of it.', src: '[[nethermind:src/Nethermind/Nethermind.Consensus/Processing/BlockCachePreWarmer.cs@public sealed class BlockCachePreWarmer|BlockCachePreWarmer.cs]] [[nethermind:src/Nethermind/Nethermind.Consensus/Processing/BlockProcessor.cs@_stateProvider.RecalculateStateRoot();|BlockProcessor.cs]]' },
    besu: { mode: 'after', warm: 'preload trie nodes', d: 'At persist, after execution. Trie paths load asynchronously while the block runs.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/mainnet/staterootcommitter/DefaultStateRootCommitter.java@/** Bonsai path-based root from accumulated block updates (no BAL background). */|DefaultStateRootCommitter.java]] [[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/worldview/accumulator/preload/BonsaiCachedMerkleTrieLoader.java@public void preLoadAccount(|BonsaiCachedMerkleTrieLoader.java]]' },
    erigon: { mode: 'after', warm: 'trie warmup', d: 'After each block near the head. Batched across blocks during catch-up.', src: '[[erigon:execution/stagedsync/committer.go@//   - BatchCommitments mode (default, initial sync): accumulates across many|committer.go]] [[erigon:execution/stagedsync/committer.go@//   - Per-block mode (!BatchCommitments): computes at every blockResult.|per-block]]' },
    reth: { mode: 'during', warm: 'reveal from proofs', d: 'During execution. A background task receives per-transaction updates.', src: '[[reth:crates/engine/tree/src/tree/state_root_strategy/mod.rs@//! - On the serial execution path, per-transaction `StateUpdate`s arrive through the execution|hook]]' },
    ethrex: { mode: 'during', warm: 'merkleizer thread', d: 'During execution. A merkleizer thread is fed account updates as they happen.', src: '[[ethrex:crates/blockchain/blockchain.rs@// Synthesize BAL updates pre-scope so the merkleizer thread can start|blockchain.rs]]' },
    nimbus: { mode: 'after', warm: 'none', d: 'After execution, when the block state root is checked.', src: '[[nimbus:execution_chain/core/executor/process_block.nim@let stateRoot = vmState.ledger.getStateRoot()|process_block.nim]]' },
  },
  parallel: {
    geth: { unit: 'one goroutine per changed storage trie, then the root 16 children', grid: 16, on: 16, d: 'Storage tries get a goroutine each. The account trie hashes the 16 children of a full node in parallel once at least 100 nodes are unhashed.', src: '[[geth:core/state/statedb.go@func (s *StateDB) IntermediateRoot(rules params.Rules) common.Hash {|IntermediateRoot]] [[geth:trie/trie.go@h := newHasher(t.unhashed >= 100)|trie.go]]' },
    nethermind: { unit: 'storage trees biggest first, then the root 16 children, hashed a level at a time', grid: 16, on: 16, d: 'Storage trees update in parallel, biggest first. With 128 or more entries the bulk set splits at the root. The hasher batches Keccak across nodes of the same depth.', src: '[[nethermind:src/Nethermind/Nethermind.State/PersistentStorageProvider.std.cs@// Schedule larger changes first to help balance the work|PersistentStorageProvider.std.cs]] [[nethermind:src/Nethermind/Nethermind.Trie/PatriciaTree.BulkSet.cs@public const int MinEntriesToParallelizeThreshold = 128;|BulkSet.cs]] [[nethermind:src/Nethermind/Nethermind.Trie/DirtyNodeHasher.cs@/// Hashes a trie\'s dirty nodes one path length at a time, deepest first, so that nodes which|DirtyNodeHasher.cs]]' },
    besu: { unit: 'recursive fork/join at any branch with several busy children', grid: 16, on: 4, d: 'Updates are batched, split by nibble at each branch, and run on a fork/join pool. On by default.', src: '[[besu:docs/trie/parallel-merkle-trie.md@**The Big Idea:** A branch node has 16 independent children.|parallel-merkle-trie.md]] [[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/worldstate/ExtraStorageConfiguration.java@boolean DEFAULT_PARALLEL_STATE_ROOT_COMPUTATION = true;|default true]]' },
    erigon: { unit: 'one worker per root nibble, 16 by default', grid: 16, on: 16, d: 'Workers mount on the root 16 nibbles and walk sorted keys. A storage subtrie can get its own mount.', src: '[[erigon:execution/commitment/hex_patricia_hashed.go@mountedNib int   // if 0 <= nib <= 15 means mounted to some root. If -1, means it\'s a storage subtrie so must not be folded above depth 63|hex_patricia_hashed.go]] [[erigon:db/state/statecfg/state_schema.go@const DefaultParallelCommitment = true|state_schema.go]]' },
    reth: { unit: 'up to 256 subtries two nibbles down', grid: 256, on: 9, d: 'Leaf updates route through a 2-nibble upper trie into subtries, each with its own arena, updated and hashed in parallel.', src: '[[reth:crates/trie/sparse/src/arena/mod.rs@const UPPER_TRIE_MAX_DEPTH: usize = 2;|UPPER_TRIE_MAX_DEPTH]] [[reth:crates/trie/sparse/src/arena/mod.rs@///   the upper arena. Each subtrie owns its own arena, enabling lock-free parallel mutation.|arena/mod.rs]]' },
    ethrex: { unit: '16 workers sharded by key nibble, plus a watcher', grid: 16, on: 16, d: 'A 17-thread merkleization pool: 16 workers sharded by key nibble and one watcher.', src: '[[ethrex:crates/blockchain/blockchain.rs@/// Build a fresh 17-thread merkleization pool.|blockchain.rs]]' },
    nimbus: { unit: 'single thread by default', grid: 16, on: 1, d: 'Single-threaded by default. A hidden flag turns on parallel hashing.', src: '[[nimbus:execution_chain/conf.nim@defaultParallelStateRootComputation* = false|conf.nim]]' },
  },
  inputs: {
    geth: { leaves: 'trie leaf nodes', siblings: 'hash inside the parent node', d: 'The hasher never reads the flat snapshot. Nodes and flat state go to pathdb in one update.', src: '[[geth:core/state/stateupdate.go@Nodes *trienode.MergedNodeSet          // Aggregated dirty nodes caused by state changes|stateupdate.go]]' },
    nethermind: { leaves: 'trie leaf nodes', siblings: 'hash inside the parent node', d: 'Leaf nodes live in the same snapshot bundle as flat state. VerifyWithTrie can cross-check the two.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs@if (_configuration.VerifyWithTrie && !_trieless)|VerifyWithTrie]]' },
    besu: { leaves: 'trie leaf nodes', siblings: 'hash inside the parent node', d: 'Leaves load through the cached trie loader.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/worldview/BonsaiWorldState.java@bonsaiCachedMerkleTrieLoader.getAccountStorageTrieNode(|BonsaiWorldState.java]]' },
    erigon: { leaves: 'flat state, by plain key', siblings: 'hashes in commitment-domain branch records', d: 'Cells carry the plain key. The value is read from the accounts or storage domain.', src: '[[erigon:execution/commitment/hex_patricia_hashed.go@accountAddr     common.Address                  // account plain key|cell]] [[erigon:execution/commitment/commitmentdb/commitment_context.go@encAccount, _, err := sdc.readDomain(kv.AccountsDomain, plainKey)|readDomain]]' },
    reth: { leaves: 'flat hashed tables or proofs', siblings: 'hashes in BranchNodeCompact records', d: 'Hashed cursors over HashedAccounts and HashedStorages exist for merklization.', src: '[[reth:crates/trie/trie/src/trie.rs@pub hashed_cursor_factory: H,|trie.rs]] [[reth:crates/storage/db-api/src/tables/mod.rs@/// Stores the current state\'s Merkle Patricia Tree.|AccountsTrie]]' },
    ethrex: { leaves: 'flat leaf tables', siblings: 'hash inside the inner node', d: 'Leaves sit in flat tables, inner nodes in trie tables.', src: '[[ethrex:crates/storage/trie.rs@account leaf at 65 bytes, storage leaf at 131 bytes|trie.rs]]' },
    nimbus: { leaves: 'leaf vertices, with an in-memory leaf cache', siblings: 'hash key stored with each vertex', d: 'Each vertex is stored with its hash key.', src: '[[nimbus:execution_chain/db/aristo/aristo_init/rocks_db/rdb_put.nim@vtx.blobifyTo(key, vtxBuf)|rdb_put.nim]]' },
  },
  fallback: { d: 'Reth requires at least 5 threads for its task and races a serial fallback after 1 second.', src: '[[reth:crates/engine/primitives/src/config.rs@/// The state root task requires at least 5 parallel threads, see|config.rs]] [[reth:crates/engine/primitives/src/config.rs@pub const DEFAULT_STATE_ROOT_TASK_TIMEOUT: Duration = Duration::from_secs(1);|1 s timeout]] [[reth:crates/engine/tree/src/tree/state_root_strategy/mod.rs@"State root task timed out, racing serial fallback"|timeout]]' },
};

// Reading state at an old block. Each strategy has the range of blocks behind the head it serves.
export const history = {
  geth: {
    default: 'full node, 90,000 blocks of state history',
    tiers: [
      { kind: 'mem', k: 'Diff layers', d: 'The diff layer for that block.', src: '[[geth:triedb/pathdb/config.go@maxDiffLayers = 128|config.go]]', range: [0, 127] },
      { kind: 'hist', k: 'State history', d: 'Reverse diffs in the freezer. Used to roll back.', src: '[[geth:cmd/utils/flags.go@Number of recent blocks to retain state history for, only relevant in state.scheme=path|flags.go]]', range: [128, 89999] },
      { kind: 'hist', k: 'Archive: indexed history', d: '--gcmode=archive turns on state-history indexing, which historic readers query.', src: '[[geth:core/blockchain.go@EnableStateIndexing: cfg.ArchiveMode,|blockchain.go]] [[geth:core/state/database_history.go@func (db *HistoricDB) Reader(|database_history.go]]', range: [90000, Infinity], archive: true },
    ],
  },
  nethermind: {
    default: 'full node, flat history off',
    tiers: [
      { kind: 'mem', k: 'Snapshots', d: 'Still in memory or in the persisted tier.', src: '[[nethermind:src/Nethermind/Nethermind.State.Flat/ReadOnlySnapshotBundle.cs@persistedSnapshots.TryGetAccount(address, out Account? persistedAccount)|ReadOnlySnapshotBundle.cs]]', range: [0, 127] },
      { kind: 'hist', k: 'Flat history, opt-in', d: 'Per-block account and storage changesets in separate history columns. Off by default.', src: '[[nethermind:src/Nethermind/Nethermind.Db/FlatDbConfig.cs@public bool HistoryEnabled { get; set; } = false;|HistoryEnabled]] [[nethermind:src/Nethermind/Nethermind.State.Flat/FlatDbColumns.cs@public enum FlatHistoryColumns|FlatDbColumns.cs]]', range: [128, Infinity], archive: true },
    ],
  },
  besu: {
    default: 'full node, 512 blocks of trie logs',
    tiers: [
      { kind: 'hist', k: 'Roll with trie logs', d: 'Start from a cached world state and apply trie logs backward or forward. 512 blocks by default.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/provider/PathBasedWorldStateProvider.java@Exceeded the limit of historical blocks that can be loaded|limit]]', range: [0, 511] },
      { kind: 'hist', k: 'Archive, experimental', d: 'A separate X_BONSAI_ARCHIVE format adds archive segments.', src: '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/storage/keyvalue/KeyValueSegmentIdentifier.java@ACCOUNT_INFO_STATE_ARCHIVE(|segments]]', range: [512, Infinity], archive: true },
    ],
  },
  erigon: {
    default: '--prune.mode=full',
    tiers: [
      { kind: 'hist', k: 'Inverted index, then history', d: 'An inverted index maps key to transaction numbers. GetAsOf(txNum) returns the value at that point.', src: '[[erigon:db/agents.md@Enables time-travel queries via `GetAsOf(txNum)`|db/agents.md]] [[erigon:rpc/rpchelper/helper.go@return state.NewHistoryReaderV3(tx, txNum), nil|helper.go]]', range: [0, Infinity], archive: true },
    ],
    retention: { d: 'full is the default. archive keeps all history.', src: '[[erigon:node/cli/flags.go@archive: Keep the entire state history and all blocks,|flags.go]]' },
  },
  reth: {
    default: 'archive unless --full or --minimal',
    tiers: [
      { kind: 'hist', k: 'History shards, then changesets', d: 'Sharded lists of the blocks that changed each key. A seek finds the first change after the target block. The changeset holds the value before it.', src: '[[reth:crates/storage/db-api/src/tables/mod.rs@table AccountsHistory {|AccountsHistory]] [[reth:crates/storage/db-api/src/tables/mod.rs@table AccountChangeSets {|AccountChangeSets]]', range: [0, Infinity], archive: true },
    ],
    retention: { d: '--full keeps about 10,064 blocks of history.', src: '[[reth:crates/node/core/src/args/pruning.rs@account_history: Some(PruneMode::Distance(MINIMUM_UNWIND_SAFE_DISTANCE)),|pruning.rs]] [[reth:crates/prune/types/src/target.rs@pub const MINIMUM_UNWIND_SAFE_DISTANCE: u64 = 32 * 2 + 10_000;|target.rs]]', full: [0, 10063] },
  },
  ethrex: {
    default: 'about 128 blocks, no archive mode',
    tiers: [
      { kind: 'mem', k: 'Layers above the disk tip', d: 'In-memory layers and the disk tip only. The reverse-diff journal is for reorgs, not reads.', src: '[[ethrex:crates/storage/store.rs@pub const DB_COMMIT_THRESHOLD: usize = 128;|store.rs]] [[ethrex:crates/storage/journal.rs@//! Per-block reverse-diff entries persisted to disk so reorgs deeper than the|journal.rs]]', range: [0, 127] },
      { kind: 'hist', k: 'Not available', d: 'Historical state queries are not enabled.', src: '[[ethrex:cmd/ethrex/cli.rs@It does not enable historical state queries (this is not an archive node).|cli.rs]]', range: [128, Infinity], none: true },
    ],
  },
  nimbus: {
    default: 'state from the base up, no archive mode found',
    tiers: [
      { kind: 'mem', k: 'Frames above the base', d: 'Per-block frames above a base kept at least 128 blocks behind the head.', src: '[[nimbus:execution_chain/core/chain/forked_chain.nim@BaseDistance = 128\'u64|forked_chain.nim]]', range: [0, 127] },
      { kind: 'hist', k: 'Not available', d: 'Below the base the RPC answers "Historical data not available".', src: '[[nimbus:execution_chain/rpc/server_api.nim@return err("Historical data not available")|server_api.nim]]', range: [128, Infinity], none: true },
    ],
  },
};

// The five decisions every client made differently. Shown as a grid in the last chapter.
export const bets = {
  axes: ['window', 'engines', 'keys', 'proof', 'history'],
  cells: {
    geth: { window: ['128 layers + 64 MiB', '[[geth:triedb/pathdb/config.go@maxDiffLayers = 128|config.go]] [[geth:triedb/pathdb/config.go@defaultBufferSize = 64 * 1024 * 1024|config.go]]'], engines: ['Pebble + freezer', '[[geth:node/database.go@Defaulting to pebble as the backing database|database.go]] [[geth:core/rawdb/chain_freezer.go|chain_freezer.go]]'], keys: ['hashed', '[[geth:core/rawdb/schema.go@SnapshotAccountPrefix = []byte("a")|schema.go]]'], proof: ['full trie', '[[geth:core/rawdb/accessors_trie.go@return PathScheme, nil // use default scheme for empty database|accessors_trie.go]]'], history: ['reverse diffs, 90,000', '[[geth:cmd/utils/flags.go@Number of recent blocks to retain state history for, only relevant in state.scheme=path|flags.go]]'] },
    nethermind: { window: ['≥128 blocks, until finality', '[[nethermind:src/Nethermind/Nethermind.Db/FlatDbConfig.cs@public ulong MinReorgDepth { get; set; } = 128;|MinReorgDepth]]'], engines: ['RocksDB', '[[nethermind:src/Nethermind/Nethermind.Db/DbNames.cs@public const string Flat = "flat";|DbNames.cs]]'], keys: ['hashed, 20 bytes', '[[nethermind:src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs@State: Account data keyed by truncated address hash (20 bytes)|BaseFlatPersistence.cs]]'], proof: ['full trie', '[[nethermind:src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs@StateTree tree = new(new StateTrieStoreAdapter(_snapshotBundle), _logManager)|FlatWorldStateScope.cs]]'], history: ['snapshots, history opt-in', '[[nethermind:src/Nethermind/Nethermind.Db/FlatDbConfig.cs@public bool HistoryEnabled { get; set; } = false;|HistoryEnabled]]'] },
    besu: { window: ['0, durable each block', '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/mainnet/AbstractBlockProcessor.java@worldState.persist(blockHeader, stateRootCommitter);|AbstractBlockProcessor.java]]'], engines: ['RocksDB', '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/storage/keyvalue/KeyValueSegmentIdentifier.java@ACCOUNT_INFO_STATE(new byte[] {6}|segments]]'], keys: ['hashed', '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/flat/BonsaiFlatDbStrategy.java@TrieBytes.concat(accountHash.getBytes(), slotHash.getBytes()).toArrayUnsafe(),|BonsaiFlatDbStrategy.java]]'], proof: ['full trie', '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/storage/trienode/TrieNodeKey.java@A trie node is keyed by its location (nibble path) in the world state trie|TrieNodeKey.java]]'], history: ['trie logs, 512', '[[besu:ethereum/core/src/main/java/org/hyperledger/besu/ethereum/worldstate/ExtraStorageConfiguration.java@long DEFAULT_MAX_LAYERS_TO_LOAD = 512;|512]]'] },
    erigon: { window: ['1 block, flushed on fcu', '[[erigon:execution/execmodule/forkchoice.go@commitTimings, err := e.runForkchoiceFlushCommit(currentContext, roTx)|forkchoice.go]]'], engines: ['MDBX + files', '[[erigon:db/agents.md@Erigon uses a temporal database architecture|db/agents.md]]'], keys: ['plain', '[[erigon:execution/state/rw_v3.go@func (r *ReaderV3) ReadAccountByPlainAddr(|rw_v3.go]]'], proof: ['branch data only', '[[erigon:execution/commitment/commitmentdb/commitment_context.go@return sdc.putter.DomainPut(kv.CommitmentDomain, prefix, data, sdc.txNum, prevData)|commitment_context.go]]'], history: ['inverted index in files', '[[erigon:db/agents.md@Enables time-travel queries via `GetAsOf(txNum)`|db/agents.md]]'] },
    reth: { window: ['5 to 50 blocks', '[[reth:crates/engine/primitives/src/config.rs@pub const DEFAULT_PERSISTENCE_THRESHOLD: u64 = 50;|threshold 50]] [[reth:crates/engine/primitives/src/config.rs@pub const DEFAULT_MEMORY_BLOCK_BUFFER_TARGET: u64 = 5;|buffer target 5]]'], engines: ['MDBX + RocksDB + files', '[[reth:crates/storage/db-api/src/models/metadata.rs@/// - Account and storage changesets in static files|metadata.rs]]'], keys: ['hashed, v2 default', '[[reth:crates/storage/db-api/src/models/metadata.rs@pub const fn use_hashed_state(&self) -> bool|metadata.rs]]'], proof: ['branch nodes only', '[[reth:crates/storage/db-api/src/tables/mod.rs@type Value = BranchNodeCompact;|BranchNodeCompact]]'], history: ['changesets + index, archive', '[[reth:crates/storage/db-api/src/tables/mod.rs@table AccountsHistory {|AccountsHistory]]'] },
    ethrex: { window: ['128 blocks', '[[ethrex:crates/storage/store.rs@pub const DB_COMMIT_THRESHOLD: usize = 128;|store.rs]]'], engines: ['RocksDB', '[[ethrex:cmd/ethrex/initializers.rs@let engine_type = EngineType::RocksDB;|initializers.rs]]'], keys: ['hashed, nibbles', '[[ethrex:crates/storage/trie.rs@account leaf at 65 bytes, storage leaf at 131 bytes|trie.rs]]'], proof: ['inner nodes only', '[[ethrex:crates/storage/api/tables.rs@pub const ACCOUNT_TRIE_NODES: &str = "account_trie_nodes";|tables.rs]]'], history: ['about 128 blocks', '[[ethrex:cmd/ethrex/cli.rs@It does not enable historical state queries (this is not an archive node).|cli.rs]]'] },
    nimbus: { window: ['128 blocks', '[[nimbus:execution_chain/core/chain/forked_chain.nim@BaseDistance = 128\'u64|forked_chain.nim]]'], engines: ['RocksDB', '[[nimbus:execution_chain/db/core_db/backend/aristo_rocksdb.nim|aristo_rocksdb.nim]]'], keys: ['none, vertices by ID', '[[nimbus:execution_chain/db/aristo/aristo_desc/desc_identifiers.nim@RootedVertexID* = tuple[root, vid: VertexID]|desc_identifiers.nim]]'], proof: ['full trie', '[[nimbus:execution_chain/db/aristo/aristo_init/rocks_db/rdb_put.nim@dsc.put(rvid.blobify().data(), vtxBuf.data(), rdb.vtxCol.handle()).isOkOr:|rdb_put.nim]]'], history: ['128 blocks', '[[nimbus:execution_chain/rpc/server_api.nim@return err("Historical data not available")|server_api.nim]]'] },
  },
};
