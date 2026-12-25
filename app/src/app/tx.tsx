import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Linking, Share, View } from 'react-native';
import type { Hex } from 'viem';
import { COINS, NETS } from '@/lib/coins';
import { useLocal } from '@/lib/currency';
import { usd } from '@/lib/money';
import { linkFor } from '@/lib/relay';
import { personById, settleLink, short, useStore } from '@/lib/store';
import { failure } from '@/lib/words';
import { Avatar, Badged, Btn, C, Icon, IMG, Line, SwapMark, T } from '@/ui/kit';
import { netOf, statusText, sumOf, useNow, when } from '@/ui/parts';
import { Header, Page, Rise } from '@/ui/screen';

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

  const hash = t.endHash ?? t.hash, swap = t.kind === 'swap', open = t.kind === 'link' && t.status === 'waiting', over = open && (t.expiresAt ?? 0) < now;
  const net = NETS[netOf(t)], them = t.other ?? t.address, me = t.coin && net.family !== 'evm' ? others[net.family] : mine;
  const track = () => (hash && netOf(t) !== 'base' ? void Linking.openURL(net.tx(hash)) : router.push({ pathname: '/track', params: hash ? { hash } : {} }));
  const title = swap ? (t.status === 'failed' ? 'Swap failed' : t.status === 'pending' ? 'Swapping' : 'You got') : t.kind === 'in' ? `${t.name} sent you` : open ? (fresh ? `Ready for ${t.name}` : `Sent to ${t.name} by link`) : t.status === 'claimed' ? `${t.name} got it` : t.status === 'complete' ? `Sent to ${t.name}` : t.status === 'pending' ? `Sending to ${t.name}` : `${statusText(t)}, to ${t.name}`;
  const kind = COINS[t.coin ?? 'usdc'].kind, self = { name: 'You', photo: 'me', at: me }, theirs = { name: t.name, photo: personById(t.personId)?.photo, at: them };
  const sides = t.kind === 'in' ? [theirs, self] : [self, theirs];
  const share = () => (demo ? setNote('Sample payments have no link.') : url ? void Share.share({ message: `I’ve sent you ${amount} with Vornex. Open this link to get it: ${url}` }) : setNote('The link isn’t on this phone.'));
  return (
    <Page img={IMG.hero}>
      <Header title="Receipt" />
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Badged n={swap ? netOf(t) : undefined} c={swap ? undefined : t.coin ?? 'usdc'} size={72} ring={C.night}>{swap ? <SwapMark pay={t.pay} get={t.get} size={72} /> : <Avatar name={t.name} photo={theirs.photo} size={72} />}</Badged>
        <T size={17} c={C.soft} center style={{ marginTop: 16 }}>{title}</T>
        <T size={48} w="m" c={C.white} adjustsFontSizeToFit numberOfLines={1}>{sumOf(t)}</T>
        <T size={16} c={C.soft}>{swap ? `for ${t.pay}` : t.amount === '0' ? '' : [t.coin && amount, local.show(BigInt(t.amount))].filter(Boolean).join(', ')}</T>
      </View>
      <Rise>
        {!swap && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {sides.map((x, i) => (
              <Fragment key={i}>
                {i === 1 && <Icon n="next" size={16} c={C.grey} w={2.2} />}
                <View accessible accessibilityLabel={`${i ? 'To' : 'From'} ${x.name}${x.at ? `, ${short(x.at)}` : ''}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 22, backgroundColor: C.mist, padding: 11 }}>
                  <Avatar name={x.name} photo={x.photo} size={38} />
                  <View style={{ flex: 1 }}><T size={15} w="s" numberOfLines={1}>{x.name}</T><T size={12} c={C.grey} numberOfLines={1}>{x.at ? short(x.at) : 'By link'}</T></View>
                </View>
              </Fragment>
            ))}
          </View>
        )}
        <View style={{ marginTop: swap ? 0 : 10 }}>
          <Line label="Status" value={statusText(t)} />
          <Line label="Time" value={`${when(t.at).replace(/^[ty]/, (c) => c.toUpperCase())}, ${new Date(t.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`} />
          <Line label="Network" value={kind === 'Main coin' || swap ? net.name : `${net.name}, ${kind}`} />
          <Line label="Fee" value={swap ? '0.3% pool fee' : t.coin ? (t.kind === 'in' ? 'Paid by the sender' : `Network fee, in ${COINS[t.coin === 'usdt' ? 'trx' : t.coin].symbol}`) : 'None'} />
          <Line label="Transaction hash" value={hash ? short(hash) : demo ? 'Sample payment' : 'On its way'} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', paddingVertical: 10 }}>
          {(note || open) && <T size={15} c={C.grey} center accessibilityLiveRegion="polite">{note ?? (over ? `${t.name} didn’t open the link in time.` : `${t.name} opens the link to get the money. If nobody does, it comes back to you.`)}</T>}
        </View>
        {open ? (
          <>
            {over ? <Btn title="Take it back" busy={busy} onPress={() => settle('returned')} /> : <Btn title="Share the link" onPress={share} />}
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1 }}><Btn kind="plain" title="Cancel payment" busy={busy} onPress={() => settle('cancelled')} /></View>
              {demo ? <View style={{ flex: 1 }}><Btn kind="plain" title="Act out a claim" onPress={() => settle('claimed')} /></View>
                : hash && <View style={{ flex: 1 }}><Btn kind="plain" title="Track it" onPress={track} /></View>}
            </View>
          </>
        ) : (
          <>
            <Btn title={demo ? 'See a live transaction' : 'Track on the blockchain'} disabled={!demo && !hash} onPress={track} />
            <Btn kind="plain" title="Done" onPress={() => router.dismissTo('/home')} />
          </>
        )}
      </Rise>
    </Page>
  );
}
