import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Skroluje do #sekcije kada se stranica učita ili hash promeni (navigacija iz bočne trake).
export function useHashScroll(ready = true) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!ready) return;
    if (!hash) return window.scrollTo(0, 0);
    const el = document.getElementById(hash.slice(1));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, ready]);
}
