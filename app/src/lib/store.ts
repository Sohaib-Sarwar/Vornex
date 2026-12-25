import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  assessTransfer, openVault, sealVault, type RiskFinding, type Vault,
} from '@vornex/core';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import type { Address, Hex, LocalAccount } from 'viem';
import { isContract, loadBalances, loadTransfers, sendUsdc, USDC_ADDRESS, waitFor } from './chain';
import { bindKey, COST, deriveKey, forgetKey, openAccount, uptime } from './native';
import { dropQuick, quickReady, readQuick, saveQuick } from './quick';
import type { Coin, Currency, Prices } from './rates';
import { COINS, fromUnits, marketQuote } from './swap';
import { poolQuote, poolSwap } from './uniswap';
import { getService, readLink, relayCancel, relayClaim, relayLink, relayRefund, relayTransfer } from './relay';
import { DEMO_BALANCE, DEMO_BTC, DEMO_ETH, DEMO_ME, demoPeople, demoTxs } from './demo';

export interface Person { id: string; name: string; photo?: string; address: Address | null }
export interface Tx {
  id: string;
  kind: 'in' | 'out' | 'link' | 'swap';
  /** Swaps only: what was paid and received, ready to show. */
  pay?: string;
  get?: string;
  personId?: string;
  name: string;
  address?: Address;
  amount: string;
  at: number;
  status: 'pending' | 'complete' | 'failed' | 'waiting' | 'claimed' | 'cancelled' | 'returned';
  expiresAt?: number;
  hash?: Hex;
  /** Links only: the transaction that cancelled or returned the money. */
  endHash?: Hex;
}
export interface State {
  ready: boolean;
  mode: 'none' | 'demo' | 'wallet';
  locked: boolean;
  address: Address;
  usdc: string;
  eth: string;
  btc: string;
  currency: Currency;
  /** Fingerprint unlock is on. */
  quick: boolean;
  people: Person[];
  txs: Tx[];
  backedUp: boolean;
  loadError: boolean;
}

const STATE = 'vornex.state';
const VAULT = 'vornex.vault';
const TRIES = 'vornex.tries';
const empty: State = {
  ready: false, mode: 'none', locked: false, address: DEMO_ME, usdc: '0', eth: '0', btc: '0', currency: 'PKR', quick: false, people: [], txs: [], backedUp: false, loadError: false,
};

let state = empty;
const listeners = new Set<() => void>();
/** The unlocked key lives only here, in memory. Locking the app drops it. */
let account: LocalAccount | null = null;

function set(patch: Partial<State>, save = true) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  if (save) {
    const { ready, locked, loadError, ...kept } = state;
    void AsyncStorage.setItem(STATE, JSON.stringify(kept));
  }
}
export const getState = () => state;
export const useStore = (): State =>
  useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getState);

export async function start() {
  try {
    const saved = await AsyncStorage.getItem(STATE);
    const kept = saved ? (JSON.parse(saved) as Partial<State>) : {};
    set({ ...kept, ready: true, locked: kept.mode === 'wallet' }, false);
  } catch {
    set({ ready: true }, false);
  }
}

export const startDemo = () =>
  set({ mode: 'demo', locked: false, address: DEMO_ME, usdc: DEMO_BALANCE.toString(), eth: DEMO_ETH.toString(), btc: DEMO_BTC.toString(), quick: false, people: demoPeople(), txs: demoTxs(Date.now()), backedUp: true });

// --- wallet ---------------------------------------------------------------------------------

export async function saveWallet(phrase: string, pin: string, backedUp: boolean) {
  const next = await openAccount(phrase);
  const vault = await sealVault(phrase, pin, COST, deriveKey, bindKey(true));
  await SecureStore.setItemAsync(VAULT, JSON.stringify(vault));
  await SecureStore.deleteItemAsync(TRIES);
  // Offered once here. Turning it down is fine: it stays available under Security.
  const quick = (await quickReady().catch(() => false)) && (await saveQuick(phrase).then(() => true, () => false));
  account = next;
  set({ ...empty, currency: state.currency, ready: true, mode: 'wallet', address: next.address, backedUp, quick });
  void refresh();
}

