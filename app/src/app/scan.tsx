import { CameraView, scanFromURLAsync, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CHAIN_ID, isContract, USDC_ADDRESS } from '@/lib/chain';
import { readCode } from '@/lib/code';
import { Bg, Btn, C, Icon, IMG, Mark, Press, T, type IconName } from '@/ui/kit';
import { Clock, Header } from '@/ui/screen';
import { PROBLEM } from './send';

const COIN_OF = { btc: 'btc', tron: 'usdt', sol: 'sol' } as const;
const SHEET = 224;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Scan() {
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const [permission, ask] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [message, setMessage] = useState<string>();
  const [found, setFound] = useState(false);
  const busy = useRef(false);
  const last = useRef('');
  const live = !!permission?.granted;

  // The window sits in the middle of the space between the title and the sheet.
  const size = Math.min(288, width - 88, height - SHEET - inset.top - inset.bottom - 130);
  const home = { x: (width - size) / 2, y: inset.top + 66 + (height - SHEET - inset.bottom - inset.top - 66 - size) / 2 };
  const x = useSharedValue(home.x), y = useSharedValue(home.y), w = useSharedValue(size), h = useSharedValue(size), sweep = useSharedValue(0), shake = useSharedValue(0);
  useEffect(() => { x.value = home.x; y.value = home.y; w.value = size; h.value = size; }, [home.x, home.y, size]);
  useEffect(() => {
    if (!live || found || still) { cancelAnimation(sweep); sweep.value = 0; return; }
    sweep.value = withRepeat(withTiming(1, { duration: 2300, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(sweep);
  }, [live, found, still]);
  const box = useAnimatedStyle(() => ({ width: w.value, height: h.value, transform: [{ translateX: x.value + shake.value }, { translateY: y.value }] }));
  const beam = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.value * (h.value - 20 - 90) }] }));

  /** The corners close in on the code itself. Some phones report no usable position, then they only tighten. */
  const snap = (r?: BarcodeScanningResult) => {
    const px = r?.cornerPoints.map((p) => p.x) ?? [], py = r?.cornerPoints.map((p) => p.y) ?? [];
    const side = Math.max(...px, 0) - Math.min(...px, width), tall = Math.max(...py, 0) - Math.min(...py, height);
    const good = px.length === 4 && side > 60 && side < width && tall > 60 && tall < height && Math.abs(side - tall) < side * 0.6;
    const to = good ? { x: Math.min(...px) - 18, y: Math.min(...py) - 18, w: side + 36, h: tall + 36 } : { x: home.x + 16, y: home.y + 16, w: size - 32, h: size - 32 };
    const spring = { damping: 18, stiffness: 220 };
    x.value = withSpring(to.x, spring); y.value = withSpring(to.y, spring); w.value = withSpring(to.w, spring); h.value = withSpring(to.h, spring);
  };

  const read = async (text: string, seen?: BarcodeScanningResult) => {
    if (busy.current || text === last.current) return;
    busy.current = true;
    last.current = text;
    const code = readCode(text, CHAIN_ID);
    if (code.kind === 'problem') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setMessage(PROBLEM[code.reason]);
      if (!still) shake.value = withSequence(withTiming(-9, { duration: 55 }), withTiming(9, { duration: 90 }), withTiming(0, { duration: 70 }));
      setTimeout(() => { last.current = ''; setMessage(undefined); }, 3000);
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMessage(undefined); setFound(true);
      if (seen) snap(seen);
      const [contract] = await Promise.all([code.kind === 'address' ? isContract(code.address).catch(() => false) : false, wait(seen ? 420 : 120)]);
      if (code.kind === 'other') router.replace({ pathname: '/pay', params: { c: COIN_OF[code.family], to: code.address } });
      else if (code.kind === 'claim') router.replace({ pathname: '/claim', params: { id: code.id, secret: code.secret } });
      else if (code.kind === 'payment' && code.token !== USDC_ADDRESS) router.replace({ pathname: '/contract', params: { address: code.token } });
      else if (code.kind === 'payment') router.replace({ pathname: '/send', params: { to: code.to, amount: code.amount?.toString() } });
      else if (contract) router.replace({ pathname: '/contract', params: { address: code.address } });
      else router.replace({ pathname: '/send', params: { to: code.address } });
    }
    busy.current = false;
  };
  const paste = async () => { last.current = ''; await read(await Clipboard.getStringAsync().catch(() => '')); };
  const photo = async () => {
    const pick = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }).catch(() => null); // the photo may be gone or unreadable
    if (pick?.canceled) return;
    const [code] = pick ? await scanFromURLAsync(pick.assets[0]!.uri, ['qr']).catch(() => []) : [];
    last.current = '';
    if (code) return read(code.data);
    setMessage('No code in that photo.'); setTimeout(() => setMessage(undefined), 3000);
  };
  const settings = permission?.canAskAgain === false;

  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <Clock />
      {live
        ? <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={found ? undefined : (r) => void read(r.data, r)} />
        : <Bg img={IMG.send} />}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, box]}>
        {live && <View style={[StyleSheet.absoluteFill, { borderRadius: 40, outlineWidth: 1400, outlineColor: 'rgba(4,6,11,0.62)', outlineStyle: 'solid' }]} />}
        {live && !found && !still && (
          <View style={{ position: 'absolute', inset: 10, borderRadius: 32, overflow: 'hidden' }}>
            <Animated.View style={beam}><LinearGradient colors={['rgba(211,219,232,0)', 'rgba(211,219,232,0.42)', 'rgba(211,219,232,0)']} style={{ height: 90 }} /></Animated.View>
          </View>
        )}
        <Corner at={{ left: 0, top: 0 }} turn={0} /><Corner at={{ right: 0, top: 0 }} turn={90} /><Corner at={{ right: 0, bottom: 0 }} turn={180} /><Corner at={{ left: 0, bottom: 0 }} turn={270} />
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          {found ? <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><Icon n="check" size={34} w={2.4} /></View>
            : !live && <Mark size={84} c="rgba(211,219,232,0.5)" w={4} />}
        </View>
      </Animated.View>

      <View style={{ paddingTop: inset.top + 10, paddingHorizontal: 22 }}><Header title="Scan" /></View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24, paddingBottom: inset.bottom + 18, paddingHorizontal: 22, minHeight: SHEET + inset.bottom }}>
        <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', flex: 1, justifyContent: 'space-between', gap: 18 }}>
          <View accessibilityLiveRegion="polite">
            <T size={26} w="m" c={message ? C.red : C.text} center accessibilityRole="header">{found ? 'Got it' : message ? 'Can’t use that' : 'Scan to pay'}</T>
            <T size={15} c={C.grey} center style={{ marginTop: 4 }}>{message ?? (live ? 'Address, money link or contract' : 'Pictures are never saved')}</T>
          </View>
          {live ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Tool n="photo" title="Photo" onPress={photo} /><Tool n="copy" title="Paste" onPress={paste} />
              <Tool n="torch" title="Light" on={torch} onPress={() => setTorch(!torch)} /><Tool n="qr" title="My code" onPress={() => router.replace('/receive')} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}><Btn title={settings ? 'Open settings' : 'Allow camera'} onPress={() => (settings ? void Linking.openSettings() : void ask())} /></View>
              {([['photo', 'Photo', photo], ['copy', 'Paste', paste]] as const).map(([n, title, go]) => (
                <Press key={n} accessibilityLabel={title} onPress={() => void go()} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}><Icon n={n} /></Press>
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const Corner = ({ at, turn }: { at: object; turn: number }) => (
  <View style={[{ position: 'absolute', width: 64, height: 64, transform: [{ rotate: `${turn}deg` }] }, at]}>
    <Svg width={64} height={64} viewBox="0 0 64 64" fill="none"><Path d="M3 60 V40 A37 37 0 0 1 40 3 H60" stroke={C.white} strokeWidth={5} strokeLinecap="round" /></Svg>
  </View>
);

const Tool = ({ n, title, on, onPress }: { n: IconName; title: string; on?: boolean; onPress: () => void }) => (
  <Press accessibilityLabel={title} aria-pressed={on} onPress={onPress} style={{ width: 76, alignItems: 'center', gap: 7 }}>
    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: on ? C.solid : C.mist, alignItems: 'center', justifyContent: 'center' }}><Icon n={n} c={on ? C.onSolid : C.text} /></View>
    <T size={14} w="m" center numberOfLines={1} maxFontSizeMultiplier={1.2}>{title}</T>
  </Press>
);
