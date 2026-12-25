import { router, Tabs, type Href } from 'expo-router';
import { Fragment, type ComponentProps } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, Icon, Press, type IconName } from '@/ui/kit';

const ITEMS: Record<string, [string, IconName]> = { home: ['Home', 'home'], activity: ['Activity', 'list'], people: ['People', 'people'], security: ['Security', 'shield'] };
type Bar = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function Nav({ state }: Bar) {
  const inset = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: inset.bottom + 14, alignItems: 'center' }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, padding: 6, borderRadius: 32, backgroundColor: C.ink, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', elevation: 14 }}>
        {state.routes.map((r, i) => {
          const [label, icon] = ITEMS[r.name] ?? [r.name, 'home'];
          const on = state.index === i;
          return (
            <Fragment key={r.key}>
            {i === 2 && ( // the scanner sits in the middle and opens over the tabs
              <Press accessibilityLabel="Scan a code" onPress={() => router.push('/scan')} style={{ width: 54, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.deep }}>
                <Icon n="scan" c={C.white} size={27} w={1.7} />
              </Press>
            )}
            <Press accessibilityRole="tab" accessibilityLabel={label} aria-selected={on} onPress={() => router.navigate(`/${r.name}` as Href)}
              style={{ width: 54, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.white : 'transparent' }}>
              <Icon n={icon} c={on ? C.ink : '#C6CEDA'} />
            </Press>
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <Nav {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.white } }}>
      <Tabs.Screen name="home" /><Tabs.Screen name="activity" /><Tabs.Screen name="people" /><Tabs.Screen name="security" />
    </Tabs>
  );
}
