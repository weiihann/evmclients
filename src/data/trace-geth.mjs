// Geth's SLOAD and SSTORE paths at the pinned release, in path scheme (the default for a new datadir)
// with the default block reader (prefetching on). Every hop was resolved against the pinned clone by
// scripts/check-traces.mjs.

export default {
  id: 'geth',
  stages: {
    opcode: {
      read: [
        { sym: 'opSload', file: 'core/vm/instructions.go', needle: 'func opSload(pc *uint64, evm *EVM, scope *ScopeContext) ([]byte, error) {', note: 'Pops the slot and asks StateDB for its value.' },
        { sym: 'GetState', file: 'core/state/statedb.go', needle: 'func (s *StateDB) GetState(addr common.Address, hash common.Hash) common.Hash {', note: 'Finds the account object, then asks it for the slot.' },
      ],
      write: [
        { sym: 'opSstore', file: 'core/vm/instructions.go', needle: 'func opSstore(pc *uint64, evm *EVM, scope *ScopeContext) ([]byte, error) {', note: 'Pops slot and value, hands both to StateDB.' },
        { sym: 'SetState', file: 'core/state/statedb.go', needle: 'func (s *StateDB) SetState(addr common.Address, key, value common.Hash) common.Hash {', note: 'Creates the account object if missing, then sets the slot.' },
      ],
      take: 'The interpreter calls the per-block StateDB directly; no frame object. The first state call is GetState or SetState.',
    },
    block: {
      read: [
        { sym: 'GetState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) GetState(key common.Hash) common.Hash {', note: 'A slot written in this transaction comes from dirtyStorage.' },
        { sym: 'GetCommittedState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) GetCommittedState(key common.Hash) common.Hash {', note: 'Checks pendingStorage, then originStorage, before the reader.' },
        { sym: 'storage', file: 'core/state/reader.go', needle: 'func (r *stateReaderWithCache) storage(addr common.Address, slot common.Hash) (common.Hash, bool, error) {', note: 'Per-block bucketed reader cache, shared with the prefetcher.' },
      ],
      write: [
        { sym: 'SetState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) SetState(key, value common.Hash) common.Hash {', note: 'Skips no-ops, journals the change, records the value.' },
        { sym: 'storageChange', file: 'core/state/journal.go', needle: 'func (j *journal) storageChange(addr common.Address, key, prev, origin common.Hash) {', note: 'Appends an entry holding the previous and original values.' },
        { sym: 'setState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) setState(key common.Hash, value common.Hash, origin common.Hash) {', note: 'Writes dirtyStorage[key]; revert calls it with the previous value.' },
        { sym: 'Snapshot', file: 'core/vm/evm.go', needle: 'snapshot := evm.StateDB.Snapshot()', note: 'EVM Call takes one before the frame; a failed frame reverts.' },
        { sym: 'RevertToSnapshot', file: 'core/state/statedb.go', needle: 'func (s *StateDB) RevertToSnapshot(revid int) {', note: 'Delegates to the journal.' },
        { sym: 'revertToSnapshot', file: 'core/state/journal.go', needle: 'func (j *journal) revertToSnapshot(revid int, s *StateDB) {', note: 'Replays journal entries backwards to the snapshot index.' },
      ],
      take: 'Each account has a stateObject with dirty, pending and origin storage maps. The journal records every change so REVERT can undo them.',
    },
    cache: {
      read: [
        { sym: 'Storage', file: 'core/state/reader.go', needle: 'func (r *multiStateReader) Storage(addr common.Address, slot common.Hash) (common.Hash, error) {', note: 'Tries each reader in order: flat path database, then the trie.' },
        { sym: 'Storage', file: 'core/state/reader.go', needle: 'func (r *flatReader) Storage(addr common.Address, key common.Hash) (common.Hash, error) {', note: 'Hashes the address and slot, decodes the RLP answer.' },
        { sym: 'storageTip', file: 'triedb/pathdb/lookup.go', needle: 'func (l *lookup) storageTip(accountHash common.Hash, slotHash common.Hash, stateID common.Hash, base common.Hash) (common.Hash, bool) {', note: 'Index: newest layer that changed the slot, else the disk layer.' },
        { sym: 'storage', file: 'triedb/pathdb/difflayer.go', needle: 'func (dl *diffLayer) storage(accountHash, storageHash common.Hash, depth int) ([]byte, error) {', note: 'Checks its own state, else recurses to the parent layer.' },
        { sym: 'storage', file: 'triedb/pathdb/disklayer.go', needle: 'func (dl *diskLayer) storage(accountHash, storageHash common.Hash, depth int) ([]byte, error) {', note: 'Checks the write buffers, then the clean fastcache, then disk.' },
        { sym: 'storage', file: 'triedb/pathdb/buffer.go', needle: 'func (b *buffer) storage(addrHash common.Hash, storageHash common.Hash) ([]byte, bool) {', note: 'Flat state from folded layers, merged but not yet on disk.' },
      ],
      write: [],
      take: 'An index picks the newest diff layer that changed the slot; the disk layer then checks its write buffer and clean fastcache.',
    },
    db: {
      read: [
        { sym: 'ReadStorageSnapshot', file: 'core/rawdb/accessors_snapshot.go', needle: 'func ReadStorageSnapshot(db ethdb.KeyValueReader, accountHash, storageHash common.Hash) []byte {', note: 'Pebble get of the RLP-encoded flat slot value.' },
        { sym: 'storageSnapshotKey', file: 'core/rawdb/schema.go', needle: 'func storageSnapshotKey(accountHash, storageHash common.Hash) []byte {', note: 'Key: "o" + keccak(address) + keccak(slot).' },
        { sym: 'Storage', file: 'core/state/reader.go', needle: 'func (r *mptTrieReader) Storage(addr common.Address, key common.Hash) (common.Hash, error) {', note: 'Fallback when the flat reader errors, as during state generation.' },
        { sym: 'GetStorage', file: 'trie/secure_trie.go', needle: 'func (t *StateTrie) GetStorage(_ common.Address, key []byte) ([]byte, error) {', note: 'Hashes the key and follows the trie path.' },
        { sym: 'resolveAndTrack', file: 'trie/trie.go', needle: 'child, err := t.resolveAndTrack(n, key[:pos])', note: 'Loads each hashed child node by its path.' },
        { sym: 'storageTrieNodeKey', file: 'core/rawdb/schema.go', needle: 'func storageTrieNodeKey(accountHash common.Hash, path []byte) []byte {', note: 'Trie node key: "O" + keccak(address) + hex node path.' },
      ],
      write: [],
      take: 'One Pebble store. Flat slot under "o" + keccak(address) + keccak(slot); on flat reader error, trie nodes under "O" + account hash + path.',
    },
    root: {
      read: [],
      write: [
        { sym: 'IntermediateRoot', file: 'core/state/statedb.go', needle: 'func (s *StateDB) IntermediateRoot(rules params.Rules) common.Hash {', note: 'Finalises, then updates every mutated account concurrently.' },
        { sym: 'updateRoot', file: 'core/state/statedb.go', needle: 'obj.updateRoot()', note: 'One goroutine per account pushes pending slots into its storage trie.' },
        { sym: 'UpdateStorage', file: 'trie/secure_trie.go', needle: 'func (t *StateTrie) UpdateStorage(_ common.Address, key, value []byte) error {', note: 'Hashes the key, RLP-encodes the value, inserts the leaf.' },
        { sym: 'hashRoot', file: 'trie/trie.go', needle: 'func (t *Trie) hashRoot() []byte {', note: 'Hashes dirty nodes bottom-up; with 100 or more, full nodes hash children in parallel.' },
        { sym: 'UpdateAccount', file: 'core/state/statedb.go', needle: 'if err := s.trie.UpdateAccount(obj.Address(), &obj.data, len(obj.code)); err != nil {', note: 'Writes each account, with its new storage root, into the account trie.' },
        { sym: 'Hash', file: 'core/state/statedb.go', needle: 'hash := s.trie.Hash()', note: 'The account trie hash becomes the state root.' },
      ],
      take: 'After execution. Each mutated account gets a goroutine to update and hash its storage trie; the account trie is hashed last.',
    },
    commit: {
      read: [],
      write: [
        { sym: 'Commit', file: 'core/state/statedb.go', needle: 'func (s *StateDB) Commit(rules params.Rules, block uint64) (common.Hash, error) {', note: 'Collects the dirty nodes and flat values into one StateUpdate.' },
        { sym: 'commitStorage', file: 'core/state/state_object.go', needle: 'func (s *stateObject) commitStorage(op *AccountUpdate) {', note: 'Copies changed slots and their origins into the account update.' },
        { sym: 'Update', file: 'core/state/database_mpt.go', needle: 'return db.triedb.Update(update.Root, update.OriginRoot, update.BlockNumber, update.Nodes, &triedb.StateSet{', note: 'Passes nodes and flat state to the path database.' },
        { sym: 'add', file: 'triedb/pathdb/database.go', needle: 'if err := db.tree.add(root, parentRoot, block, nodesWithOrigins, states); err != nil {', note: 'Inserts the block as a layer above its parent layer.' },
        { sym: 'newDiffLayer', file: 'triedb/pathdb/difflayer.go', needle: 'func newDiffLayer(parent layer, root common.Hash, id uint64, block uint64, nodes *nodeSetWithOrigin, states *StateSetWithOrigin) *diffLayer {', note: 'The block becomes the newest in-memory diff layer.' },
        { sym: 'addLayer', file: 'triedb/pathdb/layertree.go', needle: 'tree.lookup.addLayer(l)', note: 'Indexes changed accounts and slots so later reads find this layer.' },
      ],
      take: 'The block lands as a new in-memory diff layer above its parent. State reaches disk only when older layers fold.',
    },
    flush: {
      read: [],
      write: [
        { sym: 'cap', file: 'triedb/pathdb/database.go', needle: 'return db.tree.cap(root, maxDiffLayers)', note: 'After every block, folds layers below the 128 newest.' },
        { sym: 'persist', file: 'triedb/pathdb/layertree.go', needle: 'newBase, err = parent.persist(false)', note: 'The layer under the 128th merges down into the disk layer.' },
        { sym: 'commit', file: 'triedb/pathdb/disklayer.go', needle: 'func (dl *diskLayer) commit(bottom *diffLayer, force bool) (*diskLayer, error) {', note: 'Schedules history writes, then merges the layer into the write buffer.' },
        { sym: 'full', file: 'triedb/pathdb/buffer.go', needle: 'func (b *buffer) full() bool {', note: 'True once the merged buffer exceeds its 64 MiB limit.' },
        { sym: 'flush', file: 'triedb/pathdb/disklayer.go', needle: 'dl.frozen.flush(bottom.root, dl.db.diskdb, dl.db.persistHistory, progress, dl.nodes, dl.states, bottom.stateID(), func() {', note: 'Freezes the buffer when full, forced, or history requires; schedules its flush.' },
        { sym: 'flush', file: 'triedb/pathdb/buffer.go', needle: 'func (b *buffer) flush(root common.Hash, db ethdb.KeyValueStore, syncHistory func() error, progress []byte, nodesCache, statesCache *fastcache.Cache, id uint64, postFlush func()) {', note: 'Writes nodes and flat state as one batch, after history is synced.' },
      ],
      take: 'Layers below 128 fold into a 64 MiB write buffer. A full buffer, or history pressure, flushes it to Pebble in one atomic batch.',
    },
  },
};
