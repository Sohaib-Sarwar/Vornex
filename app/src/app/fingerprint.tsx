import { useState } from 'react';
import { enableQuick } from '@/lib/store';
import { PinScreen } from '@/ui/pin';
import { goBack } from '@/ui/screen';

/** The PIN is needed once more, because only it can open the phrase that the fingerprint will guard. */
export default function Fingerprint() {
  const [s, setS] = useState<{ busy?: boolean; error?: string; until?: number }>({});
  return <PinScreen title="Enter your PIN" note="To turn on fingerprint unlock" {...s} onDone={async (pin) => {
    setS({ busy: true });
    await new Promise((r) => setTimeout(r, 50));
    try {
      const r = await enableQuick(pin);
      if (r.ok) goBack(); else setS({ error: 'Wrong PIN. Try again.', until: r.until });
    } catch { setS({ error: 'Fingerprint wasn’t turned on.' }); }
  }} />;
}
