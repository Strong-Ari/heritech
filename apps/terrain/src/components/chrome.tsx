import React from 'react';
import { Image, Pressable, ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, BatteryLow, CloudUpload } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/layout';
import { useApp } from '@/store/app';
import { useBattery, useOnline } from '@/services/device';

const MARK = require('../../assets/brand/lea-mark.png');

/**
 * The black bar at the top of every screen, like the header of LEA's site:
 * LEA mark (or back arrow), screen title, and the three things a geologist checks
 * without thinking: network, records not yet sent, battery.
 */
export function TopBar({ title, subtitle, back, right }: { title: string; subtitle?: string; back?: boolean; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const L = useLayout();
  return (
    <View style={{ backgroundColor: color.paper, paddingTop: insets.top + 8, paddingBottom: 10, paddingHorizontal: L.gutter, flexDirection: 'row', alignItems: 'center', gap: space.m, borderBottomWidth: 1, borderBottomColor: color.rule }}>
      {back ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Retour" hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace('/accueil'))} style={({ pressed }) => ({ width: 40, height: 40, marginLeft: -6, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? color.ground : 'transparent' })}>
          <ArrowLeft size={22} color={color.ink} />
        </Pressable>
      ) : (
        <Image source={MARK} style={{ width: 34, height: 22 }} resizeMode="contain" accessibilityLabel="Lagune Exploration Afrique" />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 17, color: color.ink }} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={{ fontFamily: font.body, fontSize: 13, color: color.inkMute, marginTop: 1 }} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      <Status compact={L.compact} />
    </View>
  );
}

/** Une seule pastille : réseau, fiches en attente, batterie. Toucher ouvre la synchronisation. */
function Status({ compact }: { compact: boolean }) {
  const online = useOnline();
  const pending = useApp((s) => s.points.filter((p) => p.sync === 'a_synchroniser').length);
  const pct = useBattery();
  const low = pct != null && pct < 20;
  return (
    <Pressable onPress={() => router.navigate('/synchro')} accessibilityRole="button" accessibilityLabel={`${online ? 'Réseau disponible' : 'Hors ligne'}, ${pending} fiches à envoyer`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, height: 32, paddingHorizontal: 10, borderRadius: radius.round, backgroundColor: pressed ? color.rule : color.ground })}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: online ? color.forest : color.inkMute }} />
      <Text style={{ fontFamily: font.semibold, fontSize: 13, color: color.inkSoft }}>{online ? 'En ligne' : 'Hors ligne'}</Text>
      {pending ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: color.tape, paddingHorizontal: 7, height: 20, borderRadius: 10 }}>
          <CloudUpload size={13} color={color.ink} strokeWidth={2.4} />
          <Text style={{ fontFamily: font.bold, fontSize: 12, color: color.ink }}>{pending}</Text>
        </View>
      ) : null}
      {low && !compact ? <BatteryLow size={18} color={color.laterite} /> : null}
    </Pressable>
  );
}

/** Kept for older screens: the bar with the LEA mark and no title. */
export const Header = TopBar;

export function Page({ children, scroll = true, style, header }: { children: React.ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle>; header?: React.ReactNode }) {
  const L = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={[{ paddingHorizontal: L.gutter, paddingTop: L.gutter, paddingBottom: 48, gap: L.compact ? space.m : space.l, width: '100%', maxWidth: 980, alignSelf: 'center' }, style]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, style]}>{children}</View>
      )}
    </View>
  );
}
