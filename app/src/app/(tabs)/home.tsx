import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocal } from '@/lib/currency';
import { usdParts } from '@/lib/money';
import { refreshPrices } from '@/lib/prices';
import { COIN_IDS } from '@/lib/coins';
import { refresh, setCurrency, useStore } from '@/lib/store';
import { Avatar, Bg, C, GlassPlus, Icon, IconBtn, IMG, PillBtn, Press, T } from '@/ui/kit';
import { CoinRow, DOTS, Eye, Section, useTotal } from '@/ui/parts';
import { CurrencyRows, Sheet } from '@/ui/sheet';
import { Clock, useTopBar } from '@/ui/screen';

export default function Home() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night, IMG.hero);
  const s = useStore();
  const local = useLocal();
  const [picking, setPicking] = useState(false);
  useFocusEffect(useCallback(() => { void refresh(); }, []));
  const { total } = useTotal();
  const balance = total ?? BigInt(s.usdc);
  const { whole, cents } = usdParts(balance);
  const { width } = useWindowDimensions();
  const big = Math.min(80, width * 0.161);
  const face = Math.max(66, (width - 96) / Math.max(4, Math.floor((width - 96) / 84))); // whole faces only, none cut in half
  // As many coins as fit between the heading and the bar, sharing the space so none is left empty.
  const [height, setHeight] = useState(0), [sheetTop, setSheetTop] = useState(0), [assetsTop, setAssetsTop] = useState(0), [listTop, setListTop] = useState(0);
  const room = listTop ? height - sheetTop - assetsTop - listTop - inset.bottom - 92 : 0;
  const rows = Math.min(COIN_IDS.length, Math.max(2, Math.floor(room / 58)));
  const rowHeight = Math.max(58, Math.floor(room / rows));
  const tight = room > 0 && room < 116; // only a very small screen or very large text has to scroll

  return (
    <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={{ flex: 1, backgroundColor: C.paper }}>
      <Clock />
      <ScrollView overScrollMode="never" bounces={false} scrollEnabled={tight} onScroll={top.onScroll} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: inset.bottom + 92 }}>
        <View style={{ backgroundColor: C.night, paddingTop: inset.top + 10, paddingBottom: 48, paddingHorizontal: 22 }}>
          <Bg img={IMG.hero} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Press accessibilityLabel="Account" onPress={() => router.push('/account')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name="Me" photo="me" size={44} />
              <T size={20} w="m" c={C.white} numberOfLines={1} style={{ flex: 1 }}>{s.name}</T>
            </Press>
            <IconBtn n="chat" label="Ask Vornex" onPress={() => router.push('/helper')} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 14 }}><T size={16} c={C.soft}>Balance</T><Eye /></View>
          <T size={big} w="m" c={C.white} lh={1.1} maxFontSizeMultiplier={1} style={{ letterSpacing: -big * 0.038, marginTop: -4 }} adjustsFontSizeToFit numberOfLines={1} accessibilityLabel={s.hidden ? 'Hidden' : `$${whole}.${cents}`}>{s.hidden ? '••••••' : <>${whole}<T size={big} w="m" c={C.steel} maxFontSizeMultiplier={1} style={{ letterSpacing: -big * 0.038 }}>.{cents}</T></>}</T>
          <Press onPress={() => setPicking(true)} accessibilityLabel={`Shown in ${local.code}. Change currency`} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
            <T size={17} w="m" c={C.soft}>{s.hidden ? DOTS : local.show(balance) ?? 'Test USDC'}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingHorizontal: 10, height: 28, backgroundColor: 'rgba(255,255,255,0.15)' }}><T size={13} w="s" c={C.white}>{local.code}</T><View style={{ transform: [{ rotate: '90deg' }] }}><Icon n="next" size={13} c={C.white} w={2.4} /></View></View>
          </Press>
          {s.loadError && <Press accessibilityLabel="Offline. Try again" onPress={() => { void refresh(); void refreshPrices(); }}><T size={14} c="#FFC9C2" style={{ marginTop: 6 }}>Offline. Tap to retry.</T></Press>}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <PillBtn title="Send" n="up" light onPress={() => router.push('/send')} />
            <PillBtn title="Receive" n="down" onPress={() => router.push('/receive')} />
          </View>
        </View>

        <View onLayout={(e) => setSheetTop(e.nativeEvent.layout.y)} style={{ marginTop: -30, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.paper, paddingTop: 20 }}>
          <View style={{ flexDirection: 'row' }}>
          <ScrollView overScrollMode="never" bounces={false} horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingLeft: 12 }}>
            {s.people.map((p) => (
              <Press key={p.id} accessibilityLabel={`Send to ${p.name}`} onPress={() => router.push({ pathname: '/send', params: { person: p.id } })} style={{ width: face, alignItems: 'center', gap: 7 }}>
                <Avatar name={p.name} photo={p.photo} size={56} /><T size={14} w="m" numberOfLines={1}>{p.name}</T>
              </Press>
            ))}
          </ScrollView>
          <View style={{ width: 84, alignItems: 'center', gap: 7 }}><GlassPlus size={56} label="Add a person" onPress={() => router.push('/person')} /><T size={14} w="m">Add</T></View>
          </View>

          <View onLayout={(e) => setAssetsTop(e.nativeEvent.layout.y)} style={{ paddingHorizontal: 22 }}>
            <View style={{ marginTop: 10, marginBottom: 4 }}><Section title="Assets" action="Swap" strong onPress={() => router.push('/swap')} /></View>
            <View onLayout={(e) => setListTop(e.nativeEvent.layout.y)}>{COIN_IDS.slice(0, rows).map((c) => <CoinRow key={c} c={c} h={rowHeight} simple />)}</View>
          </View>
        </View>
      </ScrollView>
      {top.bar}
      <Sheet open={picking} onClose={() => setPicking(false)} title="Show amounts in"><CurrencyRows value={s.currency} onPick={(c) => { setCurrency(c); setPicking(false); }} /></Sheet>
    </View>
  );
}
