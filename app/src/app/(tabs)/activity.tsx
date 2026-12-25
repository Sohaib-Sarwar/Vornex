import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { flowOf, lastDays, swapped } from '@/lib/flow';
import { useStore, type Tx } from '@/lib/store';
import { Bg, C, IMG, Press, T } from '@/ui/kit';
import { dollars, Eye, signed, Spans, tone, TxRow, when } from '@/ui/parts';
import { Clock, useTopBar } from '@/ui/screen';

const FILTERS: [string, (t: Tx) => boolean][] = [['All', () => true], ['Sent', (t) => t.kind === 'out' || t.kind === 'link'], ['Received', (t) => t.kind === 'in'], ['Swaps', (t) => t.kind === 'swap']];
const SPANS = [['7', '7D', 'Seven days'], ['30', '30D', 'Thirty days']] as const;

/** Payments by day, under what came in and went out. */
export default function Activity() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night, IMG.hero);
  const { txs, hidden } = useStore();
  const [f, setF] = useState(0);
  const [span, setSpan] = useState<'7' | '30'>('7');
  const recent = lastDays(txs, Number(span)), sum = flowOf(recent);
  // The big number answers the chosen filter.
  const [figure, note] = ([[sum.in - sum.out, 'Received minus sent'], [-sum.out, 'Sent'], [sum.in, 'Received'], [swapped(recent), 'Swapped']] as const)[f]!;
  const plain = FILTERS[f]![0] === 'Swaps';
  const days = new Map<string, Tx[]>();
  for (const t of txs.filter(FILTERS[f]![1])) { const k = when(t.at).replace(/^[ty]/, (c) => c.toUpperCase()); days.set(k, [...(days.get(k) ?? []), t]); }
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Clock />
      <SectionList overScrollMode="never" bounces={false} showsVerticalScrollIndicator={false} onScroll={top.onScroll} scrollEventThrottle={32} stickySectionHeadersEnabled={false}
        sections={[...days].map(([title, data]) => ({ title, data }))} keyExtractor={(t) => t.id} contentContainerStyle={{ paddingBottom: inset.bottom + 100 }}
        renderItem={({ item }) => <View style={{ paddingHorizontal: 22 }}><TxRow t={item} day /></View>}
        renderSectionHeader={({ section }) => {
          const d = flowOf(section.data), n = d.in - d.out;
          return (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 16, paddingBottom: 2 }}>
              <T size={14} w="m" c={C.grey}>{section.title}</T>
              {!hidden && (d.in > 0 || d.out > 0) && <T size={14} w="m" c={tone(n)}>{signed(n)}</T>}
            </View>
          );
        }}
        ListHeaderComponent={
          <>
            <View style={{ backgroundColor: C.night, paddingTop: inset.top + 12, paddingHorizontal: 22, paddingBottom: 46 }}>
              <Bg img={IMG.hero} />
              <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50 }}><T size={36} w="m" c={C.white} style={{ flex: 1 }} accessibilityRole="header">Activity</T><Eye /></View>
              <T size={40} w="m" c={hidden || plain ? C.white : tone(figure, true)} numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 10 }}>{hidden ? '••••••' : plain ? dollars(figure) : signed(figure)}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36, marginTop: 4 }}>
                <T size={15} c={C.soft} numberOfLines={1} style={{ flex: 1 }}>{note} in {span} days</T>
                <Spans options={SPANS} value={span} onChange={setSpan} />
              </View>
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
