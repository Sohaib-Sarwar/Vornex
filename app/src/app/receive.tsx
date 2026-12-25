import * as Clipboard from 'expo-clipboard';
import qrcode from 'qrcode-generator';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { paymentUri } from '@/lib/code';
import { CHAIN_ID, USDC_ADDRESS } from '@/lib/chain';
import { COIN_IDS, COINS, isCoinId, NETS, type Coin } from '@/lib/coins';
import { parseAmount, pressKey, usd } from '@/lib/money';
import { addressFor, dropCode, saveCode, useStore } from '@/lib/store';
import { Btn, C, CoinMark, CoinOn, Icon, IconBtn, IMG, Mark, NetMark, Press, T } from '@/ui/kit';
import { Keypad } from '@/ui/keypad';
import { goBack, Header, Page } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';

function qrPath(text: string) {
  const q = qrcode(0, 'H'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { d, n };
}

/** A QR code with a logo in the middle. The strongest error correction keeps it readable. */
export function Qr({ text, size, logo }: { text: string; size: number; logo?: ReactNode }) {
  const { d, n } = useMemo(() => qrPath(text), [text]);
  const hole = Math.floor(n * 0.2) | 1, at = (n - hole) / 2;
  return (
    <View accessible accessibilityLabel="QR code of your address" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}><Path d={d} fill={C.ink} /><Rect x={at} y={at} width={hole} height={hole} fill={C.white} /></Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>{logo ?? <Mark size={size * 0.15} c={C.ink} w={6} />}</View>
    </View>
  );
}

