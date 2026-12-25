import { containsSecret, parseSendDraft, type SendDraft } from '@vornex/core';

/** Answers that never need the internet. The first entry whose words appear wins. */
const FACTS: [RegExp, string][] = [
  [/phrase|12 words|seed|backup/i, 'Keep your 12 words on paper. Never share them, not even with Vornex.'],
  [/scam|fake|safe|trust|hack/i, 'Vornex blocks addresses that imitate people you know. If someone is rushing you, call them first.'],
  [/fee|cost|charge|gas/i, 'None. Vornex pays the network cost.'],
  [/cancel|undo|back|refund|wrong/i, 'You can cancel a link until it’s claimed, or take the money back once it expires. Wallet payments can’t be undone.'],
  [/link|claim|no wallet/i, 'Send, choose a person, then “By link”. They open it and claim.'],
  [/swap|exchange|buy|invest/i, 'Tap Swap on Home. I can’t tell you what to buy.'],
  [/rate|rupee|pkr|price/i, 'Live, updated every minute. Tap an asset on Home.'],
  [/real money|test|worth/i, 'These are test dollars. They’re worth nothing.'],
];

export type Reply = { text: string; draft?: SendDraft };

/** Reads “send 20 to Ammi” without any AI. It goes through the same check as a model’s answer. */
export function readLocally(text: string, contacts: readonly string[]): SendDraft | null {
  if (!/\b(send|pay|give|transfer|bhej|bhejo|bhejdo)\b/i.test(text)) return null;
  const amount = /\d+(?:\.\d+)?/.exec(text)?.[0];
  const contact = contacts.find((c) => text.toLowerCase().includes(c.toLowerCase()));
  return amount && contact ? parseSendDraft(text, JSON.stringify({ contact, amount }), contacts) : null;
}

export async function answer(text: string, contacts: readonly string[], ask?: (body: unknown) => Promise<{ text: string }>): Promise<Reply> {
  if (containsSecret(text)) return { text: 'That looks private, so I haven’t read it. Never type your 12 words in a chat.' };
  const local = readLocally(text, contacts);
  if (local) return { text: 'Ready to review.', draft: local };
  const fixed = FACTS.find(([words]) => words.test(text))?.[1];
  if (fixed) return { text: fixed };
  if (ask) {
    try { return { text: (await ask({ text: text.slice(0, 300) })).text }; } catch { /* fall through to the fixed reply */ }
  }
  return { text: 'I can help with payments, links, rates and scams. Try “send 20 to Ammi”.' };
}
