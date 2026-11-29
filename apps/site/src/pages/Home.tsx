import { Link } from 'react-router-dom';
import { ArrowRight, Box, Phone } from 'lucide-react';
import { Flyover, CAMERAS } from '~/components/Flyover';
import { stats } from '~/data';
import { CHAPTERS } from '~/pages/Visite';
import { useReveal } from '~/components/reveal';

const NEWS = [
  { date: '18 novembre 2026', figure: `${stats.grid} %`, title: 'La campagne de géochimie avance à Anta Mining', text: 'Plus de la moitié de la grille de prélèvement est réalisée. Chaque échantillon est géolocalisé et vérifié au siège le jour même.' },
  { date: '13 novembre 2026', figure: `${stats.villages}`, title: 'Les localités voisines prévenues avant les travaux', text: 'Un SMS et un message vocal en agni, baoulé ou dioula annoncent chaque passage d’équipe, avec un numéro pour poser ses questions.' },
  { date: '6 novembre 2026', figure: '0', title: 'Le terrain passe au numérique', text: 'Les géologues remplissent leurs fiches sur tablette, même sans réseau. Le siège reçoit les données sans ressaisie.' },
];

export default function Home() {
  useReveal();
  return (
    <>
      <div className="hero">
        <Flyover initial={window.innerWidth > 900 ? CAMERAS.hero : { ...CAMERAS.hero, zoom: 13.9, pitch: 55 }} spin interactive={false} showGrid labels={false} padding={() => (window.innerWidth > 900 ? { left: window.innerWidth * 0.48 } : { bottom: window.innerHeight * 0.62 })} />
        <div className="shade" />
        <div className="content">
          <div className="wrap">
            <div className="inner">
              <div className="badge"><span className="dot" />Permis de recherche de Bongouanou</div>
              <h1>Explorer le sous-sol, <em>en toute transparence</em></h1>
              <p>Le projet Anta Mining vu du ciel, suivi au jour le jour par nos géologues, et partagé avec les localités qui l’entourent.</p>
              <div className="ctas">
                <Link to="/visiter" className="btn light"><Box size={19} /> Visiter</Link>
                <Link to="/communautes" className="btn line">Informations pour les localités</Link>
              </div>
            </div>
          </div>
        </div>
        <a className="scroll-hint" href="#projet" aria-label="Découvrir le projet"><span /></a>
        <div className="caption">Vue réelle du permis : imagerie satellite sur le relief</div>
      </div>

      <div className="band">
        <div className="wrap">
          <div className="figures">
            <div><div className="v">{stats.grid} %</div><div className="l">de la grille de prélèvement réalisée</div></div>
            <div><div className="v">{stats.samples}</div><div className="l">échantillons de sol tracés du terrain au laboratoire</div></div>
            <div><div className="v">{stats.outcrops}</div><div className="l">affleurements cartographiés</div></div>
            <div><div className="v">{stats.villages}</div><div className="l">localités informées avant chaque passage</div></div>
          </div>
          <div className="note">Chiffres de démonstration, calculés à partir des fiches reçues des tablettes.</div>
        </div>
      </div>

      <section id="projet">
        <div className="wrap">
          <div className="eyebrow">Notre façon de travailler</div>
          <h2 className="title" style={{ maxWidth: 760 }}>Une seule information, du terrain à la localité</h2>
          <div className="steps">
            <div className="step"><div className="n">01</div><h3>Sur le terrain</h3><p>Les géologues saisissent leurs fiches sur tablette, avec la position GPS, même loin de tout réseau. Rien ne se perd entre le carnet et le bureau.</p></div>
            <div className="step"><div className="n">02</div><h3>Au siège</h3><p>Le superviseur vérifie chaque fiche le jour même, sur la carte du permis, puis la verse dans la base de LEA et les logiciels des géologues.</p></div>
            <div className="step"><div className="n">03</div><h3>Avec les localités</h3><p>Avant chaque passage d’équipe, les chefs et les relais sont prévenus par SMS et par message vocal, dans leur langue.</p></div>
          </div>
        </div>
      </section>

      <section className="tour">
        <div className="wrap tour-grid">
          <div className="frame">
            <Flyover initial={CAMERAS.overview} interactive={false} spin />
          </div>
          <div>
            <div className="eyebrow" style={{ color: 'var(--yellow)' }}>Visite 3D</div>
            <h2 className="title">Survolez le permis comme si vous y étiez</h2>
            <ol>{CHAPTERS.slice(0, 5).map((c) => <li key={c.id}>{c.title}</li>)}</ol>
            <Link to="/visite" className="btn light">Commencer la visite <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>

      <section className="grey">
        <div className="wrap">
          <div className="eyebrow">Actualités</div>
          <h2 className="title">Nouvelles du terrain</h2>
          <div className="news">
            {NEWS.map((n) => (
              <article key={n.title}>
                <div className="vis"><b>{n.figure}</b></div>
                <div className="body"><time>{n.date}</time><h3>{n.title}</h3><p>{n.text}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="wrap community">
          <div>
            <div className="eyebrow">Vous habitez près du permis ?</div>
            <h2 className="title">Vous êtes prévenus avant chaque passage</h2>
            <p className="lead">Dates des prochains travaux, questions sur les prélèvements, champ ou piste abîmés : tout passe par la ligne localités et le chef de votre localité.</p>
            <Link to="/communautes" className="btn blue" style={{ marginTop: 24 }}>Voir les prochains passages <ArrowRight size={18} /></Link>
          </div>
          <div className="card">
            <div className="row" style={{ display: 'flex', gap: 10, alignItems: 'center', color: 'var(--ink-soft)' }}><Phone size={18} /> Ligne localités, appel gratuit</div>
            <div className="phone">07 00 00 00 00</div>
            <div style={{ color: 'var(--ink-soft)' }}>Du lundi au samedi, de 7 h à 18 h. En français, agni, baoulé et dioula.</div>
          </div>
        </div>
      </section>
    </>
  );
}
