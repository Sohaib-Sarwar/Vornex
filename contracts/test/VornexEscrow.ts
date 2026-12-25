import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";
import { encodeFunctionData, parseSignature, zeroAddress, type Address } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const HOUR = 3600n;
const DAY = 24n * HOUR;
const AMOUNT = 25_000_000n; // 25 USDC

const RECEIVE_TYPES = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

async function setup() {
  const { viem, networkHelpers } = await network.create();
  const [relayer, stranger] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();
  const chainId = await publicClient.getChainId();
  const token = await viem.deployContract("MockUSDC");
  const escrow = await viem.deployContract("VornexEscrow", [token.address]);
  // Neither the sender nor the receiver ever holds ETH: the relayer submits everything.
  const sender = privateKeyToAccount(generatePrivateKey());
  const receiver = privateKeyToAccount(generatePrivateKey()).address;
  const claimKey = privateKeyToAccount(generatePrivateKey());
  await token.write.mint([sender.address, 100_000_000n]);
  const now = BigInt(await networkHelpers.time.latest());
  const expiresAt = now + DAY;
  const id = await escrow.read.remittanceId([sender.address, claimKey.address]);
  const domain = { name: "VornexEscrow", version: "1", chainId, verifyingContract: escrow.address };

  const createArgs = async (amount = AMOUNT, expiry = expiresAt) => {
    const nonce = await escrow.read.authorizationNonce([claimKey.address, expiry]);
    const signature = await sender.signTypedData({
      domain: { name: "USDC", version: "2", chainId, verifyingContract: token.address },
      types: RECEIVE_TYPES,
      primaryType: "ReceiveWithAuthorization",
      message: { from: sender.address, to: escrow.address, value: amount, validAfter: 0n, validBefore: now + HOUR, nonce },
    });
    const { r, s, yParity } = parseSignature(signature);
    return [sender.address, amount, claimKey.address, expiry, 0n, now + HOUR, yParity + 27, r, s] as const;
  };
  const signClaim = (recipient: Address, key = claimKey) =>
    key.signTypedData({
      domain,
      types: { Claim: [{ name: "id", type: "bytes32" }, { name: "recipient", type: "address" }] },
      primaryType: "Claim",
      message: { id, recipient },
    });
  const signCancel = (key = sender) =>
    key.signTypedData({
      domain, types: { Cancel: [{ name: "id", type: "bytes32" }] }, primaryType: "Cancel", message: { id },
    });
  const reverts = (p: Promise<unknown>, name: string) => viem.assertions.revertWithCustomError(p, escrow, name);
  return { viem, networkHelpers, relayer, stranger, token, escrow, sender, receiver, claimKey, now, expiresAt, id,
    createArgs, signClaim, signCancel, reverts };
}

