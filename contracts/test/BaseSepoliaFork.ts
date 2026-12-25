import assert from "node:assert/strict";
import { it } from "node:test";
import { network } from "hardhat";
import { parseSignature } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  authorizationNonce, cancelTypedData, createClaimKey, createTypedData, remittanceId, signClaim,
} from "../../core/src/remittance.ts";

// Uses the app's own signing code against Circle's real USDC contract, on a local copy of the chain.
const usdcAddress = "0x036CbD53842c5426634e7929541eC2318f3dCF7e" as const;
const burnAddress = "0x000000000000000000000000000000000000dEaD" as const; // holds test USDC we can borrow locally
const AMOUNT = 25_000_000n;

it("the app's signatures complete and cancel remittances with the real USDC contract", async () => {
  const { viem, networkHelpers } = await network.create({ network: "baseSepoliaFork", chainType: "op" });
  const usdc = await viem.getContractAt("MockUSDC", usdcAddress); // used only for its ABI
  const escrow = await viem.deployContract("VornexEscrow", [usdcAddress]);
  const deployment = { chainId: 84532, escrow: escrow.address, usdc: usdcAddress };
  const sender = privateKeyToAccount(generatePrivateKey());
  const receiver = privateKeyToAccount(generatePrivateKey()).address;

  await networkHelpers.impersonateAccount(burnAddress);
  await networkHelpers.setBalance(burnAddress, 10n ** 18n);
  await usdc.write.transfer([sender.address, 2n * AMOUNT], { account: burnAddress });

  const now = BigInt(await networkHelpers.time.latest());
  const expiresAt = now + 86_400n;
  const lock = async () => {
    const key = createClaimKey();
    const terms = { sender: sender.address, amount: AMOUNT, claimKey: key.address, expiresAt, validBefore: now + 3600n };
    const { r, s, yParity } = parseSignature(await sender.signTypedData(createTypedData(deployment, terms)));
    assert.equal(await escrow.read.authorizationNonce([key.address, expiresAt]), authorizationNonce(deployment, key.address, expiresAt));
    await escrow.write.create([sender.address, AMOUNT, key.address, expiresAt, 0n, terms.validBefore, yParity + 27, r, s]);
    const id = remittanceId(sender.address, key.address);
    assert.equal(await escrow.read.remittanceId([sender.address, key.address]), id);
    return { key, id };
  };

  const first = await lock();
  await escrow.write.claim([first.id, receiver, await signClaim(deployment, first.key.secret, first.id, receiver)]);
  assert.equal(await usdc.read.balanceOf([receiver]), AMOUNT);

  const second = await lock();
  await escrow.write.cancel([second.id, await sender.signTypedData(cancelTypedData(deployment, second.id))]);
  assert.equal(await usdc.read.balanceOf([sender.address]), AMOUNT);
  assert.equal(await usdc.read.balanceOf([escrow.address]), 0n);
});
