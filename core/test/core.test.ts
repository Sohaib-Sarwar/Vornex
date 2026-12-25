import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAddress, recoverTypedDataAddress, type Address } from "viem";
import {
  accountFromPhrase, assessTransfer, buildClaimLink, containsSecret, createClaimKey, createRecoveryPhrase,
  deriveKeyJs, explanationRequest, isValidPhrase, looksLike, openVault, parseClaimLink, parseSendDraft,
  remittanceId, SCRYPT_LOW_MEMORY, SCRYPT_STRONG, sealVault, signClaim, type TransferContext, type Vault,
} from "../src/index.ts";

const PHRASE = "test test test test test test test test test test test junk"; // public test phrase
const ALICE: Address = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const BOB: Address = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const POISON = getAddress(`0x7099${"1".repeat(32)}79c8`);
const USDC: Address = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";

describe("account", () => {
  it("derives the published addresses for the standard test phrase", () => {
    assert.equal(accountFromPhrase(PHRASE).address, ALICE);
    assert.equal(accountFromPhrase(PHRASE, 1).address, BOB);
  });
  it("creates different valid phrases and rejects a bad checksum", () => {
    const [a, b] = [createRecoveryPhrase(), createRecoveryPhrase()];
    assert.ok(isValidPhrase(a) && a !== b && a.split(" ").length === 12);
    assert.ok(isValidPhrase(`  ${PHRASE.toUpperCase().replaceAll(" ", "\n ")} `));
    assert.equal(isValidPhrase(PHRASE.replace("junk", "test")), false);
  });
});

describe("vault", () => {
  it("matches the RFC 7914 scrypt test vector", async () => {
    const e = new TextEncoder();
    const key = await deriveKeyJs(e.encode("pleaseletmein"), e.encode("SodiumChloride"), { N: 16384, r: 8, p: 1 });
    assert.equal(Buffer.from(key).toString("hex"), "7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2");
  });
  it("opens with the right PIN only", async () => {
    for (const cost of [SCRYPT_LOW_MEMORY, SCRYPT_STRONG]) {
      const vault = await sealVault(PHRASE, "482913", cost);
      assert.equal(await openVault(vault, "482913"), PHRASE);
      await assert.rejects(openVault(vault, "482914"), /Wrong PIN/);
    }
  });
  it("never repeats a salt or nonce and leaks no words", async () => {
    const a = await sealVault(PHRASE, "482913", SCRYPT_LOW_MEMORY);
    const b = await sealVault(PHRASE, "482913", SCRYPT_LOW_MEMORY);
    assert.ok(a.salt !== b.salt && a.nonce !== b.nonce && a.ciphertext !== b.ciphertext);
    assert.ok(!JSON.stringify(a).includes("junk"));
  });
  it("detects edited data and refuses weakened settings", async () => {
    const vault = await sealVault(PHRASE, "482913", SCRYPT_LOW_MEMORY);
    const flip = (hex: string) => (hex[0] === "0" ? "1" : "0") + hex.slice(1);
    await assert.rejects(openVault({ ...vault, ciphertext: flip(vault.ciphertext) }, "482913"), /damaged/);
    await assert.rejects(openVault({ ...vault, salt: flip(vault.salt) }, "482913"), /damaged/);
    await assert.rejects(openVault({ ...vault, N: 2 } as Vault, "482913"), /Unsupported/);
    await assert.rejects(sealVault(PHRASE, "1234"), /PIN/);
  });
});

describe("remittance", () => {
  const deployment = { chainId: 84532, escrow: BOB, usdc: USDC };
  it("round-trips a claim link and keeps the secret out of the request", () => {
    const key = createClaimKey();
    const id = remittanceId(ALICE, key.address);
    const link = buildClaimLink("https://example.org/", id, key.secret);
    assert.deepEqual(parseClaimLink(link), { id, secret: key.secret });
    const url = new URL(link);
    assert.ok(!(url.pathname + url.search).includes(key.secret.slice(2)));
    assert.equal(parseClaimLink(link.slice(0, -1)), null);
  });
  it("signs a claim that is bound to one receiver", async () => {
    const key = createClaimKey();
    const id = remittanceId(ALICE, key.address);
    const signature = await signClaim(deployment, key.secret, id, BOB);
    const recover = (recipient: Address) =>
      recoverTypedDataAddress({
        domain: { name: "VornexEscrow", version: "1", chainId: 84532, verifyingContract: BOB },
        types: { Claim: [{ name: "id", type: "bytes32" }, { name: "recipient", type: "address" }] },
        primaryType: "Claim", message: { id, recipient }, signature,
      });
    assert.equal(await recover(BOB), key.address);
    assert.notEqual(await recover(ALICE), key.address);
  });
});

