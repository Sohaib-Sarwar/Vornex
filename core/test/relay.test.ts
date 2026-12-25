import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeFunctionData, recoverTypedDataAddress, type Abi } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { parseRelayRequest, randomNonce, relayCall, transferTypedData, type RelayRequest } from "../src/index.ts";

const usdc = "0x036CbD53842c5426634e7929541eC2318f3dCF7e", escrow = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const d = { chainId: 84532, usdc, escrow } as const;
const from = privateKeyToAccount(generatePrivateKey());
const to = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const sig = `0x${"ab".repeat(64)}1b` as const, word = `0x${"cd".repeat(32)}` as const;

test("a gas-free transfer is bound to its sender, receiver and amount", async () => {
  const t = { from: from.address, to, amount: 5_000_000n, validBefore: 2_000_000_000n, nonce: randomNonce() } as const;
  const signature = await from.signTypedData(transferTypedData(d, t));
  assert.equal(await recoverTypedDataAddress({ ...transferTypedData(d, t), signature }), from.address);
  assert.notEqual(await recoverTypedDataAddress({ ...transferTypedData(d, { ...t, amount: 5_000_001n }), signature }), from.address);
  assert.notEqual(randomNonce(), randomNonce());
});

const good: RelayRequest[] = [
  { action: "transfer", from: from.address, to, amount: "1", validBefore: "2000000000", nonce: word, signature: sig },
  { action: "create", sender: from.address, amount: "1", claimKey: to, expiresAt: "2000000000", validBefore: "2000000000", signature: sig },
  { action: "claim", id: word, recipient: to, signature: sig },
  { action: "cancel", id: word, signature: sig },
  { action: "refund", id: word },
];

test("every known request is accepted, encodes, and loses unknown fields", () => {
  for (const q of good) {
    assert.deepEqual(parseRelayRequest({ ...q, extra: "x", gas: "999" }), q);
    const call = relayCall(d, q);
    assert.equal(call.address, q.action === "transfer" ? usdc : escrow);
    assert.match(encodeFunctionData({ abi: call.abi as Abi, functionName: call.functionName, args: call.args as readonly unknown[] }), /^0x[0-9a-f]{8}/);
  }
});

test("malformed requests are refused", () => {
  const t = good[0]!, c = good[1]!;
  for (const bad of [null, "x", [], {}, { action: "drain" }, { ...t, amount: "0" }, { ...t, amount: "-1" }, { ...t, amount: 5 }, { ...t, amount: "1e9" }, { ...t, to: "0x12" }, { ...t, signature: "0x" }, { ...t, nonce: "0x1" }, { ...c, expiresAt: "9".repeat(30) }, { action: "claim", id: word, recipient: to }])
    assert.equal(parseRelayRequest(bad), null);
});
