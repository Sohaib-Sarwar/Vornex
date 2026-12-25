import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { COINS, NET_IDS, NETS } from '@/lib/coins';
import { usd } from '@/lib/money';
import { quickReady } from '@/lib/quick';
import { disableQuick, lock, rename, setCurrency, setLockAfter, short, useStore } from '@/lib/store';
import { Avatar, Bg, Btn, C, CoinOn, Icon, IconBtn, IMG, NetMark, Press, T, type IconName } from '@/ui/kit';
import { Header, Page, Rise } from '@/ui/screen';
import { Choice, CurrencyRows, Round, Sheet } from '@/ui/sheet';

export const LOCKS = [[0, 'At once'], [60, '1 minute'], [300, '5 minutes']] as const;
/** One setting. Two sit side by side, so everything fits without scrolling. */
const Tile = ({ n, title, value, onPress }: { n: IconName; title: string; value: string; onPress: () => void }) => (
  <Press accessibilityLabel={`${title}, ${value}`} onPress={onPress} style={{ flexGrow: 1, flexBasis: '46%', minHeight: 70, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 14, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><Icon n={n} size={19} /></View>
    <View style={{ flex: 1 }}><T size={15} w="s" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{title}</T><T size={13} c={C.grey} numberOfLines={1} maxFontSizeMultiplier={1.2}>{value}</T></View>
  </Press>
);
const DO: [IconName, string, Href][] = [['down', 'Receive', '/receive'], ['people', 'People', '/people'], ['chart', 'Rates', '/prices'], ['chat', 'Ask', '/helper']];

/** Everything about this wallet in one place. Opened from the picture on Home. */
export default function Account() {
  const s = useStore();
  const demo = s.mode === 'demo';
  const [sheet, setSheet] = useState<'name' | 'currency' | 'lock' | null>(null);
  const [name, setName] = useState(s.name);
  const [finger, setFinger] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => { await Clipboard.setStringAsync(s.address); setCopied(true); setTimeout(() => setCopied(false), 1600); };
  useEffect(() => { void quickReady().then(setFinger, () => {}); }, []);
  return (
    <Page img={IMG.hero}>
      <Header title="Account" right={<IconBtn n="edit" label="Change name" onPress={() => setSheet('name')} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 }}>
        <View style={{ borderRadius: 48, borderWidth: 2, borderColor: 'rgba(255,255,255,0.45)', padding: 3 }}><Avatar name={s.name} photo="me" size={72} /></View>
        <View style={{ flex: 1, gap: 6 }}>
          <T size={28} w="m" c={C.white} numberOfLines={1}>{s.name}</T>
          <Press accessibilityLabel="Copy my address" onPress={() => void copy()} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 34, borderRadius: 17, paddingHorizontal: 13, backgroundColor: 'rgba(255,255,255,0.14)' }}>
            <T size={14} w="m" c={C.white} maxFontSizeMultiplier={1.2}>{copied ? 'Copied' : short(s.address)}</T><Icon n={copied ? 'check' : 'copy'} size={15} c={C.white} />
          </Press>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
        {DO.map(([n, title, path]) => (
          <Press key={title} accessibilityLabel={title} onPress={() => router.navigate(path)} style={{ alignItems: 'center', gap: 7, minWidth: 64 }}>
            <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' }}><Icon n={n} size={21} c={C.white} /></View>
            <T size={14} w="m" c={C.white} maxFontSizeMultiplier={1.2}>{title}</T>
          </Press>
        ))}
      </View>

      <Rise>
        <Press accessibilityLabel="My addresses on six networks" onPress={() => router.push('/receive')} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
          <T size={18} w="s" style={{ flex: 1 }}>My addresses</T>
          <View style={{ flexDirection: 'row', marginRight: 10 }}>
            {NET_IDS.map((n, i) => <View key={n} style={{ width: 28, height: 28, borderRadius: 14, marginLeft: i ? -7 : 0, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><NetMark n={n} size={24} /></View>)}
          </View>
          <Icon n="next" size={16} c={C.grey} />
        </Press>

        <ScrollView horizontal overScrollMode="never" bounces={false} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -22, marginTop: 8, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 22, gap: 10 }}>
          {s.saved.map((x) => (
            <Press key={x.id} accessibilityLabel={`${x.label}, ${COINS[x.coin].symbol} on ${NETS[COINS[x.coin].net].name}`} onPress={() => router.push({ pathname: '/receive', params: { coin: x.coin, saved: x.id } })} style={{ width: 130, borderRadius: 24, padding: 14, backgroundColor: C.night, overflow: 'hidden' }}>
              <Bg img={IMG.hero} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><CoinOn c={x.coin} size={34} ring={C.night} /><Icon n="qr" size={18} c={C.soft} /></View>
              <T size={15} w="m" c={C.white} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={{ marginTop: 12 }}>{x.label}</T>
              <T size={13} c={C.soft} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{x.amount !== '0' ? `${usd(BigInt(x.amount))} ` : ''}{COINS[x.coin].symbol}{x.amount !== '0' ? '' : ` on ${NETS[COINS[x.coin].net].name}`}</T>
            </Press>
          ))}
          <Press accessibilityLabel="Keep a new receive code" onPress={() => router.push('/receive')} style={{ width: s.saved.length ? 58 : 200, minHeight: 104, borderRadius: 24, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, alignItems: 'center', justifyContent: 'center', gap: 4 }}><Icon n="plus" size={22} /><T size={13} w="m" maxFontSizeMultiplier={1.2}>New</T></Press>
        </ScrollView>

        <T size={18} w="s" style={{ marginTop: 20, marginBottom: 10 }}>Settings</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Tile n="usd" title="Currency" value={s.currency} onPress={() => setSheet('currency')} />
          <Tile n="shield" title="Security" value={demo ? 'Checks' : 'Checks and key'} onPress={() => router.push('/security')} />
          {demo ? (
            <>
              <Tile n="edit" title="Name" value={s.name} onPress={() => setSheet('name')} />
              <Tile n="scan" title="Scan" value="Pay a code" onPress={() => router.push('/scan')} />
            </>
          ) : (
            <>
              <Tile n="reload" title="Lock after" value={LOCKS.find(([v]) => v === s.lockAfter)?.[1] ?? ''} onPress={() => setSheet('lock')} />
              {finger && <Tile n="finger" title="Fingerprint" value={s.quick ? 'On' : 'Off'} onPress={() => (s.quick ? void disableQuick() : router.push('/fingerprint'))} />}
              <Tile n="keypad" title="Change PIN" value="6 digits" onPress={() => router.push('/secret?do=pin')} />
              <Tile n="file" title="12 words" value="Show" onPress={() => router.push('/secret?do=words')} />
            </>
          )}
        </View>
        <View style={{ flex: 1, minHeight: 12 }} />
        {!demo && <Btn title="Lock now" onPress={lock} />}
        <T size={13} c={C.grey} center style={{ marginTop: 10 }}>Vornex {Constants.expoConfig?.version}, test networks only</T>
      </Rise>

      <Sheet open={sheet === 'name'} onClose={() => setSheet(null)} title="Your name">
        <TextInput value={name} onChangeText={setName} accessibilityLabel="Your name" maxLength={24} style={{ marginTop: 16, height: 60, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, fontSize: 17, fontFamily: 'Geist_500Medium', color: C.ink }} />
        <View style={{ height: 12 }} /><Btn title="Save" disabled={!name.trim()} onPress={() => { rename(name); setSheet(null); }} />
      </Sheet>
      <Sheet open={sheet === 'currency'} onClose={() => setSheet(null)} title="Show amounts in"><CurrencyRows value={s.currency} onPick={(c) => { setCurrency(c); setSheet(null); }} /></Sheet>
      <Sheet open={sheet === 'lock'} onClose={() => setSheet(null)} title="Lock after leaving the app">
        <View style={{ height: 8 }} />{LOCKS.map(([v, title]) => <Choice key={v} mark={<Round><Icon n="shield" size={20} /></Round>} title={title} on={v === s.lockAfter} onPress={() => { setLockAfter(v); setSheet(null); }} />)}
      </Sheet>
    </Page>
  );
}
