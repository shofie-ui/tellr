/* Tellr website: wallet-free simulation + live demo on the Sepolia testnet.
   No libraries: talks to the contracts with plain JSON-RPC and hand-encoded calls. */
(() => {
  'use strict';

  // ---------- config ----------
  const CHAIN_ID = '0xaa36a7'; // Sepolia (11155111)
  const EXPLORER = 'https://sepolia.etherscan.io';
  const ADDR = {
    token: '0x963253b3228197c67305b4163675d5565880906a',
    ads: '0xd08c4a97c5824d6d6b510b8ec788fea8ec7dfe6c',
    chapters: '0x70919b837e79bf4548043cd8c8678c89161dd51c',
  };
  // function selectors (first 4 bytes of keccak256 of the signature), taken from the compiled contracts
  const SEL = {
    totalSupply: '0x18160ddd',
    balanceOf: '0x70a08231',
    allowance: '0xdd62ed3e',
    approve: '0x095ea7b3',
    campaignCount: '0x7274e30d',
    campaigns: '0x141961bc',
    createCampaign: '0xa3303a75',
    confirmView: '0x03c4fb8e',
    validator: '0x3a5381b5',
    chapterCount: '0xa9d1225c',
    hashUsed: '0x533e62b6',
    registerChapter: '0x02cb4cf7',
    unlockChapter: '0x56387a9c',
    unlocked: '0x11af237d',
  };
  const RPCS = ['https://ethereum-sepolia-rpc.publicnode.com', 'https://sepolia.drpc.org'];
  const ONE = 10n ** 18n;

  const $ = (id) => document.getElementById(id);

  // ---------- tabs ----------
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    $('panel-sim').hidden = b.dataset.tab !== 'sim';
    $('panel-chain').hidden = b.dataset.tab !== 'chain';
    if (b.dataset.tab === 'chain') openChainTab();
  }));

  // =====================================================================
  //  1) Simulation (no wallet). Amounts are kept in tenths of a TELLR,
  //     and because 1 TELLR = Rp10, one tenth of a TELLR is exactly Rp1.
  // =====================================================================
  const ADNAMES = ['Glowra Serum', 'Kopi Senja', 'Langkah Sneakers', 'Mie Pedas Nusantara', 'Bacaan Pulsa'];
  const sim = { brand: 100, reader: 0, writer: 0, tellr: 0, ads: 0, playing: false, unlocked: false };
  const t = (d) => (d / 10).toFixed(1).replace(/\.0$/, '') + ' TELLR';
  const rp = (d) => 'Rp' + d.toLocaleString('id-ID');

  function feed(html, cls) {
    const div = document.createElement('div');
    div.className = cls || '';
    div.innerHTML = html;
    $('sim-feed').prepend(div);
  }

  function renderSim() {
    $('b-brand').textContent = t(sim.brand);
    $('b-brand-rp').textContent = rp(sim.brand) + ' left for ' + (sim.brand / 20) + ' more ads';
    $('b-reader').textContent = t(sim.reader); $('b-reader-rp').textContent = rp(sim.reader);
    $('b-writer').textContent = t(sim.writer); $('b-writer-rp').textContent = rp(sim.writer);
    $('b-tellr').textContent = t(sim.tellr); $('b-tellr-rp').textContent = rp(sim.tellr);
    $('sim-pill').textContent = t(sim.reader);
    document.querySelectorAll('#sim-dots span').forEach((s, i) => s.classList.toggle('on', i < sim.ads));
    $('sim-adno').textContent = Math.min(sim.ads + 1, 5);
    $('sim-adname').textContent = ADNAMES[Math.min(sim.ads, 4)];
    $('sim-watch').disabled = sim.playing || sim.ads >= 5 || sim.brand < 20;
    $('sim-unlock').disabled = sim.playing || sim.unlocked || sim.reader < 70;
    $('sim-done').style.display = sim.unlocked ? 'block' : 'none';
  }

  $('sim-watch').addEventListener('click', () => {
    if (sim.playing) return;
    sim.playing = true; renderSim();
    let p = 0;
    const timer = setInterval(() => {
      p += 4; $('sim-bar').style.width = p + '%';
      if (p < 100) return;
      clearInterval(timer);
      $('sim-bar').style.width = '0%';
      sim.playing = false;
      if ($('sim-bot').checked) {
        feed('<b>Bot detected.</b> Not paid. The 2 TELLR stay with the brand.', 't-bad');
      } else {
        sim.brand -= 20; sim.reader += 14; sim.tellr += 6; sim.ads += 1;
        feed('<b>Real view ✓</b> Ad ' + sim.ads + ' of 5: +1.4 TELLR to you, +0.6 TELLR to Tellr.', 't-good');
        if (sim.ads === 5) feed('<b>5 ads watched.</b> You have 7 TELLR (Rp70), enough to unlock Chapter 13.', 't-info');
      }
      renderSim();
    }, 60);
  });

  $('sim-unlock').addEventListener('click', () => {
    if (sim.reader < 70 || sim.unlocked) return;
    sim.reader -= 70; sim.writer += 63; sim.tellr += 7; sim.unlocked = true;
    feed('<b>Chapter 13 unlocked.</b> Writer +6.3 TELLR (Rp63), Tellr +0.7 TELLR (Rp7).', 't-good');
    feed('<b>Result from the brand\'s Rp100:</b> writer Rp63 · Tellr Rp37 · you read 1 chapter for free · the brand reached 5 real viewers.', 't-info');
    renderSim();
  });

  $('sim-reset').addEventListener('click', () => {
    Object.assign(sim, { brand: 100, reader: 0, writer: 0, tellr: 0, ads: 0, playing: false, unlocked: false });
    $('sim-feed').innerHTML = '';
    feed('Press <b>Watch ad</b>. Each real view pays 2 TELLR: 1.4 to you, 0.6 to Tellr.', 't-info');
    renderSim();
  });
  renderSim();

  // =====================================================================
  //  2) On-chain demo (Sepolia)
  // =====================================================================
  let account = null;
  let chainOk = false;
  let busy = false;
  let listening = false;
  const hasWallet = () => typeof window.ethereum !== 'undefined';

  // --- tiny ABI helpers ---
  const strip = (h) => String(h).replace(/^0x/, '');
  const encA = (a) => strip(a).toLowerCase().padStart(64, '0');
  const encU = (n) => BigInt(n).toString(16).padStart(64, '0');
  const word = (hex, i) => strip(hex).slice(i * 64, (i + 1) * 64);
  const big = (w) => BigInt('0x' + (w || '0'));
  const short = (h) => h.slice(0, 10) + '…' + h.slice(-6);
  const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(a);

  function fmt(x) {
    const whole = x / ONE;
    const frac = (x % ONE) * 100n / ONE;
    let s = whole.toLocaleString('en-US');
    if (frac > 0n) s += '.' + frac.toString().padStart(2, '0').replace(/0$/, '');
    return s;
  }

  async function rpc(method, params) {
    if (account && chainOk && hasWallet()) return window.ethereum.request({ method, params: params || [] });
    let lastErr = new Error('Network unavailable');
    for (const url of RPCS) {
      try {
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params: params || [] }),
        });
        const j = await r.json();
        if (j.error) { const e = new Error(j.error.message); e.data = j.error.data; throw e; }
        return j.result;
      } catch (e) {
        lastErr = e;
        if (e.data !== undefined) throw e; // a real revert: no point asking another node
      }
    }
    throw lastErr;
  }

  const call = (to, data, from) => rpc('eth_call', [Object.assign({ to, data }, from ? { from } : {}), 'latest']);
  const readUint = async (to, data) => big(word(await call(to, data), 0));
  const balanceOf = (who) => readUint(ADDR.token, SEL.balanceOf + encA(who));

  // --- revert reasons -> plain words ---
  const FRIENDLY = {
    'Not validator': 'Rejected: only Tellr\'s validator wallet can confirm views. That is the anti-bot rule working.',
    'View already paid': 'This view was already paid. Each view is paid only once.',
    'No views left': 'This campaign has no views left. Lock a new budget first.',
    'Campaign closed': 'This campaign is closed.',
    'Already registered': 'This exact text is already registered. Copies are rejected.',
    'Already unlocked': 'This wallet already unlocked that chapter.',
    'No such chapter': 'That chapter number does not exist yet.',
    'Bad reader': 'The reader address is not valid.',
  };
  function reason(e) {
    if (e && (e.code === 4001 || e.code === 'ACTION_REJECTED')) return 'You cancelled it in MetaMask.';
    let s = '';
    try { s = JSON.stringify(e, Object.getOwnPropertyNames(e || {})); } catch (_) { s = ''; }
    s += ' ' + ((e && e.message) || String(e));
    const m = s.match(/0x08c379a0([0-9a-fA-F]+)/);
    if (m) {
      const hex = m[1];
      const len = parseInt(hex.slice(64, 128), 16);
      const strHex = hex.slice(128, 128 + len * 2);
      let txt = '';
      for (let i = 0; i < strHex.length; i += 2) txt += String.fromCharCode(parseInt(strHex.slice(i, i + 2), 16));
      return FRIENDLY[txt] || txt;
    }
    if (/e450d38c/i.test(s)) return 'Not enough TELLR in this wallet.';
    if (/fb8f41b2/i.test(s)) return 'The contract is not allowed to use your TELLR yet.';
    for (const k of Object.keys(FRIENDLY)) if (s.includes(k)) return FRIENDLY[k];
    if (/insufficient funds/i.test(s)) return 'Not enough Sepolia ETH to pay the network fee. Get free test ETH from a Sepolia faucet.';
    return (e && e.message) ? e.message : 'Something went wrong.';
  }

  // --- log ---
  function log(text, cls, hash) {
    const div = document.createElement('div');
    if (cls) div.className = cls;
    div.textContent = text;
    if (hash) {
      div.append(' ');
      const a = document.createElement('a');
      a.href = EXPLORER + '/tx/' + hash; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = short(hash) + ' ↗';
      div.append(a);
    }
    $('log').append(div);
    $('log').scrollTop = $('log').scrollHeight;
  }

  // --- status ---
  function setStatus(kind, text) {
    $('led').className = 'led ' + (kind || '');
    $('status-text').textContent = text;
  }

  async function checkChain() {
    if (!hasWallet() || !account) { chainOk = false; return; }
    const id = await window.ethereum.request({ method: 'eth_chainId' });
    chainOk = String(id).toLowerCase() === CHAIN_ID;
    $('btn-switch').hidden = chainOk;
    if (chainOk) setStatus('ok', 'Connected to Sepolia as ' + account.slice(0, 6) + '…' + account.slice(-4));
    else setStatus('warn', 'Connected, but MetaMask is on another network. Switch to Sepolia.');
  }

  function listen() {
    if (listening || !hasWallet() || !window.ethereum.on) return;
    listening = true;
    window.ethereum.on('accountsChanged', async (a) => {
      account = a && a[0] ? a[0] : null;
      if (!account) { chainOk = false; setStatus('', 'Wallet disconnected.'); }
      else await checkChain();
      refresh();
    });
    window.ethereum.on('chainChanged', async () => { await checkChain(); refresh(); });
  }

  async function openChainTab() {
    if (hasWallet() && !account) {
      try {
        const a = await window.ethereum.request({ method: 'eth_accounts' }); // no popup
        if (a && a[0]) { account = a[0]; listen(); await checkChain(); }
      } catch (_) { /* ignore */ }
    }
    if (!hasWallet()) setStatus('', 'MetaMask not found. You can still see the live numbers, or use the "Try it" tab.');
    refresh();
  }

  async function connect() {
    if (!hasWallet()) {
      log('MetaMask is not installed in this browser. Install it from metamask.io, or use the "Try it" tab.', 'err');
      return;
    }
    try {
      const a = await window.ethereum.request({ method: 'eth_requestAccounts' });
      account = a[0];
      listen();
      await checkChain();
      log('Wallet connected.', 'ok');
      refresh();
    } catch (e) { log(reason(e), 'err'); }
  }

  async function switchChain() {
    try {
      await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID }] });
      await checkChain(); refresh();
    } catch (e) { log('Could not switch network: ' + reason(e), 'err'); }
  }

  // --- live numbers ---
  async function refresh() {
    try {
      const [supply, camps, chaps, escrow] = await Promise.all([
        readUint(ADDR.token, SEL.totalSupply),
        readUint(ADDR.ads, SEL.campaignCount),
        readUint(ADDR.chapters, SEL.chapterCount),
        balanceOf(ADDR.ads),
      ]);
      $('s-supply').textContent = fmt(supply) + ' TELLR';
      $('s-campaigns').textContent = camps.toString();
      $('s-chapters').textContent = chaps.toString();
      $('s-escrow').textContent = fmt(escrow) + ' TELLR';
      if (!$('i-chapter').value && chaps > 0n) $('i-chapter').value = chaps.toString();
      if (!$('i-camp').value && camps > 0n) {
        // newest campaign that still has views left
        for (let id = camps; id > 0n && id > camps - 10n; id--) {
          const c = await call(ADDR.ads, SEL.campaigns + encU(id));
          if (big(word(c, 1)) > 0n && big(word(c, 2)) === 1n) { $('i-camp').value = id.toString(); break; }
        }
      }
      if (account && chainOk) {
        const [bal, valWord] = await Promise.all([balanceOf(account), call(ADDR.ads, SEL.validator)]);
        $('s-balance').textContent = fmt(bal) + ' TELLR';
        const isVal = ('0x' + word(valWord, 0).slice(24)).toLowerCase() === account.toLowerCase();
        $('s-role').textContent = isVal ? 'Tellr validator + team wallet' : (bal > 0n ? 'Brand / writer / reader' : 'Visitor (0 TELLR)');
      } else {
        $('s-balance').textContent = account ? 'switch to Sepolia' : 'connect wallet';
        $('s-role').textContent = '-';
      }
      if (!account && hasWallet()) setStatus('', 'Wallet not connected. Live numbers are read from the public Sepolia network.');
    } catch (e) {
      log('Could not read the blockchain right now: ' + reason(e), 'err');
    }
  }

  // --- sending transactions ---
  async function fees() {
    try {
      const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
      const base = BigInt(blk.baseFeePerGas || '0x0');
      const tip = 10000000n; // 0.01 gwei: plenty on Sepolia, keeps test fees tiny
      let max = base * 2n + tip;
      if (max < 50000000n) max = 50000000n;
      return { maxPriorityFeePerGas: '0x' + tip.toString(16), maxFeePerGas: '0x' + max.toString(16) };
    } catch (_) { return {}; }
  }

  async function waitReceipt(hash) {
    for (let i = 0; i < 60; i++) {
      const r = await rpc('eth_getTransactionReceipt', [hash]);
      if (r) return r;
      await new Promise((res) => setTimeout(res, 3000));
    }
    throw new Error('Still waiting for a block. Check the link in the log later.');
  }

  async function sendTx(to, data, label) {
    const tx = { from: account, to, data };
    try { await rpc('eth_call', [tx, 'latest']); } catch (e) { throw new Error(reason(e)); } // dry run first
    let gas;
    try { gas = BigInt(await rpc('eth_estimateGas', [tx])) * 13n / 10n; } catch (e) { throw new Error(reason(e)); }
    const f = await fees();
    log(label + ': please confirm in MetaMask…');
    let hash;
    try {
      hash = await window.ethereum.request({ method: 'eth_sendTransaction', params: [Object.assign({}, tx, { gas: '0x' + gas.toString(16) }, f)] });
    } catch (e) { throw new Error(reason(e)); }
    log(label + ': sent, waiting for a block…', '', hash);
    const rc = await waitReceipt(hash);
    if (rc.status !== '0x1') throw new Error(label + ' failed on-chain.');
    log(label + ': done ✓', 'ok', hash);
    return rc;
  }

  async function ensureAllowance(spender, amount, label) {
    const allowed = await readUint(ADDR.token, SEL.allowance + encA(account) + encA(spender));
    if (allowed < amount) await sendTx(ADDR.token, SEL.approve + encA(spender) + encU(amount), label);
  }

  function needWallet() {
    if (!account) throw new Error('Connect MetaMask first.');
    if (!chainOk) throw new Error('Switch MetaMask to the Sepolia network first.');
  }

  function run(fn) {
    return async () => {
      if (busy) return;
      busy = true;
      document.querySelectorAll('#panel-chain .act .pill').forEach((b) => { b.disabled = true; });
      try { await fn(); } catch (e) { log(e.message || reason(e), 'err'); }
      busy = false;
      document.querySelectorAll('#panel-chain .act .pill').forEach((b) => { b.disabled = false; });
      refresh();
    };
  }

  // Brand: lock 10 TELLR for 5 views
  $('a-campaign').addEventListener('click', run(async () => {
    needWallet();
    const amount = 10n * ONE;
    if ((await balanceOf(account)) < amount) throw new Error('You need 10 TELLR. On the testnet only the team wallet holds TELLR.');
    await ensureAllowance(ADDR.ads, amount, 'Allow TellrAds to use 10 TELLR');
    await sendTx(ADDR.ads, SEL.createCampaign + encU(5), 'Lock budget for 5 ads');
    const id = await readUint(ADDR.ads, SEL.campaignCount);
    $('i-camp').value = id.toString();
    log('Campaign #' + id + ' created: 10 TELLR wait in the safe for 5 real views.', 'ok');
  }));

  // Validator: confirm one real view
  $('a-view').addEventListener('click', run(async () => {
    needWallet();
    const id = BigInt($('i-camp').value || 0);
    if (id <= 0n) throw new Error('Enter a campaign number (lock a budget first).');
    const reader = ($('i-reader').value || account).trim();
    if (!isAddr(reader)) throw new Error('The reader address is not valid.');
    const viewId = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
    await sendTx(ADDR.ads, SEL.confirmView + encU(id) + encA(reader) + viewId, 'Confirm 1 real view');
    log('Paid: reader +1.4 TELLR, Tellr +0.6 TELLR.', 'ok');
  }));

  // Writer: register a chapter fingerprint
  $('a-register').addEventListener('click', run(async () => {
    needWallet();
    const text = $('i-text').value.trim();
    if (!text) throw new Error('Paste some chapter text first.');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    if ((await readUint(ADDR.chapters, SEL.hashUsed + hash)) > 0n) throw new Error(FRIENDLY['Already registered']);
    await sendTx(ADDR.chapters, SEL.registerChapter + hash, 'Register chapter');
    const id = await readUint(ADDR.chapters, SEL.chapterCount);
    $('i-chapter').value = id.toString();
    log('Chapter #' + id + ' registered. Fingerprint 0x' + hash.slice(0, 12) + '…', 'ok');
  }));

  // Reader: unlock a chapter for 7 TELLR
  $('a-unlock').addEventListener('click', run(async () => {
    needWallet();
    const id = BigInt($('i-chapter').value || 0);
    if (id <= 0n) throw new Error('Enter a chapter number (register a chapter first).');
    if ((await readUint(ADDR.chapters, SEL.unlocked + encU(id) + encA(account))) > 0n) throw new Error(FRIENDLY['Already unlocked']);
    const price = 7n * ONE;
    if ((await balanceOf(account)) < price) throw new Error('You need 7 TELLR. Watch 5 ads (confirm 5 views to your address) first.');
    await ensureAllowance(ADDR.chapters, price, 'Allow TellrChapters to use 7 TELLR');
    await sendTx(ADDR.chapters, SEL.unlockChapter + encU(id), 'Unlock chapter #' + id);
    log('Paid: writer +6.3 TELLR, Tellr +0.7 TELLR.', 'ok');
  }));

  // live numbers in the stats band under the hero
  (async () => {
    try {
      const [supply, camps, chaps] = await Promise.all([
        readUint(ADDR.token, SEL.totalSupply),
        readUint(ADDR.ads, SEL.campaignCount),
        readUint(ADDR.chapters, SEL.chapterCount),
      ]);
      $('h-supply').textContent = fmt(supply);
      $('h-campaigns').textContent = camps.toString();
      $('h-chapters').textContent = chaps.toString();
    } catch (_) { /* keep the default text if the network can't be reached */ }
  })();

  $('btn-connect').addEventListener('click', connect);
  $('btn-switch').addEventListener('click', switchChain);
  $('btn-refresh').addEventListener('click', refresh);
})();
