import { getAddress, isAddress, zeroAddress, type Address } from "viem";

export type RiskCode =
  | "INVALID_ADDRESS"
  | "BURN_ADDRESS"
  | "SELF_TRANSFER"
  | "TOKEN_CONTRACT"
  | "LOOKALIKE_ADDRESS"
  | "INSUFFICIENT_BALANCE"
  | "CONTRACT_RECIPIENT"
  | "FIRST_TIME_RECIPIENT"
  | "LARGE_SHARE_OF_BALANCE"
  | "RAPID_TRANSFERS";

export interface RiskFinding {
  code: RiskCode;
  /** block: cannot continue. confirm: needs a deliberate extra step. notice: shown, no extra step. */
  level: "block" | "confirm" | "notice";
}

export interface TransferContext {
  from: Address;
  to: string;
  amount: bigint;
  balance: bigint;
  /** Saved contacts and addresses this user has sent money to. Never addresses that only sent to them. */
  trusted: readonly Address[];
  tokenContracts: readonly Address[];
  recipientIsContract: boolean;
  transfersInLastHour: number;
}

const VISIBLE = 4;

/** Same visible ends, different middle: the pattern used in address poisoning. */
export function looksLike(a: Address, b: Address): boolean {
  const x = a.toLowerCase().slice(2);
  const y = b.toLowerCase().slice(2);
  return x !== y && x.slice(0, VISIBLE) === y.slice(0, VISIBLE) && x.slice(-VISIBLE) === y.slice(-VISIBLE);
}

/** Fixed rules, no AI and no network: the same transfer always gives the same answer. */
export function assessTransfer(t: TransferContext): RiskFinding[] {
  if (!isAddress(t.to)) return [{ code: "INVALID_ADDRESS", level: "block" }]; // includes a wrong checksum
  const to = getAddress(t.to);
  const known = t.trusted.some((a) => getAddress(a) === to);
  const found: RiskFinding[] = [];
  const add = (when: boolean, code: RiskCode, level: RiskFinding["level"]) => {
    if (when) found.push({ code, level });
  };

  add(to === zeroAddress || /^0x0{36}dead$/i.test(to), "BURN_ADDRESS", "block");
  add(to === getAddress(t.from), "SELF_TRANSFER", "block");
  add(t.tokenContracts.some((a) => getAddress(a) === to), "TOKEN_CONTRACT", "block");
  add(!known && t.trusted.some((a) => looksLike(a, to)), "LOOKALIKE_ADDRESS", "block");
  add(t.amount > t.balance, "INSUFFICIENT_BALANCE", "block");
  add(t.recipientIsContract && !known, "CONTRACT_RECIPIENT", "confirm");
  add(t.amount * 2n > t.balance && t.amount <= t.balance, "LARGE_SHARE_OF_BALANCE", "confirm");
  add(t.transfersInLastHour >= 5, "RAPID_TRANSFERS", "confirm");
  add(!known, "FIRST_TIME_RECIPIENT", "notice");
  return found;
}
