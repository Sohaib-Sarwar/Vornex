import { createRecoveryPhrase, isEasyPin } from '@vornex/core';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { saveWallet } from '@/lib/store';
import { Btn, C, GLASS, IMG, Press, T } from '@/ui/kit';
import { Chip, Words } from '@/ui/phrase';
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
  const chips = useMemo(() => shuffle([...asks.map((i) => words[i]!), ...shuffle(words.filter((w) => !asks.some((i) => words[i] === w))).slice(0, 3)]), [asks, words]);
  const [step, setStep] = useState<'show' | 'check' | 'pin' | 'again'>('show');
  const [shown, setShown] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [wrong, setWrong] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const pick = (w: string) => {
    const next = [...picked, w];
    setWrong(false);
    if (next.length < asks.length) return setPicked(next);
    if (next.every((x, k) => x === words[asks[k]!])) return setStep('pin');
    setWrong(true); setPicked([]);
  };

  if (step === 'show') {
    return (
      <Page img={IMG.send} footer={<Btn kind="white" title="I wrote them down" disabled={!shown} onPress={() => { setPicked([]); setWrong(false); setStep('check'); }} />}>
        <Header />
        <T size={34} w="m" c={C.white} style={{ marginTop: 14 }} accessibilityRole="header">Your 12 words</T>
        <T size={16} c={C.soft} style={{ marginTop: 8, marginBottom: 20 }}>Write them on paper, in order. Anyone who has them can take your money.</T>
        <Words words={words} covered={!shown} onShow={() => setShown(true)} />
      </Page>
    );
  }
  if (step === 'check') {
    return (
      <Page img={IMG.send} footer={<Btn kind="plainLight" title="Show the words again" onPress={() => setStep('show')} />}>
        <Header />
        <T size={34} w="m" c={C.white} style={{ marginTop: 14 }} accessibilityRole="header">Check your words</T>
        <T size={16} c={wrong ? C.down : C.soft} style={{ marginTop: 8, marginBottom: 20 }} accessibilityLiveRegion="polite">{wrong ? 'Not a match. Check your paper.' : 'Tap the word for each number.'}</T>
        <View style={{ gap: 8 }}>
          {asks.map((i, k) => (
            <Press key={i} onPress={() => setPicked(picked.slice(0, k))} accessibilityLabel={`Word ${i + 1}, ${picked[k] ?? 'empty'}`}
              style={[GLASS, { minHeight: 62, borderRadius: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }, k === picked.length && { borderColor: C.white, backgroundColor: 'rgba(255,255,255,0.22)' }]}>
              <T size={16} c={C.soft} style={{ width: 74 }}>Word {i + 1}</T><T size={19} w="m" c={C.white}>{picked[k] ?? ''}</T>
            </Press>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 24, justifyContent: 'center' }}>
          {chips.map((w) => <Chip key={w} word={w} used={picked.includes(w)} onPress={() => pick(w)} />)}
        </View>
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
