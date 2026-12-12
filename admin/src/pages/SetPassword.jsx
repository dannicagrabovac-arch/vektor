import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Logo from '@shared/components/Logo';
import Icon from '@shared/components/Icon';
import { api } from '@shared/lib/api';
import { useAuth } from '@shared/lib/auth';
import { useTheme } from '@shared/lib/theme';
import { homeFor } from '../App.jsx';

export default function SetPassword() {
  const { token } = useParams();
  const nav = useNavigate();
  const { adoptToken } = useAuth();
  const { dark, toggle } = useTheme();
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/auth/invite/${token}`).then(setInfo).catch((e) => setErr(e.message));
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    if (pw !== pw2) return setErr('Lozinke se ne poklapaju.');
    setErr('');
    setBusy(true);
    try {
      const r = await api.post('/auth/set-password', { token, password: pw });
      const u = await adoptToken(r.token);
      nav(homeFor(u.role), { replace: true });
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--bg)' }}>
      <form onSubmit={submit} className="card" style={{ width: '100%', maxWidth: 440, padding: 32, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="brand" style={{ padding: 0 }}><Logo size={40} /><span>Vektor</span></div>
          <button type="button" className="ib sm" onClick={toggle} aria-label="Tema"><Icon name={dark ? 'sun' : 'moon'} /></button>
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800 }}>Postavi lozinku</h1>
        {info && <p className="muted">{info.org ? `${info.org} · ` : ''}{info.email}</p>}
        {err && <div className="errbox" role="alert">{err}</div>}
        {info && (
          <>
            <div className="fld"><label className="lbl" htmlFor="p1">Nova lozinka</label><input className="inp" id="p1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required /><span className="hint">Najmanje 8 znakova, slova i bar jedan broj.</span></div>
            <div className="fld"><label className="lbl" htmlFor="p2">Ponovi lozinku</label><input className="inp" id="p2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></div>
            <button className="btn pri" disabled={busy} style={{ minHeight: 50 }}>{busy ? 'Čuvam…' : 'Postavi lozinku i uđi'}</button>
          </>
        )}
      </form>
    </div>
  );
}
