import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { formatUnits, type Address } from 'viem';
import { EXPLORER, readContractFacts, USDC_ADDRESS, type ContractFacts } from '@/lib/chain';
import { group } from '@/lib/money';
import { getService } from '@/lib/relay';
import { short, useStore } from '@/lib/store';
import { Btn, C, CoinMark, Icon, IMG, Line, T } from '@/ui/kit';
import { goBack, Header, Page } from '@/ui/screen';

const amount = (v: bigint, decimals: number) => {
  const [whole = '0', part = ''] = formatUnits(v, decimals).split('.');
  return part ? `${group(whole)}.${part.slice(0, 2)}` : group(whole);
};

export default function Contract() {
  const { address } = useLocalSearchParams<{ address: Address }>();
  const me = useStore().address;
  const [facts, setFacts] = useState<ContractFacts | null>();
  const [ours, setOurs] = useState(false);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false); setFacts(undefined);
    readContractFacts(address, me).then(setFacts, () => setFailed(true));
    void getService().then((s) => setOurs(s.escrow === address));
  };
  useEffect(load, [address, me]);

  const usdc = address === USDC_ADDRESS;
  const known = usdc || ours;
  const token = facts?.token;
  const title = usdc ? 'The real USDC' : ours ? 'Vornex contract' : token ? 'Unknown token' : 'Unknown contract';
  const body = usdc ? 'Circle’s test dollar. Don’t send money to this address.'
    : ours ? 'Holds money links until they’re claimed.'
    : token ? 'Anyone can copy a token name. It isn’t counted as your money.'
    : 'Don’t send money here unless you know what it does.';
  return (
    <Page img={known ? IMG.hero : IMG.stop} footer={<><Btn kind="white" title="Open BaseScan" onPress={() => void Linking.openURL(`${EXPLORER}/address/${address}`)} /><Btn kind="plainLight" title="Done" onPress={goBack} /></>}>
      <Header title="Contract" />
      {facts === undefined && !failed && <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}><ActivityIndicator color={C.white} /><T size={16} c={C.soft} center>Reading…</T></View>}
      {failed && <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}><T size={18} c={C.white} center>Offline.</T><Btn kind="glass" title="Try again" onPress={load} /></View>}
      {facts === null && <View style={{ flex: 1, justifyContent: 'center' }}><T size={18} c={C.white} center>This is a wallet, not a contract.</T><View style={{ marginTop: 16 }}><Btn kind="glass" title="Send money to it" onPress={() => router.replace({ pathname: '/send', params: { to: address } })} /></View></View>}
      {facts && (
        <>
          {usdc ? <View style={{ marginTop: 26 }}><CoinMark c="usdc" size={64} /></View> : <View style={{ width: 64, height: 64, borderRadius: 32, marginTop: 26, backgroundColor: known ? C.white : C.red, alignItems: 'center', justifyContent: 'center' }}><Icon n={known ? 'check' : 'warn'} size={30} c={known ? C.ink : C.white} w={2.2} /></View>}
          <T size={38} w="m" c={C.white} style={{ marginTop: 18 }} accessibilityRole="header">{title}</T>
          <T size={16} c={C.soft} style={{ marginTop: 10 }}>{body}</T>
          {facts.flagged && <T size={16} w="s" c="#FFC9C2" style={{ marginTop: 12 }}>Reported as a scam.</T>}
          <View style={{ marginTop: 26, borderRadius: 24, backgroundColor: C.white, paddingHorizontal: 20, paddingVertical: 8 }}>
            {token && <Line label="Token" value={`${token.name.slice(0, 24)} (${token.symbol.slice(0, 12)})`} />}
            {!token && facts.name && <Line label="Name" value={facts.name} />}
            {token && <Line label="You hold" value={amount(token.held, token.decimals)} />}
            {token && <Line label="In existence" value={amount(token.supply, token.decimals)} />}
            {token && <Line label="Decimals" value={String(token.decimals)} />}
            <Line label="Code" value={facts.verified ? 'Verified' : 'Hidden'} />
            {facts.deployer && <Line label="Made by" value={short(facts.deployer)} />}
            <Line label="Address" value={short(address)} />
          </View>
        </>
      )}
    </Page>
  );
}
