import React, { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { Camera, Compass, FileUp, Mountain, ScanLine, Shovel, Trash2, TriangleAlert } from 'lucide-react-native';
import { color, font, radius, shadow, space, touch } from '@/theme/tokens';
import { Page, Header } from '@/components/chrome';
import { Button, Choices, FieldLabel, KV, Notice, Section, Stepper, T, TextField, Toggle } from '@/components/ui';
import { PrecisionRings, SampleTape, SlopeRose } from '@/components/field';
import { useActiveMission, useApp } from '@/store/app';
import { useLayout } from '@/theme/layout';
import { SiteMap } from '@/components/sitemap/SiteMap';
import { buildMapData } from '@/components/sitemap/data';
import { useAveragedFix, useHeading, useOnline, useTilt } from '@/services/device';
import { parseGpx, pickTextFile, type GpxWaypoint } from '@/services/exchange';
import { loadKey, saveKey } from '@/data/persist';
import { checkPermit, findDuplicates, missingFields, warnings, type Neighbour } from '@/domain/rules';
import { fmtCoord, toLatLon, toUtm } from '@/domain/geo';
import { COLOURS, LAND_USE, LANDSCAPE, MOISTURE, QUARTZ, REGOLITH, ROCK_TYPES, SOIL_TYPES, labelOf } from '@/domain/codes';
import type { GeoPoint, Outcrop, PointKind, Position, SoilSample } from '@/domain/types';

const EMPTY_SOIL: SoilSample = { sampleNo: '', downSlope: '', weightKg: 2, depthCm: null, colour: '', soilType: '', moist: '', quartz: '', oc: false, sc: false, ox: false, regolith: '', landscape: '', vegetation: '', vegetationDetail: '', termiteria: false };
const EMPTY_OUTCROP: Outcrop = { rockType: '', strike: null, dip: null, nature: '' };

interface Draft {
  id: string;
  kind: PointKind | null;
  reference: string;
  position: Position | null;
  soil: SoilSample;
  outcrop: Outcrop;
  comment: string;
  photos: string[];
  duplicateOf: string | null;
  duplicateReason: string | null;
  scanSource: string | null;
  baseVersion: number;
  editing: boolean;
}

function stepsFor(kind: PointKind | null) {
  return kind === 'affleurement' ? ['Type', 'Position', 'Affleurement', 'Photos', 'Vérifier'] : ['Type', 'Position', 'Prélèvement', 'Sol et paysage', 'Photos', 'Vérifier'];
}

export default function NouvelleFiche() {
  const params = useLocalSearchParams<{ id?: string; type?: PointKind; prefill?: string }>();
  const { user, site, points, settings, upsertPoint, nextReference } = useApp();
  const mission = useActiveMission();
  const existing = params.id ? points.find((p) => p.id === params.id) : undefined;

  const [d, setD] = useState<Draft>(() => {
    if (existing)
      return { id: existing.id, kind: existing.kind, reference: existing.reference, position: existing.position, soil: existing.soil ?? EMPTY_SOIL, outcrop: existing.outcrop ?? EMPTY_OUTCROP, comment: existing.comment, photos: existing.photos, duplicateOf: existing.duplicateOf ?? null, duplicateReason: existing.duplicateReason ?? null, scanSource: existing.scanSource ?? null, baseVersion: existing.version, editing: true };
    const pre = params.prefill ? loadKey<Partial<Draft>>('scanPrefill') : null;
    const saved = !pre ? loadKey<Draft>('draft') : null;
    if (saved && saved.kind) return saved;
    const kind = (pre?.kind ?? params.type ?? null) as PointKind | null;
    const ref = kind ? nextReference(kind) : { reference: '', sampleNo: '' };
    return { id: Crypto.randomUUID(), kind, reference: ref.reference, position: null, comment: '', duplicateOf: null, duplicateReason: null, scanSource: null, baseVersion: 0, editing: false, ...(pre ?? {}), soil: { ...EMPTY_SOIL, sampleNo: ref.sampleNo, ...(pre?.soil ?? {}) }, outcrop: { ...EMPTY_OUTCROP, ...(pre?.outcrop ?? {}) }, photos: [] } as Draft;
  });
  const [step, setStep] = useState(d.kind ? (d.editing ? 2 : 1) : 0);
  const [dupSheet, setDupSheet] = useState<Neighbour[] | null>(null);
  const [reason, setReason] = useState(d.duplicateReason ?? '');
  const [autoNext, setAutoNext] = useState(false);
  const steps = stepsFor(d.kind);

  // keep the draft safe on every change (battery dies, app killed…)
  useEffect(() => {
    if (!d.editing) saveKey('draft', d);
  }, [d]);

  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setSoil = (patch: Partial<SoilSample>) => setD((x) => ({ ...x, soil: { ...x.soil, ...patch } }));
  const setOut = (patch: Partial<Outcrop>) => setD((x) => ({ ...x, outcrop: { ...x.outcrop, ...patch } }));

  const chooseKind = (kind: PointKind) => {
    const ref = nextReference(kind);
    set({ kind, reference: ref.reference, soil: { ...d.soil, sampleNo: ref.sampleNo } });
    setStep(1);
  };

  const permit = d.position ? checkPermit(site, d.position.easting, d.position.northing) : null;
  const dups = useMemo(() => (d.position && d.kind === 'prelevement' ? findDuplicates(points, 'prelevement', site.id, d.position.easting, d.position.northing, settings.duplicateRadius, d.id) : []), [d.position, d.kind, points, site.id, settings.duplicateRadius, d.id]);

  const goNextFromPosition = () => {
    if (!d.position || !permit?.inside) return;
    if (dups.length && !d.duplicateReason) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setDupSheet(dups);
      return;
    }
    setStep(2);
  };

  // a tablet fix accepted on the dial moves on by itself (one tap, not two)
  useEffect(() => {
    if (autoNext && d.position) {
      setAutoNext(false);
      goNextFromPosition();
    }
  }, [autoNext, d.position]);

  const candidate: Partial<GeoPoint> = { kind: d.kind ?? undefined, position: d.position ?? undefined, soil: d.kind === 'prelevement' ? d.soil : undefined, outcrop: d.kind === 'affleurement' ? d.outcrop : undefined };
  const missing = missingFields(candidate);
  const warns = warnings(candidate);

  const save = () => {
    if (!d.kind || !d.position || missing.length) return;
    const now = new Date().toISOString();
    const point: GeoPoint = {
      id: d.id,
      reference: d.reference,
      kind: d.kind,
      missionId: d.kind === 'affleurement' ? (useApp.getState().missions.find((m) => m.type === 'cartographie')?.id ?? mission.id) : mission.id,
      siteId: site.id,
      team: existing?.team ?? user.team,
      geologist: existing?.geologist ?? user.name,
      collectedAt: existing?.collectedAt ?? now,
      position: d.position,
      soil: d.kind === 'prelevement' ? d.soil : undefined,
      outcrop: d.kind === 'affleurement' ? d.outcrop : undefined,
      comment: d.comment,
      photos: d.photos,
      duplicateOf: d.duplicateOf,
      duplicateReason: d.duplicateReason,
      scanSource: d.scanSource,
      // RG10: changing a sent or validated record creates a new version to revalidate
      version: existing ? existing.version + (existing.sync === 'envoyee' ? 1 : 0) : 1,
      sync: 'a_synchroniser',
      validation: 'en_attente',
      supervisorComment: existing?.validation === 'a_corriger' ? existing.supervisorComment : null,
      updatedAt: now,
    };
    upsertPoint(point);
    if (!d.editing) saveKey('draft', null);
    saveKey('scanPrefill', null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.replace(`/fiche/${point.id}?saved=1`);
  };

  const discard = () => {
    saveKey('draft', null);
    router.back();
  };

  const last = steps.length - 1;
  const canNext = step === 1 ? !!d.position && !!permit?.inside : true;

  return (
    <Page
      header={
        <>
          <Header back title={d.editing ? `Modifier ${d.reference}` : d.kind === 'affleurement' ? 'Affleurement' : d.kind === 'prelevement' ? 'Prélèvement' : 'Nouveau point'} subtitle={d.reference ? `${site.name}, ${mission.name}` : undefined} right={!d.editing && d.kind ? <Pressable onPress={discard} accessibilityRole="button" accessibilityLabel="Abandonner ce point" hitSlop={10} style={{ padding: 6 }}><Trash2 size={22} color={color.onNightSoft} /></Pressable> : null} />
          <Stepbar steps={steps} current={step} onJump={(i) => i < step && setStep(i)} />
        </>
      }
    >
      {step === 0 && <StepType onPick={chooseKind} />}

      {step === 1 && <StepPosition draft={d} onPosition={(p, confirm) => { set({ position: p, duplicateOf: null, duplicateReason: null }); if (confirm) setAutoNext(true); }} permit={permit} dups={dups} maxAccuracy={settings.maxAccuracy} dupRadius={settings.duplicateRadius} />}

      {step === 2 && d.kind === 'prelevement' && (
        <>
          <SampleBlock d={d} setSoil={setSoil} bilingual={settings.bilingual} />
        </>
      )}
      {step === 3 && d.kind === 'prelevement' && <SoilBlock d={d} setSoil={setSoil} bilingual={settings.bilingual} />}
      {step === 2 && d.kind === 'affleurement' && <OutcropBlock d={d} setOut={setOut} bilingual={settings.bilingual} />}

      {step === steps.indexOf('Photos') && <PhotoBlock d={d} set={set} />}

      {step === last && step > 0 && <Review d={d} missing={missing} warns={warns} />}

      {step > 0 && (
        <View style={{ flexDirection: 'row', gap: space.m, marginTop: space.s }}>
          <Button kind="secondary" label="Retour" onPress={() => setStep(step - 1)} style={{ flex: 1, paddingHorizontal: space.s }} size="l" />
          {step < last ? (
            <Button label={step === 1 ? 'Valider la position' : 'Continuer'} disabled={!canNext} onPress={() => (step === 1 ? goNextFromPosition() : setStep(step + 1))} style={{ flex: 2 }} size="l" />
          ) : (
            <Button label={missing.length ? `Il manque ${missing.length} champ${missing.length > 1 ? 's' : ''}` : 'Enregistrer la fiche'} disabled={missing.length > 0} onPress={save} style={{ flex: 2 }} size="l" />
          )}
        </View>
      )}

      <DuplicateSheet
        neighbours={dupSheet}
        radius={settings.duplicateRadius}
        reason={reason}
        setReason={setReason}
        onCancel={() => {
          setDupSheet(null);
          set({ position: null });
        }}
        onContinue={() => {
          set({ duplicateOf: dupSheet?.[0]?.point.reference ?? null, duplicateReason: reason.trim() });
          setDupSheet(null);
          setStep(2);
        }}
      />
    </Page>
  );
}

/* ---------- Step bar: the form is a real sequence, so it is numbered ---------- */

function Stepbar({ steps, current, onJump }: { steps: string[]; current: number; onJump: (i: number) => void }) {
  const L = useLayout();
  return (
    <View style={{ backgroundColor: color.paper, paddingHorizontal: L.gutter, paddingTop: space.m, paddingBottom: space.m, borderBottomWidth: 1, borderBottomColor: color.rule }}>
      {L.compact ? (
        <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.inkSoft, marginBottom: 8 }}>
          {current + 1}/{steps.length}  <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.ink }}>{steps[current]}</Text>
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {steps.map((s, i) => {
          const done = i < current;
          const on = i === current;
          return (
            <Pressable key={s} onPress={() => onJump(i)} disabled={!done} accessibilityRole="button" accessibilityLabel={`Étape ${i + 1}, ${s}`} style={{ flex: 1 }}>
              <View style={{ height: 4, backgroundColor: on || done ? color.lea : color.rule, opacity: done ? 0.55 : 1 }} />
              {!L.compact ? (
                <Text style={{ fontFamily: on ? font.bold : font.medium, fontSize: 14, color: on ? color.ink : done ? color.lea : color.inkMute, marginTop: 6 }} numberOfLines={1}>
                  {i + 1}. {s}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ---------- Step 0: what are we recording ---------- */

function StepType({ onPick }: { onPick: (k: PointKind) => void }) {
  return (
    <View style={{ gap: space.l }}>
      <KindTile title="Prélèvement de sol" sheet="Fiche « Géochimie sol »" detail="Échantillon en tranchée : poids, profondeur, couleur, type de sol, paysage." Icon={Shovel} onPress={() => onPick('prelevement')} />
      <KindTile title="Affleurement" sheet="Fiche « Cartographie géologique et structurale »" detail="Roche observée : type de roche, direction et pendage mesurés avec la tablette." Icon={Mountain} onPress={() => onPick('affleurement')} />
      <Pressable onPress={() => router.replace('/scan')} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l, borderRadius: radius.block, borderWidth: 2, borderStyle: 'dashed', borderColor: color.lea, backgroundColor: pressed ? color.leaTint : 'transparent' })}>
        <ScanLine size={30} color={color.lea} />
        <View style={{ flex: 1 }}>
          <T kind="strong">Reprendre une fiche papier</T>
          <T kind="soft">Photographiez la fiche : l’IA remplit les champs, vous vérifiez.</T>
        </View>
      </Pressable>
    </View>
  );
}

function KindTile({ title, sheet, detail, Icon, onPress }: { title: string; sheet: string; detail: string; Icon: any; onPress: () => void }) {
  const L = useLayout();
  const d = L.compact ? 60 : 88;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: L.compact ? space.l : space.xl, padding: L.compact ? space.l : space.xl, borderRadius: radius.sheet, backgroundColor: pressed ? color.leaTint : color.paper, borderWidth: 1, borderColor: pressed ? color.lea : color.rule, minHeight: L.compact ? 0 : 130 })}>
      <View style={{ width: d, height: d, borderRadius: radius.block, backgroundColor: color.leaTint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={d / 2} color={color.lea} strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 18 : 21, color: color.ink }}>{title}</Text>
        <Text style={{ fontFamily: font.semibold, fontSize: 15, color: color.lea }}>{sheet}</Text>
        <Text style={{ fontFamily: font.body, fontSize: L.compact ? 15 : 17, color: color.inkSoft }}>{detail}</Text>
      </View>
    </Pressable>
  );
}

