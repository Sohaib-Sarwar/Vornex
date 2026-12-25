import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { COIN_IDS, COINS, NETS, type Coin } from '@/lib/coins';
import { usePrices } from '@/lib/prices';
import { usd } from '@/lib/money';
import { balanceOf, personById, useStore, type Tx } from '@/lib/store';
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
  pending: 'Sending', complete: 'Sent', failed: 'Failed', waiting: 'Waiting', claimed: 'Claimed', cancelled: 'Cancelled', returned: 'Returned',
};
export const statusText = (t: Tx) => (t.kind === 'in' ? 'Received' : t.kind === 'swap' && t.status !== 'failed' ? (t.status === 'pending' ? 'Swapping' : 'Swapped') : STATUS[t.status]);

export const netOf = (t: Tx) => COINS[t.coin ?? 'usdc'].net;
/** What moved, in its own coin. USDC is shown as dollars. */
export const sumOf = (t: Tx) => (t.kind === 'swap' ? t.get! : t.coin ? `${fromUnits(BigInt(t.units!), t.coin)} ${COINS[t.coin].symbol}` : usd(BigInt(t.amount)));

export function TxRow({ t }: { t: Tx }) {
  const amount = sumOf(t);
  const back = t.status === 'cancelled' || t.status === 'returned' || t.status === 'failed';
  return (
    <Press onPress={() => router.push({ pathname: '/tx', params: { id: t.id } })} accessibilityLabel={`${t.name}, ${statusText(t)}, ${amount} on ${NETS[netOf(t)].name}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 8 }}>
      {t.kind === 'swap' ? <SwapMark pay={t.pay} get={t.get} /> : <Badged c={t.coin ?? 'usdc'} size={48}><Avatar name={t.name} photo={personById(t.personId)?.photo} /></Badged>}
      <View style={{ flex: 1 }}>
        <T size={17} w="m" numberOfLines={1}>{t.name}</T>
        <T size={14} c={C.grey} numberOfLines={1}>{statusText(t)}{t.status === 'waiting' ? '' : ` ${when(t.at)}`}</T>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T size={17} w="m" c={back ? C.grey : C.ink}>{t.kind === 'in' || t.kind === 'swap' ? '+' : ''}{amount}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><NetMark n={netOf(t)} size={14} /><T size={14} c={C.grey}>{NETS[netOf(t)].name}</T></View>
      </View>
    </Press>
  );
}

/** A strip of brushed metal that stands for money that has been sent but not picked up yet. */
export function Ticket({ t }: { t: Tx }) {
  const now = useNow();
  return (
    <Press onPress={() => router.push({ pathname: '/tx', params: { id: t.id } })} accessibilityLabel={`${usd(BigInt(t.amount))} waiting for ${t.name} to claim. Returns in ${left(t.expiresAt ?? now, now)}`}
      style={{ minHeight: 92, borderRadius: 22, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}>
      <Image source={IMG.metal} style={StyleSheet.absoluteFill} contentFit="fill" />
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <T size={14} c="#343C49" numberOfLines={1}>Waiting for {t.name}</T>
        <T size={26} w="s">{usd(BigInt(t.amount))}</T>
      </View>
      <View style={{ width: 0, alignSelf: 'stretch', marginVertical: -12, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(10,13,20,0.3)' }} />
      <View style={{ width: 116, paddingHorizontal: 16 }}>
        <T size={14} c="#343C49">Returns in</T>
        <T size={19} w="s" numberOfLines={1}>{left(t.expiresAt ?? now, now)}</T>
      </View>
    </Press>
  );
}

export const Section = ({ title, action, onPress, strong }: { title: string; action?: string; onPress?: () => void; strong?: boolean }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
    <T size={20} w="s" accessibilityRole="header">{title}</T>
    {action && (strong
      ? <Press onPress={onPress} accessibilityLabel={action} style={{ height: 40, borderRadius: 20, paddingLeft: 13, paddingRight: 17, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.ink }}><Icon n="swap" size={16} c={C.white} w={2.2} /><T size={15} w="s" c={C.white}>{action}</T></Press>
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
  return { total: BigInt(Math.round(now * 100)) * 10_000n, change: prices.source === 'CoinGecko' ? now - before : null };
}

/** A coin, the network it is on, its live price, and how much this wallet has. */
export function CoinRow({ c }: { c: Coin }) {
  const s = useStore(), { prices } = usePrices();
  const q = prices?.coins[c], units = balanceOf(s, c);
  const steady = q?.change == null || Math.abs(q.change) < 0.005;
  return (
    <Press accessibilityLabel={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}, ${fromUnits(units, c)}`} onPress={() => router.push({ pathname: '/coin', params: { c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64 }}>
      <CoinOn c={c} size={44} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T size={17} w="s">{COINS[c].symbol}</T><View style={{ borderRadius: 8, backgroundColor: C.mist, paddingHorizontal: 7 }}><T size={12} w="m" c={C.grey}>{NETS[COINS[c].net].name}</T></View></View>
        <T size={14} c={C.grey}>{q?.usd ? `$${q.usd.toLocaleString('en-US', { minimumFractionDigits: q.usd < 1000 ? 2 : 0, maximumFractionDigits: q.usd < 1 ? 3 : q.usd < 1000 ? 2 : 0 })}` : '…'}  <T size={14} w="m" c={steady ? C.grey : q!.change! < 0 ? C.red : C.green}>{!q || steady ? '' : `${q.change! < 0 ? '−' : '+'}${Math.abs(q.change!).toFixed(2)}%`}</T></T>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T size={17} w="s">{fromUnits(units, c)}</T>
        <T size={14} c={C.grey}>{q?.usd ? dollars(worth(units, c, prices!)) : ' '}</T>
      </View>
    </Press>
  );
}
