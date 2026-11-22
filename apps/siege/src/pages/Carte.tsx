import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { useSiege, SITE, MISSIONS } from '~/store';
import { received, summary, dateTime, STATUS_LABEL, sheetRows } from '~/lib';
import { LeafMap, Legend, statusOf } from '~/components/LeafMap';

export default function Carte() {
  const points = useSiege((s) => s.points);
  const got = useMemo(() => received(points), [points]);
  const [base, setBase] = useState<'satellite' | 'plan'>('satellite');
  const [kind, setKind] = useState<'all' | 'prelevement' | 'affleurement'>('all');
  const [team, setTeam] = useState('all');
  const [grid, setGrid] = useState(true);
  const [selId, setSelId] = useState<string | null>(null);
  const shown = got.filter((p) => (kind === 'all' || p.kind === kind) && (team === 'all' || p.team === team));
  const sel = got.find((p) => p.id === selId) ?? null;

  return (
    <div className="page" style={{ maxWidth: 'none', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div className="head">
        <div>
          <h1>Carte des sites</h1>
          <p>{SITE.name}, {SITE.permitNo}. {shown.length} fiches affichées.</p>
        </div>
        <div className="row wrap">
          <div className="seg">
            {(['all', 'prelevement', 'affleurement'] as const).map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'all' ? 'Tout' : k === 'prelevement' ? 'Sol' : 'Affleurements'}</button>)}
          </div>
          <select className="input" value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Équipe">
            <option value="all">Toutes les équipes</option>
            {['E1', 'E2', 'E3', 'E4'].map((t) => <option key={t} value={t}>Équipe {t}</option>)}
          </select>
          <label className="row tiny"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Grille prévue</label>
          <div className="seg">
            <button className={base === 'satellite' ? 'on' : ''} onClick={() => setBase('satellite')}>Satellite</button>
            <button className={base === 'plan' ? 'on' : ''} onClick={() => setBase('plan')}>Plan</button>
          </div>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 520, height: 'calc(100vh - 190px)', position: 'relative' }}>
        <LeafMap site={SITE} points={shown} base={base} selectedId={selId} onSelect={setSelId} showPlanned={grid ? MISSIONS[0].planned : undefined} />
        {sel ? (
          <div className="card" style={{ position: 'absolute', top: 12, right: 12, width: 340, zIndex: 500, boxShadow: 'var(--shadow-pop)', maxHeight: 'calc(100% - 24px)', overflowY: 'auto' }}>
            <div className="row between">
              <div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{sel.reference}</div>
                <div className="tiny">{sel.geologist}, {dateTime(sel.collectedAt)}</div>
              </div>
              <button className="btn ghost sm" aria-label="Fermer" onClick={() => setSelId(null)}><X size={16} /></button>
            </div>
            <div className="row" style={{ margin: '10px 0' }}>
              <span className={'chip ' + statusOf(sel)}>{STATUS_LABEL[statusOf(sel)]}</span>
              <span className="muted">{summary(sel)}</span>
            </div>
            <table className="t">
              <tbody>{sheetRows(sel).slice(0, 9).map(([en, fr, v]) => <tr key={en}><td className="tiny">{fr}</td><td style={{ fontWeight: 600 }}>{v}</td></tr>)}</tbody>
            </table>
            {sel.validation === 'en_attente' ? <Link className="btn primary" style={{ marginTop: 12, width: '100%', justifyContent: 'center' }} to="/validation">Aller à la validation <ArrowRight size={16} /></Link> : null}
          </div>
        ) : null}
      </div>
      <div style={{ paddingTop: 12 }}><Legend /></div>
    </div>
  );
}
