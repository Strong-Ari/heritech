import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { FileDown, FileUp } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import { Header, Page } from '@/components/chrome';
import { Button, Notice, Section, T } from '@/components/ui';
import { useActiveMission, useApp } from '@/store/app';
import { useLayout } from '@/theme/layout';
import { geojson, gpx, kml, leapfrog, outcropCsv, parseCsv, parseGpx, pickTextFile, shareText, soilCsv, soilRowsToPoints } from '@/services/exchange';
import type { GeoPoint } from '@/domain/types';
import { saveKey } from '@/data/persist';

type Scope = 'tout' | 'validees' | 'miennes';

export default function Echanges() {
  const { points, site, user, upsertPoint } = useApp();
  const mission = useActiveMission();
  const [scope, setScope] = useState<Scope>('tout');
  const L = useLayout();
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn' | 'info'; text: string } | null>(null);
  const [preview, setPreview] = useState<{ name: string; points: GeoPoint[]; errors: string[] } | null>(null);

  const chosen = points.filter((p) => p.siteId === site.id && (scope === 'tout' || (scope === 'validees' ? p.validation === 'validee' : p.geologist === user.name)));
  const nSoil = chosen.filter((p) => p.kind === 'prelevement').length;
  const nOut = chosen.length - nSoil;
  const stamp = `${site.zoneCode}-${new Date().toISOString().slice(0, 10)}`;

  const run = async (fn: () => Promise<void>, what: string) => {
    try {
      await fn();
      setMsg({ tone: 'ok', text: `${what} prêt.` });
    } catch (e: any) {
      setMsg({ tone: 'warn', text: e?.message ?? 'L’export a échoué.' });
    }
  };

  const exports = [
    { title: 'Tableur de la fiche Géochimie sol', who: 'Excel, Surfer, MapInfo', detail: `${nSoil} lignes, colonnes dans l’ordre de la fiche papier de LEA, coordonnées UTM 30N.`, ext: 'CSV', disabled: !nSoil, go: () => run(() => shareText(`geochimie-sol-${stamp}.csv`, soilCsv(chosen), 'text/csv'), 'Le tableur') },
    { title: 'Tableur de la fiche Cartographie', who: 'Excel, Surfer, MapInfo', detail: `${nOut} affleurements avec direction et pendage.`, ext: 'CSV', disabled: !nOut, go: () => run(() => shareText(`cartographie-${stamp}.csv`, outcropCsv(chosen), 'text/csv'), 'Le tableur') },
    { title: 'Waypoints pour le GPS', who: 'Garmin, BaseCamp, MapSource', detail: `${chosen.length} waypoints nommés comme sur le terrain, pour retrouver les points.`, ext: 'GPX', disabled: !chosen.length, go: () => run(() => shareText(`waypoints-${stamp}.gpx`, gpx(chosen), 'application/gpx+xml'), 'Le fichier GPX') },
    { title: 'Couche pour SIG', who: 'QGIS, ArcGIS, MapInfo', detail: 'Points et limite du permis, avec tous les attributs des fiches.', ext: 'GeoJSON', disabled: !chosen.length, go: () => run(() => shareText(`heritech-${stamp}.geojson`, geojson(chosen, site), 'application/geo+json'), 'La couche') },
    { title: 'Vue dans Google Earth', who: 'Google Earth', detail: 'Pour montrer les points en réunion ou aux communautés.', ext: 'KML', disabled: !chosen.length, go: () => run(() => shareText(`heritech-${stamp}.kml`, kml(chosen), 'application/vnd.google-earth.kml+xml'), 'Le fichier KML') },
    {
      title: 'Modèle 3D du sous-sol',
      who: 'Leapfrog Geo',
      detail: 'Chaque fosse devient un sondage court : collar, survey et intervalles, trois fichiers.',
      ext: 'CSV ×3',
      disabled: !nSoil,
      go: () =>
        run(async () => {
          const l = leapfrog(chosen);
          await shareText(`leapfrog-collar-${stamp}.csv`, l.collar, 'text/csv');
          await shareText(`leapfrog-survey-${stamp}.csv`, l.survey, 'text/csv');
          await shareText(`leapfrog-interval-${stamp}.csv`, l.interval, 'text/csv');
        }, 'Les trois fichiers Leapfrog'),
    },
  ];

  const importCsv = async () => {
    setMsg(null);
    const f = await pickTextFile(['text/csv', 'text/comma-separated-values', 'text/plain', '*/*']);
    if (!f) return;
    const rows = parseCsv(f.text);
    if (rows.length < 2) return setMsg({ tone: 'warn', text: 'Le fichier ne contient aucune ligne de données.' });
    const r = soilRowsToPoints(rows, { site, mission, geologist: user.name, team: user.team });
    const known = new Set(points.map((p) => p.reference));
    setPreview({ name: f.name, points: r.points.filter((p) => !known.has(p.reference)), errors: [...r.errors, ...r.points.filter((p) => known.has(p.reference)).map((p) => `${p.reference} existe déjà, ligne ignorée`)] });
  };

  const importGpx = async () => {
    setMsg(null);
    const f = await pickTextFile(['application/gpx+xml', 'application/xml', 'text/xml', '*/*']);
    if (!f) return;
    const w = parseGpx(f.text);
    if (w.length) saveKey('gpxWaypoints', w);
    setMsg(w.length ? { tone: 'ok', text: `${w.length} waypoints lus dans ${f.name}. Ils sont proposés à l’étape Position de chaque nouvelle fiche, onglet « GPS de LEA ».` } : { tone: 'warn', text: 'Aucun waypoint trouvé. Exportez le fichier depuis BaseCamp au format GPX.' });
  };

  return (
    <Page header={<Header back title="Échanges" subtitle="Avec les outils que LEA utilise déjà" />}>
      <Section style={{ gap: space.m }}>
        <T kind="heading">Quelles fiches exporter ?</T>
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.s }}>
          {(
            [
              ['tout', `Tout le site (${points.filter((p) => p.siteId === site.id).length})`],
              ['validees', 'Validées seulement'],
              ['miennes', 'Mes fiches'],
            ] as const
          ).map(([k, l]) => (
            <Button key={k} kind={scope === k ? 'blue' : 'secondary'} label={l} onPress={() => setScope(k)} style={L.compact ? undefined : { flex: 1 }} />
          ))}
        </View>
      </Section>

      {msg ? <Notice tone={msg.tone} text={msg.text} /> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: L.compact ? space.m : space.l }}>
        {exports.map((x) => (
          <View key={x.title} style={{ width: L.compact ? '100%' : '48.6%', backgroundColor: color.paper, borderRadius: radius.sheet, padding: L.compact ? space.l : space.xl, gap: space.s, opacity: x.disabled ? 0.55 : 1, borderWidth: 1, borderColor: color.rule }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.lea }}>{x.who}</Text>
              <View style={{ borderWidth: 1, borderColor: color.ruleStrong, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.input }}>
                <Text style={{ fontFamily: font.bold, fontSize: 12, color: color.inkSoft }}>{x.ext}</Text>
              </View>
            </View>
            <Text style={{ fontFamily: font.bold, fontSize: L.compact ? 17 : 19, color: color.ink }}>{x.title}</Text>
            <T kind="soft" style={{ flex: 1 }}>
              {x.detail}
            </T>
            <Button kind="secondary" label="Exporter" icon={<FileDown size={20} color={color.lea} />} disabled={x.disabled} onPress={x.go} />
          </View>
        ))}
      </View>

      <Section style={{ gap: space.l }}>
        <T kind="heading">Importer dans la tablette</T>
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.l }}>
          <View style={{ flex: L.compact ? undefined : 1, gap: space.s }}>
            <T kind="strong">Fiches tapées dans Excel</T>
            <T kind="soft">Un CSV avec les colonnes de la fiche Géochimie sol. Les points déjà présents sont ignorés.</T>
            <Button kind="secondary" label="Importer un CSV" icon={<FileUp size={20} color={color.lea} />} onPress={importCsv} />
          </View>
          <View style={{ flex: L.compact ? undefined : 1, gap: space.s }}>
            <T kind="strong">Waypoints du Garmin</T>
            <T kind="soft">Le GPX du GPS de LEA, pour reprendre les coordonnées sans les recopier.</T>
            <Button kind="secondary" label="Importer un GPX" icon={<FileUp size={20} color={color.lea} />} onPress={importGpx} />
          </View>
        </View>
      </Section>

      {preview ? (
        <Section style={{ gap: space.m }}>
          <T kind="heading">{preview.name}</T>
          <T>
            {preview.points.length} fiche{preview.points.length > 1 ? 's' : ''} prête{preview.points.length > 1 ? 's' : ''} à ajouter, à valider ensuite par le superviseur.
          </T>
          {preview.errors.slice(0, 6).map((e) => (
            <Notice key={e} tone="warn" text={e} />
          ))}
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <Button kind="secondary" label="Annuler" onPress={() => setPreview(null)} style={{ flex: 1 }} />
            <Button
              label={`Ajouter ${preview.points.length} fiche${preview.points.length > 1 ? 's' : ''}`}
              disabled={!preview.points.length}
              onPress={() => {
                preview.points.forEach((p) => upsertPoint(p, 'creation'));
                setMsg({ tone: 'ok', text: `${preview.points.length} fiches ajoutées depuis ${preview.name}.` });
                setPreview(null);
              }}
              style={{ flex: 2 }}
            />
          </View>
        </Section>
      ) : null}
    </Page>
  );
}
