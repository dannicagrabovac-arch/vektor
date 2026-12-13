import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import Logo from '@shared/components/Logo';
import { useAuth } from '@shared/lib/auth';
import { useTheme } from '@shared/lib/theme';

// Posebna stranica za ulaz u admin panel: samo šifra koja je podešena u server/.env (ADMIN_PASSWORD).
export default function AdminEntry() {
  const nav = useNavigate();
  const { user, ready, adminLogin } = useAuth();
  const { dark, toggle } = useTheme();
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (ready && user?.role === 'ADMIN') nav('/admin/organizacije', { replace: true });
  }, [ready, user, nav]);
  if (ready && user?.role === 'ADMIN') return <Navigate to="/admin/organizacije" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await adminLogin(pw);
      nav('/admin/organizacije', { replace: true });
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="brandpanel" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, position: 'relative' }}>
      <button className="ib" onClick={toggle} aria-label={dark ? 'Svetli režim' : 'Tamni režim'} style={{ position: 'absolute', top: 20, right: 20, background: 'rgba(255,255,255,.1)', color: '#fff' }}>
        <Icon name={dark ? 'sun' : 'moon'} size={20} />
      </button>
      <form onSubmit={submit} className="card" style={{ width: '100%', maxWidth: 420, padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="row" style={{ gap: 12 }}>
          <Logo size={46} />
          <div style={{ lineHeight: 1.2 }}>
            <div style={{ fontWeight: 800, fontSize: 20 }}>Vektor</div>
            <div className="eyebrow">Administracija</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800 }}>Pristup administratora</h1>
          <p className="muted" style={{ fontSize: 14 }}>Unesi admin šifru. Ona se postavlja u <code>server/.env</code> kao <code>ADMIN_PASSWORD</code>.</p>
        </div>
        {err && <div className="errbox" role="alert">{err}</div>}
        <div className="fld">
          <label className="lbl" htmlFor="ap">Admin šifra</label>
          <div className="inpw">
            <Icon name="lock" />
            <input id="ap" type={show ? 'text' : 'password'} autoComplete="current-password" autoFocus required value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Sakrij šifru' : 'Prikaži šifru'} style={{ border: 0, background: 'none', color: 'inherit', display: 'grid', placeItems: 'center', padding: 0 }}>
              <Icon name="eye" />
            </button>
          </div>
        </div>
        <button className="btn pri" type="submit" disabled={busy} style={{ width: '100%', minHeight: 52, fontSize: 15 }}>
          {busy ? 'Proveravam…' : 'Uđi u admin panel'} <Icon name="arrowRight" />
        </button>
      </form>
    </div>
  );
}
