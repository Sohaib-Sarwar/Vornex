import { containsSecret, looksLike, parseSendDraft, type SendDraft } from '@vornex/core';
import { getAddress, isAddress } from 'viem';
import { usd } from './money.ts';
import { convert, CURRENCIES, isCoin, showUnit, type Currency, type Prices, type Unit } from './rates.ts';

type Go = [title: string, path: '/swap' | '/prices' | '/scan' | '/receive' | '/security' | '/send', params?: Record<string, string>];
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
export interface About { people: { name: string; address?: string | null }[]; usdc: bigint; prices: Prices | null; currency: Currency }
export type Ask = (body: { text: string; before: { me: string; ai: string }[] }) => Promise<{ text: string }>;

/** Answers that never need the internet. The first entry whose words appear wins. */
const FACTS: [RegExp, Reply][] = [
  [/phrase|12 words|seed|backup|pin\b/i, { text: 'Keep your 12 words on paper. Never share them or your PIN, not even with Vornex.' }],
  [/scam|fake|safe|trust|hack|fraud|dhok/i, { text: 'If someone is rushing you, stop and call the person yourself. Vornex blocks addresses that imitate people you know.', next: ['Check an address'] }],
  [/fee|cost|charge|gas/i, { text: 'Sending is free. Vornex pays the network cost.' }],
  [/cancel|undo|back|refund|wrong|claimed/i, { text: 'You can cancel a link until it’s claimed. If nobody claims it, take the money back once it expires. Payments to a wallet can’t be undone.' }],
  [/link|claim|no wallet/i, { text: 'Choose a person, an amount, then “By link”. They open the link and claim it. They don’t need a wallet first.', go: ['Send by link', '/send'] }],
  [/swap|exchange|buy|invest/i, { text: 'You can swap dollars, Ether and Bitcoin at the live price. I can’t tell you what to buy.', go: ['Open Swap', '/swap'] }],
  [/receive|my address|get paid|qr/i, { text: 'Show your code, or share your address.', go: ['Show my code', '/receive'] }],
  [/scan/i, { text: 'Point the camera at a wallet, payment or contract code.', go: ['Open the scanner', '/scan'] }],
  [/fingerprint|unlock|lock|secure|security|key/i, { text: 'Your key is encrypted on this phone. Only your PIN or fingerprint opens it.', go: ['See Security', '/security'] }],
  [/real money|test|worth/i, { text: 'These are test dollars. They’re worth nothing.' }],
];

const SEND = /\b(send|pay|give|transfer|bhej|bhejo|bhejdo|bhejna)\b/i;
const NAMES: [RegExp, Unit][] = [
  [/^(btc|bitcoins?)$/, 'btc'], [/^(eth|ethers?|ethereum)$/, 'eth'], [/^(usdc)$/, 'usdc'], [/^(\$|usd|dollars?)$/, 'USD'],
  [/^(pkr|rs|rupees?|rupay|rupaye)$/, 'PKR'], [/^(aed|dirhams?)$/, 'AED'], [/^(sar|riyals?)$/, 'SAR'], [/^(gbp|£|pounds?)$/, 'GBP'], [/^(eur|€|euros?)$/, 'EUR'],
  [/^inr$/, 'INR'], [/^cad$/, 'CAD'], [/^aud$/, 'AUD'], [/^(try|liras?)$/, 'TRY'], [/^(myr|ringgits?)$/, 'MYR'], [/^(cny|yuan)$/, 'CNY'], [/^(bdt|taka)$/, 'BDT'], [/^(kwd|dinars?)$/, 'KWD'],
];
const label = (n: number, u: Unit) => `${showUnit(n, u)} ${isCoin(u) ? u.toUpperCase() : u}`;

/** Reads “50 dollars in rupees” or “price of bitcoin”. The sum is done here, from the live rates. */
export function readConversion(text: string, p: Prices | null, mine: Currency): Reply | null {
  const words = text.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').match(/[$£€]|\d+(?:\.\d+)?|[a-z]+/g) ?? [];
  const units = words.flatMap((w) => NAMES.find(([r]) => r.test(w))?.[1] ?? []).filter((u, i, all) => all.indexOf(u) === i);
  const amount = Number(words.find((w) => /^\d/.test(w)) ?? 1);
  const asked = /\b(rates?|price|convert|kitn[aei]|how much|worth|equals?)\b/i.test(text);
  if (!units.length ? !asked || !/\b(rates?|convert)\b/i.test(text) : units.length < 2 && !asked) return null;
  const from = units[0] ?? 'USD';
  const to = units[1] ?? (from === mine ? 'USD' : mine);
  if (!p) return { text: 'I can’t reach the live rate. Check your internet.' };
  if (from === to) return null;
  return { text: 'At the live rate:', figure: [label(convert(amount, from, to, p), to), label(amount, from)], go: ['Open the converter', '/prices'] };
}

