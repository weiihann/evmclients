// Besu 26.11.3, Bonsai with full flat mode (the default). Traced in the pinned clone.
// The engine's newPayload executes a block on a frozen world state: an in-memory layer over a
// cached snapshot of the parent state. The flat state and trie nodes reach RocksDB when the head
// world state is rolled to the block, from its trie log, at forkchoiceUpdated.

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
        { sym: 'execute', file: `${OPS}SLoadOperation.java`, needle: 'public OperationResult execute(final MessageFrame frame, final EVM evm) {', note: 'Pops the key, charges warm or cold, pushes the slot value.' },
        { sym: 'getAccount', file: `${OPS}AbstractOperation.java`, needle: 'protected Account getAccount(final Address address, final MessageFrame frame) {', note: 'Asks the frame world updater for the recipient account.' },
        { sym: 'getStorageValue', file: `${OPS}AbstractOperation.java`, needle: 'final UInt256 slotValue = account.getStorageValue(slotKey);', note: 'Reads the slot from the account object, records the access.' },
      ],
      write: [
        { sym: 'execute', file: `${OPS}SStoreOperation.java`, needle: 'public OperationResult execute(final MessageFrame frame, final EVM evm) {', note: 'Pops key and value, resolves the account, computes gas.' },
        { sym: 'getMutableAccount', file: `${OPS}AbstractOperation.java`, needle: 'protected MutableAccount getMutableAccount(final Address address, final MessageFrame frame) {', note: 'Asks the frame world updater for a mutable account.' },
        { sym: 'setStorageValue', file: `${OPS}SStoreOperation.java`, needle: 'account.setStorageValue(key, newValue);', note: 'Writes the new value onto the mutable account.' },
      ],
      take: "Both opcodes go through AbstractOperation helpers into the frame's world updater, then the account.",
    },
    block: {
      read: [
        { sym: 'getStorageValue', file: `${EVM_WORLD}UpdateTrackingAccount.java`, needle: 'public UInt256 getStorageValue(final UInt256 key) {', note: "Checks this tracker's updatedStorage map, else reads the wrapped account." },
        { sym: 'getStorageValue', file: `${BONSAI}account/BonsaiAccount.java`, needle: 'public UInt256 getStorageValue(final UInt256 key) {', note: 'Delegates to its context, the block accumulator.' },
        { sym: 'getStorageValue', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'public UInt256 getStorageValue(final Address address, final UInt256 slotKey) {', note: 'Hashes the slot key and wraps it in a StorageSlotKey.' },
        { sym: 'getStorageValueByStorageSlotKey', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'public Optional<UInt256> getStorageValueByStorageSlotKey(', note: 'Finds slots touched this block in storageToUpdate; otherwise loads lazily.' },
      ],
      write: [
        { sym: 'updater', file: `${EVM_WORLD}AbstractWorldUpdater.java`, needle: 'public WorldUpdater updater() {', note: 'Each call frame gets its own StackedUpdater, the undo boundary.' },
        { sym: 'setStorageValue', file: `${EVM_WORLD}UpdateTrackingAccount.java`, needle: 'public void setStorageValue(final UInt256 key, final UInt256 value) {', note: "Records the slot in this frame's updatedStorage map." },
        { sym: 'revert', file: `${EVM_WORLD}StackedUpdater.java`, needle: 'public void revert() {', note: "On REVERT clears the frame's trackers, dropping its slot writes." },
        { sym: 'commit', file: `${EVM_WORLD}StackedUpdater.java`, needle: 'public void commit() {', note: "On success pushes the frame's slot writes into the parent updater." },
        { sym: 'commitUpdatedAccount', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'private void commitUpdatedAccount(final UpdateTrackingAccount<ACCOUNT> tracked) {', note: 'At transaction end stores prior and updated values in the block accumulator.' },
      ],
      take: "Per-frame StackedUpdaters journal writes; each transaction commits prior/updated slot values into the accumulator's storageToUpdate.",
    },
    cache: {
      read: [
        { sym: 'getStorageValueByStorageSlotKey', file: `${BONSAI}worldview/BonsaiWorldState.java`, needle: 'public Optional<UInt256> getStorageValueByStorageSlotKey(', note: "The accumulator's lazy loader lands here, below the block." },
        { sym: 'getStorageValueByStorageSlotKey', file: `${STORAGE}BonsaiWorldStateLayerStorage.java`, needle: 'public Optional<Bytes> getStorageValueByStorageSlotKey(', note: 'Frozen execution reads an in-memory layer over the parent snapshot.' },
        { sym: 'get', file: 'services/kvstore/src/main/java/org/hyperledger/besu/services/kvstore/LayeredKeyValueStorage.java', needle: 'public Optional<Bytes> get(', note: "Checks this layer's map, then parent layers, then the cache function." },
        { sym: 'getFromCacheOrStorage', file: `${STORAGE}cache/VersionedFlatDbCacheManager.java`, needle: 'public Optional<Bytes> getFromCacheOrStorage(', note: 'Versioned Caffeine cache of flat slots and accounts, off by default.' },
      ],
      write: [],
      take: 'newPayload runs on a frozen layer over a cached snapshot; the Caffeine cross-block flat cache is off by default.',
    },
    db: {
      read: [
        { sym: 'getFlatStorageValueByStorageSlotKey', file: `${STORAGE}flat/BonsaiFullFlatDbStrategy.java`, needle: 'public Optional<Bytes> getFlatStorageValueByStorageSlotKey(', note: 'Full flat mode: one direct get, no trie walk.' },
        { sym: 'concat', file: `${STORAGE}flat/BonsaiFullFlatDbStrategy.java`, needle: 'TrieBytes.concat(accountHash.getBytes(), storageSlotKey.getSlotHash().getBytes())', note: 'Key is keccak(address) then keccak(slot), 64 bytes.' },
        { sym: 'get', file: `${ROCKSDB}segmented/RocksDBColumnarKeyValueStorage.java`, needle: 'return Optional.ofNullable(getDB().get(safeColumnHandle(segment), readOptions, key));', note: 'RocksDB point read in the ACCOUNT_STORAGE_STORAGE column family.' },
      ],
      write: [],
      take: 'Full flat mode reads the slot straight from the RocksDB ACCOUNT_STORAGE_STORAGE column, keyed by keccak(address) then keccak(slot).',
    },
    root: {
      read: [],
      write: [
        { sym: 'persist', file: `${BONSAI}worldview/PathBasedWorldState.java`, needle: 'public void persist(final BlockHeader blockHeader, final StateRootCommitter committer) {', note: 'Block end: asks the committer for the root and the staged writes.' },
        { sym: 'compute', file: `${COMMITTER}DefaultStateRootCommitter.java`, needle: 'public StateRootComputation compute(', note: 'Builds a DefaultComputation over the accumulator and runs it.' },
        { sym: 'executeInto', file: `${COMMITTER}DefaultStateRootCommitter.java`, needle: 'Hash executeInto(', note: 'Launches storage tries per account, then puts account leaves; returns the root.' },
        { sym: 'updateStorageTrie', file: `${COMMITTER}DefaultStateRootCommitter.java`, needle: 'private Hash updateStorageTrie(', note: "Puts each changed slot hash into the account's storage trie." },
        { sym: 'commit', file: `${TRIE}ParallelStoredMerklePatriciaTrie.java`, needle: 'public void commit(final NodeUpdater nodeUpdater) {', note: 'Applies staged updates and persists the changed trie nodes.' },
        { sym: 'processPendingUpdates', file: `${TRIE}ParallelStoredMerklePatriciaTrie.java`, needle: 'private void processPendingUpdates(', note: 'Fork/join walk of touched paths, loading and hashing nodes.' },
      ],
      take: 'Storage tries update concurrently per account, then the account trie; each is a ParallelStoredMerklePatriciaTrie on a fork/join pool.',
    },
    commit: {
      read: [],
      write: [
        { sym: 'deferTrieLog', file: `${BONSAI}trielog/TrieLogManager.java`, needle: 'public Runnable deferTrieLog(', note: "Copies the accumulator's changes; the trie log write runs after validation." },
        { sym: 'storeTrieLog', file: `${BONSAI}trielog/TrieLogManager.java`, needle: 'protected synchronized void storeTrieLog(', note: 'Writes the serialized trie log by block hash, before any state.' },
        { sym: 'commitTrieLogOnly', file: `${STORAGE}BonsaiWorldStateKeyValueStorage.java`, needle: 'public void commitTrieLogOnly() {', note: 'Commits only the trie log column and closes the state transaction.' },
        { sym: 'addCachedLayer', file: `${BONSAI}worldview/cache/PathBasedWorldStateCacheManager.java`, needle: 'public synchronized void addCachedLayer(', note: 'Keeps a snapshot of the persisted head state as a cached layer.' },
      ],
      take: "The block's state lands as a trie log first; after the head persist, a RocksDB snapshot joins the 512 cached layers.",
    },
    flush: {
      read: [],
      write: [
        { sym: 'moveWorldStateTo', file: 'consensus/merge/src/main/java/org/hyperledger/besu/consensus/merge/blockcreation/MergeCoordinator.java', needle: 'private boolean moveWorldStateTo(final BlockHeader newHead) {', note: 'Trigger: forkchoiceUpdated moves the head world state to the new head.' },
        { sym: 'rollForward', file: `${ACC}PathBasedWorldStateUpdateAccumulator.java`, needle: 'public void rollForward(final TrieLog layer) {', note: "Replays the new block's trie log onto the head accumulator." },
        { sym: 'applyTo', file: `${COMMITTER}StateRootComputations.java`, needle: 'writes.forEach(write -> write.applyTo(bonsaiUpdater));', note: 'Applies the staged flat values and trie nodes to the storage transaction.' },
        { sym: 'putFlatAccountStorageValueByStorageSlotHash', file: `${STORAGE}flat/BonsaiFlatDbStrategy.java`, needle: 'public void putFlatAccountStorageValueByStorageSlotHash(', note: 'Puts the account hash, slot hash key and value into the transaction.' },
        { sym: 'commitComposedOnly', file: `${STORAGE}BonsaiWorldStateKeyValueStorage.java`, needle: 'commitAndPublishCache(super::commitComposedOnly);', note: 'Commits the composed state transaction, then publishes to the cache.' },
        { sym: 'commit', file: `${ROCKSDB}RocksDBTransaction.java`, needle: 'innerTx.commit();', note: 'Commits the optimistic RocksDB transaction in one batch.' },
      ],
      take: 'forkchoiceUpdated replays the trie log on the head and commits flat values and trie nodes to RocksDB in one transaction.',
    },
  },
};
