/**
 * Live prices. Two free sources, neither of which needs a key, then the last good answer:
 *   1. CoinGecko: coin prices, 24-hour change and exchange rates in one request.
 *   2. Coinbase: used when CoinGecko is down or its free limit is reached.
 */
import type { Coin } from './coins.ts';
export type { Coin };
export interface Quote { usd: number; change: number | null }

/** [name, symbol, decimals, rough rate per dollar]. The rough rate only catches absurd answers. */
export const CURRENCIES = {
  PKR: ['Pakistani rupee', 'Rs ', 0, 280], USD: ['US dollar', '$', 2, 1], AED: ['UAE dirham', 'AED ', 2, 3.67], SAR: ['Saudi riyal', 'SAR ', 2, 3.75],
  GBP: ['British pound', '£', 2, 0.78], EUR: ['Euro', '€', 2, 0.93], INR: ['Indian rupee', '₹', 0, 90], CAD: ['Canadian dollar', 'C$', 2, 1.4],
  AUD: ['Australian dollar', 'A$', 2, 1.5], TRY: ['Turkish lira', '₺', 2, 45], MYR: ['Malaysian ringgit', 'RM ', 2, 4.3], CNY: ['Chinese yuan', 'CN¥', 2, 7],
  BDT: ['Bangladeshi taka', '৳', 0, 122], KWD: ['Kuwaiti dinar', 'KWD ', 3, 0.31],
} as const satisfies Record<string, readonly [string, string, number, number]>;
export type Currency = keyof typeof CURRENCIES;
export const CODES = Object.keys(CURRENCIES) as Currency[];

export interface Prices { fiat: Record<Currency, number>; coins: Record<Coin, Quote>; at: number; source: 'CoinGecko' | 'Coinbase'; /** when every coin last had its own price */ full?: number }

export const IDS: Record<Coin, string> = { usdc: 'usd-coin', usdt: 'tether', eth: 'ethereum', eth1: 'ethereum', btc: 'bitcoin', bnb: 'binancecoin', sol: 'solana', trx: 'tron' };
const ALL = [...new Set(Object.values(IDS))].join(',');
export const GECKO =
  `https://api.coingecko.com/api/v3/simple/price?ids=${ALL}&vs_currencies=${CODES.join(',').toLowerCase()}&include_24hr_change=true&include_last_updated_at=true`;
export const COINBASE = 'https://api.coinbase.com/v2/exchange-rates?currency=USD';

const num = (v: unknown): number => {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) throw new Error('Bad price');
  return n;
};
const change = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** A price that is badly wrong is worse than an old one, so refuse anything implausible. */
function check(p: Prices): Prices {
  if (Math.abs(p.coins.usdc.usd - 1) > 0.1) throw new Error('USDC price is implausible');
  for (const c of CODES) {
    const off = p.fiat[c] / CURRENCIES[c][3];
    if (off < 0.25 || off > 4) throw new Error(`${c} rate is implausible`);
  }
  return p;
}
const eachFiat = (rate: (c: Currency) => number) => Object.fromEntries(CODES.map((c) => [c, rate(c)])) as Record<Currency, number>;

const eachCoin = (quote: (c: Coin) => Quote) => Object.fromEntries((Object.keys(IDS) as Coin[]).map((c) => [c, quote(c)])) as Record<Coin, Quote>;

type Json = Record<string, Record<string, unknown> | undefined>;

export function fromGecko(json: unknown): Prices {
  const j = json as Json;
  const quote = (c: Coin): Quote => ({ usd: num(j[IDS[c]]?.usd), change: change(j[IDS[c]]?.usd_24h_change) });
  const usdc = quote('usdc');
  return check({
    fiat: eachFiat((c) => num(j[IDS.usdc]?.[c.toLowerCase()]) / usdc.usd),
    coins: { ...eachCoin(quote), usdc },
    at: num(j[IDS.usdc]?.last_updated_at) * 1000,
    source: 'CoinGecko',
  });
}

export function fromCoinbase(json: unknown, now: number): Prices {
  const r = (json as { data?: { rates?: Record<string, unknown> } }).data?.rates ?? {};
  // Coinbase does not list every coin. A coin without a price shows none, and cannot be swapped.
  const inverse = (k: string): Quote => ({ usd: r[k] === undefined ? 0 : 1 / num(r[k]), change: null });
  return check({
    fiat: eachFiat((c) => (c === 'USD' ? 1 : num(r[c]))),
    coins: eachCoin((c) => inverse(c === 'eth1' ? 'ETH' : c.toUpperCase())),
    at: now,
    source: 'Coinbase',
  });
}

type Get = (url: string) => Promise<unknown>;

export async function loadPrices(get: Get, now: () => number): Promise<Prices> {
  try {
    return fromGecko(await get(GECKO));
  } catch {
    return fromCoinbase(await get(COINBASE), now());
  }
}

const HOUR = 3_600_000;
/** The backup service lacks some coins. Keep their last known price for a day, and the daily change for an hour, rather than counting them as worthless. */
export function keepKnown(next: Prices, last: Prices | null): Prices {
  if (next.source === 'CoinGecko') return { ...next, full: next.at };
  const full = last?.full ?? (last?.source === 'CoinGecko' ? last.at : 0), age = next.at - full;
  if (!last || age > 24 * HOUR) return next;
  return { ...next, full, coins: eachCoin((c) => ({ usd: next.coins[c].usd || last.coins[c].usd, change: next.coins[c].change ?? (age < HOUR ? last.coins[c].change : null) })) };
}

// --- converter ------------------------------------------------------------------------------
export type Unit = Currency | Coin;
export const isCoin = (u: Unit): u is Coin => u in IDS;
const inDollars = (u: Unit, p: Prices): number => (isCoin(u) ? p.coins[u].usd : 1 / p.fiat[u]);
export const convert = (amount: number, from: Unit, to: Unit, p: Prices): number => (amount * inDollars(from, p)) / inDollars(to, p);

/** Coins need more digits than money does, and small results need more than large ones. */
export function showUnit(n: number, u: Unit): string {
  const digits = isCoin(u) ? (n >= 1000 ? 2 : 6) : n < 1 ? 4 : Math.max(2, CURRENCIES[u][2]);
  const [whole = '0', part] = n.toFixed(digits).split('.');
  const tail = part?.replace(/0+$/, '') ?? '';
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (isCoin(u) ? (tail ? `.${tail}` : '') : part ? `.${part}` : '');
}
