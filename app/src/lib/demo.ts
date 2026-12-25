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
export const demoTxs = (now: number): Tx[] => [
  { id: 'd1', kind: 'link', personId: 'ammi', name: 'Ammi', amount: '50000000', at: now - H, status: 'waiting', expiresAt: now + 23 * H },
  { id: 'd2', kind: 'in', personId: 'bilal', name: 'Bilal', amount: '120000000', at: now - 4 * H, status: 'complete' },
  { id: 'd3', kind: 'link', personId: 'ammi', name: 'Ammi', amount: '25000000', at: now - 27 * H, status: 'claimed' },
  { id: 'd4', kind: 'out', personId: 'hira', name: 'Hira', amount: '40000000', at: now - 4 * 24 * H, status: 'complete' },
  { id: 'd5', kind: 'link', personId: 'dada', name: 'Dada Abu', amount: '15000000', at: now - 6 * 24 * H, status: 'returned' },
  { id: 'd6', kind: 'out', personId: 'usman', name: 'Usman', amount: '80000000', at: now - 9 * 24 * H, status: 'complete' },
  { id: 'd7', kind: 'in', personId: 'sana', name: 'Sana', amount: '35500000', at: now - 12 * 24 * H, status: 'complete' },
];
