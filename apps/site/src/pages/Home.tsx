import { Link } from 'react-router-dom';
import { Footprints, Phone } from 'lucide-react';
import { Flyover, CAMERAS } from '~/components/Flyover';
import { Drone } from '~/components/Drone';
import { centre, stats } from '~/data';
import { CHAPTERS } from '~/pages/Visite';
import { useMotion } from '~/components/motion';

const NEWS = [
  { date: '18 novembre 2026', figure: `${stats.grid} %`, title: 'La campagne de géochimie avance à Anta Mining', text: 'Plus de la moitié de la grille de prélèvement est réalisée. Chaque échantillon est géolocalisé et vérifié au siège le jour même.' },
  { date: '13 novembre 2026', figure: `${stats.villages}`, title: 'Les localités voisines prévenues avant les travaux', text: 'Un SMS et un message vocal en agni, baoulé ou dioula annoncent chaque passage d’équipe, avec un numéro pour poser ses questions.' },
  { date: '6 novembre 2026', figure: '0', title: 'Le terrain passe au numérique', text: 'Les géologues remplissent leurs fiches sur tablette, même sans réseau. Le siège reçoit les données sans ressaisie.' },
];
const WORDS = ['Bongouanou', 'Kouassikro', 'Abronamoué', 'N’Guessankro', 'Géochimie des sols', 'Grille de 100 mètres', 'Fiches hors ligne', 'Latérite', 'Saprolite', 'Affleurements'];

