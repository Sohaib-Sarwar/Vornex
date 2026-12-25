import { readAddress } from '@vornex/core';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { COINS, feeCoin, isCoinId, NETS, type Coin } from '@/lib/coins';
import { pressKey } from '@/lib/money';
import { networkFee } from '@/lib/nets';
import { usePrices } from '@/lib/prices';
import { confirmPerson } from '@/lib/quick';
import { addressFor, balanceOf, sendOther, short, useStore, walletOf } from '@/lib/store';
import { fromUnits, toUnits, worth } from '@/lib/swap';
import { failure } from '@/lib/words';
import { Avatar, Badged, Btn, C, CoinOn, GLASS, Icon, IMG, Line, Press, T } from '@/ui/kit';
import { Keypad } from '@/ui/keypad';
import { Header, Page, Rise } from '@/ui/screen';

/** Sends any coin: who, how much, check. Three short steps, as in Trust Wallet and MetaMask. */
export default function Pay() {
  const q = useLocalSearchParams<{ c: string; to?: string }>();
  return isCoinId(q.c) ? <Steps c={q.c} given={q.to} /> : null;
}

function Steps({ c, given }: { c: Coin; given?: string }) {
  const s = useStore();
  const { prices } = usePrices();
  const { symbol, net, show } = COINS[c], N = NETS[net];
  const [to, setTo] = useState(given ?? '');
  const [step, setStep] = useState<'who' | 'much' | 'check'>(given ? 'much' : 'who');
  const [text, setText] = useState('0');
  const [fee, setFee] = useState<string>();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => { void networkFee(c).then(setFee, () => setFee('Unknown')); }, [c]);

  const have = balanceOf(s, c), amount = toUnits(text, c) ?? 0n;
  const found = readAddress(to), right = found?.family === N.family;
  const people = s.people.filter((p) => walletOf(p, c));
  const person = people.find((p) => walletOf(p, c) === found?.address);
  const dollars = prices?.coins[c].usd ? `$${worth(amount, c, prices).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '';
  const pays = feeCoin(c), poor = s.mode === 'wallet' && balanceOf(s, pays) === 0n;

  const pick = (value: string) => {
    const f = readAddress(value);
    setTo(value); setError(undefined);
    if (!f) return setError('That address isn’t right. Ask for it again.');
    if (f.family !== N.family) return setError(`That isn’t a ${N.name} address.`);
    if (f.address === addressFor(s, c)) return setError('That’s your own address.');
    // An address that starts and ends like a saved one, but is not it, is how people get robbed.
    const like = people.find((p) => { const a = walletOf(p, c)!; return a !== f.address && a.slice(0, 6) === f.address.slice(0, 6) && a.slice(-4) === f.address.slice(-4); });
    if (like) return setError(`Stop. It only looks like ${like.name}’s address.`);
    setTo(f.address); setStep('much');
  };
  const go = async () => {
    setBusy(true); setError(undefined);
    try {
      if (s.quick && !(await confirmPerson(`Send ${text} ${symbol}`))) return setBusy(false);
      const id = await sendOther(c, to, amount, prices);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.dismissTo('/home'); router.push({ pathname: '/tx', params: { id } });
    } catch (e) { setError(failure(e)); setBusy(false); }
  };

  if (step === 'who') {
    return (
      <Page img={IMG.hero}>
        <Header />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 4 }}><CoinOn c={c} size={54} ring={C.night} /><View style={{ flex: 1 }}><T size={30} w="m" c={C.white}>Send {symbol}</T><T size={16} c={C.soft}>{N.name}</T></View></View>
        <Rise>
        <TextInput value={to} onChangeText={(t) => { setTo(t); setError(undefined); }} multiline submitBehavior="submit" placeholder={`${N.name} address`} placeholderTextColor={C.grey} accessibilityLabel={`${N.name} address`} autoCapitalize="none" autoCorrect={false} maxLength={120}
          style={{ minHeight: 60, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, paddingVertical: 16, fontSize: 17, fontFamily: 'Geist_500Medium', color: C.text, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <View style={{ flex: 1 }}><Btn kind="mist" title="Paste" onPress={async () => pick((await Clipboard.getStringAsync()).trim().slice(0, 120))} /></View>
          <View style={{ flex: 1 }}><Btn kind="mist" title="Scan" onPress={() => router.push('/scan')} /></View>
        </View>
        {error && <T size={16} c={C.red} style={{ marginTop: 14 }} accessibilityLiveRegion="polite">{error}</T>}
        <View style={{ marginTop: 14 }}>
          {people.map((p) => (
            <Press key={p.id} accessibilityLabel={p.name} onPress={() => pick(walletOf(p, c)!)} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64 }}>
              <Badged n={net} size={48}><Avatar name={p.name} photo={p.photo} /></Badged><View style={{ flex: 1 }}><T size={17} w="m">{p.name}</T><T size={14} c={C.grey}>{short(walletOf(p, c)!)}</T></View>
            </Press>
          ))}
        </View>
        <View style={{ flex: 1, minHeight: 10 }} />
        {!!to.trim() && <Btn title="Next" onPress={() => pick(to)} />}
        </Rise>
      </Page>
    );
  }
  if (step === 'much') {
    return (
      <Page img={IMG.send} scroll={false} footer={<><Keypad onKey={(k) => setText(pressKey(text, k, show))} /><View style={{ height: 4 }} /><Btn kind="white" title={amount > have ? `Not enough ${symbol}` : 'Next'} disabled={!right || amount === 0n || amount > have} onPress={() => setStep('check')} /></>}>
        <Header title={person?.name ?? short(to)} right={<Press accessibilityLabel="Use all" onPress={() => setText(fromUnits(c === pays ? (have * 95n) / 100n : have, c).replace(/,/g, ''))} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T size={16} w="m" c={C.white}>Max</T></Press>} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <CoinOn c={c} size={52} ring="#22314F" />
          <T size={76} w="m" c={C.white} center adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 12 }}>{text}</T>
          <T size={18} c={C.soft} center>{amount > 0n ? dollars : `${fromUnits(have, c)} ${symbol} available`}</T>
        </View>
      </Page>
    );
  }
  return (
    <Page img={IMG.send} footer={
      <>
        {!person && (
          <Press accessibilityRole="checkbox" accessibilityState={{ checked: sure }} onPress={() => setSure(!sure)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 }}>
            <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.white, backgroundColor: sure ? C.white : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{sure && <Icon n="check" size={16} w={2.6} />}</View>
            <T size={16} c={C.white} style={{ flex: 1 }}>I checked this address with them</T>
          </Press>
        )}
        {(error || poor) && <T size={15} c={C.redSoft} center accessibilityLiveRegion="polite" style={{ marginBottom: 6 }}>{error ?? `You need a little ${COINS[pays].symbol} on ${N.name} for the fee.`}</T>}
        <Btn kind="white" title={`Send ${text} ${symbol}`} busy={busy} disabled={poor || (!person && !sure)} onPress={go} />
      </>
    }>
      <Header title="Review" />
      <View style={{ alignItems: 'center', marginTop: 24 }}>
        <Badged n={net} size={76} ring="#22314F">{person ? <Avatar name={person.name} photo={person.photo} size={76} /> : <View style={[{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' }, GLASS]}><Icon n="up" size={30} c={C.white} /></View>}</Badged>
        <T size={17} c={C.soft} center style={{ marginTop: 14 }}>Sending to {person?.name ?? short(to)}</T>
        <T size={46} w="m" c={C.white} adjustsFontSizeToFit numberOfLines={1}>{text} {symbol}</T>
        <T size={18} w="m" c={C.soft}>{dollars}</T>
      </View>
      <View style={{ marginTop: 18 }}>
        <Line dark label="Network" value={`${N.name} (${N.test})`} />
        <Line dark label="Address" value={to.match(/.{1,6}/g)!.join(' ')} />
        <Line dark label="Network fee" value={fee ?? '…'} />
      </View>
    </Page>
  );
}
