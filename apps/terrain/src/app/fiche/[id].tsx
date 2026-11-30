import React, { useMemo, useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, Lock, PencilLine, ScanLine, Trash2 } from 'lucide-react-native';
import { color, font, radius, shadow, space } from '@/theme/tokens';
import { Header, Page } from '@/components/chrome';
import { Button, KV, Notice, Section, T } from '@/components/ui';
import { SampleTape, StatusTag } from '@/components/field';
import { useApp } from '@/store/app';
import { SiteMap } from '@/components/sitemap/SiteMap';
import { buildMapData } from '@/components/sitemap/data';
import { useOnline } from '@/services/device';
import { useLayout } from '@/theme/layout';
import { isLocked } from '@/domain/rules';
import { fmtCoord } from '@/domain/geo';
import { COLOURS, LAND_USE, LANDSCAPE, MOISTURE, QUARTZ, REGOLITH, ROCK_TYPES, SOIL_TYPES, labelOf } from '@/domain/codes';
import type { AuditEntry } from '@/domain/types';

const ACTION_FR: Record<AuditEntry['action'], string> = {
  creation: 'Fiche créée',
  modification: 'Fiche modifiée',
  suppression: 'Fiche supprimée',
  synchronisation: 'Envoyée au siège',
  validation: 'Décision du superviseur',
};

