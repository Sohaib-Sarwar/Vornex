import { usePreventScreenCapture } from 'expo-screen-capture';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Dots, Keypad } from './keypad';
import { C, IMG, T } from './kit';
import { Header, Page } from './screen';

/** Collects a 6-digit PIN and calls onDone once. `until` disables the keypad after too many wrong tries. */
export function PinScreen({ title, note, error, until = 0, busy, onDone, onFinger, below, back = true }: { title: string; note: string; error?: string; until?: number; busy?: boolean; onDone: (pin: string) => void; back?: boolean; onFinger?: () => void; below?: ReactNode }) {
  usePreventScreenCapture('pin'); // no screenshots or recordings of someone typing a PIN
  const [pin, setPin] = useState('');
  const [now, setNow] = useState(Date.now());
  const wait = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [until]);
  const press = (k: string) => {
    if (k === '<') return setPin(pin.slice(0, -1));
    if (pin.length >= 6) return;
    const next = pin + k;
    setPin(next);
    if (next.length === 6) setTimeout(() => { setPin(''); onDone(next); }, 120);
  };
  return (
    <Page img={IMG.send} scroll={false} footer={<Keypad dot={false} onFinger={onFinger} onKey={press} disabled={busy || wait > 0} />}>
      {back ? <Header /> : <View style={{ height: 50 }} />}
      <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
        <T size={34} w="m" c={C.white} center accessibilityRole="header">{title}</T>
        <T size={16} c={error || wait ? '#FFC9C2' : C.soft} center style={{ minHeight: 46 }} accessibilityLiveRegion="polite">
          {wait ? `Too many tries. Wait ${wait > 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.` : busy ? 'One moment…' : error ?? note}
        </T>
        <Dots filled={busy ? 6 : pin.length} />
        {below}
      </View>
    </Page>
  );
}
