// ethrex at v32.0.0: the SLOAD and SSTORE paths from the interpreter down to RocksDB and back up.
// Every hop names the symbol, the file in the ethrex repo, the needle that pins the line, and what
// that line does with the value. Empty lanes are stages this client has no separate mechanism for.

export default {
  id: 'ethrex',
  stages: {
    opcode: {
      read: [
        { sym: 'OpSLoadHandler', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'pub struct OpSLoadHandler;', note: 'Pops the key, charges warm or cold gas, asks the VM for the slot.' },
        { sym: 'get_storage_value', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'vm.get_storage_value(address, key)?;', note: 'First call from the interpreter into the block database.' },
      ],
      write: [
        { sym: 'OpSStoreHandler', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'pub struct OpSStoreHandler;', note: 'Checks the stipend, then reads current and original values before writing.' },
        { sym: 'access_storage_slot_for_sstore', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'vm.access_storage_slot_for_sstore(to, key)?;', note: 'Marks the slot warm and returns current, original and cold flag.' },
        { sym: 'update_account_storage', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'vm.update_account_storage(to, key, storage_slot_key, value, current_value)?;', note: 'Writes only when the value changed.' },
      ],
      take: 'Both opcodes call VM methods on GeneralizedDatabase, the block cache; SSTORE also reads before it writes.',
    },
    block: {
      read: [
        { sym: 'get_storage_value', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn get_storage_value(', note: 'Resolves a slot against the executing block before the store.' },
        { sym: 'get', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'account.storage.get(&key)', note: 'A slot touched this block is served from the account storage map.' },
      ],
      write: [
        { sym: 'update_account_storage', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn update_account_storage(', note: 'Backs up the old value, then records the new one.' },
        { sym: 'backup_storage_slot', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn backup_storage_slot(', note: 'Journals the first-seen value in the frame backup.' },
        { sym: 'insert', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'account.storage.insert(key, new_value);', note: 'The new value lands in the account storage map.' },
        { sym: 'push_backup', file: 'crates/vm/levm/src/vm.rs', needle: 'pub fn push_backup(&mut self) {', note: 'Snapshot: each sub-call starts with a parent substate checkpoint.' },
        { sym: 'handle_state_backup', file: 'crates/vm/levm/src/opcode_handlers/system.rs', needle: 'pub fn handle_state_backup(', note: 'On a failed frame, reverts the substate and restores the cache.' },
        { sym: 'restore_cache_state', file: 'crates/vm/levm/src/utils.rs', needle: 'pub fn restore_cache_state(', note: 'Revert: writes the journaled slot values back into the cache.' },
      ],
      take: 'Slots live in per-account storage maps inside GeneralizedDatabase; SSTORE journals the first-seen value in a CallFrameBackup that REVERT restores.',
    },
    cache: {
      read: [
        { sym: 'get_value_from_database', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'fn get_value_from_database(', note: 'Block cache miss: asks the store trait object for the slot.' },
        { sym: 'get_storage_value', file: 'crates/vm/levm/src/db/mod.rs', needle: 'fn get_storage_value(&self, address: Address, key: H256) -> Result<U256, DatabaseError> {', note: 'CachingDatabase checks its shared slot map before the inner store.' },
        { sym: 'get_storage_at_root_with_known_storage_root', file: 'crates/blockchain/vm.rs', needle: '.get_storage_at_root_with_known_storage_root(', note: 'StoreVmDatabase passes the parent root and the account storage root.' },
        { sym: 'get_storage_at_root_with_known_storage_root', file: 'crates/storage/store.rs', needle: 'pub fn get_storage_at_root_with_known_storage_root(', note: 'Opens the account storage trie under the parent state root.' },
        { sym: 'get', file: 'crates/storage/layering.rs', needle: 'fn get(&self, key: Nibbles) -> Result<Option<Vec<u8>>, TrieError> {', note: 'TrieWrapper prefixes the account hash and runs the read cascade.' },
        { sym: 'get', file: 'crates/storage/layering.rs', needle: 'pub fn get(&self, state_root: H256, key: &[u8]) -> Option<Vec<u8>> {', note: 'Bloom filter, then walks the diff layers newest to oldest.' },
      ],
      write: [],
      take: 'A shared CachingDatabase, often carried over from the mempool prewarmer, then the TrieLayerCache of up to 128 per-block diff layers.',
    },
    db: {
      read: [
        { sym: 'get', file: 'crates/common/trie/trie.rs', needle: "pub fn get(&self, pathrlp: &[u8]) -> Result<Option<ValueRLP>, TrieError> {", note: 'Reads the flat leaf when generated, else walks trie nodes.' },
        { sym: 'get', file: 'crates/storage/trie.rs', needle: 'fn get(&self, key: Nibbles) -> Result<Option<Vec<u8>>, TrieError> {', note: 'BackendTrieDB reads the key from its table through the read view.' },
        { sym: 'table_for_key', file: 'crates/storage/trie.rs', needle: 'fn table_for_key(&self, key: &[u8])', note: 'A 131-byte leaf key is STORAGE_FLATKEYVALUE, a shorter one a node table.' },
        { sym: 'get', file: 'crates/storage/backend/rocksdb.rs', needle: "fn get(&self, table: &'static str, key: &[u8]) -> Result<Option<Vec<u8>>, StoreError> {", note: 'One RocksDB get on the column family.' },
      ],
      write: [],
      take: 'RocksDB: the keccak(slot) nibbles under the account hash prefix, read from STORAGE_FLATKEYVALUE or STORAGE_TRIE_NODES.',
    },
    root: {
      read: [],
      write: [
        { sym: 'send_state_transitions_tx', file: 'crates/vm/backends/levm/mod.rs', needle: 'LEVM::send_state_transitions_tx(&merkleizer, db, queue_length)?;', note: 'Every few transactions, streams dirty accounts to the merkleizer thread.' },
        { sym: 'get_state_transitions_tx', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn get_state_transitions_tx(', note: 'Diffs each account against its initial storage, emits AccountUpdates.' },
        { sym: 'handle_merkleization', file: 'crates/blockchain/blockchain.rs', needle: 'fn handle_merkleization(', note: 'Routes each update to one of 16 workers by first address nibble.' },
        { sym: 'insert', file: 'crates/blockchain/blockchain.rs', needle: 'trie.insert(hashed_key.as_bytes().to_vec(), value.encode_to_vec())?;', note: 'Buffered slots are written into the account storage trie.' },
        { sym: 'commit', file: 'crates/blockchain/blockchain.rs', needle: 'root.commit(Nibbles::default(), &mut state_updates, &NativeCrypto);', note: 'Hashes the reassembled root and collects changed nodes.' },
        { sym: 'validate_state_root', file: 'crates/blockchain/blockchain.rs', needle: 'pub fn validate_state_root(', note: 'Compares the computed root with the block header.' },
      ],
      take: 'During execution: a merkleizer thread with 16 shard workers updates the tries and hashes the root from the 16 subtries.',
    },
    commit: {
      read: [],
      write: [
        { sym: 'store_block', file: 'crates/blockchain/blockchain.rs', needle: 'pub fn store_block(', note: 'Packs the trie diff, block and receipts into an UpdateBatch.' },
        { sym: 'apply_updates', file: 'crates/storage/store.rs', needle: 'fn apply_updates(', note: 'Sends the batch to the single persist worker, then waits for its ack.' },
        { sym: 'apply_trie_phase1', file: 'crates/storage/store.rs', needle: 'apply_trie_phase1(', note: "Builds the block's diff layer and swaps it into the layer cache." },
        { sym: 'put_batch', file: 'crates/storage/layering.rs', needle: 'pub fn put_batch(', note: 'Inserts one TrieLayer keyed by the new root, linked to its parent.' },
        { sym: 'flush_block_data', file: 'crates/storage/store.rs', needle: 'fn flush_block_data(', note: 'Headers, bodies and receipts go to RocksDB now; the state stays in memory.' },
      ],
      take: 'The trie diff becomes one in-memory TrieLayer keyed by the new state root; only block data and code reach RocksDB here.',
    },
    flush: {
      read: [],
      write: [
        { sym: 'commit_trie_if_due', file: 'crates/storage/store.rs', needle: 'fn commit_trie_if_due(', note: 'After each block, asks whether a layer is committable.' },
        { sym: 'get_commitable', file: 'crates/storage/store.rs', needle: 'trie.get_commitable(parent_state_root)', note: 'The safe-commit root must sit on the layer ancestor chain.' },
        { sym: 'commit_to_disk', file: 'crates/storage/store.rs', needle: 'commit_to_disk(backend, fkv_ctl, trie_cache, &trie, root, is_batch)', note: 'Writes the layer and its ancestors in one RocksDB batch.' },
        { sym: 'commit', file: 'crates/storage/store.rs', needle: 'let committed_layers = trie_mut.commit(root)', note: 'Removes the layers from the cache, oldest first.' },
        { sym: 'put', file: 'crates/storage/store.rs', needle: 'result = write_tx.put(table, key, value);', note: 'Each node lands in its column family by key length.' },
        { sym: 'forkchoice_update', file: 'crates/storage/store.rs', needle: 'pub async fn forkchoice_update(', note: 'Trigger: moves the safe-commit root to head minus 128, pokes a flush.' },
      ],
      take: 'Each forkchoice update moves the safe-commit root 128 blocks behind the head, and layers at or below it are written to RocksDB.',
    },
  },
};
