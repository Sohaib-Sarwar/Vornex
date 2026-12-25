/** What a payment needs for the sums. `amount` is in millionths of a dollar. */
export interface Moved { kind: 'in' | 'out' | 'link' | 'swap'; amount: string; at: number; status: string }
export interface Flow { in: number; out: number }

/** Money that failed, was cancelled or came back never left, and a swap stays in the wallet. */
const counts = (t: Moved) => t.kind !== 'swap' && ['complete', 'claimed', 'waiting', 'pending'].includes(t.status);

/** Dollars in and out over some payments. Summed in whole units first, so cents stay exact. */
export function flowOf(txs: Moved[]): Flow {
  let into = 0n, out = 0n;
  for (const t of txs) if (counts(t)) { if (t.kind === 'in') into += BigInt(t.amount); else out += BigInt(t.amount); }
  return { in: Number(into) / 1e6, out: Number(out) / 1e6 };
}

export const swapped = (txs: Moved[]): number => Number(txs.filter((t) => t.kind === 'swap' && t.status === 'complete').reduce((a, t) => a + BigInt(t.amount), 0n)) / 1e6;

/** Payments since the start of the day `days` calendar days ago, today being the first. */
export function lastDays<T extends Moved>(txs: T[], days: number, now = Date.now()): T[] {
  const from = new Date(now); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - days + 1);
  return txs.filter((t) => t.at >= from.getTime());
}
