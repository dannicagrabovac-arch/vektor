import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@shared/lib/api';
import { fmtNum } from '@shared/lib/utils';

const Ctx = createContext({ summary: null, reload: () => {} });
export const useSummary = () => useContext(Ctx);

// Učitava sažetak učenika (nivo, XP, pravac, prilike) jednom i deli ga stranicama.
export default function StudentLayout({ children }) {
  const [summary, setSummary] = useState(null);
  const reload = useCallback(() => api.get('/me/summary').then(setSummary).catch(() => {}), []);
  useEffect(() => {
    reload();
  }, [reload]);
  return <Ctx.Provider value={{ summary, reload }}>{children}</Ctx.Provider>;
}

export const levelText = (s) => (s ? `Nivo ${s.level} · ${fmtNum(s.xp)} XP` : '');
