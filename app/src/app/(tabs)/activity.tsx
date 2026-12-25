import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usd } from '@/lib/money';
import { useStore, type Tx } from '@/lib/store';
import { Bg, C, Icon, IMG, Press, T } from '@/ui/kit';
import { DOTS, Eye, TxRow, when } from '@/ui/parts';
import { Clock, useTopBar } from '@/ui/screen';

const FILTERS: [string, (t: Tx) => boolean][] = [['All', () => true], ['Sent', (t) => t.kind === 'out' || t.kind === 'link'], ['Received', (t) => t.kind === 'in']];
const total = (txs: Tx[], kinds: string[]) => txs.filter((t) => kinds.includes(t.kind) && t.at > Date.now() - 30 * 86_400_000 && ['complete', 'claimed', 'waiting', 'pending'].includes(t.status)).reduce((a, t) => a + BigInt(t.amount), 0n);

/** Payments by day, under what went out and came in this month. */
export default function Activity() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night, IMG.hero);
  const { txs, hidden } = useStore();
  const [f, setF] = useState(0);
  const days = new Map<string, Tx[]>();
  for (const t of txs.filter(FILTERS[f]![1])) { const k = when(t.at).replace(/^[ty]/, (c) => c.toUpperCase()); days.set(k, [...(days.get(k) ?? []), t]); }
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Clock />
      <SectionList overScrollMode="never" bounces={false} showsVerticalScrollIndicator={false} onScroll={top.onScroll} scrollEventThrottle={32} stickySectionHeadersEnabled={false}
        sections={[...days].map(([title, data]) => ({ title, data }))} keyExtractor={(t) => t.id} contentContainerStyle={{ paddingBottom: inset.bottom + 100 }}
        renderItem={({ item }) => <View style={{ paddingHorizontal: 22 }}><TxRow t={item} day /></View>}
        renderSectionHeader={({ section }) => <T size={14} w="m" c={C.grey} style={{ paddingHorizontal: 22, paddingTop: 16, paddingBottom: 2 }}>{section.title}</T>}
        ListHeaderComponent={
          <>
            <View style={{ backgroundColor: C.night, paddingTop: inset.top + 12, paddingHorizontal: 22, paddingBottom: 48 }}>
              <Bg img={IMG.hero} />
              <View style={{ flexDirection: 'row', alignItems: 'center' }}><T size={36} w="m" c={C.white} style={{ flex: 1 }} accessibilityRole="header">Activity</T><Eye /></View>
              <View style={{ flexDirection: 'row', marginTop: 16 }}>
                {([['up', 'Sent', ['out', 'link']], ['down', 'Received', ['in']]] as const).map(([n, title, kinds]) => (
                  <View key={title} accessible accessibilityLabel={hidden ? `${title}, hidden` : `${title} ${usd(total(txs, [...kinds]))} in 30 days`} style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon n={n} size={14} c={C.steel} w={2.2} /><T size={15} c={C.soft}>{title}</T></View>
                    <T size={25} w="m" c={C.white} numberOfLines={1} adjustsFontSizeToFit>{hidden ? DOTS : usd(total(txs, [...kinds]))}</T>
                  </View>
                ))}
              </View>
              <T size={13} c={C.steel} style={{ marginTop: 4 }}>Last 30 days</T>
            </View>
            <View style={{ marginTop: -30, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.paper, paddingTop: 18, paddingHorizontal: 22 }}>
              <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderRadius: 24, backgroundColor: C.mist, padding: 4 }}>
                {FILTERS.map(([name], i) => (
                  <Press key={name} accessibilityRole="tab" aria-selected={f === i} onPress={() => setF(i)} style={{ flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: f === i ? C.solid : 'transparent' }}>
                    <T size={15} w="m" c={f === i ? C.onSolid : C.text} maxFontSizeMultiplier={1.2}>{name}</T>
                  </Press>
                ))}
              </View>
            </View>
          </>
        }
        ListEmptyComponent={<T size={16} c={C.grey} center style={{ paddingVertical: 40 }}>No payments yet.</T>} />
      {top.bar}
    </View>
  );
}
