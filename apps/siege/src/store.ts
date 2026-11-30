import { create } from 'zustand';
import { MISSIONS, SITE, seedPoints } from '@/data/seed';
import type { GeoPoint } from '@/domain/types';
import { toLatLon } from '@/domain/geo';
import { DEMO, call } from '~/api';
import type { Design, MediaKind, SocialAccount } from '~/social';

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

/** Une personne à prévenir dans une localité : chef, président d'association… Message par WhatsApp. */
export interface Contact {
  id: string;
  locality: string;
  title: string; // fonction, ex. « Président de l'association des jeunes »
  name: string;
  whatsapp: string; // format international sans « + », ex. 2250700000001
  createdAt: string;
}

export interface Recipient {
  contactId: string;
  name: string;
  title: string;
  locality: string;
  whatsapp: string;
  sentAt: string | null; // quand l'envoi WhatsApp a été lancé
}

export interface Campaign {
  id: string;
  title: string;
  message: string; // modèle avec {nom}, {localite}, {date}
  date: string; // date du passage
  status: 'brouillon' | 'envoyee';
  recipients: Recipient[];
  createdAt: string;
}

/** Une publication pour Facebook et/ou Instagram. */
export interface Post {
  id: string;
  accounts: string[]; // comptes connectés où publier
  kind: MediaKind; // affiche ou vidéo
  design: Design; // de quoi refaire l'affiche ou la vidéo à l'identique
  thumb?: string; // vignette JPEG
  template: string;
  headline: string;
  figure: string;
  caption: string;
  status: 'a_valider' | 'planifie' | 'publie';
  publishAt: string; // date et heure de mise en ligne (ISO)
  author?: string;
  createdAt?: string;
  published?: Record<string, { at: string; link?: string }>; // par compte, tenu par le serveur
  errors?: Record<string, string>; // par compte, dernière erreur
  failedAt?: string;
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
  contacts: Contact[];
  error: string | null;
  load: () => Promise<void>;
  campaigns: Campaign[];
  posts: Post[];
  accounts: SocialAccount[];
  socialEnabled: boolean; // connexion Facebook configurée sur le serveur
  activity: Activity[];
  validate: (ids: string[]) => void;
  requestFix: (id: string, comment: string) => void;
  saveCampaign: (c: Campaign) => void;
  saveContact: (c: Contact) => void;
  deleteContact: (id: string) => void;
  savePost: (p: Post, what?: string) => void;
  deletePost: (id: string) => void;
  reset: () => void;
}

const KEY = 'heritech-siege-v1';
const EMPTY = { points: [] as GeoPoint[], contacts: [] as Contact[], campaigns: [] as Campaign[], posts: [] as Post[], accounts: [] as SocialAccount[], socialEnabled: false, activity: [] as Activity[] };
const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);

const initialContacts: Contact[] = [
  { id: 'k-1', locality: 'Kouassikro', title: 'Chef de localité', name: 'Nanan Kouassi A.', whatsapp: '2250700000001', createdAt: '2026-11-10T09:00:00.000Z' },
  { id: 'k-2', locality: 'Kouassikro', title: 'Président de l’association des jeunes', name: 'M. Yao B.', whatsapp: '2250500000002', createdAt: '2026-11-10T09:05:00.000Z' },
  { id: 'k-3', locality: 'Abronamoué', title: 'Présidente de l’association des femmes', name: 'Mme Adjoua T.', whatsapp: '2250700000003', createdAt: '2026-11-11T10:00:00.000Z' },
  { id: 'k-4', locality: 'N’Guessankro', title: 'Chef de localité', name: 'Nanan N’Guessan K.', whatsapp: '2250700000004', createdAt: '2026-11-12T08:30:00.000Z' },
];

