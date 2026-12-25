import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { C, GLASS, Icon, Press, T } from './kit';

const cell = { flexGrow: 1, borderRadius: 18, flexDirection: 'row', alignItems: 'center' } as const;

/** The recovery words, numbered. Covered words are not drawn at all, so nothing can read them off the screen. */
export function Words({ words, covered, onShow }: { words: string[]; covered?: boolean; onShow?: () => void }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        {words.map((w, i) => (
          <View key={i} accessible accessibilityLabel={`Word ${i + 1}, ${w}`} style={[cell, GLASS, { flexBasis: '46%', minHeight: 60, paddingHorizontal: 16, gap: 10 }]}>
            <T size={14} c={C.steel} style={{ width: 20 }} maxFontSizeMultiplier={1.2}>{i + 1}</T>
            {covered
              ? <View style={{ height: 8, width: 64, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)' }} />
              : <Animated.View entering={FadeIn.duration(160)} style={{ flex: 1 }}><T size={18} w="m" c={C.white} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{w}</T></Animated.View>}
          </View>
        ))}
      </View>
      {covered && (
        <Press accessibilityLabel="Show the words" onPress={onShow} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 56, borderRadius: 28, paddingHorizontal: 24, backgroundColor: C.white }}>
            <Icon n="eye" size={21} c={C.ink} /><T size={17} w="s" c={C.ink}>Tap to show</T>
          </View>
        </Press>
      )}
    </View>
  );
}

/** Numbered boxes to fill. Three across, so all twelve stay in view above the keyboard. */
export function Slots({ words, at, bad, onPick }: { words: string[]; at: number; bad: (word: string) => boolean; onPick: (i: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {words.map((w, i) => {
        const wrong = !!w && bad(w), here = i === at;
        return (
          <Press key={i} accessibilityLabel={`Word ${i + 1}, ${w ? (wrong ? `${w}, not a recovery word` : w) : 'empty'}`} onPress={() => onPick(i)}
            style={[cell, GLASS, { flexBasis: '30%', minHeight: 46, borderRadius: 15, paddingHorizontal: 10, gap: 6 }, here && { borderColor: C.white, backgroundColor: 'rgba(255,255,255,0.22)' }, wrong && { borderColor: C.down }]}>
            <T size={12} c={here ? C.white : C.steel} style={{ width: 15 }} maxFontSizeMultiplier={1.1}>{i + 1}</T>
            <T size={15} w="m" c={wrong ? C.down : C.white} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={{ flex: 1 }}>{w}</T>
          </Press>
        );
      })}
    </View>
  );
}

export const Chip = ({ word, onPress, used }: { word: string; onPress: () => void; used?: boolean }) => (
  <Press onPress={onPress} disabled={used} accessibilityLabel={word} style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: C.white }}>
    <T size={16} w="s" c={C.ink} maxFontSizeMultiplier={1.2}>{word}</T>
  </Press>
);
