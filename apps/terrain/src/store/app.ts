import { create } from 'zustand';
import * as Crypto from 'expo-crypto';
import { loadKey, saveKey } from '@/data/persist';
import { MISSIONS, SITE, seedPoints } from '@/data/seed';
import { DEFAULTS } from '@/domain/rules';
import type { AuditEntry, GeoPoint, Mission, PointKind, Site } from '@/domain/types';

export interface Settings {
  duplicateRadius: number;
  maxAccuracy: number;
  averagingSeconds: number;
  photosWifiOnly: boolean;
  bilingual: boolean; // show English column names under French labels
}

export interface User {
  name: string;
  team: string;
  role: 'geologue';
}

export interface SyncLog {
  at: string;
  sent: number;
  received: number;
  ok: boolean;
  message: string;
}

interface State {
  ready: boolean;
  user: User;
  pin: string | null; // stored hashed
  unlocked: boolean;
  site: Site;
  missions: Mission[];
  activeMissionId: string;
  points: GeoPoint[];
  audit: AuditEntry[];
  settings: Settings;
  lastSync: SyncLog | null;
  syncing: boolean;
  missionReady: boolean; // mission package downloaded for offline use

  init: () => void;
  setUser: (u: User) => void;
  setPin: (pin: string) => Promise<void>;
  checkPin: (pin: string) => Promise<boolean>;
  unlock: () => void;
  lock: () => void;
  setActiveMission: (id: string) => void;
  prepareMission: () => Promise<void>;
  upsertPoint: (p: GeoPoint, action?: AuditEntry['action']) => void;
  deletePoint: (id: string) => void;
  nextReference: (kind: PointKind) => { reference: string; sampleNo: string };
  updateSettings: (s: Partial<Settings>) => void;
  setSyncing: (v: boolean) => void;
  setLastSync: (l: SyncLog) => void;
  replacePoints: (pts: GeoPoint[]) => void;
  resetDemo: () => void;
}

const DEFAULT_SETTINGS: Settings = {
  duplicateRadius: DEFAULTS.duplicateRadius,
  maxAccuracy: DEFAULTS.maxAccuracy,
  averagingSeconds: DEFAULTS.averagingSeconds,
  photosWifiOnly: true,
  bilingual: true,
};

async function hash(pin: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, 'heritech:' + pin);
}

export const DEVICE_ID = 'TAB-E2-01';

export const useApp = create<State>((set, get) => ({
  ready: false,
  user: { name: 'A. Koffi', team: 'E2', role: 'geologue' },
  pin: null,
  unlocked: false,
  site: SITE,
  missions: MISSIONS,
  activeMissionId: MISSIONS[0].id,
  points: [],
  audit: [],
  settings: DEFAULT_SETTINGS,
  lastSync: null,
  syncing: false,
  missionReady: false,

  init: () => {
    const points = loadKey<GeoPoint[]>('points');
    set({
      ready: true,
      user: loadKey<User>('user') ?? get().user,
      points: points ?? seedPoints(),
      audit: loadKey<AuditEntry[]>('audit') ?? [],
      pin: loadKey<string>('pin'),
      settings: { ...DEFAULT_SETTINGS, ...(loadKey<Settings>('settings') ?? {}) },
      lastSync: loadKey<SyncLog>('lastSync'),
      activeMissionId: loadKey<string>('activeMission') ?? MISSIONS[0].id,
      missionReady: loadKey<boolean>('missionReady') ?? false,
    });
    if (!points) saveKey('points', get().points);
  },

  setUser: (u) => {
    saveKey('user', u);
    set({ user: u });
  },

  setPin: async (pin) => {
    const h = await hash(pin);
    saveKey('pin', h);
    set({ pin: h, unlocked: true });
  },
  checkPin: async (pin) => (await hash(pin)) === get().pin,
  unlock: () => set({ unlocked: true }),
  lock: () => set({ unlocked: false }),

  setActiveMission: (id) => {
    saveKey('activeMission', id);
    set({ activeMissionId: id });
  },

  prepareMission: async () => {
    await new Promise((r) => setTimeout(r, 1400));
    saveKey('missionReady', true);
    set({ missionReady: true });
  },

  upsertPoint: (p, action) => {
    const prev = get().points.find((x) => x.id === p.id) ?? null;
    const entry: AuditEntry = {
      id: Crypto.randomUUID(),
      pointId: p.id,
      action: action ?? (prev ? 'modification' : 'creation'),
      at: new Date().toISOString(),
      device: DEVICE_ID,
      before: prev ? JSON.stringify(prev) : null,
      after: JSON.stringify(p),
    };
    const points = prev ? get().points.map((x) => (x.id === p.id ? p : x)) : [p, ...get().points];
    const audit = [entry, ...get().audit].slice(0, 2000);
    saveKey('points', points);
    saveKey('audit', audit);
    set({ points, audit });
  },

  deletePoint: (id) => {
    const prev = get().points.find((x) => x.id === id);
    if (!prev) return;
    const points = get().points.filter((x) => x.id !== id);
    const audit = [
      { id: Crypto.randomUUID(), pointId: id, action: 'suppression' as const, at: new Date().toISOString(), device: DEVICE_ID, before: JSON.stringify(prev), after: null },
      ...get().audit,
    ];
    saveKey('points', points);
    saveKey('audit', audit);
    set({ points, audit });
  },

  nextReference: (kind) => {
    const { points, user, site } = get();
    if (kind === 'prelevement') {
      const n = points.filter((p) => p.kind === 'prelevement').length + 1;
      const seq = String(n).padStart(3, '0');
      return { reference: `${site.zoneCode}-${user.team}-${seq}`, sampleNo: `${site.zoneCode}-S-${seq}` };
    }
    const n = points.filter((p) => p.kind === 'affleurement').length + 1;
    const seq = String(n).padStart(3, '0');
    return { reference: `${site.zoneCode}-R-${seq}`, sampleNo: '' };
  },

  updateSettings: (s) => {
    const settings = { ...get().settings, ...s };
    saveKey('settings', settings);
    set({ settings });
  },

  setSyncing: (v) => set({ syncing: v }),
  setLastSync: (l) => {
    saveKey('lastSync', l);
    set({ lastSync: l });
  },
  replacePoints: (pts) => {
    saveKey('points', pts);
    set({ points: pts });
  },
  resetDemo: () => {
    const pts = seedPoints();
    saveKey('points', pts);
    saveKey('audit', []);
    saveKey('missionReady', false);
    set({ points: pts, audit: [], missionReady: false, lastSync: null });
  },
}));

export const useActiveMission = () => {
  const missions = useApp((s) => s.missions);
  const id = useApp((s) => s.activeMissionId);
  return missions.find((m) => m.id === id) ?? missions[0];
};
