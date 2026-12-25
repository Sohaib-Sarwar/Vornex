import { generateMnemonic, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { HDKey, hdKeyToAccount, mnemonicToAccount, privateKeyToAccount, toAccount, type HDAccount, type LocalAccount } from "viem/accounts";
import type { Address, Hex } from "viem";

/** A new 12-word phrase from 128 bits of the platform's secure random generator. */
export const createRecoveryPhrase = (): string => generateMnemonic(wordlist, 128);

/** Tidy what a person typed or pasted. */
export const normalizePhrase = (input: string): string =>
  input.normalize("NFKD").trim().toLowerCase().split(/\s+/).join(" ");

export const isValidPhrase = (input: string): boolean => validateMnemonic(normalizePhrase(input), wordlist);

/** Recovery phrases use only these 2,048 words. */
export const isPhraseWord = (word: string): boolean => wordlist.includes(word);
export const phraseWords = (start: string, most = 4): string[] => (start ? wordlist.filter((w) => w.startsWith(start)).slice(0, most) : []);

/** Path m/44'/60'/0'/0/index, the one MetaMask uses, so phrases work in both. */
export function accountFromPhrase(phrase: string, index = 0): HDAccount {
  const normalized = normalizePhrase(phrase);
  if (!validateMnemonic(normalized, wordlist)) throw new Error("Invalid recovery phrase");
  return mnemonicToAccount(normalized, { addressIndex: index });
}

/** The same account from a seed that native code has already stretched from the phrase. */
export const accountFromSeed = (seed: Uint8Array, index = 0): HDAccount => hdKeyToAccount(HDKey.fromMasterSeed(seed), { addressIndex: index });

/** An account whose address is already known. The slow curve setup waits until something is signed. */
export function lazyAccount(key: Hex, address: Address): LocalAccount {
  let made: ReturnType<typeof privateKeyToAccount> | undefined;
  const real = () => {
    made ??= privateKeyToAccount(key);
    if (made.address !== address) throw new Error("Key and address do not match");
    return made;
  };
  return toAccount({
    address,
    sign: (x) => real().sign(x), signMessage: (x) => real().signMessage(x), signAuthorization: (x) => real().signAuthorization(x),
    signTransaction: (x, options) => real().signTransaction(x, options), signTypedData: (x) => real().signTypedData(x),
  });
}
