import { isEasyPin, isValidPhrase, normalizePhrase } from '@vornex/core';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { saveWallet } from '@/lib/store';
import { Btn, C, T } from '@/ui/kit';
import { PinScreen } from '@/ui/pin';
import { Header, Page } from '@/ui/screen';

export default function Import() {
  usePreventScreenCapture('phrase');
  const [text, setText] = useState('');
  const [step, setStep] = useState<'words' | 'pin' | 'again'>('words');
  const [error, setError] = useState<string>();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);

  if (step === 'pin') return <PinScreen key="a" title="Choose a PIN" note="6 digits" error={error} onDone={(p) => { if (isEasyPin(p)) return setError('Too easy to guess. No dates or patterns.'); setPin(p); setError(undefined); setStep('again'); }} />;
  if (step === 'again') {
    return <PinScreen key="b" title="Enter it again" note=" " busy={busy} onDone={async (p) => {
      if (p !== pin) { setError('No match. Try again.'); return setStep('pin'); }
      setBusy(true);
      await new Promise((r) => setTimeout(r, 50));
      await saveWallet(normalizePhrase(text), p, true);
    }} />;
  }
  const next = () => (isValidPhrase(text) ? (setError(undefined), setStep('pin')) : setError('Not a valid phrase. Check spelling and order.'));
  return (
    <Page light footer={<Btn title="Continue" onPress={next} disabled={!text.trim()} />}>
      <Header light />
      <T size={34} w="m" style={{ marginTop: 18 }} accessibilityRole="header">Enter your recovery phrase</T>
      <T size={16} c={C.grey} style={{ marginTop: 10, marginBottom: 20 }}>Test money only. Don’t use a phrase that holds real savings.</T>
      <TextInput value={text} onChangeText={(t) => { setText(t); setError(undefined); }} multiline autoCapitalize="none" autoCorrect={false} autoComplete="off" spellCheck={false}
        keyboardType="visible-password" importantForAutofill="no" accessibilityLabel="Recovery phrase" placeholder="word one, word two…" placeholderTextColor={C.grey}
        style={{ minHeight: 150, borderRadius: 24, backgroundColor: C.mist, padding: 20, fontSize: 18, lineHeight: 28, fontFamily: 'Geist_500Medium', color: C.text, textAlignVertical: 'top' }} />
      {error && <T size={15} c={C.red} style={{ marginTop: 12 }} accessibilityLiveRegion="polite">{error}</T>}
    </Page>
  );
}
