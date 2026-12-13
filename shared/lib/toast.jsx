import { createContext, useContext, useState, useCallback } from 'react';
import Icon from '../components/Icon';
import { useTheme } from './theme';

const ToastCtx = createContext(() => {});

const META = {
  ok: { icon: 'check', title: 'Gotovo' },
  err: { icon: 'x', title: 'Nešto nije u redu' },
  info: { icon: 'bell', title: 'Obaveštenje' },
};

// Skočni prozor u donjem desnom uglu. push(text, 'ok' | 'err' | 'info', naslov?)
export function ToastProvider({ children }) {
  const { dark } = useTheme();
  const [items, setItems] = useState([]);
  const close = useCallback((id) => {
    setItems((l) => l.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 220);
  }, []);
  const push = useCallback(
    (text, kind = 'ok', title) => {
      const id = Math.random().toString(36).slice(2);
      setItems((l) => [...l.slice(-3), { id, text, kind: META[kind] ? kind : 'ok', title }]);
      setTimeout(() => close(id), kind === 'err' ? 6000 : 4200);
    },
    [close],
  );
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className={`vk toasts${dark ? ' dark' : ''}`} role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}${t.leaving ? ' out' : ''}`}>
            <span className="ti"><Icon name={META[t.kind].icon} size={18} /></span>
            <div className="tb">
              <b>{t.title || META[t.kind].title}</b>
              <span>{t.text}</span>
            </div>
            <button className="tx" onClick={() => close(t.id)} aria-label="Zatvori"><Icon name="x" size={16} /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
