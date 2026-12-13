import Shell from '@shared/components/Sidebar';
import Avatar from '@shared/components/Avatar';
import { useAuth } from '@shared/lib/auth';
import { orgBase } from '@shared/lib/utils';
import { Link } from 'react-router-dom';
import { APP_URL } from './config.js';

const LOGIN = `${APP_URL}prijava`;

export function AdminShell({ children, moderation = 0, lock = false }) {
  return (
    <Shell
      home="/admin/organizacije"
      logoutTo="/admin"
      lock={lock}
      groups={[
        {
          items: [
            { to: '/admin/organizacije', icon: 'building', label: 'Organizacija', end: true },
            { to: '/admin/organizacije/nova', icon: 'plus', label: 'Nova organizacija', sub: true },
            { to: '/admin/korisnici', icon: 'users', label: 'Korisnici' },
            { to: '/admin/stablo', icon: 'branch', label: 'Opšte stablo' },
            { to: '/admin/moderacija', icon: 'shield', label: 'Moderacija', count: moderation },
            { to: '/admin/podesavanja', icon: 'sliders', label: 'Podešavanja' },
          ],
        },
      ]}
      me={
        <div className="me">
          <div className="av">AD</div>
          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14 }}>Administrator</div><div className="muted" style={{ fontSize: 12 }}>Glavni server</div></div>
        </div>
      }
    >
      {children}
    </Shell>
  );
}

export function OrgShell({ children, talents = 0 }) {
  const { user } = useAuth();
  const o = user.org;
  const base = orgBase(o);
  const kind = o?.type === 'FACULTY' ? 'Fakultet' : 'Firma';
  return (
    <Shell
      home={base}
      logoutTo={LOGIN}
      groups={[
        {
          title: 'Organizacija',
          items: [
            { to: base, icon: 'grid', label: 'Pregled', end: true },
            { to: `${base}#mentori`, icon: 'users', label: 'Mentori', sub: true, hash: true },
            { to: `${base}#stabla`, icon: 'layers', label: 'Stabla', sub: true, hash: true },
            { to: `${base}#talenti`, icon: 'star', label: 'Talenti', sub: true, count: talents, hash: true },
            { to: `${base}/objave`, icon: 'megaphone', label: 'Objave' },
            { to: `${base}/profil`, icon: 'building', label: o?.type === 'FACULTY' ? 'Profil fakulteta' : 'Profil firme' },
          ],
        },
      ]}
      me={
        <Link className="me" to={`${base}/profil`} aria-label="Profil organizacije" style={{ textDecoration: 'none', color: 'inherit' }}>
          <Avatar name={o?.name || '?'} cls="n" src={o?.logoUrl || null} />
          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{o?.name}</div><div className="muted" style={{ fontSize: 12 }}>{kind} · nalog organizacije</div></div>
        </Link>
      }
    >
      {children}
    </Shell>
  );
}

export function MentorShell({ children, pending = 0, questions = 0 }) {
  const { user } = useAuth();
  return (
    <Shell
      home="/mentor"
      logoutTo={LOGIN}
      groups={[
        {
          title: 'Mentor',
          items: [
            { to: '/mentor', icon: 'grid', label: 'Pregled', end: true },
            { to: '/mentor#resenja', icon: 'inbox', label: 'Rešenja', sub: true, count: pending, hash: true },
            { to: '/mentor#pitanja', icon: 'question', label: 'Pitanja učenika', sub: true, count: questions, hash: true },
            { to: '/mentor#istaknuti', icon: 'star', label: 'Istaknuti učenici', sub: true, hash: true },
            { to: '/mentor/stablo', icon: 'branch', label: 'Stablo' },
          ],
        },
        {
          title: user.org?.name,
          items: [
            { to: '/mentor/objave', icon: 'megaphone', label: 'Moje objave' },
            { to: '/mentor/prilike', icon: 'globe', label: 'Prilike' },
            { to: '/mentor/profil', icon: 'user', label: 'Moj profil' },
          ],
        },
      ]}
      me={
        <Link className="me" to="/mentor/profil" aria-label="Moj profil" style={{ textDecoration: 'none', color: 'inherit' }}>
          <Avatar user={user} />
          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{user.firstName} {user.lastName}</div><div className="muted" style={{ fontSize: 12 }}>Mentor · {user.org?.name}</div></div>
        </Link>
      }
    >
      {children}
    </Shell>
  );
}
