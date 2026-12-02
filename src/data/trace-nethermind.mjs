// Fresh syncs use the flat DB: the scope is a FlatWorldStateScope over a SnapshotBundle of in-memory
// snapshots above a RocksDB persistence reader.

export default {
  id: 'nethermind',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Reads the slot number off the stack, charges gas, then asks for its value.', sym: 'InstructionSLoad', file: 'src/Nethermind/Nethermind.Evm/Instructions/EvmInstructions.Storage.cs', needle: 'internal static EvmExceptionType InstructionSLoad<' },
        { kind: 'block', label: "this block's state", note: "Passes the request on to this block's own slot records.", sym: 'Get', file: 'src/Nethermind/Nethermind.State/WorldState.cs', needle: 'public void Get(in StorageCell storageCell, out UInt256 value)' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Reads current and original values for gas, then writes if changed.', sym: 'InstructionSStoreMetered', file: 'src/Nethermind/Nethermind.Evm/Instructions/EvmInstructions.Storage.cs', needle: 'internal static EvmExceptionType InstructionSStoreMetered<' },
        { kind: 'block', label: "this block's state", note: "Passes the new value on to this block's own slot records.", sym: 'Set', file: 'src/Nethermind/Nethermind.State/WorldState.cs', needle: 'public void Set(in StorageCell storageCell, in UInt256 newValue)' },
      ],
      take: "SLOAD and SSTORE both go through this block's state into its slot records; SSTORE reads current and original values first for gas.",
    },
    block: {
      read: [
        { kind: 'block', label: 'find the newest value', note: "Checks the journal for a newer value, then this contract's touched slots.", sym: 'GetCurrentValue', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'protected override void GetCurrentValue(in StorageCell storageCell, out UInt256 value)' },
        { kind: 'journal', label: "the undo record's latest entry", note: 'Returns the newest value a write this block left for this slot.', sym: 'TryGetCachedValue', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'protected bool TryGetCachedValue(in StorageCell storageCell, out UInt256 value)' },
        { kind: 'block', label: "this contract's touched slots", note: "Serves from this contract's touched slots; a miss is read deeper and remembered here.", sym: 'LoadFromTree', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public void LoadFromTree(in StorageCell storageCell, out UInt256 value)' },
      ],
      write: [
        { kind: 'block', label: "this contract's block record", note: 'Marks the slot as written this block, so later reads check the journal first.', sym: 'Set', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public override void Set(in StorageCell storageCell, in UInt256 newValue)' },
        { kind: 'journal', label: 'add to the undo record', note: "Puts the new value on top; the value it replaced stays reachable beneath.", sym: 'PushUpdate', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'protected void PushUpdate(in StorageCell cell, in UInt256 value, ref HeadChange head, bool exists)' },
        { kind: 'journal', label: 'mark an undo point', note: 'Marks the journal position a REVERT can roll back to.', sym: 'TakeSnapshot', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'public int TakeSnapshot(bool newTransactionStart)' },
        { kind: 'journal', label: 'roll back to the mark', note: "Steps back through the journal, making each slot's older value the newest again.", sym: 'Restore', file: 'src/Nethermind/Nethermind.State/PartialStorageProviderBase.cs', needle: 'public void Restore(int snapshot)' },
      ],
      take: 'A per-block journal maps each slot to its newest value and previous entry; undo points are journal positions that a rollback unwinds.',
    },
    cache: {
      read: [
        { kind: 'cache', label: 'look beyond this block', note: 'This block has no record; the read goes to the layers above disk.', sym: 'LoadFromTreeStorage', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public void LoadFromTreeStorage(in StorageCell storageCell, out UInt256 value)' },
        { kind: 'cache', label: "the contract's slot lookup", note: 'Asks the recent snapshots; a missing slot reads as zero; can cross-check the trie.', sym: 'Get', file: 'src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatStorageTree.cs', needle: 'public void Get(in UInt256 index, out UInt256 value)' },
        { kind: 'cache', label: 'newest snapshots first', note: 'Checks writes still waiting to become a snapshot, then recent snapshots, newest first.', sym: 'GetSlot', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotBundle.cs', needle: 'public void GetSlot(Address address, in UInt256 index, int selfDestructStateIdx, out UInt256? value)' },
        { kind: 'cache', label: 'the older snapshot layers', note: 'Scans older snapshots, then ones already moved to disk, then RocksDB.', sym: 'GetSlot', file: 'src/Nethermind/Nethermind.State.Flat/ReadOnlySnapshotBundle.cs', needle: 'public void GetSlot(int selfDestructStateIdx, HashedKey<(Address, UInt256)> key, out UInt256? value)' },
        { kind: 'cache', label: "one snapshot's slot map", note: 'One snapshot: the slots written between its start and end block.', sym: 'TryGetStorage', file: 'src/Nethermind/Nethermind.State.Flat/Snapshot.cs', needle: 'public bool TryGetStorage(HashedKey<(Address, UInt256)> key, out UInt256? value)' },
        { kind: 'cache', label: 'a long-lived read cache', note: "Answers from earlier blocks' reads; a miss goes to RocksDB and is kept.", sym: 'TryGetSlot', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/CarryForwardCachingPersistence.cs', needle: 'public bool TryGetSlot(Address address, in UInt256 slot, ref UInt256 outValue)' },
      ],
      write: [],
      take: 'In-memory snapshots, newest first, hold slots written by recent blocks; a long-lived read cache answers before RocksDB.',
    },
    db: {
      read: [
        { kind: 'db', label: 'build the slot key', note: 'Hashes the slot number; the key mixes the address hash with this slot hash.', sym: 'ComputeKeyWithLookup', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BasePersistence.cs', needle: 'StorageTree.ComputeKeyWithLookup(slot, ref slotHash);' },
        { kind: 'db', label: 'assemble the 52-byte key', note: 'Encodes the 52-byte key and turns the stored bytes back into a 32-byte number.', sym: 'TryGetStorage', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs', needle: 'public bool TryGetStorage(in ValueHash256 address, in ValueHash256 slot, ref UInt256 outValue)' },
        { kind: 'db', label: 'RocksDB, storage column', note: 'One RocksDB read from the storage column; nothing found means zero.', sym: 'GetStorageBuffer', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs', needle: 'private int GetStorageBuffer(ReadOnlySpan<byte> key, Span<byte> outBuffer) => storage.Get(key, outBuffer);' },
      ],
      write: [],
      take: 'RocksDB storage column; key is 4 address-hash bytes, 32 slot-hash bytes, 16 address-hash bytes; fresh syncs store the RLP-wrapped value with leading zeros removed.',
    },
    root: {
      read: [],
      write: [
        { kind: 'root', label: "hand this contract's writes over", note: "Writes this contract's final slot values into one batch for its trie.", sym: 'ProcessStorageChanges', file: 'src/Nethermind/Nethermind.State/PersistentStorageProvider.cs', needle: 'public (int writes, int skipped) ProcessStorageChanges(IWorldStateScopeProvider.IStorageWriteBatch storageWriteBatch)' },
        { kind: 'root', label: 'apply all writes together', note: 'Applies the block slot writes to the storage trie together.', sym: 'BulkSet', file: 'src/Nethermind/Nethermind.State/TrieStoreScopeProvider.cs', needle: 'storageTree.BulkSet(asRef);' },
        { kind: 'root', label: 'hash the storage trie', note: 'Hashes the storage trie; its new root updates the account.', sym: 'UpdateRootHash', file: 'src/Nethermind/Nethermind.State/TrieStoreScopeProvider.cs', needle: 'storageTree.UpdateRootHash(_writes > minWritesToHashInParallel);' },
        { kind: 'root', label: 'accounts into the state trie', note: 'Writes changed accounts, new storage roots included, into the state trie.', sym: 'SetAccounts', file: 'src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs', needle: 'scope.StateTree.SetAccounts(_dirtyAccounts);' },
        { kind: 'root', label: "the block's state root", note: "At block end, computes the block's state root from the state trie.", sym: 'RecalculateStateRoot', file: 'src/Nethermind/Nethermind.State/StateProvider.cs', needle: 'public void RecalculateStateRoot()' },
        { kind: 'root', label: 'hash the changed paths', note: 'Hashes changed trie nodes from the bottom up, branches under the root in parallel.', sym: 'HashBelowRoot', file: 'src/Nethermind/Nethermind.Trie/DirtyNodeHasher.cs', needle: 'internal static bool HashBelowRoot(TrieNode root, ITrieNodeResolver resolver, ICappedArrayPool? pool, bool canBeParallel,' },
      ],
      take: 'At block end, changed storage tries are updated in one go and hashed; accounts take new storage roots, then the state trie hashes changed paths.',
    },
    commit: {
      read: [],
      write: [
        { kind: 'layer', label: 'the block is accepted', note: "Hands the accepted block's final values to the recent layers, then clears block records.", sym: 'CommitTree', file: 'src/Nethermind/Nethermind.State/WorldState.cs', needle: 'public void CommitTree(ulong blockNumber)' },
        { kind: 'layer', label: 'close out the block', note: "Saves the new trie nodes, then gathers the block's writes into one snapshot.", sym: 'Commit', file: 'src/Nethermind/Nethermind.State.Flat/ScopeProvider/FlatWorldStateScope.cs', needle: 'public void Commit(ulong blockNumber)' },
        { kind: 'layer', label: 'a new layer in memory', note: "The block's gathered writes become one snapshot, from its parent to itself.", sym: 'CollectAndApplySnapshot', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotBundle.cs', needle: 'public (Snapshot?, TransientResource?) CollectAndApplySnapshot(StateId from, StateId to, bool returnSnapshot = true)' },
        { kind: 'layer', label: 'add to the recent layers', note: 'Registers the snapshot among the recent layers and queues a merge job.', sym: 'AddSnapshot', file: 'src/Nethermind/Nethermind.State.Flat/FlatDbManager.cs', needle: 'public void AddSnapshot(Snapshot snapshot, TransientResource transientResource)' },
        { kind: 'layer', label: 'keyed by its end block', note: 'Keeps it in the recent layers, keyed by its block number and root.', sym: 'TryAdd', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotRepository.cs', needle: 'public bool TryAdd(Snapshot snapshot, SnapshotTier tier)' },
        { kind: 'layer', label: 'merge small layers', note: 'Off the block thread, merges small snapshots into one, up to 32 blocks wide.', sym: 'DoCompactSnapshot', file: 'src/Nethermind/Nethermind.State.Flat/SnapshotCompactor.cs', needle: 'public bool DoCompactSnapshot(in StateId stateId)' },
      ],
      take: 'When a block is accepted, its write buffer becomes one snapshot among the recent in-memory layers; a background job merges snapshots every 32 blocks.',
    },
    flush: {
      read: [],
      write: [
        { kind: 'disk', label: 'the background disk writer', note: 'The background worker takes the new block and checks what can go to disk.', sym: 'PersistIfNeeded', file: 'src/Nethermind/Nethermind.State.Flat/FlatDbManager.cs', needle: 'private async Task PersistIfNeeded(StateId latestSnapshot)' },
        { kind: 'disk', label: 'decide what to write', note: 'Picks the next 32-block boundary once finalized, if 128 blocks sit above it.', sym: 'DetermineSnapshotAction', file: 'src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs', needle: 'DetermineSnapshotAction(StateId latestSnapshot)' },
        { kind: 'disk', label: 'take snapshots due for disk', note: 'Writes up to four due snapshots per call, then drops them from memory.', sym: 'AddToPersistence', file: 'src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs', needle: 'public async Task AddToPersistence(StateId latestSnapshot)' },
        { kind: 'disk', label: 'one snapshot, one batch', note: 'Writes accounts, slots and trie nodes through one write batch.', sym: 'PersistSnapshot', file: 'src/Nethermind/Nethermind.State.Flat/PersistenceManager.cs', needle: 'internal void PersistSnapshot(Snapshot snapshot)' },
        { kind: 'disk', label: 'open one RocksDB batch', note: 'One RocksDB batch over the account, slot and node columns, written together.', sym: 'CreateWriteBatch', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/RocksDbPersistence.cs', needle: 'public IPersistence.IWriteBatch CreateWriteBatch(in StateId from, in StateId to, WriteFlags flags)' },
        { kind: 'disk', label: 'one write to disk', note: 'Puts the value under its key, or deletes the key for a zero slot.', sym: 'SetStorage', file: 'src/Nethermind/Nethermind.State.Flat/Persistence/BaseFlatPersistence.cs', needle: 'public void SetStorage(in ValueHash256 addrHash, in ValueHash256 slotHash, in UInt256? slot)' },
      ],
      take: 'A background worker writes finalized snapshots to RocksDB once finality passes a 32-block boundary with 128 blocks left above.',
    },
  },
};
