import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import { Delete, Fingerprint, Settings2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font, radius, space } from '@/theme/tokens';
import { useApp } from '@/store/app';
import { ApiError, apiLogin, getApiUrl, getSession, setApiUrl, setSession } from '@/services/api';
import { loadKey, saveKey } from '@/data/persist';
import { useOnline } from '@/services/device';
import { syncNow } from '@/services/sync';

const LOGO = require('../../assets/brand/lea-logo.png');

/**
 * Premier lancement : 1. se connecter au siège (une fois, avec du réseau), 2. choisir un code à 4 chiffres.
 * Ensuite, chaque ouverture demande seulement le code, même sans réseau.
 */
export default function Login() {
  const insets = useSafeAreaInsets();
  const { pin, user } = useApp();
  const [step, setStep] = useState<'compte' | 'code'>(() => (pin || getSession() || loadKey<boolean>('skipAccount') ? 'code' : 'compte'));

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, paddingHorizontal: 24, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ width: '100%', maxWidth: 400, flex: 1 }}>
            <Image source={LOGO} style={{ width: 120, height: 74, alignSelf: 'center' }} resizeMode="contain" accessibilityLabel="Lagune Exploration Afrique" />
            {!pin ? <Steps step={step} /> : null}
            {step === 'compte' ? <Account onDone={() => setStep('code')} /> : <Code userName={user.name} />}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Steps({ step }: { step: 'compte' | 'code' }) {
  const Dot = ({ n, label, on, done }: { n: number; label: string; on: boolean; done: boolean }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: on || done ? color.lea : color.ground, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: font.bold, fontSize: 12, color: on || done ? color.paper : color.inkMute }}>{done ? '✓' : n}</Text>
      </View>
      <Text style={{ fontFamily: on ? font.semibold : font.medium, fontSize: 13, color: on ? color.ink : color.inkMute }}>{label}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 28 }}>
      <Dot n={1} label="Compte" on={step === 'compte'} done={step === 'code'} />
      <View style={{ width: 28, height: 1, backgroundColor: color.rule }} />
      <Dot n={2} label="Code de la tablette" on={step === 'code'} done={false} />
    </View>
  );
}

/* ───────── 1. Compte du siège ───────── */
function Account({ onDone }: { onDone: () => void }) {
  const online = useOnline();
  const setUser = useApp((s) => s.setUser);
  const team = useApp((s) => s.user.team);
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState('');
  const [server, setServer] = useState(getApiUrl());
  const [advanced, setAdvanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = async () => {
    setBusy(true); setError(null); setSlow(false);
    const t = setTimeout(() => setSlow(true), 5000);
    try {
      setApiUrl(server);
      const s = await apiLogin(login.trim(), pass);
      if (s.user.role !== 'geologue') {
        setSession(null);
        throw new ApiError(403, 'Ce compte est réservé au siège. Utilisez un compte de géologue.');
      }
      setUser({ name: s.user.name, team: s.user.team ?? team, role: 'geologue' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void syncNow(true);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? (e.status === 0 ? 'Le serveur du siège ne répond pas. Vérifiez le réseau, puis réessayez.' : e.message) : 'Connexion impossible.');
    } finally {
      clearTimeout(t); setBusy(false); setSlow(false);
    }
  };

  return (
    <View style={{ marginTop: 32, gap: 18 }}>
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 24, color: color.ink, letterSpacing: -0.3 }}>Connexion</Text>
        <Text style={{ fontFamily: font.body, fontSize: 15, color: color.inkSoft, lineHeight: 21 }}>Utilisez le compte que le siège vous a donné. C’est à faire une seule fois : ensuite, la saisie marche même sans réseau.</Text>
      </View>
      <Field label="Identifiant" value={login} onChange={setLogin} placeholder="par exemple koffi" />
      <Field label="Mot de passe" value={pass} onChange={setPass} placeholder="Votre mot de passe" secure onSubmit={connect} />
      {advanced ? <Field label="Adresse du serveur" value={server} onChange={setServer} placeholder="https://…/api/v1" /> : null}
      {error ? <Text style={{ fontFamily: font.medium, fontSize: 14, color: color.laterite }}>{error}</Text> : null}
      <Pressable onPress={connect} disabled={busy || !login || !pass || !online} accessibilityRole="button" style={({ pressed }) => ({ height: 50, borderRadius: radius.input, backgroundColor: pressed ? color.leaDeep : color.lea, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, opacity: busy || !login || !pass || !online ? 0.5 : 1 })}>
        {busy ? <ActivityIndicator color={color.paper} /> : null}
        <Text style={{ fontFamily: font.semibold, fontSize: 16, color: color.paper }}>{online ? (busy ? 'Connexion…' : 'Se connecter') : 'Pas de réseau ici'}</Text>
      </Pressable>
      {slow ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.inkMute, textAlign: 'center' }}>Le serveur se réveille, cela peut prendre jusqu’à une minute.</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <Pressable onPress={() => { saveKey('skipAccount', true); onDone(); }} hitSlop={8}>
          <Text style={{ fontFamily: font.semibold, fontSize: 14, color: color.lea }}>Continuer sans connexion</Text>
        </Pressable>
        <Pressable onPress={() => setAdvanced((a) => !a)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Settings2 size={15} color={color.inkMute} />
          <Text style={{ fontFamily: font.medium, fontSize: 13, color: color.inkMute }}>Serveur</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Field({ label, value, onChange, placeholder, secure, onSubmit }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; secure?: boolean; onSubmit?: () => void }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: font.semibold, fontSize: 14, color: color.ink }}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={color.inkMute} secureTextEntry={secure} autoCapitalize="none" autoCorrect={false} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onSubmitEditing={onSubmit} returnKeyType={onSubmit ? 'go' : 'next'}
        style={{ height: 50, borderRadius: radius.input, borderWidth: 1.5, borderColor: focus ? color.lea : color.rule, backgroundColor: focus ? color.paper : color.ground, paddingHorizontal: 14, fontFamily: font.medium, fontSize: 16, color: color.ink }} />
    </View>
  );
}

