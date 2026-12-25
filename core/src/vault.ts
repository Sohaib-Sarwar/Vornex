import { gcm } from "@noble/ciphers/aes.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { scryptAsync } from "@noble/hashes/scrypt.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, concatBytes, hexToBytes, randomBytes, utf8ToBytes } from "@noble/hashes/utils.js";

/**
 * The recovery phrase encrypted under a key derived from the PIN.
 *
 * A 6-digit PIN has only a million values, so a key made from the PIN alone could be guessed by
 * anyone who copies the vault. With `BindKey` the key also depends on a secret inside the phone's
 * secure chip: every guess then has to be made on this phone, by this app. If the chip itself is
 * ever broken (it has happened, see Shakevsky et al., USENIX Security 2022), the PIN and scrypt
 * still stand. On the phone the result is stored inside expo-secure-store as a third layer.
 */
export interface Vault {
  v: 1;
  kdf: "scrypt" | "scrypt+chip";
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
/** Also an OWASP setting. Wallets made before version 1.0 used it, so it still opens. */
export const SCRYPT_PHONE: ScryptCost = { N: 2 ** 16, r: 8, p: 2 };
const ALLOWED_COSTS = [SCRYPT_STRONG, SCRYPT_PHONE, SCRYPT_LOW_MEMORY];

export type DeriveKey = (secret: Uint8Array, salt: Uint8Array, cost: ScryptCost) => Promise<Uint8Array>;

/** Answers with a value only this phone's secure chip can compute, for example HMAC under a Keystore key. */
export type BindKey = (key: Uint8Array) => Promise<Uint8Array>;

/** Pure JavaScript. The app can pass a native implementation with the same output. */
export const deriveKeyJs: DeriveKey = (secret, salt, cost) => scryptAsync(secret, salt, { ...cost, dkLen: 32 });

/** Everything that is not secret is still authenticated, so it cannot be edited unnoticed. */
const header = (x: Pick<Vault, "v" | "kdf" | "N" | "r" | "p" | "salt">): Uint8Array =>
  utf8ToBytes(["vornex-vault", x.v, x.kdf, x.N, x.r, x.p, x.salt].join("|"));

async function vaultKey(pin: string, salt: Uint8Array, cost: ScryptCost, deriveKey: DeriveKey, bind?: BindKey): Promise<Uint8Array> {
  const stretched = await deriveKey(utf8ToBytes(pin), salt, cost);
  if (!bind) return stretched;
  const both = concatBytes(stretched, await bind(stretched));
  try {
    return hkdf(sha256, both, salt, utf8ToBytes("vornex-vault-key"), 32);
  } finally {
    stretched.fill(0);
    both.fill(0);
  }
}

export async function sealVault(
  phrase: string,
  pin: string,
  cost: ScryptCost = SCRYPT_STRONG,
  deriveKey: DeriveKey = deriveKeyJs,
  bind?: BindKey,
): Promise<Vault> {
  if (!/^\d{6,12}$/.test(pin)) throw new Error("PIN must be 6 to 12 digits");
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const meta = { v: 1, kdf: bind ? "scrypt+chip" : "scrypt", ...cost, salt: bytesToHex(salt) } as const;
  const key = await vaultKey(pin, salt, cost, deriveKey, bind);
  try {
    const ciphertext = gcm(key, nonce, header(meta)).encrypt(utf8ToBytes(phrase));
    return { ...meta, nonce: bytesToHex(nonce), ciphertext: bytesToHex(ciphertext) };
  } finally {
    key.fill(0);
  }
}

export async function openVault(vault: Vault, pin: string, deriveKey: DeriveKey = deriveKeyJs, bind?: BindKey): Promise<string> {
  // Refuse weakened or memory-exhausting settings before doing any work with them.
  const cost = ALLOWED_COSTS.find((c) => c.N === vault.N && c.r === vault.r && c.p === vault.p);
  if (vault.v !== 1 || !["scrypt", "scrypt+chip"].includes(vault.kdf) || !cost) throw new Error("Unsupported vault");
  const chip = vault.kdf === "scrypt+chip";
  if (chip && !bind) throw new Error("This vault needs the phone it was made on");
  const key = await vaultKey(pin, hexToBytes(vault.salt), cost, deriveKey, chip ? bind : undefined);
  try {
    const plain = gcm(key, hexToBytes(vault.nonce), header(vault)).decrypt(hexToBytes(vault.ciphertext));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error("Wrong PIN or damaged vault");
  } finally {
    key.fill(0);
  }
}
