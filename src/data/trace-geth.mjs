// Geth's SLOAD and SSTORE paths at the pinned release, in path scheme (the default for a new datadir),
// with the default block reader (prefetching on).

export default {
  id: 'geth',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Takes the slot number from the stack and asks for its value.', sym: 'opSload', file: 'core/vm/instructions.go', needle: 'func opSload(pc *uint64, evm *EVM, scope *ScopeContext) ([]byte, error) {' },
        { kind: 'block', label: "this block's working state", note: "Finds the account's record, loading it if needed, then asks for the slot.", sym: 'GetState', file: 'core/state/statedb.go', needle: 'func (s *StateDB) GetState(addr common.Address, hash common.Hash) common.Hash {' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Pops the slot number and new value, then passes both on.', sym: 'opSstore', file: 'core/vm/instructions.go', needle: 'func opSstore(pc *uint64, evm *EVM, scope *ScopeContext) ([]byte, error) {' },
        { kind: 'block', label: "this block's working state", note: "Creates the account's record if missing, then sets the slot.", sym: 'SetState', file: 'core/state/statedb.go', needle: 'func (s *StateDB) SetState(addr common.Address, key, value common.Hash) common.Hash {' },
      ],
      take: "The interpreter goes straight to this block's working state, with no call frame in between. The first state call reads or writes the slot.",
    },
    block: {
      read: [
        { kind: 'block', label: "this transaction's written slots", note: 'A slot written by this transaction so far returns that value.', sym: 'GetState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) GetState(key common.Hash) common.Hash {' },
        { kind: 'block', label: "the block's cached values", note: 'Checks writes from earlier transactions, then cached reads, before asking further.', sym: 'GetCommittedState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) GetCommittedState(key common.Hash) common.Hash {' },
        { kind: 'cache', label: "this block's shared read cache", note: 'Returns a slot already read this block, else fetches it and keeps it.', sym: 'storage', file: 'core/state/reader.go', needle: 'func (r *stateReaderWithCache) storage(addr common.Address, slot common.Hash) (common.Hash, bool, error) {' },
      ],
      write: [
        { kind: 'block', label: "this transaction's written slots", note: 'Skips an unchanged value; otherwise saves the old value for undo.', sym: 'SetState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) SetState(key, value common.Hash) common.Hash {' },
        { kind: 'journal', label: 'the undo record', note: 'Adds an entry holding the value before this write, for undo.', sym: 'storageChange', file: 'core/state/journal.go', needle: 'func (j *journal) storageChange(addr common.Address, key, prev, origin common.Hash) {' },
        { kind: 'block', label: "this transaction's written slots", note: 'Stores the new value; restoring the original value removes the slot instead.', sym: 'setState', file: 'core/state/state_object.go', needle: 'func (s *stateObject) setState(key common.Hash, value common.Hash, origin common.Hash) {' },
        { kind: 'journal', label: 'a new undo point', note: 'Taken before each call; a failed call rewinds to here.', sym: 'Snapshot', file: 'core/vm/evm.go', needle: 'snapshot := evm.StateDB.Snapshot()' },
        { kind: 'journal', label: 'the undo record', note: 'Asks the undo record to rewind to this point.', sym: 'RevertToSnapshot', file: 'core/state/statedb.go', needle: 'func (s *StateDB) RevertToSnapshot(revid int) {' },
        { kind: 'journal', label: 'rewind the undo record', note: 'Undoes the recorded changes in reverse order back to the undo point.', sym: 'revertToSnapshot', file: 'core/state/journal.go', needle: 'func (j *journal) revertToSnapshot(revid int, s *StateDB) {' },
      ],
      take: "Each account keeps three slot tables: this transaction's changes, this block's changes, this block's reads. The journal records every change so REVERT can undo them.",
    },
    cache: {
      read: [
        { kind: 'cache', label: 'readers tried in order', note: 'Asks the flat stored slots first; if that fails, walks the trie.', sym: 'Storage', file: 'core/state/reader.go', needle: 'func (r *multiStateReader) Storage(addr common.Address, slot common.Hash) (common.Hash, error) {' },
        { kind: 'cache', label: 'the flat slot lookup', note: 'Hashes the address and slot, then decodes the RLP value it gets back.', sym: 'Storage', file: 'core/state/reader.go', needle: 'func (r *flatReader) Storage(addr common.Address, key common.Hash) (common.Hash, error) {' },
        { kind: 'cache', label: 'the index of changed slots', note: 'Finds the newest layer that changed the slot, else the disk layer.', sym: 'storageTip', file: 'triedb/pathdb/lookup.go', needle: 'func (l *lookup) storageTip(accountHash common.Hash, slotHash common.Hash, stateID common.Hash, base common.Hash) (common.Hash, bool) {' },
        { kind: 'cache', label: 'a recent layer in memory', note: 'Returns the slot if this layer changed it; otherwise asks the layer below.', sym: 'storage', file: 'triedb/pathdb/difflayer.go', needle: 'func (dl *diffLayer) storage(accountHash, storageHash common.Hash, depth int) ([]byte, error) {' },
        { kind: 'cache', label: 'the disk-backed layer', note: 'Checks its unwritten buffer, then its clean cache, then reads from disk.', sym: 'storage', file: 'triedb/pathdb/disklayer.go', needle: 'func (dl *diskLayer) storage(accountHash, storageHash common.Hash, depth int) ([]byte, error) {' },
        { kind: 'cache', label: 'the unwritten buffer', note: 'Slot values folded down from older layers, merged but not yet written to disk.', sym: 'storage', file: 'triedb/pathdb/buffer.go', needle: 'func (b *buffer) storage(addrHash common.Hash, storageHash common.Hash) ([]byte, bool) {' },
      ],
      write: [],
      take: 'An index picks the newest in-memory layer that changed the slot; the disk layer then checks its write buffer and clean cache.',
    },
    db: {
      read: [
        { kind: 'db', label: 'Pebble, the flat slots', note: 'Reads the flat slot value from Pebble; it is RLP-encoded.', sym: 'ReadStorageSnapshot', file: 'core/rawdb/accessors_snapshot.go', needle: 'func ReadStorageSnapshot(db ethdb.KeyValueReader, accountHash, storageHash common.Hash) []byte {' },
        { kind: 'db', label: "the flat slot's key", note: 'The key is the letter o, then the hashed address, then the hashed slot.', sym: 'storageSnapshotKey', file: 'core/rawdb/schema.go', needle: 'func storageSnapshotKey(accountHash, storageHash common.Hash) []byte {' },
        { kind: 'db', label: 'the trie fallback', note: 'Answers when the flat read fails, for instance during flat state generation.', sym: 'Storage', file: 'core/state/reader.go', needle: 'func (r *mptTrieReader) Storage(addr common.Address, key common.Hash) (common.Hash, error) {' },
        { kind: 'db', label: "the account's storage trie", note: "Hashes the slot key and walks down the account's trie to the leaf.", sym: 'GetStorage', file: 'trie/secure_trie.go', needle: 'func (t *StateTrie) GetStorage(_ common.Address, key []byte) ([]byte, error) {' },
        { kind: 'db', label: 'load each trie node', note: 'Loads the next node on the path by its hash, level by level.', sym: 'resolveAndTrack', file: 'trie/trie.go', needle: 'child, err := t.resolveAndTrack(n, key[:pos])' },
        { kind: 'db', label: "the trie node's key", note: 'The key is the capital letter O, the hashed address, then the node path.', sym: 'storageTrieNodeKey', file: 'core/rawdb/schema.go', needle: 'func storageTrieNodeKey(accountHash common.Hash, path []byte) []byte {' },
      ],
      write: [],
      take: 'One Pebble store. Flat slot keys: letter o, hashed address, hashed slot. If the flat read fails, trie node keys: capital O, hashed address, path.',
    },
    root: {
      read: [],
      write: [
        { kind: 'root', label: 'start the root hash', note: 'Finishes the transactions, then updates every changed account in parallel.', sym: 'IntermediateRoot', file: 'core/state/statedb.go', needle: 'func (s *StateDB) IntermediateRoot(rules params.Rules) common.Hash {' },
        { kind: 'root', label: "one account's storage trie", note: 'Each changed account, in parallel, puts its pending slots into its own storage trie.', sym: 'updateRoot', file: 'core/state/statedb.go', needle: 'obj.updateRoot()' },
        { kind: 'root', label: 'a slot in the trie', note: 'Hashes the slot key, encodes the value, and places it as a leaf.', sym: 'UpdateStorage', file: 'trie/secure_trie.go', needle: 'func (t *StateTrie) UpdateStorage(_ common.Address, key, value []byte) error {' },
        { kind: 'root', label: 'hash the changed nodes', note: 'Hashes changed nodes from the leaves up; big jobs split the work across threads.', sym: 'hashRoot', file: 'trie/trie.go', needle: 'func (t *Trie) hashRoot() []byte {' },
        { kind: 'root', label: 'the account in the trie', note: 'Writes each account, with its new storage root, into the account trie.', sym: 'UpdateAccount', file: 'core/state/statedb.go', needle: 'if err := s.trie.UpdateAccount(obj.Address(), &obj.data, len(obj.code)); err != nil {' },
        { kind: 'root', label: 'the state root', note: 'The account trie hash becomes the state root.', sym: 'Hash', file: 'core/state/statedb.go', needle: 'hash := s.trie.Hash()' },
      ],
      take: 'After execution. Each changed account gets its own thread to update and hash its storage trie; the account trie is hashed last.',
    },
    commit: {
      read: [],
      write: [
        { kind: 'layer', label: "collect the block's changes", note: "Gathers the block's new trie nodes and flat slot values into one update.", sym: 'Commit', file: 'core/state/statedb.go', needle: 'func (s *StateDB) Commit(rules params.Rules, block uint64) (common.Hash, error) {' },
        { kind: 'block', label: "the account's changed slots", note: 'Copies the slots that really changed, with their old values, into one update.', sym: 'commitStorage', file: 'core/state/state_object.go', needle: 'func (s *stateObject) commitStorage(op *AccountUpdate) {' },
        { kind: 'layer', label: 'to the trie database', note: 'Passes the new trie nodes and flat slot values to the trie database.', sym: 'Update', file: 'core/state/database_mpt.go', needle: 'return db.triedb.Update(update.Root, update.OriginRoot, update.BlockNumber, update.Nodes, &triedb.StateSet{' },
        { kind: 'layer', label: 'insert above the parent layer', note: 'Inserts the block as a layer above its parent layer.', sym: 'add', file: 'triedb/pathdb/database.go', needle: 'if err := db.tree.add(root, parentRoot, block, nodesWithOrigins, states); err != nil {' },
        { kind: 'layer', label: 'a new layer in memory', note: 'The block becomes the newest in-memory layer, holding its nodes and slot values.', sym: 'newDiffLayer', file: 'triedb/pathdb/difflayer.go', needle: 'func newDiffLayer(parent layer, root common.Hash, id uint64, block uint64, nodes *nodeSetWithOrigin, states *StateSetWithOrigin) *diffLayer {' },
        { kind: 'cache', label: 'the index of changed slots', note: 'Indexes changed accounts and slots so later reads find this layer.', sym: 'addLayer', file: 'triedb/pathdb/layertree.go', needle: 'tree.lookup.addLayer(l)' },
      ],
      take: 'The block lands as a new in-memory layer above its parent. State reaches disk only when older layers fold.'
    },
    flush: {
      read: [],
      write: [
        { kind: 'disk', label: 'keep the 128 newest', note: 'After every block, folds layers below the 128 newest.', sym: 'cap', file: 'triedb/pathdb/database.go', needle: 'return db.tree.cap(root, maxDiffLayers)' },
        { kind: 'disk', label: 'fold old layers down', note: 'The layer under the 128th merges down into the disk layer.', sym: 'persist', file: 'triedb/pathdb/layertree.go', needle: 'newBase, err = parent.persist(false)' },
        { kind: 'disk', label: 'merge into the disk layer', note: 'Schedules history writes, then merges the layer into the write buffer.', sym: 'commit', file: 'triedb/pathdb/disklayer.go', needle: 'func (dl *diskLayer) commit(bottom *diffLayer, force bool) (*diskLayer, error) {' },
        { kind: 'disk', label: 'set the buffer aside', note: 'Sets it aside when full, forced, or history needs it, and schedules its write.', sym: 'flush', file: 'triedb/pathdb/disklayer.go', needle: 'dl.frozen.flush(bottom.root, dl.db.diskdb, dl.db.persistHistory, progress, dl.nodes, dl.states, bottom.stateID(), func() {' },
        { kind: 'disk', label: 'one write to disk', note: 'Writes nodes and flat slot values as one batch, after history is saved.', sym: 'flush', file: 'triedb/pathdb/buffer.go', needle: 'func (b *buffer) flush(root common.Hash, db ethdb.KeyValueStore, syncHistory func() error, progress []byte, nodesCache, statesCache *fastcache.Cache, id uint64, postFlush func()) {' },
      ],
      take: 'Layers below 128 fold into a 64 MiB write buffer. A full buffer, or history pressure, flushes it to Pebble in one atomic batch.',
    },
  },
};