/* ───────── 2. Code de la tablette ───────── */
function Code({ userName }: { userName: string }) {
  const { pin, setPin, checkPin, unlock } = useApp();
  const [entry, setEntry] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bio, setBio] = useState(false);
  const creating = !pin;
  const title = creating ? (first ? 'Confirmez le code' : 'Choisissez un code') : `Bonjour, ${userName}`;
  const hint = creating ? '4 chiffres, pour ouvrir l’application sans réseau.' : 'Entrez votre code à 4 chiffres.';

  useEffect(() => {
    LocalAuthentication.hasHardwareAsync().then(async (h) => setBio(h && (await LocalAuthentication.isEnrolledAsync()))).catch(() => setBio(false));
  }, []);

  const done = () => { unlock(); router.replace('/accueil'); };
  const submit = async (code: string) => {
    if (creating) {
      if (!first) { setFirst(code); setEntry(''); return; }
      if (code !== first) { setError('Les deux codes sont différents. Recommencez.'); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}); setFirst(null); setEntry(''); return; }
      await setPin(code); return done();
    }
    if (await checkPin(code)) return done();
    setError('Code incorrect.'); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}); setEntry('');
  };
  const press = (d: string) => {
    setError(null); Haptics.selectionAsync().catch(() => {});
    const next = (entry + d).slice(0, 4); setEntry(next);
    if (next.length === 4) setTimeout(() => submit(next), 120);
  };
  const biometric = async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Ouvrir HeriTech Terrain', cancelLabel: 'Utiliser le code' });
    if (r.success) done();
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];

  return (
    <View style={{ marginTop: 32, alignItems: 'center', flex: 1 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 24, color: color.ink, letterSpacing: -0.3, textAlign: 'center' }}>{title}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 15, color: color.inkSoft, marginTop: 6, textAlign: 'center' }}>{hint}</Text>
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 24 }}>
        {[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i < entry.length ? color.lea : color.rule }} />)}
      </View>
      <Text style={{ fontFamily: font.medium, fontSize: 14, color: color.laterite, marginTop: 12, minHeight: 20 }}>{error ?? ''}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: 3 * 84, marginTop: 8 }}>
        {keys.map((k) => {
          if (k === 'bio') return bio && !creating ? <Key key={k} label="Empreinte" onPress={biometric}><Fingerprint size={24} color={color.lea} /></Key> : <View key={k} style={{ width: 72, height: 72, margin: 6 }} />;
          if (k === 'del') return <Key key={k} label="Effacer" onPress={() => setEntry((e) => e.slice(0, -1))} quiet><Delete size={22} color={color.inkSoft} /></Key>;
          return <Key key={k} label={k} onPress={() => press(k)}><Text style={{ fontFamily: font.medium, fontSize: 26, color: color.ink }}>{k}</Text></Key>;
        })}
      </View>
    </View>
  );
}

function Key({ children, onPress, label, quiet }: { children: React.ReactNode; onPress: () => void; label: string; quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 72, height: 72, margin: 6, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? color.leaTint : quiet ? 'transparent' : color.ground })}>
      {children}
    </Pressable>
  );
}
