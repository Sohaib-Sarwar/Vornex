import {
  buildClaimLink, cancelTypedData, createClaimKey, createTypedData, escrowAbi, LINK_STATUS, randomNonce, remittanceId, signClaim, transferTypedData,
  type Deployment, type RelayRequest,
} from '@vornex/core';
import * as SecureStore from 'expo-secure-store';
import type { Address, Hex, LocalAccount } from 'viem';
import { CHAIN_ID, readChain, USDC_ADDRESS } from './chain';

export const SITE = process.env.EXPO_PUBLIC_SITE_URL || 'https://vornex-wallet.vercel.app';

export interface Service { live: boolean; escrow: Address | null; ai: boolean }
let service: Service = { live: false, escrow: null, ai: false };
let asked = 0;

async function call<R>(path: string, body?: unknown): Promise<R> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45_000);
  try {
    const res = await fetch(`${SITE}/api/${path}`, {
      method: body ? 'POST' : 'GET', signal: stop.signal,
      headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json()) as R & { error?: string };
    if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
    return json;
  } finally {
    clearTimeout(timer);
  }
}

/** Is the gas-paying server ready? Asked at most once a minute. */
export async function getService(): Promise<Service> {
  if (Date.now() - asked < 60_000) return service;
  try {
    service = await call<Service>('status');
    asked = Date.now();
  } catch {
    service = { live: false, escrow: null, ai: false };
  }
  return service;
}

async function deployment(): Promise<Deployment> {
  const s = await getService();
  if (!s.live || !s.escrow) throw new Error('NOT_LIVE');
  return { chainId: CHAIN_ID, escrow: s.escrow, usdc: USDC_ADDRESS };
}

const relay = async (q: RelayRequest): Promise<Hex> => (await call<{ hash: Hex }>('relay', q)).hash;
const seconds = () => BigInt(Math.floor(Date.now() / 1000));

export async function relayTransfer(account: LocalAccount, to: Address, amount: bigint): Promise<Hex> {
  const t = { from: account.address, to, amount, validBefore: seconds() + 1800n, nonce: randomNonce() };
  const signature = await account.signTypedData(transferTypedData({ chainId: CHAIN_ID, usdc: USDC_ADDRESS }, t));
  return relay({ action: 'transfer', from: t.from, to, amount: amount.toString(), validBefore: t.validBefore.toString(), nonce: t.nonce, signature });
}

/** The link's secret stays in the phone's encrypted storage so the sender can share it again. */
const slot = (id: Hex) => `vornex.link.${id.slice(2)}`;
export const linkFor = async (id: Hex): Promise<string | null> => {
  const secret = await SecureStore.getItemAsync(slot(id));
  return secret ? buildClaimLink(SITE, id, secret as Hex) : null;
};

export async function relayLink(account: LocalAccount, amount: bigint, hours: number): Promise<{ id: Hex; hash: Hex; expiresAt: number }> {
  const d = await deployment();
  const key = createClaimKey();
  const id = remittanceId(account.address, key.address);
  const expiresAt = seconds() + BigInt(hours) * 3600n;
  const terms = { sender: account.address, amount, claimKey: key.address, expiresAt, validBefore: seconds() + 1800n };
  const signature = await account.signTypedData(createTypedData(d, terms));
  await SecureStore.setItemAsync(slot(id), key.secret); // saved first, so a crash cannot lose the link
  const hash = await relay({ action: 'create', sender: terms.sender, amount: amount.toString(), claimKey: key.address, expiresAt: expiresAt.toString(), validBefore: terms.validBefore.toString(), signature });
  return { id, hash, expiresAt: Number(expiresAt) * 1000 };
}

export const relayClaim = async (id: Hex, secret: Hex, recipient: Address): Promise<Hex> =>
  relay({ action: 'claim', id, recipient, signature: await signClaim(await deployment(), secret, id, recipient) });

export const relayCancel = async (account: LocalAccount, id: Hex): Promise<Hex> =>
  relay({ action: 'cancel', id, signature: await account.signTypedData(cancelTypedData(await deployment(), id)) });

export const relayRefund = (id: Hex): Promise<Hex> => relay({ action: 'refund', id });

export interface LinkFacts { sender: Address; amount: bigint; expiresAt: number; status: (typeof LINK_STATUS)[number] }
/** Read from the contract itself, never from our server or from the link. */
export async function readLink(id: Hex): Promise<LinkFacts> {
  const d = await deployment();
  const [sender, expiresAt, status, , amount] = await readChain.readContract({ address: d.escrow, abi: escrowAbi, functionName: 'remittances', args: [id] });
  return { sender, amount, expiresAt: Number(expiresAt) * 1000, status: LINK_STATUS[status] ?? 'none' };
}

export const askModel = (body: unknown) => call<{ text: string }>('assist', body);
