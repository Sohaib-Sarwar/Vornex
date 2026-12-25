import { base64 } from '@scure/base';
import { bitcoinPayment, signTron, solanaPayment, trc20Call, TRON_FEE_LIMIT, type OtherAddresses, type OtherKeys } from '@vornex/core';
import { createPublicClient, createWalletClient, defineChain, formatEther, http, type Address, type LocalAccount } from 'viem';
import { COINS, type Coin } from './coins';
import { getJson, postJson } from './http';
import { RPC } from './chain';

const evm = (id: number, name: string, symbol: string, url: string) => {
  const chain = defineChain({ id, name, nativeCurrency: { name: symbol, symbol, decimals: 18 }, rpcUrls: { default: { http: [url] } }, testnet: true });
  const transport = http(url, { timeout: 12_000 });
  return { read: createPublicClient({ chain, transport }), sign: (account: LocalAccount) => createWalletClient({ account, chain, transport }) };
};
/** Public test networks. None of these addresses can move real money. */
const EVM = {
  eth: evm(84532, 'Base Sepolia', 'ETH', RPC),
  eth1: evm(11155111, 'Sepolia', 'ETH', 'https://ethereum-sepolia-rpc.publicnode.com'),
  bnb: evm(97, 'BNB testnet', 'BNB', 'https://bsc-testnet-rpc.publicnode.com'),
};
const TRON = 'https://nile.trongrid.io', SOL = 'https://api.devnet.solana.com', BTC = 'https://blockstream.info/testnet/api';
export const USDT = 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf'; // Tron's own test USDT

async function solana<T>(method: string, params: unknown[]): Promise<T> {
  const j = (await postJson(SOL, { jsonrpc: '2.0', id: 1, method, params })) as { result?: T; error?: { message: string } };
  if (j.error || j.result === undefined) throw new Error(j.error?.message ?? 'No answer');
  return j.result;
}
type Balances = Partial<Record<Exclude<Coin, 'usdc' | 'eth'>, bigint>>;

/** Each network is asked separately. One that is down keeps its last known balance. */
export async function loadOthers(me: Address, a: OtherAddresses): Promise<Balances> {
  const jobs: Promise<Balances>[] = [
    EVM.eth1.read.getBalance({ address: me }).then((eth1) => ({ eth1 })),
    EVM.bnb.read.getBalance({ address: me }).then((bnb) => ({ bnb })),
    solana<{ value: number }>('getBalance', [a.sol]).then((r) => ({ sol: BigInt(r.value) })),
    getJson(`${BTC}/address/${a.btc}`).then((j: any) => ({ btc: ['chain_stats', 'mempool_stats'].reduce((n, k) => n + BigInt(j[k].funded_txo_sum) - BigInt(j[k].spent_txo_sum), 0n) })),
    getJson(`${TRON}/v1/accounts/${a.tron}`).then((j: any) => {
      const x = j.data?.[0]; // an account that has never been paid does not exist yet
      return { trx: BigInt(x?.balance ?? 0), usdt: BigInt(x?.trc20?.find((t: Record<string, string>) => t[USDT])?.[USDT] ?? 0) };
    }),
  ];
  return Object.assign({}, ...(await Promise.allSettled(jobs)).map((r) => (r.status === 'fulfilled' ? r.value : {})));
}

const satsPerByte = async () => Math.min(50, Math.max(1, ((await getJson(`${BTC}/fee-estimates`)) as Record<string, number>)['6'] ?? 2));

/** What the network will charge, in its own coin. Paid by the sender. */
export async function networkFee(c: Coin): Promise<string> {
  switch (c) {
    case 'eth': case 'eth1': case 'bnb': return `${Number(formatEther((await EVM[c].read.getGasPrice()) * 21_000n)).toPrecision(2)} ${COINS[c].symbol}`;
    case 'sol': return '0.000005 SOL';
    case 'trx': return 'Up to 1.1 TRX';
    case 'usdt': return 'Up to 30 TRX';
    case 'btc': return `${((await satsPerByte()) * 165 / 1e8).toFixed(8)} BTC`;
    default: return 'None';
  }
}

/** Signs on the phone and hands the finished payment to the network. Returns its hash. */
export async function sendCoin(c: Coin, account: LocalAccount, keys: OtherKeys, mine: OtherAddresses, to: string, amount: bigint): Promise<string> {
  switch (c) {
    case 'eth': case 'eth1': case 'bnb': return EVM[c].sign(account).sendTransaction({ to: to as Address, value: amount });
    case 'sol': {
      const { value } = await solana<{ value: { blockhash: string } }>('getLatestBlockhash', [{ commitment: 'finalized' }]);
      return solana<string>('sendTransaction', [base64.encode(solanaPayment(keys.sol, to, amount, value.blockhash)), { encoding: 'base64' }]);
    }
    case 'trx': case 'usdt': {
      const token = c === 'usdt';
      const made = (await postJson(`${TRON}/wallet/${token ? 'triggersmartcontract' : 'createtransaction'}`, token
        ? { owner_address: mine.tron, contract_address: USDT, function_selector: 'transfer(address,uint256)', parameter: trc20Call(to, amount), fee_limit: Number(TRON_FEE_LIMIT), call_value: 0, visible: true }
        : { owner_address: mine.tron, to_address: to, amount: Number(amount), visible: true })) as any;
      const tx = token ? made.transaction : made;
      if (!tx?.txID) throw new Error('REFUSED');
      const signature = [signTron(keys.tron, tx, { to, amount, token: token ? USDT : undefined })];
      const sent = (await postJson(`${TRON}/wallet/broadcasttransaction`, { ...tx, signature })) as { result?: boolean };
      if (!sent.result) throw new Error('REFUSED');
      return tx.txID as string;
    }
    case 'btc': {
      const coins = ((await getJson(`${BTC}/address/${mine.btc}/utxo`)) as { txid: string; vout: number; value: number }[]).map((u) => ({ ...u, value: BigInt(u.value) }));
      const p = bitcoinPayment(keys.btc, to, amount, coins, await satsPerByte());
      const res = await fetch(`${BTC}/tx`, { method: 'POST', body: p.hex });
      if (!res.ok) throw new Error('REFUSED');
      return p.id;
    }
    default: throw new Error('REFUSED');
  }
}

/** True once it is in a block, false if the network refused it, null while it waits. */
export async function settled(c: Coin, id: string): Promise<boolean | null> {
  switch (c) {
    case 'eth': case 'eth1': case 'bnb': return EVM[c].read.getTransactionReceipt({ hash: id as Address }).then((r) => r.status === 'success', () => null);
    case 'sol': { const { value: [s] } = await solana<{ value: ({ err: unknown; confirmationStatus: string } | null)[] }>('getSignatureStatuses', [[id]]); return !s || s.confirmationStatus === 'processed' ? null : !s.err; }
    case 'trx': case 'usdt': { const r = (await postJson(`${TRON}/wallet/gettransactioninfobyid`, { value: id })) as { id?: string; result?: string }; return r.id ? r.result !== 'FAILED' : null; }
    case 'btc': return ((await getJson(`${BTC}/tx/${id}/status`)) as { confirmed: boolean }).confirmed ? true : null;
    default: return null;
  }
}
