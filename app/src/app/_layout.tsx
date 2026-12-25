import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { Intro } from '@/ui/intro';
import { applyTheme, C } from '@/ui/kit';
import { setPending, usePending } from '@/lib/pending';
import { getState, lock, refresh, start, useStore } from '@/lib/store';

void SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const [fonts, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold });
  const { ready, mode, locked, dark } = useStore();
  applyTheme(dark);
  const [intro, setIntro] = useState(true);
  const loaded = ready && (fonts || !!fontError);

  useEffect(() => { void start(); }, []);
  useEffect(() => {
    let left = 0;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') left = Date.now();
      if (s === 'active' && left) {
        if (Date.now() - left >= getState().lockAfter * 1000) lock();
        else void refresh();
        left = 0;
      }
    });
    return () => sub.remove();
  }, []);

  const inside = mode !== 'none' && !locked;
  const pending = usePending();
  useEffect(() => {
    if (!loaded || !inside || !pending) return;
    const t = setTimeout(() => { router.push({ pathname: '/claim', params: pending }); setPending(null); }, 300); // after the tabs exist
    return () => clearTimeout(t);
  }, [loaded, inside, pending]);

  if (!loaded) return null;
  return (
    <>
      <StatusBar style="light" />
      <Stack key={dark ? 'dark' : 'light'} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.night }, animation: 'slide_from_right' }}>
        <Stack.Protected guard={mode === 'none'}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="create" />
          <Stack.Screen name="import" />
        </Stack.Protected>
        <Stack.Protected guard={mode === 'wallet' && locked}>
          <Stack.Screen name="unlock" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={inside}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="send" />
          <Stack.Screen name="review" />
          <Stack.Screen name="stopped" options={{ animation: 'fade' }} />
          <Stack.Screen name="tx" />
          <Stack.Screen name="track" />
          <Stack.Screen name="account" />
          <Stack.Screen name="secret" />
          <Stack.Screen name="security" />
          <Stack.Screen name="coin" />
          <Stack.Screen name="pay" />
          <Stack.Screen name="receive" />
          <Stack.Screen name="scan" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="contract" />
          <Stack.Screen name="claim" />
          <Stack.Screen name="swap" />
          <Stack.Screen name="fingerprint" />
          <Stack.Screen name="prices" />
          <Stack.Screen name="helper" />
          <Stack.Screen name="person" />
        </Stack.Protected>
      </Stack>
      {intro && <Intro onShown={() => SplashScreen.hide()} onDone={() => setIntro(false)} />}
    </>
  );
}
