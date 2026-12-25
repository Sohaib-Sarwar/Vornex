import * as Clipboard from 'expo-clipboard';
import qrcode from 'qrcode-generator';
import { File, Paths } from 'expo-file-system';
import { Asset } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Image, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { router, useLocalSearchParams } from 'expo-router';
import { paymentUri } from '@/lib/code';
import { CHAIN_ID, USDC_ADDRESS } from '@/lib/chain';
import { COIN_IDS, COINS, isCoinId, NETS, type Coin } from '@/lib/coins';
import { parseAmount, pressKey, usd } from '@/lib/money';
import { addressFor, dropCode, saveCode, useStore } from '@/lib/store';
import { Btn, C, CoinMark, CoinOn, Icon, IMG, Mark, NetMark, Press, T, type IconName } from '@/ui/kit';
import { Keypad } from '@/ui/keypad';
import { goBack, Header, Page, Rise } from '@/ui/screen';
import { Round, Sheet } from '@/ui/sheet';

const round = (x: number, y: number, w: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${w - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
/** Softly rounded squares and corner marks. Squares under the logo are left out. */
function qrPath(text: string) {
  const q = qrcode(0, 'H'); q.addData(text); q.make();
  const n = q.getModuleCount(), hole = Math.floor(n * 0.2) | 1, from = (n - hole) / 2, to = from + hole;
  const corner = (x: number, y: number) => (x < 7 || x >= n - 7) && y < 7 || (x < 7 && y >= n - 7);
  const inHole = (x: number, y: number) => x >= from && x < to && y >= from && y < to;
  const dark = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && q.isDark(y, x) && !corner(x, y) && !inHole(x, y);
  let dots = '', eyes = '';
  // A corner is rounded only where nothing touches it, so neighbours stay joined and the code stays easy to scan.
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!dark(x, y)) continue;
    const u = dark(x, y - 1), r = dark(x + 1, y), d = dark(x, y + 1), l = dark(x - 1, y), k = 0.42;
    const tl = u || l ? 0 : k, tr = u || r ? 0 : k, br = d || r ? 0 : k, bl = d || l ? 0 : k;
    dots += `M${x + tl} ${y}H${x + 1 - tr}${tr ? `a${k} ${k} 0 0 1 ${k} ${k}` : ''}V${y + 1 - br}${br ? `a${k} ${k} 0 0 1 ${-k} ${k}` : ''}H${x + bl}${bl ? `a${k} ${k} 0 0 1 ${-k} ${-k}` : ''}V${y + tl}${tl ? `a${k} ${k} 0 0 1 ${k} ${-k}` : ''}z`;
  }
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]] as const) eyes += round(x, y, 7, 2.1) + round(x + 1, y + 1, 5, 1.3) + round(x + 2, y + 2, 3, 0.9);
  return { dots, eyes, n };
}

/** A QR code with a logo in the middle. The strongest error correction keeps it readable. */
export function Qr({ text, size, logo }: { text: string; size: number; logo?: ReactNode }) {
  const { dots, eyes, n } = useMemo(() => qrPath(text), [text]);
  return (
    <View accessible accessibilityLabel="QR code of your address" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}><Path d={dots} fill={C.ink} /><Path d={eyes} fill={C.ink} fillRule="evenodd" /></Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>{logo ?? <Mark size={size * 0.15} c={C.ink} w={6} />}</View>
    </View>
  );
}

/** First the coin and its network, then the address for exactly that. Sending on another network loses the money. */
export default function Receive() {
  const { coin, saved } = useLocalSearchParams<{ coin?: string; saved?: string }>();
  if (isCoinId(coin)) return <Code c={coin} saved={saved} />;
  return (
    <Page img={IMG.hero}>
      <Header />
      <T size={38} w="m" c={C.white} style={{ marginTop: 10 }} accessibilityRole="header">Receive</T>
      <T size={18} w="m" c={C.soft}>Choose a coin and its network</T>
      <Rise>
        {COIN_IDS.map((c) => (
          <Press key={c} accessibilityLabel={`${COINS[c].symbol} on ${NETS[COINS[c].net].name}`} onPress={() => router.push({ pathname: '/receive', params: { coin: c } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 66 }}>
            <CoinOn c={c} size={44} />
            <View style={{ flex: 1 }}>
              <T size={17} w="s">{COINS[c].symbol}</T>
              <T size={14} c={C.grey}>{NETS[COINS[c].net].name}{COINS[c].kind === 'Main coin' ? '' : `, ${COINS[c].kind}`}</T>
            </View>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}><Icon n="qr" size={19} /></View>
          </Press>
        ))}
      </Rise>
    </Page>
  );
}

