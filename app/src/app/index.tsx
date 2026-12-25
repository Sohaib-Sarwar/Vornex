import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePending } from '@/lib/pending';
import { startDemo } from '@/lib/store';
import { Bg, Btn, C, IMG, T } from '@/ui/kit';

export default function Welcome() {
  const inset = useSafeAreaInsets();
  const claim = usePending();
  const { height } = useWindowDimensions();
  const size = Math.min(58, height * 0.068);
  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <Bg img={IMG.welcome} />
      <View style={{ flex: 1, paddingTop: inset.top + 14, paddingBottom: inset.bottom + 14, paddingHorizontal: 26, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Image source={IMG.object} contentFit="contain" style={{ flex: 1, minHeight: 0, marginVertical: Math.round(height * 0.022) }} accessibilityLabel="The Vornex logo in metal" />
        <View style={{ alignItems: 'center', marginBottom: Math.round(height * 0.05) }}>
          <T size={size} w="m" c={C.white} center numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{claim ? 'Money for you' : 'Vornex'}</T>
          <T size={19} c={C.soft} center numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ marginTop: 4 }}>{claim ? 'Create a wallet to get it' : 'Send money home'}</T>
        </View>
        <Btn title="Create a wallet" kind="white" onPress={() => router.push('/create')} />
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          <View style={{ flex: 1 }}><Btn title="Import wallet" kind="plainLight" onPress={() => router.push('/import')} /></View>
          <View style={{ flex: 1 }}><Btn title="Sohaib’s account" kind="plainLight" onPress={startDemo} /></View>
        </View>
      </View>
    </View>
  );
}
