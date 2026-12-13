import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import Logo from './Logo';
import Mascot from './Mascot';
import { useTheme } from '../lib/theme';
import { useAuth } from '../lib/auth';

const ROLES = [
  ['STUDENT', 'Učenik', 'users', 'Prijavi se i nastavi svoje stablo.'],
  ['MENTOR', 'Mentor', 'star', 'Mentore dodaje njihov fakultet ili firma. Prijavi se emailom iz pozivnice.'],
  ['ORG', 'Fakultet / Firma', 'building', 'Nalog fakulteta ili firme otvara administrator platforme.'],
];
const BULLETS = [
  ['book', 'Lekcije i zadaci koje prave mentori sa fakulteta i iz pravih firmi.'],
  ['branch', 'Stablo se grana ka onome što ti najbolje ide.'],
  ['star', 'Mentori primećuju najbolje i pozivaju ih dalje.'],
];

// Ekran prijave iz dizajna "Prijava (svi)". Umesto maskote koristi se pravi logo Vektora.
export default function LoginPage({ onSuccess, signupTo, notice, defaultRole = 'STUDENT' }) {
  const { dark, toggle } = useTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [role, setRole] = useState(defaultRole);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const u = await login(email.trim(), pw, role);
      onSuccess(u);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexWrap: 'wrap' }}>
      <section className="brandpanel" style={{ flex: '1 1 460px', minWidth: 0, padding: '48px 56px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <a className="brand" href={import.meta.env.BASE_URL} aria-label="Vektor" style={{ padding: 0 }}>
          <Logo size={44} style={{ background: '#F2F7F7', borderRadius: 12, padding: 3 }} />
          <span style={{ color: '#FFFFFF' }}>Vektor</span>
        </a>
        <div style={{ position: 'relative', width: '100%', maxWidth: 340, aspectRatio: '1 / 1', alignSelf: 'center', display: 'grid', placeItems: 'center' }}>
          <div aria-hidden="true" style={{ position: 'absolute', inset: '6%', borderRadius: '50%', background: 'rgba(184,216,216,.12)', border: '2px dashed rgba(184,216,216,.28)' }} />
          <svg viewBox="0 0 340 340" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            <path d="M58 92 l5 11 11 5 -11 5 -5 11 -5 -11 -11 -5 11 -5z" fill="#FFD9DA" />
            <path d="M282 70 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4z" fill="#B8D8D8" />
            <circle cx="292" cy="232" r="6" fill="#FFD9DA" opacity=".8" />
            <circle cx="50" cy="240" r="4" fill="#B8D8D8" opacity=".8" />
            <ellipse cx="170" cy="296" rx="62" ry="9" fill="#0A1826" opacity=".35" />
          </svg>
          <div className="fly" style={{ position: 'relative', width: '58%', marginTop: '-6%' }}>
            <Mascot size={230} style={{ width: '100%', height: 'auto' }} />
          </div>
        </div>
        <h2 className="tag" style={{ fontSize: 44, lineHeight: 1.05, color: '#FFFFFF' }}>
          Još uvek ne znaš čime želiš da se baviš?
          <br />
          <span style={{ color: '#B8D8D8' }}>Odlično, tu počinje stablo.</span>
        </h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14, fontSize: 16, color: '#D5E8E8' }}>
          {BULLETS.map(([ic, t]) => (
            <li key={ic} className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
              <span style={{ color: '#B8D8D8', marginTop: 2 }}><Icon name={ic} size={20} /></span>
              {t}
            </li>
          ))}
        </ul>
      </section>
      <main style={{ flex: '1 1 460px', minWidth: 0, padding: '40px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ alignSelf: 'flex-end' }}>
          <button className="ib" onClick={toggle} aria-label={dark ? 'Svetli režim' : 'Tamni režim'}>
            <Icon name={dark ? 'sun' : 'moon'} size={20} />
          </button>
        </div>
        <form onSubmit={submit} style={{ width: '100%', maxWidth: 420, margin: 'auto 0', display: 'flex', flexDirection: 'column', gap: 22, padding: '24px 0' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h1 style={{ fontSize: 36, fontWeight: 800 }}>Prijavi se</h1>
            <p className="muted">Izaberi ko si, pa se prijavi. Posle prijave vodimo te na tvoj ekran.</p>
          </div>
          <div className="role" role="tablist" aria-label="Vrsta naloga">
            {ROLES.map(([id, l, ic]) => (
              <button key={id} type="button" role="tab" aria-selected={role === id} className={role === id ? 'on' : ''} onClick={() => { setRole(id); setErr(''); }}>
                <Icon name={ic} size={18} />{l}
              </button>
            ))}
          </div>
          {notice && <div className="okbox">{notice}</div>}
          {err && <div className="errbox" role="alert">{err}</div>}
          <div className="fld">
            <label className="lbl" htmlFor="em">Email</label>
            <input className="inp" id="em" type="email" placeholder="example@mail.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="fld">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <label className="lbl" htmlFor="pw">Lozinka</label>
            </div>
            <div className="inpw">
              <input id="pw" type={show ? 'text' : 'password'} placeholder="••••••••" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Sakrij lozinku' : 'Prikaži lozinku'} style={{ border: 0, background: 'none', color: 'inherit', display: 'grid', placeItems: 'center', padding: 0 }}>
                <Icon name="eye" />
              </button>
            </div>
          </div>
          <button className="btn pri" type="submit" disabled={busy} style={{ width: '100%', minHeight: 52, fontSize: 15 }}>
            {busy ? 'Prijavljujem…' : 'Prijavi se'} <Icon name="arrowRight" />
          </button>
          {signupTo && role === 'STUDENT' && (
            <>
              <div className="row" style={{ gap: 14, color: 'var(--mute)', fontSize: 13 }}>
                <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
                Nemaš nalog?
                <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
              </div>
              <Link className="btn" to={signupTo} style={{ width: '100%', minHeight: 52 }}>Napravi nalog učenika</Link>
            </>
          )}
          {role !== 'STUDENT' && (
            <div className="row" style={{ alignItems: 'flex-start', gap: 12, padding: '14px 16px', borderRadius: 16, background: 'var(--tealSoft)', fontSize: 13.5 }}>
              <span style={{ marginTop: 1 }}><Icon name={ROLES.find((r) => r[0] === role)[2]} /></span>
              <p>{ROLES.find((r) => r[0] === role)[3]}</p>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
