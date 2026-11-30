import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Heart, MessageCircle, Trash2, X } from 'lucide-react';
import { useSiege, type Post } from '~/store';
import { DEMO, call, useAuth } from '~/api';
import { approve, publishNow, removePost } from '~/publishing';
import { NETWORKS, type NetworkId, type SocialAccount } from '~/social';

const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ago = (iso?: string) => {
  if (!iso) return '';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60e3);
  if (m < 1) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  if (m < 1440) return `il y a ${Math.round(m / 60)} h`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};
const netOf = (id: string, accounts: SocialAccount[]): NetworkId => accounts.find((a) => a.id === id)?.network ?? (id.startsWith('ig-') ? 'instagram' : 'facebook');

interface Comment { id: string; author: string; text: string; at?: string; likes: number; replies: Comment[] }
interface Stats { likes?: number | null; commentsCount?: number | null; comments?: Comment[]; deleted?: boolean; error?: string }
type Engagement = Record<string, Stats>;

/** Interactions d'une publication en ligne (lues chez Meta). Si elle a été supprimée sur les réseaux, le siège se met à jour. */
function useEngagement(p: Post) {
  const load = useSiege((s) => s.load);
  const [data, setData] = useState<Engagement | null>(null);
  const refresh = useCallback(async () => {
    if (DEMO || p.status !== 'publie') return;
    try {
      const r = await call<{ deleted: boolean; accounts: Engagement }>('GET', `/posts/${encodeURIComponent(p.id)}/engagement`);
      setData(r.accounts);
      if (r.deleted || Object.values(r.accounts).some((a) => a.deleted)) await load();
    } catch {
      /* hors ligne : on garde ce qu'on a */
    }
  }, [p.id, p.status, load]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { data, refresh };
}

export default function Publications() {
  const posts = useSiege((s) => s.posts);
  const accounts = useSiege((s) => s.accounts);
  const role = useAuth((s) => s.user?.role);
  const canPublish = DEMO || role !== 'geologue';

  const byTime = (a: Post, b: Post) => a.publishAt.localeCompare(b.publishAt);
  const lists = {
    publie: posts.filter((p) => p.status === 'publie').sort((a, b) => -byTime(a, b)),
    planifie: posts.filter((p) => p.status === 'planifie').sort(byTime),
    a_valider: posts.filter((p) => p.status === 'a_valider').sort(byTime),
  };
  const [tab, setTab] = useState<keyof typeof lists>(() => (lists.a_valider.length ? 'a_valider' : lists.publie.length || !lists.planifie.length ? 'publie' : 'planifie'));
  const [openId, setOpenId] = useState<string | null>(null);
  const open = posts.find((p) => p.id === openId);
  const labels = { publie: 'En ligne', planifie: 'Programmées', a_valider: 'À valider' };

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Publications</h1>
          <p>Ce qui est en ligne, avec les réactions et les commentaires. Ce qui est programmé, ou attend une validation.</p>
        </div>
        <Link className="btn primary" to="/reseaux">Nouvelle publication</Link>
      </div>

      <div className="tabs">
        {(Object.keys(labels) as (keyof typeof lists)[]).map((k) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {labels[k]} <span>{lists[k].length}</span>
          </button>
        ))}
      </div>

      {!lists[tab].length ? (
        <div className="empty-line">{tab === 'publie' ? 'Rien en ligne pour l’instant.' : tab === 'planifie' ? 'Rien de programmé.' : 'Rien à valider.'}</div>
      ) : tab === 'publie' ? (
        <div className="pcards">
          {lists.publie.map((p) => <OnlineCard key={p.id} p={p} accounts={accounts} onOpen={() => setOpenId(p.id)} />)}
        </div>
      ) : (
        <div className="card list-card">
          {lists[tab].map((p) => <PendingRow key={p.id} p={p} accounts={accounts} canPublish={canPublish} />)}
        </div>
      )}

      {open ? <Detail p={open} accounts={accounts} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}

/** Une publication en ligne : vignette, texte, et les chiffres de chaque réseau. */
function OnlineCard({ p, accounts, onOpen }: { p: Post; accounts: SocialAccount[]; onOpen: () => void }) {
  const { data } = useEngagement(p);
  const at = Object.values(p.published ?? {})[0]?.at ?? p.publishAt;
  return (
    <button className="pcard" onClick={onOpen}>
      <div className="pcard-img">{p.thumb ? <img src={p.thumb} alt="" /> : null}{p.kind === 'video' ? <span className="badge-video">Vidéo</span> : null}</div>
      <div className="pcard-body">
        <b>{p.headline}</b>
        <span className="tiny">{when(at)}</span>
        <p className="clamp">{p.caption}</p>
        <div className="pcard-stats">
          {p.accounts.map((id) => {
            const net = netOf(id, accounts);
            const s = data?.[id];
            return (
              <span key={id} className="stat">
                <i style={{ background: NETWORKS[net].color }} />
                {NETWORKS[net].label}
                <span className="nums"><Heart size={14} /> {s?.likes ?? '–'} <MessageCircle size={14} /> {s?.commentsCount ?? '–'}</span>
              </span>
            );
          })}
        </div>
      </div>
    </button>
  );
}

/** Fenêtre d'une publication en ligne : texte à modifier, commentaires et réponses, suppression. */
function Detail({ p, accounts, onClose }: { p: Post; accounts: SocialAccount[]; onClose: () => void }) {
  const load = useSiege((s) => s.load);
  const { data, refresh } = useEngagement(p);
  const [net, setNet] = useState(p.accounts[0]);
  const [caption, setCaption] = useState(p.caption);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const saveText = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await call<{ results: Record<string, string> }>('POST', `/posts/${encodeURIComponent(p.id)}/caption`, { caption });
      const notes = Object.entries(r.results).filter(([, v]) => v !== 'ok').map(([id, v]) => `${NETWORKS[netOf(id, accounts)].label} : ${v}`);
      setMsg({ ok: !notes.length, text: notes.length ? notes.join(' ') : 'Texte modifié.' });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const del = async () => {
    if (!confirm('Supprimer cette publication sur Facebook, Instagram et ici ? C’est définitif.')) return;
    setBusy(true);
    try {
      const r = await call<{ results?: Record<string, string> }>('DELETE', `/posts/${encodeURIComponent(p.id)}`);
      const notes = Object.entries(r.results ?? {}).filter(([, v]) => v !== 'ok').map(([, v]) => v);
      if (notes.length) alert(notes.join('\n'));
      await load();
      onClose();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
      setBusy(false);
    }
  };

  const stats = data?.[net];
  const link = p.published?.[net]?.link;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={p.headline}>
        <button className="icon-btn sheet-close" aria-label="Fermer" onClick={onClose}><X size={18} /></button>
        <div className="sheet-side">
          {p.thumb ? <img src={p.thumb} alt="" className="sheet-img" /> : null}
          <b>{p.headline}</b>
          <span className="tiny">{p.kind === 'video' ? 'Vidéo' : 'Affiche'} · en ligne depuis le {when(Object.values(p.published ?? {})[0]?.at ?? p.publishAt)}{p.author ? ` · ${p.author}` : ''}</span>
          <div className="sheet-links">
            {p.accounts.map((id) => p.published?.[id]?.link ? <a key={id} href={p.published[id].link} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Voir sur {NETWORKS[netOf(id, accounts)].label}</a> : null)}
          </div>
          <button className="btn danger sm" disabled={busy} onClick={del}><Trash2 size={15} /> Supprimer partout</button>
        </div>

        <div className="sheet-main">
          <div className="field">
            <label htmlFor="cap">Texte de la publication</label>
            <textarea id="cap" className="input" rows={5} value={caption} onChange={(e) => setCaption(e.target.value)} />
            <div className="row between wrap">
              <span className="tiny">Instagram ne permet pas de modifier le texte depuis une autre application : la modification part sur Facebook.</span>
              <button className="btn primary sm" disabled={busy || caption.trim() === p.caption.trim() || !caption.trim()} onClick={saveText}>Enregistrer</button>
            </div>
            {msg ? <div className={'notice' + (msg.ok ? ' ok' : ' warn')}>{msg.text}</div> : null}
          </div>

          <div className="sheet-net">
            <div className="tabs small">
              {p.accounts.map((id) => (
                <button key={id} className={net === id ? 'on' : ''} onClick={() => setNet(id)}>
                  {NETWORKS[netOf(id, accounts)].label}
                  <span><Heart size={12} /> {data?.[id]?.likes ?? '–'} · <MessageCircle size={12} /> {data?.[id]?.commentsCount ?? '–'}</span>
                </button>
              ))}
            </div>
            {stats?.error ? <div className="notice warn">{stats.error}</div> : null}
            {DEMO ? <p className="muted">Mode démo : les réactions et les commentaires s’affichent avec le serveur.</p> : !data ? <p className="tiny">Chargement des commentaires…</p> : !stats?.comments?.length ? (
              <p className="muted">Pas encore de commentaire.{link ? <> <a href={link} target="_blank" rel="noreferrer">Voir la publication</a></> : null}</p>
            ) : (
              <div className="comments">
                {stats.comments.map((c) => <CommentItem key={c.id} c={c} postId={p.id} accountId={net} onDone={refresh} />)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CommentItem({ c, postId, accountId, onDone }: { c: Comment; postId: string; accountId: string; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await call('POST', `/posts/${encodeURIComponent(postId)}/reply`, { accountId, commentId: c.id, message: text });
      setText('');
      setOpen(false);
      await onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="cmt">
      <div className="cmt-av">{c.author.replace('@', '').slice(0, 1).toUpperCase()}</div>
      <div className="cmt-body">
        <div><b>{c.author}</b> <span className="tiny">{ago(c.at)}{c.likes ? ` · ${c.likes} j’aime` : ''}</span></div>
        <div>{c.text}</div>
        {c.replies.map((r) => (
          <div key={r.id} className="cmt reply">
            <div className="cmt-av sm">{r.author.replace('@', '').slice(0, 1).toUpperCase()}</div>
            <div className="cmt-body"><div><b>{r.author}</b> <span className="tiny">{ago(r.at)}</span></div><div>{r.text}</div></div>
          </div>
        ))}
        {open ? (
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <input className="input" style={{ height: 42 }} autoFocus placeholder="Votre réponse…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && text.trim() && void send()} />
            <button className="btn primary sm" disabled={busy || !text.trim()} onClick={send}>Répondre</button>
          </div>
        ) : (
          <button className="linkish" onClick={() => setOpen(true)}>Répondre</button>
        )}
        {err ? <div className="err">{err}</div> : null}
      </div>
    </div>
  );
}

/** Publication programmée ou à valider. */
function PendingRow({ p, accounts, canPublish }: { p: Post; accounts: SocialAccount[]; canPublish: boolean }) {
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
        <div className="tiny">{p.kind === 'video' ? 'Vidéo' : 'Affiche'} · {when(p.publishAt)}{p.author ? ` · ${p.author}` : ''}</div>
        <div className="row wrap" style={{ gap: 14, marginTop: 6 }}>
          {p.accounts.map((id) => {
            const net = netOf(id, accounts);
            return <span key={id} className="net"><i style={{ background: NETWORKS[net].color }} />{NETWORKS[net].label}{p.published?.[id] ? ' ✓' : ''}</span>;
          })}
        </div>
        {errors.map(([id, m]) => <div key={id} className="err" style={{ marginTop: 6 }}>{NETWORKS[netOf(id, accounts)].label} : {m}</div>)}
        {err ? <div className="err" style={{ marginTop: 6 }}>{err}</div> : null}
      </div>
      <div className="post-act">
        {busy ? <span className="tiny">En cours…</span> : null}
        {!busy && canPublish && p.status === 'a_valider' ? <button className="btn primary sm" onClick={run(() => approve(p))}>Valider</button> : null}
        {!busy && canPublish && p.status === 'planifie' ? <button className="btn ghost sm" onClick={run(() => publishNow(p))}>{errors.length ? 'Réessayer' : 'Publier maintenant'}</button> : null}
        {!busy ? <button className="linkish danger-text" onClick={() => confirm('Supprimer cette publication ?') && run(() => removePost(p.id))()}>Supprimer</button> : null}
      </div>
    </div>
  );
}
