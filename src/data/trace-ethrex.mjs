// ethrex at v32.0.0.

export default {
  id: 'ethrex',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Takes the slot number off the stack, charges gas, then fetches the value.', sym: 'OpSLoadHandler', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'pub struct OpSLoadHandler;' },
        { kind: 'evm', label: "ask this block's touched slots", note: "Hands the slot number to this block's memory and gets the value back.", sym: 'get_storage_value', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'vm.get_storage_value(address, key)?;' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Takes the slot and new value, charges gas, then writes if changed.', sym: 'OpSStoreHandler', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'pub struct OpSStoreHandler;' },
        { kind: 'evm', label: 'read the slot before writing', note: 'Marks the slot as read and fetches its current and original values.', sym: 'access_storage_slot_for_sstore', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'vm.access_storage_slot_for_sstore(to, key)?;' },
        { kind: 'evm', label: 'hand the new value over', note: "Sends the new value to the block's memory, only when it changed.", sym: 'update_account_storage', file: 'crates/vm/levm/src/opcode_handlers/stack_memory_storage_flow.rs', needle: 'vm.update_account_storage(to, key, storage_slot_key, value, current_value)?;' },
      ],
      take: "Both opcodes ask this block's working memory for slots; SSTORE also reads the slot before it writes.",
    },
    block: {
      read: [
        { kind: 'block', label: "this block's touched slots", note: 'Checks what this block has touched first; only a miss goes further down.', sym: 'get_storage_value', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn get_storage_value(' },
        { kind: 'block', label: "the account's slot map", note: 'A slot this block already touched is answered straight from memory.', sym: 'get', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'account.storage.get(&key)' },
      ],
      write: [
        { kind: 'block', label: 'record the new value', note: 'Backs up the old value, then records the new one.', sym: 'update_account_storage', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn update_account_storage(' },
        { kind: 'journal', label: 'the undo record', note: 'Keeps the value the slot had before this call first changed it.', sym: 'backup_storage_slot', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn backup_storage_slot(' },
        { kind: 'block', label: "the account's slot map", note: "The new value replaces the old one in this block's memory.", sym: 'insert', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'account.storage.insert(key, new_value);' },
        { kind: 'journal', label: 'a checkpoint per sub-call', note: 'Each nested call starts a fresh list of refunds, logs and touched accounts.', sym: 'push_backup', file: 'crates/vm/levm/src/vm.rs', needle: 'pub fn push_backup(&mut self) {' },
        { kind: 'journal', label: 'when the call ends', note: 'A failed call drops its list; a successful one merges it upward.', sym: 'handle_state_backup', file: 'crates/vm/levm/src/opcode_handlers/system.rs', needle: 'pub fn handle_state_backup(' },
        { kind: 'journal', label: 'put the old values back', note: "Writes each saved old value back into this block's memory.", sym: 'restore_cache_state', file: 'crates/vm/levm/src/utils.rs', needle: 'pub fn restore_cache_state(' },
      ],
      take: "Slots live in one map per account in this block's memory; the first value a call overwrites is kept so REVERT can restore it.",
    },
    cache: {
      read: [
        { kind: 'block', label: 'a miss in this block', note: "Asks the shared cache, then remembers the answer as the slot's starting value.", sym: 'get_value_from_database', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'fn get_value_from_database(' },
        { kind: 'cache', label: 'the shared slot cache', note: 'Checks a slot map shared across blocks before asking the store underneath.', sym: 'get_storage_value', file: 'crates/vm/levm/src/db/mod.rs', needle: 'fn get_storage_value(&self, address: Address, key: H256) -> Result<U256, DatabaseError> {' },
        { kind: 'cache', label: "read at the parent's root", note: "Passes the parent block's state root and the account's storage root along.", sym: 'get_storage_at_root_with_known_storage_root', file: 'crates/blockchain/vm.rs', needle: '.get_storage_at_root_with_known_storage_root(' },
        { kind: 'cache', label: "open the account's storage trie", note: 'Opens the account storage trie under the parent state root.', sym: 'get_storage_at_root_with_known_storage_root', file: 'crates/storage/store.rs', needle: 'pub fn get_storage_at_root_with_known_storage_root(' },
        { kind: 'cache', label: 'layers first, then disk', note: "Adds the account's hash to the key, then tries layers before disk.", sym: 'get', file: 'crates/storage/layering.rs', needle: 'fn get(&self, key: Nibbles) -> Result<Option<Vec<u8>>, TrieError> {' },
        { kind: 'cache', label: 'the newest 128 layers', note: 'A cheap filter skips missing keys; otherwise walks the layers newest first.', sym: 'get', file: 'crates/storage/layering.rs', needle: 'pub fn get(&self, state_root: H256, key: &[u8]) -> Option<Vec<u8>> {' },
      ],
      write: [],
      take: 'A shared read cache, often carried over from the mempool prewarmer, then up to 128 recent block layers kept in memory.',
    },
    db: {
      read: [
        { kind: 'db', label: 'walk the trie nodes', note: 'Fetches the slot directly when a ready-made entry exists, else walks down the trie.', sym: 'get', file: 'crates/common/trie/trie.rs', needle: "pub fn get(&self, pathrlp: &[u8]) -> Result<Option<ValueRLP>, TrieError> {" },
        { kind: 'db', label: "the database's read view", note: 'Reads the key from its table through one snapshot of the database.', sym: 'get', file: 'crates/storage/trie.rs', needle: 'fn get(&self, key: Nibbles) -> Result<Option<Vec<u8>>, TrieError> {' },
        { kind: 'db', label: 'pick the table by length', note: 'A 131-byte key is a slot leaf; a shorter one is a trie node.', sym: 'table_for_key', file: 'crates/storage/trie.rs', needle: 'fn table_for_key(&self, key: &[u8])' },
        { kind: 'db', label: 'RocksDB, the picked column', note: 'One lookup in RocksDB, in the column picked for this key.', sym: 'get', file: 'crates/storage/backend/rocksdb.rs', needle: "fn get(&self, table: &'static str, key: &[u8]) -> Result<Option<Vec<u8>>, StoreError> {" },
      ],
      write: [],
      take: "RocksDB: the hashed slot key under the account's hashed address, read from a slot table or a trie node table.",
    },
    root: {
      read: [],
      write: [
        { kind: 'root', label: 'send changes to hashing', note: 'Every few transactions, while the block still runs, changed accounts go to hashing.', sym: 'send_state_transitions_tx', file: 'crates/vm/backends/levm/mod.rs', needle: 'LEVM::send_state_transitions_tx(&merkleizer, db, queue_length)?;' },
        { kind: 'block', label: 'compare with starting values', note: 'Lists every account and slot whose value differs from before the block began.', sym: 'get_state_transitions_tx', file: 'crates/vm/levm/src/db/gen_db.rs', needle: 'pub fn get_state_transitions_tx(' },
        { kind: 'root', label: 'route to 16 workers', note: 'Sends each changed account to one of 16 workers, split by hashed address.', sym: 'handle_merkleization', file: 'crates/blockchain/blockchain.rs', needle: 'fn handle_merkleization(' },
        { kind: 'root', label: "into the account's storage trie", note: "A nonzero value is placed into the account's storage trie; zero removes it.", sym: 'insert', file: 'crates/blockchain/blockchain.rs', needle: 'trie.insert(hashed_key.as_bytes().to_vec(), value.encode_to_vec())?;' },
        { kind: 'root', label: 'hash the reassembled root', note: 'Joins the 16 partial tries, hashes the root, and collects the changed nodes.', sym: 'commit', file: 'crates/blockchain/blockchain.rs', needle: 'root.commit(Nibbles::default(), &mut state_updates, &NativeCrypto);' },
        { kind: 'root', label: 'check against the header', note: 'Checks the computed root against the one the block header claims.', sym: 'validate_state_root', file: 'crates/blockchain/blockchain.rs', needle: 'pub fn validate_state_root(' },
      ],
      take: 'During execution: a hashing thread with 16 workers updates the tries and hashes the root from 16 partial tries.',
    },
    commit: {
      read: [],
      write: [
        { kind: 'layer', label: "pack the block's changes", note: 'Packs the trie diff, block and receipts into one batch for the store.', sym: 'store_block', file: 'crates/blockchain/blockchain.rs', needle: 'pub fn store_block(' },
        { kind: 'layer', label: 'hand to the saving thread', note: 'Hands the batch to the single saving thread and waits for its confirmation.', sym: 'apply_updates', file: 'crates/storage/store.rs', needle: 'fn apply_updates(' },
        { kind: 'layer', label: 'a new layer in memory', note: "Builds one layer from the block's changed nodes and swaps it into place.", sym: 'apply_trie_phase1', file: 'crates/storage/store.rs', needle: 'apply_trie_phase1(' },
        { kind: 'layer', label: 'linked to its parent', note: "Adds the layer under the block's new state root, pointing at its parent.", sym: 'put_batch', file: 'crates/storage/layering.rs', needle: 'pub fn put_batch(' },
        { kind: 'disk', label: 'block data to RocksDB', note: 'Headers, bodies and receipts go to RocksDB now; the state stays in memory.', sym: 'flush_block_data', file: 'crates/storage/store.rs', needle: 'fn flush_block_data(' },
      ],
      take: 'The trie diff becomes one layer in memory, keyed by the new state root; only block data and code reach RocksDB here.',
    },
    flush: {
      read: [],
      write: [
        { kind: 'disk', label: 'whether a save is due', note: 'After each block, checks whether any waiting layers may now go to disk.', sym: 'commit_trie_if_due', file: 'crates/storage/store.rs', needle: 'fn commit_trie_if_due(' },
        { kind: 'cache', label: 'find the cutoff block', note: "The cutoff block, 128 behind the head, must be on this block's parent chain.", sym: 'get_commitable', file: 'crates/storage/store.rs', needle: 'trie.get_commitable(parent_state_root)' },
        { kind: 'disk', label: 'one write to disk', note: 'Saves that layer and every older one in a single RocksDB write.', sym: 'commit_to_disk', file: 'crates/storage/store.rs', needle: 'commit_to_disk(backend, fkv_ctl, trie_cache, &trie, root, is_batch)' },
        { kind: 'cache', label: 'drop the saved layers', note: 'Takes the saved layers out of memory so only newer ones remain.', sym: 'commit', file: 'crates/storage/store.rs', needle: 'let committed_layers = trie_mut.commit(root)' },
        { kind: 'disk', label: 'into the RocksDB batch', note: 'Each value is queued for its column, picked by key length; empty means delete.', sym: 'put', file: 'crates/storage/store.rs', needle: 'result = write_tx.put(table, key, value);' },
        { kind: 'disk', label: 'the forkchoice update trigger', note: 'Every forkchoice update moves the cutoff 128 blocks behind the head, starting a save.', sym: 'forkchoice_update', file: 'crates/storage/store.rs', needle: 'pub async fn forkchoice_update(' },
      ],
      take: 'Each forkchoice update moves the cutoff 128 blocks behind the head, and layers at or below it are written to RocksDB.',
    },
  },
};
