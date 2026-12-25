import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import type { Hex } from 'viem';
import { useLocal } from '@/lib/currency';
import { usd } from '@/lib/money';
import { readLink, type LinkFacts } from '@/lib/relay';
import { claimLink, short, useStore } from '@/lib/store';
import { failure } from '@/lib/words';
import { Btn, C, IMG, T } from '@/ui/kit';
import { left } from '@/ui/parts';
import { Header, Page } from '@/ui/screen';

export default function Claim() {
  const { id, secret } = useLocalSearchParams<{ id: Hex; secret: Hex }>();
  const { mode } = useStore();
  const local = useLocal();
  const [facts, setFacts] = useState<LinkFacts>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { readLink(id).then(setFacts, (e) => setError(failure(e).replace(' Nothing was sent.', '').replace(', and nothing was sent', ''))); }, [id]);

  const open = facts?.status === 'waiting' && facts.expiresAt > Date.now();
  const claim = async () => {
    setBusy(true); setError(undefined);
    try { await claimLink(id, secret); setDone(true); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }
    catch (e) { setError(failure(e).replace('nothing was sent', 'the money is still waiting')); }
    setBusy(false);
  };
  const line = done ? 'It’s in your wallet.' : !facts ? '' : open ? `From ${short(facts.sender)}. Expires in ${left(facts.expiresAt)}.`
    : facts.status === 'claimed' ? 'Already claimed.' : facts.status === 'none' ? 'Link not found.' : 'This link has expired.';
  return (
    <Page light footer={
      <>
        {error && <T size={15} c={C.red} center style={{ marginBottom: 6 }} accessibilityLiveRegion="polite">{error}</T>}
        {done || !open ? <Btn title="Done" onPress={() => router.dismissTo('/home')} />
          : mode === 'demo' ? <Btn title="Leave the sample account to claim" onPress={() => { router.dismissTo('/home'); router.push('/security'); }} /> : <Btn title="Claim" busy={busy} onPress={claim} />}
      </>
    }>
      <Header light title={done ? 'Claimed' : 'Money for you'} />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Image source={IMG.stand} contentFit="contain" style={{ width: '112%', aspectRatio: 1.32, alignSelf: 'center' }} />
        {!facts && !error && <ActivityIndicator color={C.text} />}
        {facts && facts.amount > 0n && <T size={56} w="m" center adjustsFontSizeToFit numberOfLines={1}>{usd(facts.amount)}</T>}
        {facts && facts.amount > 0n && <T size={20} w="m" c={C.grey} center>{local.show(facts.amount) ?? ''}</T>}
        <T size={17} c={C.grey} center style={{ marginTop: 10 }}>{line}</T>
      </View>
    </Page>
  );
}
