import { isEasyPin, isPhraseWord, isValidPhrase, normalizePhrase, phraseWords } from '@vornex/core';
import * as Clipboard from 'expo-clipboard';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { saveWallet } from '@/lib/store';
import { Btn, C, GLASS, IMG, Press, T } from '@/ui/kit';
import { Chip, Slots } from '@/ui/phrase';
import { PinScreen } from '@/ui/pin';
import { Header, Page } from '@/ui/screen';

export default function Import() {
  usePreventScreenCapture('phrase');
  const [words, setWords] = useState<string[]>(Array(12).fill(''));
  const [at, setAt] = useState(0); // the box being filled, 12 when all are full
  const [text, setText] = useState('');
  const [step, setStep] = useState<'words' | 'pin' | 'again'>('words');
  const [error, setError] = useState<string>();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null), full = at >= words.length;
  useEffect(() => { // after the page has slid in, or Android may leave the keyboard shut
    const t = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(t);
  }, [full]);

  if (step === 'pin') return <PinScreen key="a" title="Choose a PIN" note="6 digits" error={error} onDone={(p) => { if (isEasyPin(p)) return setError('Too easy to guess. No dates or patterns.'); setPin(p); setError(undefined); setStep('again'); }} />;
  if (step === 'again') {
    return <PinScreen key="b" title="Enter it again" note=" " busy={busy} onDone={async (p) => {
      if (p !== pin) { setError('No match. Try again.'); return setStep('pin'); }
      setBusy(true);
      await new Promise((r) => setTimeout(r, 50));
      await saveWallet(words.join(' '), p, true);
    }} />;
  }

  const place = (list: string[], from: number) => {
    const next = [...words];
    list.forEach((w, k) => { next[from + k] = w; });
    if (next.length > 24) return setError('That is more than 24 words.');
    while (next.length > 12 && next.length % 3) next.push(''); // phrases have 12, 15, 18, 21 or 24 words
    const empty = next.findIndex((w) => !w), bad = next.findIndex((w) => w && !isPhraseWord(w)), to = bad >= 0 ? bad : empty;
    setWords(next); setText(bad >= 0 ? next[bad]! : ''); setAt(to < 0 ? next.length : to);
    setError(bad >= 0 ? `Word ${bad + 1} isn’t a recovery word. Check the spelling.` : to < 0 && !isValidPhrase(next.join(' ')) ? 'These words don’t fit together. Check the order.' : undefined);
  };
  const type = (t: string) => {
    const list = normalizePhrase(t).split(' ').filter(Boolean);
    if (list.length > 1) return place(list, list.length >= 12 ? 0 : at);
    const w = list[0] ?? '', found = phraseWords(w, 2);
    if (/\s$/.test(t) && w && (isPhraseWord(w) || found.length === 1)) return place([isPhraseWord(w) ? w : found[0]!], at);
    setText(w); setError(w && !found.length ? 'No recovery word starts like that.' : undefined);
  };
  const edit = (i: number) => { setAt(i); setText(words[i] ?? ''); setError(undefined); input.current?.focus(); };
  const paste = async () => {
    const list = normalizePhrase(await Clipboard.getStringAsync()).split(' ').filter(Boolean);
    if (list.length < 12) return setError('Copy all your words first.');
    if (list.length > 24) return setError('That is more than 24 words.');
    setWords(Array(12).fill('')); place(list, 0);
  };
  const hints = phraseWords(text, 3);
  return (
    <Page img={IMG.send} footer={full
      ? <Btn kind="white" title="Continue" onPress={() => setStep('pin')} disabled={!isValidPhrase(words.join(' '))} />
      : <>
        <View style={{ minHeight: 52, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {error ? <T size={15} c={C.down} style={{ flex: 1 }} accessibilityLiveRegion="polite">{error}</T> : hints.map((w) => <Chip key={w} word={w} onPress={() => place([w], at)} />)}
        </View>
        <View style={[GLASS, { height: 60, borderRadius: 30, flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 6 }]}>
          <TextInput ref={input} value={text} onChangeText={type} submitBehavior="submit" returnKeyType="next" onSubmitEditing={() => type(`${text} `)}
            onKeyPress={(e) => { if (e.nativeEvent.key === 'Backspace' && !text && at > 0) edit(at - 1); }}
            autoCapitalize="none" autoCorrect={false} autoComplete="off" spellCheck={false} keyboardType="visible-password" importantForAutofill="no"
            accessibilityLabel={`Word ${at + 1}`} placeholder={`Word ${at + 1}`} placeholderTextColor={C.steel} cursorColor={C.white} selectionColor={C.steel}
            style={{ flex: 1, height: 58, fontSize: 18, fontFamily: 'Geist_500Medium', color: C.white }} />
          {!text && <Press onPress={() => void paste()} accessibilityLabel="Paste all words" style={{ height: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' }}><T size={16} w="s" c={C.white}>Paste</T></Press>}
        </View>
      </>}>
      <Header title="Enter your words" />
      <T size={15} center c={full && error ? C.down : C.soft} style={{ marginTop: 6, marginBottom: 16 }} accessibilityLiveRegion="polite">{full && error ? error : 'Test money only, never real savings.'}</T>
      <Slots words={words} at={at} bad={(w) => !isPhraseWord(w)} onPick={edit} />
    </Page>
  );
}
