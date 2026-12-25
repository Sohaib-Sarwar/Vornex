import assert from "node:assert/strict";
import { test } from "node:test";
import { ed25519 } from "@noble/curves/ed25519.js";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { accountFromPhrase, addressesFromPublic, createRecoveryPhrase, lazyAccount, otherAddresses, otherKeys, seedFromPhrase } from "../src/index.ts";

test("addresses from public keys, and an account that waits, match the full wallet", async () => {
  const phrase = createRecoveryPhrase(), full = accountFromPhrase(phrase), k = otherKeys(seedFromPhrase(phrase)), key = full.getHdKey().privateKey!;
  const a = addressesFromPublic({ evm: secp256k1.getPublicKey(key, false), btc: secp256k1.getPublicKey(k.btc, true), tron: secp256k1.getPublicKey(k.tron, false), sol: ed25519.getPublicKey(k.sol) });
  const { evm, ...others } = a;
  assert.equal(evm, full.address); assert.deepEqual(others, otherAddresses(k));
  const lazy = lazyAccount(`0x${bytesToHex(key)}`, evm), data = { domain: { name: "x", chainId: 1 }, types: { A: [{ name: "n", type: "uint256" }] }, primaryType: "A", message: { n: 5n } } as const;
  assert.equal(await lazy.signTypedData(data), await full.signTypedData(data));
  const tx = { to: full.address, value: 1n, chainId: 84532, nonce: 0, gas: 21000n, maxFeePerGas: 9n, maxPriorityFeePerGas: 1n, type: "eip1559" } as const;
  assert.equal(await lazy.signTransaction(tx), await full.signTransaction(tx));
  await assert.rejects(async () => lazyAccount(`0x${bytesToHex(k.tron)}`, evm).signMessage({ message: "x" }), /do not match/);
});
