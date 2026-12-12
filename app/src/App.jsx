import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@shared/lib/auth';
import StudentLayout from './StudentLayout.jsx';
import LoginScreen from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import TreePage from './pages/Tree.jsx';
import NodePage from './pages/Node.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import Prilike from './pages/Prilike.jsx';
import Questions from './pages/Questions.jsx';

export const ADMIN_URL = import.meta.env.VITE_ADMIN_URL || '/admin/';

function Protected({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="loading">Učitavam…</div>;
  if (!user) return <Navigate to="/prijava" state={{ from: loc.pathname }} replace />;
  if (user.role !== 'STUDENT') {
    window.location.replace(ADMIN_URL);
    return <div className="loading">Prebacujem te na panel…</div>;
  }
  return <StudentLayout>{children}</StudentLayout>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/prijava" element={<LoginScreen />} />
      <Route path="/registracija" element={<Signup />} />
      <Route path="/" element={<Protected><TreePage /></Protected>} />
      <Route path="/tacka/:id" element={<Protected><NodePage /></Protected>} />
      <Route path="/rang-lista" element={<Protected><Leaderboard /></Protected>} />
      <Route path="/prilike" element={<Protected><Prilike /></Protected>} />
      <Route path="/pitanja" element={<Protected><Questions /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
