// Besu 26.11.3, Bonsai with full flat mode (the default).

const OPS = 'evm/src/main/java/org/hyperledger/besu/evm/operation/';
const EVM_WORLD = 'evm/src/main/java/org/hyperledger/besu/evm/worldstate/';
const BONSAI = 'ethereum/core/src/main/java/org/hyperledger/besu/ethereum/trie/pathbased/bonsai/';
const ACC = `${BONSAI}worldview/accumulator/`;
const STORAGE = `${BONSAI}storage/`;
const TRIE = 'ethereum/trie/src/main/java/org/hyperledger/besu/ethereum/trie/patricia/';
const COMMITTER = 'ethereum/core/src/main/java/org/hyperledger/besu/ethereum/mainnet/staterootcommitter/';
const ROCKSDB = 'plugins/rocksdb/src/main/java/org/hyperledger/besu/plugin/services/storage/rocksdb/';

export default {
  id: 'besu',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Pops the key, charges warm or cold, pushes the slot value.', sym: 'execute', file: `${OPS}SLoadOperation.java`, needle: 'public OperationResult execute(final MessageFrame frame, final EVM evm) {' },
        { kind: 'evm', label: 'look up the account', note: "Asks this call's working state for the account that owns the slot.", sym: 'getAccount', file: `${OPS}AbstractOperation.java`, needle: 'protected Account getAccount(final Address address, final MessageFrame frame) {' },
        { kind: 'evm', label: 'read the slot', note: "Reads the slot's current value from the account.", sym: 'getStorageValue', file: `${OPS}AbstractOperation.java`, needle: 'final UInt256 slotValue = account.getStorageValue(slotKey);' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Pops the slot number and new value, finds the account, checks gas.', sym: 'execute', file: `${OPS}SStoreOperation.java`, needle: 'public OperationResult execute(final MessageFrame frame, final EVM evm) {' },
        { kind: 'evm', label: 'the account being changed', note: "Asks this call's working state for the account to write to.", sym: 'getMutableAccount', file: `${OPS}AbstractOperation.java`, needle: 'protected MutableAccount getMutableAccount(final Address address, final MessageFrame frame) {' },
        { kind: 'evm', label: 'write the new value', note: "Sets the slot's new value on the account this call is changing.", sym: 'setStorageValue', file: `${OPS}SStoreOperation.java`, needle: 'account.setStorageValue(key, newValue);' },
      ],
      take: "Both SLOAD and SSTORE ask this call's working state for the account, then read or write the slot on it.",
    },
    block: {
      read: [
        { kind: 'block', label: "this call's written slots", note: "Returns a slot this call already wrote, else asks this block's working state.", sym: 'getStorageValue', file: `${EVM_WORLD}UpdateTrackingAccount.java`, needle: 'public UInt256 getStorageValue(final UInt256 key) {' },
        { kind: 'block', label: 'the account inside the block', note: "Forwards the read to this block's working state.", sym: 'getStorageValue', file: `${BONSAI}account/BonsaiAccount.java`, needle: 'public UInt256 getStorageValue(final UInt256 key) {' },
        { kind: 'block', label: 'hash the slot number', note: 'Hashes the slot number to build its lookup key.', sym: 'getStorageValue', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'public UInt256 getStorageValue(final Address address, final UInt256 slotKey) {' },
        { kind: 'block', label: "this block's touched slots", note: 'Returns a slot this block wrote, else asks the layer below.', sym: 'getStorageValueByStorageSlotKey', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'public Optional<UInt256> getStorageValueByStorageSlotKey(' },
      ],
      write: [
        { kind: 'block', label: 'a working copy per call', note: 'Each call frame gets its own working copy of the state.', sym: 'updater', file: `${EVM_WORLD}AbstractWorldUpdater.java`, needle: 'public WorldUpdater updater() {' },
        { kind: 'block', label: "this call's written slots", note: "Keeps the new value in this call's own list of writes.", sym: 'setStorageValue', file: `${EVM_WORLD}UpdateTrackingAccount.java`, needle: 'public void setStorageValue(final UInt256 key, final UInt256 value) {' },
        { kind: 'journal', label: 'the undo record', note: "On REVERT throws away this call's writes; nothing reached the block.", sym: 'revert', file: `${EVM_WORLD}StackedUpdater.java`, needle: 'public void revert() {' },
        { kind: 'journal', label: 'the undo record', note: "On success hands this call's slot writes to the caller's working copy.", sym: 'commit', file: `${EVM_WORLD}StackedUpdater.java`, needle: 'public void commit() {' },
        { kind: 'block', label: "this block's touched slots", note: "At transaction end copies each slot's old and new value into the block.", sym: 'commitUpdatedAccount', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'private void commitUpdatedAccount(final UpdateTrackingAccount<ACCOUNT> tracked) {' },
      ],
      take: "Each call frame keeps its own write buffer; at transaction end each slot's old and new value moves into this block's working state.",
    },
    cache: {
      read: [
        { kind: 'cache', label: 'the state under the block', note: 'Hashes the address and hands the read to the layer below.', sym: 'getStorageValueByStorageSlotKey', file: `${BONSAI}worldview/BonsaiWorldState.java`, needle: 'public Optional<UInt256> getStorageValueByStorageSlotKey(' },
        { kind: 'cache', label: "this block's frozen layer", note: 'Builds the key, then looks through the stacked memory layers.', sym: 'getStorageValueByStorageSlotKey', file: `${STORAGE}BonsaiWorldStateLayerStorage.java`, needle: 'public Optional<Bytes> getStorageValueByStorageSlotKey(' },
        { kind: 'cache', label: 'stacked memory layers', note: 'Looks in this layer, then its parents, then asks the cache.', sym: 'get', file: 'services/kvstore/src/main/java/org/hyperledger/besu/services/kvstore/LayeredKeyValueStorage.java', needle: 'public Optional<Bytes> get(' },
        { kind: 'cache', label: 'a shared cache across blocks', note: 'An optional cache of slots across blocks; off by default.', sym: 'getFromCacheOrStorage', file: `${STORAGE}cache/VersionedFlatDbCacheManager.java`, needle: 'public Optional<Bytes> getFromCacheOrStorage(' },
      ],
      write: [],
      take: 'A new payload runs on a frozen layer over a cached snapshot; the optional cache shared across blocks is off by default.',
    },
    db: {
      read: [
        { kind: 'db', label: 'the flat store', note: 'In full flat mode, one direct read, no trie walk.', sym: 'getFlatStorageValueByStorageSlotKey', file: `${STORAGE}flat/BonsaiFullFlatDbStrategy.java`, needle: 'public Optional<Bytes> getFlatStorageValueByStorageSlotKey(' },
        { kind: 'db', label: "build the slot's key", note: 'The key is the hashed address then the hashed slot, 64 bytes.', sym: 'concat', file: `${STORAGE}flat/BonsaiFullFlatDbStrategy.java`, needle: 'TrieBytes.concat(accountHash.getBytes(), storageSlotKey.getSlotHash().getBytes())' },
        { kind: 'db', label: 'RocksDB, slot column', note: 'One RocksDB lookup in the column that holds every slot.', sym: 'get', file: `${ROCKSDB}segmented/RocksDBColumnarKeyValueStorage.java`, needle: 'return Optional.ofNullable(getDB().get(safeColumnHandle(segment), readOptions, key));' },
      ],
      write: [],
      take: 'Full flat mode: the flat store reads the slot straight from the RocksDB slot column, keyed by the hashed address then the hashed slot.',
    },
    root: {
      read: [],
      write: [
        { kind: 'root', label: 'hash the finished block', note: 'Block end: hashes the trie, stages the writes, checks the root.', sym: 'persist', file: `${BONSAI}worldview/PathBasedWorldState.java`, needle: 'public void persist(final BlockHeader blockHeader, final StateRootCommitter committer) {' },
        { kind: 'root', label: 'the hashing job', note: "Runs the hashing over this block's changes and collects the writes.", sym: 'compute', file: `${COMMITTER}DefaultStateRootCommitter.java`, needle: 'public StateRootComputation compute(' },
        { kind: 'root', label: 'storage tries, then accounts', note: "Hashes each changed account's storage trie in parallel, then the account trie.", sym: 'executeInto', file: `${COMMITTER}DefaultStateRootCommitter.java`, needle: 'Hash executeInto(' },
        { kind: 'root', label: "each account's storage trie", note: "Puts each changed slot hash into the account's storage trie.", sym: 'updateStorageTrie', file: `${COMMITTER}DefaultStateRootCommitter.java`, needle: 'private Hash updateStorageTrie(' },
        { kind: 'root', label: 'collect the changed nodes', note: 'Hands the changed trie nodes to the waiting storage write.', sym: 'commit', file: `${TRIE}ParallelStoredMerklePatriciaTrie.java`, needle: 'public void commit(final NodeUpdater nodeUpdater) {' },
        { kind: 'root', label: 'hash the touched paths', note: 'Walks only the touched paths in parallel, loading and hashing nodes.', sym: 'processPendingUpdates', file: `${TRIE}ParallelStoredMerklePatriciaTrie.java`, needle: 'private void processPendingUpdates(' },
      ],
      take: "Each changed account's storage trie updates in parallel, then the account trie; both run on a pool of threads that split the work.",
    },
    commit: {
      read: [],
      write: [
        { kind: 'layer', label: 'the trie log', note: "Copies this block's changes; the trie log is written after validation.", sym: 'deferTrieLog', file: `${BONSAI}trielog/TrieLogManager.java`, needle: 'public Runnable deferTrieLog(' },
        { kind: 'layer', label: 'save the trie log', note: "Saves the trie log under the block's hash, before any state.", sym: 'storeTrieLog', file: `${BONSAI}trielog/TrieLogManager.java`, needle: 'protected synchronized void storeTrieLog(' },
        { kind: 'layer', label: 'the trie log lands first', note: 'Commits only the trie log to RocksDB; the rest waits.', sym: 'commitTrieLogOnly', file: `${STORAGE}BonsaiWorldStateKeyValueStorage.java`, needle: 'public void commitTrieLogOnly() {' },
        { kind: 'layer', label: 'a new layer in memory', note: "Keeps a snapshot of the head's state as the newest cached layer.", sym: 'addCachedLayer', file: `${BONSAI}worldview/cache/PathBasedWorldStateCacheManager.java`, needle: 'public synchronized void addCachedLayer(' },
      ],
      take: "The block's state lands as a trie log first; after the head's state is written, a RocksDB snapshot joins the 512 cached layers.",
    },
    flush: {
      read: [],
      write: [
        { kind: 'disk', label: 'a forkchoice update', note: 'Moves the head to the new block, which starts the disk write.', sym: 'moveWorldStateTo', file: 'consensus/merge/src/main/java/org/hyperledger/besu/consensus/merge/blockcreation/MergeCoordinator.java', needle: 'private boolean moveWorldStateTo(final BlockHeader newHead) {' },
        { kind: 'layer', label: 'replay the trie log', note: "Replays the new block's trie log onto the head's state.", sym: 'rollForward', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'public void rollForward(final TrieLog layer) {' },
        { kind: 'disk', label: 'the pending write batch', note: 'Puts the staged flat values and trie nodes into the pending write.', sym: 'applyTo', file: `${COMMITTER}StateRootComputations.java`, needle: 'writes.forEach(write -> write.applyTo(bonsaiUpdater));' },
        { kind: 'disk', label: 'stage the slot write', note: "Puts the slot's key and value into the pending RocksDB write.", sym: 'putFlatAccountStorageValueByStorageSlotHash', file: `${STORAGE}flat/BonsaiFlatDbStrategy.java`, needle: 'public void putFlatAccountStorageValueByStorageSlotHash(' },
        { kind: 'disk', label: 'one write to disk', note: 'Sends the whole state write to RocksDB, then updates the caches.', sym: 'commitComposedOnly', file: `${STORAGE}BonsaiWorldStateKeyValueStorage.java`, needle: 'commitAndPublishCache(super::commitComposedOnly);' },
        { kind: 'disk', label: 'RocksDB commits the batch', note: 'RocksDB writes the whole batch at once, all or nothing.', sym: 'commit', file: `${ROCKSDB}RocksDBTransaction.java`, needle: 'innerTx.commit();' },
      ],
      take: "A forkchoice update replays the new block's trie log onto the head's state and writes flat values and trie nodes to RocksDB in one batch.",
    },
  },
};