/* ---------- Step 1: position (tablet GPS or LEA's GPS) ---------- */

function StepPosition({ draft, onPosition, permit, dups, maxAccuracy, dupRadius }: { draft: Draft; onPosition: (p: Position, confirm?: boolean) => void; permit: { inside: boolean; distanceToEdge: number } | null; dups: Neighbour[]; maxAccuracy: number; dupRadius: number }) {
  const [mode, setMode] = useState<'tablette' | 'gps_lea'>(draft.position?.source === 'tablette' || !draft.position ? 'tablette' : 'gps_lea');
  const [running, setRunning] = useState(!draft.position);
  const { fix, samples, error } = useAveragedFix(mode === 'tablette' && running);
  const [wpt, setWpt] = useState(draft.position?.wptId ?? '');
  const [e, setE] = useState(draft.position && draft.position.source !== 'tablette' ? fmtCoord(draft.position.easting) : '');
  const [n, setN] = useState(draft.position && draft.position.source !== 'tablette' ? fmtCoord(draft.position.northing) : '');
  const [rl, setRl] = useState(draft.position?.rl != null && draft.position.source !== 'tablette' ? String(Math.round(draft.position.rl)) : '');
  const [gpxList, setGpxList] = useState<GpxWaypoint[] | null>(() => loadKey<GpxWaypoint[]>('gpxWaypoints'));
  const L = useLayout();
  const online = useOnline();
  const site = useApp((st) => st.site);
  const allPoints = useApp((st) => st.points);
  const posMap = useMemo(() => {
    const m = buildMapData({ site, points: allPoints.filter((x) => x.siteId === site.id), planned: [], me: null, next: null, selectedId: 'new', showPlanned: false, showOutcrops: false, base: 'satellite', interactive: false, focus: null });
    if (draft.position) {
      m.points.push({ id: 'new', lat: draft.position.lat, lon: draft.position.lon, kind: 'prelevement', status: 'local', ref: draft.reference });
      m.focus = [draft.position.lat, draft.position.lon];
    }
    return m;
  }, [draft.position, allPoints, site, draft.reference]);

  const useTabletFix = () => {
    if (!fix) return;
    setRunning(false);
    onPosition({ lat: fix.lat, lon: fix.lon, easting: fix.easting, northing: fix.northing, rl: fix.rl, accuracy: fix.accuracy, source: 'tablette', wptId: draft.reference }, true);
  };

  const applyLea = (ee: string, nn: string, rr: string, id: string, source: 'gps_lea' | 'gpx' = 'gps_lea') => {
    const E = parseFloat(ee);
    const N = parseFloat(nn);
    if (!Number.isFinite(E) || !Number.isFinite(N) || ee.length < 6 || nn.length < 6) return;
    const ll = toLatLon(E, N);
    onPosition({ lat: ll.lat, lon: ll.lon, easting: E, northing: N, rl: rr ? parseFloat(rr) : null, accuracy: null, source, wptId: id || undefined });
  };

  const importGpx = async () => {
    const f = await pickTextFile(['application/gpx+xml', 'application/xml', 'text/xml', '*/*']);
    if (!f) return;
    const w = parseGpx(f.text);
    saveKey('gpxWaypoints', w);
    setGpxList(w);
  };

  return (
    <View style={{ gap: space.l }}>
      <Segmented
        value={mode}
        options={[
          { value: 'tablette', label: L.compact ? 'Tablette' : 'GPS de la tablette' },
          { value: 'gps_lea', label: L.compact ? 'GPS Garmin de LEA' : 'GPS de LEA (Garmin)' },
        ]}
        onChange={(v) => setMode(v as any)}
      />

      {mode === 'tablette' ? (
        <Section style={{ alignItems: 'center', gap: space.m, paddingVertical: space.xl }}>
          <PrecisionRings accuracy={fix?.accuracy ?? null} target={maxAccuracy} samples={samples} running={running} size={Math.min(300, L.inner - 40)} />
          {fix ? (
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: L.compact ? space.l : space.xxl, marginTop: space.s }}>
              <Coord label="Easting" value={fmtCoord(fix.easting)} />
              <Coord label="Northing" value={fmtCoord(fix.northing)} />
              <Coord label="RL" value={fix.rl != null ? `${Math.round(fix.rl)} m` : '—'} />
            </View>
          ) : null}
          {error ? <Notice tone="warn" text={error} /> : null}
          <View style={{ flexDirection: 'row', gap: space.m, alignSelf: 'stretch', marginTop: space.s }}>
            {running ? (
              <Button label={fix && fix.accuracy <= maxAccuracy ? 'Valider cette position' : 'Patientez, mesure en cours'} disabled={!fix || fix.accuracy > maxAccuracy * 2} onPress={useTabletFix} style={{ flex: 1 }} size="l" />
            ) : (
              <Button kind="secondary" label="Mesurer à nouveau" onPress={() => setRunning(true)} style={{ flex: 1 }} size="l" />
            )}
          </View>
          <T kind="soft" style={{ textAlign: 'center' }}>
            Restez immobile sur le point. La position se précise à chaque mesure, comme une moyenne au GPS de poche.
          </T>
        </Section>
      ) : (
        <Section style={{ gap: space.l }}>
          <T kind="soft">Recopiez les valeurs affichées par votre GPS (UTM zone 30N), ou importez le fichier GPX du Garmin.</T>
          <View>
            <FieldLabel fr="Identifiant du waypoint" en="GPS WPT ID" />
            <TextField value={wpt} onChangeText={setWpt} placeholder="ex. WPT014" />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
            <View style={{ flex: 1, minWidth: 130 }}>
              <FieldLabel fr="Easting" required />
              <TextField value={e} onChangeText={setE} keyboardType="numeric" placeholder="376061" />
            </View>
            <View style={{ flex: 1, minWidth: 130 }}>
              <FieldLabel fr="Northing" required />
              <TextField value={n} onChangeText={setN} keyboardType="numeric" placeholder="751174" />
            </View>
            <View style={{ width: L.compact ? '100%' : 140 }}>
              <FieldLabel fr="Altitude" en="RL (m)" />
              <TextField value={rl} onChangeText={setRl} keyboardType="numeric" placeholder="230" />
            </View>
          </View>
          <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.m }}>
            <Button label="Utiliser ces coordonnées" onPress={() => applyLea(e, n, rl, wpt)} disabled={e.length < 6 || n.length < 6} style={L.compact ? undefined : { flex: 1 }} />
            <Button kind="secondary" label="Importer un GPX" icon={<FileUp size={20} color={color.lea} />} onPress={importGpx} />
          </View>
          {gpxList ? (
            <View style={{ gap: space.s }}>
              <T kind="label">{gpxList.length} waypoints dans le fichier. Touchez celui de ce point.</T>
              {gpxList.slice(-12).reverse().map((w) => {
                const u = toUtm(w.lat, w.lon);
                return (
                  <Pressable
                    key={w.name + w.lat}
                    onPress={() => {
                      setWpt(w.name);
                      setE(fmtCoord(u.easting));
                      setN(fmtCoord(u.northing));
                      setRl(w.ele != null ? String(Math.round(w.ele)) : '');
                      applyLea(String(u.easting), String(u.northing), w.ele != null ? String(w.ele) : '', w.name, 'gpx');
                    }}
                    style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', padding: space.m, borderRadius: radius.input, backgroundColor: pressed ? color.leaTint : color.ground })}
                  >
                    <T kind="strong">{w.name}</T>
                    <T kind="soft">E {fmtCoord(u.easting)}   N {fmtCoord(u.northing)}</T>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </Section>
      )}

      {draft.position && online ? (
        <View style={[{ height: L.compact ? 200 : 260, borderRadius: radius.sheet, overflow: 'hidden' }, shadow.card]}>
          <SiteMap data={posMap} />
        </View>
      ) : null}

      {draft.position ? (
        <View style={{ gap: space.s }}>
          {permit && !permit.inside ? (
            <Notice tone="warn" text={`Ce point est hors du permis, à ${Math.round(permit.distanceToEdge)} m de la limite. Il ne peut pas être enregistré sur ce site.`} />
          ) : (
            <Notice tone="ok" text={`Dans le permis. E ${fmtCoord(draft.position.easting)}, N ${fmtCoord(draft.position.northing)}${draft.position.accuracy ? `, précision ± ${draft.position.accuracy.toFixed(1).replace('.', ',')} m` : ', position du GPS LEA'}.`} />
          )}
          {dups.length ? <Notice tone="warn" text={`${dups.length} prélèvement${dups.length > 1 ? 's' : ''} déjà fait${dups.length > 1 ? 's' : ''} à moins de ${dupRadius} m : ${dups[0].point.reference} à ${dups[0].distance.toFixed(0)} m.`} /> : null}
          {draft.duplicateReason ? <Notice tone="info" text={`Doublon justifié : ${draft.duplicateReason}`} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function Coord({ label, value }: { label: string; value: string }) {
  const L = useLayout();
  return (
    <View style={{ alignItems: 'center' }}>
      <T kind="label">{label}</T>
      <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 17 : 24, color: color.ink, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

/* ---------- Soil sheet ---------- */

function SampleBlock({ d, setSoil, bilingual }: { d: Draft; setSoil: (p: Partial<SoilSample>) => void; bilingual: boolean }) {
  const heading = useHeading(true);
  const L = useLayout();
  return (
    <>
      <Section style={{ gap: space.l }}>
        <View style={{ flexDirection: 'row', gap: space.l }}>
          <View style={{ flex: 1 }}>
            <FieldLabel fr="Numéro d’échantillon" en="Sample N°" required showEn={bilingual} />
            <TextField value={d.soil.sampleNo} onChangeText={(v) => setSoil({ sampleNo: v.toUpperCase() })} />
          </View>
        </View>
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.l }}>
          <View style={{ flex: L.compact ? undefined : 1 }}>
            <FieldLabel fr="Profondeur" en="Depth (cm)" required showEn={bilingual} />
            <Stepper value={d.soil.depthCm} onChange={(v) => setSoil({ depthCm: v })} step={10} max={300} unit="cm" />
          </View>
          <View style={{ flex: L.compact ? undefined : 1 }}>
            <FieldLabel fr="Poids" en="Weight (kg)" required showEn={bilingual} />
            <Stepper value={d.soil.weightKg} onChange={(v) => setSoil({ weightKg: v })} step={0.5} max={10} decimals={1} unit="kg" />
          </View>
        </View>
      </Section>
      <Section style={{ gap: space.m }}>
        <FieldLabel fr="Sens de la plus forte pente" en="Down slope direction" required showEn={bilingual} />
        <T kind="soft">Touchez la direction vers laquelle l’eau s’écoule.</T>
        <SlopeRose value={d.soil.downSlope} onChange={(v) => setSoil({ downSlope: v })} heading={heading} size={Math.min(280, L.inner - 40)} />
      </Section>
    </>
  );
}

function SoilBlock({ d, setSoil, bilingual }: { d: Draft; setSoil: (p: Partial<SoilSample>) => void; bilingual: boolean }) {
  const L = useLayout();
  return (
    <>
      <Section style={{ gap: space.m }}>
        <FieldLabel fr="Couleur" en="Colour" required showEn={bilingual} />
        <Choices items={COLOURS.items} value={d.soil.colour} onChange={(v) => setSoil({ colour: v })} columns={4} swatches />
      </Section>
      <Section style={{ gap: space.l }}>
        <View>
          <FieldLabel fr="Type de sol" en="Type" required showEn={bilingual} />
          <Choices items={SOIL_TYPES.items} value={d.soil.soilType} onChange={(v) => setSoil({ soilType: v })} columns={3} />
        </View>
        <View>
          <FieldLabel fr="Humidité" en="Moist" required showEn={bilingual} />
          <Choices items={MOISTURE.items} value={d.soil.moist} onChange={(v) => setSoil({ moist: v })} columns={3} />
        </View>
        <View>
          <FieldLabel fr="Quartz" en="Quartz" showEn={bilingual} />
          <Choices items={QUARTZ.items} value={d.soil.quartz} onChange={(v) => setSoil({ quartz: v })} columns={4} />
        </View>
        <View>
          <FieldLabel fr="Géologie" en="O/C, S/C, OX" showEn={bilingual} />
          <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: L.compact ? 0 : space.xl }}>
            <View style={{ flex: L.compact ? undefined : 1 }}><Toggle label="Affleurement" hint="O/C" value={d.soil.oc} onChange={(v) => setSoil({ oc: v })} /></View>
            <View style={{ flex: L.compact ? undefined : 1 }}><Toggle label="Sub-affleurement" hint="S/C" value={d.soil.sc} onChange={(v) => setSoil({ sc: v })} /></View>
            <View style={{ flex: L.compact ? undefined : 1 }}><Toggle label="Oxydes" hint="OX" value={d.soil.ox} onChange={(v) => setSoil({ ox: v })} /></View>
          </View>
        </View>
      </Section>
      <Section style={{ gap: space.l }}>
        <View>
          <FieldLabel fr="Régime du régolithe" en="Regolith regime" showEn={bilingual} />
          <Choices items={REGOLITH.items} value={d.soil.regolith} onChange={(v) => setSoil({ regolith: v })} columns={3} />
        </View>
        <View>
          <FieldLabel fr="Position dans le paysage" en="Landscape location" showEn={bilingual} />
          <Choices items={LANDSCAPE.items} value={d.soil.landscape} onChange={(v) => setSoil({ landscape: v })} columns={4} />
        </View>
        <View>
          <FieldLabel fr="Végétation, occupation du terrain" en="Vegetation" required showEn={bilingual} />
          <Choices items={LAND_USE.items} value={d.soil.vegetation} onChange={(v) => setSoil({ vegetation: v })} columns={4} />
          {d.soil.vegetation === 'CRP' ? <TextField value={d.soil.vegetationDetail} onChangeText={(v) => setSoil({ vegetationDetail: v })} placeholder="Quelle culture ? (cacao, café, hévéa…)" style={{ marginTop: space.s }} /> : null}
        </View>
        <Toggle label="Termitière à proximité" hint="Termiteria" value={d.soil.termiteria} onChange={(v) => setSoil({ termiteria: v })} />
      </Section>
    </>
  );
}

/* ---------- Outcrop sheet: the tablet as compass and clinometer ---------- */

function OutcropBlock({ d, setOut, bilingual }: { d: Draft; setOut: (p: Partial<Outcrop>) => void; bilingual: boolean }) {
  const [measuring, setMeasuring] = useState<null | 'strike' | 'dip'>(null);
  const heading = useHeading(measuring === 'strike');
  const tilt = useTilt(measuring === 'dip');
  const L = useLayout();
  return (
    <>
      <Section style={{ gap: space.m }}>
        <FieldLabel fr="Type de roche" en="Rock Type" required showEn={bilingual} />
        <Choices items={ROCK_TYPES.items} value={d.outcrop.rockType} onChange={(v) => setOut({ rockType: v })} columns={4} />
      </Section>
      <Section style={{ gap: space.l }}>
        <T kind="soft">Posez la tranche de la tablette le long de la structure, puis touchez « Mesurer ». Vous pouvez aussi saisir la valeur lue à la boussole.</T>
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.l }}>
          <Measure title="Direction" en="Strike" unit="°" value={d.outcrop.strike} live={measuring === 'strike' ? heading : null} onChange={(v) => setOut({ strike: v })} onMeasure={() => setMeasuring(measuring === 'strike' ? null : 'strike')} active={measuring === 'strike'} max={359} bilingual={bilingual} />
          <Measure title="Pendage" en="Dip" unit="°" value={d.outcrop.dip} live={measuring === 'dip' ? tilt : null} onChange={(v) => setOut({ dip: v })} onMeasure={() => setMeasuring(measuring === 'dip' ? null : 'dip')} active={measuring === 'dip'} max={90} bilingual={bilingual} />
        </View>
      </Section>
      <Section style={{ gap: space.m }}>
        <FieldLabel fr="Nature, observations" en="Nature" showEn={bilingual} />
        <TextField value={d.outcrop.nature} onChangeText={(v) => setOut({ nature: v })} multiline placeholder="Texture, altération, minéralisation visible…" />
      </Section>
    </>
  );
}

function Measure({ title, en, unit, value, live, onChange, onMeasure, active, max, bilingual }: { title: string; en: string; unit: string; value: number | null; live: number | null; onChange: (v: number | null) => void; onMeasure: () => void; active: boolean; max: number; bilingual: boolean }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 0, gap: space.s }}>
      <FieldLabel fr={title} en={en} showEn={bilingual} />
      <Stepper value={value} onChange={onChange} step={1} max={max} unit={unit} />
      <Button
        kind={active ? 'blue' : 'secondary'}
        icon={<Compass size={20} color={active ? color.paper : color.lea} />}
        label={active ? (live != null ? `Garder ${Math.round(live)}°` : 'Lecture du capteur…') : 'Mesurer avec la tablette'}
        onPress={() => {
          if (active && live != null) onChange(Math.round(live) % (max + 1));
          onMeasure();
        }}
      />
    </View>
  );
}

