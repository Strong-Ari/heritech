import { MISSIONS, SITE, seedPoints } from '@/data/seed';
import { toLatLon } from '@/domain/geo';

const ring = (r: [number, number][]) => r.map(([e, n]) => { const p = toLatLon(e, n); return [p.lon, p.lat] as [number, number]; });

export const permit = ring(SITE.outline);
export const stripped = ring(SITE.stripped);
export const lowland = ring(SITE.lowland);
export const centre: [number, number] = [permit.slice(0, -1).reduce((a, p) => a + p[0], 0) / (permit.length - 1), permit.slice(0, -1).reduce((a, p) => a + p[1], 0) / (permit.length - 1)];

const points = seedPoints();
export const samples = points.filter((p) => p.kind === 'prelevement' && p.validation === 'validee');
export const outcrops = points.filter((p) => p.kind === 'affleurement');

export const geo = {
  permit: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [permit] } },
  stripped: { type: 'Feature', properties: { name: 'Zone décapée' }, geometry: { type: 'Polygon', coordinates: [stripped] } },
  lowland: { type: 'Feature', properties: { name: 'Bas-fond' }, geometry: { type: 'Polygon', coordinates: [lowland] } },
  grid: { type: 'FeatureCollection', features: MISSIONS[0].planned.map(([e, n]) => { const p = toLatLon(e, n); return { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }; }) },
  samples: { type: 'FeatureCollection', features: samples.map((p) => ({ type: 'Feature', properties: { reference: p.reference, depthCm: p.soil?.depthCm ?? null, soilType: p.soil?.soilType ?? '', regolith: p.soil?.regolith ?? '', weightKg: p.soil?.weightKg ?? null, geologist: p.geologist, collectedAt: p.collectedAt }, geometry: { type: 'Point', coordinates: [p.position.lon, p.position.lat] } })) },
} as const;

const soil = points.filter((p) => p.kind === 'prelevement');
const done = MISSIONS[0].planned.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < 20)).length;
export const stats = {
  grid: Math.round((done / MISSIONS[0].planned.length) * 100),
  samples: soil.length,
  outcrops: outcrops.length,
  teams: 4,
  villages: 5,
};

export { SITE };
