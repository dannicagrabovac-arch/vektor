import { useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import Logo from './Logo';
import { useTheme } from '../lib/theme';
import { useAuth } from '../lib/auth';

// Zajednički "shell" sa bočnom trakom (admin, firma, mentor i učenik).
// groups: [{ title, items: [{ to, icon, label, count?, end?, hash? }] }]
export default function Shell({ groups, me, home = '/', children, logoutTo = '/prijava', lock = false }) {
  const { dark, toggle } = useTheme();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname, loc.search]);
  return (
    <div className="appshell" style={{ minHeight: '100vh', display: 'flex', flexWrap: 'wrap', alignItems: 'stretch' }}>
      <aside className={`side${open ? ' open' : ''}`} style={{ flex: '1 1 248px', maxWidth: 264 }}>
        <Link className="brand" to={home} aria-label="Vektor početna">
          <Logo size={40} />
          <span>Vektor</span>
        </Link>
        <button type="button" className="burger" aria-label={open ? 'Zatvori meni' : 'Otvori meni'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <Icon name={open ? 'x' : 'menu'} size={22} />
        </button>
        <nav className="nav" aria-label="Glavni meni">
          {groups.map((g) => (
            <div key={g.title || 'g'} style={{ display: 'contents' }}>
              {g.title && <div className="navh">{g.title}</div>}
              {g.items.map((it) => (
                <NavLink
                  key={it.label}
                  to={it.to}
                  end={it.end}
                  className={({ isActive }) => `navi${isActive && !it.hash ? ' on' : ''}${it.sub ? ' sub' : ''}`}
                >
                  <Icon name={it.icon} size={18} />
                  <span className="lab">{it.label}</span>
                  {it.count > 0 && <span className="cnt">{it.count}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidefoot">
          <button className="navi" onClick={toggle}>
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
            <span className="lab">{dark ? 'Svetli režim' : 'Tamni režim'}</span>
          </button>
          <button className="navi" onClick={() => { logout(); window.location.assign(logoutTo); }}>
            <Icon name="logout" size={18} />
            <span className="lab">Odjavi se</span>
          </button>
          {me}
        </div>
      </aside>
      <main className={`mainpad${lock ? ' lock' : ''}`} style={{ flex: '999 1 560px', minWidth: 0, padding: '26px 32px 44px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {children}
      </main>
    </div>
  );
}
