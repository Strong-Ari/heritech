import { useState } from 'react';
import { useAuth } from '~/api';

export default function Login() {
  const login = useAuth((s) => s.login);
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(u.trim(), p);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <img src="/brand/lea-mark.png" alt="LEA" style={{ height: 52 }} />
          <div>
            <h1>HeriTech Siège</h1>
            <span style={{ color: 'var(--ink-mute)', fontSize: 15 }}>Lagune Exploration Afrique</span>
          </div>
        </div>
        <div className="field">
          <label htmlFor="u">Identifiant</label>
          <input id="u" className="input" value={u} onChange={(e) => setU(e.target.value)} autoCapitalize="none" autoFocus />
        </div>
        <div className="field">
          <label htmlFor="p">Mot de passe</label>
          <input id="p" className="input" type="password" value={p} onChange={(e) => setP(e.target.value)} />
        </div>
        {err ? <div style={{ color: 'var(--red)', background: 'var(--red-tint)', padding: '8px 12px', borderRadius: 8 }}>{err}</div> : null}
        <button className="btn primary" type="submit" disabled={busy || !u || !p}>{busy ? 'Connexion…' : 'Se connecter'}</button>
      </form>
    </div>
  );
}
