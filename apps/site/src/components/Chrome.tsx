import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

export function Header() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    // l'en-tête s'efface quand on descend, revient dès qu'on remonte
    const on = () => { const y = window.scrollY; setScrolled(y > 40); setHidden(y > 200 && y > last); last = y; };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  // transparent sur le film de l'accueil et le haut de la page localités, plein ailleurs
  const overlay = (pathname === '/' || pathname === '/communautes') && !scrolled;
  return (
    <header className={'top' + (overlay ? '' : ' solid') + (hidden ? ' hide' : '')}>
      <div className="wrap">
        <Link to="/" aria-label="Accueil"><img className="logo-light" src="/brand/lea-logo-dark.png" alt="Lagune Exploration Afrique" /><img className="logo-dark" src="/brand/lea-logo.png" alt="Lagune Exploration Afrique" /></Link>
        <nav>
          <NavLink to="/" end className="hide-sm">Le projet</NavLink>
          <NavLink to="/visite" className="hide-sm">Survol 3D</NavLink>
          <NavLink to="/communautes">Localités</NavLink>
          <NavLink to="/visiter" className="btn light sm">Visiter le site</NavLink>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer>
      <div className="wordmark" aria-hidden="true">HeriTech</div>
      <div className="wrap">
        <div className="close">
          <h2 data-a="title"><span>Le chantier d’Anta Mining, comme si vous y marchiez.</span></h2>
          <Link to="/visiter" className="btn light">Visiter le site</Link>
        </div>
        <div className="cols">
          <div>
            <img src="/brand/lea-logo-dark.png" alt="Lagune Exploration Afrique" />
            <p style={{ maxWidth: 380, margin: 0 }}>Exploration minière en Côte d’Ivoire. Le terrain, le siège et les localités voisines partagent la même information.</p>
          </div>
          <div>
            <b>Le projet</b>
            <div><Link to="/visiter">Visiter le site</Link></div>
            <div><Link to="/visite">Survol 3D du permis</Link></div>
            <div><Link to="/communautes">Informations pour les localités</Link></div>
          </div>
          <div>
            <b>Contact</b>
            <div>Abidjan, Plateau</div>
            <div>Ligne localités : 07 00 00 00 00</div>
          </div>
        </div>
        <div className="legal">Prototype réalisé par l’équipe HeriTech (ESATIC) pour l’In’Tech Challenge 2026. Les chiffres, localités et personnes cités sont des données de démonstration.</div>
      </div>
    </footer>
  );
}
