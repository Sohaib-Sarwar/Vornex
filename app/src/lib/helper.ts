import { containsSecret, looksLike, readAddress, type SendDraft } from '@vornex/core';
import type { Address } from 'viem';
import { COIN_IDS, COINS, type Coin } from './coins.ts';
import { flowOf, lastDays, type Moved } from './flow.ts';
import { gainOf, totalGain } from './gains.ts';
import { usd } from './money.ts';
import { convert, isCoin, showUnit, type Currency, type Prices, type Unit } from './rates.ts';
import { fromUnits, worth } from './swap.ts';

type Go = [title: string, path: '/swap' | '/prices' | '/scan' | '/receive' | '/security' | '/send' | '/pay' | '/account' | '/activity' | '/assets' | '/people', params?: Record<string, string>];
export interface Reply {
  text: string;
  draft?: SendDraft;
  /** A figure worked out on the phone, never by the AI. */
  figure?: [big: string, small: string];
  tone?: 'good' | 'stop';
  go?: Go;
  /** Ready-made next messages. */
  next?: string[];
  /** Written by the AI model. */
  ai?: boolean;
}
interface Known { name: string; address?: string | null; others?: Partial<Record<string, string>> }
export interface About { people: Known[]; usdc: bigint; prices: Prices | null; currency: Currency; held?: Record<Coin, bigint>; txs?: (Moved & { name: string })[] }
export type Ask = (body: { text: string; before: { me: string; ai: string }[] }) => Promise<{ text: string }>;

/** Answers that never need the internet. The first entry whose words appear wins. */
const FACTS: [RegExp, Reply][] = [
  [/(change|forg[eo]t|reset|new|lost) .*\bpin\b/i, { text: 'Change your PIN under Security. If you forgot it, your 12 words bring the wallet back.', go: ['Open Security', '/security'] }],
  [/phrase|12 words|twelve words|\bseed\b|back ?up|\bpin\b/i, { text: 'Keep your 12 words on paper. Never share them or your PIN, not even with Vornex.', go: ['Open Security', '/security'] }],
  [/scam|\bfake\b|\bsafe\b|trust|\bhack|fraud|dhok/i, { text: 'If someone is rushing you, stop and call the person yourself. Vornex blocks addresses that imitate people you know.', next: ['Check an address'] }],
  [/\bfees?\b|\bcharges?\b|\bgas\b|cost .*send|send.* cost/i, { text: 'Sending USDC is free. Other coins pay a small fee to their own network.' }],
  [/cancel|undo|refund|wapas|(get|take|money) .*back|wrong (person|address|amount)|unclaimed/i, { text: 'You can cancel a link until it’s claimed. If nobody claims it, take the money back once it expires. Payments to a wallet can’t be undone.', go: ['See your payments', '/activity'] }],
  [/\blinks?\b|\bclaim|no wallet/i, { text: 'If they have no wallet, choose “No wallet yet”. You get a private link, and they claim the money with it. Share it only with them.', go: ['Open Send', '/send'] }],
  [/\bhow\b.*\b(send|pay)\b/i, { text: 'Choose a person, type the amount and approve. It goes over the blockchain, straight to their wallet.', go: ['Open Send', '/send'] }],
  [/\b(swap|exchange|buy|sell|invest)/i, { text: 'You can swap one coin for another at the live price. I can’t tell you what to buy.', go: ['Open Swap', '/swap'] }],
  [/\breceive\b|my (address|qr)|get paid|\bqr\b|deposit/i, { text: 'Choose the coin, then show your code or share your address.', go: ['Show my code', '/receive'] }],
  [/\bscan/i, { text: 'Point the camera at a wallet, payment or contract code.', go: ['Open the scanner', '/scan'] }],
  [/finger ?print|unlock|\block\b|secur|private key|knox/i, { text: 'Your key is encrypted on this phone. Only your PIN or fingerprint opens it.', go: ['See Security', '/security'] }],
  [/dark mode|theme|change .*(currency|name)|settings?\b/i, { text: 'You can change that on your account page.', go: ['Open Account', '/account'] }],
  [/\b(add|save|new) .*(person|people|contact|friend)/i, { text: 'Add people with their address, so Vornex can spot a fake one.', go: ['Open People', '/people'] }],
  [/real money|test (money|dollars|coins|network)|worthless/i, { text: 'These are test coins. They have no real value.' }],
  [/how .*\b(send|pay|transfer)\b/i, { text: 'Tap Send, choose a person and type the amount. Or just tell me here.', go: ['Open Send', '/send'], next: ['Send money'] }],
  [/stable ?coin|what.* usd[ct]\b/i, { text: 'USDC and USDT are coins that aim to stay worth one dollar.' }],
  [/what.* (bitcoin|btc)\b/i, { text: 'Bitcoin is the first cryptocurrency. It has its own network, and its price moves a lot.' }],
  [/what.* (blockchain|network|crypto)/i, { text: 'A blockchain is a public record of payments kept by many computers, so nobody can quietly change it. Vornex works with six of them.' }],
];

