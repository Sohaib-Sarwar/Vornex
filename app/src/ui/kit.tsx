import { Image, type ImageSource } from 'expo-image';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { COIN_IDS, COINS, type Coin, type Net } from '@/lib/coins';

const LIGHT = {
  /** pages, cards on a dark header, round holders on grey, soft blocks */
  paper: '#FFFFFF', card: '#FFFFFF', chip: '#FFFFFF', mist: '#EEF1F5', line: '#DDE2E9',
  text: '#07090E', grey: '#5C6575', solid: '#07090E', onSolid: '#FFFFFF', night: '#06080D',
  red: '#B3271A', green: '#1B6B48', spark: '#2B4A8C',
};
const DARK: typeof LIGHT = {
  paper: '#000000', card: '#14171D', chip: '#2A303B', mist: '#14171D', line: '#2D333E',
  text: '#F3F5F9', grey: '#98A2B3', solid: '#FFFFFF', onSolid: '#07090E', night: '#000000',
  red: '#FF8F80', green: '#5FCB9D', spark: '#8FB0F5',
};
/** Colours. The first group never changes, the rest follows the light or dark theme. */
export const C = { ink: '#07090E', white: '#FFFFFF', soft: '#D3DBE8', steel: '#A9B7CE', deep: '#2B4A8C', stop: '#B3271A', redSoft: '#FFD9D3', /** gain and loss on a dark header */ up: '#6FD6A8', down: '#FF9A8C', dark: false, ...LIGHT };
/** Call before drawing. The app root draws everything again when the theme changes. */
export const applyTheme = (dark: boolean) => { Object.assign(C, dark ? DARK : LIGHT, { dark }); };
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
  mom: require('../../assets/people/mother.webp'), bilal: require('../../assets/people/bilal.webp'),
  hira: require('../../assets/people/hira.webp'), usman: require('../../assets/people/usman.webp'),
  sana: require('../../assets/people/sana.webp'), hamza: require('../../assets/people/hamza.webp'),
  dada: require('../../assets/people/dada.webp'), me: require('../../assets/people/me.webp'),
};

interface TProps extends TextProps { size?: number; w?: 'r' | 'm' | 's'; c?: string; center?: boolean; lh?: number }
/** Large type is set tight, small type normally. Text follows the phone's font size setting. */
export function T({ size = 16, w = 'r', c = C.text, center, lh, style, ...rest }: TProps) {
  const s: TextStyle = {
    fontFamily: FONT[w], fontSize: size, color: c, letterSpacing: size >= 40 ? -size * 0.022 : size >= 20 ? -size * 0.012 : 0,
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
  coins: 'M12 8.500 C16.400 8.500 20 7.300 20 5.750 C20 4.200 16.400 3 12 3 C7.600 3 4 4.200 4 5.750 C4 7.300 7.600 8.500 12 8.500 Z M4 5.750 V12 C4 13.550 7.600 14.750 12 14.750 C16.400 14.750 20 13.550 20 12 V5.750 M4 12 V18.250 C4 19.800 7.600 21 12 21 C16.400 21 20 19.800 20 18.250 V12',
  edit: 'M4 20 H8 L19 9 L15 5 L4 16 Z M13 7 L17 11', keypad: 'M6 5h.01 M12 5h.01 M18 5h.01 M6 11h.01 M12 11h.01 M18 11h.01 M6 17h.01 M12 17h.01 M18 17h.01', save: 'M7 4 H17 V20 L12 16 L7 20 Z',
  block: 'M12 3 L20 7.500 V16.500 L12 21 L4 16.500 V7.500 Z M4 7.500 L12 12 L20 7.500 M12 12 V21',
  download: 'M12 3.500 V15 M7.500 10.500 L12 15 L16.500 10.500 M4.500 16 V18 A2.500 2.500 0 0 0 7 20.500 H17 A2.500 2.500 0 0 0 19.500 18 V16',
  eye: 'M2.500 12 C5 7.500 8.300 5.500 12 5.500 C15.700 5.500 19 7.500 21.500 12 C19 16.500 15.700 18.500 12 18.500 C8.300 18.500 5 16.500 2.500 12 Z M12 9 A3 3 0 1 1 12 15 A3 3 0 0 1 12 9',
  eyeOff: 'M2.500 9 C5 12.500 8.300 14.500 12 14.500 C15.700 14.500 19 12.500 21.500 9 M5.500 12.200 L3.500 15 M9.500 14.200 L8.600 17.600 M14.500 14.200 L15.400 17.600 M18.500 12.200 L20.500 15',
  moon: 'M20 14.200 A8.300 8.300 0 1 1 9.800 4 A6.600 6.600 0 0 0 20 14.200 Z',
  share: 'M12 15 V4 M7.500 8 L12 3.500 L16.500 8 M5 13 V18 A2.500 2.500 0 0 0 7.500 20.500 H16.500 A2.500 2.500 0 0 0 19 18 V13',
  reload: 'M20 12 A8 8 0 1 1 17.500 6.200 M20 4 V9 H15',
  file: 'M6 3 H14 L18 7 V21 H6 Z M9 12 H15 M9 16 H15', torch: 'M8 3 H16 V7 L14 11 V21 H10 V11 L8 7 Z',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ n, size = 22, c = C.text, w = 1.8 }: { n: IconName; size?: number; c?: string; w?: number }) => (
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
    <Icon n={n} size={21} c={light ? C.text : C.white} />
  </Press>
);

