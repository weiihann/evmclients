// The bottom of Geth's storage machine, zoomed in: the bytes of one slot in Pebble, and the inside of one file.
import { cite } from '../data/geth.mjs';

const c = (...keys) => keys.map((k) => cite[k]).join(' ');

export default () => `<div class="gd">
  <section class="gd-card">
    <h3>One slot, as Pebble stores it</h3>
    <div class="gd-bytes" role="img" aria-label="Key: the byte 6f, then 32 bytes of the contract hash, then 32 bytes of the slot hash. Value: one byte, 34.">
      <span class="gd-b k"><b>6f</b><small>“o”, 1 byte</small></span>
      <span class="gd-b a"><b>b473f735…3f8d71</b><small>hash of the contract, 32 bytes</small></span>
      <span class="gd-b s"><b>036b6384…54bb3db0</b><small>hash of slot 5, 32 bytes</small></span>
      <span class="gd-to" aria-hidden="true">→</span>
      <span class="gd-b v"><b>34</b><small>the value 52, 1 byte</small></span>
    </div>
    <p>Hashing scatters a contract’s slots across the key space, so slot 5 and slot 6 sit far apart on disk. The value drops its leading zeros and is RLP-encoded. Writing zero deletes the key. ${c('keySlot', 'slotHash', 'encodeSlot', 'zeroDeletes')}</p>
    <ul class="gd-prefix">
      <li><b>a</b><span>+ hash of the account</span><i>the account</i></li>
      <li><b>o</b><span>+ hash of the account + hash of the slot</span><i>one storage slot</i></li>
      <li><b>A</b><span>+ path in the account trie</span><i>an account trie node</i></li>
      <li><b>O</b><span>+ hash of the account + path in its trie</span><i>a storage trie node</i></li>
    </ul>
    <p class="gd-src">${c('keyAccount', 'keySlot', 'keyAccountNode', 'keyStorageNode')}</p>
  </section>
  <section class="gd-card">
    <h3>Inside one file</h3>
    <div class="gd-sst" role="img" aria-label="An SSTable: data blocks, then a filter block, an index block, a properties block, a metaindex block and a footer.">
      <span class="gd-blk d">data 0</span><span class="gd-blk d">data 1</span><span class="gd-blk d gap">…</span><span class="gd-blk d">data N−1</span>
      <span class="gd-blk f">filter</span><span class="gd-blk i">index</span><span class="gd-blk m">properties</span><span class="gd-blk m">metaindex</span><span class="gd-blk m">footer</span>
    </div>
    <ol class="gd-steps">
      <li><b class="m">footer</b><span>The footer, metaindex and properties are loaded when the file opens. ${c('pFooter', 'pEager')}</span></li>
      <li><b class="f">filter</b><span>The bloom filter can rule the file out before any data block is read. Geth gives it 10 bits per key; reads skip it at L6. ${c('pFilterBlock', 'bloom10', 'pNoBloomL6')}</span></li>
      <li><b class="i">index</b><span>The index holds one key per data block, so one seek names the only block that could hold the key. ${c('pIndexBlock', 'pIndexEntries')}</span></li>
      <li><b class="d">data</b><span>That one block is read and searched. Its keys are sorted. ${c('pDataBlock')}</span></li>
    </ol>
  </section>
</div>`;
