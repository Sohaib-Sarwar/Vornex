import type { Hex } from 'viem';
import { useSyncExternalStore } from 'react';

/** A money link opened before the app was ready. It waits in memory until the wallet is unlocked. */
type Claim = { id: Hex; secret: Hex };
let waiting: Claim | null = null;
const listeners = new Set<() => void>();

export function setPending(c: Claim | null) { waiting = c; listeners.forEach((l) => l()); }
export const usePending = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => waiting);

export function claimFrom(path: string): Claim | null {
  const m = /claim\/?#(?:0x)?([0-9a-f]{64})\.(?:0x)?([0-9a-f]{64})$/i.exec(path);
  return m ? { id: `0x${m[1]!.toLowerCase()}`, secret: `0x${m[2]!.toLowerCase()}` } : null;
}
