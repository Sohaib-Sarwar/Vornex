import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocal } from '@/lib/currency';
import { usdParts } from '@/lib/money';
import { refreshPrices, usePrices } from '@/lib/prices';
import { COIN_IDS, COINS, NETS } from '@/lib/coins';
import { balanceOf, refresh, setCurrency, short, useStore } from '@/lib/store';
import { fromUnits, worth } from '@/lib/swap';
import { Avatar, Bg, Btn, C, CoinOn, Icon, IconBtn, IMG, PillBtn, Press, T } from '@/ui/kit';
import { Section, Ticket } from '@/ui/parts';
import { CurrencyRows, Sheet } from '@/ui/sheet';
import { Clock, useTopBar } from '@/ui/screen';

export default function Home() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night);
  const s = useStore();
  const { prices } = usePrices();
  const local = useLocal();
  const [picking, setPicking] = useState(false);
  const [pulling, setPulling] = useState(false);
  useFocusEffect(useCallback(() => { void refresh(); }, []));
  // Everything in this wallet, in dollars. Without prices, only the digital dollars can be counted.
  const balance = prices ? BigInt(Math.round(COIN_IDS.reduce((n, c) => n + worth(balanceOf(s, c), c, prices), 0) * 100)) * 10_000n : BigInt(s.usdc);
  const { whole, cents } = usdParts(balance);
  const waiting = s.txs.find((t) => t.status === 'waiting');
  const [all, setAll] = useState(false);
  const coins = all ? COIN_IDS : COIN_IDS.slice(0, 4);

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <Clock />
      <ScrollView onScroll={top.onScroll} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: inset.bottom + 92 }}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.white} progressViewOffset={inset.top} onRefresh={async () => { setPulling(true); await Promise.all([refresh(), refreshPrices()]); setPulling(false); }} />}>
        <View style={{ backgroundColor: C.night, paddingTop: inset.top + 10, paddingBottom: 48, paddingHorizontal: 22 }}>
          <Bg img={IMG.hero} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Press accessibilityLabel="Account" onPress={() => router.push('/account')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name="Me" photo="me" size={44} />
              <View style={{ flex: 1 }}>
                <T size={17} w="m" c={C.white} numberOfLines={1}>{s.name === 'My wallet' ? s.name : `${s.name}’s account`}</T>
                <T size={14} c={C.soft} numberOfLines={1}>{short(s.address)}</T>
              </View>
            </Press>
            <IconBtn n="chat" label="Ask Vornex" onPress={() => router.push('/helper')} />
          </View>
          <T size={15} c={C.soft} style={{ marginTop: 18 }}>Total balance</T>
          <T size={64} w="m" c={C.white} adjustsFontSizeToFit numberOfLines={1} accessibilityLabel={`$${whole}.${cents}`}>${whole}<T size={64} w="m" c={C.steel}>.{cents}</T></T>
          <Press onPress={() => setPicking(true)} accessibilityLabel={`Shown in ${local.code}. Change currency`} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
            <T size={17} w="m" c={C.soft}>{local.show(balance) ?? 'Test USDC'}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingHorizontal: 10, height: 28, backgroundColor: 'rgba(255,255,255,0.15)' }}><T size={13} w="s" c={C.white}>{local.code}</T><View style={{ transform: [{ rotate: '90deg' }] }}><Icon n="next" size={13} c={C.white} w={2.4} /></View></View>
          </Press>
          {s.loadError && <T size={14} c="#FFC9C2" style={{ marginTop: 6 }}>Offline. Pull down to retry.</T>}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <PillBtn title="Send" n="up" light onPress={() => router.push('/send')} />
            <PillBtn title="Receive" n="down" onPress={() => router.push('/receive')} />
          </View>
          {waiting && <View style={{ marginTop: 16 }}><Ticket t={waiting} /></View>}
        </View>

        <View style={{ marginTop: -30, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.white, paddingTop: 20 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14 }}>
            {s.people.map((p) => (
              <Press key={p.id} accessibilityLabel={`Send to ${p.name}`} onPress={() => router.push({ pathname: '/send', params: { person: p.id } })} style={{ width: 76, alignItems: 'center', gap: 7 }}>
                <Avatar name={p.name} photo={p.photo} size={56} /><T size={14} w="m" numberOfLines={1}>{p.name}</T>
              </Press>
            ))}
            <Press accessibilityLabel="Add a person" onPress={() => router.push('/person')} style={{ width: 76, alignItems: 'center', gap: 7 }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}><Icon n="plus" /></View><T size={14} w="m">New</T>
            </Press>
          </ScrollView>

          <View style={{ paddingHorizontal: 22 }}>
            <View style={{ marginTop: 10, marginBottom: 4 }}><Section title="Assets" action="Swap" strong onPress={() => router.push('/swap')} /></View>
            {coins.map((c) => {
              const q = prices?.coins[c];
              const units = balanceOf(s, c);
              const steady = q?.change == null || Math.abs(q.change) < 0.005;
              return (
                <Press key={c} accessibilityLabel={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}, ${fromUnits(units, c)}`} onPress={() => router.push({ pathname: '/coin', params: { c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64 }}>
                  <CoinOn c={c} size={44} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T size={17} w="s">{COINS[c].symbol}</T><View style={{ borderRadius: 8, backgroundColor: C.mist, paddingHorizontal: 7 }}><T size={12} w="m" c={C.grey}>{NETS[COINS[c].net].name}</T></View></View>
                    <T size={14} c={C.grey}>{q?.usd ? `$${q.usd.toLocaleString('en-US', { maximumFractionDigits: q.usd < 10 ? 3 : q.usd < 1000 ? 2 : 0 })}` : '…'}  <T size={14} w="m" c={steady ? C.grey : q!.change! < 0 ? C.red : C.green}>{!q || steady ? '' : `${q.change! < 0 ? '−' : '+'}${Math.abs(q.change!).toFixed(2)}%`}</T></T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T size={17} w="s">{fromUnits(units, c)}</T>
                    <T size={14} c={C.grey}>{q?.usd ? `$${worth(units, c, prices!).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ' '}</T>
                  </View>
                </Press>
              );
            })}
            <Btn kind="plain" title={all ? 'Show less' : `All ${COIN_IDS.length} coins`} onPress={() => setAll(!all)} />
          </View>
        </View>
      </ScrollView>
      {top.bar}
      <Sheet open={picking} onClose={() => setPicking(false)} title="Show amounts in"><CurrencyRows value={s.currency} onPick={(c) => { setCurrency(c); setPicking(false); }} /></Sheet>
    </View>
  );
}
