import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useCharts } from '@/lib/charts';
import { COIN_IDS, COINS, NET_IDS, NETS, type Coin, type Net } from '@/lib/coins';
import { gainOf, history, moved, totalGain, type Gain, type Span } from '@/lib/gains';
import { refreshPrices, usePrices } from '@/lib/prices';
import { balanceOf, refresh, useStore } from '@/lib/store';
import { fromUnits, worth } from '@/lib/swap';
import { Bg, C, CoinMark, CoinOn, IconBtn, IMG, NetMark, Press, T } from '@/ui/kit';
import { DOTS, dollars, Eye, signed, Spans, tone } from '@/ui/parts';
import { Clock, useFit, useTopBar } from '@/ui/screen';

const SPANS = [['day', '1D', 'One day'], ['week', '7D', 'Seven days']] as const;
const percent = (n: number) => signed(n, `${Math.abs(n).toFixed(2)}%`);
const price = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n < 1000 ? 2 : 0, maximumFractionDigits: n < 1 ? 3 : n < 1000 ? 2 : 0 })}`;

/** What the coins held now were worth over the span. */
function Line({ points, color }: { points: number[]; color: string }) {
  if (points.length < 2) return <View style={{ height: 92 }} />;
  const lo = Math.min(...points), hi = Math.max(...points);
  const d = points.map((p, i) => `${((i / (points.length - 1)) * 400).toFixed(1)} ${(82 - ((p - lo) / (hi - lo || 1)) * 72).toFixed(1)}`).join('L');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Chart of what your coins were worth" style={{ height: 92, marginHorizontal: -22 }}>
      <Svg width="100%" height={92} viewBox="0 0 400 92" preserveAspectRatio="none">
        <Defs><LinearGradient id="under" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity="0.28" /><Stop offset="1" stopColor={color} stopOpacity="0" /></LinearGradient></Defs>
        <Path d={`M${d}L400 92L0 92Z`} fill="url(#under)" />
        <Path d={`M${d}`} stroke={color} strokeWidth={2.2} fill="none" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </Svg>
    </View>
  );
}

function Row({ c, g }: { c: Coin; g: Gain }) {
  const s = useStore(), { prices } = usePrices();
  const units = fromUnits(balanceOf(s, c), c), usd = prices?.coins[c].usd;
  return (
    <Press accessibilityLabel={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}${s.hidden ? '' : `, ${units}, worth ${dollars(g.value)}`}${g.percent === null ? '' : `, ${percent(g.percent)}`}`}
      onPress={() => router.push({ pathname: '/coin', params: { c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72 }}>
      <CoinOn c={c} size={44} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T size={17} w="s">{COINS[c].symbol}</T><View style={{ borderRadius: 8, backgroundColor: C.mist, paddingHorizontal: 7 }}><T size={12} w="m" c={C.grey}>{NETS[COINS[c].net].name}</T></View></View>
        <T size={14} c={C.grey} numberOfLines={1}>{s.hidden ? (usd ? price(usd) : '…') : usd ? `${units} at ${price(usd)}` : units}</T>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T size={17} w="s">{s.hidden ? DOTS : usd ? dollars(g.value) : '…'}</T>
        <T size={14} w="m" c={tone(g.percent)}>{g.percent === null || g.gain === null ? ' ' : s.hidden ? percent(g.percent) : `${signed(g.gain)} (${Math.abs(g.percent).toFixed(2)}%)`}</T>
      </View>
    </Press>
  );
}

