import { useEffect, useState } from 'react';
import { erase, unlock, unlockQuick, useStore } from '@/lib/store';
import { C, Press, T } from '@/ui/kit';
import { PinScreen } from '@/ui/pin';

const OPENED = Date.now();

export default function Unlock() {
  const { quick } = useStore();
  const [s, setS] = useState<{ busy?: boolean; error?: string; until?: number }>({});
  const finger = async () => {
    setS({ busy: true }); // stays until the wallet is open, so a match never looks ignored
    const r = await unlockQuick().catch(() => 'no' as const);
    if (r !== 'open') setS(r === 'gone' ? { error: 'Fingerprints changed. Use your PIN.' } : {});
  };
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!quick) return;
    const t = setTimeout(() => void finger(), Math.max(0, OPENED + 1900 - Date.now())); // after the opening, when the app has just started
    return () => clearTimeout(t);
  }, []);
  const go = async (pin: string) => {
    setS({ busy: true });
    await new Promise((r) => setTimeout(r, 50)); // let the screen update before the PIN check
    try {
      const r = await unlock(pin);
      if (!r.ok) setS({ error: r.wrong < 4 ? 'Wrong PIN. Try again.' : 'Wrong PIN. The next one may lock the app.', until: r.until });
    } catch {
      setS({ error: 'This phone lost its key. Use your 12 words.' });
    }
  };
  return <PinScreen back={false} title="Enter your PIN" note=" " onDone={go} onFinger={quick ? finger : undefined} {...s} below={
    <Press accessibilityLabel={sure ? 'Remove and restore' : 'Forgot your PIN?'} onPress={() => (sure ? void erase() : setSure(true))} style={{ minHeight: 48, justifyContent: 'center' }}>
      <T size={15} w="m" c={sure ? '#FFC9C2' : C.steel} center>{sure ? 'Have your 12 words? Tap to remove this wallet and restore it.' : 'Forgot your PIN?'}</T>
    </Press>} />;
}
