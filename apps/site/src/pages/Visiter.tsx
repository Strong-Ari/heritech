import { useRef, useState } from 'react';
import { ArrowLeft, Footprints } from 'lucide-react';
import { Flyover, CAMERAS, type FlyoverHandle, type Pick } from '~/components/Flyover';
import { CHAPTERS } from '~/pages/Visite';
import { stats } from '~/data';

/** Où l'on arrive sur le site à pied, selon ce qu'on a touché sur la carte. */
type Lieu = 'entree' | 'decape' | 'bassin' | 'prelevement';
const text = (id: string) => CHAPTERS.find((c) => c.id === id)?.text ?? '';
const day = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

const Legend = () => (
  <div style={{ display: 'grid', gap: 8, marginTop: 20, fontSize: 14.5, color: 'rgba(255,255,255,.8)' }}>
    {[
      ['#0B63B6', 'Point prélevé et validé', true],
      ['transparent', 'Point prévu, pas encore prélevé', true],
      ['rgba(46,158,91,.55)', 'Zone décapée', false],
      ['rgba(185,133,62,.6)', 'Bas-fond', false],
    ].map(([c, label, dot]) => (
      <div key={label as string} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <i style={{ width: 14, height: 14, borderRadius: dot ? '50%' : 4, background: c as string, border: '2px solid #fff', flex: 'none' }} />
        {label as string}
      </div>
    ))}
  </div>
);

const Row = ({ k, v }: { k: string; v: string }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,.12)', fontSize: 15.5 }}>
    <span style={{ color: 'rgba(255,255,255,.62)' }}>{k}</span>
    <b style={{ textAlign: 'right' }}>{v}</b>
  </div>
);

export default function Visiter() {
  const map = useRef<FlyoverHandle>(null);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [walk, setWalk] = useState<Lieu | null>(null);

  const onPick = (p: Pick | null) => {
    setPicked(p);
    map.current?.mark(p ? p.at : null);
    if (p) map.current?.fly({ center: p.at, zoom: 17.2, pitch: 62, bearing: 20 }, 1800);
  };
  const back = () => { setPicked(null); map.current?.mark(null); map.current?.fly(CAMERAS.overview, 2200); };

  const lieu: Lieu = !picked ? 'entree' : picked.kind === 'stripped' ? 'decape' : picked.kind === 'lowland' ? 'bassin' : 'prelevement';
  const p = picked?.props ?? {};

  let title = 'Choisissez où aller';
  let body: React.ReactNode = (
    <>
      <p style={{ color: 'rgba(255,255,255,.82)', fontSize: 16, margin: '12px 0 0' }}>Touchez un point ou une zone sur la carte pour voir ce qu’on y fait, puis entrez sur le site à pied.</p>
      <Legend />
      <div className="ground">Glissez pour tourner, pincez pour zoomer. Les points bleus sont déjà prélevés : {stats.grid} % de la grille est réalisée.</div>
    </>
  );
  let cta = 'Entrer sur le site d’orpaillage';

  if (picked?.kind === 'sample') {
    title = `Point ${p.reference ?? ''}`;
    cta = 'Entrer sur le site à ce point';
    body = (
      <div style={{ marginTop: 14 }}>
        <Row k="Profondeur" v={p.depthCm ? `${p.depthCm} cm` : '—'} />
        <Row k="Sol" v={p.soilType || '—'} />
        <Row k="Régolithe" v={p.regolith || '—'} />
        <Row k="Poids prélevé" v={p.weightKg ? `${p.weightKg} kg` : '—'} />
        <Row k="Prélevé le" v={p.collectedAt ? day(p.collectedAt) : '—'} />
        <Row k="Géologue" v={p.geologist ?? '—'} />
        <p style={{ color: 'rgba(255,255,255,.7)', fontSize: 14.5, margin: '14px 0 0' }}>Fiche remplie sur la tablette, même sans réseau, puis validée au siège.</p>
      </div>
    );
  } else if (picked?.kind === 'grid') {
    title = 'Point prévu';
    cta = 'Entrer sur le site à ce point';
    body = <p style={{ color: 'rgba(255,255,255,.82)', fontSize: 16, margin: '12px 0 0' }}>{text('grille')}</p>;
  } else if (picked?.kind === 'stripped') {
    title = 'La zone décapée';
    cta = 'Entrer dans la zone décapée';
    body = <p style={{ color: 'rgba(255,255,255,.82)', fontSize: 16, margin: '12px 0 0' }}>{text('decapee')}</p>;
  } else if (picked?.kind === 'lowland') {
    title = 'Le bas-fond';
    cta = 'Aller au bassin et aux déblais';
    body = <p style={{ color: 'rgba(255,255,255,.82)', fontSize: 16, margin: '12px 0 0' }}>{text('basfond')}</p>;
  }

  return (
    <div className="visit">
      <Flyover ref={map} initial={CAMERAS.overview} onPick={onPick} />
      <div className="panel">
        <div style={{ color: 'var(--yellow)', fontWeight: 600, fontSize: 14 }}>Visite du permis</div>
        <h1 style={{ marginTop: 8 }}>{title}</h1>
        <div style={{ overflowY: 'auto' }}>{body}</div>
        <div className="controls" style={{ flexWrap: 'wrap' }}>
          <button className="btn light" onClick={() => setWalk(lieu)} style={{ border: 0, cursor: 'pointer' }}><Footprints size={19} /> {cta}</button>
          {picked ? <button className="btn line sm" onClick={back} style={{ cursor: 'pointer' }}><ArrowLeft size={17} /> Vue d’ensemble</button> : null}
        </div>
      </div>

      {walk ? (
        <div style={{ position: 'absolute', inset: 0, zIndex: 20, background: '#10151a' }}>
          <iframe title="Visite du site" src={`/terrain/index.html?lieu=${walk}`} allow="fullscreen; autoplay; encrypted-media; picture-in-picture" style={{ width: '100%', height: '100%', border: 0, display: 'block' }} />
          <button className="btn light sm" onClick={() => setWalk(null)} style={{ position: 'absolute', right: 16, top: 16, zIndex: 21, border: 0, cursor: 'pointer' }}>
            <ArrowLeft size={17} /> Retour à la carte
          </button>
        </div>
      ) : null}
    </div>
  );
}
