import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import type { Hex } from 'viem';
import { EXPLORER } from '@/lib/chain';
import { group, usd } from '@/lib/money';
import { short, useStore } from '@/lib/store';
import { latestPayment, NETWORK, track, type Stage, type Track } from '@/lib/track';
import { Btn, C, Icon, IMG, Line, T } from '@/ui/kit';
import { useNow } from '@/ui/parts';
import { Header, Page } from '@/ui/screen';

const STEPS: [Stage, string, (t: Track) => string][] = [
  ['sent', 'Sent to the network', (t) => `Nonce ${t.nonce}`],
  ['block', 'Written in a block', (t) => (t.block === null ? 'Usually 2 seconds' : `Block ${group(t.block.toString())}`)],
  ['safe', 'Saved on Ethereum', () => 'A few minutes'],
  ['final', 'Final', () => 'Nobody can reverse it'],
];
const ORDER: Stage[] = ['sent', 'block', 'safe', 'final'];
const age = (at: number, now: number) => { const s = Math.max(0, Math.round((now - at) / 1000)); return s < 60 ? `${s} sec ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };

/** One transaction, read live from the blockchain until it is final. */
export default function TrackScreen() {
  const { hash } = useLocalSearchParams<{ hash?: Hex }>();
  const { people, address, mode } = useStore();
  const now = useNow(1000);
  const [t, setT] = useState<Track | null>();
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState('');
  const [round, setRound] = useState(0);
  useEffect(() => {
    let on = true, timer: ReturnType<typeof setTimeout> | undefined, id = hash;
    const look = async () => {
      try {
        id ??= (await latestPayment()) ?? undefined;
        const x = id ? await track(id) : null;
        if (!on) return;
        setT(x); setFailed(false);
        if (x?.stage !== 'final' && x?.stage !== 'failed') timer = setTimeout(look, x?.stage === 'safe' || x?.stage === 'block' ? 8000 : 2500);
      } catch { if (on) { setFailed(true); timer = setTimeout(look, 8000); } }
    };
    void look();
    return () => { on = false; clearTimeout(timer); };
  }, [hash, round]);

  if (!t) {
    return (
      <Page img={IMG.hero} footer={failed ? <Btn kind="white" title="Try again" onPress={() => { setFailed(false); setRound(round + 1); }} /> : undefined}>
        <Header title="On the blockchain" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          {!failed && <ActivityIndicator color={C.white} size="large" />}
          <T size={18} c={C.soft} center>{failed ? 'Can’t reach the blockchain. Check your internet.' : t === null ? 'Not on the network yet.' : 'Reading the chain…'}</T>
        </View>
      </Page>
    );
  }
  const name = (a: string) => (a === address && mode === 'wallet' ? 'You' : people.find((p) => p.address === a)?.name) ?? short(a);
  const copy = (label: string, value: string) => { void Clipboard.setStringAsync(value); setCopied(label); setTimeout(() => setCopied(''), 1400); };
  const Row = ({ label, full, value }: { label: string; full: string; value?: string }) => <Line label={label} value={copied === label ? 'Copied' : value ?? short(full)} onPress={() => copy(label, full)} />;
  const at = ORDER.indexOf(t.stage), move = t.moves[0];
  return (
    <Page img={IMG.hero} footer={<Btn kind="white" title="Open in BaseScan" onPress={() => void Linking.openURL(`${EXPLORER}/tx/${t.hash}`)} />}>
      <Header title="On the blockchain" />
      <View style={{ marginTop: 20 }}>
        <T size={48} w="m" c={C.white} numberOfLines={1} adjustsFontSizeToFit>{move ? usd(move.amount) : t.method}</T>
        {!hash && <T size={14} c={C.steel} style={{ marginTop: 4 }}>The newest payment on the network. Not yours.</T>}
        <T size={16} c={C.soft} style={{ marginTop: 4 }}>{move ? `${name(move.from)} to ${name(move.to)}` : NETWORK}</T>
      </View>
      <View style={{ marginTop: 24 }}>
        {t.stage === 'failed' ? <T size={17} w="m" c={C.redSoft}>The network refused it. No money moved.</T> : STEPS.map(([key, title, note], i) => {
          const done = i <= at, next = i === at + 1;
          return (
            <View key={key} accessible accessibilityLabel={`${title}: ${done ? 'done' : 'waiting'}`} style={{ flexDirection: 'row', gap: 16, minHeight: i < 3 ? 50 : 28 }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.white : 'transparent', borderWidth: done ? 0 : 1.5, borderColor: 'rgba(255,255,255,0.4)' }}>{done ? <Icon n="check" size={14} w={2.6} c={C.ink} /> : next && <ActivityIndicator size={14} color={C.white} />}</View>
                {i < 3 && <View style={{ flex: 1, width: 1.5, backgroundColor: i < at ? C.white : 'rgba(255,255,255,0.25)' }} />}
              </View>
              <T size={16} w="m" c={done ? C.white : C.steel} style={{ flex: 1, marginTop: 1 }}>{title}</T><T size={14} c={C.steel} style={{ marginTop: 3 }}>{note(t)}</T>
            </View>
          );
        })}
      </View>
      <View style={{ marginTop: 22, borderRadius: 24, backgroundColor: C.card, paddingHorizontal: 20, paddingVertical: 8 }}>
        <Row label="Transaction hash" full={t.hash} />
        {t.block !== null && <Line label="Confirmations" value={group(String(t.confirmations))} />}
        {t.at && <Line label="Time" value={age(t.at, now)} />}
        {move && <Row label="From" full={move.from} />}
        {move && <Row label="To" full={move.to} />}
        {t.contract && <Row label="Contract" full={t.contract} />}
        <Line label="Function" value={t.method} />
        <Line label="Standard" value={t.protocol} />
        {t.fee && <Line label="Network fee" value={`${Number(t.fee).toPrecision(3)} ETH`} />}
        <Row label="Fee paid by" full={t.payer} />
        {t.blockHash && <Row label="Block hash" full={t.blockHash} />}
        <Line label="Network" value={NETWORK} />
      </View>
    </Page>
  );
}
