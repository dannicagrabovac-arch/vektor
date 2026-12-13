import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import Logo from '@shared/components/Logo';
import Avatar from '@shared/components/Avatar';
import { useTheme } from '@shared/lib/theme';
import { useAuth } from '@shared/lib/auth';
import { api, setToken } from '@shared/lib/api';

export const INTERESTS = ['Programiranje', 'Elektronika', 'Fizika', 'Matematika', 'Dizajn', 'Biologija i medicina', 'Ekonomija', 'Pravo', 'Jezici', 'Umetnost', 'Psihologija', 'Ne znam još'];
export const GRADES = ['1. razred srednje', '2. razred srednje', '3. razred srednje', '4. razred srednje'];
const STEPS = ['Nalog', 'O tebi', 'Interesovanja'];

export default function Signup() {
  const nav = useNavigate();
  const { dark, toggle } = useTheme();
  const { refresh } = useAuth();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', password: '', bio: '', school: '', grade: GRADES[2], city: '', phone: '', interests: ['Programiranje', 'Elektronika', 'Fizika'], shareContact: true, acceptTerms: false });
  const [photo, setPhoto] = useState(null); // { file, url }
  const fileRef = useRef(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const toggleInterest = (i) => setF((s) => ({ ...s, interests: s.interests.includes(i) ? s.interests.filter((x) => x !== i) : [...s.interests, i] }));

  const validate = () => {
    if (step === 1) {
      if (!f.firstName.trim() || !f.lastName.trim()) return 'Unesi ime i prezime.';
      if (!/^\S+@\S+\.\S+$/.test(f.email)) return 'Unesi ispravan email.';
      if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) return 'Lozinka mora imati najmanje 8 znakova, slova i bar jedan broj.';
    }
    if (step === 3 && !f.acceptTerms) return 'Moraš da prihvatiš uslove korišćenja.';
    return '';
  };

  const next = async () => {
    const v = validate();
    setErr(v);
    if (v) return;
    if (step < 3) return setStep(step + 1);
    setBusy(true);
    try {
      const { token } = await api.post('/auth/register', { ...f, bio: undefined, phone: f.phone || undefined });
      setToken(token);
      if (photo || f.bio.trim()) {
        try {
          const avatarUrl = photo ? (await api.upload(photo.file)).url : undefined;
          await api.put('/auth/profile', { avatarUrl, bio: f.bio.trim() || undefined });
        } catch {
          /* nalog je napravljen, slika i opis se mogu dodati kasnije u profilu */
        }
      }
      await refresh();
      nav('/', { replace: true });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexWrap: 'wrap' }}>
      <section className="brandpanel lg-brand" style={{ flex: '1 1 380px', minWidth: 0, padding: '48px 56px', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <a className="brand" href="/" aria-label="Vektor" style={{ padding: 0 }}>
          <Logo size={44} style={{ background: '#F2F7F7', borderRadius: 12, padding: 3 }} />
          <span style={{ color: '#FFFFFF' }}>Vektor</span>
        </a>
        <h2 className="tag lg-tag" style={{ fontSize: 40, lineHeight: 1.05, color: '#FFFFFF' }}>
          Počni od centra.<br />
          <span style={{ color: '#B8D8D8' }}>Stablo raste sa tobom.</span>
        </h2>
        <p className="lg-sub" style={{ color: '#D5E8E8', fontSize: 16, maxWidth: '42ch' }}>Rešavaj zadatke koje prave pravi mentori sa fakulteta i iz firmi, i otkrij šta ti najbolje ide.</p>
      </section>
      <main className="lg-main" style={{ flex: '1 1 460px', minWidth: 0, padding: '40px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to="/prijava" className="btn sm"><Icon name="arrowLeft" /> Prijava</Link>
          <button className="ib" onClick={toggle} aria-label={dark ? 'Svetli režim' : 'Tamni režim'}><Icon name={dark ? 'sun' : 'moon'} size={20} /></button>
        </div>
        <div style={{ width: '100%', maxWidth: 460, margin: 'auto 0', display: 'flex', flexDirection: 'column', gap: 22, padding: '24px 0' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h1 style={{ fontSize: 34, fontWeight: 800 }}>Napravi nalog</h1>
            <p className="muted">Nalog prave samo učenici. Traje dva minuta.</p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {STEPS.map((s, i) => (
              <span key={s} style={{ display: 'contents' }}>
                <span className={`step${step === i + 1 ? ' on' : step > i + 1 ? ' ok' : ''}`}><i>{step > i + 1 ? '✓' : i + 1}</i>{s}</span>
                {i < 2 && <span style={{ flex: 1, minWidth: 16, height: 2, background: 'var(--line)' }} />}
              </span>
            ))}
          </div>
          {err && <div className="errbox" role="alert">{err}</div>}

          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <div className="fld" style={{ flex: '1 1 180px' }}><label className="lbl" htmlFor="ime">Ime</label><input className="inp" id="ime" placeholder="Upiši ime" value={f.firstName} onChange={set('firstName')} autoComplete="given-name" /></div>
                <div className="fld" style={{ flex: '1 1 180px' }}><label className="lbl" htmlFor="prz">Prezime</label><input className="inp" id="prz" placeholder="Upiši prezime" value={f.lastName} onChange={set('lastName')} autoComplete="family-name" /></div>
              </div>
              <div className="fld"><label className="lbl" htmlFor="sem">Email</label><input className="inp" id="sem" type="email" placeholder="example@mail.com" value={f.email} onChange={set('email')} autoComplete="email" /></div>
              <div className="fld"><label className="lbl" htmlFor="spw">Lozinka</label><input className="inp" id="spw" type="password" placeholder="Najmanje 8 znakova" value={f.password} onChange={set('password')} autoComplete="new-password" /><span className="hint">Koristi slova i bar jedan broj.</span></div>
            </div>
          )}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="row" style={{ gap: 16 }}>
                <Avatar name={`${f.firstName} ${f.lastName}`.trim() || '?'} src={photo?.url || null} style={{ width: 84, height: 84, borderRadius: 26, fontSize: 28 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <b>Slika profila <span className="muted" style={{ fontWeight: 500 }}>(nije obavezno)</span></b>
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn sm" onClick={() => fileRef.current?.click()}><Icon name="camera" size={16} /> {photo ? 'Promeni' : 'Dodaj sliku'}</button>
                    {photo && <button type="button" className="btn sm" onClick={() => { URL.revokeObjectURL(photo.url); setPhoto(null); }}>Ukloni</button>}
                  </div>
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => { const file = e.target.files[0]; if (file && /^image\/(png|jpe?g|gif|webp)$/.test(file.type)) setPhoto({ file, url: URL.createObjectURL(file) }); e.target.value = ''; }} />
                </div>
              </div>
              <div className="fld"><label className="lbl" htmlFor="bio">O tebi <span className="muted" style={{ fontWeight: 500 }}>(nije obavezno)</span></label><textarea className="inp" id="bio" maxLength={300} style={{ minHeight: 76 }} placeholder="Nekoliko rečenica o tebi." value={f.bio} onChange={set('bio')} /></div>
              <div className="fld"><label className="lbl" htmlFor="sk">Škola</label><input className="inp" id="sk" placeholder="npr. Prva kragujevačka gimnazija" value={f.school} onChange={set('school')} /></div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <div className="fld" style={{ flex: '1 1 180px' }}><label className="lbl" htmlFor="raz">Razred</label><select className="inp" id="raz" value={f.grade} onChange={set('grade')}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select></div>
                <div className="fld" style={{ flex: '1 1 180px' }}><label className="lbl" htmlFor="gr">Grad</label><input className="inp" id="gr" placeholder="Kragujevac" value={f.city} onChange={set('city')} /></div>
              </div>
              <div className="fld"><label className="lbl" htmlFor="tel">Telefon <span className="muted" style={{ fontWeight: 500 }}>(nije obavezno)</span></label><input className="inp" id="tel" type="tel" placeholder="06x xxx xxxx" value={f.phone} onChange={set('phone')} /><span className="hint">Mentori vide kontakt tek kada te izdvoje, i samo ako to dozvoliš u sledećem koraku.</span></div>
            </div>
          )}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ fontWeight: 700 }}>Šta te bar malo zanima? Izaberi koliko hoćeš. Od toga počinju prve grane.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {INTERESTS.map((i) => <button key={i} type="button" className={`pick${f.interests.includes(i) ? ' on' : ''}`} aria-pressed={f.interests.includes(i)} onClick={() => toggleInterest(i)}>{i}</button>)}
              </div>
              <label className="chk"><input type="checkbox" checked={f.shareContact} onChange={set('shareContact')} /><span>Dozvoljavam da mentori vide moj email i telefon kada me izdvoje kao istaknutog učenika.</span></label>
              <label className="chk"><input type="checkbox" checked={f.acceptTerms} onChange={set('acceptTerms')} /><span>Prihvatam uslove korišćenja i politiku privatnosti.</span></label>
            </div>
          )}
          <div className="row" style={{ gap: 12 }}>
            {step > 1 && <button className="btn" onClick={() => { setErr(''); setStep(step - 1); }} style={{ minHeight: 52 }}><Icon name="arrowLeft" /> Nazad</button>}
            <button className="btn pri" onClick={next} disabled={busy} style={{ flex: 1, minHeight: 52 }}>
              {step < 3 ? 'Dalje' : busy ? 'Pravim nalog…' : 'Kreiraj nalog'} <Icon name={step < 3 ? 'arrowRight' : 'check'} />
            </button>
          </div>
          <p className="hint" style={{ textAlign: 'center' }}>Predstavljaš fakultet ili firmu? Profile organizacija dodaje administrator. Prijavi se na prijavi izborom „Fakultet / Firma“.</p>
        </div>
      </main>
    </div>
  );
}
