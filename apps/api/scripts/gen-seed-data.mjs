// Génère src/seed-data.json : site Anta Mining, missions, villages (données fictives).
// Mêmes valeurs que apps/terrain/src/data/seed.ts. Usage : node scripts/gen-seed-data.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const proj4 = createRequire(resolve(here, '../../siege/package.json'))('proj4');
const UTM30N = '+proj=utm +zone=30 +datum=WGS84 +units=m +no_defs';
const toLatLon = (e, n) => { const [lon, lat] = proj4(UTM30N, 'EPSG:4326', [e, n]); return { lat, lon }; };

const E0 = 375560, N0 = 750620, W = 1100, H = 1000;
const grid = [];
for (let n = N0 + 50; n < N0 + H - 20; n += 100) for (let e = E0 + 50; e < E0 + W - 20; e += 100) grid.push([e, n]);

const v = (id, name, de, dn, population, language, chief, relay, consent) => {
  const p = toLatLon(E0 + de, N0 + dn);
  return { id, name, lat: p.lat, lon: p.lon, population, language, chief, phone: '+225 07 00 00 00 ' + id.slice(-2), relay, relayPhone: '+225 05 00 00 00 ' + id.slice(-2), consent, distanceKm: Math.round(Math.hypot(de - 550, dn - 500) / 100) / 10 };
};

const data = {
  site: {
    id: 'site-anta', name: 'Anta Mining', permitNo: 'Permis de recherche de Bongouanou', zoneCode: 'ANT',
    outline: [[E0, N0], [E0 + W, N0 + 20], [E0 + W + 15, N0 + H], [E0 - 10, N0 + H - 10], [E0, N0]],
  },
  missions: [
    { id: 'm-geo-07', siteId: 'site-anta', name: 'Géochimie sol, maille 100 m', team: 'E2', type: 'geochimie', start: '2026-11-16', end: '2026-12-11', gridSpacing: 100, planned: grid },
    { id: 'm-carto-03', siteId: 'site-anta', name: 'Cartographie des affleurements', team: 'E2', type: 'cartographie', start: '2026-11-02', end: '2026-11-14', gridSpacing: 0, planned: [] },
  ],
  villages: [
    v('v-01', 'Kouassikro', -900, 1400, 2400, 'Agni', 'Nanan Kouassi A.', 'M. Yao B. (président des jeunes)', true),
    v('v-02', 'Abronamoué', 1900, 700, 1100, 'Agni', 'Nanan Ehui K.', 'Mme Adjoua T. (institutrice)', true),
    v('v-03', 'N’Guessankro', 600, -1500, 3600, 'Baoulé', 'Nanan N’Guessan K.', 'M. Konan F. (relais santé)', true),
    v('v-04', 'Assoumoukro', -1700, -400, 800, 'Agni', 'Nanan Assoumou D.', 'M. Brou E. (président des jeunes)', false),
    v('v-05', 'Kongodjan', 2600, -1100, 650, 'Dioula', 'El Hadj Traoré S.', 'M. Coulibaly I. (commerçant)', true),
  ],
};
writeFileSync(resolve(here, '../src/seed-data.json'), JSON.stringify(data));
console.log('seed-data.json écrit');
