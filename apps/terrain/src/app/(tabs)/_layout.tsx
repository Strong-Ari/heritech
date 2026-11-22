import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClipboardList, Map as MapIcon, RefreshCw, Menu } from 'lucide-react-native';
import { color, font } from '@/theme/tokens';
import { useApp } from '@/store/app';

const ICONS: Record<string, any> = { carte: MapIcon, fiches: ClipboardList, synchro: RefreshCw, plus: Menu };
const LABELS: Record<string, string> = { carte: 'Carte', fiches: 'Fiches', synchro: 'Synchro', plus: 'Plus' };

function Bar({ state }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const pending = useApp((s) => s.points.filter((p) => p.sync === 'a_synchroniser').length);
  const toFix = useApp((s) => s.points.filter((p) => p.validation === 'a_corriger').length);
  return (
    <View style={{ flexDirection: 'row', backgroundColor: color.night, paddingBottom: Math.max(insets.bottom, 4) }}>
      {state.routes.map((r, i) => {
        const on = state.index === i;
        const Icon = ICONS[r.name];
        const badge = r.name === 'synchro' ? pending : r.name === 'fiches' ? toFix : 0;
        return (
          <Pressable
            key={r.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={LABELS[r.name]}
            onPress={() => router.navigate(`/${r.name}` as any)}
            style={{ flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 8, gap: 4 }}
          >
            <View style={{ position: 'absolute', top: 0, height: 3, width: 56, backgroundColor: on ? color.tape : 'transparent' }} />
            <View>
              <Icon size={24} color={on ? color.onNight : color.onNightSoft} strokeWidth={on ? 2.2 : 1.8} />
              {badge ? (
                <View style={{ position: 'absolute', top: -6, right: -16, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: r.name === 'fiches' ? color.laterite : color.paper, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 13, color: r.name === 'fiches' ? color.paper : color.ink }}>{badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={{ fontFamily: on ? font.bold : font.medium, fontSize: 14, color: on ? color.onNight : color.onNightSoft }}>{LABELS[r.name]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const unlocked = useApp((s) => s.unlocked);
  if (!unlocked) return <Redirect href="/login" />;
  return (
    <Tabs tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="carte" />
      <Tabs.Screen name="fiches" />
      <Tabs.Screen name="synchro" />
      <Tabs.Screen name="plus" />
    </Tabs>
  );
}
