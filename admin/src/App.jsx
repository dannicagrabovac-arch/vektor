import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@shared/lib/auth';
import { orgBase } from '@shared/lib/utils';
import AdminEntry from './pages/AdminEntry.jsx';
import SetPassword from './pages/SetPassword.jsx';
import AdminOrgs from './pages/AdminOrgs.jsx';
import { AdminUsers, AdminTree, AdminModeration, AdminSettings } from './pages/AdminMisc.jsx';
import OrgOverview from './pages/OrgOverview.jsx';
import StaffPosts from './pages/StaffPosts.jsx';
import StaffProfile from './pages/StaffProfile.jsx';
import MentorOverview from './pages/MentorOverview.jsx';
import MentorNode from './pages/MentorNode.jsx';
import Feed from '@shared/components/Feed';
import { MentorShell } from './shells.jsx';
import MentorTree from './pages/MentorTree.jsx';
import { APP_URL, homeFor } from './config.js';

// Mesta na kojima živi panel:
//   /admin            admin (posebna stranica sa šifrom)
//   /fakultet, /firma nalog fakulteta, odnosno firme
//   /mentor           mentor
function ToAppLogin() {
  window.location.replace(`${APP_URL}prijava`);
  return <div className="loading">Prebacujem te na prijavu…</div>;
}

function Protected({ roles, orgPath, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="loading">Učitavam…</div>;
  if (!user) {
    // admin ima posebnu stranicu sa šifrom; ostali se prijavljuju na običnoj prijavi
    if (roles.length === 1 && roles[0] === 'ADMIN') return <Navigate to="/admin" replace />;
    return <ToAppLogin />;
  }
  if (user.role === 'STUDENT') {
    window.location.replace(APP_URL);
    return <div className="loading">Prebacujem te na aplikaciju…</div>;
  }
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  // fakultet i firma imaju svaki svoju putanju
  if (user.role === 'ORG' && orgPath && orgBase(user.org) !== orgPath) return <Navigate to={homeFor(user)} replace />;
  return children;
}

const P = (roles, el, orgPath) => <Protected roles={roles} orgPath={orgPath}>{el}</Protected>;

export default function App() {
  const { user, ready } = useAuth();
  return (
    <Routes>
      <Route path="/admin" element={<AdminEntry />} />
      <Route path="/admin/ulaz" element={<Navigate to="/admin" replace />} />
      <Route path="/prijava" element={<ToAppLogin />} />
      <Route path="/postavi-lozinku/:token" element={<SetPassword />} />

      <Route path="/admin/organizacije" element={P(['ADMIN'], <AdminOrgs />)} />
      <Route path="/admin/organizacije/nova" element={P(['ADMIN'], <AdminOrgs openNew />)} />
      <Route path="/admin/korisnici" element={P(['ADMIN'], <AdminUsers />)} />
      <Route path="/admin/tacka/:id" element={P(['ADMIN'], <MentorNode admin />)} />
      <Route path="/admin/stablo" element={P(['ADMIN'], <AdminTree />)} />
      <Route path="/admin/moderacija" element={P(['ADMIN'], <AdminModeration />)} />
      <Route path="/admin/podesavanja" element={P(['ADMIN'], <AdminSettings />)} />

      {['/fakultet', '/firma'].flatMap((b) => [
        <Route key={b} path={b} element={P(['ORG'], <OrgOverview />, b)} />,
        <Route key={`${b}/o`} path={`${b}/objave`} element={P(['ORG'], <StaffPosts />, b)} />,
        <Route key={`${b}/p`} path={`${b}/profil`} element={P(['ORG'], <StaffProfile />, b)} />,
      ])}

      <Route path="/mentor" element={P(['MENTOR'], <MentorOverview />)} />
      <Route path="/mentor/stablo" element={P(['MENTOR'], <MentorTree />)} />
      <Route path="/mentor/nova-tacka" element={P(['MENTOR'], <MentorNode />)} />
      <Route path="/mentor/tacka/:id" element={P(['MENTOR'], <MentorNode />)} />
      <Route path="/mentor/objave" element={P(['MENTOR'], <StaffPosts />)} />
      <Route path="/mentor/profil" element={P(['MENTOR'], <StaffProfile />)} />
      <Route path="/mentor/prilike" element={P(['MENTOR'], <MentorShell><Feed canSave={false} /></MentorShell>)} />

      <Route path="*" element={!ready ? <div className="loading">Učitavam…</div> : <Navigate to={user ? homeFor(user) : '/admin'} replace />} />
    </Routes>
  );
}
