import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import { COINS, NETS } from '@/lib/coins';
import { usd } from '@/lib/money';
import { quickReady } from '@/lib/quick';
import { disableQuick, lock, rename, setCurrency, setLockAfter, useStore } from '@/lib/store';
import { Avatar, Btn, C, CoinOn, Icon, IconBtn, IMG, Press, T, type IconName } from '@/ui/kit';
import { Header, Page } from '@/ui/screen';
import { Choice, CurrencyRows, Round, Sheet } from '@/ui/sheet';

export const LOCKS = [[0, 'At once'], [60, '1 minute'], [300, '5 minutes']] as const;
const Row = ({ n, title, value, onPress }: { n: IconName; title: string; value?: string; onPress: () => void }) => (
  <Press accessibilityLabel={value ? `${title}, ${value}` : title} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 }}>
    <Icon n={n} size={22} /><T size={17} w="m" style={{ flex: 1 }}>{title}</T>{value && <T size={15} c={C.grey}>{value}</T>}<Icon n="next" size={16} c={C.grey} />
  </Press>
);
const Group = ({ children }: { children: ReactNode }) => <View style={{ marginTop: 12, borderRadius: 26, backgroundColor: C.white, paddingHorizontal: 18, paddingVertical: 6 }}>{children}</View>;

/** Everything about this wallet in one place. Opened from the picture on Home. */
export default function Account() {
  const s = useStore();
  const demo = s.mode === 'demo';
  const [sheet, setSheet] = useState<'name' | 'currency' | 'lock' | null>(null);
  const [name, setName] = useState(s.name);
  const [finger, setFinger] = useState(false);
  useEffect(() => { void quickReady().then(setFinger, () => {}); }, []);
  return (
    <Page img={IMG.hero}>
      <Header title="Account" right={<IconBtn n="edit" label="Change name" onPress={() => setSheet('name')} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 }}>
        <Avatar name={s.name} photo="me" size={72} />
        <View style={{ flex: 1 }}><T size={26} w="m" c={C.white} numberOfLines={1}>{s.name}</T><T size={15} c={C.soft}>{demo ? 'Sample money' : 'Test networks'}</T></View>
      </View>

      <View style={{ marginTop: 20, borderRadius: 26, overflow: 'hidden', backgroundColor: C.white, paddingVertical: 16 }}>
        <Press accessibilityLabel="My addresses" onPress={() => router.push('/receive')} style={{ paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', minHeight: 40 }}><T size={18} w="s" style={{ flex: 1 }}>My receive codes</T><T size={15} w="m" c={C.grey}>All networks</T><Icon n="next" size={16} c={C.grey} /></Press>
        {s.saved.slice(0, 3).map((x) => (
          <Press key={x.id} accessibilityLabel={`${x.label}, ${COINS[x.coin].symbol} on ${NETS[COINS[x.coin].net].name}`} onPress={() => router.push({ pathname: '/receive', params: { coin: x.coin, saved: x.id } })} style={{ paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 62 }}>
            <CoinOn c={x.coin} size={42} /><View style={{ flex: 1 }}><T size={17} w="m" numberOfLines={1}>{x.label}</T><T size={14} c={C.grey}>{COINS[x.coin].symbol} on {NETS[COINS[x.coin].net].name}</T></View>
            {x.amount !== '0' && <T size={16} w="m">{usd(BigInt(x.amount))}</T>}<Icon n="qr" size={20} c={C.grey} />
          </Press>
        ))}
        {s.saved.length === 0 && <T size={15} c={C.grey} style={{ paddingHorizontal: 18, paddingTop: 2 }}>Save a code from Receive to keep it here.</T>}
      </View>

      <Group>
        <Row n="people" title="People" value={String(s.people.length)} onPress={() => router.navigate('/people')} />
        <Row n="usd" title="Currency" value={s.currency} onPress={() => setSheet('currency')} />
        <Row n="chart" title="Live rates" onPress={() => router.push('/prices')} />
      </Group>
      {!demo && (
        <Group>
          {finger && <Row n="finger" title="Fingerprint unlock" value={s.quick ? 'On' : 'Off'} onPress={() => (s.quick ? void disableQuick() : router.push('/fingerprint'))} />}
          <Row n="shield" title="Lock after" value={LOCKS.find(([v]) => v === s.lockAfter)?.[1]} onPress={() => setSheet('lock')} />
          <Row n="keypad" title="Change PIN" onPress={() => router.push('/secret?do=pin')} />
          <Row n="file" title="Show my 12 words" onPress={() => router.push('/secret?do=words')} />
        </Group>
      )}
      <Group>
        <Row n="chat" title="Ask Vornex" onPress={() => router.push('/helper')} />
        <Row n="shield" title="Security check" onPress={() => router.navigate('/security')} />
      </Group>
      {!demo && <View style={{ marginTop: 12 }}><Btn kind="glass" title="Lock now" onPress={lock} /></View>}
      <T size={13} c={C.steel} center style={{ marginTop: 14 }}>Vornex {Constants.expoConfig?.version}</T>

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
