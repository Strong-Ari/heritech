/**
 * Import / export with LEA's tools: GPX (Garmin, MapSource), CSV in the exact
 * columns of LEA's paper sheets (Surfer, MapInfo, Excel), GeoJSON / KML (QGIS,
 * Google Earth) and Leapfrog (trenches imported as drillholes with trench = 1).
 */
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import { toLatLon, toUtm } from '@/domain/geo';
import type { GeoPoint, Mission, Site } from '@/domain/types';

const r0 = (v: number | null | undefined) => (v == null ? '' : String(Math.round(v)));
const esc = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: unknown[][]) => rows.map((r) => r.map(esc).join(',')).join('\r\n');

/** Soil geochemistry sheet — same column order as LEA's paper log. */
export const SOIL_COLUMNS = ['GPS WPT ID', 'Easting', 'Northing', 'RL (m)', 'Down slope direction', 'Sample N°', 'Weight (kg)', 'Depth (cm)', 'Colour', 'Type', 'Moist', 'Quartz', 'O/C', 'S/C', 'OX', 'Regolith regime', 'Landscape location', 'Vegetation', 'Termiteria', 'Comments', 'Date', 'Geologist', 'Team', 'GPS source', 'GPS accuracy (m)', 'Status'];

export function soilCsv(points: GeoPoint[]) {
  const rows = points
    .filter((p) => p.kind === 'prelevement' && p.soil)
    .map((p) => {
      const s = p.soil!;
      return [
        p.position.wptId || p.reference, r0(p.position.easting), r0(p.position.northing), r0(p.position.rl), s.downSlope, s.sampleNo, s.weightKg ?? '', s.depthCm ?? '',
        s.colour, s.soilType, s.moist, s.quartz, s.oc ? 'Y' : '', s.sc ? 'Y' : '', s.ox ? 'Y' : '', s.regolith, s.landscape,
        s.vegetation + (s.vegetationDetail ? ` (${s.vegetationDetail})` : ''), s.termiteria ? 'Y' : '', p.comment, p.collectedAt.slice(0, 10), p.geologist, p.team,
        p.position.source, p.position.accuracy ?? '', p.validation,
      ];
    });
  return csv([SOIL_COLUMNS, ...rows]);
}

export const OUTCROP_COLUMNS = ['Sampling ID', 'Rock Type', 'Easting', 'Northing', 'RL', 'Strike', 'Dip', 'Date', 'Geologist', 'Comment', 'Nature'];

export function outcropCsv(points: GeoPoint[]) {
  const rows = points
    .filter((p) => p.kind === 'affleurement' && p.outcrop)
    .map((p) => [p.reference, p.outcrop!.rockType, r0(p.position.easting), r0(p.position.northing), r0(p.position.rl), p.outcrop!.strike ?? '', p.outcrop!.dip ?? '', p.collectedAt.slice(0, 10), p.geologist, p.comment, p.outcrop!.nature]);
  return csv([OUTCROP_COLUMNS, ...rows]);
}

export function gpx(points: GeoPoint[]) {
  const wpts = points
    .map((p) => `  <wpt lat="${p.position.lat.toFixed(7)}" lon="${p.position.lon.toFixed(7)}">${p.position.rl != null ? `<ele>${p.position.rl.toFixed(1)}</ele>` : ''}<time>${p.collectedAt}</time><name>${p.position.wptId || p.reference}</name><desc>${p.kind === 'prelevement' ? p.soil?.sampleNo ?? '' : p.outcrop?.rockType ?? ''}</desc><sym>${p.kind === 'prelevement' ? 'Flag, Blue' : 'Flag, Red'}</sym></wpt>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="HeriTech Terrain" xmlns="http://www.topografix.com/GPX/1/1">\n${wpts}\n</gpx>\n`;
}

export function geojson(points: GeoPoint[], site: Site) {
  const permit = { type: 'Feature', properties: { name: site.name, kind: 'permis' }, geometry: { type: 'Polygon', coordinates: [site.outline.map(([e, n]) => { const l = toLatLon(e, n); return [l.lon, l.lat]; })] } };
  const feats = points.map((p) => ({
    type: 'Feature',
    properties: { reference: p.reference, kind: p.kind, easting: Math.round(p.position.easting), northing: Math.round(p.position.northing), rl: p.position.rl, date: p.collectedAt, geologist: p.geologist, status: p.validation, ...(p.soil ?? {}), ...(p.outcrop ?? {}), comment: p.comment },
    geometry: { type: 'Point', coordinates: [p.position.lon, p.position.lat] },
  }));
  return JSON.stringify({ type: 'FeatureCollection', features: [permit, ...feats] }, null, 1);
}

export function kml(points: GeoPoint[]) {
  const pm = points
    .map((p) => `<Placemark><name>${p.reference}</name><description>${p.kind === 'prelevement' ? `Échantillon ${p.soil?.sampleNo ?? ''}, ${p.soil?.depthCm ?? ''} cm` : `${p.outcrop?.rockType ?? ''}, ${p.outcrop?.strike ?? ''}°/${p.outcrop?.dip ?? ''}°`}</description><Point><coordinates>${p.position.lon},${p.position.lat},${p.position.rl ?? 0}</coordinates></Point></Placemark>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>HeriTech</name>\n${pm}\n</Document></kml>\n`;
}

/** Leapfrog Geo: soil pits/trenches as short holes (collar with trench=1, vertical survey, interval table). */
export function leapfrog(points: GeoPoint[]) {
  const soil = points.filter((p) => p.kind === 'prelevement' && p.soil);
  const collar = csv([['HOLEID', 'EAST', 'NORTH', 'RL', 'MAXDEPTH', 'TRENCH'], ...soil.map((p) => [p.soil!.sampleNo, r0(p.position.easting), r0(p.position.northing), r0(p.position.rl), ((p.soil!.depthCm ?? 0) / 100).toFixed(2), 1])]);
  const survey = csv([['HOLEID', 'DEPTH', 'DIP', 'AZIMUTH'], ...soil.map((p) => [p.soil!.sampleNo, 0, -90, 0])]);
  const interval = csv([['HOLEID', 'FROM', 'TO', 'SAMPLE', 'COLOUR', 'TYPE', 'REGOLITH'], ...soil.map((p) => { const d = (p.soil!.depthCm ?? 0) / 100; return [p.soil!.sampleNo, Math.max(0, d - 0.1).toFixed(2), d.toFixed(2), p.soil!.sampleNo, p.soil!.colour, p.soil!.soilType, p.soil!.regolith]; })]);
  return { collar, survey, interval };
}

export async function shareText(name: string, content: string, mime: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    return;
  }
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.write(content);
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name });
}

