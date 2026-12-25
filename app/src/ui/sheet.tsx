import type { ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CODES, CURRENCIES, type Currency } from '@/lib/rates';
import { C, Icon, Press, T } from './kit';

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Press accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(4,6,11,0.55)' }} />
      <View style={{ maxHeight: '82%', backgroundColor: C.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24 }}>
        <ScrollView overScrollMode="never" bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: inset.bottom + 22 }}>
          <T size={26} w="m" accessibilityRole="header">{title}</T>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

export const Choice = ({ mark, title, note, on, onPress }: { mark: ReactNode; title: string; note?: string; on?: boolean; onPress: () => void }) => (
  <Press onPress={onPress} accessibilityState={{ selected: !!on }} accessibilityLabel={title} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66 }}>
    {mark}
    <View style={{ flex: 1 }}><T size={17} w="m">{title}</T>{note && <T size={14} c={C.grey}>{note}</T>}</View>
    {on && <Icon n="check" size={20} w={2.2} />}
  </Press>
);

export const Round = ({ children }: { children: ReactNode }) => <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;

export const CurrencyRows = ({ value, onPick }: { value?: Currency; onPick: (c: Currency) => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
    {CODES.map((c) => {
      const on = c === value;
      return (
        <Press key={c} accessibilityLabel={CURRENCIES[c][0]} accessibilityState={{ selected: on }} onPress={() => onPick(c)} style={{ flexGrow: 1, flexBasis: '30%', minHeight: 62, borderRadius: 20, backgroundColor: on ? C.solid : C.mist, justifyContent: 'center', paddingHorizontal: 14 }}>
          <T size={17} w="s" c={on ? C.onSolid : C.text}>{c}</T><T size={12} c={on ? C.soft : C.grey} numberOfLines={1}>{CURRENCIES[c][0].split(' ').slice(-1)[0]!.replace(/^./, (x) => x.toUpperCase())}</T>
        </Press>
      );
    })}
  </View>
);
