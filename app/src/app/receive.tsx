import * as Clipboard from 'expo-clipboard';
import qrcode from 'qrcode-generator';
import { useMemo, useState } from 'react';
import { Share, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { paymentUri } from '@/lib/code';
import { CHAIN_ID, USDC_ADDRESS } from '@/lib/chain';
import { parseAmount, pressKey, usd } from '@/lib/money';
import { useStore } from '@/lib/store';
import { Btn, C, IMG, Mark, T } from '@/ui/kit';
import { Keypad } from '@/ui/keypad';
import { Header, Page } from '@/ui/screen';

export function Qr({ text, size }: { text: string; size: number }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'H'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { d, n };
  }, [text]);
  const hole = Math.floor(n * 0.2) | 1, at = (n - hole) / 2;
  return (
    <View accessible accessibilityLabel="QR code of your payment address" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}><Path d={d} fill={C.ink} /><Rect x={at} y={at} width={hole} height={hole} fill={C.white} /></Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><Mark size={size * 0.15} c={C.ink} w={6} /></View>
    </View>
  );
}

export default function Receive() {
  const { address, mode } = useStore();
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState('0');
  const amount = parseAmount(text) ?? 0n;
  const code = amount > 0n ? paymentUri(USDC_ADDRESS, CHAIN_ID, address, amount) : address;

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
        <Btn kind="white" title={copied ? 'Copied' : 'Copy my address'} onPress={async () => { await Clipboard.setStringAsync(address); setCopied(true); setTimeout(() => setCopied(false), 2000); }} />
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1 }}><Btn kind="plainLight" title={amount > 0n ? 'Change amount' : 'Set an amount'} onPress={() => setAsking(true)} /></View>
          <View style={{ flex: 1 }}><Btn kind="plainLight" title="Share" onPress={() => void Share.share({ message: address })} /></View>
        </View>
      </>
    }>
      <Header title="Receive" />
      <View style={{ flex: 1, justifyContent: 'center', paddingVertical: 20 }}>
        <View style={{ backgroundColor: C.white, borderRadius: 32, padding: 24, alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: 380 }}>
          <Qr text={code} size={244} />
          <T size={amount > 0n ? 30 : 20} w="m" center style={{ marginTop: 18 }}>{amount > 0n ? usd(amount) : mode === 'demo' ? 'Demo wallet' : 'My wallet'}</T>
          <T size={15} c={C.grey} center style={{ marginTop: 8 }} selectable>{address.match(/.{1,6}/g)!.join(' ')}</T>
        </View>
        <T size={15} c={C.soft} center style={{ marginTop: 18 }}>{mode === 'demo' ? 'Demo address. Don’t send to it.' : 'Test USDC on Base Sepolia only.'}</T>
      </View>
    </Page>
  );
}
