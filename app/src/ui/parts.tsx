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
        <T size={17} w="m" c={back || hidden ? C.grey : t.kind === 'in' ? C.green : C.text} style={back ? { textDecorationLine: 'line-through' } : undefined}>{hidden || back ? '' : t.kind === 'in' || t.kind === 'swap' ? '+' : '−'}{amount}</T>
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
const flat = (n: number | null) => n === null || Math.abs(n) < 0.005;
/** "+$1.20" or "−$1.20", and no sign when nothing moved. */
export const signed = (n: number, text = dollars(Math.abs(n))) => `${flat(n) ? '' : n < 0 ? '−' : '+'}${text}`;
/** Green for a gain, red for a loss, grey when nothing moved. */
export const tone = (n: number | null, onDark = false) => (flat(n) ? (onDark ? C.soft : C.grey) : n! < 0 ? (onDark ? C.down : C.red) : onDark ? C.up : C.green);

/** A small switch on a dark header, such as 1D and 7D. */
export function Spans<K extends string>({ options, value, onChange }: { options: readonly (readonly [K, string, string])[]; value: K; onChange: (k: K) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderRadius: 18, padding: 3, backgroundColor: 'rgba(255,255,255,0.14)' }}>
      {options.map(([k, title, label]) => (
        <Press key={k} accessibilityRole="tab" aria-selected={k === value} accessibilityLabel={label} hitSlop={8} onPress={() => onChange(k)} style={{ height: 30, borderRadius: 15, paddingHorizontal: 13, justifyContent: 'center', backgroundColor: k === value ? C.white : 'transparent' }}><T size={13} w="s" c={k === value ? C.ink : C.white} maxFontSizeMultiplier={1.15}>{title}</T></Press>
      ))}
    </View>
  );
}
/** Everything in this wallet in USDC base units. Null without prices. */
export function useTotal(): bigint | null {
  const s = useStore(), { prices } = usePrices();
  return prices && BigInt(Math.round(COIN_IDS.reduce((a, c) => a + worth(balanceOf(s, c), c, prices), 0) * 100)) * 10_000n;
}

/** A coin, the network it is on, and how much this wallet has. */
export function CoinRow({ c, h }: { c: Coin; h: number }) {
  const s = useStore(), { prices } = usePrices(), units = balanceOf(s, c);
  return (
    <Press accessibilityLabel={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}, ${s.hidden ? 'hidden' : fromUnits(units, c)}`} onPress={() => router.push({ pathname: '/coin', params: { c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: h }}>
      <CoinOn c={c} size={44} />
      <View style={{ flex: 1 }}><T size={17} w="s">{COINS[c].symbol}</T><T size={14} c={C.grey}>{NETS[COINS[c].net].name}</T></View>
      <View style={{ alignItems: 'flex-end' }}>
        <T size={17} w="s">{s.hidden ? DOTS : fromUnits(units, c)}</T>
        <T size={14} c={C.grey}>{s.hidden || !prices?.coins[c].usd ? ' ' : dollars(worth(units, c, prices))}</T>
      </View>
    </Press>
  );
}
