import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const KEY = 'vektor_theme';
const ThemeCtx = createContext({ dark: false, toggle: () => {} });

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    try {
      const s = localStorage.getItem(KEY);
      if (s) return s === 'dark';
    } catch {
      /* ignore */
    }
    return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const toggle = useCallback(() => {
    setDark((d) => {
      try {
        localStorage.setItem(KEY, d ? 'light' : 'dark');
      } catch {
        /* ignore */
      }
      return !d;
    });
  }, []);
  useEffect(() => {
    document.body.style.background = dark ? '#0A1826' : '#F2F7F7';
  }, [dark]);
  return <ThemeCtx.Provider value={{ dark, toggle }}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);

// Koren aplikacije: nosi .vk / .vk dark klasu iz dizajna.
export function Root({ children, style, className = '' }) {
  const { dark } = useTheme();
  return (
    <div className={`vk${dark ? ' dark' : ''} ${className}`} style={{ minHeight: '100vh', ...style }}>
      {children}
    </div>
  );
}
