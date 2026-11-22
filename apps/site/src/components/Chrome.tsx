import { Link, NavLink } from 'react-router-dom';

export const SIEGE_URL = import.meta.env.VITE_SIEGE_URL ?? 'http://localhost:5173';

export function Header() {
  return (
    <header className="top">
      <div className="wrap">
        <Link to="/" aria-label="Accueil"><img src="/brand/lea-logo-dark.png" alt="Lagune Exploration Afrique" /></Link>
        <nav>
          <NavLink to="/" end className="hide-sm">Le projet</NavLink>
          <NavLink to="/visite">Visite 3D</NavLink>
          <NavLink to="/communautes">Communautés</NavLink>
          <a href={SIEGE_URL} className="btn line sm hide-sm">Espace siège</a>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div className="cols">
          <div>
            <img src="/brand/lea-logo-dark.png" alt="Lagune Exploration Afrique" />
            <p style={{ maxWidth: 360 }}>Exploration minière en Côte d’Ivoire. Le terrain, le siège et les villages voisins partagent la même information.</p>
          </div>
          <div>
            <b>Le projet</b>
            <div><Link to="/visite">Visite 3D du permis</Link></div>
            <div><Link to="/communautes">Informations pour les villages</Link></div>
            <div><a href={SIEGE_URL}>Espace siège</a></div>
          </div>
          <div>
            <b>Contact</b>
            <div>Abidjan, Plateau</div>
            <div>Ligne villages : 07 00 00 00 00</div>
          </div>
        </div>
        <div className="legal">Prototype réalisé par l’équipe HeriTech (ESATIC) pour l’In’Tech Challenge 2026. Les chiffres, villages et personnes cités sont des données de démonstration.</div>
      </div>
    </footer>
  );
}
