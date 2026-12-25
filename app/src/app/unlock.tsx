import { useEffect, useState } from 'react';
import { unlock, unlockQuick, useStore } from '@/lib/store';
import { PinScreen } from '@/ui/pin';

export default function Unlock() {
  const { quick } = useStore();
  const [s, setS] = useState<{ busy?: boolean; error?: string; until?: number }>({});
  const finger = async () => {
    const r = await unlockQuick();
    if (r === 'gone') setS({ error: 'Fingerprints changed. Use your PIN.' });
  };
  useEffect(() => { if (quick) void finger(); }, []);
  const go = async (pin: string) => {
    setS({ busy: true });
    await new Promise((r) => setTimeout(r, 50)); // let the screen update before the PIN check
    try {
      const r = await unlock(pin);
      if (!r.ok) setS({ error: r.wrong < 4 ? 'Wrong PIN. Try again.' : 'Wrong PIN. The next one may lock the app.', until: r.until });
    } catch {
      setS({ error: 'Couldn’t open this wallet.' });
    }
  };
  return <PinScreen back={false} title="Enter your PIN" note=" " onDone={go} onFinger={quick ? finger : undefined} {...s} />;
}
