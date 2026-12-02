// Reth's SLOAD and SSTORE paths, pinned to reth v2.11.0 and the evm2 commit it wraps.

export default {
  id: 'reth',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Asks this block for the slot value; a cold read costs extra gas.', sym: 'sload', repo: 'rethevm', file: 'crates/evm2/src/interpreter/instructions/host.rs', needle: 'pub fn sload(cx: _, [key]: [Word]) -> Result<out> {' },
        { kind: 'evm', label: 'the interpreter\'s slot read', note: 'Opens the running contract\'s storage and loads the slot, marking it warm.', sym: 'sload', repo: 'rethevm', file: 'crates/evm2/src/evm/mod.rs', needle: 'fn sload(' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Takes the slot number and the new value and starts the write.', sym: 'sstore', repo: 'rethevm', file: 'crates/evm2/src/interpreter/instructions/host.rs', needle: 'pub fn sstore(cx: _, [key, value]: [Word]) -> Result {' },
        { kind: 'evm', label: 'the checks before the write', note: 'Refuses in a read-only call, charges gas, then asks the block to write.', sym: 'sstore_with', repo: 'rethevm', file: 'crates/evm2/src/interpreter/instructions/host.rs', needle: 'pub fn sstore_with<T: EvmTypesHost>(' },
        { kind: 'evm', label: 'the interpreter\'s slot write', note: 'Stores the new value and hands back the slot\'s original and previous values.', sym: 'sstore', repo: 'rethevm', file: 'crates/evm2/src/evm/mod.rs', needle: 'fn sstore(' },
      ],
      take: 'SLOAD and SSTORE each charge gas around one call into this block\'s memory that opens the contract\'s slot map with the undo record attached.',
    },
    block: {
      read: [
        { kind: 'block', label: 'the contract\'s touched slots', note: 'Finds the contract\'s account in this block\'s memory and opens its slot map.', sym: 'storage', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub fn storage<\'s>(&\'s mut self, address: &\'s Address) -> DbResult<StorageHandle<\'s, \'a>> {' },
        { kind: 'block', label: 'find or load the slot', note: 'Loads the slot, marks it warm, reports whether this access was cold.', sym: 'into_slot_with_skip_and_warm', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn into_slot_with_skip_and_warm(' },
        { kind: 'block', label: 'this transaction\'s touched slots', note: 'A slot touched by this transaction answers at once; others are fetched from below.', sym: 'into_slot_inner', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'fn into_slot_inner<const WARM: bool>(' },
        { kind: 'block', label: 'ask this block\'s cache', note: 'For a slot untouched in this transaction, asks the cache shared by this block.', sym: 'read_unloaded_slot', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'fn read_unloaded_slot(' },
        { kind: 'block', label: 'the cache for this block', note: 'Reuses a value this block already loaded or wrote; otherwise asks on.', sym: 'get_storage', repo: 'rethevm', file: 'crates/evm2/src/evm/db/cache.rs', needle: 'fn get_storage(&mut self, address: &Address, key: &Word) -> DbResult<Word> {' },
        { kind: 'cache', label: 'ask the memory across blocks', note: 'Passes the question to the memory across blocks; a missing slot reads zero.', sym: 'get_storage', file: 'crates/evm/evm/src/database.rs', needle: 'fn get_storage(&mut self, address: &Address, key: &Word) -> Result<Word, Self::Error> {' },
      ],
      write: [
        { kind: 'block', label: 'the contract\'s touched slots', note: 'Finds the contract\'s account in this block\'s memory and opens its slot map.', sym: 'storage', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub fn storage<\'s>(&\'s mut self, address: &\'s Address) -> DbResult<StorageHandle<\'s, \'a>> {' },
        { kind: 'block', label: 'find or load the slot', note: 'Loads the slot and warms it before the write.', sym: 'into_slot_with_skip_and_warm', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn into_slot_with_skip_and_warm(' },
        { kind: 'block', label: 'store the new value', note: 'Hands back the slot\'s original and previous values, then stores the new value.', sym: 'write', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn write(&mut self, value: Word) -> (Word, Word) {' },
        { kind: 'journal', label: 'the undo record', note: 'If the value changed, stores it and records the old one for undo.', sym: 'set', repo: 'rethevm', file: 'crates/evm2/src/evm/state/storage.rs', needle: 'pub fn set(&mut self, value: Word) {' },
        { kind: 'journal', label: 'a bookmark before a call', note: 'Counts how many undo entries and logs exist, so a revert can stop here.', sym: 'checkpoint', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub const fn checkpoint(&self) -> StateCheckpoint {' },
        { kind: 'journal', label: 'undo back to the bookmark', note: 'On revert, walks the undo record backwards to the bookmark, putting old values back.', sym: 'rollback', repo: 'rethevm', file: 'crates/evm2/src/evm/state/mod.rs', needle: 'pub fn rollback(&mut self, checkpoint: StateCheckpoint, features: EvmFeatures) {' },
      ],
      take: 'Each transaction\'s map holds touched slots. A journal of previous values undoes writes on revert. This block\'s cache holds what earlier transactions loaded or wrote.',
    },
    cache: {
      read: [
        { kind: 'cache', label: 'memory shared across blocks', note: 'First checks a preview of pending transactions, then the cache all blocks share.', sym: 'storage', file: 'crates/engine/execution-cache/src/cached_state.rs', needle: 'fn storage(' },
        { kind: 'cache', label: 'the slot\'s cache entry', note: 'One entry per slot; on a miss the value is fetched and kept here.', sym: 'get_or_try_insert_storage_with', file: 'crates/engine/execution-cache/src/cached_state.rs', needle: 'pub fn get_or_try_insert_storage_with<E>(' },
        { kind: 'cache', label: 'blocks still only in memory', note: 'Serves the slot from blocks not yet on disk; otherwise reads the database.', sym: 'storage', file: 'crates/storage/storage-overlay/src/provider.rs', needle: 'fn storage(' },
        { kind: 'cache', label: 'the map of written slots', note: 'Looks the slot up among the written values; a destroyed account\'s slots read zero.', sym: 'storage_value', file: 'crates/storage/storage-overlay/src/builder.rs', needle: 'pub(crate) fn storage_value(&self, address: Address, slot: U256) -> Option<U256> {' },
      ],
      write: [],
      take: 'A fixed-size cache shared across blocks, then the layers of blocks not yet saved. Serial execution only looks up. Block access list execution fills misses.',
    },
    db: {
      read: [
        { kind: 'db', label: 'MDBX, hashed storage table', note: 'Hashes the address and slot, then opens the table they are stored under.', sym: 'storage_from_db', file: 'crates/storage/storage-overlay/src/provider.rs', needle: 'fn storage_from_db(' },
        { kind: 'db', label: 'find the slot\'s hashed entry', note: 'Jumps to the hashed address, then to the hashed slot; returns the value.', sym: 'seek_by_key_subkey', file: 'crates/storage/storage-overlay/src/provider.rs', needle: '.seek_by_key_subkey(hashed_address, hashed_slot)?' },
      ],
      write: [],
      take: 'MDBX stores each slot under the keccak hash of its account, then of the slot. A v1 datadir reads slots by plain address instead.',
    },
    root: {
      read: [],
      write: [
        { kind: 'root', label: 'the background trie task', note: 'Each transaction\'s hashed changes arrive here as new leaves for the tries.', sym: 'on_hashed_state_update', file: 'crates/engine/tree/src/tree/state_root_strategy/sparse_trie.rs', needle: 'fn on_hashed_state_update(&mut self, hashed_state_update: HashedPostState) {' },
        { kind: 'root', label: 'sort the changes by trie', note: 'Slots are queued per account for their storage tries; account changes are applied now.', sym: 'apply_new_updates', file: 'crates/engine/tree/src/tree/state_root_strategy/sparse_trie.rs', needle: 'fn apply_new_updates(&mut self) -> SparseTrieResult<()> {' },
        { kind: 'root', label: 'update the known paths', note: 'Places new leaves on paths the trie already knows; unknown paths need proofs.', sym: 'update_leaves', file: 'crates/trie/sparse/src/trie.rs', needle: 'pub fn update_leaves(' },
        { kind: 'root', label: 'hash the touched paths', note: 'Once every change is in, hashes the trie and collects the changed nodes.', sym: 'root_with_updates', file: 'crates/engine/tree/src/tree/state_root_strategy/sparse_trie.rs', needle: 'match self.trie.root_with_updates(self.new_epoch) {' },
        { kind: 'root', label: 'the state root comes out', note: 'Returns the state root together with every node added, changed or removed.', sym: 'root_with_updates', file: 'crates/trie/sparse/src/state.rs', needle: 'pub fn root_with_updates(' },
        { kind: 'root', label: 'the backup hash run', note: 'If the background task is too slow, hashes the changed paths from the database.', sym: 'state_root_with_updates', file: 'crates/engine/tree/src/tree/state_root_strategy/mod.rs', needle: 'provider.state_root_with_updates(hashed_state.get().as_ref().clone())?;' },
      ],
      take: 'A background task applies each transaction\'s changes to a sparse trie during execution, then hashes it. After a timeout, a single-threaded database run races it.',
    },
    commit: {
      read: [],
      write: [
        { kind: 'layer', label: 'pack up the block\'s changes', note: 'Packs the block\'s final account and slot changes, plus the data to undo them.', sym: 'into_bundle', repo: 'rethevm', file: 'crates/evm2/src/block/state.rs', needle: 'pub fn into_bundle(self) -> BundleState {' },
        { kind: 'layer', label: 'the block\'s finished package', note: 'Puts the block\'s changes, their hashed form and the trie updates together.', sym: 'spawn_deferred_trie_task', file: 'crates/engine/tree/src/tree/payload_validator.rs', needle: 'fn spawn_deferred_trie_task(' },
        { kind: 'layer', label: 'the in-memory block tree', note: 'Hangs the block into the tree of recent blocks and passes its changes on.', sym: 'insert_executed', file: 'crates/engine/tree/src/tree/state.rs', needle: 'pub fn insert_executed(&mut self, executed: ExecutedBlock<N>) {' },
        { kind: 'layer', label: 'a new layer in memory', note: 'Adds the block\'s changes as a new layer, so later reads see them.', sym: 'insert_block', file: 'crates/storage/storage-overlay/src/manager.rs', needle: 'pub fn insert_block(&self, block: ExecutedBlock<N>) {' },
        { kind: 'layer', label: 'the canonical chain in memory', note: 'Links the new blocks onto the canonical chain in memory, dropping any reorged ones.', sym: 'update_blocks', file: 'crates/chain-state/src/in_memory.rs', needle: 'fn update_blocks<I, R>(&self, new_blocks: I, reorged: R)' },
      ],
      take: 'After execution the block carries its changes into the tree of recent blocks, a new layer in memory, and the canonical chain in memory.',
    },
    flush: {
      read: [],
      write: [
        { kind: 'disk', label: 'choose the blocks to save', note: 'When too many blocks sit in memory, picks the oldest ones to save.', sym: 'get_save_blocks_input', file: 'crates/engine/tree/src/tree/mod.rs', needle: 'fn get_save_blocks_input(&self, target: PersistTarget) -> Option<SaveBlocksInput<N>> {' },
        { kind: 'disk', label: 'the write to disk begins', note: 'The saving thread opens the database for writing, writes the range, and commits it.', sym: 'on_save_blocks', file: 'crates/engine/tree/src/persistence.rs', needle: 'fn on_save_blocks(' },
        { kind: 'disk', label: 'check what is already saved', note: 'Confirms the database ends where expected, then writes the whole range of blocks.', sym: 'save_blocks', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'pub fn save_blocks(&self, input: &SaveBlocksInput<N::Primitives>) -> ProviderResult<()> {' },
        { kind: 'disk', label: 'accounts, slots and undo data', note: 'Writes each block\'s undo data, its history, and the latest accounts, slots and code.', sym: 'write_state', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'fn write_state<\'a>(' },
        { kind: 'disk', label: 'MDBX, hashed tables', note: 'Writes the hashed accounts and slots for the whole range in one batch.', sym: 'write_hashed_state', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'fn write_hashed_state(&self, hashed_state: &HashedPostStateSorted) -> ProviderResult<()> {' },
        { kind: 'disk', label: 'MDBX, trie node tables', note: 'Writes the changed trie nodes for the whole range in one batch.', sym: 'write_trie_updates_sorted', file: 'crates/storage/provider/src/providers/database/provider.rs', needle: 'fn write_trie_updates_sorted(&self, trie_updates: &TrieUpdatesSorted) -> ProviderResult<usize> {' },
      ],
      take: 'Above 50 canonical in-memory blocks a persistence thread writes all but the newest 5; hashed state and trie updates go in single batches.',
    },
  },
};
