/**
 * Synchronisation. Prototype: the HQ server is simulated on the tablet so the demo
 * works anywhere. The real calls (POST /api/v1/sync/push, GET /api/v1/sync/pull)
 * replace `simulateServer` without touching the screens.
 */
import type { GeoPoint } from '@/domain/types';
import type { SyncLog } from '@/store/app';

export const API_BASE = 'https://api.heritech.local/api/v1'; // to be set when the backend exists

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface SyncResult {
  points: GeoPoint[];
  log: SyncLog;
  steps: string[];
}

export async function runSync(points: GeoPoint[], online: boolean, onStep?: (s: string) => void): Promise<SyncResult> {
  const steps: string[] = [];
  const step = (s: string) => {
    steps.push(s);
    onStep?.(s);
  };
  const now = new Date().toISOString();
  if (!online) {
    return { points, steps, log: { at: now, sent: 0, received: 0, ok: false, message: 'Pas de réseau. Les fiches restent en sécurité sur la tablette et partiront au prochain réseau.' } };
  }
  const pending = points.filter((p) => p.sync === 'a_synchroniser');
  step(`Connexion au serveur du siège`);
  await wait(500);
  // Push in small batches — idempotent: re-sending a record with the same id + version changes nothing.
  const batches = Math.max(1, Math.ceil(pending.length / 10));
  for (let b = 0; b < batches; b++) {
    step(`Envoi du lot ${b + 1} sur ${batches}`);
    await wait(350);
  }
  let next = points.map((p) => (p.sync === 'a_synchroniser' ? { ...p, sync: 'envoyee' as const, updatedAt: now } : p));
  step('Réception des validations du superviseur');
  await wait(500);
  const { points: pulled, received } = simulateServer(next);
  next = pulled;
  step('Terminé');
  return { points: next, steps, log: { at: now, sent: pending.length, received, ok: true, message: `${pending.length} fiche${pending.length > 1 ? 's' : ''} envoyée${pending.length > 1 ? 's' : ''}, ${received} retour${received > 1 ? 's' : ''} du siège.` } };
}

/** Stand-in for the supervisor at HQ: validates older sent records, asks one correction. */
function simulateServer(points: GeoPoint[]) {
  let received = 0;
  let asked = false;
  const sorted = [...points].filter((p) => p.sync === 'envoyee' && p.validation === 'en_attente').sort((a, b) => a.collectedAt.localeCompare(b.collectedAt));
  const toValidate = new Set(sorted.slice(0, Math.ceil(sorted.length * 0.4)).map((p) => p.id));
  const out = points.map((p) => {
    if (!toValidate.has(p.id)) return p;
    received += 1;
    if (!asked && p.kind === 'prelevement' && (p.soil?.depthCm ?? 0) > 100) {
      asked = true;
      return { ...p, validation: 'a_corriger' as const, supervisorComment: 'Profondeur supérieure à 1 m : merci de confirmer ou corriger.' };
    }
    return { ...p, validation: 'validee' as const, supervisorComment: null };
  });
  return { points: out, received };
}
