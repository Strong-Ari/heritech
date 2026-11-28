import { create } from 'zustand';
import { MISSIONS, SITE, seedPoints } from '@/data/seed';
import type { GeoPoint } from '@/domain/types';
import { toLatLon } from '@/domain/geo';
import { DEMO, call } from '~/api';

/**
 * Prototype state of the HQ platform. In production it comes from the API
 * (/api/v1/...) that the tablets synchronise with; here it is the same demo data
 * as the tablet app, kept in the browser.
 */

export interface Village {
  id: string;
  name: string;
  lat: number;
  lon: number;
  population: number;
  language: 'Agni' | 'Baoulé' | 'Dioula' | 'Français';
  chief: string;
  phone: string;
  relay: string; // community relay (often the youth president or a teacher)
  relayPhone: string;
  consent: boolean; // agreed to receive messages
  distanceKm: number;
}

export type Channel = 'sms' | 'vocal' | 'reunion';

export interface Campaign {
  id: string;
  title: string;
  message: string;
  channels: Channel[];
  villageIds: string[];
  date: string; // planned field date
  sentAt: string | null;
  status: 'brouillon' | 'planifiee' | 'envoyee';
  acks: Record<string, 'recu' | 'confirme' | 'question'>;
}

export type Network = 'linkedin' | 'facebook' | 'instagram';
export interface Post {
  id: string;
  network: Network;
  template: string;
  headline: string;
  figure: string;
  caption: string;
  status: 'brouillon' | 'a_valider' | 'planifie' | 'publie';
  date: string;
}

export interface Activity {
  id: string;
  at: string;
  who: string;
  what: string;
}

const E0 = 375560, N0 = 750620;
const v = (id: string, name: string, de: number, dn: number, population: number, language: Village['language'], chief: string, relay: string, consent: boolean): Village => {
  const p = toLatLon(E0 + de, N0 + dn);
  return { id, name, lat: p.lat, lon: p.lon, population, language, chief, phone: '+225 07 00 00 00 ' + id.slice(-2), relay, relayPhone: '+225 05 00 00 00 ' + id.slice(-2), consent, distanceKm: Math.round(Math.hypot(de - 550, dn - 500) / 100) / 10 };
};

// Fictional villages for the demo (names and people are invented).
export const VILLAGES: Village[] = [
  v('v-01', 'Kouassikro', -900, 1400, 2400, 'Agni', 'Nanan Kouassi A.', 'M. Yao B. (président des jeunes)', true),
  v('v-02', 'Abronamoué', 1900, 700, 1100, 'Agni', 'Nanan Ehui K.', 'Mme Adjoua T. (institutrice)', true),
  v('v-03', 'N’Guessankro', 600, -1500, 3600, 'Baoulé', 'Nanan N’Guessan K.', 'M. Konan F. (relais santé)', true),
  v('v-04', 'Assoumoukro', -1700, -400, 800, 'Agni', 'Nanan Assoumou D.', 'M. Brou E. (président des jeunes)', false),
  v('v-05', 'Kongodjan', 2600, -1100, 650, 'Dioula', 'El Hadj Traoré S.', 'M. Coulibaly I. (commerçant)', true),
];

export const PEOPLE = { supervisor: 'Dr S. Kouamé', media: 'A. Bamba' };

interface State {
  points: GeoPoint[];
  villages: Village[];
  error: string | null;
  load: () => Promise<void>;
  campaigns: Campaign[];
  posts: Post[];
  activity: Activity[];
  validate: (ids: string[]) => void;
  requestFix: (id: string, comment: string) => void;
  saveCampaign: (c: Campaign) => void;
  savePost: (p: Post) => void;
  reset: () => void;
}

const KEY = 'heritech-siege-v1';
const EMPTY = { points: [] as GeoPoint[], campaigns: [] as Campaign[], posts: [] as Post[], activity: [] as Activity[] };
const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);

const initialCampaigns: Campaign[] = [
  {
    id: 'c-1',
    title: 'Passage de l’équipe de géochimie',
    message: 'Bonjour. L’équipe de LEA prélève des échantillons de sol près de votre village du 16 au 21 novembre. Les trous sont rebouchés le jour même. Pour toute question, appelez le 07 00 00 00 00.',
    channels: ['sms', 'vocal'],
    villageIds: ['v-01', 'v-02', 'v-03'],
    date: '2026-11-16',
    sentAt: '2026-11-13T09:12:00.000Z',
    status: 'envoyee',
    acks: { 'v-01': 'confirme', 'v-02': 'recu', 'v-03': 'question' },
  },
];

