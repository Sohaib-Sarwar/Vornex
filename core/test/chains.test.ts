import assert from "node:assert/strict";
import { test } from "node:test";
import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";
import { HDKey } from "@scure/bip32";
import * as btc from "@scure/btc-signer";
import { bitcoinPayment, otherAddresses, otherKeys, readAddress, seedFromPhrase, signTron, solanaPayment } from "../src/index.ts";

const keys = otherKeys(seedFromPhrase("abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"));
const mine = otherAddresses(keys);

test("one phrase gives the addresses other wallets give", () => {
  assert.deepEqual(mine, {
    btc: "tb1q6rz28mcfaxtmd6v789l9rrlrusdprr9pqcpvkl",
    tron: "TUEZSdKsoDHQMeZwihtdoBiN46zxhGWYdH",
    sol: "HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk",
  });
});
test("Bitcoin derivation matches the official BIP-84 example", () => {
  const key = HDKey.fromMasterSeed(seedFromPhrase("abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about")).derive("m/84'/0'/0'/0/0");
  assert.equal(btc.p2wpkh(key.publicKey!).address, "bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu");
});
test("addresses are matched to their network, and typos are refused", () => {
  assert.equal(readAddress(mine.btc)?.family, "btc");
  assert.equal(readAddress(mine.tron)?.family, "tron");
  assert.equal(readAddress(mine.sol)?.family, "sol");
  assert.equal(readAddress("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266")?.family, "evm");
  assert.equal(readAddress(mine.tron.replace("UEZ", "UEY")), null);
  assert.equal(readAddress(mine.btc.replace("6rz", "6ry")), null);
  assert.equal(readAddress("bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu"), null); // real Bitcoin, not the test network
});
test("a Solana payment is signed by its sender", () => {
  const raw = solanaPayment(keys.sol, mine.sol, 1_000_000n, base58.encode(new Uint8Array(32).fill(7)));
  assert.equal(raw.length, 215);
  assert.ok(ed25519.verify(raw.slice(1, 65), raw.slice(65), base58.decode(mine.sol)));
});
test("a Bitcoin payment pays the amount, a fair fee and the change", () => {
  const p = bitcoinPayment(keys.btc, mine.btc, 20_000n, [{ txid: "11".repeat(32), vout: 0, value: 50_000n }], 2);
  assert.match(p.hex, /^02000000/);
  assert.ok(p.fee > 250n && p.fee < 400n);
  assert.throws(() => bitcoinPayment(keys.btc, mine.btc, 60_000n, [{ txid: "11".repeat(32), vout: 0, value: 50_000n }], 2), /NOT_ENOUGH/);
});
test("a Tron payment altered by the node is never signed", async () => {
  // Built by Tron's own test node when it is reachable, so the byte layout checked here is the real one.
  const to = "TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf";
  const res = await fetch("https://nile.trongrid.io/wallet/createtransaction", { method: "POST", body: JSON.stringify({ owner_address: mine.tron, to_address: to, amount: 1_500_000, visible: true }), signal: AbortSignal.timeout(8000) }).then((r) => r.json() as Promise<any>).catch(() => null);
  if (!res?.txID) return console.log("skipped: node said", JSON.stringify(res)?.slice(0, 160));
  assert.equal(signTron(keys.tron, res, { to, amount: 1_500_000n }).length, 130);
  assert.throws(() => signTron(keys.tron, res, { to, amount: 1_500_001n }), /changed/);
  assert.throws(() => signTron(keys.tron, res, { to: mine.tron, amount: 1_500_000n }), /changed/);
  assert.throws(() => signTron(keys.tron, { ...res, txID: "00".repeat(32) }, { to, amount: 1_500_000n }), /changed/);
  console.log("checked against a transaction from the Nile node");
});
