/* Tellr website: shows live numbers from the Tellr contracts on the Sepolia testnet
   (total supply, ad campaigns, registered chapters) in the band under the hero.
   No libraries: plain JSON-RPC calls. If the network can't be reached, the page keeps its default text. */
(() => {
  'use strict';

  const ADDR = {
    token: '0x963253b3228197c67305b4163675d5565880906a',
    ads: '0xd08c4a97c5824d6d6b510b8ec788fea8ec7dfe6c',
    chapters: '0x70919b837e79bf4548043cd8c8678c89161dd51c',
  };
  // function selectors (first 4 bytes of keccak256 of the signature), taken from the compiled contracts
  const SEL = { totalSupply: '0x18160ddd', campaignCount: '0x7274e30d', chapterCount: '0xa9d1225c' };
  const RPCS = ['https://ethereum-sepolia-rpc.publicnode.com', 'https://sepolia.drpc.org'];
  const ONE = 10n ** 18n;
  const $ = (id) => document.getElementById(id);

  async function readUint(to, data) {
    let lastErr = new Error('Network unavailable');
    for (const url of RPCS) {
      try {
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'eth_call', params: [{ to, data }, 'latest'] }),
        });
        const j = await r.json();
        if (j.error) throw new Error(j.error.message);
        return BigInt(j.result);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  }

  (async () => {
    try {
      const [supply, camps, chaps] = await Promise.all([
        readUint(ADDR.token, SEL.totalSupply),
        readUint(ADDR.ads, SEL.campaignCount),
        readUint(ADDR.chapters, SEL.chapterCount),
      ]);
      $('h-supply').textContent = (supply / ONE).toLocaleString('en-US');
      $('h-campaigns').textContent = camps.toString();
      $('h-chapters').textContent = chaps.toString();
    } catch (_) { /* keep the default text */ }
  })();
})();