/** kind: white and glass sit on dark backgrounds; ink and mist sit on white. */
export function Btn({ title, onPress, kind = 'ink', disabled, busy }: { title: string; onPress: () => void; kind?: 'white' | 'ink' | 'mist' | 'glass' | 'plain' | 'plainLight'; disabled?: boolean; busy?: boolean }) {
  const look: Record<string, [ViewStyle, string]> = {
    white: [{ backgroundColor: C.white }, C.ink], ink: [{ backgroundColor: C.solid }, C.onSolid], mist: [{ backgroundColor: C.mist }, C.text],
    glass: [GLASS, C.white], plain: [{}, C.text], plainLight: [{}, C.white],
  };
  const [box, color] = look[kind]!;
  const plain = kind.startsWith('plain');
  return (
    <Press onPress={onPress} disabled={disabled || busy} accessibilityLabel={title}
      style={[{ minHeight: plain ? 48 : 60, borderRadius: 30, paddingHorizontal: plain ? 8 : 20, alignSelf: 'stretch' }, center, box]}>
      <T numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} size={17} w={plain ? 'm' : 's'} c={color} center>{busy ? 'One moment…' : title}</T>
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

/** The coins' official marks (cryptocurrency-icons, CC0; Solana from web3icons, MIT). Only ever shown for the real coin, never for a token that claims the name. */
type Stroke = [d: string, opacity?: number];
const COIN: Record<'usdc' | 'usdt' | 'eth' | 'btc' | 'bnb' | 'sol' | 'trx', { bg: string; paths: Stroke[] }> = {
  usdc: { bg: '#3E73C4', paths: [
    ['M20.022 18.124c0-2.124-1.28-2.852-3.84-3.156-1.828-.243-2.193-.728-2.193-1.578 0-.85.61-1.396 1.828-1.396 1.097 0 1.707.364 2.011 1.275a.458.458 0 00.427.303h.975a.416.416 0 00.427-.425v-.06a3.04 3.04 0 00-2.743-2.489V9.142c0-.243-.183-.425-.487-.486h-.915c-.243 0-.426.182-.487.486v1.396c-1.829.242-2.986 1.456-2.986 2.974 0 2.002 1.218 2.791 3.778 3.095 1.707.303 2.255.668 2.255 1.639 0 .97-.853 1.638-2.011 1.638-1.585 0-2.133-.667-2.316-1.578-.06-.242-.244-.364-.427-.364h-1.036a.416.416 0 00-.426.425v.06c.243 1.518 1.219 2.61 3.23 2.914v1.457c0 .242.183.425.487.485h.915c.243 0 .426-.182.487-.485V21.34c1.829-.303 3.047-1.578 3.047-3.217z'],
    ['M12.892 24.497c-4.754-1.7-7.192-6.98-5.424-11.653.914-2.55 2.925-4.491 5.424-5.402.244-.121.365-.303.365-.607v-.85c0-.242-.121-.424-.365-.485-.061 0-.183 0-.244.06a10.895 10.895 0 00-7.13 13.717c1.096 3.4 3.717 6.01 7.13 7.102.244.121.488 0 .548-.243.061-.06.061-.122.061-.243v-.85c0-.182-.182-.424-.365-.546zm6.46-18.936c-.244-.122-.488 0-.548.242-.061.061-.061.122-.061.243v.85c0 .243.182.485.365.607 4.754 1.7 7.192 6.98 5.424 11.653-.914 2.55-2.925 4.491-5.424 5.402-.244.121-.365.303-.365.607v.85c0 .242.121.424.365.485.061 0 .183 0 .244-.06a10.895 10.895 0 007.13-13.717c-1.096-3.46-3.778-6.07-7.13-7.162z'],
  ] },
  eth: { bg: '#627EEA', paths: [
    ['M16.498 4v8.87l7.497 3.35z', 0.602], ['M16.498 4L9 16.22l7.498-3.35z'], ['M16.498 21.968v6.027L24 17.616z', 0.602],
    ['M16.498 27.995v-6.028L9 17.616z'], ['M16.498 20.573l7.497-4.353-7.497-3.348z', 0.2], ['M9 16.22l7.498 4.353v-7.701z', 0.602],
  ] },
  btc: { bg: '#F7931A', paths: [['M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783L15.596 6l-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.706 2.828 1.728.43.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.538c-.533 2.147-4.148.986-5.32.695l.95-3.805c1.172.293 4.929.872 4.37 3.11zm.535-5.569c-.487 1.953-3.495.96-4.47.717l.86-3.45c.975.243 4.118.696 3.61 2.733z']] },
  usdt: { bg: '#26A17B', paths: [['M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657m0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117']] },
  bnb: { bg: '#F3BA2F', paths: [['M12.116 14.404L16 10.52l3.886 3.886 2.26-2.26L16 6l-6.144 6.144 2.26 2.26zM6 16l2.26-2.26L10.52 16l-2.26 2.26L6 16zm6.116 1.596L16 21.48l3.886-3.886 2.26 2.259L16 26l-6.144-6.144-.003-.003 2.263-2.257zM21.48 16l2.26-2.26L26 16l-2.26 2.26L21.48 16zm-3.188-.002h.002V16L16 18.294l-2.291-2.29-.004-.004.004-.003.401-.402.195-.195L16 13.706l2.293 2.293z']] },
  trx: { bg: '#EF0027', paths: [['M21.932 9.913L7.5 7.257l7.595 19.112 10.583-12.894-3.746-3.562zm-.232 1.17l2.208 2.099-6.038 1.093 3.83-3.192zm-5.142 2.973l-6.364-5.278 10.402 1.914-4.038 3.364zm-.453.934l-1.038 8.58L9.472 9.487l6.633 5.502zm.96.455l6.687-1.21-7.67 9.343.983-8.133z']] },
  sol: { bg: '#000000', paths: [['M18.4128 7.90222C18.3006 8.00534 18.1544 8.06331 18.002 8.06496H3.57973C3.06788 8.06496 2.80933 7.47961 3.16368 7.13707L5.53262 4.85345C5.64271 4.74715 5.78907 4.68664 5.94209 4.68414H20.4208C20.9379 4.68414 21.1912 5.27474 20.8316 5.61859L18.4128 7.90222Z'], ['M18.4128 19.1584C18.2999 19.2595 18.1536 19.3156 18.002 19.3159H3.57973C3.06788 19.3159 2.80933 18.7357 3.16368 18.3932L5.53262 16.1031C5.643 15.998 5.78972 15.9396 5.94209 15.9403H20.4208C20.9379 15.9403 21.1912 16.5256 20.8316 16.8682L18.4128 19.1584Z'], ['M18.4128 10.4727C18.2999 10.3716 18.1536 10.3155 18.002 10.3152H3.57973C3.06788 10.3152 2.80933 10.8954 3.16368 11.2379L5.53262 13.5281C5.64442 13.6308 5.79021 13.6889 5.94209 13.6909H20.4208C20.9379 13.6909 21.1912 13.1055 20.8316 12.763L18.4128 10.4727Z']] },
};
export const CoinMark = ({ c, size = 48 }: { c: Coin; size?: number }) => {
  const k = c === 'eth1' ? 'eth' : c, { bg, paths } = COIN[k];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: k === 'sol' && C.dark ? '#1E232C' : bg, overflow: 'hidden' }}>
      <Svg width={size} height={size} viewBox={k === 'sol' ? '-5 -5 34 34' : '0 0 32 32'}>
        {k === 'sol' && <Defs><LinearGradient id="sol" x1="3" y1="20" x2="21" y2="4" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#9945FF" /><Stop offset="0.5" stopColor="#5C9FE0" /><Stop offset="1" stopColor="#14F195" /></LinearGradient></Defs>}
        {paths.map(([d, o]) => <Path key={d} d={d} fill={k === 'sol' ? 'url(#sol)' : C.white} fillOpacity={o ?? 1} />)}
      </Svg>
    </View>
  );
};
/** A network's own logo. All but Base are known by their main coin. */
export function NetMark({ n, size = 20 }: { n: Net; size?: number }) {
  if (n === 'base') return <Svg width={size} height={size} viewBox="0 0 111 111"><Circle cx={55} cy={55} r={52} fill={C.white} /><Path fill="#0052FF" d="M54.921 110.034C85.359 110.034 110.034 85.402 110.034 55.017C110.034 24.632 85.359 0 54.921 0C26.043 0 2.353 22.171 0 50.392H72.847V59.642H0C2.353 87.863 26.043 110.034 54.921 110.034Z" /></Svg>;
  return <CoinMark c={({ eth: 'eth1', bnb: 'bnb', tron: 'trx', sol: 'sol', btc: 'btc' } as const)[n]} size={size} />;
}
/** The small network logo in the corner of a coin or a face, as in Trust Wallet and MetaMask. */
export function Badged({ n, c, size, children, ring = C.paper }: { n?: Net; c?: Coin; size: number; children: ReactNode; ring?: string }) {
  const b = Math.max(18, Math.round(size * 0.44));
  return (
    <View style={{ width: size, height: size }}>
      {children}
      <View style={[{ position: 'absolute', right: -4, bottom: -4, width: b, height: b, borderRadius: b / 2, backgroundColor: ring }, center]}>{c ? <CoinMark c={c} size={b - 4} /> : n && <NetMark n={n} size={b - 4} />}</View>
    </View>
  );
}
export const CoinOn = ({ c, size = 46, ring }: { c: Coin; size?: number; ring?: string }) => <Badged n={COINS[c].net} size={size} ring={ring}><CoinMark c={c} size={size} /></Badged>;
/** What was paid, half behind what was bought. Reads the coins from saved text such as "100.00 USDC". */
export function SwapMark({ pay = '', get = '', size = 48 }: { pay?: string; get?: string; size?: number }) {
  const coin = (text: string) => COIN_IDS.find((c) => text.endsWith(` ${COINS[c].symbol}`));
  const a = coin(pay), b = coin(get), k = size * 0.68;
  if (!a || !b) return <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.mist }, center]}><Icon n="swap" size={size * 0.42} /></View>;
  return (
    <View style={{ width: size, height: size }}>
      <CoinMark c={a} size={k} />
      <View style={{ position: 'absolute', right: -2, bottom: -2, borderRadius: size, borderWidth: 2, borderColor: C.paper }}><CoinMark c={b} size={k} /></View>
    </View>
  );
}

