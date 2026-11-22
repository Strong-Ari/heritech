import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ClipboardCheck, ExternalLink, LayoutDashboard, Map, Megaphone, Menu, Table2, Users } from 'lucide-react';
import { PEOPLE, useSiege } from '~/store';
import { received } from '~/lib';

export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'http://localhost:5174';

export function Shell() {
  const points = useSiege((s) => s.points);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const queue = received(points).filter((p) => p.validation === 'en_attente').length;
  const nav = [
    { to: '/', label: 'Tableau de bord', Icon: LayoutDashboard, end: true },
    { to: '/validation', label: 'Validation', Icon: ClipboardCheck, count: queue },
    { to: '/carte', label: 'Carte des sites', Icon: Map },
    { to: '/fiches', label: 'Fiches et exports', Icon: Table2 },
  ];
  const nav2 = [
    { to: '/villages', label: 'Villages', Icon: Users },
    { to: '/contenus', label: 'Contenus réseaux', Icon: Megaphone },
  ];
  return (
    <div className="shell">
      <div className="mobilebar">
        <button aria-label="Menu" onClick={() => setOpen(true)}>
          <Menu />
        </button>
        <img src="/brand/lea-mark.png" alt="LEA" />
        <b>HeriTech Siège</b>
      </div>
      <aside className={'side' + (open ? ' open' : '')} onClick={() => setOpen(false)}>
        <div className="brand">
          <img src="/brand/lea-mark.png" alt="Lagune Exploration Afrique" />
          <div>
            <b>HeriTech</b>
            <span>Siège, Lagune Exploration Afrique</span>
          </div>
        </div>
        <div className="group">Exploration</div>
        {nav.map(({ to, label, Icon, end, count }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}>
            <Icon size={19} />
            {label}
            {count ? <span className="count">{count}</span> : null}
          </NavLink>
        ))}
        <div className="group">Communautés et communication</div>
        {nav2.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}>
            <Icon size={19} />
            {label}
          </NavLink>
        ))}
        <a className="nav" href={`${SITE_URL}/visite`} target="_blank" rel="noreferrer">
          <ExternalLink size={19} />
          Visite du site
        </a>
        <div className="me">
          <div className="av">SK</div>
          <div>
            {PEOPLE.supervisor}
            <small>Superviseur géologue</small>
          </div>
        </div>
      </aside>
      <main className="main" key={loc.pathname}>
        <Outlet />
      </main>
    </div>
  );
}
