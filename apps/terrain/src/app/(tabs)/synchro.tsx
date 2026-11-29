import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Check, CloudOff, FolderUp, Loader, PencilLine } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import { TopBar } from '@/components/chrome';
import { useLayout } from '@/theme/layout';
import { Button, Notice, Section, T } from '@/components/ui';
import { DEVICE_ID, useApp } from '@/store/app';
import { useOnline } from '@/services/device';
import { syncNow } from '@/services/sync';
import { getSession } from '@/services/api';
import { shareText } from '@/services/exchange';

export default function Synchro() {
  const online = useOnline();
  const { points, lastSync, syncing, settings } = useApp();
  const connected = !!getSession();
  const [steps, setSteps] = useState<string[]>([]);
  const L = useLayout();

  const pending = points.filter((p) => p.sync === 'a_synchroniser');
  const sent = points.filter((p) => p.sync === 'envoyee' && p.validation === 'en_attente').length;
  const validated = points.filter((p) => p.validation === 'validee').length;
  const toFix = points.filter((p) => p.validation === 'a_corriger').length;
  const photos = pending.reduce((n, p) => n + p.photos.length, 0);

  const go = async () => {
    setSteps([]);
    const r = await syncNow(online, (s) => setSteps((x) => [...x, s]));
    if (!r) return;
    Haptics.notificationAsync(r.log.ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
  };

  /** No network on site: hand a package to the camp computer (USB, Bluetooth, Wi-Fi local). */
  const campPackage = async () => {
    const pkg = { format: 'heritech-terrain/paquet', version: 1, device: DEVICE_ID, createdAt: new Date().toISOString(), records: pending };
    await shareText(`paquet-${DEVICE_ID}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(pkg, null, 2), 'application/json');
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title="Synchronisation" subtitle={lastSync ? `Dernier envoi le ${new Date(lastSync.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : 'Envoi des fiches au siège de LEA'} />
      <ScrollView contentContainerStyle={{ padding: L.gutter, gap: L.compact ? space.m : space.l, paddingBottom: 120, width: '100%', maxWidth: 980, alignSelf: 'center' }}>

        {/* The one number that matters */}
        <View style={{ backgroundColor: pending.length ? color.lea : color.paper, borderRadius: radius.sheet, padding: L.compact ? space.xl : space.xxl, gap: space.l }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.l }}>
            <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 48 : 60, lineHeight: L.compact ? 56 : 68, color: pending.length ? color.paper : color.forest, fontVariant: ['tabular-nums'] }}>{pending.length}</Text>
            <View style={{ paddingBottom: L.compact ? 8 : 14, flex: 1 }}>
              <Text style={{ fontFamily: font.semibold, fontSize: L.compact ? 17 : 21, color: pending.length ? color.paper : color.ink }}>
                {pending.length ? `fiche${pending.length > 1 ? 's' : ''} sur la tablette, pas encore au siège` : 'Tout est au siège'}
              </Text>
              {pending.length ? (
                <Text style={{ fontFamily: font.body, fontSize: 17, color: 'rgba(255,255,255,0.8)', marginTop: 4 }}>
                  {photos ? `${photos} photo${photos > 1 ? 's' : ''}` : 'Aucune photo'}
                  {photos > 0 && settings.photosWifiOnly ? ', envoyées seulement en Wi-Fi' : ''}
                </Text>
              ) : null}
            </View>
          </View>
          <Button
            label={syncing ? 'Synchronisation en cours' : online ? 'Synchroniser maintenant' : 'Pas de réseau ici'}
            loading={syncing}
            disabled={syncing || !online}
            onPress={go}
            size="l"
            kind={pending.length ? 'night' : 'secondary'}
          />
          {!online ? (
            <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
              <CloudOff size={20} color={pending.length ? color.paper : color.inkSoft} />
              <Text style={{ fontFamily: font.body, fontSize: 17, color: pending.length ? 'rgba(255,255,255,0.85)' : color.inkSoft, flex: 1 }}>Les fiches sont en sécurité. Elles partiront seules dès que la tablette retrouve le réseau, au camp ou dans la localité.</Text>
            </View>
          ) : null}
        </View>

        {steps.length ? (
          <Section style={{ gap: space.s }}>
            {steps.map((s, i) => {
              const done = i < steps.length - 1 || s === 'Terminé';
              return (
                <View key={s + i} style={{ flexDirection: 'row', gap: space.m, alignItems: 'center', minHeight: 36 }}>
                  {done ? <Check size={20} color={color.forest} strokeWidth={3} /> : <Loader size={20} color={color.lea} />}
                  <T kind={done ? 'body' : 'strong'}>{s}</T>
                </View>
              );
            })}
          </Section>
        ) : null}

        {!connected ? (
          <View style={{ gap: space.s }}>
            <Notice tone="warn" text="Cette tablette n’est pas encore connectée au siège. Connectez-vous une fois avec du réseau : ensuite, tout part tout seul." />
            <Button kind="secondary" label="Connecter la tablette" onPress={() => router.navigate('/plus')} />
          </View>
        ) : null}

        {lastSync ? <Notice tone={lastSync.ok ? 'ok' : 'warn'} text={`${new Date(lastSync.at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })} : ${lastSync.message}`} /> : <Notice tone="info" text="Aucune synchronisation depuis l’installation sur cette tablette." />}

        {/* Where every record stands */}
        <Section style={{ gap: 0 }}>
          <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea, marginBottom: space.s }}>Où en sont les fiches</Text>
          <Stage n={pending.length} label="Sur la tablette" detail="Enregistrées, en attente de réseau" tone={color.pending} />
          <Stage n={sent} label="Au siège" detail="Reçues, en attente du superviseur" tone={color.lea} />
          <Stage n={toFix} label="À corriger" detail="Le superviseur a laissé un commentaire" tone={color.laterite} action={toFix ? () => router.navigate('/fiches') : undefined} />
          <Stage n={validated} label="Validées" detail="Verrouillées, versées dans la base de LEA" tone={color.forest} last />
        </Section>

        <Section style={{ gap: space.m }}>
          <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
            <FolderUp size={24} color={color.lea} />
            <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea, flex: 1 }}>Pas de réseau pendant des jours ?</Text>
          </View>
          <T>Préparez un paquet de fiches pour l’ordinateur du camp, par câble, Bluetooth ou le Wi-Fi local. Le siège les recevra quand le camp se connectera. Renvoyer deux fois le même paquet ne crée pas de doublon.</T>
          <Button kind="secondary" label={`Préparer le paquet du camp (${pending.length} fiche${pending.length > 1 ? 's' : ''})`} disabled={!pending.length} onPress={campPackage} />
        </Section>
      </ScrollView>
    </View>
  );
}

function Stage({ n, label, detail, tone, last, action }: { n: number; label: string; detail: string; tone: string; last?: boolean; action?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.l }}>
      <View style={{ alignItems: 'center', width: 22 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: n ? tone : color.paper, borderWidth: 3, borderColor: tone, marginTop: 4 }} />
        {!last ? <View style={{ flex: 1, width: 3, backgroundColor: color.rule }} /> : null}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', paddingBottom: last ? 0 : space.xl, gap: space.m }}>
        <View style={{ flex: 1 }}>
          <T kind="strong">{label}</T>
          <T kind="soft">{detail}</T>
        </View>
        {action ? <Button kind="quiet" label="Voir" icon={<PencilLine size={18} color={color.lea} />} onPress={action} /> : null}
        <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.ink, minWidth: 48, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{n}</Text>
      </View>
    </View>
  );
}