export default function FicheDetail() {
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const point = useApp((s) => s.points.find((p) => p.id === id));
  const audit = useApp((s) => s.audit);
  const deletePoint = useApp((s) => s.deletePoint);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const L = useLayout();
  const online = useOnline();
  const site = useApp((st) => st.site);
  const allPoints = useApp((st) => st.points);
  const sitePoints = useMemo(() => allPoints.filter((x) => x.siteId === site.id), [allPoints, site.id]);
  const history = useMemo(() => audit.filter((a) => a.pointId === id).sort((a, b) => b.at.localeCompare(a.at)), [audit, id]);

  if (!point) {
    return (
      <Page header={<Header back title="Fiche introuvable" />}>
        <T>Cette fiche n’existe plus sur la tablette. Elle a peut-être été supprimée avant l’envoi.</T>
        <Button label="Revenir à l’accueil" onPress={() => router.replace('/accueil')} />
      </Page>
    );
  }

  const locked = isLocked(point);
  const neverSent = point.sync !== 'envoyee' && point.version === 1;
  const p = point.position;
  const s = point.soil;
  const o = point.outcrop;
  const mapData = buildMapData({ site, points: sitePoints, planned: [], me: null, next: null, selectedId: point.id, showPlanned: false, showOutcrops: true, base: 'satellite', interactive: false, focus: point });
  const code = (list: { items: { code: string; fr: string }[] }, v?: string) => (v ? `${v}, ${labelOf(list as any, v)}` : '—');

  return (
    <Page header={<Header back title={point.kind === 'prelevement' ? 'Prélèvement de sol' : 'Affleurement'} subtitle={`${point.geologist}, équipe ${point.team}, version ${point.version}`} />}>
      {saved ? <Notice tone="ok" text="Fiche enregistrée sur la tablette. Elle partira au siège à la prochaine synchronisation." /> : null}

      {/* Where it is: satellite view centred on the record */}
      {online ? (
        <View style={[{ height: L.compact ? 200 : 260, borderRadius: radius.sheet, overflow: 'hidden' }, shadow.card]}>
          <SiteMap data={mapData} />
        </View>
      ) : null}

      {/* Identity of the record */}
      <Section style={{ gap: space.l }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.m }}>
          <SampleTape reference={point.reference} sub={point.kind === 'prelevement' ? `Échantillon ${s?.sampleNo ?? ''}` : 'Sampling ID'} size={L.compact ? 'm' : 'l'} />
          <StatusTag point={point} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: L.compact ? space.xl : space.xxl, rowGap: space.s }}>
          <Big label="Easting" value={fmtCoord(p.easting)} />
          <Big label="Northing" value={fmtCoord(p.northing)} />
          <Big label="RL" value={p.rl != null ? `${Math.round(p.rl)} m` : '—'} />
        </View>
        <T kind="soft">
          {new Date(point.collectedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}.{' '}
          {p.source === 'tablette' ? `GPS de la tablette, précision ± ${p.accuracy?.toFixed(1).replace('.', ',')} m.` : p.source === 'gpx' ? `GPS LEA, importé du GPX (${p.wptId}).` : `GPS LEA, saisi à la main${p.wptId ? ` (${p.wptId})` : ''}.`}
        </T>
      </Section>

      {/* What the supervisor said */}
      {point.validation === 'a_corriger' ? (
        <View style={{ backgroundColor: color.lateriteTint, borderRadius: radius.sheet, padding: L.compact ? space.l : space.xl, gap: space.m, borderLeftWidth: 5, borderLeftColor: color.laterite }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <PencilLine size={26} color={color.laterite} />
            <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 16 : 19, color: color.ink, flex: 1 }}>Le superviseur demande une correction</Text>
          </View>
          <Text style={{ fontFamily: font.medium, fontSize: L.compact ? 17 : 19, color: color.ink, lineHeight: 26 }}>« {point.supervisorComment} »</Text>
          <Button label="Corriger la fiche" onPress={() => router.push(`/fiche/nouvelle?id=${point.id}`)} size="l" />
        </View>
      ) : null}

      {locked ? (
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.l, alignItems: L.compact ? 'stretch' : 'center', backgroundColor: color.forestTint, borderRadius: radius.sheet, padding: L.compact ? space.l : space.xl, borderLeftWidth: 4, borderLeftColor: color.forest }}>
          <Lock size={30} color={color.forest} />
          <View style={{ flex: 1, gap: 4 }}>
            <T kind="strong">Validée par le superviseur, la fiche est verrouillée.</T>
            <T kind="soft">Pour changer une valeur, créez une nouvelle version. L’ancienne reste dans l’historique et la nouvelle repart en validation.</T>
          </View>
          <Button kind="secondary" label="Nouvelle version" onPress={() => router.push(`/fiche/nouvelle?id=${point.id}`)} />
        </View>
      ) : null}

      {point.duplicateReason ? <Notice tone="info" text={`Prélevé près de ${point.duplicateOf} (moins de 20 m). Raison donnée : ${point.duplicateReason}`} /> : null}

      {/* The sheet itself, in LEA's column order */}
      <Section>
        {point.kind === 'prelevement' && s ? (
          <>
            <KV k="Sens de la plus forte pente" en="Down slope direction" v={s.downSlope || '—'} />
            <KV k="Poids" en="Weight (kg)" v={s.weightKg != null ? `${s.weightKg} kg` : '—'} />
            <KV k="Profondeur" en="Depth (cm)" v={s.depthCm != null ? `${s.depthCm} cm` : '—'} />
            <KV k="Couleur" en="Colour" v={<ColourValue code={s.colour} />} />
            <KV k="Type de sol" en="Type" v={code(SOIL_TYPES, s.soilType)} />
            <KV k="Humidité" en="Moist" v={code(MOISTURE, s.moist)} />
            <KV k="Quartz" v={code(QUARTZ, s.quartz)} />
            <KV k="Géologie" en="O/C, S/C, OX" v={[s.oc && 'Affleurement', s.sc && 'Sub-affleurement', s.ox && 'Oxydes'].filter(Boolean).join(', ') || 'Rien de noté'} />
            <KV k="Régime du régolithe" en="Regolith regime" v={code(REGOLITH, s.regolith)} />
            <KV k="Position dans le paysage" en="Landscape location" v={code(LANDSCAPE, s.landscape)} />
            <KV k="Végétation" en="Vegetation" v={s.vegetation ? `${code(LAND_USE, s.vegetation)}${s.vegetationDetail ? ` (${s.vegetationDetail})` : ''}` : '—'} />
            <KV k="Termitière" en="Termiteria" v={s.termiteria ? 'Oui' : 'Non'} />
          </>
        ) : o ? (
          <>
            <KV k="Type de roche" en="Rock Type" v={code(ROCK_TYPES, o.rockType)} />
            <KV k="Direction" en="Strike" v={o.strike != null ? `${o.strike}°` : '—'} />
            <KV k="Pendage" en="Dip" v={o.dip != null ? `${o.dip}°` : '—'} />
            <KV k="Nature" v={o.nature || '—'} />
          </>
        ) : null}
        <KV k="Commentaire" en="Comments" v={point.comment || '—'} />
      </Section>

      {point.photos.length || point.scanSource ? (
        <Section style={{ gap: space.m }}>
          <T kind="heading">Photos</T>
          <View style={{ flexDirection: 'row', gap: space.m, flexWrap: 'wrap' }}>
            {point.photos.map((u) => (
              <Image key={u} source={{ uri: u }} style={{ width: L.compact ? 140 : 200, height: L.compact ? 140 : 200, borderRadius: radius.block, backgroundColor: color.rule }} />
            ))}
            {point.scanSource ? (
              <View style={{ gap: 6 }}>
                <Image source={{ uri: point.scanSource }} style={{ width: L.compact ? 140 : 200, height: L.compact ? 140 : 200, borderRadius: radius.block, backgroundColor: color.rule }} />
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <ScanLine size={16} color={color.lea} />
                  <T kind="soft">Fiche papier d’origine</T>
                </View>
              </View>
            ) : null}
          </View>
        </Section>
      ) : null}

      {/* Audit trail (RG13) */}
      <Section style={{ gap: space.m }}>
        <T kind="heading">Historique</T>
        {history.length === 0 ? <T kind="soft">Fiche reçue avec les données de démonstration, sans historique sur cette tablette.</T> : null}
        {history.map((h, i) => (
          <View key={h.id} style={{ flexDirection: 'row', gap: space.l }}>
            <View style={{ alignItems: 'center', width: 18 }}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i === 0 ? color.ink : color.paper, borderWidth: 2, borderColor: color.ink, marginTop: 5 }} />
              {i < history.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: color.rule }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: space.l }}>
              <T kind="strong">{ACTION_FR[h.action]}</T>
              <T kind="soft">
                {new Date(h.at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}, tablette {h.device}
              </T>
              {h.action === 'modification' && h.before && h.after ? <Diff before={h.before} after={h.after} /> : null}
            </View>
          </View>
        ))}
      </Section>

      <View style={{ flexDirection: 'row', gap: space.m }}>
        {!locked && point.validation !== 'a_corriger' ? <Button kind="secondary" label="Modifier" icon={<PencilLine size={20} color={color.ink} />} onPress={() => router.push(`/fiche/nouvelle?id=${point.id}`)} style={{ flex: 1 }} size="l" /> : null}
        {neverSent ? <Button kind="danger" label="Supprimer" icon={<Trash2 size={20} color={color.laterite} />} onPress={() => setConfirmDelete(true)} style={{ flex: 1 }} size="l" /> : null}
      </View>

      <Modal visible={confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: space.huge }}>
          <View style={{ backgroundColor: color.paper, borderRadius: radius.sheet, padding: space.xxl, gap: space.l, width: '100%', maxWidth: 560 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.ink }}>Supprimer {point.reference} ?</Text>
            <T>La fiche n’a jamais été envoyée au siège : elle disparaîtra de la tablette. La suppression reste notée dans le journal.</T>
            <View style={{ flexDirection: 'row', gap: space.m }}>
              <Button kind="secondary" label="Garder la fiche" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
              <Button
                kind="danger"
                label="Supprimer"
                onPress={() => {
                  deletePoint(point.id);
                  setConfirmDelete(false);
                  router.replace('/fiches');
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  const L = useLayout();
  const online = useOnline();
  const site = useApp((st) => st.site);
  const allPoints = useApp((st) => st.points);
  const sitePoints = useMemo(() => allPoints.filter((x) => x.siteId === site.id), [allPoints, site.id]);
  return (
    <View>
      <T kind="label">{label}</T>
      <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 22 : 28, color: color.ink, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

function ColourValue({ code }: { code: string }) {
  const c = COLOURS.items.find((x) => x.code === code);
  if (!c) return <T>—</T>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
      <View style={{ width: 22, height: 22, borderRadius: 4, backgroundColor: c.swatch, borderWidth: 1, borderColor: color.ruleStrong }} />
      <T kind="strong">
        {c.code}, {c.fr}
      </T>
    </View>
  );
}

/** Shows which values changed between two versions, in plain words. */
function Diff({ before, after }: { before: string; after: string }) {
  try {
    const a = JSON.parse(before);
    const b = JSON.parse(after);
    const changes: string[] = [];
    const cmp = (label: string, x: unknown, y: unknown) => {
      if (JSON.stringify(x) !== JSON.stringify(y)) changes.push(`${label} : ${fmt(x)} devient ${fmt(y)}`);
    };
    cmp('Easting', Math.round(a.position?.easting), Math.round(b.position?.easting));
    cmp('Northing', Math.round(a.position?.northing), Math.round(b.position?.northing));
    for (const k of ['depthCm', 'weightKg', 'colour', 'soilType', 'moist', 'downSlope', 'vegetation'] as const) cmp(SOIL_LABEL[k], a.soil?.[k], b.soil?.[k]);
    for (const k of ['rockType', 'strike', 'dip'] as const) cmp(OUT_LABEL[k], a.outcrop?.[k], b.outcrop?.[k]);
    cmp('Commentaire', a.comment, b.comment);
    if (!changes.length) return null;
    return (
      <View style={{ marginTop: 6, gap: 2 }}>
        {changes.slice(0, 5).map((c) => (
          <View key={c} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <CircleCheck size={14} color={color.lea} />
            <T kind="soft">{c}</T>
          </View>
        ))}
      </View>
    );
  } catch {
    return null;
  }
}
const fmt = (x: unknown) => (x === undefined || x === null || x === '' ? 'vide' : String(x));
const SOIL_LABEL = { depthCm: 'Profondeur', weightKg: 'Poids', colour: 'Couleur', soilType: 'Type de sol', moist: 'Humidité', downSlope: 'Pente', vegetation: 'Végétation' };
const OUT_LABEL = { rockType: 'Roche', strike: 'Direction', dip: 'Pendage' };
