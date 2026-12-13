import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setReady(true);
      return null;
    }
    try {
      const { user: u } = await api.get('/auth/me');
      setUser(u);
      return u;
    } catch {
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onLogout = () => setUser(null);
    window.addEventListener('vektor:logout', onLogout);
    return () => window.removeEventListener('vektor:logout', onLogout);
  }, [refresh]);

  const login = async (email, password, role) => {
    const { token, user: u } = await api.post('/auth/login', { email, password, role });
    setToken(token);
    setUser(u);
    return u;
  };
  const adoptToken = async (token) => {
    setToken(token);
    return refresh();
  };
  const adminLogin = async (password) => {
    const { token, user: u } = await api.post('/auth/admin-login', { password });
    setToken(token);
    setUser(u);
    return u;
  };
  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, ready, login, adminLogin, logout, refresh, adoptToken, setUser }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
