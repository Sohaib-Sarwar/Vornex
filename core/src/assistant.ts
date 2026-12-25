import { isValidPhrase } from "./account.ts";
import type { RiskFinding } from "./risk.ts";

/**
 * The AI model is treated as untrusted. It sees only what these functions let through, and
 * nothing it returns can move money: a draft still goes through the rules, review and PIN.
 */

/** What the model gets to explain a warning: codes only, no address, name, balance or amount. */
export const explanationRequest = (findings: readonly RiskFinding[], language: "en" | "ur"): string =>
  JSON.stringify({ language, findings: findings.map(({ code, level }) => ({ code, level })) });

/** Refuse to send text that contains a key, an address or a recovery phrase. */
export function containsSecret(text: string): boolean {
  if (/(?:0x)?[0-9a-f]{40,}/i.test(text)) return true;
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  for (const size of [12, 15, 18, 21, 24]) {
    for (let i = 0; i + size <= words.length; i++) {
      if (isValidPhrase(words.slice(i, i + size).join(" "))) return true;
    }
  }
  return false;
}

export interface SendDraft {
  contactName: string;
  amount: bigint;
}

/**
 * Check a model's reading of e.g. "send 20 to Ammi". The name must be a saved contact and both
 * the name and the number must appear in what the user typed, so the model cannot invent either.
 */
export function parseSendDraft(userText: string, modelOutput: string, contacts: readonly string[]): SendDraft | null {
  let data: unknown;
  try {
    data = JSON.parse(modelOutput);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { contact, amount } = data as Record<string, unknown>;
  if (typeof contact !== "string" || typeof amount !== "string") return null;
  if (!/^(0|[1-9]\d{0,8})(\.\d{1,6})?$/.test(amount)) return null;

  const matches = contacts.filter((name) => name.toLowerCase() === contact.toLowerCase());
  if (matches.length !== 1) return null;
  if (!userText.toLowerCase().includes(contact.toLowerCase())) return null;
  const typedNumbers: string[] = userText.match(/\d+(?:\.\d+)?/g) ?? [];
  if (!typedNumbers.includes(amount)) return null;

  const [whole = "0", fraction = ""] = amount.split(".");
  const units = BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
  return units > 0n ? { contactName: matches[0]!, amount: units } : null;
}
