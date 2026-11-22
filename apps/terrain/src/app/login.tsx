import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import { Delete, Fingerprint } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font, radius, space } from '@/theme/tokens';
import { useApp } from '@/store/app';
import { SampleTape } from '@/components/field';
import { useLayout } from '@/theme/layout';

const LOGO = require('../../assets/brand/lea-logo-dark.png');

export default function Login() {
  const insets = useSafeAreaInsets();
  const { pin, setPin, checkPin, unlock, user, site } = useApp();
  const [entry, setEntry] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bio, setBio] = useState(false);

  const creating = !pin;
  const prompt = creating ? (first ? 'Confirmez votre code' : 'Choisissez un code à 4 chiffres') : 'Entrez votre code';

  useEffect(() => {
    LocalAuthentication.hasHardwareAsync()
      .then(async (h) => setBio(h && (await LocalAuthentication.isEnrolledAsync())))
      .catch(() => setBio(false));
  }, []);

  const done = () => {
    unlock();
    router.replace('/carte');
  };

  const submit = async (code: string) => {
    if (creating) {
      if (!first) {
        setFirst(code);
        setEntry('');
        return;
      }
      if (code !== first) {
        setError('Les deux codes sont différents. Recommencez.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setFirst(null);
        setEntry('');
        return;
      }
      await setPin(code);
      return done();
    }
    if (await checkPin(code)) return done();
    setError('Code incorrect.');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    setEntry('');
  };

  const press = (d: string) => {
    setError(null);
    Haptics.selectionAsync().catch(() => {});
    const next = (entry + d).slice(0, 4);
    setEntry(next);
    if (next.length === 4) setTimeout(() => submit(next), 120);
  };

  const biometric = async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Déverrouiller HeriTech Terrain', cancelLabel: 'Utiliser le code' });
    if (r.success) done();
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];
  const L = useLayout();
  const kw = Math.min(124, Math.floor((Math.min(L.width, 520) - L.gutter * 2 - 24) / 3));
  const kh = Math.round(kw * 0.66);

  return (
    <View style={{ flex: 1, backgroundColor: color.night, paddingTop: insets.top + (L.compact ? space.xl : space.huge), paddingHorizontal: L.gutter, alignItems: 'center' }}>
      <Image source={LOGO} style={{ width: L.compact ? 190 : 250, height: (L.compact ? 190 : 250) * 0.61 }} resizeMode="contain" accessibilityLabel="Lagune Exploration Afrique" />
      <View style={{ marginTop: L.compact ? space.l : space.xl, alignItems: 'center' }}>
        <Text style={{ fontFamily: font.display, fontSize: L.compact ? 18 : 22, color: color.onNight, letterSpacing: 0.5 }}>Fiche log numérique</Text>
        <Text style={{ fontFamily: font.body, fontSize: 14, color: color.onNightSoft, marginTop: 4 }}>Exploration géologique, HeriTech Terrain</Text>
      </View>

      <View style={{ marginTop: L.compact ? space.xl : space.huge, alignItems: 'center' }}>
        <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 22 : 26, color: color.onNight }}>{user.name}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 16, color: color.onNightSoft, marginTop: 4 }}>
          Géologue, équipe {user.team}, site {site.name}
        </Text>
      </View>

      <View style={{ marginTop: L.compact ? space.xl : space.xxl, alignItems: 'center' }}>
        <Text style={{ fontFamily: font.semibold, fontSize: 18, color: color.onNight }}>{prompt}</Text>
        <View style={{ flexDirection: 'row', gap: space.l, marginTop: space.l }}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: color.onNight, backgroundColor: i < entry.length ? color.onNight : 'transparent' }} />
          ))}
        </View>
        <Text style={{ fontFamily: font.semibold, fontSize: 16, color: '#FF8A6B', marginTop: space.m, minHeight: 22 }}>{error ?? ''}</Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: space.s, width: (kw + 12) * 3 }}>
        {keys.map((k) => {
          if (k === 'bio')
            return bio && !creating ? (
              <Key key={k} onPress={biometric} label="Empreinte" w={kw} h={kh}>
                <Fingerprint size={30} color={color.onNight} />
              </Key>
            ) : (
              <View key={k} style={{ width: kw, height: kh, margin: 6 }} />
            );
          if (k === 'del')
            return (
              <Key key={k} onPress={() => setEntry((e) => e.slice(0, -1))} label="Effacer" w={kw} h={kh}>
                <Delete size={28} color={color.onNight} />
              </Key>
            );
          return (
            <Key key={k} onPress={() => press(k)} label={k} w={kw} h={kh}>
              {(pressed: boolean) => <Text style={{ fontFamily: font.medium, fontSize: 28, color: color.onNight }}>{k}</Text>}
            </Key>
          );
        })}
      </View>

      <Text style={{ fontFamily: font.body, fontSize: 14, color: color.onNightSoft, textAlign: 'center', marginTop: 'auto', marginBottom: insets.bottom + space.l, maxWidth: 460 }}>
        Le code marche sans réseau. Il protège les données de LEA si la tablette est perdue.
      </Text>
    </View>
  );
}

function Key({ children, onPress, label, w, h }: { children: React.ReactNode | ((pressed: boolean) => React.ReactNode); onPress: () => void; label: string; w: number; h: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: w, height: h, margin: 6, borderRadius: radius.block, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? color.lea : color.nightSoft })}>
      {({ pressed }) => (typeof children === 'function' ? children(pressed) : children)}
    </Pressable>
  );
}
