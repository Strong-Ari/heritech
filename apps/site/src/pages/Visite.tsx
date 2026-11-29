import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footprints, Pause, Play } from 'lucide-react';
import { Flyover, CAMERAS, type Camera, type FlyoverHandle } from '~/components/Flyover';
import { centre, stripped, lowland } from '~/data';

const c = (r: [number, number][]) => [r.slice(0, -1).reduce((a, p) => a + p[0], 0) / (r.length - 1), r.slice(0, -1).reduce((a, p) => a + p[1], 0) / (r.length - 1)] as [number, number];

export const CHAPTERS: { id: string; title: string; text: string; cam: Camera }[] = [
  { id: 'vue', title: 'Le permis vu du ciel', text: 'Un peu plus d’un kilomètre carré de forêt secondaire et de cultures, au nord de Bongouanou. Le trait bleu marque la limite du permis de recherche.', cam: CAMERAS.overview },
  { id: 'grille', title: 'La grille de prélèvement', text: 'Tous les 100 mètres, une équipe creuse une petite fosse et prélève deux kilos de sol. Les points bleus sont les échantillons déjà validés par le siège.', cam: { center: [centre[0], centre[1] - 0.0015], zoom: 16.2, pitch: 55, bearing: 10 } },
  { id: 'decapee', title: 'La zone décapée', text: 'Ici, la couche de surface a été retirée pour observer la roche. Les géologues y relèvent la direction et le pendage des structures.', cam: { center: c(stripped), zoom: 17.2, pitch: 65, bearing: -40 } },
  { id: 'basfond', title: 'Le bas-fond', text: 'Zone humide encore à prospecter. Les prélèvements y attendent la saison sèche pour ne pas abîmer les cultures.', cam: { center: c(lowland), zoom: 16.8, pitch: 60, bearing: 60 } },
  { id: 'relief', title: 'Le relief du site', text: 'Le relief est exagéré pour qu’on lise les pentes : elles guident l’écoulement de l’eau, et donc la dispersion des éléments dans le sol.', cam: { center: centre, zoom: 15.4, pitch: 76, bearing: 150 } },
];

export default function Visite() {
  const map = useRef<FlyoverHandle>(null);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);

  const go = (k: number) => {
    setI(k);
    map.current?.fly(CHAPTERS[k].cam);
  };

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => go((i + 1) % CHAPTERS.length), 7000);
    return () => clearTimeout(t);
  }, [playing, i]);

  return (
    <div className="visit">
      <Flyover ref={map} initial={CHAPTERS[0].cam} />
      <div className="panel">
        <div style={{ color: 'var(--yellow)', fontWeight: 600, fontSize: 14 }}>Survol 3D du permis Anta Mining</div>
        <h1 style={{ marginTop: 8 }}>{CHAPTERS[i].title}</h1>
        <p style={{ color: 'rgba(255,255,255,.82)', fontSize: 16, margin: '12px 0 0' }}>{CHAPTERS[i].text}</p>
        <div className="chapters">
          {CHAPTERS.map((ch, k) => (
            <button key={ch.id} className={'chapter' + (k === i ? ' on' : '')} onClick={() => { setPlaying(false); go(k); }}>
              <span className="num">{String(k + 1).padStart(2, '0')}</span>
              <b>{ch.title}</b>
            </button>
          ))}
          <Link to="/visiter" className="ground" style={{ display: 'flex', gap: 10, alignItems: 'center', color: '#fff', textDecoration: 'none' }}><Footprints size={18} style={{ flex: 'none', color: 'var(--yellow)' }} /> Marcher sur le site en 3D, avec les vidéos tournées pendant l’immersion</Link>
        </div>
        <div className="controls">
          <button className="btn light sm" onClick={() => setPlaying((p) => !p)}>{playing ? <Pause size={17} /> : <Play size={17} />} {playing ? 'Pause' : 'Visite guidée'}</button>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,.6)', alignSelf: 'center' }}>Glissez pour tourner, pincez pour zoomer.</span>
        </div>
      </div>
    </div>
  );
}