describe("VornexEscrow", () => {
  it("sends and claims with neither user holding ETH", async () => {
    const t = await setup();
    await t.escrow.write.create(await t.createArgs());
    assert.equal(await t.token.read.balanceOf([t.escrow.address]), AMOUNT);
    await t.escrow.write.claim([t.id, t.receiver, await t.signClaim(t.receiver)]);
    assert.equal(await t.token.read.balanceOf([t.receiver]), AMOUNT);
    assert.equal(await t.token.read.balanceOf([t.escrow.address]), 0n);
  });

  it("stops a relayer changing the amount, claim key or expiry", async () => {
    const t = await setup();
    const good = await t.createArgs();
    const attacker = t.stranger.account.address;
    const tampered = [
      good.with(1, AMOUNT + 1n),
      good.with(2, attacker),
      good.with(3, t.expiresAt + HOUR),
    ] as unknown as (typeof good)[];
    for (const args of tampered) await assert.rejects(t.escrow.write.create(args), /invalid signature/);
  });

  it("stops a front-runner redirecting a claim", async () => {
    const t = await setup();
    await t.escrow.write.create(await t.createArgs());
    const signature = await t.signClaim(t.receiver);
    await t.reverts(
      t.escrow.write.claim([t.id, t.stranger.account.address, signature], { account: t.stranger.account }),
      "BadSignature",
    );
  });

  it("rejects a claim signed by the wrong key or malformed", async () => {
    const t = await setup();
    await t.escrow.write.create(await t.createArgs());
    const wrong = privateKeyToAccount(generatePrivateKey());
    await t.reverts(t.escrow.write.claim([t.id, t.receiver, await t.signClaim(t.receiver, wrong)]), "BadSignature");
    await t.reverts(t.escrow.write.claim([t.id, t.receiver, "0x1234"]), "BadSignature");
  });

  it("pays only once", async () => {
    const t = await setup();
    const args = await t.createArgs();
    await t.escrow.write.create(args);
    await t.reverts(t.escrow.write.create(args), "AlreadyExists");
    const signature = await t.signClaim(t.receiver);
    await t.escrow.write.claim([t.id, t.receiver, signature]);
    await t.reverts(t.escrow.write.claim([t.id, t.receiver, signature]), "NotPending");
    await t.reverts(t.escrow.write.cancel([t.id, await t.signCancel()]), "NotPending");
    await t.reverts(t.escrow.write.create(args), "AlreadyExists");
  });

  it("lets only the sender cancel, and refunds the sender", async () => {
    const t = await setup();
    await t.escrow.write.create(await t.createArgs());
    await t.reverts(t.escrow.write.cancel([t.id, await t.signCancel(t.claimKey)]), "BadSignature");
    await t.escrow.write.cancel([t.id, await t.signCancel()]);
    assert.equal(await t.token.read.balanceOf([t.sender.address]), 100_000_000n);
    await t.reverts(t.escrow.write.claim([t.id, t.receiver, await t.signClaim(t.receiver)]), "NotPending");
  });

  it("refunds after expiry, and not before", async () => {
    const t = await setup();
    await t.escrow.write.create(await t.createArgs());
    await t.networkHelpers.time.setNextBlockTimestamp(t.expiresAt);
    await t.reverts(t.escrow.write.refundExpired([t.id]), "NotExpired");
    await t.networkHelpers.time.increaseTo(t.expiresAt + 1n);
    await t.reverts(t.escrow.write.claim([t.id, t.receiver, await t.signClaim(t.receiver)]), "Expired");
    await t.escrow.write.refundExpired([t.id], { account: t.stranger.account });
    assert.equal(await t.token.read.balanceOf([t.sender.address]), 100_000_000n);
  });

  it("rejects zero amounts, zero addresses and out-of-range expiry", async () => {
    const t = await setup();
    const good = await t.createArgs();
    await t.reverts(t.escrow.write.create(good.with(1, 0n) as unknown as typeof good), "ZeroValue");
    await t.reverts(t.escrow.write.create(good.with(2, zeroAddress) as unknown as typeof good), "ZeroValue");
    await t.reverts(t.escrow.write.create(good.with(3, t.now + 60n) as unknown as typeof good), "BadExpiry");
    await t.reverts(t.escrow.write.create(good.with(3, t.now + 31n * DAY) as unknown as typeof good), "BadExpiry");
    await t.escrow.write.create(good);
    await t.reverts(t.escrow.write.claim([t.id, zeroAddress, await t.signClaim(zeroAddress)]), "ZeroValue");
  });

  it("survives a reentrant token", async () => {
    const t = await setup();
    await t.escrow.write.create(await t.createArgs());
    await t.token.write.mint([t.escrow.address, AMOUNT]); // money an attacker would like to drain
    const signature = await t.signClaim(t.receiver);
    const args = [t.id, t.receiver, signature] as const;
    await t.token.write.setHook([
      t.escrow.address, encodeFunctionData({ abi: t.escrow.abi, functionName: "claim", args }),
    ]);
    await t.escrow.write.claim(args);
    assert.equal(await t.token.read.hookSucceeded(), false);
    assert.equal(await t.token.read.balanceOf([t.receiver]), AMOUNT);
  });
});
