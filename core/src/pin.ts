/**
 * True for the PINs people pick first: dates, runs, repeats and mirrors.
 *
 * Markert et al. (IEEE S&P 2020) found that short blocklists barely help and that refusing about
 * 10% of all PINs is the best balance. These rules refuse about that share of 6-digit PINs.
 */
export function isEasyPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return false;
  const d = [...pin].map(Number);
  if (new Set(d).size <= 2) return true; // 000000, 121212, 100100
  const step = (d[1]! - d[0]! + 10) % 10;
  if (d.every((x, i) => i === 0 || (x - d[i - 1]! + 10) % 10 === step)) return true; // 123456, 987654, 246802
  const [a, b, c] = [pin.slice(0, 2), pin.slice(2, 4), pin.slice(4)];
  if (pin.slice(0, 3) === pin.slice(3) || pin === [...pin].reverse().join("")) return true; // 123123, 123321
  if (a[0] === a[1] && b[0] === b[1] && c[0] === c[1]) return true; // 112233
  const day = (x: string) => +x >= 1 && +x <= 31, month = (x: string) => +x >= 1 && +x <= 12;
  const year = (x: string) => +x >= 1940 && +x <= 2039;
  return (day(a) && month(b)) || (month(a) && day(b)) || (month(b) && day(c)) // DDMMYY, MMDDYY, YYMMDD
    || (month(a) && year(b + c)) || (year(a + b) && month(c)); // MMYYYY, YYYYMM
}
