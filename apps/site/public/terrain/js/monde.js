/* Le relief du site, ses zones et les couches de sol. Unités : mètres. -z : vers le fond du site. */

/* ───────── bruit ───────── */
export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const vnoise = (x, y) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm = (x, y) => vnoise(x, y) * 0.6 + vnoise(x * 2.1, y * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3) * 0.12;
export const rand = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

/* ───────── la fosse principale ───────── */
export const PZ = -40, AX = 30, AZN = 22, AZS = 42, DEPTH = 8.5;
export const pitD = (x, z) => Math.hypot(x / AX, (z - PZ) / (z > PZ ? AZS : AZN)) * (1 + (fbm(x * 0.045 + 3, z * 0.045) - 0.5) * 0.28);
function terrace(dep) { // gradins laissés par la pelle
  const s = 2.3, t = dep / s, f = t - Math.floor(t);
  return (Math.floor(t) + smooth(0.3, 0.75, f)) * s;
}
export const pitDepth = (x, z) => { const d = DEPTH * (1 - smooth(0.6, 1.0, pitD(x, z))); return d * 0.3 + terrace(d) * 0.7; };
export const SUMP = { x: -6, z: -51, r: 14 };                         // le bassin d'eau jaune au fond de la fosse
const sumpDepth = (x, z) => 1.9 * (1 - smooth(0.25, 1, Math.hypot(x - SUMP.x, (z - SUMP.z) * 1.15) / SUMP.r));

/* ───────── autres creux en eau ───────── */
export const POND = { x: -46, z: -8, r: 9 };                          // bassin de décantation
export const PONDS = [
  { x: POND.x, z: POND.z, r: POND.r, d: 1.9 },
  { x: 26, z: -86, r: 12, d: 2.4 },
  { x: -32, z: -84, r: 9, d: 2.0 },
  { x: 47, z: -50, r: 6, d: 1.4 },
];
const pondDepth = (x, z) => { let s = 0; for (const p of PONDS) { const k = Math.hypot(x - p.x, z - p.z) / (p.r * (1 + (vnoise(x * 0.18 + p.r, z * 0.18) - 0.5) * 0.35)); s += p.d * (1 - smooth(0.3, 1.0, k)); } return s; };

/* ───────── tas de déblais : sable et graviers sortis de la fosse ───────── */
export const HEAPS = [
  [-24, -66, 10, 5.2, 0.2], [10, -72, 8.5, 4.4, 0.5], [34, -58, 9, 4.6, 0.1], [-37, -37, 7, 3.4, 0.7], [-8, -78, 7, 3.4, 0.3],
  [41, -32, 7, 3.0, 0.2], [-46, -58, 9.5, 4.2, 0.4], [16, -100, 9, 3.6, 0.1], [-12, -99, 11, 5.4, 0.6], [46, -77, 8, 3.8, 0.4],
  [-52, -32, 6, 2.6, 0.9], [-30, -104, 8, 3.0, 0.2], [52, -96, 9, 3.4, 0.3], [30, -112, 7, 2.6, 0.8], [-58, -78, 7.5, 3.2, 0.5],
  [14, -44, 6, 2.6, 0.3], [-20, -40, 5, 2.0, 0.1], [6, -30, 4.5, 1.6, 0.5], [60, -60, 10, 5.0, 0.2], [-64, -40, 8, 3.6, 0.3],
].map(([x, z, r, h, p]) => [x, z, r * 1.15, h * 1.35, p]);
export const TOPSOIL = [-16, 44, 7, 2.4]; // terre de surface mise de côté (rouge)
const heapH = (x, z, h) => {
  const [hx, hz, r, hh] = h; const dx = x - hx, dz = z - hz, d = Math.hypot(dx, dz);
  const rr = r * (1 + (vnoise(Math.atan2(dz, dx) * 2.2 + hx, hz * 0.1) - 0.5) * 0.5);
  if (d > rr) return 0;
  const t = d / rr; let y = hh * Math.pow(1 - t, 1.25) * (1 - 0.35 * Math.pow(1 - t, 6));
  y *= 1 - 0.16 * Math.abs(Math.sin(Math.atan2(dz, dx) * 7 + vnoise(hx, hz) * 6)) * t; // ravines d'érosion
  return y;
};

