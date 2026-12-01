// Nimbus at v0.4.4: SLOAD and SSTORE down the block execution path, hop by hop.
// Run scripts/check-traces.mjs to see where every needle lands.

export default {
  id: 'nimbus',
  stages: {
    opcode: {
      read: [
        { sym: 'sloadEIP2929Op', file: 'execution_chain/evm/interpreter/op_handlers/oph_memory.nim', needle: 'proc sloadEIP2929Op(', note: 'Berlin-and-later SLOAD handler; charges cold access first' },
        { sym: 'getStorage', file: 'execution_chain/evm/computation.nim', needle: 'template getStorage*(c: Computation, slot: UInt256): UInt256 =', note: 'Computation asks the read-only ledger for the slot' },
        { sym: 'getStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc getStorage*(ledger: LedgerRef, address: Address, slot: UInt256): UInt256 =', note: 'First state-layer call: resolves the account, then the slot' },
      ],
      write: [
        { sym: 'sstoreEIP2929Op', file: 'execution_chain/evm/interpreter/op_handlers/oph_memory.nim', needle: 'proc sstoreEIP2929Op(', note: 'Berlin-and-later SSTORE handler; warms the slot first' },
        { sym: 'sstoreNetGasMeteringImpl', file: 'execution_chain/evm/interpreter/op_handlers/oph_memory.nim', needle: 'proc sstoreNetGasMeteringImpl(c: Computation;', note: 'Meters gas from current and original values, then writes' },
        { sym: 'setStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc setStorage*(ledger: LedgerRef, address: Address, slot, value: UInt256) =', note: 'First state-layer call: records the new slot value' },
      ],
      take: 'SLOAD and SSTORE handlers hand the slot to the ledger through the Computation; mainnet at this commit uses the EIP-2929 SSTORE.',
    },
    block: {
      read: [
        { sym: 'getAccount', file: 'execution_chain/db/ledger.nim', needle: 'proc getAccount(', note: 'Searches savepoint caches, then the second-level cache, then the trie' },
        { sym: 'storageValue', file: 'execution_chain/db/ledger.nim', needle: 'proc storageValue(', note: 'Returns the overlay value written since the last persist' },
        { sym: 'originalStorageValue', file: 'execution_chain/db/ledger.nim', needle: 'proc originalStorageValue(', note: 'Then the per-account cache: database values and earlier persisted writes' },
        { sym: 'fetchSlotChecked', file: 'execution_chain/db/ledger.nim', needle: 'template fetchSlotChecked(ledger: LedgerRef, accPath: Hash32, slotKey: Hash32): UInt256 =', note: 'Miss: hashes the slot and asks the transaction frame' },
      ],
      write: [
        { sym: 'setStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc setStorage*(ledger: LedgerRef, address: Address, slot, value: UInt256) =', note: 'Records the value in the account\'s storage overlay' },
        { sym: 'makeDirty', file: 'execution_chain/db/ledger.nim', needle: 'proc makeDirty(', note: 'Copy-on-write: clones the account into the newest savepoint' },
        { sym: 'beginSavePoint', file: 'execution_chain/evm/computation.nim', needle: 'proc beginSavePoint*(c: Computation) =', note: 'Every call frame opens a savepoint before executing' },
        { sym: 'rollback', file: 'execution_chain/evm/computation.nim', needle: 'proc rollback*(c: Computation) =', note: 'On REVERT the frame rolls its savepoint back' },
        { sym: 'rollback', file: 'execution_chain/db/ledger.nim', needle: 'proc rollback*', note: 'Drops the savepoint; the parent keeps its older account objects' },
        { sym: 'commit', file: 'execution_chain/db/ledger.nim', needle: 'proc commit*', note: 'On success the savepoint cache merges into its parent' },
      ],
      take: 'The Ledger caches accounts per savepoint; writes go to an overlay with copy-on-write, so REVERT drops the savepoint and its clones.',
    },
    cache: {
      read: [
        { sym: 'fetchSlot', file: 'execution_chain/db/core_db/base.nim', needle: 'proc fetchSlot*(', note: 'Frame wrapper hands the hashed slot to Aristo' },
        { sym: 'fetchSlot', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc fetchSlot*(', note: 'Resolves the slot through layers, leaf caches, then vertices' },
        { sym: 'layersGetStoLeaf', file: 'execution_chain/db/aristo/aristo_layers.nim', needle: 'func layersGetStoLeaf*(db: AristoTxRef; mixPath: Hash32): Opt[StoLeafRef] =', note: 'Checks each block frame and the snapshot for the leaf' },
        { sym: 'stoLeaves', file: 'execution_chain/db/aristo/aristo_desc.nim', needle: 'stoLeaves*: ConcurrentLruCache[Hash32, CachedStoLeaf]', note: 'Cross-block LRU of storage leaves, keyed by mixed path' },
        { sym: 'getVtxRc', file: 'execution_chain/db/aristo/aristo_get.nim', needle: 'proc getVtxRc*(', note: 'Vertex from the frame stack, else the backend' },
        { sym: 'rdBranchLru', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_get.nim', needle: 'rdb.rdBranchLru.get(rvid)', note: 'Backend LRU of branch vertices; a sibling LRU holds leaves' },
      ],
      write: [],
      take: 'Aristo checks each block frame and its snapshot for the leaf, then a cross-block leaf LRU; vertices come from frame layers or backend LRUs.',
    },
    db: {
      read: [
        { sym: 'retrieveStatic', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc retrieveStatic[LeafType](', note: 'Probes a vertex ID derived from the slot\'s leading nibbles' },
        { sym: 'staticVid', file: 'execution_chain/db/aristo/aristo_vid.nim', needle: 'proc staticVid*(path: NibblesBuf, level: int): VertexID =', note: 'IDs from path nibbles colocate a node\'s children on disk' },
        { sym: 'retrieveLeaf', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc retrieveLeaf(', note: 'Else walks the storage trie from its root vertex' },
        { sym: 'getVtxBe', file: 'execution_chain/db/aristo/aristo_get.nim', needle: 'proc getVtxBe*(', note: 'Backend read once every layer has missed' },
        { sym: 'getVtx', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_get.nim', needle: 'proc getVtx*(', note: 'After its LRUs miss, reads the vertex column' },
        { sym: 'VtxCF', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_desc.nim', needle: 'VtxCF = "AriVtx"', note: 'AriVtx column family; key is root vertex ID plus vertex ID' },
      ],
      write: [],
      take: 'Vertices are read from the RocksDB AriVtx column by (root vertex ID, vertex ID), via a static ID probe or a trie walk.',
    },
    root: {
      read: [],
      write: [
        { sym: 'getStateRoot', file: 'execution_chain/core/executor/process_block.nim', needle: 'let stateRoot = vmState.ledger.getStateRoot()', note: 'Block end: compares the ledger root with the header' },
        { sym: 'getStateRoot', file: 'execution_chain/db/ledger.nim', needle: 'proc getStateRoot*(ledger: LedgerRef): Hash32 =', note: 'Requires closed savepoints; asks the transaction frame' },
        { sym: 'fetchStateRoot', file: 'execution_chain/db/aristo/aristo_fetch.nim', needle: 'proc fetchStateRoot*(', note: 'Aristo computes the account trie root key' },
        { sym: 'computeStateRoot', file: 'execution_chain/db/aristo/aristo_compute.nim', needle: 'proc computeStateRoot*(', note: 'Re-hashes from the root vertex down stale paths only' },
        { sym: 'rlpEncodeBranch', file: 'execution_chain/db/aristo/aristo_compute.nim', needle: 'let brKey = rlpEncodeBranch(vtx, branchSubKey()).digestTo(HashKey)', note: 'Hashes each stale branch from its children\'s keys' },
        { sym: 'putKeyAtLevel', file: 'execution_chain/db/aristo/aristo_compute.nim', needle: 'proc putKeyAtLevel(', note: 'Stores each new key in its layer, or straight into the database' },
      ],
      take: 'After execution, getStateRoot re-hashes only paths whose cached keys a merge reset, walking from the root; single-threaded unless a debug flag is set.',
    },
    commit: {
      read: [],
      write: [
        { sym: 'txFrameBegin', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'txFrame = parentFrame.txFrameBegin(moveParentHashKeys)', note: 'Each block gets a child frame layered on its parent' },
        { sym: 'persist', file: 'execution_chain/core/executor/process_transaction.nim', needle: 'vmState.ledger.persist(clearEmptyAccount = vmState.hardFork >= Spurious)', note: 'After each transaction, pushes dirty accounts into the frame' },
        { sym: 'persistStorage', file: 'execution_chain/db/ledger.nim', needle: 'proc persistStorage(', note: 'Merges each changed slot and the account record' },
        { sym: 'mergeSlot', file: 'execution_chain/db/aristo/aristo_merge.nim', needle: 'proc mergeSlot*(', note: 'Rewrites the storage trie path in the top layer' },
        { sym: 'checkpoint', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'txFrame.checkpoint(blk.header.number, skipSnapshot = false)', note: 'After execution, snapshots all ancestor changes into the frame' },
        { sym: 'appendBlock', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'proc appendBlock(c: ForkedChainRef,', note: 'Frame joins the in-memory forked chain' },
      ],
      take: 'Each block runs in a child Aristo frame; every transaction merges dirty slots into it, then a snapshot and the forked chain hold it.',
    },
    flush: {
      read: [],
      write: [
        { sym: 'calculateNewBase', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'func calculateNewBase(', note: 'Trigger: finalized block, kept at least 128 behind the head' },
        { sym: 'updateBase', file: 'execution_chain/core/chain/forked_chain.nim', needle: 'proc updateBase(c: ForkedChainRef, base: BlockRef): uint =', note: 'Moves the base in steps of 4 and persists its frame' },
        { sym: 'persist', file: 'execution_chain/db/aristo/aristo_tx_frame.nim', needle: 'proc persist*(db: AristoDbRef, batch: PutHdlRef, txFrame: AristoTxRef) =', note: 'Consolidates the frame stack into the base, queues vertices' },
        { sym: 'putVtx', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_put.nim', needle: 'proc putVtx*(', note: 'Serializes each vertex with its hash key into the batch' },
        { sym: 'commit', file: 'execution_chain/db/aristo/aristo_init/rocks_db/rdb_put.nim', needle: 'proc commit*(rdb: var RdbInst, session: SharedWriteBatchRef)', note: 'Commits the batch and flushes the AriVtx memtable' },
        { sym: 'write', file: 'execution_chain/db/core_db/backend/rocksdb_desc.nim', needle: '?rdb.db.write(session.batch)', note: 'RocksDB writes the batch, then flushes listed column families' },
      ],
      take: 'On a finalized hash the base advances toward head minus 128; its frame\'s vertices reach RocksDB in one batch, then a memtable flush.',
    },
  },
};