/** The picture that is shared or saved: the same look as the page, with the network written on it. */
function Card({ code, c, address, sum, ref }: { code: string; c: Coin; address: string; sum: string; ref: Ref<ComponentRef<typeof View>> }) {
  const { symbol, net, kind } = COINS[c];
  const parts = address.match(/.{1,6}/g)!; // read aloud and compared in small groups
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: -4000, top: 0 }}>
      <View ref={ref} collapsable={false} style={{ width: 360, backgroundColor: C.night, overflow: 'hidden', padding: 26 }}>
        <Image source={IMG.hero as number} resizeMode="cover" fadeDuration={0} style={{ position: 'absolute', top: 0, left: 0, width: 360, height: 700 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Mark size={25} /><T allowFontScaling={false} size={19} w="m" c={C.white} style={{ flex: 1 }}>Vornex</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 34, borderRadius: 17, paddingLeft: 7, paddingRight: 13, backgroundColor: 'rgba(255,255,255,0.14)' }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><NetMark n={net} size={20} /></View>
            <T allowFontScaling={false} size={14} w="m" c={C.white}>{NETS[net].name}</T>
          </View>
        </View>
        <T allowFontScaling={false} size={34} w="m" c={C.white} numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 30 }}>{sum ? `Send ${sum}` : `Send ${symbol}`}</T>
        <T allowFontScaling={false} size={16} c={C.soft} style={{ marginTop: 2 }}>{sum ? `In ${symbol}. Scan with any wallet.` : 'Scan with any wallet.'}</T>
        <View style={{ backgroundColor: C.white, borderRadius: 34, padding: 26, marginTop: 24, alignItems: 'center' }}><Qr text={code} size={256} logo={<CoinMark c={c} size={46} />} /></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 11, rowGap: 3, marginTop: 24 }}>
          {parts.map((x, i) => <T key={i} allowFontScaling={false} size={16} w="m" c={i === 0 || i === parts.length - 1 ? C.white : C.steel}>{x}</T>)}
        </View>
        <T allowFontScaling={false} size={13} c={C.steel} center style={{ marginTop: 18 }}>Only {symbol} on {NETS[net].name} ({NETS[net].test}{kind === 'Main coin' ? '' : `, ${kind}`})</T>
      </View>
    </View>
  );
}

