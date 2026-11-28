/**
 * Synchronisation avec le serveur du siège (apps/api).
 *
 * Hors ligne d'abord : les fiches restent dans la file locale (sync = 'a_synchroniser')
 * et partent dès que le réseau revient. Renvoyer une fiche ne crée jamais de doublon :
 * le serveur reconnaît l'identifiant et la version.
 */
import type { GeoPoint } from '@/domain/types';
import { loadKey, saveKey } from '@/data/persist';
import { useApp, DEVICE_ID, type SyncLog } from '@/store/app';
import { ApiError, apiPull, apiPush, getSession } from '@/services/api';

const BATCH = 50;

export interface SyncResult {
  points: GeoPoint[];
  log: SyncLog;
  steps: string[];
}

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

export async function runSync(online: boolean, onStep?: (s: string) => void): Promise<SyncResult> {
  const steps: string[] = [];
  const step = (s: string) => {
    steps.push(s);
    onStep?.(s);
  };
  const now = new Date().toISOString();
  const state = () => useApp.getState();
  const result = (log: Omit<SyncLog, 'at'>): SyncResult => ({ points: state().points, steps, log: { at: now, ...log } });

  if (!online) return result({ sent: 0, received: 0, ok: false, message: 'Pas de réseau. Les fiches restent en sécurité sur la tablette et partiront au prochain réseau.' });
  if (!getSession()) return result({ sent: 0, received: 0, ok: false, message: 'Tablette non connectée au siège. Connectez-vous dans Plus, Compte du siège.' });

  try {
    step('Connexion au serveur du siège');
    // Le serveur a-t-il été recréé à vide (hébergement gratuit qui efface son disque) ? Alors il a perdu
    // nos fiches : on les remet toutes dans la file. Renvoyer est sans risque, le serveur évite les doublons.
    const probe = await apiPull(loadKey<number>('pullSeq') ?? 0);
    const knownEpoch = loadKey<string>('serverEpoch');
    if (knownEpoch && knownEpoch !== probe.epoch) {
      step('Le serveur a été réinitialisé : renvoi de toutes les fiches');
      state().replacePoints(state().points.map((p) => (p.sync === 'envoyee' ? { ...p, sync: 'a_synchroniser' as const } : p)));
      saveKey('pullSeq', 0);
      saveKey('auditCursor', '');
    }
    saveKey('serverEpoch', probe.epoch);
    const pending = state().points.filter((p) => p.sync === 'a_synchroniser');
    const auditCursor = loadKey<string>('auditCursor') ?? '';
    const audit = state().audit.filter((a) => a.at > auditCursor);

    // Envoi par lots. Chaque lot est confirmé par le serveur avant de marquer les fiches « envoyées ».
    const sentVersions = new Map<string, number>(); // id -> version envoyée et confirmée
    const rejected: { id: string | null; reason: string }[] = [];
    const batches = Math.max(1, Math.ceil(pending.length / BATCH));
    for (let b = 0; b < batches; b++) {
      step(`Envoi du lot ${b + 1} sur ${batches}`);
      const chunk = pending.slice(b * BATCH, (b + 1) * BATCH);
      const r = await apiPush({ device: DEVICE_ID, points: chunk, audit: b === 0 ? audit : [] });
      const done = new Set([...r.accepted, ...r.unchanged]);
      for (const p of chunk) if (done.has(p.id)) sentVersions.set(p.id, p.version);
      rejected.push(...r.rejected);
    }
    if (audit.length) saveKey('auditCursor', audit.reduce((m, a) => (a.at > m ? a.at : m), auditCursor));

    // Décisions du superviseur (validation, corrections).
    step('Réception des validations du superviseur');
    const pull = await apiPull(loadKey<number>('pullSeq') ?? 0);
    const rejectedIds = new Set(rejected.map((x) => x.id));
    let received = 0;
    // On part de l'état le plus récent : l'utilisateur a pu modifier une fiche pendant l'envoi.
    const next = state().points.map((p) => {
      let out = p;
      if (p.sync === 'a_synchroniser') {
        if (sentVersions.get(p.id) === p.version) out = { ...out, sync: 'envoyee', updatedAt: now };
        else if (rejectedIds.has(p.id)) out = { ...out, sync: 'conflit' };
      }
      const d = pull.decisions.find((x) => x.id === p.id);
      // Une décision ne s'applique qu'à la version que le siège a vue.
      if (d && d.version === out.version && out.sync === 'envoyee' && (d.validation !== out.validation || d.supervisorComment !== (out.supervisorComment ?? null))) {
        if (d.validation !== 'en_attente') received += 1;
        out = { ...out, validation: d.validation, supervisorComment: d.supervisorComment };
      }
      return out;
    });
    state().replacePoints(next);
    saveKey('pullSeq', pull.serverSeq);
    step('Terminé');

    const sent = sentVersions.size;
    const bad = rejected.length ? ` ${plural(rejected.length, 'fiche')} refusée${rejected.length > 1 ? 's' : ''} par le siège : ${rejected[0].reason}.` : '';
    return { points: next, steps, log: { at: now, sent, received, ok: rejected.length === 0, message: `${plural(sent, 'fiche')} envoyée${sent > 1 ? 's' : ''}, ${plural(received, 'retour')} du siège.${bad}` } };
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError(0, 'Erreur inattendue');
    const message = err.status === 401 ? 'Session expirée. Reconnectez-vous dans Plus, Compte du siège.' : err.status === 0 ? 'Le serveur du siège ne répond pas. Les fiches restent sur la tablette et seront renvoyées.' : err.message;
    return result({ sent: 0, received: 0, ok: false, message });
  }
}

let running = false;

/** Lance une synchro et met à jour l'état. Une seule à la fois, que ce soit à la main ou en automatique. */
export async function syncNow(online: boolean, onStep?: (s: string) => void): Promise<SyncResult | null> {
  if (running) return null;
  running = true;
  const { setSyncing, setLastSync } = useApp.getState();
  setSyncing(true);
  try {
    const r = await runSync(online, onStep);
    setLastSync(r.log);
    return r;
  } finally {
    running = false;
    setSyncing(false);
  }
}
