/**
 * Fictional but realistic demo data, modelled on the Anta Mining permit map
 * photographed during the immersion (Bongouanou, UTM 30N). No real LEA data.
 */
import { toLatLon } from '@/domain/geo';
import type { GeoPoint, Mission, Site } from '@/domain/types';
import { COLOURS, LAND_USE, ROCK_TYPES, SOIL_TYPES } from '@/domain/codes';

const E0 = 375560;
const N0 = 750620;
const W = 1100;
const H = 1000;

export const SITE: Site = {
  id: 'site-anta',
  name: 'Anta Mining',
  permitNo: 'Permis de recherche de Bongouanou',
  zoneCode: 'ANT',
  outline: [
    [E0, N0],
    [E0 + W, N0 + 20],
    [E0 + W + 15, N0 + H],
    [E0 - 10, N0 + H - 10],
    [E0, N0],
  ],
  stripped: [
    [E0 + 690, N0 + 820], [E0 + 760, N0 + 870], [E0 + 800, N0 + 830], [E0 + 790, N0 + 740],
    [E0 + 730, N0 + 700], [E0 + 680, N0 + 740], [E0 + 690, N0 + 820],
  ],
  lowland: [
    [E0 + 800, N0 + 830], [E0 + 880, N0 + 860], [E0 + 1010, N0 + 860], [E0 + 1000, N0 + 620],
    [E0 + 900, N0 + 560], [E0 + 820, N0 + 640], [E0 + 790, N0 + 740], [E0 + 800, N0 + 830],
  ],
};

function grid(spacing: number): [number, number][] {
  const nodes: [number, number][] = [];
  for (let n = N0 + 50; n < N0 + H - 20; n += spacing) {
    for (let e = E0 + 50; e < E0 + W - 20; e += spacing) nodes.push([e, n]);
  }
  return nodes;
}

export const MISSIONS: Mission[] = [
  {
    id: 'm-geo-07',
    siteId: SITE.id,
    name: 'Géochimie sol, maille 100 m',
    team: 'E2',
    type: 'geochimie',
    start: '2026-11-16',
    end: '2026-12-11',
    gridSpacing: 100,
    planned: grid(100),
  },
  {
    id: 'm-carto-03',
    siteId: SITE.id,
    name: 'Cartographie des affleurements',
    team: 'E2',
    type: 'cartographie',
    start: '2026-11-02',
    end: '2026-11-14',
    gridSpacing: 0,
    planned: [],
  },
];

// Small deterministic generator so the demo is identical on every tablet.
let s = 42;
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const TEAMS = [
  { team: 'E1', geologist: 'K. Yao' },
  { team: 'E2', geologist: 'A. Koffi' },
  { team: 'E3', geologist: 'M. Traoré' },
  { team: 'E4', geologist: 'S. N’Guessan' },
];

function iso(dayOffset: number, hour: number) {
  const d = new Date(Date.UTC(2026, 10, 16 + dayOffset, hour, Math.floor(rnd() * 59)));
  return d.toISOString();
}

export function seedPoints(): GeoPoint[] {
  s = 42;
  const pts: GeoPoint[] = [];
  const nodes = MISSIONS[0].planned;
  // Rows already done by the four teams: the southern 55 % of the grid.
  const done = nodes.filter((n) => n[1] < N0 + 560);
  done.forEach((node, i) => {
    const t = TEAMS[i % 4];
    const e = node[0] + (rnd() - 0.5) * 8;
    const n = node[1] + (rnd() - 0.5) * 8;
    const { lat, lon } = toLatLon(e, n);
    const seq = String(i + 1).padStart(3, '0');
    const day = Math.floor(i / 22);
    const validation = day < 2 ? (i % 17 === 5 ? 'a_corriger' : 'validee') : 'en_attente';
    const depth = 60 + Math.round(rnd() * 5) * 10;
    pts.push({
      id: `seed-s-${seq}`,
      reference: `ANT-${t.team}-${seq}`,
      kind: 'prelevement',
      missionId: MISSIONS[0].id,
      siteId: SITE.id,
      team: t.team,
      geologist: t.geologist,
      collectedAt: iso(day, 8 + (i % 8)),
      position: { lat, lon, easting: e, northing: n, rl: 218 + Math.round(rnd() * 24), accuracy: 3 + Math.round(rnd() * 5), source: i % 5 === 0 ? 'gps_lea' : 'tablette', wptId: `WPT${seq}` },
      soil: {
        sampleNo: `ANT-S-${seq}`,
        downSlope: pick(['N', 'NE', 'E', 'SE', 'S', 'SO']),
        weightKg: 2,
        depthCm: depth,
        colour: pick(COLOURS.items.slice(0, 13)).code,
        soilType: pick(SOIL_TYPES.items).code,
        moist: pick(['DRY', 'DRY', 'MST']),
        quartz: pick(['0', 'TR', 'P']),
        oc: false,
        sc: rnd() > 0.85,
        ox: rnd() > 0.6,
        regolith: pick(['R', 'E', 'E', 'D']),
        landscape: pick(['PLT', 'HVS', 'MVS', 'BVS']),
        vegetation: pick(LAND_USE.items.slice(0, 6)).code,
        vegetationDetail: '',
        termiteria: rnd() > 0.8,
      },
      comment: '',
      photos: [],
      version: 1,
      // A. Koffi (this tablet) has not been back in network range since yesterday
      sync: day >= 2 && t.team === 'E2' ? 'a_synchroniser' : 'envoyee',
      validation,
      supervisorComment: validation === 'a_corriger' ? `${depth} cm de profondeur, c’est plus que la consigne de la mission. Confirmez la mesure ou corrigez-la.` : null,
      updatedAt: iso(day, 18),
    });
  });

  // Outcrops mapped during the cartography mission (before geochemistry).
  for (let i = 0; i < 14; i++) {
    const e = E0 + 80 + rnd() * (W - 160);
    const n = N0 + 80 + rnd() * (H - 160);
    const { lat, lon } = toLatLon(e, n);
    const seq = String(i + 1).padStart(3, '0');
    pts.push({
      id: `seed-r-${seq}`,
      reference: `ANT-R-${seq}`,
      kind: 'affleurement',
      missionId: MISSIONS[1].id,
      siteId: SITE.id,
      team: 'E2',
      geologist: 'A. Koffi',
      collectedAt: new Date(Date.UTC(2026, 10, 3 + Math.floor(i / 3), 10)).toISOString(),
      position: { lat, lon, easting: e, northing: n, rl: 225, accuracy: 4, source: 'gps_lea', wptId: `R${seq}` },
      outcrop: { rockType: pick(ROCK_TYPES.items).code, strike: Math.round(rnd() * 359), dip: 30 + Math.round(rnd() * 55), nature: '' },
      comment: '',
      photos: [],
      version: 1,
      sync: 'envoyee',
      validation: 'validee',
      updatedAt: new Date(Date.UTC(2026, 10, 14)).toISOString(),
    });
  }
  return pts;
}

/** Where the demo geologist "stands" when GPS is unavailable (web preview, emulator). */
export const DEMO_POSITION = { easting: E0 + 418, northing: N0 + 612 };
export const BOUNDS = { minE: E0 - 40, maxE: E0 + W + 55, minN: N0 - 40, maxN: N0 + H + 40 };