/* ───────── zones ───────── */
export const DECAP = { x0: -34, x1: -4, z0: 18, z1: 62 };              // zone décapée
export const decapK = (x, z) => {
  const n = (vnoise(x * 0.2, z * 0.2) - 0.5) * 2.2;
  return smooth(-0.5, 1.5, Math.min(x - DECAP.x0, DECAP.x1 - x, z - DECAP.z0, DECAP.z1 - z) + n);
};
export const CAMP = { x: 2, z: 86, rx: 40, rz: 24 };                   // plateforme du camp
export const campK = (x, z) => 1 - smooth(0.75, 1.05, Math.hypot((x - CAMP.x) / CAMP.rx, (z - CAMP.z) / CAMP.rz));
export const trackX = (z) => Math.sin(z * 0.035) * 2.2;               // la piste serpente un peu
export const trackK = (x, z) => (z > -4 ? 1 - smooth(2.6, 4.6, Math.abs(x - trackX(z))) : 0);
export const SITE_C = { x: -2, z: -30 };                               // centre de la clairière

const base = (x, z) => (fbm(x * 0.02, z * 0.02) - 0.5) * 3.2 - z * 0.012;
export function groundY(x, z) {
  const d = pitD(x, z);
  const rough = smooth(0.35, 1.0, d);
  let y = base(x, z) + (fbm(x * 0.09 + 9, z * 0.09) - 0.5) * 0.9 * rough;
  const camp = campK(x, z), tr = trackK(x, z);
  y = y * (1 - camp * 0.85) + camp * 0.85 * (base(CAMP.x, CAMP.z) + (fbm(x * 0.3, z * 0.3) - 0.5) * 0.12);
  y -= tr * (fbm(x * 0.4, z * 0.4) * 0.12 + 0.05);
  y -= pitDepth(x, z) + pondDepth(x, z);
  if (d < 0.75) y -= sumpDepth(x, z);
  y += 0.75 * Math.exp(-Math.pow((d - 1.07) / 0.1, 2));                   // lèvre de la fosse
  y -= 1.35 * decapK(x, z);
  for (const h of HEAPS) y += heapH(x, z, h);
  y += heapH(x, z, TOPSOIL);
  return y;
}
export const WATER = {
  pit: 0, // calculé ci-dessous
  ponds: [],
};
WATER.pit = groundY(SUMP.x, SUMP.z) + 1.25;
WATER.ponds = PONDS.map((p) => ({ ...p, y: groundY(p.x, p.z) + p.d * 0.62 }));
export const waterAt = (x, z) => {
  let w = -1e9;
  if (pitD(x, z) < 0.8) w = Math.max(w, WATER.pit);
  for (const p of WATER.ponds) if (Math.hypot(x - p.x, z - p.z) < p.r * 1.4) w = Math.max(w, p.y);
  return w;
};

/* ───────── couches de sol (poids pour le shader) ─────────
   0 latérite  1 graviers  2 paroi  3 boue  4 herbe  5 saprolite */
