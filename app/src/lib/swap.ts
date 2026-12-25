import { COINS } from './coins.ts';
import type { Coin, Prices } from './rates';

export { COINS };

/** What a person types, as whole base units. Null while it is not a usable amount. */
export function toUnits(text: string, coin: Coin): bigint | null {
  const { decimals, show } = COINS[coin];
  const m = /^(\d{1,9})(?:\.(\d*))?$/.exec(text);
  if (!m || (m[2]?.length ?? 0) > show) return null;
  return BigInt(m[1]!) * 10n ** BigInt(decimals) + BigInt((m[2] ?? '').padEnd(decimals, '0') || '0');
}

/** Rounded down, so the app never shows more than there is. */
export function fromUnits(units: bigint, coin: Coin): string {
  const { decimals, show } = COINS[coin];
  const base = 10n ** BigInt(decimals);
  const part = (units % base).toString().padStart(decimals, '0').slice(0, show);
  const whole = (units / base).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return COINS[coin].show === 2 && COINS[coin].kind !== 'Main coin' ? `${whole}.${part}` : part.replace(/0+$/, '') ? `${whole}.${part.replace(/0+$/, '')}` : whole;
}

const micro = (n: number) => BigInt(Math.round(n * 1e6));
export const worth = (units: bigint, coin: Coin, p: Prices): number => (Number(units) / 10 ** COINS[coin].decimals) * p.coins[coin].usd;

/** Live market price, less the same 0.3% that the Uniswap pool charges. Used by the demo. */
export function marketQuote(from: Coin, to: Coin, amount: bigint, p: Prices): bigint {
  if (!p.coins[from].usd || !p.coins[to].usd) throw new Error('NO_PRICE');
  const top = amount * micro(p.coins[from].usd) * 10n ** BigInt(COINS[to].decimals) * 997n;
  return top / (micro(p.coins[to].usd) * 10n ** BigInt(COINS[from].decimals) * 1000n);
}

/** The least the person accepts if the price moves before the swap lands: 1% below the quote. */
export const minimumOut = (quote: bigint): bigint => (quote * 99n) / 100n;
