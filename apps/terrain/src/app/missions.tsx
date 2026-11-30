import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Check, Download } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import { Header, Page } from '@/components/chrome';
import { Button, Notice, Section, T } from '@/components/ui';
import { useApp } from '@/store/app';
import { useOnline } from '@/services/device';
import { ALL_LISTS } from '@/domain/codes';
import type { Mission } from '@/domain/types';

export default function Missions() {
  const { missions, activeMissionId, setActiveMission, site, points, missionReady, prepareMission, settings } = useApp();
  const online = useOnline();
  const [preparing, setPreparing] = useState(false);

  const progress = (m: Mission) => {
    if (!m.planned.length) return { done: points.filter((p) => p.missionId === m.id).length, total: null as number | null };
    const soil = points.filter((p) => p.kind === 'prelevement');
    const done = m.planned.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < settings.duplicateRadius)).length;
    return { done, total: m.planned.length };
  };

  const prepare = async () => {
    setPreparing(true);
    await prepareMission();
    setPreparing(false);
  };

  const pkg = [
    `Limites du permis ${site.name}, zone décapée et bas-fond`,
    `Grille prévue : ${missions.find((m) => m.id === activeMissionId)?.planned.length ?? 0} points`,
    `${points.length} fiches déjà faites par les équipes, pour l’alerte doublon`,
    `${ALL_LISTS.length} listes de codes de la fiche`,
  ];

  return (
    <Page header={<Header back title="Missions" subtitle={`${site.name}, ${site.permitNo}`} />}>
      {missions.map((m) => {
        const on = m.id === activeMissionId;
        const pr = progress(m);
        return (
          <Pressable
            key={m.id}
            onPress={() => {
              setActiveMission(m.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={{ backgroundColor: color.paper, borderRadius: radius.sheet, padding: space.xl, gap: space.m, borderWidth: on ? 2 : 0, borderColor: color.lea, borderLeftWidth: 4, borderLeftColor: on ? color.lea : color.rule }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: on ? color.lea : color.ruleStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.lea : color.paper }}>{on ? <Check size={18} color={color.paper} strokeWidth={3} /> : null}</View>
              <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.ink, flex: 1 }}>{m.name}</Text>
              <T kind="soft">Équipe {m.team}</T>
            </View>
            <T>
              {m.type === 'geochimie' ? `Prélèvements de sol sur une grille de ${m.gridSpacing} m` : 'Relevé des affleurements, direction et pendage'}, du {fmtDay(m.start)} au {fmtDay(m.end)}.
            </T>
            {pr.total ? (
              <View style={{ gap: 6 }}>
                <View style={{ height: 12, borderRadius: 6, backgroundColor: color.ground, overflow: 'hidden' }}>
                  <View style={{ width: `${(pr.done / pr.total) * 100}%`, height: '100%', backgroundColor: color.lea }} />
                </View>
                <T kind="soft">
                  {pr.done} points faits sur {pr.total}, il en reste {pr.total - pr.done}.
                </T>
              </View>
            ) : (
              <T kind="soft">{pr.done} affleurements relevés.</T>
            )}
          </Pressable>
        );
      })}

      <Section style={{ gap: space.l }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Download size={26} color={color.lea} />
          <T kind="heading">Avant de partir sur le terrain</T>
        </View>
        <T>Téléchargez la mission au bureau ou au camp, tant qu’il y a du réseau. Ensuite tout marche sans connexion pendant des jours.</T>
        <View style={{ gap: space.s }}>
          {pkg.map((l) => (
            <View key={l} style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
              <Check size={20} color={missionReady ? color.forest : color.ruleStrong} strokeWidth={3} />
              <T>{l}</T>
            </View>
          ))}
        </View>
        {missionReady ? (
          <Notice tone="ok" text="Mission prête pour le hors ligne sur cette tablette." />
        ) : (
          <Button label={preparing ? 'Téléchargement de la mission' : 'Télécharger la mission'} loading={preparing} disabled={preparing || !online} onPress={prepare} size="l" />
        )}
        {!online && !missionReady ? <Notice tone="warn" text="Pas de réseau. Téléchargez la mission au camp avant de partir." /> : null}
      </Section>

      <Button kind="secondary" label="Retour à l’accueil" onPress={() => router.navigate('/accueil')} />
    </Page>
  );
}

const fmtDay = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
