import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Share, View } from 'react-native';
import type { Hex } from 'viem';
import { COINS, NETS } from '@/lib/coins';
import { useLocal } from '@/lib/currency';
import { usd } from '@/lib/money';
import { linkFor } from '@/lib/relay';
import { personById, settleLink, short, useStore } from '@/lib/store';
import { failure } from '@/lib/words';
import { Avatar, Badged, Btn, C, IconBtn, IMG, Line, SwapMark, T } from '@/ui/kit';
import { netOf, statusText, sumOf, useNow, when } from '@/ui/parts';
import { Header, Page } from '@/ui/screen';

export default function Transaction() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { txs, mode, address: mine, others } = useStore();
  const local = useLocal();
  const now = useNow(10_000);
  const t = txs.find((x) => x.id === id);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>();
  const demo = mode === 'demo';
  useEffect(() => { if (!demo && t?.kind === 'link') void linkFor(id as Hex).then(setUrl); }, [id, demo, t?.kind]);
  if (!t) return <Page light><Header light title="Payment" /><T size={16} c={C.grey} style={{ marginTop: 24 }}>Payment not found.</T></Page>;

  const amount = usd(BigInt(t.amount));
  const settle = async (how: 'claimed' | 'cancelled' | 'returned') => {
    setBusy(true); setNote(undefined);
    try { await settleLink(t.id, how); } catch (e) { setNote(failure(e)); }
    setBusy(false);
  };

  if (t.kind === 'link' && t.status === 'waiting') {
    const over = (t.expiresAt ?? 0) < now;
    return (
      <Page light footer={
        <>
          {note && <T size={15} c={C.grey} center style={{ marginBottom: 6 }} accessibilityLiveRegion="polite">{note}</T>}
          {over ? <Btn title="Take it back" busy={busy} onPress={() => settle('returned')} />
            : <Btn title="Share the link" onPress={() => (demo ? setNote('Sample payments have no link.') : url ? void Share.share({ message: `I’ve sent you ${amount} with Vornex. Open this link to get it: ${url}` }) : setNote('The link isn’t on this phone.'))} />}
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}><Btn kind="plain" title="Cancel payment" busy={busy} onPress={() => settle('cancelled')} /></View>
            {demo && <View style={{ flex: 1 }}><Btn kind="plain" title="Act out a claim" onPress={() => settle('claimed')} /></View>}
          </View>
        </>
      }>
        <Header light right={!demo && t.hash ? <IconBtn light n="block" label="See it on the blockchain" onPress={() => router.push({ pathname: '/track', params: { hash: t.hash! } })} /> : undefined} />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Image source={IMG.stand} contentFit="contain" style={{ width: '112%', aspectRatio: 1.32, alignSelf: 'center' }} />
          <T size={52} w="m" center adjustsFontSizeToFit numberOfLines={1}>{amount}</T>
          <T size={22} w="m" center style={{ marginTop: 6 }}>{fresh ? `Ready for ${t.name}` : `Sent to ${t.name} by link`}</T>
          <T size={16} c={C.grey} center style={{ marginTop: 8, paddingHorizontal: 10 }}>{over ? `${t.name} didn’t open the link in time.` : `${t.name} opens the link to get the money. If nobody does, it comes back to you.`}</T>
        </View>
      </Page>
    );
  }

  const hash = t.endHash ?? t.hash;
  const net = NETS[netOf(t)], them = t.other ?? t.address, me = t.coin && net.family !== 'evm' ? others[net.family] : mine;
  const from = t.kind === 'in' ? them : me, to = t.kind === 'in' ? me : them;
  const track = () => (hash && netOf(t) !== 'base' ? void Linking.openURL(net.tx(hash)) : router.push({ pathname: '/track', params: hash ? { hash } : {} }));
  const title = t.kind === 'swap' ? (t.status === 'failed' ? 'Swap failed' : t.status === 'pending' ? 'Swapping' : 'You got') : t.kind === 'in' ? `${t.name} sent you` : t.status === 'claimed' ? `${t.name} got it` : t.status === 'complete' ? `Sent to ${t.name}` : t.status === 'pending' ? `Sending to ${t.name}` : statusText(t);
  return (
    <Page light footer={<><Btn title={demo ? 'See a live transaction' : 'Track on the blockchain'} disabled={!demo && !hash} onPress={track} /><Btn kind="plain" title="Done" onPress={() => router.dismissTo('/home')} /></>}>
      <Header light title="Receipt" />
      <View style={{ alignItems: 'center', marginTop: 14 }}>
        <Badged n={netOf(t)} size={84}>{t.kind === 'swap' ? <SwapMark pay={t.pay} get={t.get} size={84} /> : <Avatar name={t.name} photo={personById(t.personId)?.photo} size={84} />}</Badged>
        <T size={18} c={C.grey} center style={{ marginTop: 20 }}>{title}</T>
        <T size={t.kind === 'swap' || t.coin ? 40 : 58} w="m" adjustsFontSizeToFit numberOfLines={1}>{sumOf(t)}</T>
        <T size={17} c={C.grey}>{t.kind === 'swap' ? `for ${t.pay}` : t.amount === '0' ? '' : [t.coin && amount, local.show(BigInt(t.amount))].filter(Boolean).join(', ')}</T>
      </View>
      <View style={{ marginTop: 20, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, paddingVertical: 8 }}>
        <Line label="Status" value={statusText(t)} />
        <Line label="When" value={`${when(t.at).replace(/^[ty]/, (c) => c.toUpperCase())}, ${new Date(t.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`} />
        {t.kind !== 'swap' && from && <Line label="From" value={short(from)} />}
        {t.kind !== 'swap' && to && <Line label="To" value={short(to)} />}
        <Line label="Fee" value={t.kind === 'swap' ? '0.3% pool fee' : t.coin ? (t.kind === 'in' ? 'Paid by the sender' : `Network fee, in ${COINS[t.coin === 'usdt' ? 'trx' : t.coin].symbol}`) : 'None'} />
        <Line label="Network" value={`${net.name} (${net.test})`} />
        <Line label="Type" value={COINS[t.coin ?? 'usdc'].kind} />
        <Line label="Transaction hash" value={hash ? short(hash) : demo ? 'Sample payment' : 'Waiting'} />
      </View>
    </Page>
  );
}
