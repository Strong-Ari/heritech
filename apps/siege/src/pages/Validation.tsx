import { useMemo, useState } from 'react';
import { Check, CheckCheck, MessageSquareWarning, Mountain, Shovel, TriangleAlert } from 'lucide-react';
import { useSiege, SITE } from '~/store';
import { received, summary, sheetRows, dateTime } from '~/lib';
import { LeafMap } from '~/components/LeafMap';
import { warnings, findDuplicates } from '@/domain/rules';
import { COLOURS } from '@/domain/codes';

const REASONS = ['Profondeur à confirmer', 'Couleur incohérente avec le type de sol', 'Position hors de la grille prévue', 'Photo de la tranchée manquante', 'Numéro d’échantillon en double'];

export default function Validation() {
  const points = useSiege((s) => s.points);
  const validate = useSiege((s) => s.validate);
  const requestFix = useSiege((s) => s.requestFix);
  const queue = useMemo(() => received(points).filter((p) => p.validation === 'en_attente').sort((a, b) => a.collectedAt.localeCompare(b.collectedAt)), [points]);
  const [selId, setSelId] = useState<string | null>(queue[0]?.id ?? null);
  const [checked, setChecked] = useState<string[]>([]);
  const [fixing, setFixing] = useState(false);
  const [comment, setComment] = useState('');
  const sel = queue.find((p) => p.id === selId) ?? queue[0] ?? null;

  const next = () => {
    const i = queue.findIndex((p) => p.id === sel?.id);
    const n = queue[i + 1] ?? queue[i - 1] ?? null;
    setSelId(n?.id ?? null);
    setFixing(false);
    setComment('');
  };

  const warns = sel ? warnings(sel) : [];
  const dups = sel && sel.kind === 'prelevement' ? findDuplicates(points, 'prelevement', sel.siteId, sel.position.easting, sel.position.northing, 20, sel.id) : [];

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Validation des fiches</h1>
          <p>{queue.length ? `${queue.length} fiches reçues attendent votre décision. Une fiche validée est verrouillée sur la tablette.` : 'Aucune fiche en attente.'}</p>
        </div>
        <div className="row">
          {checked.length ? (
            <button className="btn ok" onClick={() => { validate(checked); setChecked([]); }}>
              <CheckCheck size={18} /> Valider la sélection ({checked.length})
            </button>
          ) : null}
        </div>
      </div>

      {queue.length === 0 ? (
        <div className="card notice ok">Tout est validé. Les prochaines fiches arriveront à la prochaine synchronisation des tablettes.</div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(300px, 380px) 1fr', alignItems: 'start' }}>
          <div className="card" style={{ padding: 8, maxHeight: 'calc(100vh - 160px)', overflowY: 'auto' }}>
            <label className="row" style={{ padding: '8px 12px' }}>
              <input type="checkbox" checked={checked.length === queue.length} onChange={(e) => setChecked(e.target.checked ? queue.map((p) => p.id) : [])} />
              <span className="tiny">Tout sélectionner</span>
            </label>
            {queue.map((p) => {
              const sw = COLOURS.items.find((c) => c.code === p.soil?.colour)?.swatch;
              const w = warnings(p).length;
              return (
                <div key={p.id} className={'list-item' + (p.id === sel?.id ? ' on' : '')} onClick={() => { setSelId(p.id); setFixing(false); }}>
                  <input type="checkbox" checked={checked.includes(p.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => setChecked((c) => (e.target.checked ? [...c, p.id] : c.filter((x) => x !== p.id)))} />
                  <div className="ico">{p.kind === 'prelevement' ? <Shovel size={18} /> : <Mountain size={18} />}{sw ? <span className="sw" style={{ background: sw }} /> : null}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row between"><span className="ref">{p.reference}</span>{w ? <TriangleAlert size={15} color="#b23a1e" /> : null}</div>
                    <div className="tiny">{summary(p)}, {p.geologist}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {sel ? (
            <div className="grid" style={{ gap: 16 }}>
              <div className="card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div>
                  <div className="row between wrap">
                    <div>
                      <div className="tiny">{sel.kind === 'prelevement' ? 'Prélèvement de sol' : 'Affleurement'}, version {sel.version}</div>
                      <div style={{ fontSize: 24, fontWeight: 700 }}>{sel.reference}</div>
                      <div className="muted">{sel.geologist}, équipe {sel.team}, {dateTime(sel.collectedAt)}</div>
                    </div>
                    <span className="chip sent">À valider</span>
                  </div>
                  <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {warns.map((w) => <div key={w} className="notice warn"><TriangleAlert size={18} /> À vérifier : {w}</div>)}
                    {dups.length ? <div className="notice warn"><TriangleAlert size={18} /> {dups.length} autre{dups.length > 1 ? 's' : ''} prélèvement{dups.length > 1 ? 's' : ''} à moins de 20 m ({dups[0].point.reference}).</div> : null}
                    {sel.duplicateReason ? <div className="notice">Doublon justifié par le géologue : {sel.duplicateReason}</div> : null}
                    {!warns.length && !dups.length ? <div className="notice ok"><Check size={18} /> Aucune incohérence détectée par les contrôles automatiques.</div> : null}
                  </div>
                </div>
                <div style={{ minHeight: 280, height: '100%' }}>
                  <LeafMap site={SITE} points={received(points)} selectedId={sel.id} focus={sel} />
                </div>
              </div>

              <div className="card" style={{ padding: 0 }}>
                <table className="t">
                  <thead><tr><th style={{ width: '32%' }}>Colonne de la fiche LEA</th><th style={{ width: '22%' }}>En français</th><th>Valeur</th></tr></thead>
                  <tbody>
                    {sheetRows(sel).map(([en, fr, v]) => (
                      <tr key={en}><td className="tiny">{en}</td><td className="muted">{fr}</td><td style={{ fontWeight: 600 }}>{v}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card">
                {fixing ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="field">
                      <label htmlFor="c">Message au géologue</label>
                      <textarea id="c" className="input" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ce qu’il faut vérifier ou corriger sur le terrain" />
                    </div>
                    <div className="row wrap">{REASONS.map((r) => <button key={r} className="btn ghost sm" onClick={() => setComment(r + '.')}>{r}</button>)}</div>
                    <div className="row">
                      <button className="btn danger" disabled={comment.trim().length < 5} onClick={() => { requestFix(sel.id, comment.trim()); next(); }}>
                        <MessageSquareWarning size={18} /> Envoyer la demande de correction
                      </button>
                      <button className="btn ghost" onClick={() => setFixing(false)}>Annuler</button>
                    </div>
                  </div>
                ) : (
                  <div className="row between wrap">
                    <span className="muted">La décision part vers la tablette du géologue à sa prochaine synchronisation.</span>
                    <div className="row">
                      <button className="btn ghost" onClick={() => setFixing(true)}><MessageSquareWarning size={18} /> Demander une correction</button>
                      <button className="btn ok" onClick={() => { validate([sel.id]); next(); }}><Check size={18} /> Valider la fiche</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