/* ---------- Photos & comment ---------- */

function PhotoBlock({ d, set }: { d: Draft; set: (p: Partial<Draft>) => void }) {
  const take = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const r = await ImagePicker.launchCameraAsync({ quality: 0.6, exif: false });
    if (!r.canceled && r.assets[0]) set({ photos: [...d.photos, r.assets[0].uri].slice(0, 3) });
  };
  const L = useLayout();
  const ph = Math.min(180, Math.floor((L.inner - 2 * space.l - 2 * space.m) / 3));
  return (
    <>
      <Section style={{ gap: space.m }}>
        <FieldLabel fr="Photos du point" en="1 à 3 photos" />
        <View style={{ flexDirection: 'row', gap: space.m }}>
          {d.photos.map((u, i) => (
            <Pressable key={u} onLongPress={() => set({ photos: d.photos.filter((_, j) => j !== i) })} accessibilityLabel={`Photo ${i + 1}, appui long pour retirer`}>
              <Image source={{ uri: u }} style={{ width: ph, height: ph, borderRadius: radius.block, backgroundColor: color.rule }} />
            </Pressable>
          ))}
          {d.photos.length < 3 ? (
            <Pressable onPress={take} accessibilityRole="button" accessibilityLabel="Prendre une photo" style={({ pressed }) => ({ width: ph, height: ph, borderRadius: radius.block, borderWidth: 2, borderStyle: 'dashed', borderColor: color.lea, alignItems: 'center', justifyContent: 'center', gap: space.s, backgroundColor: pressed ? color.leaTint : color.paper })}>
              <Camera size={L.compact ? 28 : 40} color={color.lea} />
              <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 13 : 17, color: color.lea }}>Photographier</Text>
            </Pressable>
          ) : null}
        </View>
        <T kind="soft">Photographiez la tranchée ou l’affleurement avec le marteau pour l’échelle. Appui long sur une photo pour la retirer.</T>
      </Section>
      <Section style={{ gap: space.m }}>
        <FieldLabel fr="Commentaire" en="Comments" />
        <TextField value={d.comment} onChangeText={(v) => set({ comment: v })} multiline placeholder="Tout ce qui aidera le superviseur à comprendre ce point" />
      </Section>
    </>
  );
}

