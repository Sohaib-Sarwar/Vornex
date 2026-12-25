import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { answer, type Reply } from '@/lib/helper';
import { usd } from '@/lib/money';
import { askModel, getService } from '@/lib/relay';
import { useStore } from '@/lib/store';
import { Avatar, Btn, C, Icon, Mark, Press, T } from '@/ui/kit';
import { Header, Page } from '@/ui/screen';

interface Turn extends Reply { mine?: boolean }

export default function Helper() {
  const inset = useSafeAreaInsets();
  const { people } = useStore();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const list = useRef<ScrollViewInstance>(null);
  useEffect(() => { void getService().then((s) => setAi(s.ai)); }, []);
  const first = people[0]?.name ?? 'Ammi';

  const say = async (words: string) => {
    if (!words.trim() || busy) return;
    setText(''); setBusy(true);
    setTurns((t) => [...t, { text: words, mine: true }]);
    const reply = await answer(words, people.map((p) => p.name), ai ? askModel : undefined);
    setTurns((t) => [...t, reply]); setBusy(false);
  };
  return (
    <Page light scroll={false}>
      <Header light title="Helper" />
      <ScrollView ref={list} onContentSizeChange={() => list.current?.scrollToEnd()} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingVertical: 20, gap: 12 }}>
        {turns.length === 0 && (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}><Mark size={50} c={C.ink} w={5} /></View>
            <T size={30} w="m" center style={{ marginTop: 22 }}>What do you need?</T>
            <T size={16} c={C.grey} center style={{ marginTop: 10, marginBottom: 22 }}>I prepare payments. Only you can send them.</T>
            <View style={{ alignSelf: 'stretch', gap: 8 }}>
              {[`Send 20 to ${first}`, 'How do I spot a scam?', 'What if a link isn’t claimed?'].map((q) => (
                <Press key={q} onPress={() => void say(q)} style={{ minHeight: 56, borderRadius: 20, backgroundColor: C.mist, justifyContent: 'center', paddingHorizontal: 20 }}><T size={16} w="m">{q}</T></Press>
              ))}
            </View>
          </View>
        )}
        {turns.map((t, i) => {
          const p = t.draft && people.find((x) => x.name === t.draft!.contactName);
          return (
            <View key={i} accessibilityLiveRegion={t.mine ? 'none' : 'polite'} style={{ alignSelf: t.mine ? 'flex-end' : 'stretch', maxWidth: t.mine ? '84%' : '100%', borderRadius: 24, padding: 18, backgroundColor: t.mine ? C.ink : C.mist }}>
              <T size={17} c={t.mine ? C.white : C.ink}>{t.text}</T>
              {p && t.draft && (
                <View style={{ marginTop: 16, backgroundColor: C.white, borderRadius: 20, padding: 16, gap: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Avatar name={p.name} photo={p.photo} /><T size={17} w="m" style={{ flex: 1 }}>{p.name}</T><T size={22} w="s">{usd(t.draft.amount)}</T></View>
                  <Btn title="Review it" onPress={() => router.push({ pathname: '/review', params: { person: p.id, amount: t.draft!.amount.toString() } })} />
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      <View style={{ paddingBottom: inset.bottom + 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 32, backgroundColor: C.mist, padding: 6, paddingLeft: 20 }}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={() => void say(text)} placeholder={`Send 20 to ${first}`} placeholderTextColor={C.grey} accessibilityLabel="Your message" maxLength={300} returnKeyType="send"
            style={{ flex: 1, minHeight: 50, fontSize: 17, fontFamily: 'Geist_400Regular', color: C.ink }} />
          <Press accessibilityLabel="Send message" disabled={!text.trim() || busy} onPress={() => void say(text)} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon n="up" c={C.white} /></Press>
        </View>
        <T size={13} c={C.grey} center style={{ marginTop: 8 }}>{ai ? 'Answers can be wrong' : 'Works offline'}</T>
      </View>
    </Page>
  );
}