const dms = (v: number, pos: string, neg: string) => {
  const a = Math.abs(v), d = Math.floor(a), m = Math.round((a - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′ ${v >= 0 ? pos : neg}`;
};

/** Coupe du sol dessinée : les couches que voit le géologue, et les points prélevés. */
function Strata() {
  const layers = [
    ['#4f7a3a', 0, 46, 'Végétation et sol'], ['#b4532a', 46, 74, 'Latérite'], ['#d38b4b', 120, 70, 'Graviers'], ['#e4c9a0', 190, 88, 'Roche altérée'], ['#8c7a68', 278, 82, 'Roche saine'],
  ] as const;
  return (
    <svg className="strata" data-a="scale" viewBox="0 0 600 360" role="img" aria-label="Coupe du sol : latérite, graviers, roche altérée et roche saine, avec trois fosses de prélèvement">
      <defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#23808f" /><stop offset="1" stopColor="#ebb898" /></linearGradient></defs>
      <rect width="600" height="360" fill="url(#sky)" />
      {layers.map(([c, y, h], i) => (
        <path key={i} className="layer" style={{ ['--d' as any]: `${i * 0.12}s` }} fill={c}
          d={`M0 ${y + 40 + Math.sin(i) * 6} C150 ${y + 30} 300 ${y + 52} 600 ${y + 36} L600 360 L0 360 Z`} />
      ))}
      {[90, 210, 330].map((x, i) => (
        <g key={x}>
          <rect x={x - 9} y={70 + i * 4} width="18" height={110 + i * 30} rx="4" fill="rgba(16,34,47,.55)" />
          <circle className="pt" cx={x} cy={64 + i * 4} r="9" fill="#ffc800" stroke="#fff" strokeWidth="3" style={{ animationDelay: `${i * 0.4}s` }} />
        </g>
      ))}
      {layers.slice(1).map(([, y, , label]) => (
        <text key={label} className="tag" x="586" y={y + 64} textAnchor="end" fill="#fff" fontSize="15" fontWeight="600" fontFamily="Archivo, sans-serif" style={{ paintOrder: 'stroke', stroke: 'rgba(16,34,47,.35)', strokeWidth: 3 }}>{label}</text>
      ))}
    </svg>
  );
}

export default function Home() {
  useMotion();
  const wide = typeof window !== 'undefined' && window.innerWidth > 960;
  const total = 84, done = Math.round((total * stats.grid) / 100);
  return (
    <>
      <div className="hero" style={{ backgroundImage: 'url(/media/drone.jpg)' }}>
        <Drone poster="/media/drone.jpg" />
        <div className="shade" />
        <div className="coords">
          <b>Permis Anta Mining</b>
          <span className="num">{dms(centre[1], 'N', 'S')}, {dms(centre[0], 'E', 'O')}</span><br />
          Bongouanou, Côte d’Ivoire
        </div>
        <div className="content">
          <div className="wrap">
            <h1><span className="ln"><span>Explorer le sous-sol,</span></span><span className="ln"><span>en toute transparence</span></span></h1>
            <p>Le permis Anta Mining, au cœur de la forêt de Bongouanou, suivi au jour le jour par nos géologues et partagé avec les localités qui l’entourent.</p>
            <div className="ctas">
              <Link to="/visiter" className="btn light"><Footprints size={19} /> Visiter le site</Link>
              <Link to="/communautes" className="btn line">Informations pour les localités</Link>
            </div>
          </div>
        </div>
        {wide ? (
          <div className="gridcard" aria-label={`${stats.grid} % de la grille de prélèvement réalisée`}>
            <div className="row"><span className="big" data-count={stats.grid} data-suffix=" %">{stats.grid} %</span><small>grille réalisée</small></div>
            <div className="dots">{Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? 'on' : ''} style={{ animationDelay: `${1 + i * 0.012}s` }} />)}</div>
            <p>Un point tous les 100 mètres. En jaune, les échantillons déjà prélevés et validés.</p>
          </div>
        ) : null}
      </div>

      <div className="marquee" aria-hidden="true"><div className="track">{[...WORDS, ...WORDS].map((w, i) => <span key={i}>{w}</span>)}</div></div>

      <section id="projet">
        <div className="wrap method">
          <div>
            <span className="kicker" data-a="fade">Notre façon de travailler</span>
            <h2 className="title" data-a="title"><span>Une seule information, du terrain à la localité</span></h2>
            <div className="steps">
              <div className="step" data-a="up"><div className="n">1</div><div><h3>Sur le terrain</h3><p>Les géologues saisissent leurs fiches sur tablette, avec la position GPS, même loin de tout réseau.</p></div></div>
              <div className="step" data-a="up"><div className="n">2</div><div><h3>Au siège</h3><p>Le superviseur vérifie chaque fiche le jour même sur la carte du permis, puis la verse dans la base de LEA.</p></div></div>
              <div className="step" data-a="up"><div className="n">3</div><div><h3>Avec les localités</h3><p>Avant chaque passage d’équipe, les chefs et les relais sont prévenus par SMS et message vocal, dans leur langue.</p></div></div>
            </div>
          </div>
          <Strata />
        </div>
        <div className="wrap">
          <div className="figs">
            <div className="fig" data-a="up"><div className="v" data-count={stats.grid} data-suffix=" %">{stats.grid} %</div><div className="l">de la grille de prélèvement réalisée</div></div>
            <div className="fig" data-a="up"><div className="v" data-count={stats.samples}>{stats.samples}</div><div className="l">échantillons tracés du terrain au laboratoire</div></div>
            <div className="fig" data-a="up"><div className="v" data-count={stats.outcrops}>{stats.outcrops}</div><div className="l">affleurements cartographiés</div></div>
            <div className="fig" data-a="up"><div className="v" data-count={stats.villages}>{stats.villages}</div><div className="l">localités prévenues avant chaque passage</div></div>
          </div>
        </div>
      </section>

      <section className="panel-grad">
        <div className="wrap walk">
          <div>
            <span className="kicker light" data-a="fade">Visite à pied</span>
            <h2 className="title" data-a="title"><span>Marchez dans le site d’orpaillage</span></h2>
            <p className="lead" data-a="up">Le camp, la piste, la fosse en gradins et ses bassins d’eau jaune, reconstitués en 3D d’après notre visite d’immersion.</p>
            <ul className="ticks">
              <li data-a="up">Textures, ciel et végétation tirés de photos réelles</li>
              <li data-a="up">Sept points où regarder ce qui a été filmé sur place</li>
              <li data-a="up">Sur ordinateur, tablette ou téléphone</li>
            </ul>
            <Link to="/visiter" className="btn light" data-a="up"><Footprints size={19} /> Entrer sur le site</Link>
          </div>
          <div className="stack" data-a="fade">
            <figure><img src="/media/visite-camp.jpg" alt="Le camp en latérite et l’abri des cuves" loading="lazy" /><figcaption>Le camp</figcaption></figure>
            <figure><img src="/media/visite-fosse.jpg" alt="La fosse vue depuis son bord" loading="lazy" /><figcaption>Le bord de la fosse</figcaption></figure>
            <figure><img src="/media/visite-paroi.jpg" alt="Les gradins et le fond boueux de la fosse" loading="lazy" /><figcaption>Les gradins de la fosse</figcaption></figure>
          </div>
        </div>
      </section>

      <section>
        <div className="wrap tour">
          <div className="frame" data-a="clip">
            <Flyover initial={CAMERAS.overview} interactive={false} spin />
          </div>
          <div>
            <span className="kicker" data-a="fade">Survol 3D</span>
            <h2 className="title" data-a="title"><span>Le permis vu du ciel, sur son vrai relief</span></h2>
            <ol>{CHAPTERS.slice(0, 5).map((c) => <li key={c.id} data-a="up">{c.title}</li>)}</ol>
            <Link to="/visite" className="btn dark-line">Commencer le survol</Link>
          </div>
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="wrap">
          <span className="kicker" data-a="fade">Actualités</span>
          <h2 className="title" data-a="title"><span>Nouvelles du terrain</span></h2>
          <div className="news">
            {NEWS.map((n) => (
              <article key={n.title} data-a="up">
                <div className="head"><time>{n.date}</time><div className="fig-big">{n.figure}</div></div>
                <h3>{n.title}</h3>
                <p>{n.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="panel-navy">
        <svg className="contours" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M${-50 + i * 8} ${300 + i * 4} C ${250 - i * 10} ${120 - i * 18}, ${560 + i * 6} ${80 + i * 22}, ${760 + i * 8} ${260 - i * 6} S ${1100 - i * 12} ${520 + i * 10}, ${1260} ${360 + i * 14}`} />
          ))}
        </svg>
        <div className="wrap community">
          <div>
            <span className="kicker" data-a="fade" style={{ color: 'rgba(255,255,255,.75)' }}>Vous habitez près du permis ?</span>
            <h2 className="title" data-a="title"><span>Vous êtes prévenus avant chaque passage</span></h2>
            <p className="lead" data-a="up">Dates des prochains travaux, questions sur les prélèvements, champ ou piste abîmés : tout passe par la ligne localités et le chef de votre localité.</p>
          </div>
          <div className="line-card" data-a="up">
            <div className="meta"><Phone size={18} /> Ligne localités, appel gratuit</div>
            <div className="phone">07 00 00 00 00</div>
            <p style={{ opacity: 0.8, margin: '0 0 26px' }}>Du lundi au samedi, de 7 h à 18 h. En français, agni, baoulé et dioula.</p>
            <Link to="/communautes" className="btn light">Voir les prochains passages</Link>
          </div>
        </div>
      </section>
    </>
  );
}
