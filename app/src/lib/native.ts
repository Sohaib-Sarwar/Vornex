import { accountFromPhrase, accountFromSeed, deriveKeyJs, normalizePhrase, type DeriveKey } from '@vornex/core';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { requireOptionalNativeModule } from 'expo';
import type { LocalAccount } from 'viem';

interface Native { scrypt(secret: string, salt: string, n: number, r: number, p: number): Promise<string>; seed(phrase: string): Promise<string> }
/** Missing in Expo Go, where the same work runs in JavaScript and takes minutes instead of a moment. */
const native = requireOptionalNativeModule<Native>('VornexCrypto');

export const deriveKey: DeriveKey = async (secret, salt, c) =>
  native ? hexToBytes(await native.scrypt(bytesToHex(secret), bytesToHex(salt), c.N, c.r, c.p)) : deriveKeyJs(secret, salt, c);

export const openAccount = async (phrase: string): Promise<LocalAccount> =>
  native ? accountFromSeed(hexToBytes(await native.seed(normalizePhrase(phrase)))) : accountFromPhrase(phrase);