export function soilWeights(x, z, y, slope, out) {
  const w = out ?? new Float32Array(6); w.fill(0);
  const n = vnoise(x * 0.8, z * 0.8), n2 = fbm(x * 0.06 + 40, z * 0.06);
  const pd = pitDepth(x, z) + (fbm(x * 0.35, z * 0.35) - 0.5) * 0.9;
  const camp = campK(x, z), tr = trackK(x, z), dec = decapK(x, z);
  let heap = 0, pale = 0;
  for (const h of HEAPS) { const v = heapH(x, z, h); if (v > heap) { heap = v; pale = h[4]; } }
  const top = heapH(x, z, TOPSOIL);
  let pond = 0; for (const p of PONDS) pond = Math.max(pond, 1 - smooth(0.6, 1.5, Math.hypot(x - p.x, z - p.z) / p.r));
  const wl = waterAt(x, z), wet = wl > -1e8 ? 1 - smooth(0.15, 1.4, y - wl) : 0;

  if (pd > 0.7) { // dans la fosse : couches selon la profondeur, transitions douces
    const a = smooth(0.9, 1.6, pd), b = smooth(3.2, 4.0, pd), c = smooth(6.2, 7.0, pd);
    w[0] = 1 - a;
    w[1] = (a - b) * 0.6 + c * 0.55; w[2] = (a - b) * 0.4;
    w[5] = (b - c) * 0.7; w[1] += (b - c) * 0.3;
    w[3] = c * 0.45;
    if (slope > 0.55) { const s = smooth(0.55, 1.0, slope); for (let i = 0; i < 6; i++) w[i] *= 1 - s * 0.6; w[2] += s * 0.6; }
  } else {
    // dehors : latérite + herbe en taches
    const grass = smooth(0.0, 1.0, (n2 - 0.4) * 4) * (1 - camp) * (1 - tr) * smooth(1.2, 1.9, pitD(x, z)) * (1 - dec);
    w[0] = 1 - grass * 0.95; w[4] = grass * 0.95;
    const forest = smooth(85, 115, Math.hypot(x - SITE_C.x, z - SITE_C.z));
    w[4] = Math.max(w[4], forest * 0.9); w[0] = Math.min(w[0], 1 - forest * 0.9);
    if (tr > 0) { const k = tr * (0.35 + 0.4 * smooth(0.4, 0.8, n)); w[3] += k * 0.6; w[0] = Math.max(0, w[0] - k * 0.3); w[4] *= 1 - tr; }
    if (camp > 0) { w[4] *= 1 - camp; w[0] = Math.max(w[0], camp); }
  }
  if (dec > 0.05) { const k = dec; for (let i = 0; i < 6; i++) w[i] *= 1 - k; w[5] += k * (0.3 + 0.25 * n); w[1] += k * (0.55 - 0.25 * n); w[0] += k * 0.15; }
  if (dec > 0.02 && dec < 0.98 && slope > 0.4) { const k = smooth(0.4, 0.9, slope); for (let i = 0; i < 6; i++) w[i] *= 1 - k; w[2] += k * 0.5; w[0] += k * 0.5; }
  if (heap > 0.25) { const k = smooth(0.25, 1.2, heap); for (let i = 0; i < 6; i++) w[i] *= 1 - k; w[1] += k * (1 - pale * 0.7); w[5] += k * pale * 0.7; }
  if (top > 0.2) { const k = smooth(0.2, 0.9, top); for (let i = 0; i < 6; i++) w[i] *= 1 - k; w[0] += k; }
  if (pond > 0) { const k = pond * 0.85; for (let i = 0; i < 6; i++) w[i] *= 1 - k; w[3] += k; }
  if (wet > 0) { const k = wet * 0.8; for (let i = 0; i < 6; i++) w[i] *= 1 - k; w[3] += k; }
  let s = 0; for (let i = 0; i < 6; i++) s += w[i]; if (s > 0) for (let i = 0; i < 6; i++) w[i] /= s;
  return w;
}

/* zone où pousse l'herbe haute (0..1) */
export function grassAt(x, z, y) {
  const w = soilWeights(x, z, y, 0);
  return w[4];
}

/* relief lointain : collines couvertes de forêt */
export function farY(x, z) {
  const r = Math.hypot(x, z);
  const hills = (fbm(x * 0.0016 + 7, z * 0.0016) - 0.35) * 150 + (fbm(x * 0.006, z * 0.006) - 0.5) * 30;
  const k = smooth(150, 520, r);
  return base(x, z) * (1 - k) + Math.max(-4, hills) * k;
}
