import { ed25519 } from "@noble/curves/ed25519.js";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256, sha512 } from "@noble/hashes/sha2.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { base58, createBase58check } from "@scure/base";
import { HDKey } from "@scure/bip32";
import { mnemonicToSeedSync } from "@scure/bip39";
import * as btc from "@scure/btc-signer";
import { getAddress, isAddress, type Address } from "viem";
import { normalizePhrase } from "./account.ts";

/** Base, Ethereum and BNB Chain share one kind of address. The other three each have their own. */
export type Family = "evm" | "btc" | "tron" | "sol";
export interface OtherKeys { btc: Uint8Array; tron: Uint8Array; sol: Uint8Array }
export type OtherAddresses = Record<"btc" | "tron" | "sol", string>;

const base58check = createBase58check(sha256);
const NET = btc.TEST_NETWORK;

export const seedFromPhrase = (phrase: string): Uint8Array => mnemonicToSeedSync(normalizePhrase(phrase));

/** SLIP-0010, the way every Solana wallet derives its key. Ed25519 allows hardened steps only. */
function solanaKey(seed: Uint8Array): Uint8Array {
  let I = hmac(sha512, utf8ToBytes("ed25519 seed"), seed);
  for (const step of [44, 501, 0, 0]) {
    const index = new Uint8Array(4);
    new DataView(index.buffer).setUint32(0, step + 0x80000000);
    I = hmac(sha512, I.slice(32), concatBytes(new Uint8Array(1), I.slice(0, 32), index));
  }
  return I.slice(0, 32);
}

/** The same paths Trust Wallet, MetaMask and Phantom use, so one phrase gives the same addresses there. */
export function otherKeys(seed: Uint8Array): OtherKeys {
  const root = HDKey.fromMasterSeed(seed);
  return { btc: root.derive("m/84'/1'/0'/0/0").privateKey!, tron: root.derive("m/44'/195'/0'/0/0").privateKey!, sol: solanaKey(seed) };
}

const accountId = (pub: Uint8Array): Uint8Array => keccak_256(pub.slice(1)).slice(12);
const tronAddress = (key: Uint8Array): string => base58check.encode(concatBytes(Uint8Array.of(0x41), accountId(secp256k1.getPublicKey(key, false))));

/** Addresses from public keys that native code has already worked out. Ethereum's and Tron's are the long form. */
export const addressesFromPublic = (p: Record<Family, Uint8Array>): OtherAddresses & { evm: Address } => ({
  evm: getAddress(`0x${bytesToHex(accountId(p.evm))}`), btc: btc.p2wpkh(p.btc, NET).address!,
  tron: base58check.encode(concatBytes(Uint8Array.of(0x41), accountId(p.tron))), sol: base58.encode(p.sol),
});

export const otherAddresses = (k: OtherKeys): OtherAddresses => ({
  btc: btc.p2wpkh(secp256k1.getPublicKey(k.btc, true), NET).address!, tron: tronAddress(k.tron), sol: base58.encode(ed25519.getPublicKey(k.sol)),
});

const tronBytes = (a: string): Uint8Array | null => {
  try { const b = base58check.decode(a); return b.length === 21 && b[0] === 0x41 ? b : null; } catch { return null; }
};

/** Which network an address belongs to, after checking its built-in checksum. Bitcoin addresses must be test ones. */
export function readAddress(text: string): { family: Family; address: string } | null {
  const a = text.trim();
  if (isAddress(a)) return { family: "evm", address: getAddress(a) };
  if (a[0] === "T" && tronBytes(a)) return { family: "tron", address: a };
  try { btc.Address(NET).decode(a); return { family: "btc", address: a }; } catch { /* not Bitcoin */ }
  try { if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a) && base58.decode(a).length === 32) return { family: "sol", address: a }; } catch { /* not Solana */ }
  return null;
}

