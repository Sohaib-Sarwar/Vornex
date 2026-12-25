import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePending } from '@/lib/pending';
import { startDemo } from '@/lib/store';
import { Bg, Btn, C, IMG, Mark, T } from '@/ui/kit';

export default function Welcome() {
  const inset = useSafeAreaInsets();
  const claim = usePending();
  const { height, width } = useWindowDimensions();
  const size = Math.min(48, (Math.min(width, 560) - 52) / 8.05, height * 0.052); // two full lines on every phone
  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <Bg img={IMG.welcome} />
      <View style={{ flex: 1, paddingTop: inset.top + 14, paddingBottom: inset.bottom + 14, paddingHorizontal: 26, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Mark size={26} /><T size={20} w="m" c={C.white}>Vornex</T>
        </View>
        <Image source={IMG.object} contentFit="contain" style={{ flex: 1, minHeight: 0, marginVertical: Math.round(height * 0.022) }} accessibilityLabel="The Vornex logo in metal" />
        <T size={size} w="m" c={C.white} lh={1.06} maxFontSizeMultiplier={1.1} accessibilityRole="header">{claim ? 'You’ve been\nsent money' : 'Send money home\nwith just a link'}</T>
        <T size={17} c={C.soft} maxFontSizeMultiplier={1.3} style={{ marginTop: 10, marginBottom: Math.round(height * 0.026) }}>{claim ? 'Create a wallet to claim it.' : 'Unclaimed money comes back to you.'}</T>
        <Btn title="Create a wallet" kind="white" onPress={() => router.push('/create')} />
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          <View style={{ flex: 1 }}><Btn title="I have a phrase" kind="plainLight" onPress={() => router.push('/import')} /></View>
          <View style={{ flex: 1 }}><Btn title="Sohaib’s account" kind="plainLight" onPress={startDemo} /></View>
        </View>
      </View>
    </View>
  );
}
