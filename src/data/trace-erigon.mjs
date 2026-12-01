// Erigon 3.8.2 at the chain head on the default parallel executor (EXEC3_PARALLEL defaults to true); EXEC3_PARALLEL=0 selects the legacy serial executor, which this file does not describe.

export default {
  id: 'erigon',
  stages: {
    opcode: {
      read: [
        { sym: 'opSload', file: 'execution/vm/instructions.go', needle: 'func opSload(', note: 'Interpreter handler; fetches the slot value from the block state.' },
        { sym: 'lookupSlot', file: 'execution/vm/interpreter.go', needle: 'func (ctx *CallContext) lookupSlot(evm *EVM) int {', note: "Checks the frame's two-slot memo against the state's current read stamp." },
        { sym: 'GetState', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) GetState(addr accounts.Address, key accounts.StorageKey) (uint256.Int, error) {', note: 'On a memo miss, asks the intra-block state for the slot.' },
      ],
      write: [
        { sym: 'opSstore', file: 'execution/vm/instructions.go', needle: 'func opSstore(', note: 'Rejects writes in read-only mode, then hands the slot to the block state.' },
        { sym: 'SetState', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) SetState(addr accounts.Address, key accounts.StorageKey, value uint256.Int) error {', note: 'First state-layer call for the new slot value.' },
        { sym: 'setState', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) setState(addr accounts.Address, key accounts.StorageKey, value uint256.Int, force bool) error {', note: 'With a version map and no fake storage, routes the write to setStateVersioned.' },
        { sym: 'setStateVersioned', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) setStateVersioned(addr accounts.Address, key accounts.StorageKey, value uint256.Int) error {', note: 'Records the slot write on the transaction write set; no state object is materialized.' },
      ],
      take: 'Both opcodes keep the interpreter handlers and IntraBlockState entry methods; with a version map, SetState routes to setStateVersioned.',
    },
    block: {
      read: [
        { sym: 'readState', file: 'execution/state/read_paths.go', needle: 'func readState(s *IntraBlockState, addr accounts.Address, key accounts.StorageKey) (uint256.Int, ReadSource, Version, error) {', note: 'Thin wrapper; delegates to the SetState variant for one shared read path.' },
        { sym: 'readStateForSet', file: 'execution/state/read_paths.go', needle: 'func readStateForSet(s *IntraBlockState, addr accounts.Address, key accounts.StorageKey) (uint256.Int, ReadSource, Version, bool, error) {', note: "Versioned path: own write set, then recorded reads, then the block's version map." },
        { sym: 'GetStorage', file: 'execution/state/read_paths.go', needle: 'if vw, ok := s.versionedWrites.GetStorage(addr, key); ok {', note: 'A slot this transaction already wrote is answered from its own write set.' },
        { sym: 'versionedReadCore', file: 'execution/state/read_paths.go', needle: 'func versionedReadCore(s *IntraBlockState, addr accounts.Address, path AccountPath, key accounts.StorageKey, commited bool, skipStorage bool, r *readPathResult) {', note: "Probes the block's version map for the newest cell below this transaction." },
        { sym: 'ReadStorage', file: 'execution/state/versionmap.go', needle: 'func (vm *VersionMap) ReadStorage(addr accounts.Address, key accounts.StorageKey, txIdx int) (uint256.Int, ReadResult, bool) {', note: "Returns an earlier transaction's cell, or a dependency the reader must wait for." },
        { sym: 'committedStorageDirect', file: 'execution/state/read_paths.go', needle: 'func (ibs *IntraBlockState) committedStorageDirect(addr accounts.Address, key accounts.StorageKey) (uint256.Int, error) {', note: 'On a map miss, reads the committed slot straight from the state reader.' },
      ],
      write: [
        { sym: 'setStateVersioned', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) setStateVersioned(addr accounts.Address, key accounts.StorageKey, value uint256.Int) error {', note: 'Journals, then records the write without materializing a state object.' },
        { sym: 'storageChange', file: 'execution/state/journal.go', needle: 'func (j *journal) storageChange(account accounts.Address, key accounts.StorageKey, prevalue uint256.Int, wasCommitted bool) {', note: "Journals the previous slot value in the worker's per-transaction journal." },
        { sym: 'recordWriteStorage', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) recordWriteStorage(addr accounts.Address, key accounts.StorageKey, val uint256.Int) {', note: "Records the slot on this transaction's versioned write set." },
        { sym: 'FlushVersionedWrites', file: 'execution/state/versionmap.go', needle: 'func (vm *VersionMap) FlushVersionedWrites(writes *WriteSet, complete bool) {', note: 'After validation, the exec loop publishes the write set as block cells.' },
        { sym: 'PushSnapshot', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) PushSnapshot() int {', note: 'Before each call, saves the journal position as the snapshot id.' },
        { sym: 'RevertToSnapshot', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) RevertToSnapshot(revid int, err error) {', note: 'Replays journal entries backwards; a reverted slot drops or restores its write-set entry.' },
      ],
      take: 'Each worker resets its IntraBlockState per transaction, holding the journal and snapshots, while earlier same-block transactions are answered from the shared per-block VersionMap.',
    },
    cache: {
      read: [
        { sym: 'ReadAccountStorage', file: 'execution/state/rw_v3.go', needle: 'func (r *CachedReaderV3) ReadAccountStorage(address accounts.Address, key accounts.StorageKey) (uint256.Int, bool, error) {', note: "Worker reader; consults the block's shared committed-state cache before the domains." },
        { sym: 'GetCommittedStorage', file: 'execution/state/rw_v3.go', needle: 'if val, ok := r.blockCache.GetCommittedStorage(address, key); ok {', note: "Per-block cache of pre-block values, filled on first miss by the block's workers." },
        { sym: 'ReadAccountStorage', file: 'execution/state/rw_v3.go', needle: 'func (r *ReaderV3) ReadAccountStorage(address accounts.Address, key accounts.StorageKey) (uint256.Int, bool, error) {', note: 'On a miss, asks the shared domains for the storage-domain key, address plus slot.' },
        { sym: 'getLatest', file: 'db/state/execctx/domain_shared.go', needle: 'func (sd *SharedDomains) getLatest(domain kv.Domain, tx kv.TemporalTx, k []byte, wm kv.GetLatestMetrics', note: 'Shared read path: memory batch, then node-wide state cache, then the database.' },
        { sym: 'latestFromMem', file: 'db/state/execctx/domain_shared.go', needle: 'func (sd *SharedDomains) latestFromMem(domain kv.Domain, key []byte) (v []byte, step, maxStep kv.Step, ok bool) {', note: "Probes the uncommitted batch of earlier blocks' writes, flushed to disk on forkchoiceUpdated." },
        { sym: 'GetWithTxNum', file: 'db/state/execctx/domain_shared.go', needle: 'v, cTxNum, ok := view.GetWithTxNum(domain, k)', note: 'On a batch miss, consults the node-wide state cache of committed values.' },
      ],
      write: [],
      take: "Order on a worker miss: the block's committed-state cache, then SharedDomains.mem, then the node-wide StateCache, then MDBX and files.",
    },
    db: {
      read: [
        { sym: 'GetLatest', file: 'db/state/execctx/domain_shared.go', needle: 'v, step, err = tx.GetLatest(domain, k, getOpts)', note: 'After both caches miss, reads through the temporal transaction.' },
        { sym: 'GetLatest', file: 'db/kv/temporal/kv_temporal.go', needle: 'v, step, ok, err := tx.aggtx.GetLatest(name, k, dbTx, opts)', note: 'Hands off to the aggregator transaction over MDBX and frozen files.' },
        { sym: 'getLatest', file: 'db/state/domain.go', needle: 'func (dt *DomainRoTx) getLatest(key []byte, roTx kv.Tx, opts kv.GetLatestOptions) ([]byte, kv.Step, bool, error) {', note: 'Tries MDBX first, then the frozen files.' },
        { sym: 'getLatestFromDb', file: 'db/state/domain.go', needle: 'func (dt *DomainRoTx) getLatestFromDb(key []byte, roTx kv.Tx, maxStep kv.Step) ([]byte, kv.Step, bool, error) {', note: 'Seeks the newest version in the StorageVals dup-sort table.' },
        { sym: 'lookupLatestFromFiles', file: 'db/state/domain.go', needle: 'func (dt *DomainRoTx) lookupLatestFromFiles(k, buf []byte, maxTxNum uint64, bounded bool) (v []byte, found bool, fileStartTxNum uint64, fileEndTxNum uint64, err error) {', note: 'On a database miss, walks frozen .kv files newest to oldest.' },
        { sym: 'ContainsHash', file: 'db/state/domain.go', needle: 'if !f.src.existence.ContainsHash(hi) {', note: 'Skips files whose existence filter lacks the hashed key.' },
      ],
      write: [],
      take: 'MDBX first: the StorageVals dup-sort table, keyed by 52-byte address plus slot. On a miss, frozen .kv files newest to oldest.',
    },
    root: {
      read: [],
      write: [
        { sym: 'ApplyWrites', file: 'execution/stagedsync/committer.go', needle: 'cc.state.ApplyWrites(r.writes, r.rules.IsAmsterdam)', note: "The calculator accumulates each published transaction's write set on its own goroutine." },
        { sym: 'perBlockCompute', file: 'execution/stagedsync/committer.go', needle: 'case cc.perBlockCompute(blockNum):', note: 'In the changeset window near the head, every block result triggers a compute.' },
        { sym: 'SetUpdates', file: 'execution/stagedsync/committer.go', needle: 'sdCtx.SetUpdates(cc.handOffUpdates())', note: "Installs the block's accumulated key updates as the commitment context's dirty set." },
        { sym: 'ComputeCommitmentWithDiff', file: 'execution/stagedsync/committer.go', needle: 'cc.doms.GetCommitmentContext().ComputeCommitmentWithDiff(ctx, cc.roTx, true, t.blockNum, t.lastTxNum, cc.logPrefix, cc.onCommitProgress, diff)', note: "Folds through the commitment context, routing branch writes into this block's changeset." },
        { sym: 'Process', file: 'execution/commitment/commitmentdb/commitment_context.go', needle: 'rootHash, err = sdc.patriciaTrie.Process(ctx, sdc.updates, logPrefix, onProgress, warmupConfig)', note: 'Hands the updates to the trie; here the parallel hashed hex trie.' },
        { sym: 'processMounted', file: 'execution/commitment/parallel_mount.go', needle: 'func (p *ParallelPatriciaHashed) processMounted(ctx context.Context, updates *Updates) ([]byte, error) {', note: 'Walks updates from the root, forking subtries to workers, then hashes the root.' },
      ],
      take: 'A commitment calculator goroutine accumulates validated write sets; near the head each block result folds its dirty keys through the parallel hashed hex trie.',
    },
    commit: {
      read: [],
      write: [
        { sym: 'FinalizedWrites', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) FinalizedWrites(chainRules *chain.Rules, deferredFeeRecipients ...accounts.Address) *WriteSet {', note: "At transaction end, snapshots the versioned writes as the transaction's output." },
        { sym: 'ApplyStateWrites', file: 'execution/stagedsync/exec3_parallel.go', needle: 'if err := pe.rs.ApplyStateWrites(ctx, applyTx, be.number(), txTask.Version().TxNum, normWrites,', note: 'Exec loop applies each validated write set, in transaction order.' },
        { sym: 'Apply', file: 'execution/state/rw_v3.go', needle: 'func (ws *WriteSet) Apply(domains *execctx.SharedDomains, roTx kv.TemporalTx, blockNum, txNum uint64, balanceIncreases map[accounts.Address]uint256.Int, rules *chain.Rules, blockCache *BlockStateCache, trace bool) error {', note: "Buffers each slot write in the block's write cache; nothing reaches the domains yet." },
        { sym: 'WriteStorage', file: 'execution/state/rw_v3.go', needle: 'blockCache.WriteStorage(addr, item.key, v, txNum)', note: "Appends the slot to the block cache's write log, stamped with the transaction number." },
        { sym: 'Flush', file: 'execution/stagedsync/exec3_parallel.go', needle: 'if err := be.blockStateCache.Flush(pe.rs.Domains(), applyTx); err != nil {', note: 'At block end, flushes the block cache into the shared domains.' },
        { sym: 'DomainPut', file: 'execution/state/rw_v3.go', needle: 'domains.DomainPut(kv.StorageDomain, roTx, composite, op.val, op.txNum, nil)', note: 'Replays the write log as storage-domain puts; each lands in SharedDomains.mem.' },
      ],
      take: 'Validated write sets are buffered in a per-block cache and reach the shared memory batch only at block end, after the last transaction.',
    },
    flush: {
      read: [],
      write: [
        { sym: 'runForkchoiceFlushCommit', file: 'execution/execmodule/forkchoice.go', needle: 'func (e *ExecModule) runForkchoiceFlushCommit(sd *execctx.SharedDomains, roTxToCloseBeforeCommit kv.TemporalTx) ([]any, error) {', note: 'On every successful forkchoiceUpdated, commits the current context.' },
        { sym: 'Commit', file: 'db/state/execctx/domain_shared.go', needle: 'func (sd *SharedDomains) Commit(ctx context.Context, tx kv.RwTx, validate ...func(tx kv.RwTx) error) error {', note: 'Flushes the batch into one write transaction, stashing cache-bound tuples.' },
        { sym: 'Flush', file: 'db/state/execctx/domain_shared.go', needle: 'return sd.mem.Flush(ctx, tx, opts...)', note: "Writes the in-memory batch's buffered writers into the transaction." },
        { sym: 'flushWriters', file: 'db/state/temporal_mem_batch.go', needle: 'if err := sd.flushWriters(ctx, tx); err != nil {', note: 'Drains every domain writer, commitment included, into the one MDBX transaction.' },
        { sym: 'Commit', file: 'db/state/execctx/domain_shared.go', needle: 'if err := tx.Commit(); err != nil {', note: 'Commits the MDBX transaction; caches advance only after this.' },
        { sym: 'Publish', file: 'db/state/execctx/domain_shared.go', needle: 'sd.cacheApplier.Publish(sourceStateVersion, committedStateVersion, pendingState)', note: 'Publishes the flushed account and slot values to the shared state cache.' },
      ],
      take: 'Every successful forkchoiceUpdated commits the memory batch and the commitment domain in one MDBX transaction; caches advance only after the commit.',
    },
  },
};
