import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { Bg, C, IMG, T } from './kit';

const SIZE = 108; // the same size and place as the system's splash picture, so the two join without a jump
const HALF = { down: ['M8 12 L32 54 L40.2 39.6', 'M46.6 28.5 L56 12'], up: ['M56 52 L32 10 L23.8 24.4', 'M17.4 35.5 L8 52'] };
const Half = ({ d }: { d: string[] }) => (
  <Svg width={SIZE} height={SIZE} viewBox="0 0 64 64" fill="none">{d.map((p) => <Path key={p} d={p} stroke={C.white} strokeWidth={5.6} strokeLinecap="round" strokeLinejoin="round" />)}</Svg>
);

/** The opening: the logo's two halves part, then lock together, like the two ends of a money link. */
export function Intro({ onShown, onDone }: { onShown: () => void; onDone: () => void }) {
  const still = useReducedMotion();
  const gap = useSharedValue(0), light = useSharedValue(0), ring = useSharedValue(0), name = useSharedValue(0), out = useSharedValue(0);
  const begun = useRef(false);
  /** Starts once the first picture is on the glass, so a slow phone still shows the whole movement. */
  const begin = () => {
    if (begun.current) return;
    begun.current = true;
    onShown();
    requestAnimationFrame(() => setTimeout(play, 140));
  };
  const play = () => {
    const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
    light.value = withTiming(1, { duration: 500 });
    if (!still) {
      gap.value = withSequence(withDelay(60, withTiming(1, { duration: 280, easing: ease })), withTiming(0, { duration: 230, easing: Easing.in(Easing.cubic) }, (ok) => { if (ok) scheduleOnRN(click); }));
      ring.value = withDelay(570, withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) }));
    }
    name.value = withDelay(still ? 0 : 620, withTiming(1, { duration: 380, easing: ease }));
    out.value = withDelay(still ? 700 : 1330, withTiming(1, { duration: 280 }, () => scheduleOnRN(onDone)));
  };
  const click = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  const all = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ scale: 1 + out.value * 0.05 }] }));
  const sky = useAnimatedStyle(() => ({ opacity: light.value }));
  const down = useAnimatedStyle(() => ({ transform: [{ translateY: -gap.value * 22 }] }));
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: gap.value * 22 }] }));
  const wave = useAnimatedStyle(() => ({ opacity: ring.value === 0 ? 0 : 0.5 * (1 - ring.value), transform: [{ scale: 0.7 + ring.value * 1.5 }] }));
  const word = useAnimatedStyle(() => ({ opacity: name.value, transform: [{ translateY: 14 - name.value * 14 }] }));
  return (
    <Animated.View onLayout={begin} accessible accessibilityLabel="Vornex" style={[StyleSheet.absoluteFill, { backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' }, all]}>
      <Animated.View style={[StyleSheet.absoluteFill, sky]}><Bg img={IMG.welcome} /></Animated.View>
      <View style={{ width: SIZE, height: SIZE }}>
        <Animated.View style={[{ position: 'absolute', inset: -16, borderRadius: SIZE, borderWidth: 2, borderColor: C.steel }, wave]} />
        <Animated.View style={[{ position: 'absolute' }, down]}><Half d={HALF.down} /></Animated.View>
        <Animated.View style={[{ position: 'absolute' }, up]}><Half d={HALF.up} /></Animated.View>
        <Animated.View style={[{ position: 'absolute', top: SIZE + 14, left: -60, right: -60 }, word]}><T size={34} w="m" c={C.white} center maxFontSizeMultiplier={1}>Vornex</T></Animated.View>
      </View>
    </Animated.View>
  );
}
