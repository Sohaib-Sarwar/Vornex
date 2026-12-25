import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { getJson } from '@/lib/http';
import { priceAge, refreshPrices, usePrices } from '@/lib/prices';
import { convert, isCoin, showUnit, type Coin, type Unit } from '@/lib/rates';
import { useStore } from '@/lib/store';
import { Btn, C, CoinMark, GLASS, Icon, IconBtn, IMG, Press, T } from '@/ui/kit';
import { useNow } from '@/ui/parts';
import { Header, Page } from '@/ui/screen';
import { CurrencyRows, Sheet } from '@/ui/sheet';

const NAMES: Record<Coin, [string, string, string]> = { usdc: ['USD Coin', 'USDC', 'usd-coin'], eth: ['Ether', 'ETH', 'ethereum'], btc: ['Bitcoin', 'BTC', 'bitcoin'] };
const cache = new Map<Coin, { at: number; points: number[] }>();

function Spark({ coin }: { coin: Coin }) {
  const [points, setPoints] = useState(cache.get(coin)?.points ?? []);
  useEffect(() => {
    if ((cache.get(coin)?.at ?? 0) > Date.now() - 600_000) return;
    getJson(`https://api.coingecko.com/api/v3/coins/${NAMES[coin][2]}/market_chart?vs_currency=usd&days=1`)
      .then((j) => {
        const all = (j as { prices: [number, number][] }).prices.map((p) => p[1]).filter(Number.isFinite);
        const step = Math.max(1, Math.floor(all.length / 40));
        const p = all.filter((_, i) => i % step === 0);
        cache.set(coin, { at: Date.now(), points: p }); setPoints(p);
      }, () => {}); // the chart is a nicety: without it the price still shows
  }, [coin]);
  if (points.length < 2) return <View style={{ width: 84 }} />;
  const lo = Math.min(...points), hi = Math.max(...points), w = 320;
  const xy = points.map((p, i) => `${((i / (points.length - 1)) * w).toFixed(1)} ${(74 - ((p - lo) / (hi - lo || 1)) * 64).toFixed(1)}`);
  return (
    <Svg width={84} height={38} viewBox={`0 0 ${w} 84`} preserveAspectRatio="none" accessibilityLabel="Price over the last 24 hours">
      <Path d={`M${xy.join('L')}`} stroke={C.deep} strokeWidth={2.4} fill="none" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </Svg>
  );
}

