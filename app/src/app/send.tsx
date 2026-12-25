import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { CHAIN_ID } from '@/lib/chain';
import { readCode } from '@/lib/code';
import { useLocal } from '@/lib/currency';
import { parseAmount, pressKey, usd } from '@/lib/money';
import { balanceOf, personById, short, useStore } from '@/lib/store';
import { fromUnits } from '@/lib/swap';
import { COIN_IDS, COINS, NETS } from '@/lib/coins';
import { Avatar, Btn, C, CoinOn, GLASS, Icon, IMG, Press, T } from '@/ui/kit';
import { Keypad } from '@/ui/keypad';
import { Header, Page } from '@/ui/screen';
import { Choice, Sheet } from '@/ui/sheet';

export const PROBLEM = {
  network: 'Wrong network. Use Base Sepolia.',
  secret: 'That’s a secret key or phrase. Never share it.',
  checksum: 'That address has a mistake in it.',
  unknown: 'Not an address or payment code.',
} as const;

export default function Send() {
  const q = useLocalSearchParams<{ person?: string; to?: string; amount?: string; link?: string }>();
  const s = useStore(), { people, usdc } = s;
  const local = useLocal();
  const [text, setText] = useState(q.amount ? (Number(q.amount) / 1e6).toString() : '0');
  const [who, setWho] = useState<{ person?: string; to?: string; link?: boolean }>({ person: q.person, to: q.to, link: q.link === '1' });
  const [open, setOpen] = useState(!q.person && !q.to && !q.link);
  const [coins, setCoins] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string>();

  const person = personById(who.person);
  const chosen = !!(person || who.to || who.link);
  const amount = parseAmount(text) ?? 0n;
  const big = text.length < 5 ? 92 : text.length < 7 ? 76 : 60;
  const tooMuch = amount > BigInt(usdc);
  const label = person ? `To ${person.name}` : who.to ? `To ${short(who.to)}` : who.link ? 'To anyone with the link' : 'Choose who gets it';

  const useAddress = (input: string) => {
    const code = readCode(input, CHAIN_ID);
    if (code.kind === 'problem') return setError(PROBLEM[code.reason]);
    if (code.kind === 'other') { setOpen(false); return router.replace({ pathname: '/pay', params: { c: ({ btc: 'btc', tron: 'usdt', sol: 'sol' } as const)[code.family], to: code.address } }); }
    if (code.kind === 'claim') return setError('That’s a money link. Scan it from Home.');
    const to = code.kind === 'payment' ? code.to : code.address;
    const saved = people.find((p) => p.address === to);
    setWho(saved ? { person: saved.id } : { to });
    if (code.kind === 'payment' && code.amount) setText((Number(code.amount) / 1e6).toString());
    setOpen(false); setTyped(''); setError(undefined);
  };
  const next = () => router.push({ pathname: '/review', params: { amount: amount.toString(), ...(person ? { person: person.id } : who.to ? { to: who.to } : { link: '1' }) } });

  return (
    <Page img={IMG.send} scroll={false} footer={
      <>
        <Keypad onKey={(k) => setText(pressKey(text, k))} />
        <View style={{ height: 6 }} />
        <Btn title={chosen ? 'Review' : 'Choose a person'} kind="white" disabled={chosen && (amount === 0n || tooMuch)} onPress={chosen ? next : () => setOpen(true)} />
      </>
    }>
      <Header title="Send money" right={<Press accessibilityLabel="Sending USDC on Base. Change coin" onPress={() => setCoins(true)} style={{ height: 48, borderRadius: 24, paddingLeft: 6, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.13)' }}><CoinOn c="usdc" size={34} ring="#33425F" /><View style={{ transform: [{ rotate: '90deg' }] }}><Icon n="next" size={14} c={C.white} w={2.4} /></View></Press>} />
      <Press onPress={() => setOpen(true)} accessibilityLabel={`${label}. Change`} style={[{ alignSelf: 'center', marginTop: 18, minHeight: 58, paddingLeft: 7, paddingRight: 22, borderRadius: 30, flexDirection: 'row', alignItems: 'center', gap: 12 }, GLASS]}>
        {person ? <Avatar name={person.name} photo={person.photo} size={44} />
          : <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}><Icon n={who.link ? 'link' : 'people'} size={20} c={C.white} /></View>}
        <T size={17} w="m" c={C.white} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</T>
      </Press>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <T size={big} w="m" c={C.white} center numberOfLines={1} maxFontSizeMultiplier={1} accessibilityLabel={`${text} dollars`}><T size={big} w="m" c={C.steel} maxFontSizeMultiplier={1}>$</T>{text}</T>
        <T size={24} w="m" c={C.soft} center style={{ marginTop: 6 }}>{local.show(amount) ?? ' '}</T>
        <T size={15} c={tooMuch ? '#FFC9C2' : C.steel} center style={{ marginTop: 8 }} accessibilityLiveRegion="polite">{tooMuch ? `Only ${usd(BigInt(usdc))} available` : `${usd(BigInt(usdc))} available`}</T>
      </View>

      <Sheet open={coins} onClose={() => setCoins(false)} title="Send which coin?">
        <View style={{ height: 8 }} />
        {COIN_IDS.map((c) => <Choice key={c} mark={<CoinOn c={c} />} title={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}`} note={`${fromUnits(balanceOf(s, c), c)} available`} on={c === 'usdc'} onPress={() => { setCoins(false); if (c !== 'usdc') router.replace({ pathname: '/pay', params: { c } }); }} />)}
      </Sheet>
      <Sheet open={open} onClose={() => setOpen(false)} title="Who gets it?">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 }}>
              <TextInput value={typed} onChangeText={(t) => { setTyped(t); setError(undefined); }} placeholder="Wallet address" placeholderTextColor={C.grey} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Wallet address"
                onSubmitEditing={() => useAddress(typed)} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: C.mist, paddingHorizontal: 20, fontSize: 16, fontFamily: 'Geist_500Medium', color: C.text }} />
              <Press accessibilityLabel={typed ? 'Use this address' : 'Paste'} onPress={async () => useAddress(typed || (await Clipboard.getStringAsync()))} style={{ height: 56, borderRadius: 28, paddingHorizontal: 20, backgroundColor: C.solid, justifyContent: 'center' }}><T size={16} w="s" c={C.onSolid}>{typed ? 'Use' : 'Paste'}</T></Press>
            </View>
            {error && <T size={15} c={C.red} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">{error}</T>}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {([['scan', 'Scan', () => { setOpen(false); router.replace('/scan'); }], ['link', 'No wallet yet', () => { setWho({ link: true }); setOpen(false); }]] as const).map(([n, title, go]) => (
                <Press key={n} onPress={go} accessibilityLabel={title} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: C.mist, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}><Icon n={n} size={20} /><T size={16} w="m">{title}</T></Press>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, marginTop: 22 }}>
              {people.map((p) => (
                <Press key={p.id} accessibilityLabel={p.name} onPress={() => { setWho({ person: p.id }); setOpen(false); }} style={{ width: '25%', alignItems: 'center', gap: 7 }}>
                  <Avatar name={p.name} photo={p.photo} size={62} /><T size={14} w="m" numberOfLines={1}>{p.name}</T>
                </Press>
              ))}
            </View>
      </Sheet>
    </Page>
  );
}
