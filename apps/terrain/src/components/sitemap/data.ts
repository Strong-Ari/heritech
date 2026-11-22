import { toLatLon } from '@/domain/geo';
import type { GeoPoint, Site } from '@/domain/types';
import type { MapData, MapStatus } from './html';

export function statusKey(p: GeoPoint): MapStatus {
  if (p.validation === 'a_corriger') return 'fix';
  if (p.validation === 'validee') return 'valid';
  if (p.sync === 'envoyee') return 'sent';
  return 'local';
}

const ll = (r: [number, number][]) =>
  r.map(([e, n]) => {
    const p = toLatLon(e, n);
    return [p.lat, p.lon] as [number, number];
  });

export function buildMapData(o: {
  site: Site;
  points: GeoPoint[];
  planned: [number, number][];
  me: { easting: number; northing: number; accuracy: number } | null;
  next: [number, number] | null;
  selectedId: string | null;
  showPlanned: boolean;
  showOutcrops: boolean;
  base: 'satellite' | 'plan';
  interactive?: boolean;
  focus?: GeoPoint | null;
}): MapData {
  const me = o.me ? toLatLon(o.me.easting, o.me.northing) : null;
  return {
    permitName: o.site.name,
    permit: ll(o.site.outline),
    stripped: ll(o.site.stripped),
    lowland: ll(o.site.lowland),
    planned: ll(o.planned),
    points: o.points.map((p) => ({ id: p.id, lat: p.position.lat, lon: p.position.lon, kind: p.kind, status: statusKey(p), ref: p.reference, strike: p.outcrop?.strike ?? null, dip: p.outcrop?.dip ?? null })),
    me: me && o.me ? { lat: me.lat, lon: me.lon, acc: o.me.accuracy } : null,
    next: o.next ? ll([o.next])[0] : null,
    selectedId: o.selectedId,
    showPlanned: o.showPlanned,
    showOutcrops: o.showOutcrops,
    base: o.base,
    interactive: o.interactive ?? true,
    focus: o.focus ? [o.focus.position.lat, o.focus.position.lon] : null,
  };
}
