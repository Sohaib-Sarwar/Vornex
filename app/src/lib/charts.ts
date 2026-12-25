import { useEffect, useState } from 'react';
import { COIN_IDS } from './coins';
import type { Points } from './gains';
import { getJson } from './http';
import { IDS } from './rates';

let saved: { at: number; points: Points } = { at: 0, points: {} };
let asking: Promise<void> | null = null;

/** One request for every coin's seven-day line, at most every ten minutes. Without it prices still show. */
export function useCharts(): Points {
  const [points, setPoints] = useState(saved.points);
  useEffect(() => {
    let here = true;
    if (saved.at < Date.now() - 600_000) {
      asking ??= getJson(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&sparkline=true&ids=${[...new Set(COIN_IDS.map((c) => IDS[c]))].join(',')}`).then((j) => {
        saved = { at: Date.now(), points: Object.fromEntries((j as { id: string; sparkline_in_7d?: { price?: number[] } }[]).map((x) => [x.id, (x.sparkline_in_7d?.price ?? []).filter((n) => Number.isFinite(n) && n > 0)])) };
      }, () => {}).finally(() => { asking = null; });
    }
    void asking?.then(() => { if (here) setPoints(saved.points); });
    return () => { here = false; };
  }, []);
  return points;
}
