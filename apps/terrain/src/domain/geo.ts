import proj4 from 'proj4';

/** WGS 84 and UTM zone 30N (EPSG:32630) — the projection used on LEA's sheets. */
const WGS84 = 'EPSG:4326';
const UTM30N = '+proj=utm +zone=30 +datum=WGS84 +units=m +no_defs';

export function toUtm(lat: number, lon: number): { easting: number; northing: number } {
  const [easting, northing] = proj4(WGS84, UTM30N, [lon, lat]);
  return { easting, northing };
}

export function toLatLon(easting: number, northing: number): { lat: number; lon: number } {
  const [lon, lat] = proj4(UTM30N, WGS84, [easting, northing]);
  return { lat, lon };
}

/** Planar distance in metres between two UTM points (accurate at permit scale). */
export function distance(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** Ray-casting point-in-polygon on UTM coordinates. */
export function insidePolygon(p: [number, number], ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const hit = yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/** Distance from a point to the nearest edge of a polygon (m). */
export function distanceToRing(p: [number, number], ring: [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i];
    const b = ring[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)));
  }
  return best;
}

export function bearingLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export function fmtCoord(v: number): string {
  return Math.round(v).toString();
}