/** Compares one address with the people you know. The address stays on the phone. */
function checkAddress(raw: string, people: About['people']): Reply {
  if (!isAddress(raw)) return { text: 'That address has a mistake in it. Ask for it again.', tone: 'stop' };
  const a = getAddress(raw);
  const known = people.filter((p): p is { name: string; address: string } => !!p.address && isAddress(p.address));
  const same = known.find((p) => getAddress(p.address) === a);
  if (same) return { text: `That’s the address you saved for ${same.name}.`, tone: 'good' };
  const fake = known.find((p) => looksLike(getAddress(p.address), a));
  if (fake) return { text: `Don’t pay it. It only looks like ${fake.name}’s address.`, tone: 'stop' };
  return { text: 'Not one of your people. Call the person and compare it before you pay.', go: ['Send to it', '/send', { to: a }] };
}

/** Reads “send 20 to Ammi” without any AI. It goes through the same check as a model’s answer. */
export function readLocally(text: string, contacts: readonly string[]): SendDraft | null {
  if (!SEND.test(text)) return null;
  const amount = /\d+(?:\.\d+)?/.exec(text)?.[0];
  const contact = contacts.find((c) => text.toLowerCase().includes(c.toLowerCase()));
  return amount && contact ? parseSendDraft(text, JSON.stringify({ contact, amount }), contacts) : null;
}

export async function answer(text: string, me: About, ask?: Ask, before: { me: string; ai: string }[] = []): Promise<Reply> {
  const address = /(?<![0-9a-z])0x[0-9a-f]{40}(?![0-9a-z])/i.exec(text)?.[0];
  if (containsSecret(address ? text.replace(address, '') : text)) return { text: 'That looks private, so I haven’t read it. Never type your 12 words in a chat.', tone: 'stop' };
  if (address) return checkAddress(address, me.people);
  if (/check (an|this) address/i.test(text)) return { text: 'Paste it here. It stays on your phone.' };

  const names = me.people.map((p) => p.name);
  const draft = readLocally(text, names);
  if (draft) return draft.amount > me.usdc ? { text: `You have ${usd(me.usdc)}. Choose a smaller amount.` } : { text: 'Ready. Check it before you send.', draft };
  if (SEND.test(text) && !/\b(how|what|why|can|if)\b|\?/i.test(text)) {
    const amount = /\d+(?:\.\d+)?/.exec(text)?.[0], who = names.find((n) => text.toLowerCase().includes(n.toLowerCase()));
    if (!names.length) return { text: 'Add a person first, or enter an address.', go: ['Open Send', '/send'] };
    return who ? { text: `How much for ${who}?`, next: ['20', '50', '100'].map((a) => `Send ${a} to ${who}`) }
      : { text: 'Who to?', next: names.slice(0, 4).map((n) => `Send ${amount ?? '20'} to ${n}`) };
  }
  if (/\bbalance\b|how much (money )?(do i|have i)|kitn[aei] (paisa|paise|hain|hai)/i.test(text)) {
    const local = me.prices && me.currency !== 'USD' ? label((Number(me.usdc) / 1e6) * me.prices.fiat[me.currency], me.currency) : 'USDC';
    return { text: 'You have:', figure: [usd(me.usdc), local] };
  }
  const sum = readConversion(text, me.prices, me.currency);
  if (sum) return sum;
  const fixed = FACTS.find(([words]) => words.test(text))?.[1];
  if (fixed) return fixed;
  if (ask) {
    try { return { text: (await ask({ text: text.slice(0, 300), before: before.slice(-3) })).text, ai: true }; } catch { /* fall through to the fixed reply */ }
  }
  return { text: 'I can help with payments, rates, links and scams.', next: ['What’s my balance?', 'Dollar rate', 'How do links work?'] };
}