/* ---------- Review: the record, as it will look on LEA's sheet ---------- */

function Review({ d, missing, warns }: { d: Draft; missing: string[]; warns: string[] }) {
  const p = d.position;
  return (
    <View style={{ gap: space.l }}>
      <Section style={{ gap: space.l }}>
        <SampleTape reference={d.reference} sub={d.kind === 'prelevement' ? `Échantillon ${d.soil.sampleNo}` : 'Affleurement'} size="l" />
        <T kind="soft">Écrivez cette référence sur le sachet ou la fiche papier.</T>
      </Section>
      {missing.length ? <Notice tone="warn" text={`À compléter : ${missing.join(', ')}.`} /> : null}
      {warns.map((w) => <Notice key={w} tone="info" text={`À vérifier : ${w}.`} />)}
      <Section>
        <KV k="Position" en="Easting / Northing" v={p ? `${fmtCoord(p.easting)}  /  ${fmtCoord(p.northing)}` : '—'} strong />
        <KV k="Altitude" en="RL (m)" v={p?.rl != null ? `${Math.round(p.rl)} m` : '—'} />
        <KV k="Source GPS" v={p ? (p.source === 'tablette' ? `Tablette, ± ${p.accuracy?.toFixed(1).replace('.', ',')} m` : p.source === 'gpx' ? `GPX Garmin, ${p.wptId ?? ''}` : `GPS LEA, ${p.wptId ?? 'saisi'}`) : '—'} />
        {d.kind === 'prelevement' ? (
          <>
            <KV k="Sens de la pente" en="Down slope direction" v={d.soil.downSlope || '—'} />
            <KV k="Profondeur, poids" en="Depth, Weight" v={`${d.soil.depthCm ?? '—'} cm, ${d.soil.weightKg ?? '—'} kg`} />
            <KV k="Couleur" en="Colour" v={d.soil.colour ? `${d.soil.colour}, ${labelOf(COLOURS, d.soil.colour)}` : '—'} />
            <KV k="Type, humidité, quartz" v={[d.soil.soilType, d.soil.moist, d.soil.quartz].filter(Boolean).join(', ') || '—'} />
            <KV k="Géologie" en="O/C, S/C, OX" v={[d.soil.oc && 'O/C', d.soil.sc && 'S/C', d.soil.ox && 'OX'].filter(Boolean).join(', ') || 'Rien de noté'} />
            <KV k="Régolithe, paysage" v={[d.soil.regolith, d.soil.landscape].filter(Boolean).join(', ') || '—'} />
            <KV k="Végétation" en="Vegetation" v={d.soil.vegetation ? `${d.soil.vegetation}, ${labelOf(LAND_USE, d.soil.vegetation)}${d.soil.vegetationDetail ? ` (${d.soil.vegetationDetail})` : ''}` : '—'} />
            <KV k="Termitière" v={d.soil.termiteria ? 'Oui' : 'Non'} />
          </>
        ) : (
          <>
            <KV k="Type de roche" en="Rock Type" v={d.outcrop.rockType ? labelOf(ROCK_TYPES, d.outcrop.rockType) : '—'} />
            <KV k="Direction, pendage" en="Strike, Dip" v={`${d.outcrop.strike ?? '—'}°, ${d.outcrop.dip ?? '—'}°`} />
            <KV k="Nature" v={d.outcrop.nature || '—'} />
          </>
        )}
        <KV k="Photos" v={`${d.photos.length}`} />
        <KV k="Commentaire" v={d.comment || '—'} />
      </Section>
    </View>
  );
}

