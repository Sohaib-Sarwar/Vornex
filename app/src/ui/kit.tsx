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

// scan, qr and chat are from Hugeicons (MIT).
const ICONS = {
  up: 'M7 17 L17 7 M9 7 H17 V15', down: 'M17 7 L7 17 M15 17 H7 V9',
  link: 'M10 14 A4 4 0 0 0 15.7 14 L18.5 11.200 A4 4 0 0 0 12.800 5.500 L11.500 6.800 M14 10 A4 4 0 0 0 8.300 10 L5.500 12.800 A4 4 0 0 0 11.200 18.500 L12.500 17.200',
  home: 'M4 11 L12 4 L20 11 V20 H4 Z', list: 'M4 7 H20 M4 12 H20 M4 17 H14',
  people: 'M9 11 A3.5 3.5 0 1 0 9 4 A3.5 3.5 0 0 0 9 11 Z M3 20 C3 13.5 15 13.5 15 20 M16 5 A3 3 0 0 1 16 11 M18 15 C20 16 21 17.5 21 20',
  shield: 'M12 3 L20 6 V12 C20 17 16 20 12 21 C8 20 4 17 4 12 V6 Z', scan: 'M2.5 8.187c.104-2.1.415-3.41 1.347-4.34c.93-.932 2.24-1.243 4.34-1.347M21.5 8.187c-.104-2.1-.415-3.41-1.347-4.34c-.93-.932-2.24-1.243-4.34-1.347m0 19c2.1-.104 3.41-.415 4.34-1.347c.932-.93 1.243-2.24 1.347-4.34M8.187 21.5c-2.1-.104-3.41-.415-4.34-1.347c-.932-.93-1.243-2.24-1.347-4.34M10 13c-.932 0-1.398 0-1.765-.152a2 2 0 0 1-1.083-1.083C7 11.398 7 10.932 7 10s0-1.398.152-1.765a2 2 0 0 1 1.083-1.083C8.602 7 9.068 7 10 7s1.398 0 1.765.152a2 2 0 0 1 1.083 1.083C13 8.602 13 9.068 13 10s0 1.398-.152 1.765a2 2 0 0 1-1.083 1.083C11.398 13 10.932 13 10 13m7-6v.01M17 11v2c0 1.886 0 2.828-.586 3.414S14.886 17 13 17m-4 0H7',
  back: 'M15 5 L8 12 L15 19', next: 'M9 5 L16 12 L9 19', plus: 'M12 5 V19 M5 12 H19', close: 'M6 6 L18 18 M18 6 L6 18',
  erase: 'M9 6 H20 V18 H9 L3 12 Z M12 10 L16 14 M16 10 L12 14', warn: 'M12 4 L21 20 H3 Z M12 10 V14 M12 17 V17.2', check: 'M5 12.5 L10 17.5 L19 7',
  send: 'M12 19 V5 M6 11 L12 5 L18 11', chat: 'M12 21.5A9.5 9.5 0 1 0 2.5 12c0 1.338.164 2.56.619 3.695c.699 1.742.563 3.23-.619 4.805c1.361.664 3.368.642 4.5-.427a9.44 9.44 0 0 0 5 1.427Z M12 12h.01 M7.7 12h.01 M16.3 12h.01', copy: 'M9 9 H20 V20 H9 Z M5 15 H4 V4 H15 V5', chart: 'M4 17 L9 11 L13 14 L20 6', search: 'M11 18 A7 7 0 1 0 11 4 A7 7 0 0 0 11 18 Z M16 16 L20 20',
  swap: 'M7 4 V19 M3.500 15.500 L7 19 L10.500 15.500 M17 20 V5 M13.500 8.500 L17 5 L20.500 8.500', finger: 'M6 11 A6 6 0 0 1 18 11 V14 M9 20 C10 17 9 14 9 11 A3 3 0 0 1 15 11 C15 15 15 17 13.500 20 M12 11 V14 C12 17 11.800 18.500 11.300 20.500 M6 14 C6 16 5.800 17 5.300 18',
  usd: 'M12 4 V20 M16 8.500 C16 5 8 5 8 8.700 C8 12.300 16 11.700 16 15.300 C16 19 8 19 8 15.500', eth: 'M12 3 L18 12 L12 21 L6 12 Z M6 12 L12 14.500 L18 12', btc: 'M8 5 V19 M8 5 H13 A3.500 3.500 0 0 1 13 12 H8 M13 12 A3.500 3.500 0 0 1 13 19 H8 M10 3 V5 M10 19 V21',
  photo: 'M6 4 H18 A2 2 0 0 1 20 6 V18 A2 2 0 0 1 18 20 H6 A2 2 0 0 1 4 18 V6 A2 2 0 0 1 6 4 Z M4 16 L9 11 L18 20 M14 9 V9.200', qr: 'M3 6c0-1.414 0-2.121.44-2.56C3.878 3 4.585 3 6 3s2.121 0 2.56.44C9 3.878 9 4.585 9 6s0 2.121-.44 2.56C8.122 9 7.415 9 6 9s-2.121 0-2.56-.44C3 8.122 3 7.415 3 6Zm0 12c0-1.414 0-2.121.44-2.56C3.878 15 4.585 15 6 15s2.121 0 2.56.44C9 15.878 9 16.585 9 18s0 2.121-.44 2.56C8.122 21 7.415 21 6 21s-2.121 0-2.56-.44C3 20.122 3 19.415 3 18Z M3 12h6m3-9v5 M15 6c0-1.414 0-2.121.44-2.56C15.878 3 16.585 3 18 3s2.121 0 2.56.44C21 3.878 21 4.585 21 6s0 2.121-.44 2.56C20.122 9 19.415 9 18 9s-2.121 0-2.56-.44C15 8.122 15 7.415 15 6Z M21 12h-6c-1.414 0-2.121 0-2.56.44C12 12.878 12 13.585 12 15m0 2.77v2.768M15 15v1.5c0 1.446.784 1.5 2 1.5a1 1 0 0 1 1 1m-2 2h-1m3-6c1.414 0 2.121 0 2.56.44s.44 1.148.44 2.564s0 2.125-.44 2.565c-.32.32-.783.408-1.56.431',
  block: 'M12 3 L20 7.500 V16.500 L12 21 L4 16.500 V7.500 Z M4 7.500 L12 12 L20 7.500 M12 12 V21',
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

/** The coins' official marks (cryptocurrency-icons, CC0). Only ever shown for the real coin, never for a token that claims the name. */
type Stroke = [d: string, opacity?: number];
const COIN: Record<'usdc' | 'eth' | 'btc', { bg: string; paths: Stroke[] }> = {
  usdc: { bg: '#3E73C4', paths: [
    ['M20.022 18.124c0-2.124-1.28-2.852-3.84-3.156-1.828-.243-2.193-.728-2.193-1.578 0-.85.61-1.396 1.828-1.396 1.097 0 1.707.364 2.011 1.275a.458.458 0 00.427.303h.975a.416.416 0 00.427-.425v-.06a3.04 3.04 0 00-2.743-2.489V9.142c0-.243-.183-.425-.487-.486h-.915c-.243 0-.426.182-.487.486v1.396c-1.829.242-2.986 1.456-2.986 2.974 0 2.002 1.218 2.791 3.778 3.095 1.707.303 2.255.668 2.255 1.639 0 .97-.853 1.638-2.011 1.638-1.585 0-2.133-.667-2.316-1.578-.06-.242-.244-.364-.427-.364h-1.036a.416.416 0 00-.426.425v.06c.243 1.518 1.219 2.61 3.23 2.914v1.457c0 .242.183.425.487.485h.915c.243 0 .426-.182.487-.485V21.34c1.829-.303 3.047-1.578 3.047-3.217z'],
    ['M12.892 24.497c-4.754-1.7-7.192-6.98-5.424-11.653.914-2.55 2.925-4.491 5.424-5.402.244-.121.365-.303.365-.607v-.85c0-.242-.121-.424-.365-.485-.061 0-.183 0-.244.06a10.895 10.895 0 00-7.13 13.717c1.096 3.4 3.717 6.01 7.13 7.102.244.121.488 0 .548-.243.061-.06.061-.122.061-.243v-.85c0-.182-.182-.424-.365-.546zm6.46-18.936c-.244-.122-.488 0-.548.242-.061.061-.061.122-.061.243v.85c0 .243.182.485.365.607 4.754 1.7 7.192 6.98 5.424 11.653-.914 2.55-2.925 4.491-5.424 5.402-.244.121-.365.303-.365.607v.85c0 .242.121.424.365.485.061 0 .183 0 .244-.06a10.895 10.895 0 007.13-13.717c-1.096-3.46-3.778-6.07-7.13-7.162z'],
  ] },
  eth: { bg: '#627EEA', paths: [
    ['M16.498 4v8.87l7.497 3.35z', 0.602], ['M16.498 4L9 16.22l7.498-3.35z'], ['M16.498 21.968v6.027L24 17.616z', 0.602],
    ['M16.498 27.995v-6.028L9 17.616z'], ['M16.498 20.573l7.497-4.353-7.497-3.348z', 0.2], ['M9 16.22l7.498 4.353v-7.701z', 0.602],
  ] },
  btc: { bg: '#F7931A', paths: [['M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783L15.596 6l-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.706 2.828 1.728.43.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.538c-.533 2.147-4.148.986-5.32.695l.95-3.805c1.172.293 4.929.872 4.37 3.11zm.535-5.569c-.487 1.953-3.495.96-4.47.717l.86-3.45c.975.243 4.118.696 3.61 2.733z']] },
};
export const CoinMark = ({ c, size = 48 }: { c: 'usdc' | 'eth' | 'btc'; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: COIN[c].bg, overflow: 'hidden' }}>
    <Svg width={size} height={size} viewBox="0 0 32 32">{COIN[c].paths.map(([d, o]) => <Path key={d} d={d} fill={C.white} fillOpacity={o ?? 1} />)}</Svg>
  </View>
);
/** What was paid, half behind what was bought. Reads the coins from saved text such as "100.00 USDC". */
export function SwapMark({ pay = '', get = '', size = 48 }: { pay?: string; get?: string; size?: number }) {
  const coin = (text: string) => (['usdc', 'eth', 'btc'] as const).find((c) => text.toLowerCase().endsWith(c));
  const a = coin(pay), b = coin(get), k = size * 0.68;
  if (!a || !b) return <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.mist }, center]}><Icon n="swap" size={size * 0.42} /></View>;
  return (
    <View style={{ width: size, height: size }}>
      <CoinMark c={a} size={k} />
      <View style={{ position: 'absolute', right: -2, bottom: -2, borderRadius: size, borderWidth: 2, borderColor: C.white }}><CoinMark c={b} size={k} /></View>
    </View>
  );
}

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
