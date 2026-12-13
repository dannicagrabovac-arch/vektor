import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LoginPage from '@shared/components/LoginPage';
import { useAuth } from '@shared/lib/auth';
import { panelUrl } from '../App.jsx';

export default function Login() {
  const nav = useNavigate();
  const { state } = useLocation();
  const { user } = useAuth();
  const go = (u) => {
    if (u.role === 'STUDENT') nav(state?.from || '/', { replace: true });
    else window.location.assign(panelUrl(u));
  };
  useEffect(() => {
    if (user) go(user);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  return <LoginPage onSuccess={go} signupTo="/registracija" />;
}