/* ---------- Import ---------- */

export interface GpxWaypoint {
  name: string;
  lat: number;
  lon: number;
  ele: number | null;
  time: string | null;
}

export function parseGpx(xml: string): GpxWaypoint[] {
  const out: GpxWaypoint[] = [];
  const re = /<wpt\b([^>]*)>([\s\S]*?)<\/wpt>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const attrs = m[1];
    const body = m[2];
    const lat = parseFloat(/lat="([^"]+)"/.exec(attrs)?.[1] ?? 'NaN');
    const lon = parseFloat(/lon="([^"]+)"/.exec(attrs)?.[1] ?? 'NaN');
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const tag = (t: string) => new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(body)?.[1]?.trim() ?? null;
    const ele = tag('ele');
    out.push({ name: tag('name') ?? `WPT${out.length + 1}`, lat, lon, ele: ele ? parseFloat(ele) : null, time: tag('time') });
  }
  return out;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  const sep = (text.split('\n')[0].match(/;/g)?.length ?? 0) > (text.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** Rows of LEA's soil sheet (CSV) → points ready to merge. Returns errors line by line. */
export function soilRowsToPoints(rows: string[][], ctx: { site: Site; mission: Mission; geologist: string; team: string }) {
  const [head, ...data] = rows;
  const idx = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
  const get = (r: string[], name: string) => (idx(name) >= 0 ? r[idx(name)]?.trim() ?? '' : '');
  const points: GeoPoint[] = [];
  const errors: string[] = [];
  data.forEach((r, i) => {
    const e = parseFloat(get(r, 'Easting'));
    const n = parseFloat(get(r, 'Northing'));
    if (!Number.isFinite(e) || !Number.isFinite(n)) { errors.push(`Ligne ${i + 2} : Easting ou Northing manquant`); return; }
    const ll = toLatLon(e, n);
    const now = new Date().toISOString();
    points.push({
      id: Crypto.randomUUID(),
      reference: get(r, 'GPS WPT ID') || `IMP-${i + 1}`,
      kind: 'prelevement',
      missionId: ctx.mission.id,
      siteId: ctx.site.id,
      team: get(r, 'Team') || ctx.team,
      geologist: get(r, 'Geologist') || ctx.geologist,
      collectedAt: get(r, 'Date') ? new Date(get(r, 'Date')).toISOString() : now,
      position: { lat: ll.lat, lon: ll.lon, easting: e, northing: n, rl: parseFloat(get(r, 'RL (m)')) || null, accuracy: null, source: 'gps_lea', wptId: get(r, 'GPS WPT ID') },
      soil: {
        sampleNo: get(r, 'Sample N°'), downSlope: get(r, 'Down slope direction'), weightKg: parseFloat(get(r, 'Weight (kg)')) || null, depthCm: parseFloat(get(r, 'Depth (cm)')) || null,
        colour: get(r, 'Colour'), soilType: get(r, 'Type'), moist: get(r, 'Moist'), quartz: get(r, 'Quartz'), oc: !!get(r, 'O/C'), sc: !!get(r, 'S/C'), ox: !!get(r, 'OX'),
        regolith: get(r, 'Regolith regime'), landscape: get(r, 'Landscape location'), vegetation: get(r, 'Vegetation'), vegetationDetail: '', termiteria: !!get(r, 'Termiteria'),
      },
      comment: get(r, 'Comments'),
      photos: [],
      version: 1,
      sync: 'a_synchroniser',
      validation: 'en_attente',
      updatedAt: now,
    });
  });
  return { points, errors };
}

export async function pickTextFile(types: string[]): Promise<{ name: string; text: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  if (Platform.OS === 'web' && (a as any).file) return { name: a.name, text: await (a as any).file.text() };
  const text = await new File(a.uri).text();
  return { name: a.name, text };
}

export { toUtm };
