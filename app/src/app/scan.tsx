import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { CHAIN_ID, isContract, USDC_ADDRESS } from '@/lib/chain';
import { readCode } from '@/lib/code';
import { Btn, C, IconBtn, T } from '@/ui/kit';
import { Header, Page } from '@/ui/screen';
import { PROBLEM } from './send';

export default function Scan() {
  const [permission, ask] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [message, setMessage] = useState<string>();
  const busy = useRef(false);
  const last = useRef('');

  const read = async (text: string) => {
    if (busy.current || text === last.current) return;
    busy.current = true;
    last.current = text;
    const code = readCode(text, CHAIN_ID);
    if (code.kind === 'problem') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setMessage(PROBLEM[code.reason]);
      setTimeout(() => { last.current = ''; }, 3000);
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMessage('Reading it…');
      if (code.kind === 'claim') router.replace({ pathname: '/claim', params: { id: code.id, secret: code.secret } });
      else if (code.kind === 'payment' && code.token !== USDC_ADDRESS) router.replace({ pathname: '/contract', params: { address: code.token } });
      else if (code.kind === 'payment') router.replace({ pathname: '/send', params: { to: code.to, amount: code.amount?.toString() } });
      else if (await isContract(code.address).catch(() => false)) router.replace({ pathname: '/contract', params: { address: code.address } });
      else router.replace({ pathname: '/send', params: { to: code.address } });
    }
    busy.current = false;
  };

  const paste = <Btn kind="glass" title="Paste from clipboard" onPress={async () => { last.current = ''; await read(await Clipboard.getStringAsync()); }} />;
  if (!permission?.granted) {
    return (
      <Page footer={<><Btn kind="white" title={permission?.canAskAgain === false ? 'Open settings' : 'Allow the camera'} onPress={() => (permission?.canAskAgain === false ? void Linking.openSettings() : void ask())} />{paste}</>}>
        <Header title="Scan" />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <T size={34} w="m" c={C.white} center>Scan a code to pay</T>
          <T size={16} c={message ? '#FFC9C2' : C.soft} center style={{ marginTop: 12 }}>{message ?? 'No pictures are saved.'}</T>
        </View>
      </Page>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => void read(data)} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <View style={{ width: 268, height: 268, borderRadius: 44, borderWidth: 3, borderColor: C.white, outlineWidth: 1000, outlineColor: 'rgba(4,6,11,0.55)', outlineStyle: 'solid' }} />
      </View>
      <View style={[StyleSheet.absoluteFill]} pointerEvents="box-none">
        <Transparent torch={torch} setTorch={setTorch} message={message}>{paste}</Transparent>
      </View>
    </View>
  );
}

function Transparent({ children, torch, setTorch, message }: { children: React.ReactNode; torch: boolean; setTorch: (v: boolean) => void; message?: string }) {
  return (
    <View style={{ flex: 1, paddingTop: 44, paddingHorizontal: 22, paddingBottom: 40, justifyContent: 'space-between' }} pointerEvents="box-none">
      <Header title="Scan a code" right={<IconBtn n="torch" label={torch ? 'Turn the light off' : 'Turn the light on'} onPress={() => setTorch(!torch)} />} />
      <View style={{ gap: 14 }}>
        <T size={16} c={C.white} center accessibilityLiveRegion="polite">{message ?? 'Address, payment, money link or contract'}</T>
        {children}
      </View>
    </View>
  );
}