function Code({ c, saved }: { c: Coin; saved?: string }) {
  const s = useStore();
  const kept = s.saved.find((x) => x.id === saved);
  const card = useRef<ComponentRef<typeof View>>(null);
  const [label, setLabel] = useState('');
  const [naming, setNaming] = useState(false);
  const [stored, setStored] = useState<'no' | 'yes' | 'failed'>('no');
  /** Draws the card into a picture with a clear name. */
  const picture = async () => {
    const shot = new File(await captureRef(card, { format: 'png', width: 1080 }));
    const file = new File(Paths.cache, `Vornex ${COINS[c].symbol} on ${NETS[COINS[c].net].name}.png`);
    if (file.exists) file.delete();
    shot.move(file);
    return file.uri;
  };
  const shareImage = async () => { try { await shareAsync(await picture(), { mimeType: 'image/png' }); } catch { /* closed without sharing */ } };
  const toGallery = async () => {
    try { await Asset.create(await picture()); setStored('yes'); } catch (e) { if (__DEV__) console.log('gallery', e); setStored('failed'); }
    setTimeout(() => setStored('no'), 2500);
  };
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState(kept && kept.amount !== '0' ? (Number(kept.amount) / 1e6).toString() : '0');
  const { symbol, net, kind } = COINS[c], address = addressFor(s, c);
  const amount = parseAmount(text) ?? 0n;
  const code = c === 'usdc' && amount > 0n ? paymentUri(USDC_ADDRESS, CHAIN_ID, s.address, amount) : address;

  const copy = async () => { await Clipboard.setStringAsync(address); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const actions: [IconName, string, () => void][] = [
    ['share', 'Share', () => void shareImage()],
    [stored === 'yes' ? 'check' : 'download', stored === 'yes' ? 'Saved' : stored === 'failed' ? 'Not saved' : 'Download', () => void toGallery()],
    ...(c === 'usdc' ? [['usd', 'Amount', () => setAsking(true)] as [IconName, string, () => void]] : []),
    kept ? ['close', 'Remove', () => { dropCode(kept.id); goBack(); }] : ['save', 'Keep', () => setNaming(true)],
  ];

  if (asking) {
    return (
      <Page img={IMG.send} scroll={false} footer={<><Keypad onKey={(k) => setText(pressKey(text, k))} /><Btn kind="white" title={amount > 0n ? `Ask for ${usd(amount)}` : 'Any amount'} onPress={() => setAsking(false)} /></>}>
        <Header title="Ask for an amount" />
        <View style={{ flex: 1, justifyContent: 'center' }}><T size={92} w="m" c={C.white} center adjustsFontSizeToFit numberOfLines={1}>${text}</T></View>
      </Page>
    );
  }
  return (
    <Page img={IMG.hero}>
      <Header title={kept?.label ?? 'Receive'} />
      <Card code={code} c={c} address={address} sum={amount > 0n ? usd(amount) : ''} ref={card} />
      <Sheet open={naming} onClose={() => setNaming(false)} title="Save this code">
        <TextInput value={label} onChangeText={setLabel} placeholder="Rent, salary, shop…" placeholderTextColor={C.grey} accessibilityLabel="Name for this code" maxLength={24} style={{ marginTop: 16, height: 60, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, fontSize: 17, fontFamily: 'Geist_500Medium', color: C.ink }} />
        <View style={{ height: 12 }} /><Btn title="Save" disabled={!label.trim()} onPress={() => { saveCode(label, c, amount); setNaming(false); router.dismissTo('/home'); router.push('/account'); }} />
      </Sheet>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 }}>
        <CoinOn c={c} size={58} ring={C.night} />
        <View style={{ flex: 1 }}>
          <T size={30} w="m" c={C.white} numberOfLines={1} adjustsFontSizeToFit>{amount > 0n ? `${usd(amount)} in ${symbol}` : symbol}</T>
          <T size={16} c={C.soft}>{NETS[net].name}{kind === 'Main coin' ? '' : `, ${kind}`}</T>
        </View>
      </View>
      <Rise>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 10 }}><Qr text={code} size={248} logo={<CoinMark c={c} size={42} />} /></View>
        <Press accessibilityLabel={`Copy address ${address}`} onPress={() => void copy()} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, backgroundColor: C.mist, paddingLeft: 18, paddingRight: 16, minHeight: 72, marginTop: 14 }}>
          <T size={15} w="m" style={{ flex: 1 }}>{address.slice(0, 6)}<T size={15} c={C.grey}>{address.slice(6, -6)}</T>{address.slice(-6)}</T>
          <Icon n={copied ? 'check' : 'copy'} size={21} />
        </Press>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingHorizontal: 4 }}>
          <NetMark n={net} size={22} />
          <T size={14} c={C.grey} style={{ flex: 1 }}>Send only {symbol} on {NETS[net].name} ({NETS[net].test}). Anything else is lost.</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-evenly', marginVertical: 18 }}>
          {actions.map(([n, title, run]) => (
            <Press key={title} accessibilityLabel={title} onPress={run} style={{ alignItems: 'center', gap: 7, minWidth: 72 }}><Round><Icon n={n} size={21} /></Round><T size={14} w="m">{title}</T></Press>
          ))}
        </View>
        <Btn title={copied ? 'Copied' : 'Copy address'} onPress={() => void copy()} />
      </Rise>
    </Page>
  );
}
