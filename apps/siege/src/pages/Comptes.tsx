import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSiege } from '~/store';
import { DEMO, call, useAuth } from '~/api';
import { dateTime } from '~/lib';
import { Net } from '~/pages/Reseaux';

export default function Comptes() {
  const accounts = useSiege((s) => s.accounts);
  const enabled = useSiege((s) => s.socialEnabled);
  const load = useSiege((s) => s.load);
  const role = useAuth((s) => s.user?.role);
  const canManage = role === 'communication' || role === 'admin';
  const [params, setParams] = useSearchParams();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const result = params.get('connexion');
  const fb = accounts.filter((a) => a.network === 'facebook');
  const ig = accounts.filter((a) => a.network === 'instagram');

  const connect = async () => {
    setErr(null);
    setBusy(true);
    try {
      // On part chez Facebook ; Facebook nous renvoie ici une fois la connexion faite.
      window.location.href = (await call<{ url: string }>('GET', '/social/connect')).url;
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  const disconnect = async (id: string, name: string) => {
    if (!confirm(`Déconnecter ${name} ? Les publications programmées sur ce compte ne partiront plus.`)) return;
    try {
      await call('DELETE', `/social/accounts/${encodeURIComponent(id)}`);
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div className="page narrow-m">
      <div className="head">
        <div>
          <h1>Comptes</h1>
          <p>La page Facebook de LEA et son compte Instagram. On se connecte une fois, ensuite tout part d’ici.</p>
        </div>
      </div>

      {result === 'ok' ? <Banner ok onClose={() => setParams({})}>Connexion réussie.</Banner> : null}
      {result === 'annulee' ? <Banner onClose={() => setParams({})}>Connexion annulée.</Banner> : null}
      {result === 'erreur' ? <Banner onClose={() => setParams({})}>La connexion a échoué : {params.get('msg') ?? 'erreur inconnue'}</Banner> : null}
      {err ? <Banner onClose={() => setErr(null)}>{err}</Banner> : null}

      <div className="card list-card">
        <div className="acc">
          <Net network="facebook" />
          <div className="acc-main">
            {fb.length ? fb.map((a) => (
              <div key={a.id} className="row between wrap">
                <span><b>{a.name}</b>{a.connectedAt ? <span className="tiny"> · connectée le {dateTime(a.connectedAt)}{a.connectedBy ? ` par ${a.connectedBy}` : ''}</span> : null}</span>
                {canManage && !DEMO ? <button className="linkish danger-text" onClick={() => disconnect(a.id, a.name)}>Déconnecter</button> : null}
              </div>
            )) : <span className="muted">Pas de page connectée.</span>}
          </div>
        </div>
        <div className="acc">
          <Net network="instagram" />
          <div className="acc-main">
            {ig.length ? ig.map((a) => <div key={a.id}><b>{a.name}</b> <span className="tiny">· relié à la page Facebook</span></div>) : (
              <span className="muted">{fb.length ? 'Aucun compte Instagram relié à cette page. Dans Instagram, passez le compte en professionnel et reliez-le à la page Facebook, puis reconnectez-vous.' : 'Il se connecte avec la page Facebook.'}</span>
            )}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        {DEMO ? (
          <p className="muted">Mode démo : les comptes sont fictifs et rien n’est publié.</p>
        ) : !canManage ? (
          <p className="muted">Seule la communication peut connecter les comptes.</p>
        ) : enabled ? (
          <button className="btn fb lg" disabled={busy} onClick={connect}>{fb.length ? 'Reconnecter avec Facebook' : 'Se connecter avec Facebook'}</button>
        ) : (
          <div className="card">
            <h2>Connexion pas encore configurée sur le serveur</h2>
            <ol className="steps">
              <li>Sur <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">developers.facebook.com</a>, créez une application (type « Entreprise ») et ajoutez « Facebook Login ».</li>
              <li>Dans Facebook Login, ajoutez l’adresse de retour : <code>&lt;adresse de l’API&gt;/api/v1/social/callback</code>.</li>
              <li>Sur le serveur, définissez <code>META_APP_ID</code>, <code>META_APP_SECRET</code>, <code>PUBLIC_URL</code> (adresse de l’API) et <code>SIEGE_URL</code> (adresse du siège), puis redémarrez.</li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function Banner({ ok, onClose, children }: { ok?: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className={'notice' + (ok ? ' ok' : ' warn')} style={{ marginBottom: 20, justifyContent: 'space-between' }}>
      <span>{children}</span>
      <button className="linkish" onClick={onClose}>Fermer</button>
    </div>
  );
}