const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n < 10 ? 4 : n < 10_000 ? 2 : 0, maximumFractionDigits: n < 10 ? 4 : n < 10_000 ? 2 : 0 })}`;

const unitName = (u: Unit) => (isCoin(u) ? NAMES[u][1] : u);

function Converter() {
  const { currency } = useStore();
  const { prices } = usePrices();
  const [text, setText] = useState('1');
  const [from, setFrom] = useState<Unit>('USD');
  const [to, setTo] = useState<Unit>(currency === 'USD' ? 'PKR' : currency);
  const [pick, setPick] = useState<'from' | 'to' | null>(null);
  const n = Number(text.replace(/,/g, ''));
  const result = prices && Number.isFinite(n) ? showUnit(convert(n, from, to, prices), to) : '…';
  const choose = (u: Unit) => {
    if (pick === 'from') { if (u === to) setTo(from); setFrom(u); } else { if (u === from) setFrom(to); setTo(u); }
    setPick(null);
  };
  const chip = (side: 'from' | 'to', u: Unit, dark: boolean) => (
    <Press accessibilityLabel={`${side === 'from' ? 'From' : 'To'} ${unitName(u)}. Change`} onPress={() => setPick(side)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, borderRadius: 23, paddingLeft: u === 'usdc' || u === 'eth' || u === 'btc' ? 7 : 18, paddingRight: 14, backgroundColor: dark ? 'rgba(255,255,255,0.16)' : C.mist }}>
      {(u === 'usdc' || u === 'eth' || u === 'btc') && <CoinMark c={u} size={32} />}
      <T size={16} w="s" c={dark ? C.white : C.ink}>{unitName(u)}</T><View style={{ transform: [{ rotate: '90deg' }] }}><Icon n="next" size={14} c={dark ? C.white : C.ink} w={2.4} /></View>
    </Press>
  );
  return (
    <View>
      <View style={[{ flexDirection: 'row', alignItems: 'center', borderRadius: 26, paddingLeft: 20, paddingRight: 12, minHeight: 84 }, GLASS]}>
        <TextInput value={text} onChangeText={(t) => { if (/^\d{0,9}(\.\d{0,6})?$/.test(t)) setText(t); }} keyboardType="decimal-pad" accessibilityLabel="Amount to convert" maxLength={14} selectTextOnFocus maxFontSizeMultiplier={1.1}
          style={{ flex: 1, fontSize: 36, letterSpacing: -1, fontFamily: 'Geist_500Medium', color: C.white, padding: 0 }} />
        {chip('from', from, true)}
      </View>
      <View style={{ height: 8, zIndex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Press accessibilityLabel="Switch direction" onPress={() => { setFrom(to); setTo(from); }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.ink, borderWidth: 3, borderColor: '#22314F', alignItems: 'center', justifyContent: 'center' }}><Icon n="swap" size={19} c={C.white} /></Press>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 26, paddingLeft: 20, paddingRight: 12, minHeight: 84, backgroundColor: C.white }}>
        <T size={result.length > 10 ? 27 : 36} w="m" numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ flex: 1 }} accessibilityLiveRegion="polite">{result}</T>
        {chip('to', to, false)}
      </View>
      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick === 'from' ? 'From' : 'To'}>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          {(Object.keys(NAMES) as Coin[]).map((c) => { const on = (pick === 'from' ? from : to) === c; return (
            <Press key={c} accessibilityLabel={NAMES[c][0]} onPress={() => choose(c)} style={{ flex: 1, minHeight: 62, borderRadius: 20, backgroundColor: on ? C.ink : C.mist, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}><CoinMark c={c} size={32} /><T size={15} w="s" c={on ? C.white : C.ink}>{NAMES[c][1]}</T></Press>
          ); })}
        </View>
        <CurrencyRows value={pick === 'from' ? (from as never) : (to as never)} onPick={choose} />
      </Sheet>
    </View>
  );
}

export default function Prices() {
  const { prices, failed } = usePrices();
  const now = useNow(15_000);
  return (
    <Page img={IMG.hero} footer={<Btn kind="white" title="Swap" onPress={() => router.push('/swap')} />}>
      <Header title="Live rates" right={<IconBtn n="reload" label="Refresh" onPress={() => void refreshPrices()} />} />
      <View style={{ marginTop: 20 }}><Converter /></View>
      <T size={15} center c={failed ? '#FFC9C2' : C.soft} style={{ marginTop: 14 }}>{prices ? `${priceAge(prices.at, now)}, ${prices.source}` : failed ? 'Offline' : 'Loading…'}</T>
      <View style={{ marginTop: 14, borderRadius: 26, backgroundColor: C.white, paddingHorizontal: 18, paddingVertical: 6 }}>
        {(Object.keys(NAMES) as Coin[]).map((c) => {
          const q = prices?.coins[c];
          const steady = q?.change == null || Math.abs(q.change) < 0.005;
          return (
            <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70 }}>
              <CoinMark c={c} size={42} />
              <T size={17} w="s" style={{ flex: 1 }}>{NAMES[c][1]}</T>
              {c !== 'usdc' && <Spark coin={c} />}
              <View style={{ alignItems: 'flex-end', minWidth: 96 }}><T size={17} w="s">{q ? money(q.usd) : '…'}</T>
                <T size={14} w="m" c={steady ? C.grey : q!.change! < 0 ? C.red : C.green}>{!q ? ' ' : steady ? 'Steady' : `${q.change! < 0 ? '−' : '+'}${Math.abs(q.change!).toFixed(2)}%`}</T></View>
            </View>
          );
        })}
      </View>
    </Page>
  );
}
