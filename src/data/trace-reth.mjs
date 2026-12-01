// Reth's SLOAD and SSTORE paths, pinned to reth v2.11.0 and the evm2 commit it wraps.
// Hops in evm2 (Reth's EVM) carry `repo: 'rethevm'`; the rest live in the reth repo.

export default {
  id: 'reth',
  stages: {
    opcode: {
      read: [
        { sym: 'sload', repo: 'rethevm', file: 'crates/evm2/src/interpreter/instructions/host.rs', needle: 'pub fn sload(cx: _, [key]: [Word]) -> Result<out> {', note: 'SLOAD handler: charges cold cost, asks the host for the slot.' },
        { sym: 'sload', repo: 'rethevm', file: 'crates/evm2/src/evm/mod.rs', needle: 'fn sload(', note: 'Host impl: opens the account storage, loads and warms the slot.' },
      ],
      write: [
        { sym: 'sstore', repo: 'rethevm', file: 'crates/evm2/src/interpreter/instructions/host.rs', needle: 'pub fn sstore(cx: _, [key, value]: [Word]) -> Result {', note: 'SSTORE handler: delegates to sstore_with with an empty hook.' },
        { sym: 'sstore_with', repo: 'rethevm', file: 'crates/evm2/src/interpreter/instructions/host.rs', needle: 'pub fn sstore_with<T: EvmTypesHost>(', note: 'Checks static call and stipend, pays static gas, calls host sstore.' },
        { sym: 'sstore', repo: 'rethevm', file: 'crates/evm2/src/evm/mod.rs', needle: 'fn sstore(', note: 'Host impl: loads the slot, writes the value, returns original and present.' },
      ],
      take: 'The SLOAD and SSTORE handlers pay gas around one Host call that opens a journaled storage handle.',
    },
    block: {
      read: [
        { sym: 'storage', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub fn storage<\'s>(&\'s mut self, address: &\'s Address) -> DbResult<StorageHandle<\'s, \'a>> {', note: 'Loads the owning account; returns a journaled StorageHandle over its overlay.' },
        { sym: 'into_slot_with_skip_and_warm', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn into_slot_with_skip_and_warm(', note: 'Loads the slot, marks it warm, reports whether this access was cold.' },
        { sym: 'into_slot_inner', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'fn into_slot_inner<const WARM: bool>(', note: 'Occupied overlay slot answers directly; vacant one is loaded from below.' },
        { sym: 'read_unloaded_slot', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'fn read_unloaded_slot(', note: 'Asks the CacheDB for a slot absent from the transaction overlay.' },
        { sym: 'get_storage', repo: 'rethevm', file: 'crates/evm2/src/evm/db/cache.rs', needle: 'fn get_storage(&mut self, address: &Address, key: &Word) -> DbResult<Word> {', note: 'In-block cache: slots committed by earlier transactions; else the backing database.' },
        { sym: 'get_storage', file: 'crates/evm/evm/src/database.rs', needle: 'fn get_storage(&mut self, address: &Address, key: &Word) -> Result<Word, Self::Error> {', note: 'Reth adapter: converts the key and calls the EvmStateProvider.' },
      ],
      write: [
        { sym: 'storage', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub fn storage<\'s>(&\'s mut self, address: &\'s Address) -> DbResult<StorageHandle<\'s, \'a>> {', note: 'Loads the owning account; returns a journaled StorageHandle over its overlay.' },
        { sym: 'into_slot_with_skip_and_warm', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn into_slot_with_skip_and_warm(', note: 'Loads the slot and warms it before the write.' },
        { sym: 'write', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn write(&mut self, value: Word) -> (Word, Word) {', note: 'Records original and present, then sets the new value.' },
        { sym: 'set', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn set(&mut self, value: Word) {', note: 'Updates the overlay slot and journals StorageChange with the previous value.' },
        { sym: 'checkpoint', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub const fn checkpoint(&self) -> StateCheckpoint {', note: 'Snapshot: journal and logs lengths before a call frame.' },
        { sym: 'rollback', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub fn rollback(&mut self, checkpoint: StateCheckpoint, features: EvmFeatures) {', note: 'Revert: pops journal entries to the checkpoint, restoring previous values.' },
      ],
      take: 'A transaction overlay holds touched slots; a journal of previous values undoes writes on revert; the CacheDB caches earlier transactions.',
    },
    cache: {
      read: [
        { sym: 'storage', file: 'crates/engine/execution-cache/src/cached_state.rs', needle: 'fn storage(', note: 'Checks the txpool snapshot, then the shared execution cache.' },
        { sym: 'get_or_try_insert_storage_with', file: 'crates/engine/execution-cache/src/cached_state.rs', needle: 'pub fn get_or_try_insert_storage_with<E>(', note: 'FixedCache keyed by (address, slot); on miss reads the provider and fills.' },
        { sym: 'storage', file: 'crates/storage/storage-overlay/src/provider.rs', needle: 'fn storage(', note: 'Execution overlay: slots written by blocks above the database tip.' },
        { sym: 'storage_value', file: 'crates/storage/storage-overlay/src/builder.rs', needle: 'pub(crate) fn storage_value(&self, address: Address, slot: U256) -> Option<U256> {', note: 'Map lookup of the overlay storage; wiped accounts read zero.' },
      ],
      write: [],
      take: 'A shared FixedCache in the execution cache, then the execution overlay of unpersisted blocks; serial execution only looks up, BAL execution fills misses.',
    },
    db: {
      read: [
        { sym: 'storage_from_db', file: 'crates/storage/storage-overlay/src/provider.rs', needle: 'fn storage_from_db(', note: 'Opens a dup-sort cursor on MDBX HashedStorages for hashed datadirs.' },
        { sym: 'seek_by_key_subkey', file: 'crates/storage/storage-overlay/src/provider.rs', needle: '.seek_by_key_subkey(hashed_address, hashed_slot)?', note: 'Seeks key keccak(address), subkey keccak(slot); returns the value.' },
      ],
      write: [],
      take: 'MDBX HashedStorages: dup-sort table keyed by keccak(address) with subkey keccak(slot); v1 datadirs read PlainStorageState by address.',
    },
    root: {
      read: [],
      write: [
        { sym: 'on_hashed_state_update', file: 'crates/engine/tree/src/tree/state_root_strategy/sparse_trie.rs', needle: 'fn on_hashed_state_update(&mut self, hashed_state_update: HashedPostState) {', note: 'Receives each transaction\'s hashed changes as account and storage leaf updates.' },
        { sym: 'apply_new_updates', file: 'crates/engine/tree/src/tree/state_root_strategy/sparse_trie.rs', needle: 'fn apply_new_updates(&mut self) -> SparseTrieResult<()> {', note: 'Queues storage updates per account; applies account updates to the trie.' },
        { sym: 'update_leaves', file: 'crates/trie/sparse/src/trie.rs', needle: 'pub fn update_leaves(', note: 'Applies leaf updates to revealed paths; requests proofs for blind paths.' },
        { sym: 'root_with_updates', file: 'crates/engine/tree/src/tree/state_root_strategy/sparse_trie.rs', needle: 'match self.trie.root_with_updates(self.new_epoch) {', note: 'After all updates, hashes the sparse trie and collects node updates.' },
        { sym: 'root_with_updates', file: 'crates/trie/sparse/src/state.rs', needle: 'pub fn root_with_updates(', note: 'Hashes the account trie and takes updated and removed nodes.' },
        { sym: 'state_root_with_updates', file: 'crates/engine/tree/src/tree/state_root_strategy/mod.rs', needle: 'provider.state_root_with_updates(hashed_state.get().as_ref().clone())?;', note: 'Serial fallback: hashes the whole hashed post state over database cursors.' },
      ],
      take: 'A background sparse-trie task applies per-transaction hashed updates during execution and hashes at the end; a serial database-root fallback races it after a timeout.',
    },
    commit: {
      read: [],
      write: [
        { sym: 'into_bundle', repo: 'rethevm', file: 'crates/evm2/src/block/state.rs', needle: 'pub fn into_bundle(self) -> BundleState {', note: 'Finalizes the block\'s account transitions into a BundleState with reverts.' },
        { sym: 'spawn_deferred_trie_task', file: 'crates/engine/tree/src/tree/payload_validator.rs', needle: 'fn spawn_deferred_trie_task(', note: 'Attaches BundleState, hashed state and trie updates to an ExecutedBlock.' },
        { sym: 'insert_executed', file: 'crates/engine/tree/src/tree/state.rs', needle: 'pub fn insert_executed(&mut self, executed: ExecutedBlock<N>) {', note: 'Stores the executed block in the in-memory block tree and overlay.' },
        { sym: 'insert_block', file: 'crates/storage/storage-overlay/src/manager.rs', needle: 'pub fn insert_block(&self, block: ExecutedBlock<N>) {', note: 'Adds the block\'s state to the execution overlay for later reads.' },
        { sym: 'update_blocks', file: 'crates/chain-state/src/in_memory.rs', needle: 'fn update_blocks<I, R>(&self, new_blocks: I, reorged: R)', note: 'Links canonical blocks into the in-memory canonical chain as BlockState.' },
      ],
      take: 'After execution the block\'s BundleState rides an ExecutedBlock into the in-memory block tree, the execution overlay and the canonical in-memory chain.',
    },
    flush: {
      read: [],
      write: [
        { sym: 'get_save_blocks_input', file: 'crates/engine/tree/src/tree/mod.rs', needle: 'fn get_save_blocks_input(&self, target: PersistTarget) -> Option<SaveBlocksInput<N>> {', note: 'Returns a range once in-memory canonical blocks exceed the threshold.' },
        { sym: 'on_save_blocks', file: 'crates/engine/tree/src/persistence.rs', needle: 'fn on_save_blocks(', note: 'Persistence thread: opens a read-write provider, saves, commits.' },
        { sym: 'save_blocks', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'pub fn save_blocks(&self, input: &SaveBlocksInput<N::Primitives>) -> ProviderResult<()> {', note: 'Checks persistence frontiers, then writes the block range.' },
        { sym: 'write_state', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'fn write_state<\'a>(', note: 'Per block: writes reverts, changesets and plain state or bytecodes.' },
        { sym: 'write_hashed_state', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'fn write_hashed_state(&self, hashed_state: &HashedPostStateSorted) -> ProviderResult<()> {', note: 'Upserts merged hashed accounts and storage into MDBX in one batch.' },
        { sym: 'write_trie_updates_sorted', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'fn write_trie_updates_sorted(&self, trie_updates: &TrieUpdatesSorted) -> ProviderResult<usize> {', note: 'Writes merged branch-node updates for the whole range in one batch.' },
      ],
      take: 'Above 50 canonical in-memory blocks a persistence thread writes all but the newest 5; hashed state and trie updates go in single batches.',
    },
  },
};
