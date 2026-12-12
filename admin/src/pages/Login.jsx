import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LoginPage from '@shared/components/LoginPage';
import { useAuth } from '@shared/lib/auth';
import { APP_URL, homeFor } from '../App.jsx';

export default function Login() {
  const nav = useNavigate();
  const { state } = useLocation();
  const { user } = useAuth();
  const go = (u) => {
    if (u.role === 'STUDENT') window.location.assign(APP_URL);
    else nav(state?.from && state.from !== '/prijava' ? state.from : homeFor(u.role), { replace: true });
  };
  useEffect(() => {
    if (user) go(user);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  return <LoginPage onSuccess={go} />;
}