describe("risk rules", () => {
  const base: TransferContext = {
    from: ALICE, to: BOB, amount: 10n, balance: 100n, trusted: [BOB], tokenContracts: [USDC],
    recipientIsContract: false, transfersInLastHour: 0,
  };
  const codes = (change: Partial<TransferContext>) => assessTransfer({ ...base, ...change }).map((f) => f.code);
  it("is silent for an ordinary transfer to a contact", () => assert.deepEqual(codes({}), []));
  it("blocks address poisoning", () => {
    assert.ok(looksLike(BOB, POISON));
    assert.deepEqual(assessTransfer({ ...base, to: POISON })[0], { code: "LOOKALIKE_ADDRESS", level: "block" });
  });
  it("blocks mistakes that would lose money", () => {
    assert.deepEqual(codes({ to: "0x123" }), ["INVALID_ADDRESS"]);
    assert.deepEqual(codes({ to: BOB.replace("C5", "c5") }), ["INVALID_ADDRESS"]);
    assert.ok(codes({ to: "0x0000000000000000000000000000000000000000" }).includes("BURN_ADDRESS"));
    assert.ok(codes({ to: "0x000000000000000000000000000000000000dEaD" }).includes("BURN_ADDRESS"));
    assert.ok(codes({ to: ALICE }).includes("SELF_TRANSFER"));
    assert.ok(codes({ to: USDC }).includes("TOKEN_CONTRACT"));
    assert.ok(codes({ amount: 101n }).includes("INSUFFICIENT_BALANCE"));
  });
  it("asks for care when something is unusual", () => {
    assert.deepEqual(codes({ trusted: [] }), ["FIRST_TIME_RECIPIENT"]);
    assert.deepEqual(codes({ amount: 51n }), ["LARGE_SHARE_OF_BALANCE"]);
    assert.deepEqual(codes({ transfersInLastHour: 5 }), ["RAPID_TRANSFERS"]);
    assert.ok(codes({ trusted: [], recipientIsContract: true }).includes("CONTRACT_RECIPIENT"));
  });
});

describe("assistant boundary", () => {
  const contacts = ["Ammi", "Ali"];
  it("sends rule codes only", () => {
    const text = explanationRequest([{ code: "LOOKALIKE_ADDRESS", level: "block" }], "ur");
    assert.deepEqual(JSON.parse(text), { language: "ur", findings: [{ code: "LOOKALIKE_ADDRESS", level: "block" }] });
  });
  it("refuses text containing a phrase, key or address", () => {
    assert.ok(containsSecret(`please help, my words are ${PHRASE} thanks`));
    assert.ok(containsSecret(`send to ${BOB}`) && containsSecret("ab".repeat(32)));
    assert.equal(containsSecret("send 20 to Ammi for groceries please"), false);
  });
  it("accepts a faithful draft", () => {
    assert.deepEqual(parseSendDraft("send 20.5 to ammi", '{"contact":"Ammi","amount":"20.5"}', contacts),
      { contactName: "Ammi", amount: 20_500_000n });
  });
  it("rejects anything the user did not type", () => {
    const text = "send 20 to Ammi";
    for (const output of [
      '{"contact":"Ali","amount":"20"}', '{"contact":"Ammi","amount":"200"}', '{"contact":"Ammi","amount":"-20"}',
      '{"contact":"Ammi","amount":20}', '{"contact":"Hacker","amount":"20"}', "null", "not json",
    ]) assert.equal(parseSendDraft(text, output, contacts), null, output);
    assert.equal(parseSendDraft("send 0 to Ammi", '{"contact":"Ammi","amount":"0"}', contacts), null);
  });
});
