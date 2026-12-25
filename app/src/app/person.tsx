import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { looksLike } from '@vornex/core';
import { CHAIN_ID } from '@/lib/chain';
import { readCode } from '@/lib/code';
import { addPerson, personById, removePerson, useStore } from '@/lib/store';
import { Avatar, Btn, C, Line, T } from '@/ui/kit';
import { TxRow } from '@/ui/parts';
import { goBack, Header, Page } from '@/ui/screen';
import { PROBLEM } from './send';

const input = { height: 60, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, fontSize: 17, fontFamily: 'Geist_500Medium', color: C.ink } as const;

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { people, txs } = useStore();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string>();
  const person = personById(id);

  if (person) {
    const history = txs.filter((t) => t.personId === person.id);
    return (
      <Page light footer={<Btn title={`Send to ${person.name}`} onPress={() => router.push({ pathname: '/send', params: { person: person.id } })} />}>
        <Header light />
        <View style={{ alignItems: 'center', marginTop: 20 }}><Avatar name={person.name} photo={person.photo} size={112} /><T size={34} w="m" center style={{ marginTop: 16 }}>{person.name}</T></View>
        <View style={{ marginTop: 24, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, paddingVertical: 8 }}><Line label="Address" value={person.address ? person.address.match(/.{1,6}/g)!.join(' ') : 'None. Send by link'} /></View>
        <View style={{ marginTop: 14 }}>{history.length ? history.map((t) => <TxRow key={t.id} t={t} />) : <T size={16} c={C.grey} style={{ paddingVertical: 14 }}>No payments yet.</T>}</View>
        <Btn kind="plain" title="Remove" onPress={() => { goBack(); removePerson(person.id); }} />
      </Page>
    );
  }

  const save = () => {
    if (!name.trim()) return setError('Add a name.');
    if (people.some((p) => p.name.toLowerCase() === name.trim().toLowerCase())) return setError('Name already used.');
    if (!address.trim()) { addPerson(name, null); return goBack(); }
    const code = readCode(address, CHAIN_ID);
    if (code.kind === 'problem') return setError(PROBLEM[code.reason]);
    if (code.kind !== 'address') return setError(PROBLEM.unknown);
    const twin = people.find((p) => p.address && looksLike(p.address, code.address));
    if (twin) return router.replace({ pathname: '/stopped', params: { to: code.address } });
    if (people.some((p) => p.address === code.address)) return setError('Already saved.');
    addPerson(name, code.address); goBack();
  };
  return (
    <Page light footer={<Btn title="Save" onPress={save} />}>
      <Header light />
      <T size={34} w="m" style={{ marginTop: 18 }} accessibilityRole="header">Add a person</T>
      <T size={16} c={C.grey} style={{ marginTop: 10, marginBottom: 22 }}>No wallet yet? Leave the address empty.</T>
      <TextInput value={name} onChangeText={(t) => { setName(t); setError(undefined); }} placeholder="Name" placeholderTextColor={C.grey} accessibilityLabel="Name" maxLength={24} style={input} />
      <TextInput value={address} onChangeText={(t) => { setAddress(t); setError(undefined); }} placeholder="Wallet address (optional)" placeholderTextColor={C.grey} accessibilityLabel="Wallet address" autoCapitalize="none" autoCorrect={false} style={[input, { marginTop: 10 }]} />
      <Btn kind="plain" title="Paste address" onPress={async () => { setAddress((await Clipboard.getStringAsync()).trim().slice(0, 200)); setError(undefined); }} />
      {error && <T size={15} c={C.red} accessibilityLiveRegion="polite">{error}</T>}
    </Page>
  );
}
