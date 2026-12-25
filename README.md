<div align="center">

<img src="docs/brand/icon.png" width="88" alt="Vornex logo" />

<h1>Vornex</h1>

<h3>Send money home on the blockchain. Secure, with low fees.</h3>

<p>A self-custody Android wallet for remittance. It holds eight digital assets on six networks, sends straight from wallet to wallet,<br/>and keeps every key inside the phone.</p>

<p>
  <a href="#in-one-minute"><strong>Overview</strong></a> ·
  <a href="#demo-clips"><strong>Demo</strong></a> ·
  <a href="#architecture"><strong>Architecture</strong></a> ·
  <a href="#where-the-key-lives"><strong>Security</strong></a> ·
  <a href="#where-ai-helps-and-where-it-stops"><strong>AI</strong></a> ·
  <a href="#tech-stack"><strong>Tech stack</strong></a> ·
  <a href="#run-it-locally"><strong>Run locally</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Mobile-Expo%20SDK%2058-000?logo=expo" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React%20Native-0.88-20232a?logo=react" alt="React Native 0.88" />
  <img src="https://img.shields.io/badge/Solidity-OpenZeppelin-363636?logo=solidity" alt="Solidity" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Deploy-Vercel-000?logo=vercel" alt="Vercel" />
  <img src="https://img.shields.io/badge/tests-65%20passing-2ea44f" alt="65 tests passing" />
</p>

<a href="https://vornex-wallet.vercel.app/#demo"><img src="docs/art/cover.png" alt="Vornex demonstration video: click to play" width="900" /></a>

<sub>▶ Click for the narrated demonstration. It uses a sample account on public test networks, and a synthetic voice.</sub>

<p><a href="https://vornex-wallet.vercel.app"><strong>Website</strong></a> · <a href="https://vornex-wallet.vercel.app/#demo"><strong>Demonstration</strong></a> · <a href="https://vornex-wallet.vercel.app/download"><strong>Android app</strong></a> · <a href="web/static/docs/vornex-brochure.pdf"><strong>Brochure</strong></a></p>

</div>

<table>
  <tr>
    <td align="center"><b>Keys stay on the phone</b><br/><sub>locked by a PIN and by the phone's security chip</sub></td>
    <td align="center"><b>Wallet to wallet</b><br/><sub>the blockchain checks and records every payment, with no bank in between</sub></td>
    <td align="center"><b>Fake addresses stopped</b><br/><sub>fixed rules compare the full address before you pay</sub></td>
    <td align="center"><b>Six real networks</b><br/><sub>Base, Ethereum, BNB Chain, Tron, Solana and Bitcoin</sub></td>
  </tr>
</table>

---

## In one minute