/** `end` counts on the phone's own running clock, so changing the date does not shorten a wait. */
interface Tries { wrong: number; boot: number; end: number }
const readTries = async (): Promise<Tries> =>
  JSON.parse((await SecureStore.getItemAsync(TRIES)) ?? '{"wrong":0,"boot":0,"end":0}') as Tries;
const saveTries = (t: Tries) => SecureStore.setItemAsync(TRIES, JSON.stringify(t));

/** How long to wait after a wrong PIN: nothing for four, then 30 seconds, doubling each time. */
export const delayAfter = (wrong: number): number => (wrong < 5 ? 0 : 30_000 * 2 ** Math.min(wrong - 5, 10));

export type Unlock = { ok: true; phrase: string } | { ok: false; wrong: number; until: number };

export async function checkPin(pin: string): Promise<Unlock> {
  const tries = await readTries(), clock = await uptime();
  if (tries.end && tries.boot !== clock.boot) { // the phone was restarted during a wait: the wait starts again
    tries.boot = clock.boot; tries.end = clock.ms + delayAfter(tries.wrong);
    await saveTries(tries);
  }
  if (tries.end > clock.ms) return { ok: false, wrong: tries.wrong, until: Date.now() + tries.end - clock.ms };
  const raw = await SecureStore.getItemAsync(VAULT);
  if (!raw) throw new Error('No wallet on this phone');
  // Count the attempt before checking it, so closing the app cannot win a free guess.
  const wrong = tries.wrong + 1;
  const pause = delayAfter(wrong);
  await saveTries({ wrong, boot: clock.boot, end: pause && clock.ms + pause });
  try {
    const phrase = await openVault(JSON.parse(raw) as Vault, pin, deriveKey, bindKey(false));
    await SecureStore.deleteItemAsync(TRIES);
    return { ok: true, phrase };
  } catch (e) {
    if (!/Wrong PIN/.test(String(e))) throw e; // the chip's key is gone: only the phrase helps now
    return { ok: false, wrong, until: pause && Date.now() + pause };
  }
}

export async function unlock(pin: string): Promise<Unlock> {
  const result = await checkPin(pin);
  if (result.ok) {
    account = await openAccount(result.phrase);
    set({ locked: false }, false);
    void refresh();
  }
  return result;
}

/** Turns fingerprint unlock on. Needs the PIN, because the phrase is not kept in memory. */
export async function enableQuick(pin: string): Promise<Unlock> {
  const result = await checkPin(pin);
  if (result.ok) {
    await saveQuick(result.phrase);
    set({ quick: true });
  }
  return result;
}
export async function disableQuick() {
  await dropQuick();
  set({ quick: false });
}

export async function unlockQuick(): Promise<'open' | 'no' | 'gone'> {
  let phrase: string | null;
  try { phrase = await readQuick(); } catch { return 'no'; } // cancelled, or not recognised
  if (!phrase) { // Android deletes the key when the phone's fingerprints change
    await disableQuick();
    return 'gone';
  }
  account = await openAccount(phrase);
  await SecureStore.deleteItemAsync(TRIES);
  set({ locked: false }, false);
  void refresh();
  return 'open';
}

export function lock() {
  if (state.mode !== 'wallet') return;
  account = null;
  set({ locked: true }, false);
}

export async function erase() {
  account = null;
  await SecureStore.deleteItemAsync(VAULT);
  await SecureStore.deleteItemAsync(TRIES);
  await dropQuick().catch(() => {});
  await forgetKey().catch(() => {});
  set({ ...empty, currency: state.currency, ready: true });
}

