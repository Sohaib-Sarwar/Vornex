import { Image, type ImageSource } from 'expo-image';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export const C = {
  ink: '#07090E', night: '#06080D', white: '#FFFFFF', mist: '#EEF1F5', line: '#DDE2E9',
  grey: '#5C6575', soft: '#D3DBE8', steel: '#A9B7CE', deep: '#2B4A8C', red: '#B3271A', redSoft: '#FFD9D3', green: '#1B6B48',
};
const FONT = { r: 'Geist_400Regular', m: 'Geist_500Medium', s: 'Geist_600SemiBold' };

export const IMG = {
  welcome: require('../../assets/img/welcome.webp') as ImageSource,
  hero: require('../../assets/img/hero.webp') as ImageSource,
  send: require('../../assets/img/send.webp') as ImageSource,
  stop: require('../../assets/img/stop.webp') as ImageSource,
  metal: require('../../assets/img/metal.webp') as ImageSource,
  object: require('../../assets/img/object.webp') as ImageSource,
  stand: require('../../assets/img/stand.webp') as ImageSource,
};
const PHOTO: Record<string, ImageSource> = {
  ammi: require('../../assets/people/ammi.webp'), bilal: require('../../assets/people/bilal.webp'),
  hira: require('../../assets/people/hira.webp'), usman: require('../../assets/people/usman.webp'),
  sana: require('../../assets/people/sana.webp'), hamza: require('../../assets/people/hamza.webp'),
  dada: require('../../assets/people/dada.webp'), me: require('../../assets/people/me.webp'),
};

interface TProps extends TextProps { size?: number; w?: 'r' | 'm' | 's'; c?: string; center?: boolean; lh?: number }
/** Large type is set tight, small type normally. Text follows the phone's font size setting. */
export function T({ size = 16, w = 'r', c = C.ink, center, lh, style, ...rest }: TProps) {
  const s: TextStyle = {
    fontFamily: FONT[w], fontSize: size, color: c, letterSpacing: size >= 40 ? -size * 0.05 : size >= 20 ? -size * 0.02 : 0,
    lineHeight: Math.round(size * (lh ?? (size >= 30 ? 1.08 : 1.4))), textAlign: center ? 'center' : 'left',
  };
  return <Text maxFontSizeMultiplier={size >= 30 ? 1.15 : 1.6} {...rest} style={[s, style]} />;
}

const ICONS = {
  up: 'M7 17 L17 7 M9 7 H17 V15', down: 'M17 7 L7 17 M15 17 H7 V9',
  link: 'M10 14 A4 4 0 0 0 15.7 14 L18.5 11.200 A4 4 0 0 0 12.800 5.500 L11.500 6.800 M14 10 A4 4 0 0 0 8.300 10 L5.500 12.800 A4 4 0 0 0 11.200 18.500 L12.500 17.200',
  home: 'M4 11 L12 4 L20 11 V20 H4 Z', list: 'M4 7 H20 M4 12 H20 M4 17 H14',
  people: 'M9 11 A3.5 3.5 0 1 0 9 4 A3.5 3.5 0 0 0 9 11 Z M3 20 C3 13.5 15 13.5 15 20 M16 5 A3 3 0 0 1 16 11 M18 15 C20 16 21 17.5 21 20',
  shield: 'M12 3 L20 6 V12 C20 17 16 20 12 21 C8 20 4 17 4 12 V6 Z', scan: 'M4 8 V4 H8 M16 4 H20 V8 M20 16 V20 H16 M8 20 H4 V16 M4 12 H20',
  back: 'M15 5 L8 12 L15 19', next: 'M9 5 L16 12 L9 19', plus: 'M12 5 V19 M5 12 H19', close: 'M6 6 L18 18 M18 6 L6 18',
  erase: 'M9 6 H20 V18 H9 L3 12 Z M12 10 L16 14 M16 10 L12 14', warn: 'M12 4 L21 20 H3 Z M12 10 V14 M12 17 V17.2', check: 'M5 12.5 L10 17.5 L19 7',
  chat: 'M4 5 H20 V16 H11 L6 20 V16 H4 Z', copy: 'M9 9 H20 V20 H9 Z M5 15 H4 V4 H15 V5', chart: 'M4 17 L9 11 L13 14 L20 6', search: 'M11 18 A7 7 0 1 0 11 4 A7 7 0 0 0 11 18 Z M16 16 L20 20',
  swap: 'M7 4 V19 M3.500 15.500 L7 19 L10.500 15.500 M17 20 V5 M13.500 8.500 L17 5 L20.500 8.500', finger: 'M6 11 A6 6 0 0 1 18 11 V14 M9 20 C10 17 9 14 9 11 A3 3 0 0 1 15 11 C15 15 15 17 13.500 20 M12 11 V14 C12 17 11.800 18.500 11.300 20.500 M6 14 C6 16 5.800 17 5.300 18',
  usd: 'M12 4 V20 M16 8.500 C16 5 8 5 8 8.700 C8 12.300 16 11.700 16 15.300 C16 19 8 19 8 15.500', eth: 'M12 3 L18 12 L12 21 L6 12 Z M6 12 L12 14.500 L18 12', btc: 'M8 5 V19 M8 5 H13 A3.500 3.500 0 0 1 13 12 H8 M13 12 A3.500 3.500 0 0 1 13 19 H8 M10 3 V5 M10 19 V21',
  photo: 'M6 4 H18 A2 2 0 0 1 20 6 V18 A2 2 0 0 1 18 20 H6 A2 2 0 0 1 4 18 V6 A2 2 0 0 1 6 4 Z M4 16 L9 11 L18 20 M14 9 V9.200', qr: 'M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z M14 14 V16 M20 14 V20 H17 M14 20 V20.200',
  reload: 'M20 12 A8 8 0 1 1 17.500 6.200 M20 4 V9 H15',
  file: 'M6 3 H14 L18 7 V21 H6 Z M9 12 H15 M9 16 H15', torch: 'M8 3 H16 V7 L14 11 V21 H10 V11 L8 7 Z',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ n, size = 22, c = C.ink, w = 1.8 }: { n: IconName; size?: number; c?: string; w?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none"><Path d={ICONS[n]} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
export const Mark = ({ size = 30, c = C.white, w = 5.6 }: { size?: number; c?: string; w?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    {['M8 12 L32 54 L40.2 39.6', 'M46.6 28.5 L56 12', 'M56 52 L32 10 L23.8 24.4', 'M17.4 35.5 L8 52'].map((d) => (
      <Path key={d} d={d} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    ))}
  </Svg>
);

interface PProps extends Omit<PressableProps, 'style' | 'children'> { style?: StyleProp<ViewStyle>; children?: ReactNode }
export const Press = ({ style, children, disabled, ...rest }: PProps) => (
  <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled: !!disabled }} {...rest}
    style={({ pressed }) => [style, pressed && { opacity: 0.72, transform: [{ scale: 0.985 }] }, disabled && { opacity: 0.4 }]}>
    {children}
  </Pressable>
);

