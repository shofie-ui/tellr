# Tellr: every story pays its teller

Tellr is a reading app for Gen Z. Readers watch **5 short ads** to unlock a chapter. Brands pay only for **real viewers**, and the money goes to the **writer**. The money rules run on Ethereum smart contracts, so nobody can secretly change them, not even Tellr.

Final project for the blockchain business design course, S1 ICT Business Management, Telkom University (2026).

**Team:** Naishilla Suci Rahmadita · Devina Sofie Nadifah · Najla Rihhadatul Amir · M Zayyan Ash Shadiqi

**Live website:** https://tellr-three.vercel.app (deployed on Vercel from this repository)

**White paper:** read it on the website ([whitepaper.html](whitepaper.html)) or as a 26-page PDF ([whitepaper.pdf](whitepaper.pdf)). It is written in the structure of the Basic Attention Token (BAT) white paper.

## What is in this repository

| Path | What it is |
|---|---|
| `whitepaper.html`, `wp/` | The white paper as a web page, with chapter links, figures and references. The website's White paper buttons open it. |
| `wp-links.js` | Makes the PDF buttons save the file when the site is viewed inside Claude's preview; on Vercel the buttons are plain links. |
| `whitepaper.pdf` | The Tellr white paper: value proposition, market problem, business design, economic logic, blockchain roles, roadmap, competition, token launch, FAQs and appendix. |
| `index.html`, `style.css`, `app.js`, `favicon.svg` | The Tellr website, live at https://tellr-three.vercel.app. It includes a wallet-free simulation and a live demo that talks to the contracts on Sepolia through MetaMask. |
| `contracts/TellrToken.sol` | ERC-20 token TELLR. Fixed supply of 1,000,000,000: 55% public sale, 15% exchange stock, 15% app costs, 15% team. |
| `contracts/TellrAds.sol` | Holds the brand's ad budget in escrow. Only the Tellr validator can confirm a view, and each view ID is paid once. 1 view = 2 TELLR: 70% reader, 30% Tellr. Unused budget goes back to the brand. |
| `contracts/TellrChapters.sol` | Writers register a chapter by the hash of its text (a copied text is rejected). Readers unlock a chapter for 7 TELLR: 90% writer, 10% Tellr. |
| `contracts/helpers/TellrTestHelpers.sol` | Helper contracts used only by the tests. |
| `tests/Tellr_test.sol` | 8 Remix unit tests. All 8 pass. |

## The money flow in one example

1 TELLR = Rp10. A brand pays Rp100 (10 TELLR) for 5 real ad views.

1. Each real view pays 2 TELLR: **1.4 to the reader**, **0.6 to Tellr**. After 5 views the reader has 7 TELLR (Rp70) and Tellr has 3 TELLR (Rp30).
2. The reader spends 7 TELLR to unlock 1 chapter: **6.3 TELLR (Rp63) to the writer**, **0.7 TELLR (Rp7) to Tellr**.
3. The writer sells the TELLR on an OJK-licensed exchange, where the next brand buys it for new ads.

Result from the brand's Rp100: writer Rp63, Tellr Rp37, reader 1 free chapter, brand 5 real viewers.

## Live on the Sepolia testnet (deployed 29 Dec 2026)

All three contracts are verified on Sourcify (exact match), so anyone can read the source code.

| Contract | Address | Explorer |
|---|---|---|
| TellrToken (TELLR) | `0x963253b3228197c67305b4163675d5565880906a` | [Etherscan](https://sepolia.etherscan.io/address/0x963253b3228197c67305b4163675d5565880906a#code) · [Blockscout](https://eth-sepolia.blockscout.com/address/0x963253b3228197c67305b4163675d5565880906a?tab=contract) |
| TellrAds | `0xd08c4a97c5824d6d6b510b8ec788fea8ec7dfe6c` | [Etherscan](https://sepolia.etherscan.io/address/0xd08c4a97c5824d6d6b510b8ec788fea8ec7dfe6c) · [Blockscout](https://eth-sepolia.blockscout.com/address/0xd08c4a97c5824d6d6b510b8ec788fea8ec7dfe6c?tab=contract) |
| TellrChapters | `0x70919b837e79bf4548043cd8c8678c89161dd51c` | [Etherscan](https://sepolia.etherscan.io/address/0x70919b837e79bf4548043cd8c8678c89161dd51c) · [Blockscout](https://eth-sepolia.blockscout.com/address/0x70919b837e79bf4548043cd8c8678c89161dd51c?tab=contract) |

Team wallet (deployer, validator and treasury for the demo): `0xA4cd8FABA21fFdff9bB51597531445C59A2742dA`

Deploy transactions:
- TellrToken: [0xf8387b6d…212bcaed](https://sepolia.etherscan.io/tx/0xf8387b6df1ee49ede240e36bbe82c9ed3008b5437980e5e50d85e682212bcaed)
- TellrAds: [0x52d768da…8f963027](https://sepolia.etherscan.io/tx/0x52d768daed22248942a14019bdb70f998e2c122054b4826e405c20ac8f963027)
- TellrChapters: [0x142e46ec…22ea3729](https://sepolia.etherscan.io/tx/0x142e46ecd2643b5697999988ec7eb2105ea3f753245656a6f4434a5422ea3729)

Compiler: solc 0.8.34, optimizer off, EVM version osaka, OpenZeppelin Contracts 5.5.0. An identical earlier TellrToken copy was also deployed by Remix (transaction `0xe49f3cdb…`); it is not used.

## Run the tests in Remix

1. Open https://remix.ethereum.org and create a blank workspace.
2. Copy the `contracts` and `tests` folders in.
3. Compile each contract (Solidity 0.8.20 or newer).
4. Plugin manager: turn on **Solidity unit testing**, then press **Run**. Expected result: Passed 8, Failed 0.

## Try the live demo

Open the website, go to **Try Tellr**:
- **Try it (no wallet):** watch 5 ads, unlock a chapter and see where every rupiah goes. You can also pretend to be a bot and see the view rejected.
- **On-chain (MetaMask):** connect MetaMask on Sepolia. Anyone can register a chapter. Locking ad budget and unlocking chapters need TELLR, which on the testnet only the team wallet holds. Only the team wallet (the Tellr validator) can confirm ad views; every other wallet is rejected, which is the anti-bot rule.

Tellr is a student prototype. On the Sepolia testnet TELLR has no real money value, and nothing here is an offer to buy or sell tokens.
