import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@shared/lib/auth';
import LoginScreen from './pages/Login.jsx';
import SetPassword from './pages/SetPassword.jsx';
import AdminOrgs from './pages/AdminOrgs.jsx';
import { AdminUsers, AdminTree, AdminModeration, AdminSettings } from './pages/AdminMisc.jsx';
import OrgOverview from './pages/OrgOverview.jsx';
import StaffPosts from './pages/StaffPosts.jsx';
import MentorOverview from './pages/MentorOverview.jsx';
import MentorNode from './pages/MentorNode.jsx';
import Feed from '@shared/components/Feed';
import { MentorShell } from './shells.jsx';

export const APP_URL = import.meta.env.VITE_APP_URL || '/';
export const homeFor = (role) => ({ ADMIN: '/organizacije', ORG: '/firma', MENTOR: '/mentor' })[role] || '/prijava';

function Protected({ roles, children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="loading">Učitavam…</div>;
  if (!user) return <Navigate to="/prijava" state={{ from: loc.pathname }} replace />;
  if (user.role === 'STUDENT') {
    window.location.replace(APP_URL);
    return <div className="loading">Prebacujem te na aplikaciju…</div>;
  }
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

const P = (roles, el) => <Protected roles={roles}>{el}</Protected>;

export default function App() {
  const { user, ready } = useAuth();
  return (
    <Routes>
      <Route path="/prijava" element={<LoginScreen />} />
      <Route path="/postavi-lozinku/:token" element={<SetPassword />} />

      <Route path="/organizacije" element={P(['ADMIN'], <AdminOrgs />)} />
      <Route path="/organizacije/nova" element={P(['ADMIN'], <AdminOrgs openNew />)} />
      <Route path="/korisnici" element={P(['ADMIN'], <AdminUsers />)} />
      <Route path="/stablo" element={P(['ADMIN'], <AdminTree />)} />
      <Route path="/moderacija" element={P(['ADMIN'], <AdminModeration />)} />
      <Route path="/podesavanja" element={P(['ADMIN'], <AdminSettings />)} />

      <Route path="/firma" element={P(['ORG'], <OrgOverview />)} />
      <Route path="/firma/objave" element={P(['ORG'], <StaffPosts />)} />

      <Route path="/mentor" element={P(['MENTOR'], <MentorOverview />)} />
      <Route path="/mentor/nova-tacka" element={P(['MENTOR'], <MentorNode />)} />
      <Route path="/mentor/tacka/:id" element={P(['MENTOR'], <MentorNode />)} />
      <Route path="/mentor/objave" element={P(['MENTOR'], <StaffPosts />)} />
      <Route path="/mentor/prilike" element={P(['MENTOR'], <MentorShell><Feed canSave={false} /></MentorShell>)} />

      <Route path="*" element={!ready ? <div className="loading">Učitavam…</div> : <Navigate to={user ? homeFor(user.role) : '/prijava'} replace />} />
    </Routes>
  );
}
