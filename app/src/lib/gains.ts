import { COIN_IDS, type Coin } from './coins.ts';
import { IDS, type Prices } from './rates.ts';

export type Span = 'day' | 'week';
/** Hourly dollar prices for the last seven days, by CoinGecko name. */
export type Points = Partial<Record<string, number[]>>;
const DAY = 25; // 24 hours need 25 hourly points

export const lineOf = (p: number[] | undefined, span: Span): number[] => (span === 'day' ? (p ?? []).slice(-DAY) : p ?? []);

/** How far a coin's price moved, in percent. Null when that is not known. */
export function moved(c: Coin, span: Span, prices: Prices | null, points: Points): number | null {
  if (span === 'day') return prices?.coins[c].change ?? null;
  const line = points[IDS[c]] ?? [], first = line[0], now = prices?.coins[c].usd;
  return line.length < DAY * 2 || !first || !now ? null : (now / first - 1) * 100;
}

export interface Gain { value: number; gain: number | null; percent: number | null }
/** What something worth `value` dollars now has gained since the start of the span. */
export const gainOf = (value: number, percent: number | null): Gain =>
  ({ value, percent, gain: percent === null || percent <= -100 ? null : value - value / (1 + percent / 100) });

/** The whole wallet's gain. Null if a coin with money in it has no known move, since the sum would be wrong. */
export function totalGain(parts: Gain[]): Gain {
  const value = parts.reduce((a, p) => a + p.value, 0);
  if (!value || parts.some((p) => p.value > 0 && p.gain === null)) return { value, gain: null, percent: null };
  const gain = parts.reduce((a, p) => a + (p.gain ?? 0), 0);
  return { value, gain, percent: (gain / (value - gain)) * 100 };
}

/** What today's coins were worth hour by hour. Empty if any coin held has no price line. */
export function history(amounts: Record<Coin, number>, points: Points, span: Span): number[] {
  const held = COIN_IDS.filter((c) => amounts[c] > 0), lines = held.map((c) => lineOf(points[IDS[c]], span));
  const n = Math.min(...lines.map((l) => l.length));
  if (!held.length || n < 2) return [];
  return Array.from({ length: n }, (_, i) => held.reduce((a, c, k) => a + amounts[c] * lines[k]!.at(i - n)!, 0));
}
