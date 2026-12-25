import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { COINS, isCoinId, NETS } from '@/lib/coins';
import { usePrices } from '@/lib/prices';
import { balanceOf, short, addressFor, useStore } from '@/lib/store';
import { fromUnits, worth } from '@/lib/swap';
import { C, CoinOn, IMG, PillBtn, Press, T, Icon } from '@/ui/kit';
import { DOTS, TxRow } from '@/ui/parts';
import { Header, Page } from '@/ui/screen';

/** One coin on one network: how much, its address, and what moved. */
export default function CoinPage() {
  const { c } = useLocalSearchParams<{ c: string }>();
  const s = useStore();
  const { prices } = usePrices();
  if (!isCoinId(c)) return null;
  const { symbol, net, kind } = COINS[c], have = balanceOf(s, c), q = prices?.coins[c];
  const list = s.txs.filter((t) => (t.kind === 'swap' ? net === 'base' && [t.pay, t.get].some((x) => x?.endsWith(` ${symbol}`)) : (t.coin ?? 'usdc') === c)).slice(0, 12);
  const swaps = s.mode === 'demo' || c === 'usdc' || c === 'eth';
  return (
    <Page img={IMG.hero}>
      <Header title={symbol} />
      <View style={{ alignItems: 'center', marginTop: 12 }}>
        <CoinOn c={c} size={72} ring={C.night} />
        <T size={34} w="m" c={C.white} center numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 14 }}>{s.hidden ? DOTS : fromUnits(have, c)} {symbol}</T>
        <T size={16} c={C.soft}>{q?.usd && !s.hidden ? `$${worth(have, c, prices!).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ' '}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <PillBtn title="Send" n="up" light onPress={() => router.push(c === 'usdc' ? '/send' : { pathname: '/pay', params: { c } })} />
        <PillBtn title="Receive" n="down" onPress={() => router.push({ pathname: '/receive', params: { coin: c } })} />
      </View>
      <View style={{ flex: 1, marginTop: 20, marginHorizontal: -22, marginBottom: -24, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.paper, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 30 }}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
          {[['Network', NETS[net].name], ['Type', kind], ['Address', short(addressFor(s, c))]].map(([a, b]) => <View key={a} style={{ flex: 1, borderRadius: 18, backgroundColor: C.mist, padding: 13 }}><T size={13} c={C.grey}>{a}</T><T size={15} w="m" numberOfLines={1} adjustsFontSizeToFit>{b}</T></View>)}
        </View>
        {swaps && <Press accessibilityLabel={`Swap ${symbol}`} onPress={() => router.push({ pathname: '/swap', params: { from: c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 }}><Icon n="swap" /><T size={17} w="m" style={{ flex: 1 }}>Swap {symbol}</T><Icon n="next" size={16} c={C.grey} /></Press>}
        {list.length ? list.map((t) => <TxRow key={t.id} t={t} />) : <T size={16} c={C.grey} style={{ paddingVertical: 14 }}>No {symbol} payments yet.</T>}
      </View>
    </Page>
  );
}
