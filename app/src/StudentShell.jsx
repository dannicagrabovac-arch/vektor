import { Link } from 'react-router-dom';
import Shell from '@shared/components/Sidebar';
import Avatar from '@shared/components/Avatar';
import { useAuth } from '@shared/lib/auth';
import { useSummary, levelText } from './StudentLayout.jsx';

// Bočna traka za ekrane učenika (zadatak, lekcija, rang lista, prilike).
export default function StudentShell({ children }) {
  const { user } = useAuth();
  const { summary } = useSummary();
  const cur = summary?.current;
  const groups = [
    {
      title: 'Uči',
      items: [
        { to: '/', icon: 'branch', label: 'Moje stablo', end: true },
        { to: cur ? `/tacka/${cur.id}` : '/', icon: cur?.type === 'LESSON' ? 'book' : 'code', label: cur ? 'Trenutna tačka' : 'Trenutna tačka', hash: !cur },
      ],
    },
    {
      title: 'Zajednica',
      items: [
        { to: '/rang-lista', icon: 'trophy', label: 'Rang lista' },
        { to: '/prilike', icon: 'megaphone', label: 'Prilike', count: summary?.newPosts },
        { to: '/pitanja', icon: 'question', label: 'Moja pitanja' },
      ],
    },
  ];
  return (
    <Shell
      groups={groups}
      home="/"
      me={
        <div className="me">
          <Avatar user={user} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{user.firstName} {user.lastName}</div>
            <div className="muted" style={{ fontSize: 12 }}>{levelText(summary)}</div>
          </div>
        </div>
      }
    >
      {children}
    </Shell>
  );
}
export { Link };
