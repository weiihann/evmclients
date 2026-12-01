// Nethermind's SLOAD and SSTORE paths down the block execution path, traced at the pinned commit.
// Fresh syncs use the flat DB: the scope is a FlatWorldStateScope over a SnapshotBundle of in-memory
// snapshots above a RocksDB persistence reader. Needles are checked by scripts/check-traces.mjs.

export default {
  id: 'nethermind',
  stages: {
    opcode: {
      read: [
        { sym: 'InstructionSLoad', file: 'src/Nethermind/Nethermind.Evm/Instructions/EvmInstructions.Storage.cs', needle: 'internal static EvmExceptionType InstructionSLoad<', note: 'Pops the key, charges gas, asks WorldState for the slot.' },
        { sym: 'Get', file: 'src/Nethermind/Nethermind.State/WorldState.cs', needle: 'public void Get(in StorageCell storageCell, out UInt256 value)', note: 'Forwards to the persistent storage provider.' },
      ],
      write: [
        { sym: 'InstructionSStoreMetered', file: 'src/Nethermind/Nethermind.Evm/Instructions/EvmInstructions.Storage.cs', needle: 'internal static EvmExceptionType InstructionSStoreMetered<', note: 'Reads current and original values for gas, then writes if changed.' },
        { sym: 'Set', file: 'src/Nethermind/Nethermind.State/WorldState.cs', needle: 'public void Set(in StorageCell storageCell, in UInt256 newValue)', note: 'Forwards to the persistent storage provider.' },
      ],
      take: 'SLOAD and SSTORE both go through one WorldState into a PersistentStorageProvider; SSTORE reads current and original values first for gas.',
    },
    block: {
      read: [
        { sym: 'GetCurrentValue', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'protected override void GetCurrentValue(in StorageCell storageCell, out UInt256 value)', note: 'Looks in the block journal, then the contract block cache.' },
        { sym: 'TryGetCachedValue', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'protected bool TryGetCachedValue(in StorageCell storageCell, out UInt256 value)', note: 'Returns the head value a write this block left in the journal.' },
        { sym: 'LoadFromTree', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public void LoadFromTree(in StorageCell storageCell, out UInt256 value)', note: 'Checks the contract block cache; on miss, asks the scope tree.' },
      ],
      write: [
        { sym: 'Set', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public override void Set(in StorageCell storageCell, in UInt256 newValue)', note: 'Marks the contract journalled, then pushes the update.' },
        { sym: 'PushUpdate', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'protected void PushUpdate(in StorageCell cell, in UInt256 value, ref HeadChange head, bool exists)', note: 'Records the value as journal head, linking its previous entry.' },
        { sym: 'TakeSnapshot', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'public int TakeSnapshot(bool newTransactionStart)', note: 'Marks the journal position a REVERT can roll back to.' },
        { sym: 'Restore', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'public void Restore(int snapshot)', note: 'Walks the journal backwards, relinking each head to its previous value.' },
      ],
      take: 'A per-block journal maps each cell to its newest value and previous entry; snapshots are journal positions that Restore unwinds.',
    },
    cache: {
      read: [
        { sym: 'LoadFromTreeStorage', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public void LoadFromTreeStorage(in StorageCell storageCell, out UInt256 value)', note: 'Block cache missed; asks the scope storage tree.' },
        { sym: 'Get', file: 'src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatStorageTree.cs', needle: 'public void Get(in UInt256 index, out UInt256 value)', note: 'Delegates to the snapshot bundle; reads the trie only to verify.' },
        { sym: 'GetSlot', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotBundle.cs', needle: 'public void GetSlot(Address address, in UInt256 index, int selfDestructStateIdx, out UInt256? value)', note: 'Checks the current write buffer, then in-memory snapshots newest first.' },
        { sym: 'GetSlot', file: 'src/Nethermind/Nethermind.State.Flat/ReadOnlySnapshotBundle.cs', needle: 'public void GetSlot(int selfDestructStateIdx, HashedKey<(Address, UInt256)> key, out UInt256? value)', note: 'Scans older in-memory snapshots, then the persisted tier, then persistence.' },
        { sym: 'TryGetStorage', file: 'src/Nethermind/Nethermind.State.Flat/Snapshot.cs', needle: 'public bool TryGetStorage(HashedKey<(Address, UInt256)> key, out UInt256? value)', note: 'One snapshot map of slots written between its two states.' },
        { sym: 'TryGetSlot', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/CarryForwardCachingPersistence.cs', needle: 'public bool TryGetSlot(Address address, in UInt256 slot, ref UInt256 outValue)', note: 'Carry-forward slot cache across blocks; on miss, reads RocksDB.' },
      ],
      write: [],
      take: 'In-memory snapshots, newest first, hold slots written by recent blocks; a persistence-layer carry-forward cache answers before RocksDB.',
    },
    db: {
      read: [
        { sym: 'ComputeKeyWithLookup', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BasePersistence.cs', needle: 'StorageTree.ComputeKeyWithLookup(slot, ref slotHash);', note: 'Keccaks the slot; the key is address path plus slot hash.' },
        { sym: 'TryGetStorage', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs', needle: 'public bool TryGetStorage(in ValueHash256 address, in ValueHash256 slot, ref UInt256 outValue)', note: 'Encodes the split 52-byte key and decodes the stripped value.' },
        { sym: 'GetStorageBuffer', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs', needle: 'private int GetStorageBuffer(ReadOnlySpan<byte> key, Span<byte> outBuffer) => storage.Get(key, outBuffer);', note: 'One RocksDB get on the Storage column.' },
      ],
      write: [],
      take: 'RocksDB Storage column; key is 4 address-hash bytes, 32 slot-hash bytes, 16 address-hash bytes; fresh syncs store the RLP-wrapped stripped value.',
    },
    root: {
      read: [],
      write: [
        { sym: 'ProcessStorageChanges', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public (int writes, int skipped) ProcessStorageChanges(IWorldStateScopeProvider.IStorageWriteBatch storageWriteBatch)', note: 'Writes the contract block changes into a storage write batch.' },
        { sym: 'BulkSet', file: 'src/Nethermind/Nethermind.State/TrieStoreScopeProvider.cs', needle: 'storageTree.BulkSet(asRef);', note: 'Applies the block slot writes to the storage trie together.' },
        { sym: 'UpdateRootHash', file: 'src/Nethermind/Nethermind.State/TrieStoreScopeProvider.cs', needle: 'storageTree.UpdateRootHash(_writes > minWritesToHashInParallel);', note: 'Hashes the storage trie; its new root updates the account.' },
        { sym: 'SetAccounts', file: 'src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs', needle: 'scope.StateTree.SetAccounts(_dirtyAccounts);', note: 'Writes changed accounts, new storage roots included, into the state trie.' },
        { sym: 'RecalculateStateRoot', file: 'src/Nethermind/Nethermind.State/StateProvider.cs', needle: 'public void RecalculateStateRoot()', note: 'Block end; updates the state trie root hash.' },
        { sym: 'HashBelowRoot', file: 'src/Nethermind/Nethermind.Trie/DirtyNodeHasher.cs', needle: 'internal static bool HashBelowRoot(TrieNode root, ITrieNodeResolver resolver, ICappedArrayPool? pool, bool canBeParallel,', note: 'Hashes dirty nodes deepest level first, root subtrees in parallel.' },
      ],
      take: 'At block end each changed storage trie is bulk-set and hashed, accounts take new storage roots, then the state trie hashes its dirty paths.',
    },
    commit: {
      read: [],
      write: [
        { sym: 'CommitTree', file: 'src/Nethermind/Nethermind.State/WorldState.cs', needle: 'public void CommitTree(ulong blockNumber)', note: 'Hands the accepted block to the scope, then clears block changes.' },
        { sym: 'Commit', file: 'src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs', needle: 'public void Commit(ulong blockNumber)', note: 'Commits trie nodes, then collects the block writes into a snapshot.' },
        { sym: 'CollectAndApplySnapshot', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotBundle.cs', needle: 'public (Snapshot?, TransientResource?) CollectAndApplySnapshot(StateId from, StateId to, bool returnSnapshot = true)', note: 'Wraps the write buffer as a Snapshot from parent state to new.' },
        { sym: 'AddSnapshot', file: 'src/Nethermind/Nethermind.State.Flat/FlatDbManager.cs', needle: 'public void AddSnapshot(Snapshot snapshot, TransientResource transientResource)', note: 'Registers the snapshot in the in-memory base tier, queues compaction.' },
        { sym: 'TryAdd', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotRepository.cs', needle: 'public bool TryAdd(Snapshot snapshot, SnapshotTier tier)', note: 'Keyed by end state in the in-memory base tier.' },
        { sym: 'DoCompactSnapshot', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotCompactor.cs', needle: 'public bool DoCompactSnapshot(in StateId stateId)', note: 'Merges small snapshots into one CompactSize-wide snapshot off-thread.' },
      ],
      take: 'CommitTree turns the block write buffer into a Snapshot in the in-memory base tier; a background compactor merges every 32 blocks.',
    },
    flush: {
      read: [],
      write: [
        { sym: 'PersistIfNeeded', file: 'src/Nethermind/Nethermind.State.Flat/FlatDbManager.cs', needle: 'private async Task PersistIfNeeded(StateId latestSnapshot)', note: 'Compactor hands each new state ID to the persistence worker.' },
        { sym: 'DetermineSnapshotAction', file: 'src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs', needle: 'DetermineSnapshotAction(StateId latestSnapshot)', note: 'Persists once finalized passes a boundary with 128 blocks above.' },
        { sym: 'AddToPersistence', file: 'src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs', needle: 'public async Task AddToPersistence(StateId latestSnapshot)', note: 'Drains persistable snapshots, at most four per call.' },
        { sym: 'PersistSnapshot', file: 'src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs', needle: 'internal void PersistSnapshot(Snapshot snapshot)', note: 'Writes accounts, slots and trie nodes through one write batch.' },
        { sym: 'CreateWriteBatch', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/RocksDbPersistence.cs', needle: 'public IPersistence.IWriteBatch CreateWriteBatch(in StateId from, in StateId to, WriteFlags flags)', note: 'One RocksDB write batch spanning the flat columns.' },
        { sym: 'SetStorage', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs', needle: 'public void SetStorage(in ValueHash256 addrHash, in ValueHash256 slotHash, in UInt256? slot)', note: 'Puts the slot under its split key, or removes it when null.' },
      ],
      take: 'A background worker writes finalized snapshots to RocksDB once finality passes a 32-block boundary with 128 blocks left above.',
    },
  },
};
