import type { RiskFinding } from '@vornex/core';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Address } from 'viem';
import { useLocal } from '@/lib/currency';
import { usd } from '@/lib/money';
import { confirmPerson } from '@/lib/quick';
import { checkTransfer, personById, sendDirect, sendLink, short, useStore } from '@/lib/store';
import { failure, RISK } from '@/lib/words';
import { Avatar, Btn, C, GLASS, Icon, IMG, Line, Press, T } from '@/ui/kit';
import { Header, Page } from '@/ui/screen';

const HOURS = [24, 72, 168] as const;
const HOUR_NAMES = { 24: '1 day', 72: '3 days', 168: '7 days' } as const;

export default function Review() {
  const q = useLocalSearchParams<{ amount: string; person?: string; to?: string; link?: string }>();
  const { mode, quick } = useStore();
  const local = useLocal();
  const amount = /^\d{1,20}$/.test(q.amount ?? '') ? BigInt(q.amount) : 0n;
  const person = personById(q.person);
  const to = q.to ?? person?.address ?? null;
  const [byLink, setByLink] = useState(!to);
  const [hours, setHours] = useState<24 | 72 | 168>(24);
  const [risks, setRisks] = useState<RiskFinding[] | null>(byLink ? [] : null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (byLink || !to) return setRisks([]);
    let on = true;
    setRisks(null);
    void checkTransfer(to, amount).then((found) => {
      if (!on) return;
      if (found.some((f) => f.code === 'LOOKALIKE_ADDRESS')) return router.replace({ pathname: '/stopped', params: { to } });
      setRisks(found);
    });
    return () => { on = false; };
  }, [byLink, to, q.amount]);

  const blocked = risks?.some((r) => r.level === 'block');
  const confirm = risks?.some((r) => r.level === 'confirm');
  const name = person?.name ?? (byLink ? 'Anyone with the link' : short(to!));

  const go = async () => {
    setBusy(true); setError(undefined);
    try {
      if (quick && !(await confirmPerson(`Send ${usd(amount)}`))) return setBusy(false);
      const id = byLink ? await sendLink(amount, hours, person) : await sendDirect(to as Address, amount, person);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.dismissTo('/home');
      router.push({ pathname: '/tx', params: { id, fresh: '1' } });
    } catch (e) { setError(failure(e)); setBusy(false); }
  };

  return (
    <Page img={IMG.send} footer={
      <>
        {confirm && !blocked && (
          <Press accessibilityRole="checkbox" accessibilityState={{ checked: sure }} onPress={() => setSure(!sure)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 }}>
            <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.white, backgroundColor: sure ? C.white : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{sure && <Icon n="check" size={16} w={2.6} />}</View>
            <T size={16} c={C.white} style={{ flex: 1 }}>I’ve checked this</T>
          </Press>
        )}
        {error && <T size={15} c="#FFC9C2" center accessibilityLiveRegion="polite" style={{ marginBottom: 6 }}>{error}</T>}
        <Btn kind="white" title={byLink ? 'Send by link' : `Send ${usd(amount)}`} busy={busy || risks === null} disabled={blocked || (confirm && !sure)} onPress={go} />
      </>
    }>
      <Header title="Review" />
      <View style={{ alignItems: 'center', marginTop: 28 }}>
        {person ? <Avatar name={person.name} photo={person.photo} size={76} /> : <View style={[{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' }, GLASS]}><Icon n={byLink ? 'link' : 'up'} size={30} c={C.white} /></View>}
        <T size={17} c={C.soft} center style={{ marginTop: 14 }}>Sending to {person ? name : byLink ? 'anyone with the link' : name}</T>
        <T size={60} w="m" c={C.white} adjustsFontSizeToFit numberOfLines={1}>{usd(amount)}</T>
        <T size={20} w="m" c={C.soft}>{local.show(amount) ?? ''}</T>
      </View>

      {to && (
        <View style={[{ flexDirection: 'row', borderRadius: 28, padding: 5, marginTop: 24 }, GLASS]}>
          {[['To their wallet', false], ['By link', true]].map(([t, v]) => (
            <Press key={String(v)} aria-selected={byLink === v} onPress={() => { setByLink(v as boolean); setSure(false); }} style={{ flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: byLink === v ? C.white : 'transparent' }}><T size={15} w="m" c={byLink === v ? C.ink : C.white}>{t as string}</T></Press>
          ))}
        </View>
      )}

      <View style={{ marginTop: 18 }}>
        {byLink ? (
          <>
            <Line dark label="They need" value="The link" />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 6 }}>
              <T size={16} c={C.steel} style={{ flexShrink: 1 }}>Expires in</T>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {HOURS.map((h) => <Press key={h} aria-selected={hours === h} onPress={() => setHours(h)} style={{ minHeight: 44, paddingHorizontal: 13, borderRadius: 22, justifyContent: 'center', backgroundColor: hours === h ? C.white : 'rgba(255,255,255,0.13)' }}><T size={15} w="m" c={hours === h ? C.ink : C.white}>{HOUR_NAMES[h]}</T></Press>)}
              </View>
            </View>
          </>
        ) : <Line dark label="Address" value={to!.match(/.{1,6}/g)!.join(' ')} />}
        <Line dark label="Fee" value="None" />
        <Line dark label="Network" value={mode === 'demo' ? 'Demo' : 'Base Sepolia (test)'} />
      </View>

      {risks?.filter((r) => r.code !== 'LOOKALIKE_ADDRESS').map((r) => (
        <View key={r.code} accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 14, borderRadius: 22, padding: 18, marginTop: 10, backgroundColor: r.level === 'block' ? '#5C2824' : 'rgba(255,255,255,0.1)' }}>
          <Icon n="warn" c={C.white} /><View style={{ flex: 1 }}><T size={16} w="s" c={C.white}>{RISK[r.code].title}</T><T size={15} c={C.soft} style={{ marginTop: 3 }}>{RISK[r.code].body}</T></View>
        </View>
      ))}
    </Page>
  );
}
