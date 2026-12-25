import type { ImageSource } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bg, C, IconBtn, T } from './kit';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

/** Colours the clock and battery for the screen in front. Hidden tabs stay mounted, so they must not have a say. */
export const Clock = ({ dark }: { dark?: boolean }) => (useIsFocused() ? <StatusBar style={dark && !C.dark ? 'dark' : 'light'} /> : null);

export function Header({ title, light, right }: { title?: string; light?: boolean; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50, gap: 8 }}>
      <IconBtn n="back" label="Back" onPress={goBack} light={light} />
      <T size={18} w="m" c={light ? C.text : C.white} center style={{ flex: 1 }} accessibilityRole="header">{title ?? ''}</T>
      {right ?? <View style={{ width: 48 }} />}
    </View>
  );
}

/** A page moves only when its content is taller than the screen. Spread onto a ScrollView. */
export function useFit() {
  const [box, setBox] = useState(0), [content, setContent] = useState(0);
  return {
    scrollEnabled: content > box + 1, overScrollMode: 'never' as const, bounces: false, showsVerticalScrollIndicator: false, scrollEventThrottle: 32,
    onLayout: (e: LayoutChangeEvent) => setBox(e.nativeEvent.layout.height),
    onContentSizeChange: (_: number, h: number) => setContent(h),
  };
}

/** A strip behind the clock, camera hole and battery once a page scrolls, so its text never runs into them. */
export function useTopBar(color: string, img?: ImageSource) {
  const { top } = useSafeAreaInsets();
  const [on, setOn] = useState(false);
  return {
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => setOn(e.nativeEvent.contentOffset.y > 10),
    bar: on ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: color, overflow: 'hidden' }}>{img && <Bg img={img} />}</View> : null,
  };
}

/** One scrolling page with an optional fixed footer. Content is centred and capped on wide screens. */
export function Page({ children, footer, light, img, scroll = true }: { children: ReactNode; footer?: ReactNode; light?: boolean; img?: ImageSource; scroll?: boolean }) {
  const inset = useSafeAreaInsets();
  const top = useTopBar(light ? C.paper : C.night, img), fit = useFit();
  const wide = { width: '100%', maxWidth: 560, alignSelf: 'center' } as const;
  const pad = { paddingTop: inset.top + 10, paddingHorizontal: 22 };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: light ? C.paper : C.night }}>
      <Clock dark={light} />
      {img && <Bg img={img} />}
      {scroll
        ? <ScrollView {...fit} onScroll={top.onScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[wide, pad, { flexGrow: 1, paddingBottom: 24 }]}>{children}</ScrollView>
        : <View style={[wide, pad, { flex: 1 }]}>{children}</View>}
      {top.bar}
      {footer && <View style={[wide, { paddingHorizontal: 22, paddingTop: 8, paddingBottom: inset.bottom + 16, gap: 6 }]}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}

/** The white sheet that rises over a dark header and fills the rest of the page. */
export function Rise({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return <View style={{ flex: 1, marginTop: 20, marginHorizontal: -22, marginBottom: -24, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.paper, paddingHorizontal: 22, paddingTop: 18, paddingBottom: bottom + 18 }}>{children}</View>;
}
