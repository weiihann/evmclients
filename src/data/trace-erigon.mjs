// Erigon 3.8.2 at the chain head on the default parallel executor (EXEC3_PARALLEL defaults to true); EXEC3_PARALLEL=0 selects the legacy serial executor, which this file does not describe.

export default {
  id: 'erigon',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Interpreter handler; fetches the slot value from the block state.', sym: 'opSload', file: 'execution/vm/instructions.go', needle: 'func opSload(' },
        { kind: 'evm', label: "the call's two-slot memo", note: "Answers from the last two slots this call read, if nothing changed since.", sym: 'lookupSlot', file: 'execution/vm/interpreter.go', needle: 'func (ctx *CallContext) lookupSlot(evm *EVM) int {' },
        { kind: 'block', label: "this transaction's memory", note: 'On a memo miss, asks for the slot through one shared read path.', sym: 'GetState', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) GetState(addr accounts.Address, key accounts.StorageKey) (uint256.Int, error) {' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Rejects writes in read-only mode, then hands the slot to the block state.', sym: 'opSstore', file: 'execution/vm/instructions.go', needle: 'func opSstore(' },
        { kind: 'block', label: "this transaction's memory", note: "The new value enters this transaction's memory here.", sym: 'SetState', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) SetState(addr accounts.Address, key accounts.StorageKey, value uint256.Int) error {' },
        { kind: 'block', label: 'the parallel write route', note: 'When transactions run in parallel, records the slot without loading the account first.', sym: 'setState', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) setState(addr accounts.Address, key accounts.StorageKey, value uint256.Int, force bool) error {' },
        { kind: 'block', label: 'record the slot write', note: "Stores the new slot value in this transaction's own list of writes.", sym: 'setStateVersioned', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) setStateVersioned(addr accounts.Address, key accounts.StorageKey, value uint256.Int) error {' },
      ],
      take: "SLOAD and SSTORE go through the interpreter to this transaction's memory. When transactions run in parallel, a write is recorded without loading the account first.",
    },
    block: {
      read: [
        { kind: 'block', label: 'the shared slot read', note: 'Current-value reads share this lookup with writes.', sym: 'readState', file: 'execution/state/read_paths.go', needle: 'func readState(s *IntraBlockState, addr accounts.Address, key accounts.StorageKey) (uint256.Int, ReadSource, Version, error) {' },
        { kind: 'block', label: 'the lookup order', note: "Tries this transaction's own writes, then earlier reads, then the block's shared write map.", sym: 'readStateForSet', file: 'execution/state/read_paths.go', needle: 'func readStateForSet(s *IntraBlockState, addr accounts.Address, key accounts.StorageKey) (uint256.Int, ReadSource, Version, bool, error) {' },
        { kind: 'block', label: "this transaction's own writes", note: 'A slot this transaction already wrote is answered from here.', sym: 'GetStorage', file: 'execution/state/read_paths.go', needle: 'if vw, ok := s.versionedWrites.GetStorage(addr, key); ok {' },
        { kind: 'block', label: "the block's shared write map", note: 'Checks for the newest value an earlier transaction of this block wrote.', sym: 'versionedReadCore', file: 'execution/state/read_paths.go', needle: 'func versionedReadCore(s *IntraBlockState, addr accounts.Address, path AccountPath, key accounts.StorageKey, commited bool, skipStorage bool, r *readPathResult) {' },
        { kind: 'block', label: "an earlier transaction's write", note: 'Returns that value, or a still-running writer this reader must wait for.', sym: 'ReadStorage', file: 'execution/state/versionmap.go', needle: 'func (vm *VersionMap) ReadStorage(addr accounts.Address, key accounts.StorageKey, txIdx int) (uint256.Int, ReadResult, bool) {' },
        { kind: 'cache', label: 'read the committed value', note: 'Reads the value as it stood before this block, without loading the account.', sym: 'committedStorageDirect', file: 'execution/state/read_paths.go', needle: 'func (ibs *IntraBlockState) committedStorageDirect(addr accounts.Address, key accounts.StorageKey) (uint256.Int, error) {' },
      ],
      write: [
        { kind: 'block', label: 'save the old value first', note: "Writes the slot's previous value into the undo record, then saves the new one.", sym: 'setStateVersioned', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) setStateVersioned(addr accounts.Address, key accounts.StorageKey, value uint256.Int) error {' },
        { kind: 'journal', label: 'the undo record', note: "Notes the slot's previous value so a REVERT can put it back.", sym: 'storageChange', file: 'execution/state/journal.go', needle: 'func (j *journal) storageChange(account accounts.Address, key accounts.StorageKey, prevalue uint256.Int, wasCommitted bool) {' },
        { kind: 'block', label: "this transaction's own writes", note: "Creates or updates the slot's entry among this transaction's own writes.", sym: 'recordWriteStorage', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) recordWriteStorage(addr accounts.Address, key accounts.StorageKey, val uint256.Int) {' },
        { kind: 'block', label: "the block's shared write map", note: 'After the transaction is validated, publishes its writes so later transactions see them.', sym: 'FlushVersionedWrites', file: 'execution/state/versionmap.go', needle: 'func (vm *VersionMap) FlushVersionedWrites(writes *WriteSet, complete bool) {' },
        { kind: 'journal', label: 'mark the undo point', note: 'Before each call, saves the journal position as the snapshot id.', sym: 'PushSnapshot', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) PushSnapshot() int {' },
        { kind: 'journal', label: 'undo back to the mark', note: "On REVERT, walks the undo record backwards, restoring each slot's previous value.", sym: 'RevertToSnapshot', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) RevertToSnapshot(revid int, err error) {' },
      ],
      take: "Workers run transactions in parallel. Each starts a transaction with fresh memory, journal and snapshots; earlier transactions' writes live in this block's shared write map.",
    },
    cache: {
      read: [
        { kind: 'cache', label: 'the shared reader', note: "Checks this block's shared cache first, then memory that outlives the block.", sym: 'ReadAccountStorage', file: 'execution/state/rw_v3.go', needle: 'func (r *CachedReaderV3) ReadAccountStorage(address accounts.Address, key accounts.StorageKey) (uint256.Int, bool, error) {' },
        { kind: 'cache', label: 'values from before this block', note: "Per-block cache of pre-block values, filled on first miss by the block's workers.", sym: 'GetCommittedStorage', file: 'execution/state/rw_v3.go', needle: 'if val, ok := r.blockCache.GetCommittedStorage(address, key); ok {' },
        { kind: 'cache', label: 'one key, address plus slot', note: 'Joins address and slot into one key for the shared lookup.', sym: 'ReadAccountStorage', file: 'execution/state/rw_v3.go', needle: 'func (r *ReaderV3) ReadAccountStorage(address accounts.Address, key accounts.StorageKey) (uint256.Int, bool, error) {' },
        { kind: 'cache', label: 'the shared lookup', note: 'Shared read path: memory batch, then node-wide state cache, then the database.', sym: 'getLatest', file: 'db/state/execctx/domain_shared.go', needle: 'func (sd *SharedDomains) getLatest(domain kv.Domain, tx kv.TemporalTx, k []byte, wm kv.GetLatestMetrics' },
        { kind: 'cache', label: 'the shared memory batch', note: "Holds recent blocks' writes that are not on disk yet, until a forkchoice update.", sym: 'latestFromMem', file: 'db/state/execctx/domain_shared.go', needle: 'func (sd *SharedDomains) latestFromMem(domain kv.Domain, key []byte) (v []byte, step, maxStep kv.Step, ok bool) {' },
        { kind: 'cache', label: 'the node-wide cache', note: 'On a batch miss, consults the node-wide state cache of committed values.', sym: 'GetWithTxNum', file: 'db/state/execctx/domain_shared.go', needle: 'v, cTxNum, ok := view.GetWithTxNum(domain, k)' },
      ],
      write: [],
      take: "When a worker misses: this block's cache of pre-block values, then the shared memory batch, then the node-wide cache, then MDBX and the frozen files.",
    },
    db: {
      read: [
        { kind: 'db', label: 'the open read', note: 'After both caches miss, asks the database through the open read.', sym: 'GetLatest', file: 'db/state/execctx/domain_shared.go', needle: 'v, step, err = tx.GetLatest(domain, k, getOpts)' },
        { kind: 'db', label: 'one reader, two stores', note: 'Hands the key to one reader spanning both MDBX and the frozen files.', sym: 'GetLatest', file: 'db/kv/temporal/kv_temporal.go', needle: 'v, step, ok, err := tx.aggtx.GetLatest(name, k, dbTx, opts)' },
        { kind: 'db', label: "the slot's newest version", note: 'Tries MDBX first, then the frozen files.', sym: 'getLatest', file: 'db/state/domain.go', needle: 'func (dt *DomainRoTx) getLatest(key []byte, roTx kv.Tx, opts kv.GetLatestOptions) ([]byte, kv.Step, bool, error) {' },
        { kind: 'db', label: 'the MDBX slot table', note: 'Seeks the address-plus-slot key and takes the newest version stored under it.', sym: 'getLatestFromDb', file: 'db/state/domain.go', needle: 'func (dt *DomainRoTx) getLatestFromDb(key []byte, roTx kv.Tx, maxStep kv.Step) ([]byte, kv.Step, bool, error) {' },
        { kind: 'db', label: 'the frozen files', note: 'When the table misses, checks the frozen files newest to oldest.', sym: 'lookupLatestFromFiles', file: 'db/state/domain.go', needle: 'func (dt *DomainRoTx) lookupLatestFromFiles(k, buf []byte, maxTxNum uint64, bounded bool) (v []byte, found bool, fileStartTxNum uint64, fileEndTxNum uint64, err error) {' },
        { kind: 'db', label: "the file's quick filter", note: 'Skips files whose existence filter lacks the hashed key.', sym: 'ContainsHash', file: 'db/state/domain.go', needle: 'if !f.src.existence.ContainsHash(hi) {' },
      ],
      write: [],
      take: 'MDBX first: a slot table keeps many versions per 52-byte key, address plus slot, and serves the newest. On a miss, frozen files, newest first.',
    },
    root: {
      read: [],
      write: [
        { kind: 'root', label: 'the trie calculator', note: "Collects each validated transaction's writes in the background, keeping the latest slot value.", sym: 'ApplyWrites', file: 'execution/stagedsync/committer.go', needle: 'cc.state.ApplyWrites(r.writes, r.rules.IsAmsterdam)' },
        { kind: 'root', label: 'one calculation per block', note: 'Near the chain head, every finished block gets its state root calculated right away.', sym: 'perBlockCompute', file: 'execution/stagedsync/committer.go', needle: 'case cc.perBlockCompute(blockNum):' },
        { kind: 'root', label: 'hand over the changed keys', note: 'Gives the trie the keys this block changed, to work through.', sym: 'SetUpdates', file: 'execution/stagedsync/committer.go', needle: 'sdCtx.SetUpdates(cc.handOffUpdates())' },
        { kind: 'root', label: 'start the trie update', note: "Updates the trie and files each new branch in this block's change list.", sym: 'ComputeCommitmentWithDiff', file: 'execution/stagedsync/committer.go', needle: 'cc.doms.GetCommitmentContext().ComputeCommitmentWithDiff(ctx, cc.roTx, true, t.blockNum, t.lastTxNum, cc.logPrefix, cc.onCommitProgress, diff)' },
        { kind: 'root', label: 'the parallel trie', note: 'Gives the changed keys to a trie that hashes many branches at once.', sym: 'Process', file: 'execution/commitment/commitmentdb/commitment_context.go', needle: 'rootHash, err = sdc.patriciaTrie.Process(ctx, sdc.updates, logPrefix, onProgress, warmupConfig)' },
        { kind: 'root', label: 'hash the touched paths', note: 'Walks only the changed paths from the root down, many workers at once.', sym: 'processMounted', file: 'execution/commitment/parallel_mount.go', needle: 'func (p *ParallelPatriciaHashed) processMounted(ctx context.Context, updates *Updates) ([]byte, error) {' },
      ],
      take: "A background thread collects each validated transaction's writes. Near the head, each finished block's changed keys then update the trie, many branches hashed at once.",
    },
    commit: {
      read: [],
      write: [
        { kind: 'block', label: "seal the transaction's writes", note: "At the transaction's end, takes its list of writes as the final result.", sym: 'FinalizedWrites', file: 'execution/state/intra_block_state.go', needle: 'func (ibs *IntraBlockState) FinalizedWrites(chainRules *chain.Rules, deferredFeeRecipients ...accounts.Address) *WriteSet {' },
        { kind: 'cache', label: 'apply in transaction order', note: 'Once a transaction is validated, applies its writes in order within the block.', sym: 'ApplyStateWrites', file: 'execution/stagedsync/exec3_parallel.go', needle: 'if err := pe.rs.ApplyStateWrites(ctx, applyTx, be.number(), txTask.Version().TxNum, normWrites,' },
        { kind: 'cache', label: "the block's write log", note: "Keeps each slot write in this block's cache until the block ends.", sym: 'Apply', file: 'execution/state/rw_v3.go', needle: 'func (ws *WriteSet) Apply(domains *execctx.SharedDomains, roTx kv.TemporalTx, blockNum, txNum uint64, balanceIncreases map[accounts.Address]uint256.Int, rules *chain.Rules, blockCache *BlockStateCache, trace bool) error {' },
        { kind: 'cache', label: "add the slot's write", note: "Appends the slot to the block cache's write log, stamped with the transaction number.", sym: 'WriteStorage', file: 'execution/state/rw_v3.go', needle: 'blockCache.WriteStorage(addr, item.key, v, txNum)' },
        { kind: 'layer', label: 'block end: empty the log', note: 'When the block ends, replays the log into the shared memory batch.', sym: 'Flush', file: 'execution/stagedsync/exec3_parallel.go', needle: 'if err := be.blockStateCache.Flush(pe.rs.Domains(), applyTx); err != nil {' },
        { kind: 'layer', label: 'the shared memory batch', note: 'Each slot write lands here in memory, not on disk, until a forkchoice update.', sym: 'DomainPut', file: 'execution/state/rw_v3.go', needle: 'domains.DomainPut(kv.StorageDomain, roTx, composite, op.val, op.txNum, nil)' },
      ],
      take: "Each validated transaction's writes stay in this block's cache and reach the shared memory batch only at block end, after the last transaction.",
    },
    flush: {
      read: [],
      write: [
        { kind: 'disk', label: 'a forkchoice update arrives', note: 'Each time the node accepts a new head, it writes the batch to disk.', sym: 'runForkchoiceFlushCommit', file: 'execution/execmodule/forkchoice.go', needle: 'func (e *ExecModule) runForkchoiceFlushCommit(sd *execctx.SharedDomains, roTxToCloseBeforeCommit kv.TemporalTx) ([]any, error) {' },
        { kind: 'disk', label: 'begin the disk write', note: 'Empties the memory batch into one write, setting aside values bound for the caches.', sym: 'Commit', file: 'db/state/execctx/domain_shared.go', needle: 'func (sd *SharedDomains) Commit(ctx context.Context, tx kv.RwTx, validate ...func(tx kv.RwTx) error) error {' },
        { kind: 'disk', label: 'empty the batch into it', note: 'Writes everything the batch buffered into that one disk write.', sym: 'Flush', file: 'db/state/execctx/domain_shared.go', needle: 'return sd.mem.Flush(ctx, tx, opts...)' },
        { kind: 'disk', label: 'every table at once', note: 'Drains the buffers for every table, trie branches included, into the MDBX write.', sym: 'flushWriters', file: 'db/state/temporal_mem_batch.go', needle: 'if err := sd.flushWriters(ctx, tx); err != nil {' },
        { kind: 'disk', label: 'one write to disk', note: 'Commits the MDBX transaction; caches advance only after this.', sym: 'Commit', file: 'db/state/execctx/domain_shared.go', needle: 'if err := tx.Commit(); err != nil {' },
        { kind: 'cache', label: 'refresh the node-wide cache', note: 'Publishes the flushed account and slot values to the shared state cache.', sym: 'Publish', file: 'db/state/execctx/domain_shared.go', needle: 'sd.cacheApplier.Publish(sourceStateVersion, committedStateVersion, pendingState)' },
      ],
      take: 'Every successful forkchoice update writes the memory batch, trie branches included, to MDBX in one transaction; caches advance only after the commit.',
    },
  },
};
