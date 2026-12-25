import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocal } from '@/lib/currency';
import { answer, type Reply } from '@/lib/helper';
import { usd } from '@/lib/money';
import { usePrices } from '@/lib/prices';
import { askModel, getService } from '@/lib/relay';
import { COIN_IDS, type Coin } from '@/lib/coins';
import { balanceOf, useStore } from '@/lib/store';
import { Avatar, Bg, Btn, C, Icon, IconBtn, IMG, Mark, Press, T, type IconName } from '@/ui/kit';
import { Clock, goBack } from '@/ui/screen';

interface Turn extends Reply { mine?: boolean }
const START: [IconName, string, string][] = [
  ['up', 'Send money', 'Send money'], ['chart', 'Convert money', 'Dollar rate'], ['shield', 'Check an address', 'Check an address'], ['warn', 'Spot a scam', 'How do I spot a scam?'],
];

/** The logo breathes while an answer is on its way. */
function Thinking() {
  const v = useSharedValue(1), still = useReducedMotion();
  useEffect(() => { if (!still) v.value = withRepeat(withTiming(0.25, { duration: 480 }), -1, true); }, []);
  return <Animated.View accessible accessibilityLabel="Thinking" style={[{ paddingVertical: 8 }, useAnimatedStyle(() => ({ opacity: v.value }))]}><Mark size={26} c={C.text} w={6} /></Animated.View>;
}