const initialPosts: Post[] = [
  { id: 'p-1', network: 'linkedin', template: 'avancement', headline: 'Campagne de géochimie à Anta Mining', figure: '60 %', caption: 'La grille de prélèvement du permis d’Anta Mining est faite à 60 %. Chaque échantillon est géolocalisé sur tablette et validé au siège le jour même.', status: 'publie', date: '2026-11-18' },
];

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Pick<State, 'points' | 'campaigns' | 'posts' | 'activity'>;
  } catch {}
  return null;
}

const fresh = () => ({
  points: seedPoints(),
  campaigns: initialCampaigns,
  posts: initialPosts,
  activity: [
    { id: 'a1', at: '2026-11-18T17:40:00.000Z', who: 'Tablette TAB-E4-01', what: '22 fiches reçues de l’équipe E4' },
    { id: 'a2', at: '2026-11-18T16:05:00.000Z', who: PEOPLE.supervisor, what: 'Correction demandée sur ANT-E3-023' },
    { id: 'a3', at: '2026-11-17T18:20:00.000Z', who: PEOPLE.supervisor, what: '41 fiches validées' },
  ],
});

export const useSiege = create<State>((set, get) => {
  const saved = load();
  const persist = () => {
    if (!DEMO) return;
    const { points, campaigns, posts, activity } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ points, campaigns, posts, activity }));
    } catch {}
  };
  const log = (what: string) => [{ id: uid(), at: now(), who: PEOPLE.supervisor, what }, ...get().activity].slice(0, 60);
  // Mode serveur : affichage immédiat, puis confirmation auprès de l'API et rechargement.
  const remote = (p: Promise<unknown>) =>
    p.then(() => get().load()).catch((e: Error) => {
      set({ error: e.message });
      return get().load();
    });
  return {
    ...(DEMO ? saved ?? fresh() : EMPTY),
    villages: DEMO ? VILLAGES : [],
    error: null,
    load: async () => {
      if (DEMO) return;
      try {
        const [points, villages, campaigns, posts, activity] = await Promise.all([
          call<GeoPoint[]>('GET', '/points'),
          call<Village[]>('GET', '/villages'),
          call<Campaign[]>('GET', '/campaigns'),
          call<Post[]>('GET', '/posts'),
          call<Activity[]>('GET', '/activity'),
        ]);
        set({ points, villages, campaigns, posts, activity, error: null });
      } catch (e) {
        set({ error: (e as Error).message });
      }
    },
    validate: (ids) => {
      if (!DEMO) void remote(call('POST', '/points/validate', { ids }));
      set({
        points: get().points.map((p) => (ids.includes(p.id) ? { ...p, validation: 'validee', supervisorComment: null, updatedAt: now() } : p)),
        activity: log(ids.length > 1 ? `${ids.length} fiches validées` : `Fiche ${get().points.find((p) => p.id === ids[0])?.reference} validée`),
      });
      persist();
    },
    requestFix: (id, comment) => {
      if (!DEMO) void remote(call('POST', `/points/${encodeURIComponent(id)}/fix`, { comment }));
      set({
        points: get().points.map((p) => (p.id === id ? { ...p, validation: 'a_corriger', supervisorComment: comment, updatedAt: now() } : p)),
        activity: log(`Correction demandée sur ${get().points.find((p) => p.id === id)?.reference}`),
      });
      persist();
    },
    saveCampaign: (c) => {
      if (!DEMO) void remote(call('PUT', `/campaigns/${encodeURIComponent(c.id)}`, c));
      const exists = get().campaigns.some((x) => x.id === c.id);
      set({ campaigns: exists ? get().campaigns.map((x) => (x.id === c.id ? c : x)) : [c, ...get().campaigns], activity: c.status === 'envoyee' ? log(`Message envoyé à ${c.villageIds.length} village${c.villageIds.length > 1 ? 's' : ''}`) : get().activity });
      persist();
    },
    savePost: (p) => {
      if (!DEMO) void remote(call('PUT', `/posts/${encodeURIComponent(p.id)}`, p));
      const exists = get().posts.some((x) => x.id === p.id);
      set({ posts: exists ? get().posts.map((x) => (x.id === p.id ? p : x)) : [p, ...get().posts] });
      persist();
    },
    reset: () => {
      set(fresh());
      persist();
    },
  };
});

export { SITE, MISSIONS, uid, now };
