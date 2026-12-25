import { accountFromSeed, addressesFromPublic, deriveKeyJs, lazyAccount, normalizePhrase, otherAddresses, otherKeys, seedFromPhrase, SCRYPT_LOW_MEMORY, type BindKey, type DeriveKey, type OtherAddresses, type OtherKeys } from '@vornex/core';
import { gcm } from '@noble/ciphers/aes.js';
import { bytesToHex, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { requireOptionalNativeModule } from 'expo';
import type { LocalAccount } from 'viem';

export type Guard = 'strongbox' | 'tee' | 'software';
export interface Uptime { boot: number; ms: number }
interface Native {
  scrypt(secret: string, salt: string, n: number, r: number, p: number): Promise<string>; /** a private and a public key for each network */ keys(phrase: string): Promise<string[]>;
  bind(data: string, fresh: boolean): Promise<string>; forget(): Promise<void>; guard(): Promise<Guard | 'none'>; uptime(): Promise<Uptime>;
}
/** Missing in Expo Go, where the same work runs in JavaScript and takes minutes instead of a moment. */
const native = requireOptionalNativeModule<Native>('VornexCrypto');

export const deriveKey: DeriveKey = async (secret, salt, c) =>
  native ? hexToBytes(await native.scrypt(bytesToHex(secret), bytesToHex(salt), c.N, c.r, c.p)) : deriveKeyJs(secret, salt, c);

/** Everything the phrase controls: one account for Base, Ethereum and BNB Chain, and one each for the others. */
export interface Opened { account: LocalAccount; keys: OtherKeys; others: OtherAddresses }
export async function openAccount(phrase: string): Promise<Opened> {
  if (native?.keys) {
    const [evm, evmPub, btc, btcPub, tron, tronPub, sol, solPub] = (await native.keys(normalizePhrase(phrase))).map(hexToBytes) as [Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array];
    const { evm: address, ...others } = addressesFromPublic({ evm: evmPub, btc: btcPub, tron: tronPub, sol: solPub });
    return { account: lazyAccount(`0x${bytesToHex(evm)}`, address), keys: { btc, tron, sol }, others };
  }
  const seed = seedFromPhrase(phrase), keys = otherKeys(seed), account = accountFromSeed(seed);
  seed.fill(0);
  return { account, keys, others: otherAddresses(keys) };
}

/** Five lanes: as much work per guess as OWASP asks, and the phone does them on five cores at once. */
export const COST = SCRYPT_LOW_MEMORY;
/** Ties the vault to a key inside this phone's secure hardware. `fresh` makes a new one for a new wallet. */
export const bindKey = (fresh: boolean): BindKey | undefined =>
  native ? async (k) => hexToBytes(await native.bind(bytesToHex(k), fresh)) : undefined;
export const forgetKey = async () => { await native?.forget(); };
export const guard = async (): Promise<Guard | 'none'> => (native ? native.guard() : 'none');
/** A clock that the date setting cannot change. Expo Go has only the ordinary one. */
export const uptime = async (): Promise<Uptime> => (native ? native.uptime() : { boot: 0, ms: Date.now() });

/** Encrypts under a key that only the phone's secure hardware can work out again from the salt. */
export async function closeWithChip(text: string): Promise<string> {
  const salt = randomBytes(32), nonce = randomBytes(12), key = await bindKey(false)!(salt);
  try { return [salt, nonce, gcm(key, nonce, salt).encrypt(utf8ToBytes(text))].map(bytesToHex).join('.'); } finally { key.fill(0); }
}
export async function openWithChip(saved: string): Promise<string> {
  const [salt, nonce, body] = saved.split('.').map(hexToBytes);
  const key = await bindKey(false)!(salt!);
  try { return new TextDecoder().decode(gcm(key, nonce!, salt).decrypt(body!)); } finally { key.fill(0); }
}