// --- Solana ---------------------------------------------------------------------------------
/** A signed SOL payment, built here byte by byte, ready for sendTransaction. */
export function solanaPayment(key: Uint8Array, to: string, lamports: bigint, blockhash: string): Uint8Array {
  const from = ed25519.getPublicKey(key), dest = base58.decode(to), hash = base58.decode(blockhash);
  if (dest.length !== 32 || hash.length !== 32) throw new Error("Bad address");
  const data = new Uint8Array(12);
  const view = new DataView(data.buffer);
  view.setUint32(0, 2, true); // the system program's "transfer"
  view.setBigUint64(4, lamports, true);
  const message = concatBytes(Uint8Array.of(1, 0, 1, 3), from, dest, new Uint8Array(32), hash, Uint8Array.of(1, 2, 2, 0, 1, 12), data);
  return concatBytes(Uint8Array.of(1), ed25519.sign(message, key), message);
}

// --- Tron -----------------------------------------------------------------------------------
const varint = (n: bigint): string => {
  let out = "";
  for (; n > 127n; n >>= 7n) out += Number((n & 127n) | 128n).toString(16).padStart(2, "0");
  return out + Number(n).toString(16).padStart(2, "0");
};
export const TRON_FEE_LIMIT = 30_000_000n;
export const trc20Call = (to: string, amount: bigint): string => bytesToHex(tronBytes(to)!.slice(1)).padStart(64, "0") + amount.toString(16).padStart(64, "0");

/**
 * Tron's node builds the transaction, so it is not trusted: the bytes must contain exactly the
 * payment that was asked for, and the ID must be the hash of those bytes, before anything is signed.
 */
export function signTron(key: Uint8Array, tx: { txID: string; raw_data_hex: string }, want: { to: string; amount: bigint; token?: string }): string {
  const hex = (a: string) => bytesToHex(tronBytes(a) ?? new Uint8Array());
  const owner = `0a15${hex(tronAddress(key))}`;
  const body = want.token
    ? `${owner}1215${hex(want.token)}2244a9059cbb${trc20Call(want.to, want.amount)}`
    : `${owner}1215${hex(want.to)}18${varint(want.amount)}`;
  const type = want.token ? "TriggerSmartContract" : "TransferContract";
  const url = bytesToHex(utf8ToBytes(`type.googleapis.com/protocol.${type}`));
  const raw = tx.raw_data_hex.toLowerCase();
  const packed = `0a${varint(BigInt(url.length / 2))}${url}12${varint(BigInt(body.length / 2))}${body}`;
  const limit = `9001${varint(TRON_FEE_LIMIT)}`;
  if (!tronBytes(want.to) || raw.split(packed).length !== 2 || (want.token && !raw.endsWith(limit))) throw new Error("The node changed the payment");
  const id = sha256(hexToBytes(raw));
  if (bytesToHex(id) !== tx.txID.toLowerCase()) throw new Error("The node changed the payment");
  const s = secp256k1.sign(id, key, { prehash: false, format: "recovered" }); // recovery byte first
  return bytesToHex(s.slice(1)) + (s[0]! + 27).toString(16);
}

// --- Bitcoin --------------------------------------------------------------------------------
export interface Coin { txid: string; vout: number; value: bigint }
const DUST = 294n;
/** Spends the largest coins first and sends the change back to the same address. */
export function bitcoinPayment(key: Uint8Array, to: string, amount: bigint, coins: Coin[], perByte: number): { hex: string; id: string; fee: bigint } {
  const pub = secp256k1.getPublicKey(key, true), mine = btc.p2wpkh(pub, NET);
  const tx = new btc.Transaction();
  let sum = 0n, fee = 0n, n = 0;
  for (const c of [...coins].sort((a, b) => (a.value < b.value ? 1 : -1))) {
    tx.addInput({ txid: c.txid, index: c.vout, witnessUtxo: { script: mine.script, amount: c.value } });
    sum += c.value; n++;
    fee = BigInt(Math.ceil((11 + n * 68 + 2 * 43) * perByte));
    if (sum >= amount + fee) break;
  }
  if (amount < DUST || sum < amount + fee) throw new Error("NOT_ENOUGH");
  tx.addOutputAddress(to, amount, NET);
  const change = sum - amount - fee;
  if (change >= DUST) tx.addOutputAddress(mine.address!, change, NET); else fee += change;
  tx.sign(key);
  tx.finalize();
  return { hex: tx.hex, id: tx.id, fee };
}
