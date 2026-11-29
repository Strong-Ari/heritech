import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSiege, MISSIONS, uid, now } from '~/store';
import { DEMO, useAuth } from '~/api';
import { received } from '~/lib';
import { SocialPreview } from '~/components/SocialPreview';
import { submitPost } from '~/publishing';
import { FORMATS, HASHTAGS, NETWORKS, TEMPLATES, buildFacts, designFromFact, renderThumb, risks, shrinkPhoto, videoMime, type Design, type MediaKind, type NetworkId } from '~/social';

const plusDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

/** Pastille de couleur + nom du réseau. */
export function Net({ network }: { network: NetworkId }) {
  return (
    <span className="net">
      <i style={{ background: NETWORKS[network].color }} />
      {NETWORKS[network].label}
    </span>
  );
}

export default function Reseaux() {
  const points = useSiege((s) => s.points);
  const campaigns = useSiege((s) => s.campaigns);
  const accounts = useSiege((s) => s.accounts);
  const role = useAuth((s) => s.user?.role);
  const canPublish = DEMO || role === 'communication' || role === 'admin';

  // Chiffres du terrain, pour remplir l'affiche en un clic.
  const soil = received(points).filter((p) => p.kind === 'prelevement');
  const grid = MISSIONS[0].planned;
  const done = grid.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < 20)).length;
  const pct = Math.round((done / Math.max(1, grid.length)) * 100);
  const informed = new Set(campaigns.flatMap((c) => c.recipients.filter((r) => r.sentAt).map((r) => r.locality))).size;
  const next = campaigns.filter((c) => c.date >= plusDays(0)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const facts = useMemo(
    () => buildFacts({ pct, samples: soil.length, localities: informed, nextVisit: { date: next?.date ?? plusDays(4), places: next ? [...new Set(next.recipients.map((r) => r.locality))] : ['Kouassikro'] } }),
    [pct, soil.length, informed, next],
  );
  const numbers = facts.filter((f) => f.template !== 'annonce');
  const visit = facts.find((f) => f.template === 'annonce')!;

  const [kind, setKind] = useState<MediaKind>('affiche');
  const [design, setDesign] = useState<Design>(() => designFromFact(numbers[0], 'carre'));
  const [factId, setFactId] = useState(numbers[0].id);
  const [caption, setCaption] = useState(numbers[0].caption + '\n\n' + HASHTAGS);
  const [chosen, setChosen] = useState<string[] | null>(null); // null : tous les comptes
  const [later, setLater] = useState(false);
  const [date, setDate] = useState(plusDays(1));
  const [time, setTime] = useState('18:00');
  const [busy, setBusy] = useState<string | null>(null);
  const [done_, setDone] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const set = (p: Partial<Design>) => setDesign((d) => ({ ...d, ...p }));
  const targets = accounts.filter((a) => (chosen ?? accounts.map((x) => x.id)).includes(a.id));
  const template = design.template === 'progression' ? 'chiffre' : design.template;
  const warn = risks(caption + ' ' + design.headline + ' ' + design.sub);
  const vm = videoMime();

  const applyFact = (id: string) => {
    const f = facts.find((x) => x.id === id)!;
    setFactId(id);
    setDesign((d) => ({ ...designFromFact(f, d.format), photo: d.photo }));
    setCaption(f.caption + '\n\n' + HASHTAGS);
  };
  const setTemplate = (t: keyof typeof TEMPLATES) => {
    if (t === 'annonce') applyFact(visit.id);
    else if (t === 'chiffre') applyFact(numbers[0].id);
    else set({ template: 'photo', headline: 'Sur le terrain', sub: `Permis d’Anta Mining`, figure: '' });
  };
  const setKindTo = (k: MediaKind) => {
    setKind(k);
    set({ format: k === 'video' ? 'story' : 'carre' });
  };

  const send = async () => {
    setProblem(null);
    if (!targets.length) return setProblem('Choisissez Facebook, Instagram ou les deux.');
    if (template === 'photo' && !design.photo) return setProblem('Ajoutez une photo.');
    const publishAt = later ? new Date(`${date}T${time}`).toISOString() : now();
    if (later && Date.parse(publishAt) < Date.now()) return setProblem('Cette date est déjà passée.');
    setBusy('Préparation…');
    try {
      const p = await submitPost(
        { id: uid(), accounts: targets.map((a) => a.id), kind, design, thumb: await renderThumb(design), template: factId, headline: design.headline, figure: design.figure, caption, status: canPublish ? 'planifie' : 'a_valider', publishAt },
        setBusy,
      );
      const failed = Object.keys(p.errors ?? {}).length;
      setDone(
        !canPublish ? 'Envoyée à la communication pour validation.'
        : p.status === 'publie' ? (DEMO ? 'Mode démo : rien n’est parti pour de vrai.' : 'C’est en ligne.')
        : failed ? 'La publication a échoué sur un compte. Voir le détail dans Publications.'
        : `Programmée pour le ${new Date(publishAt).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`,
      );
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (done_) {
    return (
      <div className="page narrow-s">
        <div className="card done-card">
          <h1>{done_}</h1>
          <div className="row">
            <Link className="btn primary" to="/reseaux/publications">Voir les publications</Link>
            <button className="btn ghost" onClick={() => { setDone(null); setDesign((d) => ({ ...d, photo: undefined })); }}>Nouvelle publication</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Publier</h1>
          <p>Une affiche ou une courte vidéo pour la page Facebook et le compte Instagram de LEA.</p>
        </div>
      </div>

      {!accounts.length ? (
        <div className="notice" style={{ marginBottom: 20, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>Aucun compte connecté pour l’instant.</span>
          <Link className="btn primary sm" to="/reseaux/comptes">Connecter Facebook et Instagram</Link>
        </div>
      ) : null}

      <div className="pub">
        <div className="card pub-form">
          <div className="field">
            <label>Type</label>
            <div className="row wrap">
              <div className="seg">
                <button className={kind === 'affiche' ? 'on' : ''} onClick={() => setKindTo('affiche')}>Affiche</button>
                <button className={kind === 'video' ? 'on' : ''} onClick={() => setKindTo('video')}>Vidéo</button>
              </div>
              {kind === 'affiche' ? (
                <div className="seg">
                  {(['carre', 'portrait'] as const).map((f) => <button key={f} className={design.format === f ? 'on' : ''} onClick={() => set({ format: f })}>{FORMATS[f].label}</button>)}
                </div>
              ) : <span className="tiny">Vidéo verticale de 12 secondes (Reels).</span>}
            </div>
            {kind === 'video' && vm?.ext !== 'mp4' ? <span className="err">Ce navigateur ne sait pas créer de MP4 : utilisez Chrome ou Edge à jour.</span> : null}
          </div>

          <div className="field">
            <label>Modèle</label>
            <div className="seg" style={{ alignSelf: 'flex-start' }}>
              {(Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[]).map((t) => <button key={t} className={template === t ? 'on' : ''} onClick={() => setTemplate(t)}>{TEMPLATES[t]}</button>)}
            </div>
          </div>

          {template === 'chiffre' ? (
            <>
              <div className="field">
                <label htmlFor="fact">Chiffre du terrain</label>
                <select id="fact" className="input" value={factId} onChange={(e) => applyFact(e.target.value)}>
                  {numbers.map((f) => <option key={f.id} value={f.id}>{f.figure} {f.sub}</option>)}
                </select>
              </div>
              <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
                <div className="field" style={{ width: 120 }}><label htmlFor="fg">Chiffre</label><input id="fg" className="input" value={design.figure} onChange={(e) => set({ figure: e.target.value })} /></div>
                <div className="field" style={{ flex: 1 }}><label htmlFor="sb">Phrase</label><input id="sb" className="input" value={design.sub} onChange={(e) => set({ sub: e.target.value })} /></div>
              </div>
            </>
          ) : null}
          {template === 'photo' ? (
            <label className="btn ghost" style={{ alignSelf: 'flex-start' }}>
              {design.photo ? 'Changer la photo' : 'Choisir une photo'}
              <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ photo: await shrinkPhoto(f) }); }} />
            </label>
          ) : null}
          <div className="field"><label htmlFor="hl">Titre</label><input id="hl" className="input" value={design.headline} onChange={(e) => set({ headline: e.target.value })} /></div>
          {template === 'annonce' ? (
            <>
              <div className="row" style={{ gap: 12 }}>
                <div className="field" style={{ flex: 1 }}><label htmlFor="dt">Quand</label><input id="dt" className="input" value={design.date ?? ''} onChange={(e) => set({ date: e.target.value })} /></div>
                <div className="field" style={{ flex: 1 }}><label htmlFor="pl">Où</label><input id="pl" className="input" value={design.place ?? ''} onChange={(e) => set({ place: e.target.value })} /></div>
              </div>
              <div className="field"><label htmlFor="sb">Détail</label><input id="sb" className="input" value={design.sub} onChange={(e) => set({ sub: e.target.value })} /></div>
            </>
          ) : null}
          {template === 'photo' ? <div className="field"><label htmlFor="sb">Sous-titre</label><input id="sb" className="input" value={design.sub} onChange={(e) => set({ sub: e.target.value })} /></div> : null}

          <hr />

          <div className="field">
            <label htmlFor="cp">Texte de la publication</label>
            <textarea id="cp" className="input" rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} />
            <span className={'tiny' + (caption.length > 2200 ? ' err' : '')}>{caption.length} / 2200</span>
          </div>
          {warn.map((r) => <div key={r} className="notice warn">{r}</div>)}

          {accounts.length ? (
            <div className="field">
              <label>Où</label>
              <div className="row wrap" style={{ gap: 20 }}>
                {accounts.map((a) => {
                  const on = targets.some((t) => t.id === a.id);
                  return (
                    <label key={a.id} className="tick">
                      <input type="checkbox" checked={on} onChange={() => setChosen(on ? targets.filter((t) => t.id !== a.id).map((t) => t.id) : [...targets.map((t) => t.id), a.id])} />
                      <Net network={a.network} /> <span className="tiny">{a.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="field">
            <label>Quand</label>
            <div className="row wrap" style={{ gap: 20 }}>
              <label className="tick"><input type="radio" checked={!later} onChange={() => setLater(false)} /> {canPublish ? 'Maintenant' : 'Dès la validation'}</label>
              <label className="tick"><input type="radio" checked={later} onChange={() => setLater(true)} /> Plus tard</label>
              {later ? (
                <span className="row" style={{ gap: 8 }}>
                  <input type="date" className="input" style={{ width: 'auto', height: 44 }} value={date} onChange={(e) => setDate(e.target.value)} />
                  <input type="time" className="input" style={{ width: 'auto', height: 44 }} value={time} onChange={(e) => setTime(e.target.value)} />
                </span>
              ) : null}
            </div>
          </div>

          {problem ? <div className="notice warn">{problem}</div> : null}
          {busy ? <div className="notice">{busy}</div> : null}
          <button className="btn primary lg" disabled={!!busy || !accounts.length || warn.length > 0 || caption.length > 2200 || (kind === 'video' && vm?.ext !== 'mp4')} onClick={send}>
            {!canPublish ? 'Envoyer pour validation' : later ? 'Programmer' : 'Publier maintenant'}
          </button>
        </div>

        <div className="pub-preview">
          <SocialPreview design={design} kind={kind} maxHeight={kind === 'video' ? 620 : 560} />
        </div>
      </div>
    </div>
  );
}
