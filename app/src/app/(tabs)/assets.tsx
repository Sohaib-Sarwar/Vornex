import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COIN_IDS, COINS, NET_IDS, NETS, type Net } from '@/lib/coins';
import { useLocal } from '@/lib/currency';
import { usd } from '@/lib/money';
import { refreshPrices, usePrices } from '@/lib/prices';
import { balanceOf, refresh, useStore } from '@/lib/store';
import { worth } from '@/lib/swap';
import { Bg, C, Icon, IMG, NetMark, Press, T, type IconName } from '@/ui/kit';
import { CoinRow, dollars, useTotal } from '@/ui/parts';
import { Clock, useTopBar } from '@/ui/screen';

const DO: [IconName, string, '/send' | '/receive' | '/swap' | '/prices'][] = [['up', 'Send', '/send'], ['down', 'Receive', '/receive'], ['swap', 'Swap', '/swap'], ['chart', 'Rates', '/prices']];

/** Every coin on every network, richest first. */
export default function Assets() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night);
  const s = useStore();
  const { prices } = usePrices();
  const { total, change } = useTotal();
  const local = useLocal();
  const [net, setNet] = useState<Net | null>(null);
  const [pulling, setPulling] = useState(false);
  const value = (c: (typeof COIN_IDS)[number]) => (prices ? worth(balanceOf(s, c), c, prices) : 0);
  const list = COIN_IDS.filter((c) => !net || COINS[c].net === net).sort((a, b) => value(b) - value(a));
  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <Clock />
      <ScrollView onScroll={top.onScroll} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.white} progressViewOffset={inset.top} onRefresh={async () => { setPulling(true); await Promise.all([refresh(), refreshPrices()]); setPulling(false); }} />}>
        <View style={{ backgroundColor: C.night, paddingTop: inset.top + 16, paddingHorizontal: 22, paddingBottom: 48 }}>
          <Bg img={IMG.hero} />
          <T size={38} w="m" c={C.white} accessibilityRole="header">Assets</T>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <T size={18} w="m" c={C.soft}>{total === null ? '…' : usd(total)}{total !== null && local.show(total) ? `, ${local.show(total)}` : ''}</T>
          </View>
          {change !== null && <T size={15} c={C.steel}>{change < 0 ? '−' : '+'}{dollars(Math.abs(change))} today</T>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
            {DO.map(([n, title, path]) => (
              <Press key={title} accessibilityLabel={title} onPress={() => router.push(path)} style={{ alignItems: 'center', gap: 7, minWidth: 64 }}>
                <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: n === 'up' ? C.white : 'rgba(255,255,255,0.15)' }}><Icon n={n} size={21} c={n === 'up' ? C.ink : C.white} /></View>
                <T size={14} w="m" c={C.white}>{title}</T>
              </Press>
            ))}
          </View>
        </View>
        <View style={{ flex: 1, marginTop: -30, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.white, paddingTop: 18, paddingBottom: inset.bottom + 96 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 22, paddingBottom: 8 }}>
            {[null, ...NET_IDS].map((n) => {
              const on = n === net;
              return (
                <Press key={n ?? 'all'} aria-selected={on} accessibilityLabel={n ? NETS[n].name : 'All networks'} onPress={() => setNet(n)} style={{ height: 44, borderRadius: 22, paddingLeft: n ? 8 : 18, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? C.ink : C.mist }}>
                  {n && <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><NetMark n={n} size={24} /></View>}
                  <T size={15} w="m" c={on ? C.white : C.ink}>{n ? NETS[n].name : 'All'}</T>
                </Press>
              );
            })}
          </ScrollView>
          <View style={{ paddingHorizontal: 22 }}>{list.map((c) => <CoinRow key={c} c={c} />)}</View>
        </View>
      </ScrollView>
      {top.bar}
    </View>
  );
}
