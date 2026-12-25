import { looksLike } from '@vornex/core';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import type { Address } from 'viem';
import { useStore } from '@/lib/store';
import { Avatar, Btn, C, Icon, IMG, T } from '@/ui/kit';
import { goBack, Header, Page } from '@/ui/screen';

const parts = (a: string) => a.match(/.{1,6}/g)!.slice(0, 7);

function Address6({ a, other }: { a: string; other?: string }) {
  const o = other ? parts(other) : null;
  return (
    <View accessible accessibilityLabel={a} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
      {parts(a).map((p, i) => {
        const bad = o && p.toLowerCase() !== o[i]!.toLowerCase();
        return <View key={i} style={{ borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: bad ? C.redSoft : 'transparent' }}><T size={17} w="m" c={bad ? '#8E1B10' : C.text}>{p}</T></View>;
      })}
    </View>
  );
}

export default function Stopped() {
  const { to, test } = useLocalSearchParams<{ to: Address; test?: string }>();
  const { people } = useStore();
  const real = people.find((p) => p.address && looksLike(p.address, to));
  useEffect(() => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); }, []);
  const name = real?.name ?? 'the person you know';
  return (
    <Page img={IMG.stop}>
      <Header />
      <T size={44} w="m" c={C.white} lh={1.03} style={{ marginTop: 26 }} accessibilityRole="header">Stopped. This isn’t {name}.</T>
      <T size={17} c="#F0D9D5" style={{ marginTop: 14, marginBottom: 28 }}>{test ? 'Test run. ' : 'Nothing was sent. '}Same start and end, different middle.</T>
      <View style={{ marginTop: 'auto', marginHorizontal: -22, marginBottom: -24, backgroundColor: C.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 22, paddingBottom: 60, gap: 12 }}>
        {real?.address && (
          <View style={{ backgroundColor: C.mist, borderRadius: 22, padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Avatar name={real.name} photo={real.photo} size={34} /><T size={16} w="s">{real.name}, saved</T></View>
            <Address6 a={real.address} />
          </View>
        )}
        <View style={{ borderWidth: 1.5, borderColor: '#D8A49D', borderRadius: 22, padding: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.stop, alignItems: 'center', justifyContent: 'center' }}><Icon n="warn" size={18} c={C.white} /></View><T size={16} w="s">{test ? 'The fake one' : 'What you entered'}</T></View>
          <Address6 a={to} other={real?.address ?? to} />
        </View>
        <View style={{ marginTop: 8 }}>
          {real && <Btn title={`Send to the real ${real.name}`} onPress={() => router.replace({ pathname: '/send', params: { person: real.id } })} />}
          <Btn kind="plain" title="Go back" onPress={goBack} />
        </View>
      </View>
    </Page>
  );
}