/** First the coin and its network, then the address for exactly that. Sending on another network loses the money. */
export default function Receive() {
  const { coin, saved } = useLocalSearchParams<{ coin?: string; saved?: string }>();
  if (isCoinId(coin)) return <Code c={coin} saved={saved} />;
  return (
    <Page light>
      <Header light title="Receive" />
      <T size={30} w="m" style={{ marginTop: 14, marginBottom: 8 }} accessibilityRole="header">What are you getting?</T>
      {COIN_IDS.map((c) => (
        <Press key={c} accessibilityLabel={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}`} onPress={() => router.push({ pathname: '/receive', params: { coin: c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 68 }}>
          <CoinOn c={c} />
          <View style={{ flex: 1 }}><T size={17} w="s">{COINS[c].symbol}</T><T size={14} c={C.grey}>{NETS[COINS[c].net].name}</T></View>
          {COINS[c].kind !== 'Main coin' && <View style={{ borderRadius: 10, backgroundColor: C.mist, paddingHorizontal: 10, paddingVertical: 4 }}><T size={13} w="m">{COINS[c].kind}</T></View>}
          <Icon n="qr" size={20} c={C.grey} />
        </Press>
      ))}
    </Page>
  );
}

/** A picture of the code with its network written on it, so it is safe to print or send to someone. */
function Card({ code, c, address, sum, onRef }: { code: string; c: Coin; address: string; sum: string; onRef: (r: Svg | null) => void }) {
  const { d, n } = useMemo(() => qrPath(code), [code]);
  const lines = address.match(/.{1,34}/g)!;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -4000 }}>
      <Svg ref={onRef} width={1000} height={1300} viewBox="0 0 1000 1300">
        <Rect width={1000} height={1300} fill={C.white} />
        <SvgText x={500} y={120} fontSize={58} fontWeight="600" fill={C.ink} textAnchor="middle">{sum ? `${sum} in ${COINS[c].symbol}` : COINS[c].symbol}</SvgText>
        <SvgText x={500} y={186} fontSize={36} fill={C.grey} textAnchor="middle">{`${NETS[COINS[c].net].name} network only (${NETS[COINS[c].net].test})`}</SvgText>
        <Path d={d} fill={C.ink} transform={`translate(130 250) scale(${740 / n})`} />
        {lines.map((l, i) => <SvgText key={i} x={500} y={1080 + i * 46} fontSize={34} fill={C.ink} textAnchor="middle">{l}</SvgText>)}
        <SvgText x={500} y={1240} fontSize={34} fontWeight="600" fill={C.ink} textAnchor="middle">Vornex</SvgText>
      </Svg>
    </View>
  );
}

function Code({ c, saved }: { c: Coin; saved?: string }) {
  const s = useStore();
  const kept = s.saved.find((x) => x.id === saved);
  const card = useRef<Svg | null>(null);
  const [label, setLabel] = useState('');
  const [naming, setNaming] = useState(false);
  const shareImage = () => card.current?.toDataURL((base64) => {
    const file = new File(Paths.cache, `Vornex ${COINS[c].symbol} on ${NETS[COINS[c].net].name}.png`);
    if (file.exists) file.delete();
    file.create(); file.write(base64, { encoding: 'base64' });
    void shareAsync(file.uri, { mimeType: 'image/png' }).catch(() => {});
  });
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState(kept && kept.amount !== '0' ? (Number(kept.amount) / 1e6).toString() : '0');
  const { symbol, net } = COINS[c], address = addressFor(s, c);
  const amount = parseAmount(text) ?? 0n;
  const code = c === 'usdc' && amount > 0n ? paymentUri(USDC_ADDRESS, CHAIN_ID, s.address, amount) : address;

  if (asking) {
    return (
      <Page img={IMG.send} scroll={false} footer={<><Keypad onKey={(k) => setText(pressKey(text, k))} /><Btn kind="white" title={amount > 0n ? `Ask for ${usd(amount)}` : 'Any amount'} onPress={() => setAsking(false)} /></>}>
        <Header title="Ask for an amount" />
        <View style={{ flex: 1, justifyContent: 'center' }}><T size={92} w="m" c={C.white} center adjustsFontSizeToFit numberOfLines={1}>${text}</T></View>
      </Page>
    );
  }
  return (
    <Page img={IMG.hero} footer={
      <>
        <Btn kind="white" title={copied ? 'Copied' : 'Copy address'} onPress={async () => { await Clipboard.setStringAsync(address); setCopied(true); setTimeout(() => setCopied(false), 2000); }} />
        <View style={{ flexDirection: 'row' }}>
          {c === 'usdc' && <View style={{ flex: 1 }}><Btn kind="plainLight" title={amount > 0n ? 'Change amount' : 'Set an amount'} onPress={() => setAsking(true)} /></View>}
          <View style={{ flex: 1 }}><Btn kind="plainLight" title="Share code" onPress={shareImage} /></View>
        </View>
      </>
    }>
      <Header title={kept?.label ?? `Receive ${symbol}`} right={<IconBtn n={kept ? 'close' : 'save'} label={kept ? 'Remove this saved code' : 'Save this code'} onPress={() => { if (kept) { dropCode(kept.id); goBack(); } else setNaming(true); }} />} />
      <Card code={code} c={c} address={address} sum={amount > 0n ? usd(amount) : ''} onRef={(r) => { card.current = r; }} />
      <Sheet open={naming} onClose={() => setNaming(false)} title="Save this code">
        <TextInput value={label} onChangeText={setLabel} placeholder="Rent, salary, shop…" placeholderTextColor={C.grey} accessibilityLabel="Name for this code" maxLength={24} style={{ marginTop: 16, height: 60, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, fontSize: 17, fontFamily: 'Geist_500Medium', color: C.ink }} />
        <View style={{ height: 12 }} /><Btn title="Save" disabled={!label.trim()} onPress={() => { saveCode(label, c, amount); setNaming(false); router.dismissTo('/home'); router.push('/account'); }} />
      </Sheet>
      <View style={{ flex: 1, justifyContent: 'center', paddingVertical: 14 }}>
        <View style={{ backgroundColor: C.white, borderRadius: 32, padding: 24, alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: 380 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 20, backgroundColor: C.mist, paddingLeft: 10, paddingRight: 16, minHeight: 40, marginBottom: 20 }}><NetMark n={net} size={22} /><T size={15} w="s">{NETS[net].name} network</T></View>
          <Qr text={code} size={232} logo={<CoinMark c={c} size={40} />} />
          {amount > 0n && <T size={28} w="m" center style={{ marginTop: 14 }}>{usd(amount)}</T>}
          <T size={15} c={C.grey} center style={{ marginTop: 16 }} selectable>{address.match(/.{1,6}/g)!.join(' ')}</T>
        </View>
        <T size={15} c={C.soft} center style={{ marginTop: 16, paddingHorizontal: 12 }}>Only send {symbol} on {NETS[net].name} ({NETS[net].test}). Anything else is lost.</T>
      </View>
    </Page>
  );
}
