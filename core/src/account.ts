import { generateMnemonic, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { HDKey, hdKeyToAccount, mnemonicToAccount, type HDAccount } from "viem/accounts";

/** A new 12-word phrase from 128 bits of the platform's secure random generator. */
export const createRecoveryPhrase = (): string => generateMnemonic(wordlist, 128);

/** Tidy what a person typed or pasted. */
export const normalizePhrase = (input: string): string =>
  input.normalize("NFKD").trim().toLowerCase().split(/\s+/).join(" ");

export const isValidPhrase = (input: string): boolean => validateMnemonic(normalizePhrase(input), wordlist);

/** Path m/44'/60'/0'/0/index, the one MetaMask uses, so phrases work in both. */
export function accountFromPhrase(phrase: string, index = 0): HDAccount {
  const normalized = normalizePhrase(phrase);
  if (!validateMnemonic(normalized, wordlist)) throw new Error("Invalid recovery phrase");
  return mnemonicToAccount(normalized, { addressIndex: index });
}

/** The same account from a seed that native code has already stretched from the phrase. */
export const accountFromSeed = (seed: Uint8Array, index = 0): HDAccount => hdKeyToAccount(HDKey.fromMasterSeed(seed), { addressIndex: index });