export const GLASS: ViewStyle = { backgroundColor: 'rgba(255,255,255,0.13)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' };
const center: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

export const IconBtn = ({ n, label, onPress, light }: { n: IconName; label: string; onPress: () => void; light?: boolean }) => (
  <Press accessibilityLabel={label} onPress={onPress} style={[{ width: 48, height: 48, borderRadius: 24 }, center, light ? { backgroundColor: C.mist } : GLASS]}>
    <Icon n={n} size={21} c={light ? C.ink : C.white} />
  </Press>
);

/** kind: white and glass sit on dark backgrounds; ink and mist sit on white. */
export function Btn({ title, onPress, kind = 'ink', disabled, busy }: { title: string; onPress: () => void; kind?: 'white' | 'ink' | 'mist' | 'glass' | 'plain' | 'plainLight'; disabled?: boolean; busy?: boolean }) {
  const look: Record<string, [ViewStyle, string]> = {
    white: [{ backgroundColor: C.white }, C.ink], ink: [{ backgroundColor: C.ink }, C.white], mist: [{ backgroundColor: C.mist }, C.ink],
    glass: [GLASS, C.white], plain: [{}, C.ink], plainLight: [{}, C.white],
  };
  const [box, color] = look[kind]!;
  const plain = kind.startsWith('plain');
  return (
    <Press onPress={onPress} disabled={disabled || busy} accessibilityLabel={title}
      style={[{ minHeight: plain ? 48 : 60, borderRadius: 30, paddingHorizontal: 20, alignSelf: 'stretch' }, center, box]}>
      <T size={17} w={plain ? 'm' : 's'} c={color} center>{busy ? 'One moment…' : title}</T>
    </Press>
  );
}

export function PillBtn({ title, n, onPress, light }: { title: string; n: IconName; onPress: () => void; light?: boolean }) {
  return (
    <Press onPress={onPress} accessibilityLabel={title}
      style={[{ flex: 1, height: 60, borderRadius: 30, paddingLeft: 6, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }, light ? { backgroundColor: C.white } : GLASS]}>
      <View style={[{ width: 48, height: 48, borderRadius: 24, backgroundColor: light ? C.ink : 'rgba(255,255,255,0.16)' }, center]}><Icon n={n} size={20} c={C.white} /></View>
      <T size={17} w="s" c={light ? C.ink : C.white} numberOfLines={1} style={{ flexShrink: 1 }}>{title}</T>
    </Press>
  );
}

export function Avatar({ name, photo, size = 48 }: { name: string; photo?: string; size?: number }) {
  const box: ViewStyle = { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#33415C' };
  const src = photo ? PHOTO[photo] : undefined;
  if (src) return <View style={box}><Image source={src} style={{ width: size, height: size }} /></View>;
  return <View style={[box, center]}><T size={Math.round(size * 0.38)} w="m" c={C.white} maxFontSizeMultiplier={1}>{name.startsWith('0x') ? '#' : (name[0] ?? '?').toUpperCase()}</T></View>;
}

/** Plain marks in our own colours, not the coins' logos. */
export const CoinMark = ({ c, size = 48 }: { c: 'usdc' | 'eth' | 'btc'; size?: number }) => (
  <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: { usdc: C.deep, eth: C.ink, btc: '#5C6575' }[c] }, center]}><Icon n={c === 'usdc' ? 'usd' : c} size={size * 0.5} c={C.white} /></View>
);

export const Bg = ({ img }: { img: ImageSource }) => <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />;

export const Line = ({ label, value, dark, onPress }: { label: string; value: string; dark?: boolean; onPress?: () => void }) => {
  const row = (
    <View accessible={!onPress} accessibilityLabel={onPress ? undefined : `${label}: ${value}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 20, paddingVertical: 13 }}>
      <T size={16} c={dark ? C.steel : C.grey}>{label}</T>
      <T size={16} w="m" c={dark ? C.white : C.ink} style={{ flexShrink: 1, textAlign: 'right', textDecorationLine: onPress ? 'underline' : 'none' }}>{value}</T>
    </View>
  );
  return onPress ? <Press onPress={onPress} accessibilityLabel={`${label}: ${value}`}>{row}</Press> : row;
};