const SEND = /\b(send|pay|give|transfer|bhej|bhejo|bhejdo|bhejna|bhej do)\b/i;
/** Questions about the past or how things work are never read as an order to pay. */
const NOT_ORDER = /\b(how|what|why|when|who|did|didn.?t|have i|last|if|cost|fees?)\b/i;
const NAMES: [RegExp, Unit][] = [
  [/^(btc|bitcoins?)$/, 'btc'], [/^(eth|ethers?|ethereum)$/, 'eth'], [/^(usdc)$/, 'usdc'], [/^(usdt|tether)$/, 'usdt'], [/^bnb$/, 'bnb'], [/^(sol|solana)$/, 'sol'], [/^(trx|tron)$/, 'trx'],
  [/^(\$|usd|dollars?|bucks?)$/, 'USD'], [/^(pkr|rs|rupees?|rupay|rupaye|rupe)$/, 'PKR'], [/^(aed|dirhams?)$/, 'AED'], [/^(sar|riyals?)$/, 'SAR'], [/^(gbp|£|pounds?)$/, 'GBP'], [/^(eur|€|euros?)$/, 'EUR'],
  [/^inr$/, 'INR'], [/^cad$/, 'CAD'], [/^aud$/, 'AUD'], [/^(try|liras?)$/, 'TRY'], [/^(myr|ringgits?)$/, 'MYR'], [/^(cny|yuan)$/, 'CNY'], [/^(bdt|taka)$/, 'BDT'], [/^(kwd|dinars?)$/, 'KWD'],
];
const label = (n: number, u: Unit) => `${showUnit(n, u)} ${isCoin(u) ? COINS[u].symbol : u}`;

