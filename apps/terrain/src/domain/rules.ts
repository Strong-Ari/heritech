import { distance, distanceToRing, insidePolygon } from './geo';
import type { GeoPoint, PointKind, Site } from './types';

/** Default tolerances — editable in Settings, to be confirmed with LEA. */
export const DEFAULTS = {
  duplicateRadius: 20, // metres (RG7)
  maxAccuracy: 10, // metres, best GPS precision required before saving
  averagingSeconds: 30,
};

export interface PermitCheck {
  inside: boolean;
  distanceToEdge: number;
}

/** RG6 — a point must lie inside the permit of its site. */
export function checkPermit(site: Site, e: number, n: number): PermitCheck {
  return { inside: insidePolygon([e, n], site.outline), distanceToEdge: distanceToRing([e, n], site.outline) };
}

export interface Neighbour {
  point: GeoPoint;
  distance: number;
}

/** RG7 — samples of the same site closer than the tolerance. */
export function findDuplicates(points: GeoPoint[], kind: PointKind, siteId: string, e: number, n: number, radius: number, excludeId?: string): Neighbour[] {
  return points
    .filter((p) => p.siteId === siteId && p.kind === kind && p.id !== excludeId)
    .map((p) => ({ point: p, distance: distance([e, n], [p.position.easting, p.position.northing]) }))
    .filter((x) => x.distance < radius)
    .sort((a, b) => a.distance - b.distance);
}

export function nearestPlanned(planned: [number, number][], done: GeoPoint[], e: number, n: number, radius: number) {
  let best: { node: [number, number]; distance: number } | null = null;
  for (const node of planned) {
    const taken = done.some((p) => distance(node, [p.position.easting, p.position.northing]) < radius);
    if (taken) continue;
    const d = distance(node, [e, n]);
    if (!best || d < best.distance) best = { node, distance: d };
  }
  return best;
}

export type FieldKey = string;

/** Required fields per sheet. Returns human labels of what is missing. */
export function missingFields(p: Partial<GeoPoint>): string[] {
  const miss: string[] = [];
  if (!p.position) miss.push('Position');
  if (p.kind === 'prelevement') {
    const s = p.soil;
    if (!s?.downSlope) miss.push('Sens de la pente');
    if (s?.depthCm == null) miss.push('Profondeur');
    if (s?.weightKg == null) miss.push('Poids');
    if (!s?.colour) miss.push('Couleur');
    if (!s?.soilType) miss.push('Type de sol');
    if (!s?.moist) miss.push('Humidité');
    if (!s?.vegetation) miss.push('Végétation');
  }
  if (p.kind === 'affleurement') {
    const o = p.outcrop;
    if (!o?.rockType) miss.push('Type de roche');
  }
  return miss;
}

/** Plausibility checks — warn, do not block. */
export function warnings(p: Partial<GeoPoint>): string[] {
  const w: string[] = [];
  const s = p.soil;
  if (s?.depthCm != null && (s.depthCm < 5 || s.depthCm > 300)) w.push(`Profondeur de ${s.depthCm} cm inhabituelle`);
  if (s?.weightKg != null && (s.weightKg < 0.5 || s.weightKg > 5)) w.push(`Poids de ${s.weightKg} kg inhabituel`);
  const o = p.outcrop;
  if (o?.dip != null && (o.dip < 0 || o.dip > 90)) w.push('Le pendage doit être entre 0 et 90°');
  if (o?.strike != null && (o.strike < 0 || o.strike >= 360)) w.push('La direction doit être entre 0 et 359°');
  return w;
}

/** RG10 — a validated record is locked for the geologist. */
export function isLocked(p: GeoPoint): boolean {
  return p.validation === 'validee';
}
