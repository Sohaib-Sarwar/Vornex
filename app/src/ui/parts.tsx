import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { COIN_IDS, COINS, NETS, type Coin } from '@/lib/coins';
import { usePrices } from '@/lib/prices';
import { usd } from '@/lib/money';
import { balanceOf, personById, setHidden, useStore, type Tx } from '@/lib/store';
import { fromUnits, worth } from '@/lib/swap';
import { Avatar, Badged, C, CoinOn, Icon, IMG, NetMark, Press, SwapMark, T } from './kit';

export function when(at: number, now = Date.now()): string {
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((day(now) - day(at)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

export function left(until: number, now = Date.now()): string {
  const min = Math.max(0, Math.ceil((until - now) / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return h < 48 ? `${h} ${h === 1 ? 'hour' : 'hours'}` : `${Math.floor(h / 24)} days`;
}

export function useNow(every = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), every); return () => clearInterval(t); }, [every]);
  return now;
}

export const STATUS: Record<Tx['status'], string> = {
  pending: 'Sending', complete: 'Sent', failed: 'Failed', waiting: 'Sent by link', claimed: 'Sent by link', cancelled: 'Cancelled', returned: 'Returned',
};
export const statusText = (t: Tx) => (t.kind === 'in' ? 'Received' : t.kind === 'swap' && t.status !== 'failed' ? (t.status === 'pending' ? 'Swapping' : 'Swapped') : STATUS[t.status]);

export const netOf = (t: Tx) => COINS[t.coin ?? 'usdc'].net;
/** What moved, in its own coin. USDC is shown as dollars. */
export const sumOf = (t: Tx) => (t.kind === 'swap' ? t.get! : t.coin ? `${fromUnits(BigInt(t.units!), t.coin)} ${COINS[t.coin].symbol}` : usd(BigInt(t.amount)));

export const DOTS = '••••';
/** Covers or shows every amount on the overview pages. */
export function Eye() {
  const { hidden } = useStore();
  return <Press accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'} hitSlop={10} onPress={() => setHidden(!hidden)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icon n={hidden ? 'eyeOff' : 'eye'} size={21} c={C.soft} /></Press>;
}

export function TxRow({ t, day }: { t: Tx; day?: boolean }) {
  const { hidden } = useStore();
  const amount = hidden ? DOTS : sumOf(t);
  const back = t.status === 'cancelled' || t.status === 'returned' || t.status === 'failed';
  return (
    <Press onPress={() => router.push({ pathname: '/tx', params: { id: t.id } })} accessibilityLabel={`${t.name}, ${statusText(t)}, ${amount} on ${NETS[netOf(t)].name}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 8 }}>
      {t.kind === 'swap' ? <SwapMark pay={t.pay} get={t.get} /> : <Badged c={t.coin ?? 'usdc'} size={48}><Avatar name={t.name} photo={personById(t.personId)?.photo} /></Badged>}
      <View style={{ flex: 1 }}>
        <T size={17} w="m" numberOfLines={1}>{t.name}</T>
        <T size={14} c={C.grey} numberOfLines={1}>{statusText(t)}{day ? `, ${new Date(t.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ` ${when(t.at)}`}</T>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T size={17} w="m" c={back ? C.grey : C.text}>{!hidden && (t.kind === 'in' || t.kind === 'swap') ? '+' : ''}{amount}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><NetMark n={netOf(t)} size={14} /><T size={14} c={C.grey}>{NETS[netOf(t)].name}</T></View>
      </View>
    </Press>
  );
}

export const Section = ({ title, action, onPress, strong }: { title: string; action?: string; onPress?: () => void; strong?: boolean }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
    <T size={20} w="s" accessibilityRole="header">{title}</T>
    {action && (strong
      ? <Press onPress={onPress} accessibilityLabel={action} style={{ height: 40, borderRadius: 20, paddingLeft: 13, paddingRight: 17, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.solid }}><Icon n="swap" size={16} c={C.onSolid} w={2.2} /><T size={15} w="s" c={C.onSolid}>{action}</T></Press>
      : <Press onPress={onPress} accessibilityLabel={action} style={{ minHeight: 48, justifyContent: 'center' }}><T size={15} w="m" c={C.grey}>{action}</T></Press>)}
  </View>
);

export const dollars = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Everything in this wallet in USDC base units, and how much that changed in a day. Null without prices. */
export function useTotal(): { total: bigint | null; change: number | null } {
  const s = useStore(), { prices } = usePrices();
  if (!prices) return { total: null, change: null };
  let now = 0, before = 0;
  for (const c of COIN_IDS) { const v = worth(balanceOf(s, c), c, prices); now += v; before += v / (1 + (prices.coins[c].change ?? 0) / 100); }
  return { total: BigInt(Math.round(now * 100)) * 10_000n, change: prices.coins.btc.change === null ? null : now - before };
}

/** A coin, the network it is on, its live price, and how much this wallet has. */
export function CoinRow({ c, h = 64, simple }: { c: Coin; h?: number; /** no market price, only what this wallet has */ simple?: boolean }) {
  const s = useStore(), { prices } = usePrices();
  const q = prices?.coins[c], units = balanceOf(s, c);
  const steady = q?.change == null || Math.abs(q.change) < 0.005;
  return (
    <Press accessibilityLabel={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}, ${s.hidden ? 'hidden' : fromUnits(units, c)}`} onPress={() => router.push({ pathname: '/coin', params: { c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: h }}>
      <CoinOn c={c} size={44} />
      <View style={{ flex: 1 }}>
        {simple ? <><T size={17} w="s">{COINS[c].symbol}</T><T size={14} c={C.grey}>{NETS[COINS[c].net].name}</T></> : <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T size={17} w="s">{COINS[c].symbol}</T><View style={{ borderRadius: 8, backgroundColor: C.mist, paddingHorizontal: 7 }}><T size={12} w="m" c={C.grey}>{NETS[COINS[c].net].name}</T></View></View>
        <T size={14} c={C.grey}>{q?.usd ? `$${q.usd.toLocaleString('en-US', { minimumFractionDigits: q.usd < 1000 ? 2 : 0, maximumFractionDigits: q.usd < 1 ? 3 : q.usd < 1000 ? 2 : 0 })}` : '…'}  <T size={14} w="m" c={steady ? C.grey : q!.change! < 0 ? C.red : C.green}>{!q || steady ? '' : `${q.change! < 0 ? '−' : '+'}${Math.abs(q.change!).toFixed(2)}%`}</T></T>
        </>}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T size={17} w="s">{s.hidden ? DOTS : fromUnits(units, c)}</T>
        <T size={14} c={C.grey}>{s.hidden ? ' ' : q?.usd ? dollars(worth(units, c, prices!)) : ' '}</T>
      </View>
    </Press>
  );
}
