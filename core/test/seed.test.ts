import assert from "node:assert/strict";
import { pbkdf2Sync } from "node:crypto";
import { test } from "node:test";
import { accountFromPhrase, accountFromSeed, createRecoveryPhrase } from "../src/index.ts";

test("a natively stretched seed gives the same account as the phrase", () => {
  const seed = (p: string) => new Uint8Array(pbkdf2Sync(p, "mnemonic", 2048, 64, "sha512"));
  const known = "test test test test test test test test test test test junk";
  assert.equal(accountFromSeed(seed(known)).address, "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
  const fresh = createRecoveryPhrase();
  assert.equal(accountFromSeed(seed(fresh)).address, accountFromPhrase(fresh).address);
});
