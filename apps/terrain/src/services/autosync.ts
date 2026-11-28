import { useEffect } from 'react';
import { useApp } from '@/store/app';
import { useOnline } from '@/services/device';
import { getSession } from '@/services/api';
import { syncNow } from '@/services/sync';

/**
 * Synchronisation automatique : dès que la tablette retrouve le réseau, et toutes les
 * 60 secondes tant qu'il reste des fiches à envoyer ou des retours à recevoir.
 * Ne fait rien sans réseau ni compte connecté : la saisie n'en dépend jamais.
 */
export function useAutoSync() {
  const online = useOnline();
  const ready = useApp((s) => s.ready);
  const pending = useApp((s) => s.points.filter((p) => p.sync === 'a_synchroniser').length);

  useEffect(() => {
    if (!ready || !online || !getSession()) return;
    const tick = () => {
      if (!getSession()) return;
      const waiting = useApp.getState().points.some((p) => p.sync === 'a_synchroniser');
      const awaitingDecision = useApp.getState().points.some((p) => p.sync === 'envoyee' && p.validation === 'en_attente');
      if (waiting || awaitingDecision) void syncNow(true);
    };
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
    // `pending` relance dès qu'une nouvelle fiche est enregistrée.
  }, [ready, online, pending]);
}