export const Bg = ({ img }: { img: ImageSource }) => <Image source={img} style={[StyleSheet.absoluteFill, { opacity: C.dark && img === IMG.hero ? 0.55 : 1 }]} contentFit="cover" contentPosition="top" />;

export const Line = ({ label, value, dark, onPress }: { label: string; value: string; dark?: boolean; onPress?: () => void }) => {
  const row = (
    <View accessible={!onPress} accessibilityLabel={onPress ? undefined : `${label}: ${value}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 20, paddingVertical: 11 }}>
      <T size={16} c={dark ? C.steel : C.grey}>{label}</T>
      <T size={16} w="m" c={dark ? C.white : C.text} style={{ flexShrink: 1, textAlign: 'right', textDecorationLine: onPress ? 'underline' : 'none' }}>{value}</T>
    </View>
  );
  return onPress ? <Press onPress={onPress} accessibilityLabel={`${label}: ${value}`}>{row}</Press> : row;
};

/** A round glass button with a plus, to add a person. */
export function GlassPlus({ size, dark, label, onPress }: { size: number; dark?: boolean; label: string; onPress: () => void }) {
  const r = size / 2, id = dark ? 'gd' : 'gl', [hi, lo, edge] = dark ? ['0.34', '0.08', 'rgba(255,255,255,0.42)'] : ['0.10', '0.24', C.dark ? 'rgba(255,255,255,0.3)' : 'rgba(43,74,140,0.28)'], tint = dark || C.dark ? C.white : C.deep;
  return (
    <Press accessibilityLabel={label} onPress={onPress} style={[{ width: size, height: size, borderRadius: r, overflow: 'hidden' }, center]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0.7" y2="1"><Stop offset="0" stopColor={tint} stopOpacity={hi} /><Stop offset="1" stopColor={tint} stopOpacity={lo} /></LinearGradient></Defs>
        <Circle cx={r} cy={r} r={r - 0.75} fill={`url(#${id})`} stroke={edge} strokeWidth={1.5} />
      </Svg>
      <Icon n="plus" size={size * 0.4} c={dark ? C.white : C.text} w={1.9} />
    </Press>
  );
}
