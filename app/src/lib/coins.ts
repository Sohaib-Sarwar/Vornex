import type { Family } from '@vornex/core';

export type Net = 'base' | 'eth' | 'bnb' | 'tron' | 'sol' | 'btc';
/** `eth` is Ether on Base, `eth1` is Ether on Ethereum itself. Same coin, two networks. */
export type Coin = 'usdc' | 'eth' | 'btc' | 'usdt' | 'bnb' | 'sol' | 'trx' | 'eth1';

export const NETS: Record<Net, { name: string; test: string; family: Family; tx: (id: string) => string }> = {
  base: { name: 'Base', test: 'Base Sepolia', family: 'evm', tx: (id) => `https://sepolia.basescan.org/tx/${id}` },
  eth: { name: 'Ethereum', test: 'Sepolia', family: 'evm', tx: (id) => `https://sepolia.etherscan.io/tx/${id}` },
  bnb: { name: 'BNB Chain', test: 'BNB testnet', family: 'evm', tx: (id) => `https://testnet.bscscan.com/tx/${id}` },
  tron: { name: 'Tron', test: 'Nile', family: 'tron', tx: (id) => `https://nile.tronscan.org/#/transaction/${id}` },
  sol: { name: 'Solana', test: 'Devnet', family: 'sol', tx: (id) => `https://explorer.solana.com/tx/${id}?cluster=devnet` },
  btc: { name: 'Bitcoin', test: 'Testnet', family: 'btc', tx: (id) => `https://blockstream.info/testnet/tx/${id}` },
};
export const NET_IDS = Object.keys(NETS) as Net[];

/** `show` is how many decimals a person sees and may type. */
export const COINS: Record<Coin, { name: string; symbol: string; decimals: number; show: number; net: Net; kind: string }> = {
  usdc: { name: 'USD Coin', symbol: 'USDC', decimals: 6, show: 2, net: 'base', kind: 'ERC-20' },
  usdt: { name: 'Tether', symbol: 'USDT', decimals: 6, show: 2, net: 'tron', kind: 'TRC-20' },
  eth1: { name: 'Ethereum', symbol: 'ETH', decimals: 18, show: 6, net: 'eth', kind: 'Main coin' },
  btc: { name: 'Bitcoin', symbol: 'BTC', decimals: 8, show: 6, net: 'btc', kind: 'Main coin' },
  bnb: { name: 'BNB', symbol: 'BNB', decimals: 18, show: 6, net: 'bnb', kind: 'Main coin' },
  sol: { name: 'Solana', symbol: 'SOL', decimals: 9, show: 6, net: 'sol', kind: 'Main coin' },
  trx: { name: 'Tron', symbol: 'TRX', decimals: 6, show: 2, net: 'tron', kind: 'Main coin' },
  eth: { name: 'Ether', symbol: 'ETH', decimals: 18, show: 6, net: 'base', kind: 'Main coin' },
};
export const COIN_IDS = Object.keys(COINS) as Coin[];
export const isCoinId = (x: unknown): x is Coin => typeof x === 'string' && x in COINS;
/** The coin that pays the fee on a coin's network. */
export const feeCoin = (c: Coin): Coin => ({ base: 'eth', eth: 'eth1', bnb: 'bnb', tron: 'trx', sol: 'sol', btc: 'btc' } as const)[COINS[c].net];
