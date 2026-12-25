import assert from "node:assert/strict";
import { test } from "node:test";
import { createRecoveryPhrase, isPhraseWord, phraseWords } from "../src/index.ts";

test("word suggestions come only from the recovery word list", () => {
  assert.deepEqual(phraseWords("aban"), ["abandon"]);
  assert.equal(phraseWords("a", 3).length, 3);
  assert.deepEqual(phraseWords(""), []); assert.deepEqual(phraseWords("zzz"), []);
  assert.ok(createRecoveryPhrase().split(" ").every(isPhraseWord)); assert.ok(!isPhraseWord("vornex"));
});
