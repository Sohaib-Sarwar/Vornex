import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Line as SvgLine } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lookalike } from '@/lib/demo';
import { guard, type Guard } from '@/lib/native';
import { quickProblem } from '@/lib/quick';
import { disableQuick, erase, lock, useStore } from '@/lib/store';
import { Bg, Btn, C, Icon, IMG, Press, T } from '@/ui/kit';
import { Clock, Header, useFit, useTopBar } from '@/ui/screen';

function Dial({ value }: { value: number }) {
  const n = 40;
  return (
    <Svg width={132} height={132} viewBox="0 0 236 236">
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const on = i / n < value;
        const [r1, r2] = on ? [88, 112] : [94, 106];
        return <SvgLine key={i} x1={118 + r1 * Math.cos(a)} y1={118 + r1 * Math.sin(a)} x2={118 + r2 * Math.cos(a)} y2={118 + r2 * Math.sin(a)} stroke={on ? '#FFFFFF' : 'rgba(255,255,255,0.3)'} strokeWidth={on ? 5 : 3} strokeLinecap="round" />;
      })}
    </Svg>
  );
}
export default function Security() {
  const inset = useSafeAreaInsets();
  const top = useTopBar(C.night, IMG.hero), fit = useFit();
  const s = useStore();
  const [chip, setChip] = useState<Guard | 'none'>('none');
  const [sure, setSure] = useState(false);
  const [finger, setFinger] = useState<string | null>('…');
  useEffect(() => { void quickProblem().then(setFinger, () => {}); void guard().then(setChip, () => {}); }, []);
  const demo = s.mode === 'demo';
  const checks: [string, string, boolean][] = [
    ['Phrase backed up', demo ? 'Sample' : 'Done', s.backedUp],
    ['PIN lock', demo ? 'Sample' : 'On', !demo],
    ['Key in secure hardware', demo ? 'Sample' : { strongbox: 'Separate chip', tee: 'On', software: 'Not on this phone', none: '…' }[chip], !demo && (chip === 'strongbox' || chip === 'tee')],
    ['Fake addresses blocked', 'On', true],
    ['Screenshots blocked', 'On', true],
  ];
  const good = checks.filter((c) => c[2]).length;
  const real = s.people.find((p) => p.address);
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Clock />
      <ScrollView {...fit} onScroll={top.onScroll} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: C.night, paddingTop: inset.top + 10, paddingHorizontal: 22, paddingBottom: 48 }}>
          <Bg img={IMG.hero} />
          <Header />
          <View accessible accessibilityRole="header" accessibilityLabel={`Security. ${good} of ${checks.length} checks passed`} style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><T size={38} w="m" c={C.white}>Security</T><T size={16} c={C.soft} style={{ marginTop: 4 }}>{good === checks.length ? 'All checks passed' : `${good} of ${checks.length} checks passed`}</T></View>
            <View style={{ alignItems: 'center', justifyContent: 'center' }}><Dial value={good / checks.length} /><T size={34} w="m" c={C.white} style={{ position: 'absolute' }} maxFontSizeMultiplier={1}>{good}</T></View>
          </View>
        </View>
        <View style={{ flex: 1, marginTop: -30, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.paper, paddingTop: 16, paddingHorizontal: 22, paddingBottom: inset.bottom + 24 }}>
          {checks.map(([title, note, ok]) => (
            <View key={title} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: ok ? C.solid : C.mist, alignItems: 'center', justifyContent: 'center' }}><Icon n={ok ? 'check' : 'warn'} size={15} c={ok ? C.onSolid : C.text} w={2.4} /></View>
              <T size={17} w="m" style={{ flex: 1 }}>{title}</T><T size={14} c={C.grey}>{note}</T>
            </View>
          ))}
          {!demo && (
            <Press accessibilityRole="switch" accessibilityState={{ checked: s.quick }} accessibilityLabel="Fingerprint unlock" disabled={!!finger} onPress={() => (s.quick ? void disableQuick() : router.push('/fingerprint'))} style={{ marginTop: 10, borderRadius: 22, backgroundColor: C.mist, paddingHorizontal: 18, minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Icon n="finger" /><T size={17} w="s" style={{ flex: 1 }}>Fingerprint unlock</T>
              {finger ? <T size={14} c={C.grey}>{finger}</T> : <View style={{ width: 52, height: 32, borderRadius: 16, padding: 4, backgroundColor: s.quick ? C.deep : '#B9C1CD', alignItems: s.quick ? 'flex-end' : 'flex-start' }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.white }} /></View>}
            </Press>
          )}
          {real?.address && (
            <Press onPress={() => router.push({ pathname: '/stopped', params: { to: lookalike(real.address!), test: '1' } })} style={{ marginTop: 10, borderRadius: 22, backgroundColor: C.mist, paddingHorizontal: 18, minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Icon n="warn" /><T size={17} w="s" style={{ flex: 1 }}>Test the scam block</T><Icon n="next" size={18} c={C.grey} />
            </Press>
          )}
          <View style={{ marginTop: 14, gap: 2 }}>
            {!demo && (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                {([['keypad', 'Change PIN', 'pin'], ['file', '12 words', 'words']] as const).map(([n, title, what]) => (
                  <Press key={what} accessibilityLabel={title} onPress={() => router.push({ pathname: '/secret', params: { do: what } })} style={{ flex: 1, minHeight: 60, borderRadius: 22, backgroundColor: C.mist, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon n={n} size={20} /><T size={16} w="s" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>{title}</T></Press>
                ))}
              </View>
            )}
            {!demo && <Btn title="Lock now" onPress={lock} />}
            {sure && !demo && <T size={15} c={C.red} center style={{ marginTop: 12 }}>Without your 12 words, the money is gone.</T>}
            <Btn title={demo ? 'Leave this account' : sure ? 'Yes, remove it' : 'Remove this wallet'} kind="plain" onPress={() => (demo || sure ? void erase() : setSure(true))} />
            {sure && <Btn title="Keep it" onPress={() => setSure(false)} />}
          </View>
        </View>
      </ScrollView>
      {top.bar}
    </View>
  );
}
