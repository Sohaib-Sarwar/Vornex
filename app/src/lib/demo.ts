import { getAddress, keccak256, stringToHex, type Address } from 'viem';
import type { Coin } from './coins.ts';
import wallets from './showcase.json' with { type: 'json' };
import type { Person, Saved, Tx } from './store';

type Name = keyof typeof wallets;
/** Real wallets on the test networks. The project holds their keys, outside the app. */
const demoAddress = (name: Name): Address => wallets[name].evm as Address;
const others = (name: Name) => ({ btc: wallets[name].btc, tron: wallets[name].tron, sol: wallets[name].sol });

/** Copies the first and last four characters, the way a real address-poisoning scam does. */
export const lookalike = (address: Address): Address => {
  const a = address.toLowerCase();
  const middle = keccak256(stringToHex(`fake-${a}`)).slice(2, 34);
  return getAddress(`0x${a.slice(2, 6)}${middle}${a.slice(-4)}`);
};

export const DEMO_ME = demoAddress('me');
export const DEMO_OTHERS = others('me');
export const DEMO_BALANCE = 1_284_500_000n;
export const DEMO_ETH = 120_000_000_000_000_000n;
export const DEMO_BTC = 400_000n;
export const DEMO_MORE = { usdt: '412500000', bnb: '350000000000000000', sol: '2400000000', trx: '1860000000', eth1: '45000000000000000' };

export const demoPeople = (): Person[] => [
  { id: 'ammi', name: 'Ammi', photo: 'ammi', address: demoAddress('ammi'), others: others('ammi') },
  { id: 'bilal', name: 'Bilal', photo: 'bilal', address: demoAddress('bilal'), others: others('bilal') },
  { id: 'hira', name: 'Hira', photo: 'hira', address: demoAddress('hira'), others: others('hira') },
  { id: 'usman', name: 'Usman', photo: 'usman', address: demoAddress('usman'), others: others('usman') },
  { id: 'sana', name: 'Sana', photo: 'sana', address: demoAddress('sana'), others: others('sana') },
  { id: 'hamza', name: 'Hamza', photo: 'hamza', address: demoAddress('hamza'), others: others('hamza') },
  { id: 'dada', name: 'Dada Abu', photo: 'dada', address: null },
];

const H = 3_600_000;
const D = 24 * H;
/** Raised whenever the sample changes, so a phone with an older one starts it again. */
export const SAMPLE = 3;
export const demoSaved = (): Saved[] => [{ id: 's1', label: 'Freelance pay', coin: 'usdt', amount: '0' }, { id: 's2', label: 'Rent share', coin: 'usdc', amount: '150000000' }];
/** Sample history. It carries no transaction hashes, because none of it is on the blockchain. */
export const demoTxs = (now: number): Tx[] => {
  const pay = (id: string, kind: 'in' | 'out', who: Name, dollars: number, ago: number): Tx =>
    ({ id, kind, personId: who, name: who[0]!.toUpperCase() + who.slice(1), address: demoAddress(who), amount: String(Math.round(dollars * 1e6)), at: now - ago, status: 'complete' });
  const coin = (id: string, kind: 'in' | 'out', who: Name, c: Coin, units: string, dollars: number, ago: number): Tx =>
    ({ ...pay(id, kind, who, dollars, ago), coin: c, units, address: undefined, other: c === 'bnb' || c === 'eth1' ? wallets[who].evm : c === 'sol' ? wallets[who].sol : c === 'btc' ? wallets[who].btc : wallets[who].tron });
  return [
    { id: 'd1', kind: 'link', personId: 'ammi', name: 'Ammi', amount: '50000000', at: now - H, status: 'waiting', expiresAt: now + 23 * H },
    coin('d13', 'in', 'hamza', 'usdt', '250000000', 250, 2 * H),
    coin('d14', 'out', 'usman', 'bnb', '40000000000000000', 18.7, 5 * H),
    coin('d15', 'in', 'sana', 'sol', '1200000000', 73.6, 9 * H),
    coin('d18', 'in', 'bilal', 'eth1', '12000000000000000', 28.9, 26 * H),
    coin('d16', 'out', 'hira', 'btc', '65000', 32.2, 28 * H),
    pay('d2', 'in', 'bilal', 120, 31 * H),
    { id: 'd8', kind: 'swap', name: 'USDC to ETH', pay: '100.00 USDC', get: '0.0413 ETH', amount: '100000000', at: now - 2 * D, status: 'complete' },
    { id: 'd3', kind: 'link', personId: 'ammi', name: 'Ammi', amount: '25000000', at: now - 3 * D, status: 'claimed' },
    coin('d17', 'out', 'bilal', 'trx', '340000000', 96, 4 * D),
    pay('d4', 'out', 'hira', 42.5, 5 * D),
    { id: 'd5', kind: 'link', personId: 'dada', name: 'Dada Abu', amount: '15000000', at: now - 6 * D, status: 'returned' },
    coin('d19', 'in', 'usman', 'bnb', '110000000000000000', 51.4, 7 * D),
    coin('d20', 'out', 'sana', 'usdt', '75000000', 75, 8 * D),
    pay('d6', 'out', 'usman', 80, 9 * D),
    coin('d21', 'in', 'hamza', 'btc', '120000', 59.4, 11 * D),
    pay('d7', 'in', 'sana', 35.5, 12 * D),
    pay('d10', 'out', 'ammi', 200, 16 * D),
    pay('d11', 'in', 'bilal', 640, 21 * D),
    pay('d12', 'out', 'hira', 27.3, 25 * D),
  ];
};
