import * as Haptics from 'expo-haptics';
import { View } from 'react-native';
import { C, Icon, Press, T } from './kit';

export function Keypad({ onKey, dot = true, disabled, onFinger }: { onKey: (k: string) => void; dot?: boolean; disabled?: boolean; onFinger?: () => void }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', dot ? '.' : onFinger ? 'f' : '', '0', '<'];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {keys.map((k, i) => (
        <View key={i} style={{ width: '33.33%', height: 66 }}>
          {k !== '' && (
            <Press disabled={disabled} accessibilityLabel={k === '<' ? 'Delete' : k === '.' ? 'Point' : k === 'f' ? 'Use fingerprint' : k}
              onPress={() => { void Haptics.selectionAsync(); if (k === 'f') onFinger?.(); else onKey(k); }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 33 }}>
              {k === 'f' ? <Icon n="finger" size={30} c={C.white} /> : k === '<' ? <Icon n="erase" size={27} c={C.white} /> : <T size={29} c={C.white} maxFontSizeMultiplier={1.2}>{k}</T>}
            </Press>
          )}
        </View>
      ))}
    </View>
  );
}

export const Dots = ({ filled, total = 6 }: { filled: number; total?: number }) => (
  <View accessibilityLabel={`${filled} of ${total} digits entered`} style={{ flexDirection: 'row', gap: 16, justifyContent: 'center' }}>
    {Array.from({ length: total }, (_, i) => (
      <View key={i} style={{ width: 15, height: 15, borderRadius: 8, backgroundColor: i < filled ? C.white : 'rgba(255,255,255,0.22)' }} />
    ))}
  </View>
);
