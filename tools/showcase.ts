/**
 * Makes the wallet behind "Sohaib's account" and the people in it. The phrase goes to .env and is
 * never printed. Only public addresses are written to the app.
 *   node tools/showcase.ts
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { sha512 } from "../core/node_modules/@noble/hashes/sha2.js";
import { accountFromPhrase, createRecoveryPhrase, otherAddresses, otherKeys, seedFromPhrase } from "../core/src/index.ts";

export const PEOPLE = ["ammi", "bilal", "hira", "usman", "sana", "hamza"];
const env = new URL("../.env", import.meta.url);
export const phraseFromEnv = () => /^SHOWCASE_PHRASE="?([a-z ]+)"?$/m.exec(readFileSync(env, "utf8"))?.[1];
export const othersOf = (phrase: string, i: number) => {
  const seed = seedFromPhrase(phrase);
  return otherKeys(i === 0 ? seed : sha512(new Uint8Array([...seed, i])));
};
if (process.argv[1]?.endsWith("showcase.ts")) {
  if (!phraseFromEnv()) appendFileSync(env, `\nSHOWCASE_PHRASE="${createRecoveryPhrase()}"\n`);
  const phrase = phraseFromEnv()!;
  const all = Object.fromEntries(["me", ...PEOPLE].map((name, i) => [name, { evm: accountFromPhrase(phrase, i).address, ...otherAddresses(othersOf(phrase, i)) }]));
  writeFileSync(new URL("../app/src/lib/showcase.json", import.meta.url), `${JSON.stringify(all, null, 2)}\n`);
  console.log(`${Object.keys(all).length} wallets written`);
}
