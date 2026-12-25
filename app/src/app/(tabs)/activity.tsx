import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { usd } from '@/lib/money';
import { useStore, type Tx } from '@/lib/store';
import { C, Press, T } from '@/ui/kit';
import { TxRow } from '@/ui/parts';
import { useTopBar } from '@/ui/screen';

const FILTERS: [string, (t: Tx) => boolean][] = [['All', () => true], ['Sent', (t) => t.kind === 'out' || t.kind === 'link'], ['Received', (t) => t.kind === 'in'], ['Waiting', (t) => t.status === 'waiting']];
export default function Activity() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.white);
  const { txs } = useStore();
  const [f, setF] = useState(0);
  const list = txs.filter(FILTERS[f]![1]);
  const month = Date.now() - 30 * 86_400_000;
  const sent = txs.filter((t) => (t.kind === 'out' || t.kind === 'link') && t.at > month && ['complete', 'claimed', 'waiting', 'pending'].includes(t.status)).reduce((a, t) => a + BigInt(t.amount), 0n);
  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <StatusBar style="dark" />
      <FlatList onScroll={top.onScroll} scrollEventThrottle={32} data={list} keyExtractor={(t) => t.id} renderItem={({ item }) => <TxRow t={item} />} contentContainerStyle={{ paddingTop: inset.top + 22, paddingHorizontal: 22, paddingBottom: inset.bottom + 110 }}
        ListHeaderComponent={
          <View>
            <T size={38} w="m" accessibilityRole="header">Activity</T>
            <T size={16} c={C.grey} style={{ marginTop: 6 }}>{usd(sent)} sent in 30 days</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20, marginBottom: 10 }}>
              {FILTERS.map(([name], i) => (
                <Press key={name} aria-selected={f === i} onPress={() => setF(i)} style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 17, justifyContent: 'center', backgroundColor: f === i ? C.ink : C.mist }}>
                  <T size={15} w="m" c={f === i ? C.white : C.ink}>{name}</T>
                </Press>
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={<T size={16} c={C.grey} style={{ paddingVertical: 24 }}>Nothing here yet.</T>} />
      {top.bar}
    </View>
  );
}
