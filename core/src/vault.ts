import { gcm } from "@noble/ciphers/aes.js";
import { scryptAsync } from "@noble/hashes/scrypt.js";
import { bytesToHex, hexToBytes, randomBytes, utf8ToBytes } from "@noble/hashes/utils.js";

/**
 * The recovery phrase encrypted under a key derived from the PIN.
 *
 * A 6-digit PIN has only a million values, so this layer alone cannot resist an attacker who
 * copies the vault. On the phone it must be stored inside expo-secure-store, whose Android
 * Keystore key does not leave the device. Neither layer is meant to be used without the other.
 */
export interface Vault {
  v: 1;
  kdf: "scrypt";
  N: number;
  r: number;
  p: number;
  salt: string;
  nonce: string;
  ciphertext: string;
}

export interface ScryptCost {
  N: number;
  r: number;
  p: number;
}

/** Two of OWASP's equivalent minimum settings. The lighter one needs 16 MiB instead of 128 MiB. */
export const SCRYPT_STRONG: ScryptCost = { N: 2 ** 17, r: 8, p: 1 };
export const SCRYPT_LOW_MEMORY: ScryptCost = { N: 2 ** 14, r: 8, p: 5 };
const ALLOWED_COSTS = [SCRYPT_STRONG, SCRYPT_LOW_MEMORY];

export type DeriveKey = (secret: Uint8Array, salt: Uint8Array, cost: ScryptCost) => Promise<Uint8Array>;

/** Pure JavaScript. The app can pass a native implementation with the same output. */
export const deriveKeyJs: DeriveKey = (secret, salt, cost) => scryptAsync(secret, salt, { ...cost, dkLen: 32 });

/** Everything that is not secret is still authenticated, so it cannot be edited unnoticed. */
const header = (x: Pick<Vault, "v" | "kdf" | "N" | "r" | "p" | "salt">): Uint8Array =>
  utf8ToBytes(["vornex-vault", x.v, x.kdf, x.N, x.r, x.p, x.salt].join("|"));

export async function sealVault(
  phrase: string,
  pin: string,
  cost: ScryptCost = SCRYPT_STRONG,
  deriveKey: DeriveKey = deriveKeyJs,
): Promise<Vault> {
  if (!/^\d{6,12}$/.test(pin)) throw new Error("PIN must be 6 to 12 digits");
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const meta = { v: 1, kdf: "scrypt", ...cost, salt: bytesToHex(salt) } as const;
  const key = await deriveKey(utf8ToBytes(pin), salt, cost);
  try {
    const ciphertext = gcm(key, nonce, header(meta)).encrypt(utf8ToBytes(phrase));
    return { ...meta, nonce: bytesToHex(nonce), ciphertext: bytesToHex(ciphertext) };
  } finally {
    key.fill(0);
  }
}

export async function openVault(vault: Vault, pin: string, deriveKey: DeriveKey = deriveKeyJs): Promise<string> {
  // Refuse weakened or memory-exhausting settings before doing any work with them.
  const cost = ALLOWED_COSTS.find((c) => c.N === vault.N && c.r === vault.r && c.p === vault.p);
  if (vault.v !== 1 || vault.kdf !== "scrypt" || !cost) throw new Error("Unsupported vault");
  const key = await deriveKey(utf8ToBytes(pin), hexToBytes(vault.salt), cost);
  try {
    const plain = gcm(key, hexToBytes(vault.nonce), header(vault)).decrypt(hexToBytes(vault.ciphertext));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error("Wrong PIN or damaged vault");
  } finally {
    key.fill(0);
  }
}