/* ---------- Duplicate alert (RG7) ---------- */

function DuplicateSheet({ neighbours, radius: rad, reason, setReason, onCancel, onContinue }: { neighbours: Neighbour[] | null; radius: number; reason: string; setReason: (v: string) => void; onCancel: () => void; onContinue: () => void }) {
  return (
    <Modal visible={!!neighbours} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: color.paper, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: space.xl, gap: space.l, borderTopWidth: 5, borderTopColor: color.laterite }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <TriangleAlert size={34} color={color.laterite} />
            <Text style={{ fontFamily: font.bold, fontSize: 20, color: color.ink, flex: 1 }}>Ce point a déjà été prélevé</Text>
          </View>
          <T>
            {neighbours?.length === 1 ? 'Un prélèvement existe' : `${neighbours?.length} prélèvements existent`} à moins de {rad} m d’ici. Prélever à nouveau coûtera une analyse de laboratoire en plus.
          </T>
          <ScrollView style={{ maxHeight: 220 }}>
            {neighbours?.map((nb) => (
              <View key={nb.point.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.m, borderBottomWidth: 1, borderBottomColor: color.rule, gap: space.l }}>
                <SampleTape reference={nb.point.reference} />
                <View style={{ flex: 1 }}>
                  <T kind="strong">à {nb.distance.toFixed(0)} m</T>
                  <T kind="soft">
                    {nb.point.geologist}, {new Date(nb.point.collectedAt).toLocaleDateString('fr-FR')}
                  </T>
                </View>
              </View>
            ))}
          </ScrollView>
          <View>
            <FieldLabel fr="Si vous prélevez quand même, dites pourquoi" required />
            <TextField value={reason} onChangeText={setReason} placeholder="ex. contrôle demandé par le superviseur, échantillon précédent perdu" />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
            <Button kind="primary" label="Annuler ce point" onPress={onCancel} style={{ flexGrow: 1, minWidth: 220 }} size="l" />
            <Button kind="secondary" label="Prélever quand même" disabled={reason.trim().length < 5} onPress={onContinue} style={{ flexGrow: 1, minWidth: 220 }} size="l" />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ---------- small pieces ---------- */

function Segmented({ value, options, onChange }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: color.paper, borderRadius: radius.block, borderWidth: 2, borderColor: color.lea, padding: 3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, minHeight: touch.min, borderRadius: radius.input, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.lea : 'transparent' }}>
            <Text style={{ fontFamily: font.bold, fontSize: 16, color: on ? color.paper : color.lea, textAlign: 'center' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
