import { createRecoveryPhrase, isEasyPin } from '@vornex/core';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { saveWallet } from '@/lib/store';
import { Btn, C, Press, T } from '@/ui/kit';
import { PinScreen } from '@/ui/pin';
import { Header, Page } from '@/ui/screen';

const shuffle = <V,>(list: V[]): V[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = globalThis.crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

export default function Create() {
  usePreventScreenCapture('phrase');
  const phrase = useMemo(createRecoveryPhrase, []);
  const words = useMemo(() => phrase.split(' '), [phrase]);
  const asks = useMemo(() => shuffle([...words.keys()]).slice(0, 3).sort((a, b) => a - b), [words]);
  const choices = useMemo(() => asks.map((i) => shuffle([words[i]!, ...shuffle(words.filter((w) => w !== words[i])).slice(0, 3)])), [asks, words]);
  const [step, setStep] = useState<'show' | 'check' | 'pin' | 'again'>('show');
  const [n, setN] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (step === 'show') {
    return (
      <Page light footer={<Btn title="I wrote them down" onPress={() => setStep('check')} />}>
        <Header light />
        <T size={34} w="m" style={{ marginTop: 18 }} accessibilityRole="header">Write down these 12 words</T>
        <T size={16} c={C.grey} style={{ marginTop: 10 }}>On paper only. Anyone who sees them can take your money.</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 24, backgroundColor: C.mist, borderRadius: 24, paddingVertical: 12 }}>
          {words.map((w, i) => (
            <View key={i} style={{ width: '50%', flexDirection: 'row', paddingVertical: 9, paddingHorizontal: 20, gap: 10 }}>
              <T size={17} c={C.grey} style={{ width: 24 }}>{i + 1}</T><T size={17} w="s">{w}</T>
            </View>
          ))}
        </View>
      </Page>
    );
  }
  if (step === 'check') {
    const i = asks[n]!;
    return (
      <Page light>
        <Header light />
        <T size={34} w="m" style={{ marginTop: 18 }} accessibilityRole="header">Which one is word {i + 1}?</T>
        <T size={16} c={wrong ? C.red : C.grey} style={{ marginTop: 10, marginBottom: 24 }}>{wrong ? 'Not that one. Check your paper.' : `${n + 1} of 3`}</T>
        <View style={{ gap: 10 }}>
          {choices[n]!.map((w) => (
            <Press key={w} onPress={() => {
              if (w !== words[i]) return setWrong(true);
              setWrong(false);
              if (n === 2) setStep('pin'); else setN(n + 1);
            }} style={{ minHeight: 62, borderRadius: 20, backgroundColor: C.mist, justifyContent: 'center', paddingHorizontal: 22 }}>
              <T size={18} w="m">{w}</T>
            </Press>
          ))}
        </View>
        <View style={{ marginTop: 14 }}><Btn kind="plain" title="Show the words again" onPress={() => { setWrong(false); setStep('show'); }} /></View>
      </Page>
    );
  }
  if (step === 'pin') return <PinScreen key="a" title="Choose a PIN" note="6 digits" error={error} onDone={(p) => { if (isEasyPin(p)) return setError('Too easy to guess. No dates or patterns.'); setPin(p); setError(undefined); setStep('again'); }} />;
  return (
    <PinScreen key="b" title="Enter it again" note=" " busy={busy} onDone={async (p) => {
      if (p !== pin) { setError('No match. Try again.'); return setStep('pin'); }
      setBusy(true);
      await new Promise((r) => setTimeout(r, 50));
      await saveWallet(phrase, p, true);
    }} />
  );
}
