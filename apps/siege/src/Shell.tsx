import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AtSign, CalendarDays, ClipboardCheck, ExternalLink, LayoutDashboard, Map, Megaphone, Menu, MessageCircle, Table2, Users } from 'lucide-react';
import { useEffect } from 'react';
import { useSiege } from '~/store';
import { DEMO, useAuth } from '~/api';
import { received } from '~/lib';

export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'http://localhost:5174';

const ROLE = { geologue: 'Géologue', superviseur: 'Superviseur géologue', communication: 'Communication', admin: 'Administrateur' } as const;

export function Shell() {
  const points = useSiege((s) => s.points);
  const load = useSiege((s) => s.load);
  const error = useSiege((s) => s.error);
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  // Les fiches arrivent des tablettes à tout moment : on rafraîchit toutes les 8 secondes.
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 8000);
    return () => clearInterval(t);
  }, [load]);
  const name = user?.name ?? 'Dr S. Kouamé';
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
    { to: '/relais', label: 'Relais communautaires', Icon: Users },
    { to: '/messages', label: 'Messages WhatsApp', Icon: MessageCircle },
  ];
  const toValidate = useSiege((s) => s.posts.filter((p) => p.status === 'a_valider').length);
  const nav3 = [
    { to: '/reseaux', label: 'Publier', Icon: Megaphone, end: true },
    { to: '/reseaux/publications', label: 'Publications', Icon: CalendarDays, count: toValidate },
    { to: '/reseaux/comptes', label: 'Comptes', Icon: AtSign },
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
        <div className="group">Communautés</div>
        {nav2.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}>
            <Icon size={19} />
            {label}
          </NavLink>
        ))}
        <div className="group">Réseaux sociaux</div>
        {nav3.map(({ to, label, Icon, end, count }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}>
            <Icon size={19} />
            {label}
            {count ? <span className="count">{count}</span> : null}
          </NavLink>
        ))}
        <a className="nav" href={`${SITE_URL}/visite`} target="_blank" rel="noreferrer">
          <ExternalLink size={19} />
          Visite du site
        </a>
        <div className="me">
          <div className="av">{name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</div>
          <div>
            {name}
            <small>{ROLE[user?.role ?? 'superviseur']}</small>
            {!DEMO ? <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={(e) => { e.stopPropagation(); logout(); }}>Se déconnecter</button> : null}
          </div>
        </div>
      </aside>
      <main className="main" key={loc.pathname}>
        {error ? <div style={{ margin: '12px 24px 0', padding: '10px 14px', borderRadius: 8, background: 'var(--red-tint)', color: 'var(--red)' }}>{error}</div> : null}
        <Outlet />
      </main>
    </div>
  );
}