/** Every coin on every network, richest first, with what each gained or lost. */
export default function Assets() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night, IMG.hero), fit = useFit();
  const s = useStore();
  const { prices } = usePrices();
  const lines = useCharts();
  const [span, setSpan] = useState<Span>('day');
  const [net, setNet] = useState<Net | null>(null);
  const [pulling, setPulling] = useState(false);
  const gains = Object.fromEntries(COIN_IDS.map((c) => [c, gainOf(prices ? worth(balanceOf(s, c), c, prices) : 0, moved(c, span, prices, lines))])) as Record<Coin, Gain>;
  const all = totalGain(COIN_IDS.map((c) => gains[c]));
  const amounts = Object.fromEntries(COIN_IDS.map((c) => [c, prices?.coins[c].usd ? gains[c].value / prices.coins[c].usd : 0])) as Record<Coin, number>;
  const list = COIN_IDS.filter((c) => !net || COINS[c].net === net).sort((a, b) => gains[b].value - gains[a].value);
  // Dollar coins barely move, so the best and weakest are picked from the others.
  const ranked = COIN_IDS.filter((c) => c !== 'usdc' && c !== 'usdt' && c !== 'eth1' && gains[c].percent !== null && (gains[c].value > 0 || (c === 'eth' && gains.eth1.value > 0))).sort((a, b) => gains[b].percent! - gains[a].percent!);
  const color = tone(all.percent, true);
  const past = history(amounts, lines, span); // hourly prices lag a little, so the ends are the exact values
  const when = span === 'day' ? 'today' : 'in 7 days';
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Clock />
      <ScrollView {...fit} onScroll={top.onScroll} contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.white} progressViewOffset={inset.top} onRefresh={async () => { setPulling(true); await Promise.all([refresh(), refreshPrices()]); setPulling(false); }} />}>
        <View style={{ backgroundColor: C.night, paddingTop: inset.top + 12, paddingHorizontal: 22, paddingBottom: 36 }}>
          <Bg img={IMG.hero} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T size={36} w="m" c={C.white} style={{ flex: 1 }} accessibilityRole="header">Assets</T>
            <IconBtn n="chart" label="Live rates" onPress={() => router.push('/prices')} />
            <IconBtn n="swap" label="Swap" onPress={() => router.push('/swap')} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}><T size={40} w="m" c={C.white} numberOfLines={1} style={{ flexShrink: 1 }}>{s.hidden ? '••••••' : prices ? dollars(all.value) : '…'}</T><Eye /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36, marginTop: 4 }}>
            <T size={17} w="s" c={color} numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>
              {all.gain === null || all.percent === null ? ' ' : <>{s.hidden ? percent(all.percent) : `${signed(all.gain)} (${Math.abs(all.percent).toFixed(2)}%)`}<T size={15} c={C.soft}> {when}</T></>}
            </T>
            <Spans options={SPANS} value={span} onChange={setSpan} />
          </View>
          <View style={{ marginTop: 10 }}><Line points={past.length && all.gain !== null ? [all.value - all.gain, ...past.slice(1), all.value] : past} color={color} /></View>
        </View>
        <View style={{ flex: 1, marginTop: -30, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.paper, paddingTop: 18, paddingBottom: inset.bottom + 90 }}>
          {ranked.length > 1 && (
            <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 22, marginBottom: 14 }}>
              {([['Best', ranked[0]!], ['Weakest', ranked.at(-1)!]] as const).map(([title, c]) => (
                <Press key={title} accessibilityLabel={`${title} ${when}: ${COINS[c].symbol}, ${percent(gains[c].percent!)}`} onPress={() => router.push({ pathname: '/coin', params: { c } })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 24, backgroundColor: C.mist, padding: 13 }}>
                  <CoinMark c={c} size={36} />
                  <View style={{ flex: 1 }}><T size={13} c={C.grey} numberOfLines={1}>{title}</T><T size={15} w="s" numberOfLines={1} adjustsFontSizeToFit>{COINS[c].symbol} <T size={15} w="s" c={tone(gains[c].percent)}>{percent(gains[c].percent!)}</T></T></View>
                </Press>
              ))}
            </View>
          )}
          <ScrollView overScrollMode="never" bounces={false} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 22, paddingBottom: 6 }}>
            {[null, ...NET_IDS].map((n) => {
              const on = n === net;
              return (
                <Press key={n ?? 'all'} aria-selected={on} accessibilityLabel={n ? NETS[n].name : 'All networks'} onPress={() => setNet(n)} style={{ height: 44, borderRadius: 22, paddingLeft: n ? 8 : 18, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? C.solid : C.mist }}>
                  {n && <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center' }}><NetMark n={n} size={24} /></View>}
                  <T size={15} w="m" c={on ? C.onSolid : C.text}>{n ? NETS[n].name : 'All'}</T>
                </Press>
              );
            })}
          </ScrollView>
          <View style={{ paddingHorizontal: 22 }}>{list.map((c) => <Row key={c} c={c} g={gains[c]} />)}</View>
        </View>
      </ScrollView>
      {top.bar}
    </View>
  );
}
