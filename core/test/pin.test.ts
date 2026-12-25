import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { test } from "node:test";
import { isEasyPin, openVault, SCRYPT_LOW_MEMORY, SCRYPT_PHONE, sealVault, type BindKey, type Vault } from "../src/index.ts";

const PHRASE = "test test test test test test test test test test test junk";
/** Stands in for the phone's secure chip: the secret never leaves this function. */
const chip = (): BindKey => { const secret = randomBytes(32); return async (k) => new Uint8Array(createHmac("sha256", secret).update(k).digest()); };

test("easy PINs are refused, about 10% of them all", () => {
  for (const p of ["123456", "000000", "111222", "121212", "654321", "123123", "112233", "123321", "140899", "081499", "990814", "121998", "199812", "246802"]) assert.ok(isEasyPin(p), p);
  for (const p of ["482913", "730582", "916407"]) assert.ok(!isEasyPin(p), p);
  let n = 0;
  for (let i = 0; i < 1e6; i++) if (isEasyPin(String(i).padStart(6, "0"))) n++;
  console.log(`refused ${n} of 1,000,000`);
  assert.ok(n > 80_000 && n < 130_000);
});

test("a vault bound to a chip opens only with that chip and the right PIN", async () => {
  const mine = chip();
  const vault = await sealVault(PHRASE, "482913", SCRYPT_LOW_MEMORY, undefined, mine);
  assert.equal(vault.kdf, "scrypt+chip");
  assert.equal(await openVault(vault, "482913", undefined, mine), PHRASE);
  await assert.rejects(openVault(vault, "482914", undefined, mine), /Wrong PIN/);
  await assert.rejects(openVault(vault, "482913", undefined, chip()), /Wrong PIN/); // copied to another phone
  await assert.rejects(openVault(vault, "482913"), /phone it was made on/);
  await assert.rejects(openVault({ ...vault, kdf: "scrypt" } as Vault, "482913"), /Wrong PIN/); // label edited to skip the chip
});

test("the setting used on phones works", async () => {
  const vault = await sealVault(PHRASE, "482913", SCRYPT_PHONE);
  assert.equal(await openVault(vault, "482913"), PHRASE);
});
