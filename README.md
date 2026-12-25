<div align="center">

<h1>Vornex</h1>

<h3>Send money home to someone who has no wallet yet</h3>

<p>A self-custody Android wallet for remittance. You lock digital dollars in a smart contract and share a link.<br/>Your family claims them, or the money comes back to you.</p>

<p>
  <a href="#in-one-minute"><strong>Overview</strong></a> ·
  <a href="#how-it-works"><strong>How it works</strong></a> ·
  <a href="#security-decisions"><strong>Security</strong></a> ·
  <a href="#where-ai-helps-and-where-it-stops"><strong>AI</strong></a> ·
  <a href="#tech-stack"><strong>Tech stack</strong></a> ·
  <a href="#run-the-tests"><strong>Run the tests</strong></a> ·
  <a href="TODO.md"><strong>To-do</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Solidity-0.8.30-363636?logo=solidity" alt="Solidity 0.8.30" />
  <img src="https://img.shields.io/badge/Network-Base%20Sepolia-2430D6" alt="Base Sepolia" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/tests-26%20passing-2ea44f" alt="26 tests passing" />
</p>

<img src="docs/design/directions.png" alt="Three design directions for the home and scam warning screens" width="900" />

<sub>Design directions under review. These are mockups with sample data, not app screenshots.</sub>

</div>

> **Status: in development.** The contract, wallet core, app and server are written and tested; the release build is being checked.
> Vornex uses **test money only**, has not been audited, and must not be used with real funds.

<table>
  <tr>
    <td align="center"><b>Your keys</b><br/><sub>made and kept on the phone; no server can move your money</sub></td>
    <td align="center"><b>No fee token</b><br/><sub>users sign, a relayer pays, and it cannot change the amount or receiver</sub></td>
    <td align="center"><b>Money comes back</b><br/><sub>cancel before pickup, or get a refund after expiry</sub></td>
    <td align="center"><b>Scam warnings</b><br/><sub>lookalike addresses are blocked by fixed rules, not by AI</sub></td>
  </tr>
</table>

---

## In one minute

**The problem.** Pakistan received a record $41.6 billion in remittances in FY26
([Dawn](https://www.dawn.com/news/2014313/remittances-hit-record-416bn-in-fy26)). Crypto wallets can move money
cheaply, but a normal transfer needs the receiver to have a wallet address first, and one wrong address loses the
money for good. Researchers counted 270 million "address poisoning" attempts on 17 million victims in two years
([USENIX Security 2025](https://www.usenix.org/conference/usenixsecurity25/presentation/tsuchiya)), and in a study of
53 Ethereum wallets only three showed an explicit warning ([Guan and Li, 2025](https://arxiv.org/abs/2508.12107)).

**What Vornex does.** It lets you pay by link, takes the money back if nobody claims it, and stops you before you send
to an address that only looks right.

## How it works

```mermaid
sequenceDiagram
    participant S as Sender's phone
    participant R as Relayer
    participant E as VornexEscrow
    participant F as Family's phone
    S->>S: Sign one USDC authorization
    S->>R: Signed message
    R->>E: create (relayer pays the fee)
    S-->>F: Claim link, sent privately
    F->>R: Claim signed for this receiver
    R->>E: claim
    E->>F: USDC
    Note over S,E: Not claimed? Cancel any time, or refund after expiry
```

## Security decisions

| Attack | What stops it | Tested |
|---|---|---|
| Someone copies a claim transaction to steal it | The one-time key signs the receiver's address | Yes |
| A dishonest relayer changes the amount, claim key or expiry | The sender's signature covers all of them | Yes |
| A lookalike address is pasted | Same visible ends and a different middle: blocked | Yes |
| Reentrancy, double claim, double refund | State changes before payment, plus a reentrancy guard | Yes |
| The stored wallet is edited | AES-256-GCM detects any change | Yes |
| An admin key is stolen | The contract has no admin, pause or upgrade | By design |

**What it cannot stop.** Anyone who gets the claim link can take the money, so it must be sent privately. A lost
recovery phrase cannot be recovered. Every transfer is public. Circle can freeze USDC addresses.

## Where AI helps, and where it stops

| Planned feature | Guardrail |
|---|---|
| Explain a warning in English or Urdu | The model gets rule codes only: no address, name or amount |
| "Send 20 to Ammi" becomes a draft | The name and number must be in what you typed, the name must be a saved contact, and you still review and enter your PIN |

The AI never decides whether a transfer is safe. Fixed rules do, and they work with the AI switched off.

## Tech stack

| Part | Choice | Status |
|---|---|---|
| Contract | Solidity, OpenZeppelin, Hardhat 3 | Done, tested |
| Wallet core | TypeScript, viem, noble and scure cryptography | Done, tested |
| App | Expo SDK 58, React Native | Next |
| Server | Supabase Edge Functions | Planned |
| Landing and claim pages | Vercel | Planned |

The reasons, requirements, threat model and sources are in [the specification](docs/SRS-and-Plan.pdf).

## Run the tests

Needs Node.js 22.18 or newer. Install `core` first, because a contract test uses its signing code. No keys are needed.

```
cd core
npm ci
npm test
npm run typecheck

cd ../contracts
npm ci
npm test
```

One contract test copies Base Sepolia locally, so it needs an internet connection.

---

CS-484 Information Security semester project, NUST SEECS, Fall 2026.