export default function Helper() {
  const inset = useSafeAreaInsets();
  const s = useStore(), { people, usdc, currency, txs } = s;
  const { prices } = usePrices();
  const local = useLocal();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const [typing, setTyping] = useState(false);
  const list = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    void getService().then((s) => setAi(s.ai), () => {});
    const a = Keyboard.addListener('keyboardDidShow', () => setTyping(true)), b = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => { a.remove(); b.remove(); };
  }, []);

  const say = async (words: string) => {
    if (!words.trim() || busy) return;
    setText(''); setBusy(true);
    setTurns((t) => [...t, { text: words.trim(), mine: true }]);
    // Only what the AI already saw is sent back to it. Balances and addresses never are.
    const before = turns.flatMap((t, i) => (t.ai && turns[i - 1]?.mine ? [{ me: turns[i - 1]!.text, ai: t.text }] : []));
    const [reply] = await Promise.all([answer(words, { people, usdc: BigInt(usdc), prices, currency, txs, held: Object.fromEntries(COIN_IDS.map((c) => [c, balanceOf(s, c)])) as Record<Coin, bigint> }, ai ? askModel : undefined, before), new Promise((r) => setTimeout(r, 380))]);
    setTurns((t) => [...t, reply]); setBusy(false);
  };
  const last = turns.at(-1);
  const wide = { width: '100%', maxWidth: 560, alignSelf: 'center' } as const;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.night }}>
      <Clock />
      <Bg img={IMG.hero} />
      <View style={[wide, { paddingTop: inset.top + 10, paddingHorizontal: 22, paddingBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
        <IconBtn n="back" label="Back" onPress={goBack} />
        <View style={{ flex: 1 }}>
          <T size={20} w="m" c={C.white} accessibilityRole="header">Ask Vornex</T>
          <T size={14} c={C.soft}>{ai ? 'It prepares, you send' : 'Runs on this phone'}</T>
        </View>
        {turns.length > 0 && <IconBtn n="reload" label="Start again" onPress={() => { if (!busy) setTurns([]); }} />}
      </View>
      <View style={{ flex: 1, backgroundColor: C.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' }}>
        <ScrollView overScrollMode="never" bounces={false} ref={list} onContentSizeChange={() => list.current?.scrollToEnd()} onLayout={() => list.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={[wide, { flexGrow: 1, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 16, gap: 18 }]}>
          {turns.length === 0 && (
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
              {!typing && <View style={{ flex: 1, justifyContent: 'center' }}><Mark size={54} c={C.text} w={5} /></View>}
              <T size={typing ? 24 : 36} w="m" style={{ marginBottom: 20 }}>What do you need?</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {START.map(([n, title, q]) => (
                  <Press key={title} accessibilityLabel={title} onPress={() => void say(q)} style={{ flexBasis: '46%', flexGrow: 1, minHeight: typing ? 54 : 112, borderRadius: 24, backgroundColor: C.mist, padding: 16, justifyContent: 'space-between' }}>
                    {!typing && <Icon n={n} size={24} />}
                    <T size={16} w="m">{title}</T>
                  </Press>
                ))}
              </View>
            </View>
          )}
          {turns.map((t, i) => t.mine ? (
            <Animated.View key={i} entering={FadeInDown.duration(160)} style={{ alignSelf: 'flex-end', maxWidth: '82%', borderRadius: 24, borderBottomRightRadius: 8, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: C.solid }}><T size={17} c={C.onSolid}>{t.text}</T></Animated.View>
          ) : <Answer key={i} t={t} wait={t.draft ? local.show(t.draft.amount) : null} />)}
          {busy && <Thinking />}
        </ScrollView>
        <View style={[wide, { paddingBottom: typing ? 12 : inset.bottom + 14 }]}>
          {!busy && last?.next && (
            <ScrollView overScrollMode="never" bounces={false} horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 22, paddingBottom: 12 }}>
              {last.next.map((q) => <Press key={q} onPress={() => void say(q)} style={{ minHeight: 48, borderRadius: 24, borderWidth: 1.5, borderColor: C.line, justifyContent: 'center', paddingHorizontal: 18 }}><T size={16} w="m">{q}</T></Press>)}
            </ScrollView>
          )}
          <View style={{ marginHorizontal: 22, flexDirection: 'row', alignItems: 'flex-end', borderRadius: 30, backgroundColor: C.mist, padding: 5, paddingLeft: 20 }}>
            <TextInput value={text} onChangeText={setText} multiline submitBehavior="submit" onSubmitEditing={() => void say(text)} placeholder="Type here" placeholderTextColor={C.grey} accessibilityLabel="Your message" maxLength={300} returnKeyType="send"
              style={{ flex: 1, minHeight: 50, maxHeight: 120, paddingVertical: 13, fontSize: 17, fontFamily: 'Geist_400Regular', color: C.text }} />
            {text.trim()
              ? <Press accessibilityLabel="Send message" disabled={busy} onPress={() => void say(text)} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: C.solid, alignItems: 'center', justifyContent: 'center' }}><Icon n="send" c={C.onSolid} /></Press>
              : <Press accessibilityLabel="Paste" onPress={async () => setText((await Clipboard.getStringAsync()).slice(0, 300))} style={{ height: 50, paddingHorizontal: 16, justifyContent: 'center' }}><T size={16} w="m">Paste</T></Press>}
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Answer({ t, wait }: { t: Turn; wait: string | null }) {
  const p = useStore().people.find((x) => x.name === t.draft?.contactName);
  const card = { marginTop: 12, borderRadius: 24, backgroundColor: C.mist, padding: 18 } as const;
  return (
    <Animated.View entering={FadeInDown.duration(200)} accessibilityLiveRegion="polite">
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        {t.tone && <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.tone === 'stop' ? C.stop : C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon n={t.tone === 'stop' ? 'close' : 'check'} size={15} c={C.white} w={2.4} /></View>}
        <T size={18} lh={1.45} selectable style={{ flex: 1 }}>{t.text}</T>
      </View>
      {t.figure && <View style={card}><T size={30} w="m" numberOfLines={1} adjustsFontSizeToFit>{t.figure[0]}</T><T size={15} c={C.grey} style={{ marginTop: 4 }}>{t.figure[1]}</T></View>}
      {p && t.draft && (
        <View style={[card, { gap: 16 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar name={p.name} photo={p.photo} size={52} /><T size={18} w="m" style={{ flex: 1 }}>{p.name}</T>
            <View style={{ alignItems: 'flex-end' }}><T size={24} w="s">{usd(t.draft.amount)}</T>{wait && <T size={14} c={C.grey}>{wait}</T>}</View>
          </View>
          <Btn title="Check and send" onPress={() => router.push({ pathname: '/review', params: { person: p.id, amount: t.draft!.amount.toString() } })} />
        </View>
      )}
      {t.go && (
        <Press accessibilityLabel={t.go[0]} onPress={() => router.push({ pathname: t.go![1], params: t.go![2] } as never)} style={{ marginTop: 12, alignSelf: 'flex-start', minHeight: 48, borderRadius: 24, backgroundColor: C.solid, paddingLeft: 20, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T size={16} w="m" c={C.onSolid}>{t.go[0]}</T><Icon n="next" size={17} c={C.onSolid} />
        </Press>
      )}
      {t.ai && <T size={13} c={C.grey} style={{ marginTop: 6 }}>Written by AI. It can be wrong.</T>}
    </Animated.View>
  );
}