export async function refresh() {
  if (state.mode !== 'wallet') return;
  const { address } = state;
  try {
    const [money, chain] = await Promise.all([loadBalances(address), loadTransfers(address)]);
    if (state.address !== address) return;
    const known = new Set(chain.map((c) => c.hash));
    const fromChain: Tx[] = chain.map((c) => {
      const out = c.from === address;
      const other = out ? c.to : c.from;
      const person = state.people.find((p) => p.address === other);
      return { id: c.hash, kind: out ? 'out' : 'in', personId: person?.id, name: person?.name ?? short(other), address: other, amount: c.amount.toString(), at: c.at, status: 'complete', hash: c.hash };
    });
    // A link is one entry of ours, so its own token movements are not listed a second time.
    const links = state.txs.filter((t) => t.kind === 'link' || t.kind === 'swap');
    const linkHashes = new Set(links.flatMap((t) => [t.hash, t.endHash]));
    const local = state.txs.filter((t) => t.kind === 'link' || t.kind === 'swap' || (t.status !== 'complete' && !(t.hash && known.has(t.hash))));
    set({ usdc: money.usdc.toString(), eth: money.eth.toString(), loadError: false, txs: [...local, ...fromChain.filter((t) => !linkHashes.has(t.hash))].sort((a, b) => b.at - a.at) });
    if (links.some((t) => t.status === 'waiting')) await updateLinks().catch(() => {});
  } catch {
    set({ loadError: true }, false);
  }
}

// --- people -----------------------------------------------------------------------------------

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const personById = (id?: string) => state.people.find((p) => p.id === id);

export function addPerson(name: string, address: Address | null): Person {
  const person: Person = { id: `p${Date.now()}`, name: name.trim(), address };
  set({ people: [...state.people, person] });
  return person;
}
export const removePerson = (id: string) => set({ people: state.people.filter((p) => p.id !== id) });

// --- payments ---------------------------------------------------------------------------------

export async function checkTransfer(to: string, amount: bigint): Promise<RiskFinding[]> {
  const sent = state.txs.filter((t) => t.kind === 'out' && t.address).map((t) => t.address!);
  const saved = state.people.flatMap((p) => (p.address ? [p.address] : []));
  const contract = /^0x[0-9a-f]{40}$/i.test(to) ? await isContract(to as Address).catch(() => false) : false;
  return assessTransfer({
    from: state.address, to, amount, balance: BigInt(state.usdc),
    trusted: [...saved, ...sent], tokenContracts: [USDC_ADDRESS], recipientIsContract: contract,
    transfersInLastHour: state.txs.filter((t) => t.kind !== 'in' && Date.now() - t.at < 3_600_000).length,
  });
}

