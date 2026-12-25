import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { pressKey } from '@/lib/money';
import { usePrices } from '@/lib/prices';
import { confirmPerson } from '@/lib/quick';
import { COIN_IDS, isCoinId, NETS, type Coin } from '@/lib/coins';
import { balanceOf, quoteSwap, swap, useStore } from '@/lib/store';
import { COINS, fromUnits, minimumOut, toUnits, worth } from '@/lib/swap';
import { failure } from '@/lib/words';
import { Btn, C, CoinOn, GLASS, Icon, IMG, Line, Press, T } from '@/ui/kit';
import { Keypad } from '@/ui/keypad';
import { Header, Page } from '@/ui/screen';
import { Choice, Sheet } from '@/ui/sheet';

export default function Swap() {
  const s = useStore();
  const { prices } = usePrices();
  const { from: given, to: into } = useLocalSearchParams<{ from?: string; to?: string }>();
  const demo = s.mode === 'demo';
  const [from, setFrom] = useState<Coin>(isCoinId(given) ? given : 'usdc');
  const [to, setTo] = useState<Coin>(isCoinId(into) && into !== given ? into : given === 'eth' ? 'usdc' : 'eth');
  const [text, setText] = useState('0');
  const [priced, setPriced] = useState<{ key: string; pair: string; put: bigint; out: bigint } | null>(null);
  const [error, setError] = useState<string>();
  const [pick, setPick] = useState<'from' | 'to' | null>(null);
  const [busy, setBusy] = useState(false);
  const amount = toUnits(text, from) ?? 0n;
  const have = balanceOf(s, from);
  const key = `${from}>${to}:${amount}`;
  const quote = priced?.key === key ? priced.out : null; // a price counts only for the exact trade it was made for
  const seen = amount > 0n && priced?.pair === from + to ? priced : null; // shown, dimmed, until the new price arrives
  const coins: Coin[] = demo ? COIN_IDS : ['usdc', 'eth'];

  useEffect(() => {
    if (amount === 0n) return;
    let on = true;
    const get = () => quoteSwap(from, to, amount, prices).then((q) => { if (on) { setPriced({ key, pair: from + to, put: amount, out: q }); setError(undefined); } }, () => { if (on) { setPriced(null); setError('No price right now.'); } });
    const first = setTimeout(get, demo ? 0 : 350); // wait for typing to stop before asking the pool
    const again = setInterval(get, 15_000);
    return () => { on = false; clearTimeout(first); clearInterval(again); };
  }, [key, prices, demo]);

  const choose = (c: Coin) => {
    if (pick === 'from') { if (c === to) setTo(from); setFrom(c); setText('0'); }
    if (pick === 'to') { if (c === from) { setFrom(to); setText('0'); } setTo(c); }
    setPick(null);
  };
  const flip = () => { setFrom(to); setTo(from); setText(quote ? fromUnits(quote, to).replace(/,/g, '') : '0'); };
  const one = seen && seen.put ? (Number(seen.out) / 10 ** COINS[to].decimals) / (Number(seen.put) / 10 ** COINS[from].decimals) : null;
  const rate = one === null ? '' : from === 'usdc' ? `1 ${COINS[to].symbol} = $${(1 / one).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : to === 'usdc' ? `1 ${COINS[from].symbol} = $${one.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : `1 ${COINS[from].symbol} = ${one.toPrecision(5)} ${COINS[to].symbol}`;
  const short = amount > have;

  const go = async () => {
    setBusy(true); setError(undefined);
    try {
      if (s.quick && !(await confirmPerson(`Swap ${text} ${COINS[from].symbol}`))) return setBusy(false);
      const id = await swap(from, to, amount, quote!);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.dismissTo('/home');
      router.push({ pathname: '/tx', params: { id } });
    } catch (e) { setError(failure(e)); setBusy(false); }
  };

  const panel = (side: 'from' | 'to', coin: Coin, value: string, note: string, dark: boolean) => (
    <View style={[{ borderRadius: 26, paddingVertical: 16, paddingLeft: 20, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }, dark ? GLASS : { backgroundColor: C.card }]}>
      <View style={{ flex: 1 }}>
        <T size={14} c={dark ? C.soft : C.grey}>{side === 'from' ? 'You pay' : 'You get'}</T>
        <T size={value.length > 9 ? 28 : 36} w="m" c={dark ? C.white : C.text} numberOfLines={1} maxFontSizeMultiplier={1}>{value}</T>
        <T size={14} c={dark ? C.soft : C.grey} numberOfLines={1}>{note}</T>
      </View>
      <Press accessibilityLabel={`${side === 'from' ? 'Pay with' : 'Get'} ${COINS[coin].symbol}. Change`} onPress={() => setPick(side)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, borderRadius: 24, paddingLeft: 6, paddingRight: 14, backgroundColor: dark ? 'rgba(255,255,255,0.16)' : C.mist }}>
        <CoinOn c={coin} size={34} ring={dark ? '#3A4A6B' : C.mist} /><T size={16} w="s" c={dark ? C.white : C.text}>{COINS[coin].symbol}</T>
      </Press>
    </View>
  );
  const usdOf = (units: bigint, c: Coin) => (prices && units ? `$${worth(units, c, prices).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}` : '$0.00');

  return (
    <Page img={IMG.send} scroll={false} footer={
      <>
        <Keypad onKey={(k) => setText(pressKey(text, k, COINS[from].show))} />
        <View style={{ height: 4 }} />
        <Btn kind="white" title={short ? `Not enough ${COINS[from].symbol}` : 'Swap'} busy={busy} disabled={short || !quote} onPress={go} />
      </>
    }>
      <Header title="Swap" right={<Press accessibilityLabel="Use all" onPress={() => setText(fromUnits(from === 'eth' && !demo ? (have * 9n) / 10n : have, from).replace(/,/g, ''))} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T size={16} w="m" c={C.white}>Max</T></Press>} />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {panel('from', from, text, `${fromUnits(have, from)} available`, true)}
        <View style={{ height: 8, zIndex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Press accessibilityLabel="Switch direction" onPress={flip} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.ink, borderWidth: 3, borderColor: '#22314F', alignItems: 'center', justifyContent: 'center' }}><Icon n="swap" size={19} c={C.white} /></Press>
        </View>
        <View style={{ opacity: seen && !quote ? 0.6 : 1 }}>{panel('to', to, seen ? fromUnits(seen.out, to) : '0', usdOf(seen?.out ?? 0n, to), false)}</View>
        <View style={{ minHeight: 96, justifyContent: 'center' }}>
          {error ? <T size={15} c="#FFC9C2" center accessibilityLiveRegion="polite">{error}</T> : seen ? (
            <>
              <Line dark label="Rate with fee" value={rate} />
              <Line dark label="At least" value={`${fromUnits(minimumOut(seen.out), to)} ${COINS[to].symbol}`} />
            </>
          ) : <T size={15} c={C.steel} center>{demo ? 'Live market price' : 'Uniswap test pool'}</T>}
        </View>
      </View>
      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick === 'from' ? 'Pay with' : 'Get'}>
        <View style={{ height: 8 }} />
        {coins.map((c) => <Choice key={c} mark={<CoinOn c={c} />} title={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}`} note={`${fromUnits(balanceOf(s, c), c)} available`} on={c === (pick === 'from' ? from : to)} onPress={() => choose(c)} />)}
      </Sheet>
    </Page>
  );
}
