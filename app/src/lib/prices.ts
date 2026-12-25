import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { getJson } from './http';
import { keepKnown, loadPrices, type Prices } from './rates';

const KEY = 'vornex.prices';
const EVERY = 60_000;
const SLOWEST = 10 * 60_000;

interface Live { prices: Prices | null; failed: boolean }
let live: Live = { prices: null, failed: false };
const listeners = new Set<() => void>();
const set = (next: Live) => { live = next; listeners.forEach((l) => l()); };

let timer: ReturnType<typeof setTimeout> | null = null;
let wait = EVERY;
let busy = false;

export async function refreshPrices(): Promise<void> {
  if (busy) return;
  busy = true;
  if (timer) clearTimeout(timer);
  try {
    const prices = keepKnown(await loadPrices(getJson, Date.now), live.prices);
    wait = EVERY;
    set({ prices, failed: false });
    void AsyncStorage.setItem(KEY, JSON.stringify(prices));
  } catch {
    wait = Math.min(wait * 2, SLOWEST); // ease off while a free service is refusing us
    set({ ...live, failed: true });
  } finally {
    busy = false;
    if (listeners.size && AppState.currentState === 'active') timer = setTimeout(refreshPrices, wait);
  }
}

/** Refreshes once a minute, only while the app is open. */
export function usePrices(): Live {
  const value = useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => live,
  );
  useEffect(() => {
    if (!live.prices) {
      void AsyncStorage.getItem(KEY).then((saved) => {
        if (saved && !live.prices) set({ ...live, prices: JSON.parse(saved) as Prices });
      });
    }
    if (!live.prices || Date.now() - live.prices.at > EVERY) void refreshPrices();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshPrices();
      else if (timer) clearTimeout(timer);
    });
    return () => sub.remove();
  }, []);
  return value;
}

export function priceAge(at: number, now = Date.now()): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 2) return 'Live';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} days ago`;
}
