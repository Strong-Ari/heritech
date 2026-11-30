import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClipboardList, House, Map as MapIcon, Menu } from 'lucide-react-native';
import { color, font } from '@/theme/tokens';
import { useApp } from '@/store/app';

/* Quatre onglets seulement. La synchronisation se fait seule ; on la consulte depuis l'accueil ou la pastille d'état. */
const TABS = [
  { name: 'accueil', label: 'Accueil', Icon: House },
  { name: 'carte', label: 'Carte', Icon: MapIcon },
  { name: 'fiches', label: 'Fiches', Icon: ClipboardList },
  { name: 'plus', label: 'Plus', Icon: Menu },
] as const;

function Bar({ state }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const toFix = useApp((s) => s.points.filter((p) => p.validation === 'a_corriger').length);
  const current = state.routes[state.index]?.name;
  return (
    <View style={{ flexDirection: 'row', backgroundColor: color.paper, borderTopWidth: 1, borderTopColor: color.rule, paddingBottom: Math.max(insets.bottom, 6), paddingTop: 6 }}>
      {TABS.map(({ name, label, Icon }) => {
        const on = current === name;
        const badge = name === 'fiches' ? toFix : 0;
        return (
          <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => router.navigate(`/${name}` as any)} style={{ flex: 1, alignItems: 'center', paddingVertical: 4, gap: 3 }}>
            <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.leaTint : 'transparent' }}>
              <Icon size={21} color={on ? color.lea : color.inkMute} strokeWidth={on ? 2.3 : 1.9} />
              {badge ? (
                <View style={{ position: 'absolute', top: -2, right: 6, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: color.laterite, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 11, color: color.paper }}>{badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={{ fontFamily: on ? font.bold : font.medium, fontSize: 12, color: on ? color.lea : color.inkMute }}>{label}</Text>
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
      <Tabs.Screen name="accueil" />
      <Tabs.Screen name="carte" />
      <Tabs.Screen name="fiches" />
      <Tabs.Screen name="synchro" />
      <Tabs.Screen name="plus" />
    </Tabs>
  );
}
