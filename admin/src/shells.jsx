import Shell from '@shared/components/Sidebar';
import Avatar from '@shared/components/Avatar';
import { useAuth } from '@shared/lib/auth';
import { initials } from '@shared/lib/utils';

export function AdminShell({ children, moderation = 0 }) {
  return (
    <Shell
      home="/organizacije"
      groups={[
        {
          title: 'Administracija',
          items: [
            { to: '/organizacije', icon: 'building', label: 'Organizacije', end: true },
            { to: '/organizacije/nova', icon: 'plus', label: 'Nova organizacija' },
            { to: '/korisnici', icon: 'users', label: 'Korisnici' },
            { to: '/stablo', icon: 'branch', label: 'Opšte stablo' },
            { to: '/moderacija', icon: 'shield', label: 'Moderacija', count: moderation },
            { to: '/podesavanja', icon: 'sliders', label: 'Podešavanja' },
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
  return (
    <Shell
      home="/firma"
      groups={[
        {
          title: 'Organizacija',
          items: [
            { to: '/firma', icon: 'grid', label: 'Pregled', end: true },
            { to: '/firma#mentori', icon: 'users', label: 'Mentori', hash: true },
            { to: '/firma#stabla', icon: 'layers', label: 'Stabla', hash: true },
            { to: '/firma#talenti', icon: 'star', label: 'Talenti', count: talents, hash: true },
            { to: '/firma/objave', icon: 'megaphone', label: 'Objave' },
            { to: '/firma#profil', icon: 'building', label: o?.type === 'FACULTY' ? 'Profil fakulteta' : 'Profil firme', hash: true },
          ],
        },
      ]}
      me={
        <div className="me">
          <div className="av n">{initials(...(o?.name || '?').split(' ').slice(0, 2).map((w) => w[0]))}</div>
          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{o?.name}</div><div className="muted" style={{ fontSize: 12 }}>{o?.type === 'FACULTY' ? 'Fakultet' : 'Firma'} · nalog organizacije</div></div>
        </div>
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
      groups={[
        {
          title: 'Mentor',
          items: [
            { to: '/mentor', icon: 'grid', label: 'Pregled', end: true },
            { to: '/mentor/nova-tacka', icon: 'plus', label: 'Nova tačka' },
            { to: '/mentor#resenja', icon: 'inbox', label: 'Rešenja', count: pending, hash: true },
            { to: '/mentor#pitanja', icon: 'question', label: 'Pitanja učenika', count: questions, hash: true },
            { to: '/mentor#istaknuti', icon: 'star', label: 'Istaknuti učenici', hash: true },
          ],
        },
        {
          title: user.org?.name,
          items: [
            { to: '/mentor/objave', icon: 'megaphone', label: 'Moje objave' },
            { to: '/mentor/prilike', icon: 'globe', label: 'Prilike' },
          ],
        },
      ]}
      me={
        <div className="me">
          <Avatar user={user} />
          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{user.firstName} {user.lastName}</div><div className="muted" style={{ fontSize: 12 }}>Mentor · {user.org?.name}</div></div>
        </div>
      }
    >
      {children}
    </Shell>
  );
}
