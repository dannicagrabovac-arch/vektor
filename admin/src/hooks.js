import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { scrollMainTo } from '@shared/lib/utils';

// Skroluje do #sekcije kada se stranica učita ili hash promeni (navigacija iz bočne trake).
export function useHashScroll(ready = true) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!ready) return;
    // bez "return": noviji Chrome vraća Promise iz scrollTo, a efekat sme da vrati samo funkciju
    if (!hash) {
      scrollMainTo(0);
      return;
    }
    const el = document.getElementById(hash.slice(1));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, ready]);
}
