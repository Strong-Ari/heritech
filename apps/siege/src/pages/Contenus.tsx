import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck, Download, Send, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useSiege, SITE, MISSIONS, uid, PEOPLE, type Network, type Post } from '~/store';
import { received, download } from '~/lib';

const NETS: Record<Network, { label: string; w: number; h: number }> = {
  linkedin: { label: 'LinkedIn', w: 1200, h: 627 },
  facebook: { label: 'Facebook', w: 1200, h: 630 },
  instagram: { label: 'Instagram', w: 1080, h: 1080 },
};
const STATUS: Record<Post['status'], [string, string]> = { brouillon: ['Brouillon', 'local'], a_valider: ['À valider', 'sent'], planifie: ['Planifié', 'valid'], publie: ['Publié', 'valid'] };

/** Contour-like lines, drawn once: a nod to the topographic maps of the geologists. */
function contours(w: number, h: number) {
  const paths: string[] = [];
  for (let k = 0; k < 9; k++) {
    let d = '';
    for (let x = -20; x <= w + 20; x += 40) {
      const y = h * 0.15 + k * (h * 0.09) + Math.sin(x / 140 + k * 0.7) * 26 + Math.sin(x / 57 + k) * 9;
      d += (x === -20 ? 'M' : 'L') + x + ' ' + y.toFixed(1) + ' ';
    }
    paths.push(d);
  }
  return paths;
}

