/** Amounts are whole numbers of USDC base units (1 USDC = 1,000,000), never floats. */
export const USDC = 1_000_000n;

export const group = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function usdParts(units: bigint): { whole: string; cents: string } {
  const cents = units / 10_000n;
  return { whole: group((cents / 100n).toString()), cents: (cents % 100n).toString().padStart(2, '0') };
}

export function usd(units: bigint): string {
  const { whole, cents } = usdParts(units);
  return `$${whole}.${cents}`;
}

/** What the keypad shows, as base units. Returns null while it is not a usable amount. */
export function parseAmount(text: string): bigint | null {
  if (!/^\d{1,9}(\.\d{0,2})?$/.test(text)) return null;
  const [whole = '0', fraction = ''] = text.split('.');
  return BigInt(whole) * USDC + BigInt(fraction.padEnd(6, '0'));
}

export function pressKey(current: string, key: string, decimals = 2): string {
  if (key === '<') return current.length > 1 ? current.slice(0, -1) : '0';
  if (key === '.') return current.includes('.') ? current : `${current}.`;
  const next = current === '0' ? key : current + key;
  const [whole = '', part = ''] = next.split('.');
  return whole.length <= 6 && part.length <= decimals ? next : current;
}
