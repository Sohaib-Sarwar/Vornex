import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COIN_IDS, COINS, NET_IDS, NETS, type Net } from '@/lib/coins';
import { usd } from '@/lib/money';
import { refreshPrices, usePrices } from '@/lib/prices';
import { balanceOf, refresh, useStore } from '@/lib/store';
import { worth } from '@/lib/swap';
import { Bg, C, IconBtn, IMG, NetMark, Press, T } from '@/ui/kit';
import { CoinRow, dollars, Eye, useTotal } from '@/ui/parts';
import { Clock, useFit, useTopBar } from '@/ui/screen';

/** Every coin on every network, richest first. */
export default function Assets() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night, IMG.hero), fit = useFit();
  const s = useStore();
  const { prices } = usePrices();
  const { total, change } = useTotal();
  const [net, setNet] = useState<Net | null>(null);
  const [pulling, setPulling] = useState(false);
  const value = (c: (typeof COIN_IDS)[number]) => (prices ? worth(balanceOf(s, c), c, prices) : 0);
  const list = COIN_IDS.filter((c) => !net || COINS[c].net === net).sort((a, b) => value(b) - value(a));
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Clock />
      <ScrollView {...fit} onScroll={top.onScroll} contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.white} progressViewOffset={inset.top} onRefresh={async () => { setPulling(true); await Promise.all([refresh(), refreshPrices()]); setPulling(false); }} />}>
        <View style={{ backgroundColor: C.night, paddingTop: inset.top + 12, paddingHorizontal: 22, paddingBottom: 46 }}>
          <Bg img={IMG.hero} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T size={36} w="m" c={C.white} style={{ flex: 1 }} accessibilityRole="header">Assets</T>
            <IconBtn n="chart" label="Live rates" onPress={() => router.push('/prices')} />
            <IconBtn n="swap" label="Swap" onPress={() => router.push('/swap')} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}><T size={40} w="m" c={C.white} numberOfLines={1} style={{ flexShrink: 1 }}>{s.hidden ? '••••••' : total === null ? '…' : usd(total)}</T><Eye /></View>
          <T size={16} c={C.soft}>{change === null || s.hidden ? `${COIN_IDS.length} coins on ${NET_IDS.length} networks` : `${change < 0 ? '−' : '+'}${dollars(Math.abs(change))} today`}</T>
        </View>
        <View style={{ flex: 1, marginTop: -30, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.paper, paddingTop: 16, paddingBottom: inset.bottom + 90 }}>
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
          <View style={{ paddingHorizontal: 22 }}>{list.map((c) => <CoinRow key={c} c={c} h={72} />)}</View>
        </View>
      </ScrollView>
      {top.bar}
    </View>
  );
}