export default function Contenus() {
  const points = useSiege((s) => s.points);
  const campaigns = useSiege((s) => s.campaigns);
  const posts = useSiege((s) => s.posts);
  const savePost = useSiege((s) => s.savePost);
  const got = received(points);
  const soil = got.filter((p) => p.kind === 'prelevement');
  const mission = MISSIONS[0];
  const done = mission.planned.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < 20)).length;
  const pct = Math.round((done / mission.planned.length) * 100);
  const villagesInformed = new Set(campaigns.filter((c) => c.status === 'envoyee').flatMap((c) => c.villageIds)).size;

  // What the data says this week, turned into post ideas
  const facts = useMemo(
    () => [
      { id: 'avancement', headline: 'Campagne de géochimie à Anta Mining', figure: `${pct} %`, sub: 'de la grille de prélèvement réalisée', caption: `La campagne de géochimie du permis d’${SITE.name} avance : ${pct} % de la grille est réalisée. Chaque échantillon est géolocalisé sur tablette et vérifié au siège le jour même.` },
      { id: 'echantillons', headline: 'Une semaine de terrain', figure: `${soil.length}`, sub: 'échantillons de sol prélevés et tracés', caption: `${soil.length} échantillons de sol prélevés cette semaine par nos quatre équipes de géologues à ${SITE.name}. Du terrain au laboratoire, chaque sac garde sa référence et sa position.` },
      { id: 'villages', headline: 'Informer avant de prospecter', figure: `${villagesInformed}`, sub: 'villages prévenus avant le passage des équipes', caption: `Avant chaque passage d’équipe, les villages voisins du permis sont prévenus par SMS et par message vocal dans leur langue. Cette semaine, ${villagesInformed} villages ont été informés.` },
      { id: 'zero-papier', headline: 'Le terrain passe au numérique', figure: '0', sub: 'fiche papier ressaisie au bureau', caption: 'Nos géologues remplissent désormais leurs fiches sur tablette, même sans réseau. Les données arrivent au siège sans ressaisie, avec moins d’erreurs.' },
    ],
    [pct, soil.length, villagesInformed],
  );

  const [net, setNet] = useState<Network>('linkedin');
  const [fact, setFact] = useState(facts[0]);
  const [headline, setHeadline] = useState(facts[0].headline);
  const [figure, setFigure] = useState(facts[0].figure);
  const [sub, setSub] = useState(facts[0].sub);
  const [caption, setCaption] = useState(facts[0].caption + '\n\n#Exploration #Géologie #CôteDIvoire #LEA');
  const [msg, setMsg] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [logo, setLogo] = useState<string>('');

  useEffect(() => {
    fetch('/brand/lea-logo-dark.png').then((r) => r.blob()).then((b) => { const fr = new FileReader(); fr.onload = () => setLogo(String(fr.result)); fr.readAsDataURL(b); });
  }, []);

  const pick = (f: (typeof facts)[number]) => {
    setFact(f);
    setHeadline(f.headline);
    setFigure(f.figure);
    setSub(f.sub);
    setCaption(f.caption + '\n\n#Exploration #Géologie #CôteDIvoire #LEA');
    setMsg(null);
  };

  // Confidentiality: never publish coordinates, sample numbers or names of staff
  const risks = [
    /\b\d{6}\b/.test(caption + headline) && 'Le texte contient un nombre à 6 chiffres : peut-être une coordonnée UTM.',
    /ANT-[A-Z0-9]+-\d+/.test(caption) && 'Le texte contient une référence d’échantillon.',
    /(Koffi|Yao|Traoré|N’Guessan)/.test(caption) && 'Le texte cite un géologue : demandez son accord.',
    /(g\/t|ppm|ppb|teneur)/i.test(caption) && 'Le texte parle de teneurs : information réservée, à faire valider par la direction.',
  ].filter(Boolean) as string[];

  const { w, h } = NETS[net];
  const square = w === h;
  const lines = useMemo(() => contours(w, h), [w, h]);

  const exportPng = async () => {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    c.toBlob((b) => b && download(`lea-${fact.id}-${net}.png`, b), 'image/png');
  };

  const submit = (status: Post['status']) => {
    savePost({ id: uid(), network: net, template: fact.id, headline, figure, caption, status, date: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10) });
    setMsg(status === 'a_valider' ? `Envoyé à ${PEOPLE.media} pour validation.` : 'Enregistré en brouillon.');
  };

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Contenus réseaux</h1>
          <p>Les chiffres du terrain deviennent des publications, prêtes à valider par la communication.</p>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '300px 1fr', alignItems: 'start' }}>
        <div className="card" style={{ padding: 8 }}>
          <div className="tiny" style={{ padding: '8px 12px' }}>Ce que disent les données cette semaine</div>
          {facts.map((f) => (
            <div key={f.id} className={'list-item' + (fact.id === f.id ? ' on' : '')} onClick={() => pick(f)} style={{ alignItems: 'flex-start' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--lea)', minWidth: 58 }}>{f.figure}</div>
              <div>
                <div style={{ fontWeight: 600 }}>{f.headline}</div>
                <div className="tiny">{f.sub}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="card" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(280px, 1fr)', gap: 20 }}>
          <div>
            <div className="row between" style={{ marginBottom: 10 }}>
              <div className="seg">{(Object.keys(NETS) as Network[]).map((n) => <button key={n} className={net === n ? 'on' : ''} onClick={() => setNet(n)}>{NETS[n].label}</button>)}</div>
              <button className="btn ghost sm" onClick={exportPng}><Download size={15} /> Image PNG</button>
            </div>
            <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} width="100%" style={{ borderRadius: 8, display: 'block', boxShadow: 'var(--shadow)' }}>
              <defs>
                <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#075697" /><stop offset="1" stopColor="#042f55" /></linearGradient>
              </defs>
              <rect width={w} height={h} fill="url(#bg)" />
              {lines.map((d, i) => <path key={i} d={d} fill="none" stroke="#ffffff" strokeOpacity={0.07 + (i % 3) * 0.03} strokeWidth={2} />)}
              <rect x={0} y={h - 10} width={w} height={10} fill="#FFC800" />
              <text x={70} y={square ? 150 : 120} fill="#ffffff" fillOpacity={0.8} fontFamily="Kumbh Sans, sans-serif" fontSize={30} fontWeight={600}>{`Permis ${SITE.name}`}</text>
              <text x={66} y={square ? 520 : 360} fill="#ffffff" fontFamily="Kumbh Sans, sans-serif" fontWeight={700} fontSize={square ? 260 : 210} letterSpacing={-6}>{figure}</text>
              <text x={70} y={square ? 610 : 430} fill="#ffffff" fontFamily="Kumbh Sans, sans-serif" fontSize={square ? 46 : 40} fontWeight={500}>{sub}</text>
              <text x={70} y={square ? 750 : 520} fill="#FFC800" fontFamily="Krona One, sans-serif" fontSize={square ? 40 : 30}>{headline}</text>
              {logo ? <image href={logo} x={w - (square ? 290 : 280) - 50} y={h - (square ? 230 : 210)} width={square ? 290 : 260} height={(square ? 290 : 260) * 0.61} /> : null}
            </svg>
            <div className="tiny" style={{ marginTop: 6 }}>{w} × {h} px, format conseillé pour {NETS[net].label}.</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field"><label htmlFor="hl">Titre</label><input id="hl" className="input" value={headline} onChange={(e) => setHeadline(e.target.value)} /></div>
            <div className="row" style={{ gap: 10 }}>
              <div className="field" style={{ width: 110 }}><label htmlFor="fg">Chiffre</label><input id="fg" className="input" value={figure} onChange={(e) => setFigure(e.target.value)} /></div>
              <div className="field" style={{ flex: 1 }}><label htmlFor="sb">Légende du chiffre</label><input id="sb" className="input" value={sub} onChange={(e) => setSub(e.target.value)} /></div>
            </div>
            <div className="field"><label htmlFor="cp">Texte de la publication</label><textarea id="cp" className="input" rows={7} value={caption} onChange={(e) => setCaption(e.target.value)} /></div>
            {risks.length ? risks.map((r) => <div key={r} className="notice warn"><TriangleAlert size={18} /> <span>{r}</span></div>) : <div className="notice ok"><ShieldCheck size={18} /> <span>Aucune donnée sensible : pas de coordonnée, de référence ni de teneur.</span></div>}
            {msg ? <div className="notice ok">{msg}</div> : null}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn ghost" onClick={() => submit('brouillon')}>Garder en brouillon</button>
              <button className="btn primary" disabled={risks.length > 0} onClick={() => submit('a_valider')}><Send size={16} /> Envoyer en validation</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Calendrier des publications</h2>
        <table className="t">
          <thead><tr><th>Date</th><th>Réseau</th><th>Publication</th><th>État</th><th></th></tr></thead>
          <tbody>
            {posts.map((p) => (
              <tr key={p.id}>
                <td className="tiny">{new Date(p.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                <td>{NETS[p.network].label}</td>
                <td><b>{p.figure}</b> {p.headline}<div className="tiny" style={{ maxWidth: 520 }}>{p.caption.split('\n')[0]}</div></td>
                <td><span className={'chip ' + STATUS[p.status][1]}>{STATUS[p.status][0]}</span></td>
                <td>{p.status === 'a_valider' ? <button className="btn ok sm" onClick={() => savePost({ ...p, status: 'planifie' })}><CalendarCheck size={15} /> Valider et planifier</button> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
