import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSiege, type Post } from '~/store';
import { DEMO, useAuth } from '~/api';
import { approve, publishNow, removePost } from '~/publishing';
import { NETWORKS, type SocialAccount } from '~/social';
import { Net } from '~/pages/Reseaux';

const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Publications() {
  const posts = useSiege((s) => s.posts);
  const accounts = useSiege((s) => s.accounts);
  const role = useAuth((s) => s.user?.role);
  const canPublish = DEMO || role === 'communication' || role === 'admin';

  const byTime = (a: Post, b: Post) => a.publishAt.localeCompare(b.publishAt);
  const toCheck = posts.filter((p) => p.status === 'a_valider').sort(byTime);
  const planned = posts.filter((p) => p.status === 'planifie').sort(byTime);
  const online = posts.filter((p) => p.status === 'publie').sort((a, b) => -byTime(a, b));

  return (
    <div className="page narrow-m">
      <div className="head">
        <div>
          <h1>Publications</h1>
          <p>Ce qui attend une validation, ce qui est programmé, ce qui est en ligne.</p>
        </div>
        <Link className="btn primary" to="/reseaux">Nouvelle publication</Link>
      </div>

      {!posts.length ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Aucune publication pour l’instant.</p>
        </div>
      ) : null}

      {toCheck.length ? <Section title="À valider" items={toCheck} accounts={accounts} canPublish={canPublish} /> : null}
      {planned.length ? <Section title="Programmées" items={planned} accounts={accounts} canPublish={canPublish} /> : null}
      {online.length ? <Section title="En ligne" items={online} accounts={accounts} canPublish={canPublish} /> : null}
    </div>
  );
}

function Section({ title, items, accounts, canPublish }: { title: string; items: Post[]; accounts: SocialAccount[]; canPublish: boolean }) {
  return (
    <section style={{ marginBottom: 32 }}>
      <h2 className="sec-title">{title} <span>{items.length}</span></h2>
      <div className="card list-card">
        {items.map((p) => <Row key={p.id} p={p} accounts={accounts} canPublish={canPublish} />)}
      </div>
    </section>
  );
}

function Row({ p, accounts, canPublish }: { p: Post; accounts: SocialAccount[]; canPublish: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) => async () => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const errors = Object.entries(p.errors ?? {});

  return (
    <div className="post">
      {p.thumb ? <img src={p.thumb} alt="" className="post-img" /> : <div className="post-img" />}
      <div className="post-main">
        <b>{p.headline}</b>
        <div className="tiny">
          {p.kind === 'video' ? 'Vidéo' : 'Affiche'} · {p.status === 'publie' ? 'en ligne depuis le ' : ''}{when(p.status === 'publie' ? Object.values(p.published ?? {})[0]?.at ?? p.publishAt : p.publishAt)}
          {p.author ? ` · ${p.author}` : ''}
        </div>
        <div className="row wrap" style={{ gap: 14, marginTop: 6 }}>
          {p.accounts.map((id) => {
            const a = accounts.find((x) => x.id === id);
            const net = a?.network ?? (id.startsWith('ig-') ? 'instagram' : 'facebook');
            const done = p.published?.[id];
            return done?.link ? (
              <a key={id} href={done.link} target="_blank" rel="noreferrer" className="net-link"><Net network={net} /> ↗</a>
            ) : (
              <span key={id} className={done ? '' : 'muted'}><Net network={net} />{done ? ' ✓' : ''}</span>
            );
          })}
        </div>
        {errors.map(([id, msg]) => (
          <div key={id} className="err" style={{ marginTop: 6 }}>
            {NETWORKS[(accounts.find((a) => a.id === id)?.network ?? (id.startsWith('ig-') ? 'instagram' : 'facebook'))].label} : {msg}
          </div>
        ))}
        {err ? <div className="err" style={{ marginTop: 6 }}>{err}</div> : null}
      </div>
      <div className="post-act">
        {busy ? <span className="tiny">En cours…</span> : null}
        {!busy && canPublish && p.status === 'a_valider' ? <button className="btn primary sm" onClick={run(() => approve(p))}>Valider</button> : null}
        {!busy && canPublish && p.status === 'planifie' ? <button className="btn ghost sm" onClick={run(() => publishNow(p))}>{errors.length ? 'Réessayer' : 'Publier maintenant'}</button> : null}
        {!busy && p.status !== 'publie' ? <button className="linkish danger-text" onClick={() => confirm('Supprimer cette publication ?') && run(() => removePost(p.id))()}>Supprimer</button> : null}
      </div>
    </div>
  );
}