**The problem.** Pakistan received a record $41.6 billion in remittances in FY26
([Dawn](https://www.dawn.com/news/2014313/remittances-hit-record-416bn-in-fy26)), and sending $200 costs 6.36% on
average worldwide ([World Bank, Issue 54](https://remittanceprices.worldbank.org/)). Crypto wallets can move money
for less, but the recipient needs an address first, and one wrong address loses the money for good. Researchers
counted 270 million "address poisoning" attempts in two years
([USENIX Security 2025](https://www.usenix.org/conference/usenixsecurity25/presentation/tsuchiya)).

**What Vornex does.**

| You want to | Vornex |
|---|---|
| Send money | Signs on your phone, and the blockchain delivers it straight to their wallet |
| Pay a low fee | Uses USDC on Base, where the server pays the network fee for you. Other coins pay their own network’s fee |
| Avoid a wrong address | Compares every character, and stops a lookalike |
| Pay someone who has no wallet yet | Can hold the money in a smart contract until they make one, and return it if they don’t |
| Receive a coin | Asks for the coin first, then shows the address and QR code for the correct network |
| See how you are doing | Shows gains and losses over one or seven days, at live prices |
| Swap | Shows the rate, and the least you will get, before you confirm |

> Vornex runs on **public test networks**. Its money has no real value, and the code has not had a professional audit.

---

## Demo clips

| Send | Fake address stopped |
|---|---|
| ![Choosing a person, typing an amount and reviewing it](docs/demo/send.gif) | ![The scam block compares two addresses](docs/demo/scam.gif) |
| **Assets, gains and losses** | **Receive on the correct network** |
| ![The assets page over one and seven days](docs/demo/assets.gif) | ![Choosing USDT and getting its QR code](docs/demo/receive.gif) |
| **Swap at the live price** | **Activity** |
| ![Swapping USDC for ETH](docs/demo/swap.gif) | ![Payments by day, filtered](docs/demo/activity.gif) |
| **What happens to the money** | **Two locks on the key** |
| ![The payment moves from phone to server to blockchain to wallet](docs/demo/how.gif) | ![PIN lock and security chip lock](docs/demo/key.gif) |

---

## Architecture

<img src="docs/art/architecture.png" alt="Vornex architecture: the app with its encrypted vault, the server on Vercel, the blockchains and the recipient's phone" width="100%" />

**A payment, step by step**

```mermaid
sequenceDiagram
    autonumber
    participant S as Your phone
    participant R as Relayer (Vercel)
    participant B as Blockchain (USDC on Base Sepolia)
    participant F as Their wallet
    S->>S: Unlock, compare the full address, review
    S->>S: Sign the amount and the recipient with your key
    S->>R: Signed payment
    R->>R: Check the signature and simulate it
    R->>B: Submit it and pay the network fee
    B->>B: Check the signature, record the payment
    B->>F: USDC arrives
    Note over S,F: Other coins skip the relayer: the phone sends them straight to their own network
```

The relayer can refuse to help, but it cannot change the amount or the recipient: the signature covers both.

---

## Where the key lives

The key is made from 12 recovery words on the phone and never leaves it. What is stored is an encrypted vault.

| Layer | What it does | Why this one |
|---|---|---|
| **PIN, through scrypt** | Turns the PIN into a key, slowly and with a lot of memory | Memory-hard, so guessing machines gain little ([Alwen et al., EUROCRYPT 2017](https://eprint.iacr.org/2016/989)). Settings meet the OWASP minimum |
| **Chip key, HMAC-SHA256** | Mixes in a second key that cannot be exported | A copied vault is useless on another device. Android Keystore uses StrongBox where it exists, which is Knox Vault on a Galaxy S24 Ultra |
| **AES-256-GCM** | Encrypts the vault with both keys together | Also detects any change to the stored file |
| **Fingerprint** | Optional quick unlock through a Keystore key that needs a biometric | The PIN still works, and is needed again after a change of fingerprints |

Easy PINs are refused, following [Markert et al., IEEE S&P 2020](https://doi.org/10.1109/SP40000.2020.00100), and waits grow after five wrong tries.

| Attack | What stops it | Tested |
|---|---|---|
| Someone copies a claim transaction to steal it | The one-time key signs the recipient's address | Yes |
| A dishonest relayer changes the payment | The sender's signature covers the amount and who gets it | Yes |
| A lookalike address is pasted | Same ends, different middle: blocked | Yes |
| Reentrancy, double claim, double refund | State changes before payment, plus a reentrancy guard | Yes |
| The stored vault is edited | AES-256-GCM refuses to open it | Yes |
| An admin key is stolen | The contract has no admin, pause or upgrade | By design |

**What it cannot stop.** For a person with no wallet, the app can make a claim link; anyone who gets that link can take that payment, so it must stay private. Lost recovery words
cannot be recovered. Every transfer is public. Circle can freeze USDC. Malware with full control of an unlocked phone can act as its owner.

---

## Where AI helps, and where it stops

| Feature | Guardrail |
|---|---|
| "Send 5,000 rupees to Hira" becomes a draft | The name must be a saved person, and you still review and approve it |
| Questions about balance, history and gains | Answered on the phone from your own records, not by the model |
| General questions, in English or Roman Urdu | Go to a language model on Groq. It cannot send money, and text that looks like a key or recovery phrase is refused first |

The AI never decides whether an address is safe. Fixed rules do, and they work offline.

---

## Tech stack

| Part | Choice |
|---|---|
| App | Expo SDK 58, React Native, Expo Router, Reanimated, a small Kotlin and Java module for the security chip and fast key work |
| Wallet core | TypeScript, viem, noble and scure cryptography |
| Contract | Solidity, OpenZeppelin, Hardhat 3 |
| Server and website | One function and static pages on Vercel |
| Prices | CoinGecko and Coinbase, no key needed |
| Updates | EAS Update, over the air |

```
app/        Android app, and its native module
core/       keys, addresses, vault, risk rules
contracts/  VornexEscrow and its tests
web/        landing page, claim page, relayer and assistant
film/       the demonstration video, made from phone recordings
docs/       brochure and artwork sources
```

---

## Run it locally

Needs Node.js 22.18 or newer. Install `core` first, because the others use it. The tests need no keys.

```
cd core       && npm ci && npm test      # 31 tests
cd ../app     && npm ci && npm test      # 24 tests
cd ../contracts && npm ci && npm test    # 10 tests; one copies Base Sepolia, so it needs internet
```

To open the app on a phone, run `npx expo start` in `app`. To run the site, run `npm ci`, `node build.mjs` and `node dev.mjs` in `web`.
Server keys go in environment variables; [.env.example](.env.example) lists them.

---

<div align="center"><sub>Muhammad Sohaib Sarwar and team, BESE-14A. CS-484 Information Security, NUST SEECS, Fall 2026.</sub></div>
