import { Link } from 'react-router-dom';
import { Footprints, Phone } from 'lucide-react';
import { Flyover, CAMERAS } from '~/components/Flyover';
import { centre, stats } from '~/data';
import { CHAPTERS } from '~/pages/Visite';
import { useMotion } from '~/components/motion';

const NEWS = [
  { date: '18 novembre 2026', figure: `${stats.grid} %`, title: 'La campagne de géochimie avance à Anta Mining', text: 'Plus de la moitié de la grille de prélèvement est réalisée. Chaque échantillon est géolocalisé et vérifié au siège le jour même.' },
  { date: '13 novembre 2026', figure: `${stats.villages}`, title: 'Les localités voisines prévenues avant les travaux', text: 'Un SMS et un message vocal en agni, baoulé ou dioula annoncent chaque passage d’équipe, avec un numéro pour poser ses questions.' },
  { date: '6 novembre 2026', figure: '0', title: 'Le terrain passe au numérique', text: 'Les géologues remplissent leurs fiches sur tablette, même sans réseau. Le siège reçoit les données sans ressaisie.' },
];

const dms = (v: number, pos: string, neg: string) => {
  const a = Math.abs(v), d = Math.floor(a), m = Math.round((a - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′ ${v >= 0 ? pos : neg}`;
};

export default function Home() {
  useMotion();
  const wide = window.innerWidth > 960;
  return (
    <>
      <div className="hero">
        <div className="map"><Flyover initial={wide ? CAMERAS.hero : { ...CAMERAS.hero, zoom: 13.9, pitch: 55 }} spin interactive={false} showGrid labels={false} padding={() => (wide ? { left: window.innerWidth * 0.5 } : { bottom: window.innerHeight * 0.55 })} /></div>
        <div className="shade" />
        <div className="coords">
          <b>Permis Anta Mining</b>
          <span className="num">{dms(centre[1], 'N', 'S')}, {dms(centre[0], 'E', 'O')}</span><br />
          Bongouanou, Côte d’Ivoire
        </div>
        <div className="content">
          <div className="wrap">
            <h1 className="display"><span className="ln"><span>Explorer le sous-sol,</span></span><span className="ln"><span>en toute transparence</span></span></h1>
            <p>Le permis Anta Mining vu du ciel sur son vrai relief, suivi au jour le jour par nos géologues et partagé avec les localités qui l’entourent.</p>
            <div className="ctas">
              <Link to="/visiter" className="btn light"><Footprints size={19} /> Visiter le site</Link>
              <Link to="/communautes" className="btn line">Informations pour les localités</Link>
            </div>
          </div>
        </div>
        <div className="figbar">
          <div className="wrap">
            <div className="f"><span className="v" data-count={stats.grid} data-suffix=" %">{stats.grid} %</span><span className="l">de la grille de prélèvement réalisée</span></div>
            <div className="f"><span className="v" data-count={stats.samples}>{stats.samples}</span><span className="l">échantillons tracés du terrain au laboratoire</span></div>
            <div className="f"><span className="v" data-count={stats.outcrops}>{stats.outcrops}</span><span className="l">affleurements cartographiés</span></div>
            <div className="f"><span className="v" data-count={stats.villages}>{stats.villages}</span><span className="l">localités prévenues avant chaque passage</span></div>
          </div>
        </div>
      </div>

      <section id="projet">
        <div className="wrap method">
          <div className="head">
            <span className="kicker" data-a="fade">Notre façon de travailler</span>
            <h2 className="title" data-a="title"><span>Une seule information, du terrain à la localité</span></h2>
            <p className="lead" data-a="up">Ce que le géologue note dans la fosse est ce que le siège valide et ce que la localité voisine apprend. Sans ressaisie entre les trois.</p>
          </div>
          <div className="steps"><div data-a="rule" style={{ height: 1, background: "var(--ink)", marginTop: -1 }} />
            <div className="step" data-a="up"><div className="n">1</div><div><h3>Sur le terrain</h3><p>Les géologues saisissent leurs fiches sur tablette, avec la position GPS, même loin de tout réseau. Rien ne se perd entre le carnet et le bureau.</p></div></div>
            <div className="step" data-a="up"><div className="n">2</div><div><h3>Au siège</h3><p>Le superviseur vérifie chaque fiche le jour même, sur la carte du permis, puis la verse dans la base de LEA et les logiciels des géologues.</p></div></div>
            <div className="step" data-a="up"><div className="n">3</div><div><h3>Avec les localités</h3><p>Avant chaque passage d’équipe, les chefs et les relais sont prévenus par SMS et par message vocal, dans leur langue.</p></div></div>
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
            <Link to="/visite" className="link">Commencer le survol</Link>
          </div>
        </div>
      </section>

      <section className="stone">
        <div className="wrap">
          <span className="kicker" data-a="fade">Actualités</span>
          <h2 className="title" data-a="title"><span>Nouvelles du terrain</span></h2>
          <div className="news">
            {NEWS.map((n) => (
              <article key={n.title} data-a="up">
                <time>{n.date}</time>
                <div><h3>{n.title}</h3><p>{n.text}</p></div>
                <div className="fig">{n.figure}</div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="wrap community">
          <div>
            <span className="kicker" data-a="fade">Vous habitez près du permis ?</span>
            <h2 className="title" data-a="title"><span>Vous êtes prévenus avant chaque passage</span></h2>
            <p className="lead" data-a="up">Dates des prochains travaux, questions sur les prélèvements, champ ou piste abîmés : tout passe par la ligne localités et le chef de votre localité.</p>
          </div>
          <div className="line-card" data-a="up">
            <div className="meta"><Phone size={18} /> Ligne localités, appel gratuit</div>
            <div className="phone" data-a="title"><span>07 00 00 00 00</span></div>
            <p style={{ color: 'var(--ink-2)', margin: '0 0 26px' }}>Du lundi au samedi, de 7 h à 18 h. En français, agni, baoulé et dioula.</p>
            <Link to="/communautes" className="link">Voir les prochains passages</Link>
          </div>
        </div>
      </section>
    </>
  );
}
