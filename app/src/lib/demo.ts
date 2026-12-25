import { getAddress, keccak256, stringToHex, type Address } from 'viem';
import type { Person, Tx } from './store';

/** Addresses made from a hash of a name. Nobody holds their keys, and nothing is ever sent to them. */
export const demoAddress = (name: string): Address =>
  getAddress(`0x${keccak256(stringToHex(`vornex-demo-${name}`)).slice(2, 42)}`);

/** Copies the first and last four characters, the way a real address-poisoning scam does. */
export const lookalike = (address: Address): Address => {
  const a = address.toLowerCase();
  const middle = keccak256(stringToHex(`fake-${a}`)).slice(2, 34);
  return getAddress(`0x${a.slice(2, 6)}${middle}${a.slice(-4)}`);
};

export const DEMO_ME = demoAddress('me');
export const DEMO_BALANCE = 1_284_500_000n;
export const DEMO_ETH = 120_000_000_000_000_000n;
export const DEMO_BTC = 400_000n;

export const demoPeople = (): Person[] => [
  { id: 'ammi', name: 'Ammi', photo: 'ammi', address: demoAddress('ammi') },
  { id: 'bilal', name: 'Bilal', photo: 'bilal', address: demoAddress('bilal') },
  { id: 'hira', name: 'Hira', photo: 'hira', address: demoAddress('hira') },
  { id: 'usman', name: 'Usman', photo: 'usman', address: demoAddress('usman') },
  { id: 'sana', name: 'Sana', photo: 'sana', address: demoAddress('sana') },
  { id: 'hamza', name: 'Hamza', photo: 'hamza', address: demoAddress('hamza') },
  { id: 'dada', name: 'Dada Abu', photo: 'dada', address: null },
];

const H = 3_600_000;
const D = 24 * H;
/** Sample history. It carries no transaction hashes, because none of it is on the blockchain. */
export const demoTxs = (now: number): Tx[] => {
  const pay = (id: string, kind: 'in' | 'out', who: string, dollars: number, ago: number): Tx =>
    ({ id, kind, personId: who, name: who[0]!.toUpperCase() + who.slice(1), address: demoAddress(who), amount: String(Math.round(dollars * 1e6)), at: now - ago, status: 'complete' });
  return [
    { id: 'd1', kind: 'link', personId: 'ammi', name: 'Ammi', amount: '50000000', at: now - H, status: 'waiting', expiresAt: now + 23 * H },
    pay('d2', 'in', 'bilal', 120, 4 * H),
    { id: 'd3', kind: 'link', personId: 'ammi', name: 'Ammi', amount: '25000000', at: now - 27 * H, status: 'claimed' },
    { id: 'd8', kind: 'swap', name: 'USDC to ETH', pay: '100.00 USDC', get: '0.0413 ETH', amount: '100000000', at: now - 2 * D, status: 'complete' },
    pay('d4', 'out', 'hira', 42.5, 4 * D),
    { id: 'd5', kind: 'link', personId: 'dada', name: 'Dada Abu', amount: '15000000', at: now - 6 * D, status: 'returned' },
    pay('d9', 'in', 'hamza', 18.75, 7 * D),
    pay('d6', 'out', 'usman', 80, 9 * D),
    pay('d7', 'in', 'sana', 35.5, 12 * D),
    pay('d10', 'out', 'ammi', 200, 16 * D),
    pay('d11', 'in', 'bilal', 640, 21 * D),
    pay('d12', 'out', 'hira', 27.3, 25 * D),
  ];
};
