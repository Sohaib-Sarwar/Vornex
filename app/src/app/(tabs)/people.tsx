import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/lib/store';
import { Avatar, Bg, Btn, C, GlassPlus, IMG, Press, T } from '@/ui/kit';
import { Clock, useFit, useTopBar } from '@/ui/screen';

export default function People() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night, IMG.hero), fit = useFit();
  const { people } = useStore();
  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <Bg img={IMG.hero} />
      <Clock />
      <ScrollView {...fit} onScroll={top.onScroll} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ paddingTop: inset.top + 16, paddingHorizontal: 22, paddingBottom: inset.bottom + 110 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T size={38} w="m" c={C.white} style={{ flex: 1 }} accessibilityRole="header">People</T>
          </View>
          {people.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 24, marginTop: 30 }}>
              {people.map((p) => (
                <Press key={p.id} accessibilityLabel={p.name} onPress={() => router.push({ pathname: '/person', params: { id: p.id } })} style={{ width: '33.33%', alignItems: 'center', gap: 8 }}>
                  <Avatar name={p.name} photo={p.photo} size={84} /><T size={16} w="m" c={C.white} numberOfLines={1}>{p.name}</T>
                </Press>
              ))}
              <View style={{ width: '33.33%', alignItems: 'center', gap: 8 }}><GlassPlus dark size={84} label="Add a person" onPress={() => router.push('/person')} /><T size={16} w="m" c={C.soft}>Add</T></View>
            </View>
          ) : <View style={{ marginTop: 24, gap: 20 }}><T size={16} c={C.soft}>Saved only on this phone.</T><Btn kind="white" title="Add a person" onPress={() => router.push('/person')} /></View>}
        </View>
      </ScrollView>
      {top.bar}
    </View>
  );
}
