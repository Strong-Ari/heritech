import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardCheck, PencilLine, Tablet } from 'lucide-react';
import { useSiege, SITE, MISSIONS } from '~/store';
import { received, dateTime, fmt } from '~/lib';
import { LeafMap, Legend } from '~/components/LeafMap';

const TEAMS = [
  { team: 'E1', who: 'K. Yao' },
  { team: 'E2', who: 'A. Koffi' },
  { team: 'E3', who: 'M. Traoré' },
  { team: 'E4', who: 'S. N’Guessan' },
];

export default function Dashboard() {
  const points = useSiege((s) => s.points);
  const activity = useSiege((s) => s.activity);
  const got = useMemo(() => received(points), [points]);
  const soil = got.filter((p) => p.kind === 'prelevement');
  const queue = got.filter((p) => p.validation === 'en_attente').length;
  const valid = got.filter((p) => p.validation === 'validee').length;
  const fix = got.filter((p) => p.validation === 'a_corriger').length;
  const mission = MISSIONS[0];
  const done = mission.planned.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < 20)).length;
  const pct = done / mission.planned.length;

  // samples per day and team, last 5 days with data
  const days = [...new Set(soil.map((p) => p.collectedAt.slice(0, 10)))].sort().slice(-5);
  const perDay = days.map((d) => ({ d, by: TEAMS.map((t) => soil.filter((p) => p.collectedAt.startsWith(d) && p.team === t.team).length) }));
  const max = Math.max(1, ...perDay.map((x) => x.by.reduce((a, b) => a + b, 0)));
  const shades = ['#075697', '#3B82C4', '#8DB8E0', '#C9DDF0'];

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Tableau de bord</h1>
          <p>
            {SITE.name}, {mission.name.toLowerCase()}. Données reçues des tablettes jusqu’à la dernière synchronisation.
          </p>
        </div>
        <Link to="/validation" className="btn primary">
          <ClipboardCheck size={18} /> Valider {queue} fiche{queue > 1 ? 's' : ''}
        </Link>
      </div>

      <div className="grid g4">
        <div className="card kpi">
          <div className="l">Avancement de la grille</div>
          <div className="v">{Math.round(pct * 100)} %</div>
          <div className="bar"><i style={{ width: `${pct * 100}%` }} /></div>
          <div className="d">{done} points faits sur {mission.planned.length}</div>
        </div>
        <Link to="/validation" className="card kpi" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="l">À valider</div>
          <div className="v">{queue}</div>
          <div className="d row">Ouvrir la file de validation <ArrowRight size={14} /></div>
        </Link>
        <div className="card kpi">
          <div className="l">Validées</div>
          <div className="v">{fmt(valid)}</div>
          <div className="d">Versées dans la base de LEA</div>
        </div>
        <Link to="/fiches?f=fix" className="card kpi" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="l">Corrections en attente</div>
          <div className="v" style={{ color: fix ? 'var(--red)' : undefined }}>{fix}</div>
          <div className="d row">Renvoyées aux géologues <ArrowRight size={14} /></div>
        </Link>
      </div>

      <div className="grid g21" style={{ marginTop: 16 }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div className="row between" style={{ padding: '16px 20px 12px' }}>
            <h2 style={{ margin: 0 }}>Le permis aujourd’hui</h2>
            <Link to="/carte" className="btn ghost sm">Ouvrir la carte <ArrowRight size={15} /></Link>
          </div>
          <div style={{ height: 380, padding: '0 12px' }}>
            <LeafMap site={SITE} points={got} showPlanned={mission.planned} />
          </div>
          <div style={{ padding: '12px 20px 16px' }}><Legend /></div>
        </div>

        <div className="card">
          <h2>Dernières activités</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {activity.slice(0, 7).map((a) => (
              <div key={a.id} className="row" style={{ alignItems: 'flex-start' }}>
                <div className="ico" style={{ width: 32, height: 32 }}>{a.who.startsWith('Tablette') ? <Tablet size={16} /> : <PencilLine size={16} />}</div>
                <div>
                  <div style={{ fontWeight: 600 }}>{a.what}</div>
                  <div className="tiny">{a.who}, {dateTime(a.at)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2>Prélèvements par jour et par équipe</h2>
          <svg viewBox={`0 0 ${days.length * 90 + 40} 220`} width="100%" role="img" aria-label="Prélèvements par jour">
            {perDay.map((x, i) => {
              let y = 190;
              const total = x.by.reduce((a, b) => a + b, 0);
              return (
                <g key={x.d}>
                  {x.by.map((n, t) => {
                    const h = (n / max) * 160;
                    y -= h;
                    return <rect key={t} x={40 + i * 90} y={y} width={52} height={Math.max(0, h - 1)} fill={shades[t]} rx={2} />;
                  })}
                  <text x={66 + i * 90} y={y - 6} textAnchor="middle" fontSize="13" fontWeight="700" fill="#0d0d0d">{total}</text>
                  <text x={66 + i * 90} y={210} textAnchor="middle" fontSize="12" fill="#6b7682">{new Date(x.d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</text>
                </g>
              );
            })}
            <line x1="30" x2={days.length * 90 + 30} y1="190" y2="190" stroke="#d8dee5" />
          </svg>
          <div className="legend">{TEAMS.map((t, i) => <span key={t.team}><i style={{ background: shades[i], borderColor: shades[i], borderRadius: 2 }} />Équipe {t.team}</span>)}</div>
        </div>

        <div className="card">
          <h2>Équipes de terrain</h2>
          <table className="t">
            <thead>
              <tr><th>Équipe</th><th>Géologue</th><th className="num">Fiches</th><th className="num">À corriger</th><th>Dernier envoi</th></tr>
            </thead>
            <tbody>
              {TEAMS.map((t) => {
                const mine = points.filter((p) => p.team === t.team);
                const sent = received(mine);
                const last = sent.map((p) => p.updatedAt).sort().pop();
                const waiting = mine.length - sent.length;
                return (
                  <tr key={t.team}>
                    <td className="ref">{t.team}</td>
                    <td>{t.who}</td>
                    <td className="num">{sent.length}{waiting ? <span className="tiny"> (+{waiting} sur la tablette)</span> : null}</td>
                    <td className="num">{sent.filter((p) => p.validation === 'a_corriger').length || '—'}</td>
                    <td className="tiny">{last ? dateTime(last) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