const initialCampaigns: Campaign[] = [
  {
    id: 'c-1',
    title: 'Passage d’une équipe',
    message: 'Bonjour {nom}. Une équipe de LEA fera des prélèvements de sol près de {localite} à partir du {date}. Les trous sont rebouchés le jour même.',
    date: '2026-11-16',
    status: 'envoyee',
    createdAt: '2026-11-13T09:12:00.000Z',
    recipients: [
      { contactId: 'k-1', name: 'Nanan Kouassi A.', title: 'Chef de localité', locality: 'Kouassikro', whatsapp: '2250700000001', sentAt: '2026-11-13T09:14:00.000Z' },
      { contactId: 'k-2', name: 'M. Yao B.', title: 'Président de l’association des jeunes', locality: 'Kouassikro', whatsapp: '2250500000002', sentAt: '2026-11-13T09:15:00.000Z' },
    ],
  },
];

const initialPosts: Post[] = [];

// Mode démo seulement : comptes fictifs, rien n'est publié pour de vrai.
const initialAccounts: SocialAccount[] = [
  { id: 'fb-demo', network: 'facebook', name: 'Lagune Exploration Afrique' },
  { id: 'ig-demo', network: 'instagram', name: '@lagune.exploration' },
];

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Partial<Pick<State, 'points' | 'contacts' | 'campaigns' | 'posts' | 'accounts' | 'activity'>>;
  } catch {}
  return null;
}

const fresh = () => ({
  points: seedPoints(),
  contacts: initialContacts,
  campaigns: initialCampaigns,
  posts: initialPosts,
  accounts: initialAccounts,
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
    const { points, contacts, campaigns, posts, accounts, activity } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ points, contacts, campaigns, posts, accounts, activity }));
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
    ...(DEMO ? { ...fresh(), ...saved, posts: (saved?.posts ?? []).filter((p) => p.design && p.publishAt), accounts: initialAccounts, socialEnabled: false } : EMPTY),
    error: null,
    load: async () => {
      if (DEMO) return;
      try {
        const [points, contacts, campaigns, posts, accounts, activity] = await Promise.all([
          call<GeoPoint[]>('GET', '/points'),
          call<Contact[]>('GET', '/contacts'),
          call<Campaign[]>('GET', '/campaigns'),
          call<Post[]>('GET', '/posts'),
          call<{ enabled: boolean; accounts: SocialAccount[] }>('GET', '/social/accounts').catch(() => ({ enabled: false, accounts: [] as SocialAccount[] })), // serveur pas encore à jour
          call<Activity[]>('GET', '/activity'),
        ]);
        set({ points, contacts, campaigns, posts: posts.filter((p) => p.design && p.publishAt), accounts: accounts.accounts, socialEnabled: accounts.enabled, activity, error: null });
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
      const before = get().campaigns.find((x) => x.id === c.id);
      const started = c.status === 'envoyee' && before?.status !== 'envoyee';
      set({ campaigns: before ? get().campaigns.map((x) => (x.id === c.id ? c : x)) : [c, ...get().campaigns], activity: started ? log(`Message WhatsApp préparé pour ${c.recipients.length} relais`) : get().activity });
      persist();
    },
    saveContact: (c) => {
      if (!DEMO) void remote(call('PUT', `/contacts/${encodeURIComponent(c.id)}`, c));
      const exists = get().contacts.some((x) => x.id === c.id);
      set({ contacts: exists ? get().contacts.map((x) => (x.id === c.id ? c : x)) : [...get().contacts, c] });
      persist();
    },
    deleteContact: (id) => {
      if (!DEMO) void remote(call('DELETE', `/contacts/${encodeURIComponent(id)}`));
      set({ contacts: get().contacts.filter((x) => x.id !== id) });
      persist();
    },
    savePost: (p, what) => {
      if (!DEMO) void remote(call('PUT', `/posts/${encodeURIComponent(p.id)}`, p));
      const exists = get().posts.some((x) => x.id === p.id);
      set({ posts: exists ? get().posts.map((x) => (x.id === p.id ? p : x)) : [p, ...get().posts], activity: what ? log(what) : get().activity });
      persist();
    },
    deletePost: (id) => {
      if (!DEMO) void remote(call('DELETE', `/posts/${encodeURIComponent(id)}`));
      set({ posts: get().posts.filter((x) => x.id !== id) });
      persist();
    },
    reset: () => {
      set(fresh());
      persist();
    },
  };
});

export { SITE, MISSIONS, uid, now };