/** The amounts and the money words in a message: “5k rupees to Hira” gives 5000 and PKR. */
function readMoney(text: string): { numbers: number[]; units: Unit[]; words: number } {
  const plain = text.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d+(?:\.\d+)?)k\b/g, (_, n: string) => String(Number(n) * 1000));
  const words = plain.match(/[$£€]|\d+(?:\.\d+)?|[a-z]+/g) ?? [];
  return {
    numbers: words.filter((w) => /^\d/.test(w)).map(Number), words: words.length,
    units: words.flatMap((w) => NAMES.find(([r]) => r.test(w))?.[1] ?? []).filter((u, i, all) => all.indexOf(u) === i),
  };
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const says = (text: string, name: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(name)}($|[^\\p{L}\\p{N}])`, 'iu').test(text);
/** Saved people named in a message, by full name, or by a first name only one of them has. */
export function named(text: string, names: readonly string[]): string[] {
  const first = (n: string) => n.split(' ')[0]!;
  return names.filter((n) => says(text, n) || (first(n) !== n && says(text, first(n)) && names.filter((x) => first(x).toLowerCase() === first(n).toLowerCase()).length === 1));
}

/** Reads “50 dollars in rupees” or “price of bitcoin”. The sum is done here, from the live rates. */
export function readConversion(text: string, p: Prices | null, mine: Currency): Reply | null {
  const { numbers, units, words } = readMoney(text);
  const asked = /\b(rates?|price|convert|kitn[aei]|how much|worth|equals?)\b/i.test(text) || (units.length === 1 && words <= 2);
  if (!units.length ? !asked || !/\b(rates?|convert)\b/i.test(text) : units.length < 2 && !asked) return null;
  const from = units[0] ?? 'USD', amount = numbers[0] ?? 1;
  const to = units[1] ?? (from === mine ? 'USD' : mine);
  if (!p) return { text: 'I can’t reach the live rate. Check your internet.' };
  if (from === to) return null;
  if ([from, to].some((u) => isCoin(u) && !p.coins[u].usd)) return { text: 'I have no live price for that coin right now.' };
  return { text: 'At the live rate:', figure: [label(convert(amount, from, to, p), to), label(amount, from)], go: ['Open the converter', '/prices'] };
}

/** Compares one address with the people you know. The address stays on the phone. */
function checkAddress(raw: string, people: Known[]): Reply {
  const found = readAddress(raw);
  if (!found) return { text: 'That address has a mistake in it. Ask for it again.', tone: 'stop' };
  const { family, address: a } = found;
  const known = people.flatMap((p) => { const x = family === 'evm' ? p.address : p.others?.[family]; const ok = x && readAddress(x); return ok ? [{ name: p.name, address: ok.address }] : []; });
  const same = known.find((p) => p.address === a);
  if (same) return { text: `That’s the address you saved for ${same.name}.`, tone: 'good' };
  const alike = (x: string) => (family === 'evm' ? looksLike(x as Address, a as Address) : x.slice(0, 4) === a.slice(0, 4) && x.slice(-4) === a.slice(-4));
  const fake = known.find((p) => alike(p.address));
  if (fake) return { text: `Don’t pay it. It only looks like ${fake.name}’s address.`, tone: 'stop' };
  const go: Go = family === 'evm' ? ['Send to it', '/send', { to: a }] : ['Send to it', '/pay', { c: { btc: 'btc', tron: 'usdt', sol: 'sol' }[family], to: a }];
  return { text: 'Not one of your people. Call the person and compare it before you pay.', go };
}

/** Reads “send 20 to Mom”. Only a saved person and an amount in dollars count, both as typed. */
export function readLocally(text: string, contacts: readonly string[]): SendDraft | null {
  const { numbers, units } = readMoney(text), who = named(text, contacts);
  if (!SEND.test(text) || NOT_ORDER.test(text) || numbers.length !== 1 || who.length !== 1 || units.some((u) => u !== 'USD' && u !== 'usdc')) return null;
  const amount = BigInt(Math.round(numbers[0]! * 1e6));
  return amount > 0n && numbers[0]! < 1e9 ? { contactName: who[0]!, amount } : null;
}

const ready = (draft: SendDraft, me: About, text = 'Ready. Check it before you send.'): Reply =>
  (draft.amount > me.usdc ? { text: `You have ${usd(me.usdc)} in USDC. Choose a smaller amount.` } : { text, draft });

function readOrder(text: string, me: About): Reply | null {
  if (!SEND.test(text) || NOT_ORDER.test(text)) return null;
  const names = me.people.map((p) => p.name), { numbers, units } = readMoney(text), who = named(text, names), amount = numbers[0], unit = units[0];
  if (!names.length) return { text: 'Add a person first, or enter an address.', go: ['Open Send', '/send'] };
  const said = amount ? (unit && unit !== 'USD' && unit !== 'usdc' ? label(amount, unit) : String(amount)) : '20';
  if (who.length > 1) return { text: 'One payment at a time. Who’s first?', next: who.map((n) => `Send ${said} to ${n}`) };
  if (unit && isCoin(unit) && unit !== 'usdc') {
    const person = me.people.find((p) => p.name === who[0]), to = person && (COINS[unit].net === 'base' ? person.address : { bnb: person.address, eth: person.address, tron: person.others?.tron, sol: person.others?.sol, btc: person.others?.btc }[COINS[unit].net]);
    return { text: `Set the amount${amount ? ` to ${showUnit(amount, unit)}` : ''} on the next screen.`, go: [`Send ${COINS[unit].symbol}${who[0] ? ` to ${who[0]}` : ''}`, '/pay', { c: unit, ...(to ? { to } : {}) }] };
  }
  if (!who.length) return { text: 'Who to?', next: names.slice(0, 4).map((n) => `Send ${said} to ${n}`) };
  if (!amount) return { text: `How much for ${who[0]}?`, next: ['20', '50', '100'].map((a) => `Send ${a} to ${who[0]}`) };
  if (numbers.length > 1) return { text: `Which amount for ${who[0]}?`, next: numbers.slice(0, 3).map((a) => `Send ${a} to ${who[0]}`) };
  if (unit && !isCoin(unit) && unit !== 'USD') { // “5000 rupees” is sent as what it is worth in USDC
    if (!me.prices) return { text: 'I can’t reach the live rate. Check your internet.' };
    const cents = Math.floor(convert(amount, unit, 'usdc', me.prices) * 100);
    if (cents < 1) return { text: 'That’s less than one cent. Choose a larger amount.' };
    return ready({ contactName: who[0]!, amount: BigInt(cents) * 10_000n }, me, `${label(amount, unit)} is about ${usd(BigInt(cents) * 10_000n)}. Check it before you send.`);
  }
  const draft = readLocally(text, names);
  return draft && ready(draft, me);
}

const money = (n: number) => usd(BigInt(Math.round(Math.abs(n) * 1e6)));
/** Answers about this wallet, worked out on the phone. */
function readMine(text: string, me: About): Reply | null {
  const { units } = readMoney(text), held = me.held ?? ({ ...Object.fromEntries(COIN_IDS.map((c) => [c, 0n])), usdc: me.usdc } as Record<Coin, bigint>);
  const day = me.prices && totalGain(COIN_IDS.map((c) => gainOf(worth(held[c], c, me.prices!), me.prices!.coins[c].change)));
  if (/\b(profit|gains?|loss(es)?|up or down|my (coins|assets) doing)\b/i.test(text)) {
    return day && day.gain !== null ? { text: 'Since yesterday:', figure: [`${day.gain < 0 ? '−' : '+'}${money(day.gain)}`, `${Math.abs(day.percent!).toFixed(2)}% ${day.gain < 0 ? 'down' : 'up'}`], go: ['See your assets', '/assets'] } : { text: 'I can’t work that out without live prices. Try again soon.', go: ['See your assets', '/assets'] };
  }
  if (/\b(balance|net worth|portfolio)\b|\bhow much\b.*\b(do i have|have i got|i have|do i own)\b|kitn[aei] (paisa|paise|hain|hai)/i.test(text)) {
    const coin = units.find(isCoin);
    if (coin) {
      const same = COIN_IDS.filter((c) => COINS[c].symbol === COINS[coin].symbol), sum = same.reduce((a, c) => a + held[c], 0n);
      return { text: 'You have:', figure: [`${fromUnits(sum, coin)} ${COINS[coin].symbol}`, me.prices?.coins[coin].usd ? money(worth(sum, coin, me.prices)) : COINS[coin].name], go: ['See your assets', '/assets'] };
    }
    if (!me.prices) return { text: 'Live prices aren’t loading, so this is your USDC only:', figure: [usd(me.usdc), 'USDC'] };
    const total = COIN_IDS.reduce((a, c) => a + worth(held[c], c, me.prices!), 0);
    return { text: 'All your coins together:', figure: [money(total), me.currency === 'USD' ? 'at live prices' : label(total * me.prices.fiat[me.currency], me.currency)], go: ['See your assets', '/assets'] };
  }
  const past = /\b(sent|spent|spend|paid|received|got|get)\b|\bdid i (send|pay|receive|get)\b|\b(transactions?|payments?|history)\b/i.test(text);
  if (me.txs && past && /\b(how much|when|last|latest|recent|did|who|show|list|total|today|this week|this month|my)\b/i.test(text)) {
    const who = named(text, [...new Set(me.txs.map((t) => t.name))])[0], into = /\b(received?|got|get)\b|\b(sent|paid|gave) me\b/i.test(text), out = !into && /\b(sent|spent|spend|paid|send|pay)\b/i.test(text);
    const mine = me.txs.filter((t) => t.kind !== 'swap' && !['failed', 'cancelled', 'returned'].includes(t.status) && (!who || t.name === who) && (into ? t.kind === 'in' : out ? t.kind !== 'in' : true));
    const go: Go = ['See your payments', '/activity'];
    if (/\b(how much|total)\b/i.test(text)) {
      const [days, span] = /today/i.test(text) ? [1, 'today'] : /month|30/i.test(text) ? [30, 'in 30 days'] : [7, 'in 7 days'];
      const f = flowOf(lastDays(mine, days as number)), way = into ? 'Received' : 'Sent';
      return { text: 'From your payments:', figure: [money(into ? f.in : f.out), `${way}${who ? ` ${into ? 'from' : 'to'} ${who}` : ''} ${span}`], go };
    }
    const t = [...mine].sort((a, b) => b.at - a.at)[0];
    if (!t) return { text: who ? `No payments like that with ${who}.` : 'No payments like that yet.', go };
    return { text: 'The latest one:', figure: [`${t.kind === 'in' ? '+' : '−'}${usd(BigInt(t.amount))}`, `${t.kind === 'in' ? 'From' : 'To'} ${t.name}, ${new Date(t.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`], go };
  }
  return null;
}

export async function answer(text: string, me: About, ask?: Ask, before: { me: string; ai: string }[] = []): Promise<Reply> {
  const long = text.match(/[0-9a-z]{25,}/gi) ?? [], address = long.find((w) => readAddress(w)) ?? (long.length === 1 && /^0x[0-9a-f]{30,45}$/i.test(long[0]!) ? long[0] : undefined);
  const rest = address ? text.replace(address, '') : text;
  // Anything else that long could be a private key, so it is not read and never sent anywhere.
  if (containsSecret(rest) || long.some((w) => w !== address)) return { text: 'That looks private, so I haven’t read it. Never type your 12 words or a key in a chat.', tone: 'stop' };
  if (address) return checkAddress(address, me.people);
  if (/check (an|this) address/i.test(text)) return { text: 'Paste it here. It stays on your phone.' };
  if (/^\W*(hi+|hello|hey|salam|assalam\w*|aoa)\b[^?]{0,20}$/i.test(text)) return { text: 'Hi. What do you need?', next: ['Send money', 'What’s my balance?', 'Dollar rate'] };
  if (/^\W*(thanks?( you)?|shukriya|ok(ay)?|great)\W*$/i.test(text)) return { text: 'Any time.' };

  const order = readOrder(text, me);
  if (order) return order;
  const { units, numbers } = readMoney(text);
  if (/\bswap\b|\bexchange\b/i.test(text) && units.length && isCoin(units[0]!)) {
    const [from, to] = units, sum = to && numbers.length && me.prices ? readConversion(text, me.prices, me.currency) : null;
    return { text: sum?.figure ? 'About this much, before the 0.3% pool fee:' : 'You’ll see the exact price before you agree.', ...(sum?.figure && { figure: sum.figure }), go: ['Open Swap', '/swap', { from: from as string, ...(to && isCoin(to) ? { to } : {}) }] };
  }
  const own = readMine(text, me) ?? readConversion(text, me.prices, me.currency);
  if (own) return own;
  const fixed = FACTS.find(([words]) => words.test(text))?.[1];
  if (fixed) return fixed;
  if (ask) {
    try { return { text: (await ask({ text: text.slice(0, 300), before: before.slice(-3) })).text, ai: true }; } catch { /* fall through to the fixed reply */ }
    return { text: 'I can’t reach the AI right now. I can still do these:', next: ['What’s my balance?', 'Dollar rate', 'How do I send money?'] };
  }
  return { text: 'I can help with payments, balances, rates and scams.', next: ['What’s my balance?', 'Dollar rate', 'How do I send money?'] };
}
