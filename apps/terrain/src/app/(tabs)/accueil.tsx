import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, CircleAlert, CloudUpload, Map as MapIcon, Mountain, Navigation, Plus, Server, ShieldCheck, Shovel } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import { TopBar } from '@/components/chrome';
import { useLayout } from '@/theme/layout';
import { useActiveMission, useApp } from '@/store/app';
import { useLivePosition, useOnline } from '@/services/device';
import { getSession } from '@/services/api';
import { nearestPlanned } from '@/domain/rules';
import { bearingLabel } from '@/domain/geo';

const DIR_FR: Record<string, string> = { N: 'au nord', NE: 'au nord-est', E: 'à l’est', SE: 'au sud-est', S: 'au sud', SO: 'au sud-ouest', O: 'à l’ouest', NO: 'au nord-ouest' };

/**
 * L'écran d'accueil répond à une seule question : « que dois-je faire maintenant ? ».
 * Une action principale (nouvelle fiche), puis ce qui attend le géologue, dans l'ordre.
 */
export default function Accueil() {
  const { user, site, points, settings, lastSync, syncing } = useApp();
  const mission = useActiveMission();
  const me = useLivePosition();
  const online = useOnline();
  const L = useLayout();
  const connected = !!getSession();

  const sitePoints = points.filter((p) => p.siteId === site.id);
  const soil = sitePoints.filter((p) => p.kind === 'prelevement');
  const done = mission.planned.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < settings.duplicateRadius)).length;
  const total = mission.planned.length;
  const pct = total ? done / total : 0;
  const next = me && total ? nearestPlanned(mission.planned, soil, me.easting, me.northing, settings.duplicateRadius) : null;
  const nextDir = next && me ? bearingLabel((Math.atan2(next.node[0] - me.easting, next.node[1] - me.northing) * 180) / Math.PI) : null;
  const pending = points.filter((p) => p.sync === 'a_synchroniser').length;
  const toFix = points.filter((p) => p.validation === 'a_corriger').length;
  const today = points.filter((p) => p.geologist === user.name && p.collectedAt?.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  const hour = new Date().getHours();

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={site.name} subtitle={site.permitNo} />
      <ScrollView contentContainerStyle={{ padding: L.gutter, gap: space.l, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <View style={{ gap: 4 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 24, color: color.ink, letterSpacing: -0.3 }}>{hour < 13 ? 'Bonjour' : 'Bon après-midi'}, {user.name}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 15, color: color.inkSoft }}>
            Équipe {user.team} · {today ? `${today} fiche${today > 1 ? 's' : ''} aujourd’hui` : 'aucune fiche aujourd’hui pour l’instant'}
          </Text>
        </View>

        {/* La mission du jour et son avancement */}
        <Pressable onPress={() => router.push('/missions')} accessibilityRole="button" accessibilityLabel="Voir les missions" style={({ pressed }) => ({ backgroundColor: color.lea, borderRadius: radius.sheet, padding: space.l, gap: space.m, opacity: pressed ? 0.92 : 1 })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <Text style={{ flex: 1, fontFamily: font.semibold, fontSize: 13, color: 'rgba(255,255,255,0.75)' }}>Mission en cours</Text>
            <ChevronRight size={18} color="rgba(255,255,255,0.75)" />
          </View>
          <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.paper }} numberOfLines={2}>{mission.name}</Text>
          {total ? (
            <View style={{ gap: 8 }}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
                <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: color.tape, borderRadius: 3 }} />
              </View>
              <Text style={{ fontFamily: font.medium, fontSize: 14, color: color.paper }}>
                {done} points faits sur {total} · {Math.round(pct * 100)} %
              </Text>
            </View>
          ) : null}
        </Pressable>

        {/* L'action principale */}
        <Pressable onPress={() => router.push('/fiche/nouvelle')} accessibilityRole="button" accessibilityLabel="Nouvelle fiche" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: pressed ? '#F0C000' : color.tape, borderRadius: radius.sheet, paddingVertical: 14, paddingHorizontal: space.l })}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Plus size={22} color={color.tape} strokeWidth={2.6} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 17, color: color.ink }}>Nouvelle fiche</Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, color: '#4a3f00' }}>Prélèvement de sol ou affleurement, avec le GPS</Text>
          </View>
          <ChevronRight size={20} color={color.ink} />
        </Pressable>

        {/* Ce qui attend, dans l'ordre */}
        <View style={{ gap: space.s }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink, marginTop: space.s }}>À faire</Text>
          <View style={{ backgroundColor: color.paper, borderRadius: radius.sheet, borderWidth: 1, borderColor: color.rule, overflow: 'hidden' }}>
            {!connected ? (
              <Row Icon={Server} tint={color.laterite} title="Connecter la tablette au siège" detail="Une seule fois, avec du réseau, pour envoyer les fiches" onPress={() => router.navigate('/plus')} />
            ) : null}
            {toFix ? <Row Icon={CircleAlert} tint={color.laterite} title={`${toFix} fiche${toFix > 1 ? 's' : ''} à corriger`} detail="Le superviseur a laissé un commentaire" onPress={() => router.navigate('/fiches')} /> : null}
            {next && me ? (
              <Row Icon={Navigation} tint={color.lea} title={`Prochain point : ${Math.round(next.distance)} m ${DIR_FR[nextDir ?? 'N']}`} detail="Le plus proche de la grille, pas encore prélevé" onPress={() => router.navigate('/carte')} />
            ) : (
              <Row Icon={MapIcon} tint={color.lea} title="Voir la carte du permis" detail="Grille, points faits et votre position" onPress={() => router.navigate('/carte')} />
            )}
            <Row
              Icon={pending ? CloudUpload : ShieldCheck}
              tint={pending ? color.inkSoft : color.forest}
              title={pending ? `${pending} fiche${pending > 1 ? 's' : ''} à envoyer` : 'Toutes les fiches sont au siège'}
              detail={syncing ? 'Envoi en cours…' : pending ? (online ? 'Elles partent seules dans un instant' : 'Elles partiront au retour du réseau') : lastSync ? `Dernier envoi : ${new Date(lastSync.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Rien en attente'}
              onPress={() => router.navigate('/synchro')}
              last
            />
          </View>
        </View>

        {/* Raccourcis */}
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <Shortcut Icon={Shovel} label="Mes prélèvements" onPress={() => router.navigate('/fiches')} />
          <Shortcut Icon={Mountain} label="Affleurements" onPress={() => router.navigate('/fiches')} />
          <Shortcut Icon={MapIcon} label="Carte" onPress={() => router.navigate('/carte')} />
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ Icon, tint, title, detail, onPress, last }: { Icon: any; tint: string; title: string; detail: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: 13, paddingHorizontal: space.l, backgroundColor: pressed ? color.ground : color.paper, borderBottomWidth: last ? 0 : 1, borderBottomColor: color.rule })}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: color.ground, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={19} color={tint} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: font.semibold, fontSize: 15, color: color.ink }} numberOfLines={1}>{title}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 13, color: color.inkMute, marginTop: 1 }} numberOfLines={1}>{detail}</Text>
      </View>
      <ChevronRight size={18} color={color.ruleStrong} />
    </Pressable>
  );
}

function Shortcut({ Icon, label, onPress }: { Icon: any; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, backgroundColor: pressed ? color.ground : color.paper, borderRadius: radius.block, borderWidth: 1, borderColor: color.rule, paddingVertical: space.m, alignItems: 'center', gap: 6 })}>
      <Icon size={20} color={color.lea} />
      <Text style={{ fontFamily: font.medium, fontSize: 13, color: color.ink }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
