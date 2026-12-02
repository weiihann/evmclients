// Nimbus at v0.4.4.

export default {
  id: 'nimbus',
  stages: {
    opcode: {
      read: [
        { kind: 'evm', label: 'the SLOAD instruction', note: 'Charges the access gas, reads the slot, and puts its value on the stack.', sym: 'sloadEIP2929Op', file: 'execution_chain/evm/interpreter/op_handlers/oph_memory.nim', needle: 'proc sloadEIP2929Op(' },
        { kind: 'block', label: 'the call asks this block', note: 'The running call asks this block\'s memory for the slot.', sym: 'getStorage', file: 'execution_chain/evm/computation.nim', needle: 'template getStorage*(c: Computation, slot: UInt256): UInt256 =' },
        { kind: 'block', label: 'this block\'s account records', note: 'Finds the account first; a missing account means the slot is zero.', sym: 'getStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc getStorage*(ledger: LedgerRef, address: Address, slot: UInt256): UInt256 =' },
      ],
      write: [
        { kind: 'evm', label: 'the SSTORE instruction', note: 'Reads slot and value, marks a cold slot warm before the write.', sym: 'sstoreEIP2929Op', file: 'execution_chain/evm/interpreter/op_handlers/oph_memory.nim', needle: 'proc sstoreEIP2929Op(' },
        { kind: 'evm', label: 'gas for the new value', note: 'Meters gas from current and original values, then writes', sym: 'sstoreNetGasMeteringImpl', file: 'execution_chain/evm/interpreter/op_handlers/oph_memory.nim', needle: 'proc sstoreNetGasMeteringImpl(c: Computation;' },
        { kind: 'block', label: 'this block\'s pending slot writes', note: 'Compares with the current value; if different, records the new one.', sym: 'setStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc setStorage*(ledger: LedgerRef, address: Address, slot, value: UInt256) =' },
      ],
      take: 'Both instructions hand the slot to this block\'s memory through the running call; mainnet here uses the EIP-2929 SSTORE.',
    },
    block: {
      read: [
        { kind: 'block', label: 'this block\'s account cache', note: 'Checks the undo points\' caches, then a second account cache, then the trie.', sym: 'getAccount', file: 'execution_chain/db/ledger.nim', needle: 'proc getAccount(' },
        { kind: 'block', label: 'this block\'s slot writes', note: 'Returns a value written since the last transaction ended, if any.', sym: 'storageValue', file: 'execution_chain/db/ledger.nim', needle: 'proc storageValue(' },
        { kind: 'block', label: 'the account\'s remembered values', note: 'Falls back to the account\'s cache of values as the transaction began.', sym: 'originalStorageValue', file: 'execution_chain/db/ledger.nim', needle: 'proc originalStorageValue(' },
        { kind: 'cache', label: 'ask the block\'s trie layer', note: 'Cache miss: hashes the slot, then asks it for the value.', sym: 'fetchSlotChecked', file: 'execution_chain/db/ledger.nim', needle: 'template fetchSlotChecked(ledger: LedgerRef, accPath: Hash32, slotKey: Hash32): UInt256 =' },
      ],
      write: [
        { kind: 'block', label: 'this block\'s pending slot writes', note: 'Puts the new value among the account\'s pending slot writes.', sym: 'setStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc setStorage*(ledger: LedgerRef, address: Address, slot, value: UInt256) =' },
        { kind: 'block', label: 'the call\'s private copy', note: 'Copies the account into the newest undo point, so the parent\'s copy is untouched.', sym: 'makeDirty', file: 'execution_chain/db/ledger.nim', needle: 'proc makeDirty(' },
        { kind: 'journal', label: 'a new undo point', note: 'Each call opens a fresh undo point before it runs.', sym: 'beginSavePoint', file: 'execution_chain/evm/computation.nim', needle: 'proc beginSavePoint*(c: Computation) =' },
        { kind: 'journal', label: 'undo this call', note: 'On REVERT, the call throws away its undo point.', sym: 'rollback', file: 'execution_chain/evm/computation.nim', needle: 'proc rollback*(c: Computation) =' },
        { kind: 'journal', label: 'drop the undo point', note: 'Drops the undo point; the parent call keeps its older account copies.', sym: 'rollback', file: 'execution_chain/db/ledger.nim', needle: 'proc rollback*' },
        { kind: 'journal', label: 'keep the call\'s changes', note: 'On success, the undo point\'s accounts merge into its parent\'s.', sym: 'commit', file: 'execution_chain/db/ledger.nim', needle: 'proc commit*' },
      ],
      take: 'Accounts are cached per undo point; each write copies the account first, so REVERT just drops the undo point and its copies.',
    },
    cache: {
      read: [
        { kind: 'cache', label: 'the block\'s trie layer', note: 'Hands the hashed slot to this block\'s layer of the trie.', sym: 'fetchSlot', file: 'execution_chain/db/core_db/base.nim', needle: 'proc fetchSlot*(' },
        { kind: 'cache', label: 'the trie\'s lookup order', note: 'Resolves the slot through layers, leaf caches, then nodes', sym: 'fetchSlot', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc fetchSlot*(' },
        { kind: 'cache', label: 'the newest layers in memory', note: 'Looks for the slot\'s leaf in each block layer down to the snapshot.', sym: 'layersGetStoLeaf', file: 'execution_chain/db/aristo/aristo_layers.nim', needle: 'func layersGetStoLeaf*(db: AristoTxRef; mixPath: Hash32): Opt[StoLeafRef] =' },
        { kind: 'cache', label: 'the shared leaf cache', note: 'A cache shared by all blocks, holding recently used slot leaves.', sym: 'stoLeaves', file: 'execution_chain/db/aristo/aristo_desc.nim', needle: 'stoLeaves*: ConcurrentLruCache[Hash32, CachedStoLeaf]' },
        { kind: 'cache', label: 'trie nodes from the layers', note: 'Finds a trie node in the block layers, else asks RocksDB.', sym: 'getVtxRc', file: 'execution_chain/db/aristo/aristo_get.nim', needle: 'proc getVtxRc*(' },
        { kind: 'cache', label: 'the database\'s node caches', note: 'A cache beside RocksDB holds branch nodes; another holds leaves.', sym: 'rdBranchLru', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_get.nim', needle: 'rdb.rdBranchLru.get(rvid)' },
      ],
      write: [],
      take: 'The trie checks each block layer and the snapshot for the leaf, then a shared cache; nodes come from the layers or caches beside RocksDB.',
    },
    db: {
      read: [
        { kind: 'db', label: 'a guessed node number', note: 'Guesses a node number from the slot key\'s first digits, and reads it.', sym: 'retrieveStatic', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc retrieveStatic[LeafType](' },
        { kind: 'db', label: 'numbering nodes by path', note: 'Numbers made from path digits keep a node\'s children close on disk.', sym: 'staticVid', file: 'execution_chain/db/aristo/aristo_vid.nim', needle: 'proc staticVid*(path: NibblesBuf, level: int): VertexID =' },
        { kind: 'db', label: 'follow the path down', note: 'Else walks the storage trie from its root node', sym: 'retrieveLeaf', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc retrieveLeaf(' },
        { kind: 'db', label: 'ask RocksDB for the node', note: 'Asks the layer below the block layers, which checks its caches first.', sym: 'getVtxBe', file: 'execution_chain/db/aristo/aristo_get.nim', needle: 'proc getVtxBe*(' },
        { kind: 'db', label: 'RocksDB, node column', note: 'After its caches miss, reads it from the node column.', sym: 'getVtx', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_get.nim', needle: 'proc getVtx*(' },
        { kind: 'db', label: 'each node\'s RocksDB key', note: 'Nodes are stored under two numbers: the trie\'s root and the node.', sym: 'VtxCF', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_desc.nim', needle: 'VtxCF = "AriVtx"' },
      ],
      write: [],
      take: 'Trie nodes are read from the RocksDB node column by trie root and node number, through a guessed number or a trie walk.',
    },
    root: {
      read: [],
      write: [
        { kind: 'root', label: 'the block\'s state root check', note: 'After the last transaction, computes the root and compares it with the header.', sym: 'getStateRoot', file: 'execution_chain/core/executor/process_block.nim', needle: 'let stateRoot = vmState.ledger.getStateRoot()' },
        { kind: 'root', label: 'ask the block\'s layer', note: 'Checks every undo point is closed, then asks the block\'s layer.', sym: 'getStateRoot', file: 'execution_chain/db/ledger.nim', needle: 'proc getStateRoot*(ledger: LedgerRef): Hash32 =' },
        { kind: 'root', label: 'compute the account trie root', note: 'Computes the hash of the account trie\'s root node.', sym: 'fetchStateRoot', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc fetchStateRoot*(' },
        { kind: 'root', label: 're-hash only the changed paths', note: 'Re-hashes from the root node down stale paths only', sym: 'computeStateRoot', file: 'execution_chain/db/aristo/aristo_compute.nim', needle: 'proc computeStateRoot*(' },
        { kind: 'root', label: 'hash each branch', note: 'Hashes each changed branch from its children\'s hashes.', sym: 'rlpEncodeBranch', file: 'execution_chain/db/aristo/aristo_compute.nim', needle: 'let brKey = rlpEncodeBranch(vtx, branchSubKey()).digestTo(HashKey)' },
        { kind: 'layer', label: 'where each new hash goes', note: 'Stores each new hash in the layer holding its node, or the database.', sym: 'putKeyAtLevel', file: 'execution_chain/db/aristo/aristo_compute.nim', needle: 'proc putKeyAtLevel(' },
      ],
      take: 'After execution, only the paths whose hashes a merge reset are re-hashed, walking down from the root; single-threaded unless a debug flag is set.',
    },
    commit: {
      read: [],
      write: [
        { kind: 'layer', label: 'a new layer per block', note: 'Each block gets its own layer, stacked on its parent\'s.', sym: 'txFrameBegin', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'txFrame = parentFrame.txFrameBegin(moveParentHashKeys)' },
        { kind: 'layer', label: 'leaving this block\'s memory', note: 'After each transaction, sends the changed accounts into the block\'s layer.', sym: 'persist', file: 'execution_chain/core/executor/process_transaction.nim', needle: 'vmState.ledger.persist(clearEmptyAccount = vmState.hardFork >= Spurious)' },
        { kind: 'layer', label: 'one slot at a time', note: 'Merges each changed slot and the account record', sym: 'persistStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc persistStorage(' },
        { kind: 'layer', label: 'the slot\'s trie path', note: 'Rewrites the storage trie path in the top layer', sym: 'mergeSlot', file: 'execution_chain/db/aristo/aristo_merge.nim', needle: 'proc mergeSlot*(' },
        { kind: 'cache', label: 'a snapshot of all changes', note: 'After the block runs, copies every ancestor\'s changes into a snapshot.', sym: 'checkpoint', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'txFrame.checkpoint(blk.header.number, skipSnapshot = false)' },
        { kind: 'layer', label: 'joining the in-memory chain', note: 'The block and its layer join the chain kept in memory.', sym: 'appendBlock', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'proc appendBlock(c: ForkedChainRef,' },
      ],
      take: 'Each block runs in its own trie layer; every transaction merges changed slots into it, then a snapshot and the in-memory chain hold it.',
    },
    flush: {
      read: [],
      write: [
        { kind: 'disk', label: 'picking the new oldest block', note: 'Trigger: finalized block, kept at least 128 behind the head', sym: 'calculateNewBase', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'func calculateNewBase(' },
        { kind: 'disk', label: 'advance the oldest kept block', note: 'Steps the oldest kept block forward, writing the layers below it to disk.', sym: 'updateBase', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'proc updateBase(c: ForkedChainRef, base: BlockRef): uint =' },
        { kind: 'disk', label: 'fold the layers into one', note: 'Folds the stacked layers into one and queues their nodes for RocksDB.', sym: 'persist', file: 'execution_chain/db/aristo/aristo_tx_frame.nim', needle: 'proc persist*(db: AristoDbRef, batch: PutHdlRef, txFrame: AristoTxRef) =' },
        { kind: 'disk', label: 'nodes and their hashes', note: 'Packs each node with its hash into one write batch.', sym: 'putVtx', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_put.nim', needle: 'proc putVtx*(' },
        { kind: 'disk', label: 'send the batch to RocksDB', note: 'Hands the batch to RocksDB with a request to flush the node column.', sym: 'commit', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_put.nim', needle: 'proc commit*(rdb: var RdbInst, session: SharedWriteBatchRef)' },
        { kind: 'disk', label: 'one write to disk', note: 'RocksDB writes the batch, then flushes the listed columns to files.', sym: 'write', file: 'execution_chain/db/core_db/backend/rocksdb_desc.nim', needle: '?rdb.db.write(session.batch)' },
      ],
      take: 'On a finalized hash the oldest kept block advances toward head minus 128; its trie nodes reach RocksDB in one batch, then a flush.',
    },
  },
};