const patchTx = (id: string, patch: Partial<Tx>) => set({ txs: state.txs.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

/** Sends to an address. In the demo nothing leaves the phone. */
export async function sendDirect(to: Address, amount: bigint, person?: Person): Promise<string> {
  const base = { kind: 'out' as const, personId: person?.id, name: person?.name ?? short(to), address: to, amount: amount.toString(), at: Date.now() };
  if (state.mode === 'demo') {
    const id = `t${Date.now()}`;
    set({ usdc: (BigInt(state.usdc) - amount).toString(), txs: [{ ...base, id, status: 'pending' }, ...state.txs] });
    setTimeout(() => patchTx(id, { status: 'complete' }), 2500);
    return id;
  }
  if (!account) throw new Error('LOCKED');
  // Vornex pays the gas when its server is up. If not, a wallet with its own test ETH still works.
  const service = await getService();
  if (!service.live && BigInt(state.eth) === 0n) throw new Error('NO_GAS');
  const hash = service.live ? await relayTransfer(account, to, amount) : await sendUsdc(account, to, amount);
  set({ txs: [{ ...base, id: hash, hash, status: 'pending' }, ...state.txs] });
  void waitFor(hash).then((ok) => { patchTx(hash, { status: ok ? 'complete' : 'failed' }); void refresh(); }, () => {});
  return hash;
}

/** Locks money in the contract behind a one-time link. In the demo it only changes numbers on this phone. */
export async function sendLink(amount: bigint, hours: number, person?: Person): Promise<string> {
  const base = { kind: 'link' as const, personId: person?.id, name: person?.name ?? 'anyone with the link', amount: amount.toString(), at: Date.now() };
  if (state.mode === 'demo') {
    const id = `t${Date.now()}`;
    set({ usdc: (BigInt(state.usdc) - amount).toString(), txs: [{ ...base, id, status: 'waiting', expiresAt: Date.now() + hours * 3_600_000 }, ...state.txs] });
    return id;
  }
  if (!account) throw new Error('LOCKED');
  const made = await relayLink(account, amount, hours);
  set({ txs: [{ ...base, id: made.id, hash: made.hash, status: 'waiting', expiresAt: made.expiresAt }, ...state.txs] });
  void waitFor(made.hash).then((ok) => { if (!ok) patchTx(made.id, { status: 'failed' }); void refresh(); }, () => {});
  return made.id;
}

/** Cancel, or bring back money whose time has run out. `claimed` exists only to act out a claim in the demo. */
export async function settleLink(id: string, how: 'claimed' | 'cancelled' | 'returned') {
  const tx = state.txs.find((t) => t.id === id);
  if (!tx || tx.status !== 'waiting') return;
  if (state.mode === 'demo') {
    if (how !== 'claimed') set({ usdc: (BigInt(state.usdc) + BigInt(tx.amount)).toString() });
    return patchTx(id, { status: how });
  }
  if (!account) throw new Error('LOCKED');
  const hash = how === 'cancelled' ? await relayCancel(account, id as Hex) : await relayRefund(id as Hex);
  if (!(await waitFor(hash))) throw new Error('FAILED');
  patchTx(id, { status: how, endHash: hash });
  void refresh();
}

export async function claimLink(id: Hex, secret: Hex): Promise<Hex> {
  const hash = await relayClaim(id, secret, state.address);
  if (!(await waitFor(hash))) throw new Error('FAILED');
  void refresh();
  return hash;
}

/** Ask the contract what happened to links that are still open. */
async function updateLinks() {
  for (const t of state.txs.filter((x) => x.kind === 'link' && x.status === 'waiting')) {
    const now = await readLink(t.id as Hex);
    if (now.status === 'claimed' || now.status === 'returned') patchTx(t.id, { status: now.status });
  }
}

// --- currency and swaps -----------------------------------------------------------------------

export const setCurrency = (currency: Currency) => set({ currency });
export const balanceOf = (s: State, c: Coin): bigint => BigInt(s[c]);

/** The demo trades at the live market price. A real wallet gets the price of the real pool. */
export async function quoteSwap(from: Coin, to: Coin, amount: bigint, prices: Prices | null): Promise<bigint> {
  if (state.mode === 'demo') {
    if (!prices) throw new Error('NO_PRICE');
    return marketQuote(from, to, amount, prices);
  }
  if (from === 'btc') throw new Error('NO_PRICE');
  return poolQuote(from, amount);
}

export async function swap(from: Coin, to: Coin, amount: bigint, quote: bigint): Promise<string> {
  const text = (units: bigint, c: Coin) => `${fromUnits(units, c)} ${COINS[c].symbol}`;
  const usdc = from === 'usdc' ? amount : to === 'usdc' ? quote : 0n;
  const base = { kind: 'swap' as const, name: `${COINS[from].symbol} to ${COINS[to].symbol}`, amount: usdc.toString(), pay: text(amount, from), get: text(quote, to), at: Date.now() };
  if (state.mode === 'demo') {
    const id = `t${Date.now()}`;
    set({ [from]: (BigInt(state[from]) - amount).toString(), [to]: (BigInt(state[to]) + quote).toString(), txs: [{ ...base, id, status: 'complete' }, ...state.txs] });
    return id;
  }
  if (!account) throw new Error('LOCKED');
  if (BigInt(state.eth) === 0n) throw new Error('SWAP_GAS');
  const hash = await poolSwap(account, from as 'usdc' | 'eth', amount, quote);
  set({ txs: [{ ...base, id: hash, hash, status: 'pending' }, ...state.txs] });
  void waitFor(hash).then((ok) => { patchTx(hash, { status: ok ? 'complete' : 'failed' }); void refresh(); }, () => {});
  return hash;
}
