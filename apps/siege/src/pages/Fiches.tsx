import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Mountain, Search, Shovel } from 'lucide-react';
import { useSiege, SITE } from '~/store';
import { received, summary, dateTime, STATUS_LABEL, csv, download, fmtCoord } from '~/lib';
import { statusOf, type Status } from '~/components/LeafMap';
import { COLOURS } from '@/domain/codes';
import type { GeoPoint } from '@/domain/types';

const SOIL_COLUMNS = ['GPS WPT ID', 'Easting', 'Northing', 'RL (m)', 'Down slope direction', 'Sample N°', 'Weight (kg)', 'Depth (cm)', 'Colour', 'Type', 'Moist', 'Quartz', 'O/C', 'S/C', 'OX', 'Regolith regime', 'Landscape location', 'Vegetation', 'Termiteria', 'Comments', 'Date', 'Geologist', 'Team', 'Status'];

export default function Fiches() {
  const points = useSiege((s) => s.points);
  const [params] = useSearchParams();
  const [f, setF] = useState<'all' | Status>((params.get('f') as Status) ?? 'all');
  const [q, setQ] = useState('');
  const got = useMemo(() => received(points).sort((a, b) => b.collectedAt.localeCompare(a.collectedAt)), [points]);
  const rows = got.filter((p) => (f === 'all' || statusOf(p) === f) && (!q || [p.reference, p.soil?.sampleNo, p.geologist, p.team].some((x) => x?.toLowerCase().includes(q.toLowerCase()))));

  const exportCsv = () => {
    const soil = rows.filter((p) => p.kind === 'prelevement');
    download(`geochimie-sol-${SITE.zoneCode}.csv`, csv([SOIL_COLUMNS, ...soil.map((p) => { const s = p.soil!; return [p.position.wptId || p.reference, fmtCoord(p.position.easting), fmtCoord(p.position.northing), p.position.rl != null ? Math.round(p.position.rl) : '', s.downSlope, s.sampleNo, s.weightKg, s.depthCm, s.colour, s.soilType, s.moist, s.quartz, s.oc ? 'Y' : '', s.sc ? 'Y' : '', s.ox ? 'Y' : '', s.regolith, s.landscape, s.vegetation, s.termiteria ? 'Y' : '', p.comment, p.collectedAt.slice(0, 10), p.geologist, p.team, STATUS_LABEL[statusOf(p)]]; })]), 'text/csv');
  };
  const exportGeojson = () => {
    const fc = { type: 'FeatureCollection', features: rows.map((p: GeoPoint) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.position.lon, p.position.lat] }, properties: { reference: p.reference, kind: p.kind, easting: Math.round(p.position.easting), northing: Math.round(p.position.northing), status: statusOf(p), team: p.team, geologist: p.geologist, date: p.collectedAt, ...(p.soil ?? {}), ...(p.outcrop ?? {}) } })) };
    download(`heritech-${SITE.zoneCode}.geojson`, JSON.stringify(fc, null, 1), 'application/geo+json');
  };

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Fiches et exports</h1>
          <p>{rows.length} fiches. Les exports reprennent les colonnes de la fiche papier de LEA, en UTM 30N, pour Excel, Surfer, MapInfo et QGIS.</p>
        </div>
        <div className="row">
          <button className="btn ghost" onClick={exportGeojson}><Download size={17} /> GeoJSON (SIG)</button>
          <button className="btn primary" onClick={exportCsv}><Download size={17} /> CSV fiche Géochimie sol</button>
        </div>
      </div>
      <div className="card" style={{ padding: 0 }}>
        <div className="row wrap between" style={{ padding: 14, borderBottom: '1px solid var(--rule)' }}>
          <div className="seg">
            {(['all', 'sent', 'fix', 'valid'] as const).map((k) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{k === 'all' ? 'Toutes' : STATUS_LABEL[k]}</button>)}
          </div>
          <div className="row" style={{ position: 'relative' }}>
            <Search size={17} style={{ position: 'absolute', left: 10, color: 'var(--ink-mute)' }} />
            <input className="input" style={{ paddingLeft: 34, width: 280 }} placeholder="Référence, échantillon, géologue" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="t">
            <thead><tr><th></th><th>Référence</th><th>Description</th><th className="num">Easting</th><th className="num">Northing</th><th>Équipe</th><th>Date</th><th>État</th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const sw = COLOURS.items.find((c) => c.code === p.soil?.colour)?.swatch;
                const st = statusOf(p);
                return (
                  <tr key={p.id}>
                    <td style={{ width: 52 }}><div className="ico" style={{ width: 34, height: 34 }}>{p.kind === 'prelevement' ? <Shovel size={16} /> : <Mountain size={16} />}{sw ? <span className="sw" style={{ background: sw, width: 12, height: 12 }} /> : null}</div></td>
                    <td className="ref">{p.reference}<div className="tiny">{p.soil?.sampleNo}</div></td>
                    <td>{summary(p)}{st === 'fix' ? <div className="tiny" style={{ color: 'var(--red)' }}>« {p.supervisorComment} »</div> : null}</td>
                    <td className="num">{fmtCoord(p.position.easting)}</td>
                    <td className="num">{fmtCoord(p.position.northing)}</td>
                    <td>{p.team}, {p.geologist}</td>
                    <td className="tiny">{dateTime(p.collectedAt)}</td>
                    <td><span className={'chip ' + st}>{STATUS_LABEL[st]}</span></td>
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
