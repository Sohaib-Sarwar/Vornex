import { isEasyPin } from '@vornex/core';
import { useLocalSearchParams } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useState } from 'react';
import { View } from 'react-native';
import { changePin, checkPin } from '@/lib/store';
import { Btn, C, T } from '@/ui/kit';
import { PinScreen } from '@/ui/pin';
import { goBack, Header, Page } from '@/ui/screen';

/** Shows the 12 words, or changes the PIN. Both start with the current PIN. */
export default function Secret() {
  usePreventScreenCapture('phrase');
  const words = useLocalSearchParams<{ do: string }>().do === 'words';
  const [phrase, setPhrase] = useState<string>();
  const [next, setNext] = useState<string>();
  const [s, setS] = useState<{ busy?: boolean; error?: string; until?: number }>({});
  const settle = () => new Promise((r) => setTimeout(r, 50)); // let the screen update before the slow part

  if (!phrase) {
    return <PinScreen key="now" title="Enter your PIN" note={words ? 'To show your 12 words' : 'To change it'} {...s} onDone={async (pin) => {
      setS({ busy: true }); await settle();
      try { const r = await checkPin(pin); if (r.ok) { setS({}); setPhrase(r.phrase); } else setS({ error: 'Wrong PIN. Try again.', until: r.until }); } catch { setS({ error: 'Couldn’t open this wallet.' }); }
    }} />;
  }
  if (!words) {
    if (!next) return <PinScreen key="new" title="Choose a new PIN" note="6 digits" {...s} onDone={(p) => { if (isEasyPin(p)) return setS({ error: 'Too easy to guess. No dates or patterns.' }); setS({}); setNext(p); }} />;
    return <PinScreen key="again" title="Enter it again" note=" " {...s} onDone={async (p) => {
      if (p !== next) { setNext(undefined); return setS({ error: 'They didn’t match.' }); }
      setS({ busy: true }); await settle();
      try { await changePin(phrase, p); goBack(); } catch { setS({ error: 'Couldn’t save it. Your old PIN still works.' }); }
    }} />;
  }
  return (
    <Page light footer={<Btn title="Done" onPress={goBack} />}>
      <Header light title="Your 12 words" />
      <T size={16} c={C.grey} style={{ marginTop: 14, marginBottom: 18 }}>Anyone with these words can take your money. Write them on paper.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {phrase.split(' ').map((w, i) => <View key={i} style={{ flexGrow: 1, flexBasis: '46%', minHeight: 52, borderRadius: 18, backgroundColor: C.mist, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}><T size={14} c={C.grey} style={{ width: 20 }}>{i + 1}</T><T size={17} w="m">{w}</T></View>)}
      </View>
    </Page>
  );
}
