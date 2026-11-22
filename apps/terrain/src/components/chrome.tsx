import React from 'react';
import { Image, Pressable, ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, BatteryLow, BatteryMedium, CloudOff, CloudUpload, Wifi } from 'lucide-react-native';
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
    <View style={{ backgroundColor: color.night, paddingTop: insets.top + (L.compact ? 8 : 10), paddingBottom: L.compact ? 10 : 12, paddingHorizontal: L.gutter, flexDirection: 'row', alignItems: 'center', gap: L.compact ? space.m : space.l }}>
      {back ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Retour" hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace('/carte'))} style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? color.nightSoft : 'transparent' })}>
          <ArrowLeft size={26} color={color.onNight} />
        </Pressable>
      ) : (
        <Image source={MARK} style={{ width: L.compact ? 46 : 56, height: L.compact ? 29 : 36 }} resizeMode="contain" accessibilityLabel="Lagune Exploration Afrique" />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 17 : 19, color: color.onNight }} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={{ fontFamily: font.body, fontSize: L.compact ? 14 : 15, color: color.onNightSoft, marginTop: 2 }} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      <Status compact={L.compact} />
    </View>
  );
}

function Status({ compact }: { compact: boolean }) {
  const online = useOnline();
  const pending = useApp((s) => s.points.filter((p) => p.sync === 'a_synchroniser').length);
  const pct = useBattery();
  return (
    <Pressable onPress={() => router.navigate('/synchro')} accessibilityRole="button" accessibilityLabel={`${online ? 'Réseau disponible' : 'Hors ligne'}, ${pending} fiches à envoyer`} style={{ flexDirection: 'row', alignItems: 'center', gap: compact ? 10 : 14 }}>
      {online ? <Wifi size={20} color={color.onNightSoft} /> : <CloudOff size={20} color={color.onNight} />}
      {pending ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: color.tape, paddingHorizontal: 8, height: 24, borderRadius: radius.input }}>
          <CloudUpload size={16} color={color.ink} strokeWidth={2.4} />
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.ink }}>{compact ? pending : `${pending} à envoyer`}</Text>
        </View>
      ) : null}
      {pct != null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {pct < 20 ? <BatteryLow size={20} color="#FF8A6B" /> : <BatteryMedium size={20} color={color.onNightSoft} />}
          {!compact ? <Text style={{ fontFamily: font.semibold, fontSize: 14, color: pct < 20 ? '#FF8A6B' : color.onNightSoft }}>{pct} %</Text> : null}
        </View>
      ) : null}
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
        <ScrollView contentContainerStyle={[{ paddingHorizontal: L.gutter, paddingTop: L.gutter, paddingBottom: 120, gap: L.compact ? space.m : space.l, width: '100%', maxWidth: 980, alignSelf: 'center' }, style]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, style]}>{children}</View>
      )}
    </View>
  );
}
