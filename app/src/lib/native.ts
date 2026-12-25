import { accountFromSeed, deriveKeyJs, normalizePhrase, otherAddresses, otherKeys, seedFromPhrase, SCRYPT_LOW_MEMORY, SCRYPT_PHONE, type BindKey, type DeriveKey, type OtherAddresses, type OtherKeys } from '@vornex/core';
import { gcm } from '@noble/ciphers/aes.js';
import { bytesToHex, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { requireOptionalNativeModule } from 'expo';
import type { LocalAccount } from 'viem';

export type Guard = 'strongbox' | 'tee' | 'software';
export interface Uptime { boot: number; ms: number }
interface Native {
  scrypt(secret: string, salt: string, n: number, r: number, p: number): Promise<string>; seed(phrase: string): Promise<string>;
  bind(data: string, fresh: boolean): Promise<string>; forget(): Promise<void>; guard(): Promise<Guard | 'none'>; uptime(): Promise<Uptime>;
}
/** Missing in Expo Go, where the same work runs in JavaScript and takes minutes instead of a moment. */
const native = requireOptionalNativeModule<Native>('VornexCrypto');

export const deriveKey: DeriveKey = async (secret, salt, c) =>
  native ? hexToBytes(await native.scrypt(bytesToHex(secret), bytesToHex(salt), c.N, c.r, c.p)) : deriveKeyJs(secret, salt, c);

/** Everything the phrase controls: one account for Base, Ethereum and BNB Chain, and one each for the others. */
export interface Opened { account: LocalAccount; keys: OtherKeys; others: OtherAddresses }
export async function openAccount(phrase: string): Promise<Opened> {
  const seed = native ? hexToBytes(await native.seed(normalizePhrase(phrase))) : seedFromPhrase(phrase);
  const keys = otherKeys(seed), account = accountFromSeed(seed);
  seed.fill(0);
  return { account, keys, others: otherAddresses(keys) };
}

export const COST = native ? SCRYPT_PHONE : SCRYPT_LOW_MEMORY;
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
