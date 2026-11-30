import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeftRight, BookOpen, ChevronDown, ChevronUp, KeyRound, Lock, Map as MapIcon, RotateCcw, ScanLine, ChevronRight } from 'lucide-react-native';
import { color, font, radius, shadow, space } from '@/theme/tokens';
import { TopBar } from '@/components/chrome';
import { useLayout } from '@/theme/layout';
import { Button, FieldLabel, Notice, Section, Stepper, T, TextField, Toggle } from '@/components/ui';
import { DEVICE_ID, useActiveMission, useApp } from '@/store/app';
import { getApiKey, setApiKey, AI_MODEL } from '@/services/ai';
import { ALL_LISTS } from '@/domain/codes';
import { ApiError, apiLogin, getApiUrl, getSession, setApiUrl, setSession, type Session } from '@/services/api';
import { useOnline } from '@/services/device';
import { syncNow } from '@/services/sync';

export default function Plus() {
  const { user, site, settings, updateSettings, lock, resetDemo, points, setUser } = useApp();
  const online = useOnline();
  const [session, setSess] = useState<Session | null>(() => getSession());
  const [server, setServer] = useState(getApiUrl());
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const connect = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      setApiUrl(server);
      const s = await apiLogin(login.trim(), pass);
      if (s.user.role !== 'geologue') {
        setSession(null);
        throw new ApiError(403, 'Ce compte est réservé au siège. Utilisez un compte géologue.');
      }
      setSess(s);
      setUser({ name: s.user.name, team: s.user.team ?? user.team, role: 'geologue' });
      setPass('');
      void syncNow(true);
    } catch (e) {
      setAuthError(e instanceof ApiError ? (e.status === 0 ? 'Serveur introuvable. Vérifiez l’adresse et le réseau.' : e.message) : 'Connexion impossible.');
    } finally {
      setAuthBusy(false);
    }
  };
  const disconnect = () => {
    setSession(null);
    setSess(null);
  };
  const mission = useActiveMission();
  const [key, setKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [openList, setOpenList] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const L = useLayout();

  useEffect(() => {
    getApiKey().then((k) => setHasKey(!!k));
  }, []);

  const mine = points.filter((p) => p.geologist === user.name).length;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title="Plus" subtitle="Outils, réglages et compte" />
      <ScrollView contentContainerStyle={{ padding: L.gutter, gap: L.compact ? space.m : space.l, paddingBottom: 120, width: '100%', maxWidth: 980, alignSelf: 'center' }}>
        {/* Who holds the tablet */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: L.compact ? space.l : space.xl, backgroundColor: color.lea, borderRadius: radius.sheet, padding: L.compact ? space.l : space.xl }}>
          <View style={{ width: L.compact ? 60 : 80, height: L.compact ? 60 : 80, borderRadius: radius.block, backgroundColor: color.paper, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 20 : 24, color: color.lea }}>{initials(user.name)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 19 : 22, color: color.paper }}>{user.name}</Text>
            <T kind="soft" style={{ color: 'rgba(255,255,255,0.85)' }}>
              Géologue, équipe {user.team}. Tablette {DEVICE_ID}.
            </T>
            <T kind="soft" style={{ color: 'rgba(255,255,255,0.85)' }}>{mine} fiches saisies sur {site.name}.</T>
          </View>
          <Button kind="blue" style={[{ backgroundColor: 'rgba(255,255,255,0.16)' }, L.compact ? { alignSelf: 'stretch', flexBasis: '100%' } : undefined]} label="Verrouiller" icon={<Lock size={18} color={color.paper} />} onPress={() => { lock(); router.replace('/login'); }} />
        </View>

        {/* Account at HQ: needed once, with network. After that the tablet syncs by itself. */}
        <Section style={{ gap: space.m }}>
          <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea }}>Compte du siège</Text>
          {session ? (
            <>
              <Notice tone="ok" text={`Connectée en tant que ${session.user.name}${session.user.team ? `, équipe ${session.user.team}` : ''}. Serveur : ${getApiUrl()}`} />
              <T kind="soft">Les fiches partent seules dès que la tablette retrouve le réseau. Sans réseau, tout reste sur la tablette.</T>
              <Button kind="secondary" label="Déconnecter la tablette du siège" onPress={disconnect} />
            </>
          ) : (
            <>
              <T kind="soft">À faire une seule fois, avec du réseau. Ensuite la tablette se synchronise seule, et la saisie marche toujours sans réseau.</T>
              <FieldLabel fr="Adresse du serveur du siège" showEn={false} />
              <TextField value={server} onChangeText={setServer} placeholder="http://192.168.1.10:4000/api/v1" autoCapitalize="none" />
              <FieldLabel fr="Identifiant" showEn={false} />
              <TextField value={login} onChangeText={setLogin} placeholder="par exemple koffi" autoCapitalize="none" />
              <FieldLabel fr="Mot de passe" showEn={false} />
              <TextField value={pass} onChangeText={setPass} placeholder="Mot de passe" secure />
              {authError ? <Notice tone="warn" text={authError} /> : null}
              <Button label={online ? 'Connecter la tablette' : 'Pas de réseau ici'} loading={authBusy} disabled={authBusy || !online || !login || !pass} onPress={connect} />
            </>
          )}
        </Section>

        {/* Tools */}
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: L.compact ? space.m : space.l }}>
          <Tool Icon={MapIcon} title="Missions" detail={`${mission.name}. Changer ou préparer pour le hors ligne.`} onPress={() => router.push('/missions')} />
          <Tool Icon={ScanLine} title="Scanner une fiche papier" detail="L’IA lit la fiche, vous vérifiez chaque case." onPress={() => router.push('/scan')} />
        </View>
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: L.compact ? space.m : space.l }}>
          <Tool Icon={ArrowLeftRight} title="Échanges avec les logiciels" detail="Export et import : Garmin, Excel, Surfer, MapInfo, QGIS, Leapfrog." onPress={() => router.push('/echanges')} />
          <Tool Icon={BookOpen} title="Listes de codes" detail="Couleurs, végétation, roches, paysage. Les codes de LEA et ceux à valider." onPress={() => setOpenList(openList ? null : ALL_LISTS[0].key)} />
        </View>

        {openList ? (
          <Section style={{ gap: space.s }}>
            <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea }}>Listes de codes</Text>
            <T kind="soft">Les listes marquées « à valider » sont des codes de terrain courants que nous proposons. LEA peut les remplacer par les siennes en important un fichier CSV.</T>
            {ALL_LISTS.map((l) => {
              const open = openList === l.key;
              return (
                <View key={l.key} style={{ borderTopWidth: 1, borderTopColor: color.rule }}>
                  <Pressable onPress={() => setOpenList(open ? '_' : l.key)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: space.m }}>
                    <T kind="strong" style={{ flex: 1 }}>
                      {l.title}
                    </T>
                    <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.round, backgroundColor: l.official ? color.forestTint : color.ground }}>
                      <Text style={{ fontFamily: font.semibold, fontSize: 14, color: l.official ? color.forest : color.inkSoft }}>{l.official ? 'Fiche de LEA' : 'À valider avec LEA'}</Text>
                    </View>
                    <T kind="soft">{l.items.length} codes</T>
                    {open ? <ChevronUp size={22} color={color.ink} /> : <ChevronDown size={22} color={color.ink} />}
                  </Pressable>
                  {open ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingBottom: space.l }}>
                      {l.items.map((c) => (
                        <View key={c.code} style={{ width: L.compact ? '100%' : '50%', flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: 6 }}>
                          {c.swatch ? <View style={{ width: 20, height: 20, borderRadius: 4, backgroundColor: c.swatch, borderWidth: 1, borderColor: color.ruleStrong }} /> : null}
                          <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink, minWidth: 74 }}>{c.code}</Text>
                          <T style={{ flex: 1 }}>
                            {c.fr}
                            <Text style={{ color: color.inkMute }}>{c.en ? `  ${c.en}` : ''}</Text>
                          </T>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Section>
        ) : null}

        {/* Field rules */}
        <Section style={{ gap: space.l }}>
          <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea }}>Règles de terrain</Text>
          <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: L.compact ? space.l : space.xl }}>
            <View style={{ flex: L.compact ? undefined : 1 }}>
              <FieldLabel fr="Alerte doublon" en="Rayon autour d’un prélèvement existant" />
              <Stepper value={settings.duplicateRadius} onChange={(v) => updateSettings({ duplicateRadius: v ?? 20 })} step={5} min={5} max={100} unit="m" />
            </View>
            <View style={{ flex: L.compact ? undefined : 1 }}>
              <FieldLabel fr="Précision GPS exigée" en="Avant d’accepter une position" />
              <Stepper value={settings.maxAccuracy} onChange={(v) => updateSettings({ maxAccuracy: v ?? 10 })} step={1} min={2} max={30} unit="m" />
            </View>
          </View>
          <Toggle label="Envoyer les photos seulement en Wi-Fi" hint="Économise le forfait de données" value={settings.photosWifiOnly} onChange={(v) => updateSettings({ photosWifiOnly: v })} />
          <Toggle label="Afficher les noms anglais des colonnes" hint="Comme sur la fiche papier de LEA" value={settings.bilingual} onChange={(v) => updateSettings({ bilingual: v })} />
        </Section>

        {/* AI */}
        <Section style={{ gap: space.m }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <KeyRound size={24} color={color.lea} />
            <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea, flex: 1 }}>Lecture des fiches par l’IA</Text>
          </View>
          {hasKey ? <Notice tone="ok" text={`Clé enregistrée dans le coffre de la tablette. Modèle ${AI_MODEL}.`} /> : <Notice tone="info" text="Sans clé, le scan fonctionne en mode démonstration avec une fiche de l’immersion." />}
          <T kind="soft">Pour le pilote, la clé restera sur le serveur du siège et l’IA sera une offre payante qui n’entraîne pas ses modèles avec les données de LEA.</T>
          <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.m }}>
            <TextField value={key} onChangeText={setKey} placeholder="Clé d’accès au service d’IA" style={L.compact ? undefined : { flex: 1 }} />
            <Button
              label={hasKey ? 'Remplacer' : 'Enregistrer'}
              disabled={key.length < 20}
              onPress={async () => {
                await setApiKey(key.trim());
                setKey('');
                setHasKey(true);
              }}
            />
          </View>
          {hasKey ? <Button kind="quiet" label="Retirer la clé et revenir à la démonstration" onPress={async () => { await setApiKey(''); setHasKey(false); }} /> : null}
        </Section>

        <Section style={{ gap: space.m }}>
          <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea }}>Démonstration</Text>
          <T kind="soft">Les données du site Anta Mining sont fictives, construites à partir de la carte vue pendant l’immersion. Aucune donnée réelle de LEA n’est dans l’application.</T>
          <Button kind="danger" label="Remettre les données de démonstration" icon={<RotateCcw size={20} color={color.laterite} />} onPress={() => setConfirmReset(true)} />
        </Section>

        <T kind="soft" style={{ textAlign: 'center' }}>
          HeriTech Terrain, prototype In’Tech Challenge 2026. Équipe HeriTech, ESATIC.
        </T>
      </ScrollView>

      <Modal visible={confirmReset} transparent animationType="fade" onRequestClose={() => setConfirmReset(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: space.huge }}>
          <View style={{ backgroundColor: color.paper, borderRadius: radius.sheet, padding: space.xxl, gap: space.l, width: '100%', maxWidth: 560 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.ink }}>Remettre la démonstration ?</Text>
            <T>Les fiches saisies sur cette tablette seront remplacées par les données fictives d’Anta Mining. Le code de déverrouillage est gardé.</T>
            <View style={{ flexDirection: 'row', gap: space.m }}>
              <Button kind="secondary" label="Annuler" onPress={() => setConfirmReset(false)} style={{ flex: 1 }} />
              <Button kind="danger" label="Remettre" onPress={() => { resetDemo(); setConfirmReset(false); router.navigate('/carte'); }} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Tool({ Icon, title, detail, onPress }: { Icon: any; title: string; detail: string; onPress: () => void }) {
  const L = useLayout();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [{ flex: L.compact ? undefined : 1, flexDirection: 'row', alignItems: 'center', backgroundColor: pressed ? color.leaTint : color.paper, borderRadius: radius.sheet, padding: space.l, gap: space.l }, shadow.card]}>
      <View style={{ width: 48, height: 48, borderRadius: radius.block, backgroundColor: color.leaTint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={24} color={color.lea} strokeWidth={1.9} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.ink }}>{title}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 14, color: color.inkSoft }}>{detail}</Text>
      </View>
      <ChevronRight size={20} color={color.inkMute} />
    </Pressable>
  );
}

const initials = (n: string) =>
  n
    .replace(/\./g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
