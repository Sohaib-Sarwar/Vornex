import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import type { Address } from 'viem';
import { looksLike, readAddress } from '@vornex/core';
import { CHAIN_ID } from '@/lib/chain';
import { NET_IDS, NETS, type Net } from '@/lib/coins';
import { readCode } from '@/lib/code';
import { addPerson, personById, removePerson, short, useStore } from '@/lib/store';
import { Avatar, Btn, C, Icon, IMG, NetMark, Press, T } from '@/ui/kit';
import { TxRow } from '@/ui/parts';
import { goBack, Header, Page, Rise } from '@/ui/screen';
import { PROBLEM } from './send';

const input = () => ({ height: 60, borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 20, fontSize: 17, fontFamily: 'Geist_500Medium', color: C.text });

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { people, txs } = useStore();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [copied, setCopied] = useState<Net>();
  const [net, setNet] = useState<Net>('base');
  const [error, setError] = useState<string>();
  const person = personById(id);

  if (person) {
    const wallets = ([['base', 'Base, ETH, BNB', person.address], ['tron', 'Tron', person.others?.tron], ['sol', 'Solana', person.others?.sol], ['btc', 'Bitcoin', person.others?.btc]] as [Net, string, string | null | undefined][]).filter((w): w is [Net, string, string] => !!w[2]);
    const history = txs.filter((t) => t.personId === person.id);
    return (
      <Page img={IMG.hero}>
        <Header />
        <View style={{ alignItems: 'center' }}><Avatar name={person.name} photo={person.photo} size={96} /><T size={30} w="m" c={C.white} center style={{ marginTop: 12 }}>{person.name}</T></View>
        <Rise>
        <View style={{ borderRadius: 24, backgroundColor: C.mist, paddingHorizontal: 18, paddingVertical: 6 }}>
          {wallets.map(([n, title, a]) => (
            <Press key={n} accessibilityLabel={`Copy ${title} address`} onPress={() => { void Clipboard.setStringAsync(a); setCopied(n); setTimeout(() => setCopied(undefined), 1400); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 50 }}>
              <NetMark n={n} size={26} /><T size={16} w="m" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>{title}</T><T size={15} c={C.grey}>{copied === n ? 'Copied' : short(a)}</T><Icon n="copy" size={16} c={C.grey} />
            </Press>
          ))}
          {!wallets.length && <T size={16} c={C.grey} style={{ paddingVertical: 12 }}>No address yet. You can still send, and they claim it.</T>}
        </View>
        <View style={{ marginTop: 14 }}>{history.length ? history.slice(0, 2).map((t) => <TxRow key={t.id} t={t} />) : <T size={16} c={C.grey} style={{ paddingVertical: 14 }}>No payments yet.</T>}</View>
        <View style={{ flex: 1, minHeight: 10 }} />
        <Btn title={`Send to ${person.name}`} onPress={() => router.push({ pathname: '/send', params: { person: person.id } })} />
        <Btn kind="plain" title="Remove" onPress={() => { goBack(); removePerson(person.id); }} />
        </Rise>
      </Page>
    );
  }

  const nets = NET_IDS.filter((n) => NETS[n].family === NETS[net].family);
  const save = () => {
    if (!name.trim()) return setError('Add a name.');
    if (people.some((p) => p.name.toLowerCase() === name.trim().toLowerCase())) return setError('Name already used.');
    if (!address.trim()) { addPerson(name, {}); return goBack(); }
    const code = readCode(address, CHAIN_ID);
    if (code.kind === 'problem') return setError(PROBLEM[code.reason]);
    const found = readAddress(address);
    if (!found) return setError(PROBLEM.unknown);
    if (found.family !== NETS[net].family) return setError(`That isn’t a ${NETS[net].name} address.`);
    const known = people.flatMap((p) => (found.family === 'evm' ? p.address : p.others?.[found.family]) ?? []);
    if (known.includes(found.address)) return setError('Already saved.');
    if (found.family === 'evm' && known.some((a) => looksLike(a as Address, found.address as Address))) return router.replace({ pathname: '/stopped', params: { to: found.address } });
    addPerson(name, { [found.family]: found.address }); goBack();
  };
  const put = (t: string) => {
    setAddress(t); setError(undefined);
    const f = readAddress(t)?.family; // the address itself says which network it is for
    if (f && f !== NETS[net].family) setNet(NET_IDS.find((n) => NETS[n].family === f)!);
  };
  return (
    <Page img={IMG.hero}>
      <Header title="Add a person" />
      <Rise>
      <TextInput value={name} onChangeText={(t) => { setName(t); setError(undefined); }} placeholder="Name" placeholderTextColor={C.grey} accessibilityLabel="Name" maxLength={24} style={input()} />
      <T size={15} c={C.grey} style={{ marginTop: 20, marginBottom: 10 }}>Network</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {NET_IDS.map((n) => (
          <Press key={n} aria-selected={n === net} accessibilityLabel={NETS[n].name} onPress={() => { setNet(n); setError(undefined); }} style={{ flexGrow: 1, flexBasis: '46%', minHeight: 54, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: n === net ? C.solid : C.mist }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center' }}><NetMark n={n} size={26} /></View><T size={16} w="m" c={n === net ? C.onSolid : C.text}>{NETS[n].name}</T>
          </Press>
        ))}
      </View>
      <TextInput value={address} onChangeText={put} multiline submitBehavior="submit" placeholder={`${NETS[net].name} address`} placeholderTextColor={C.grey} accessibilityLabel={`${NETS[net].name} address`} autoCapitalize="none" autoCorrect={false} maxLength={120} style={[input(), { marginTop: 18, height: undefined, minHeight: 60, paddingVertical: 17 }]} />
      <T size={14} c={C.grey} style={{ marginTop: 10 }}>{nets.length > 1 ? `The same address works on ${nets.map((n) => NETS[n].name).join(', ')}.` : 'No wallet yet? Leave it empty. They can claim a payment later.'}</T>
      <Btn kind="plain" title="Paste address" onPress={async () => put((await Clipboard.getStringAsync()).trim().slice(0, 120))} />
      {error && <T size={15} c={C.red} center accessibilityLiveRegion="polite">{error}</T>}
      <View style={{ flex: 1, minHeight: 10 }} />
      <Btn title="Save" onPress={save} />
      </Rise>
    </Page>
  );
}
