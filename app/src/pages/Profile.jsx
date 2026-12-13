import { useRef, useState } from 'react';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import { api } from '@shared/lib/api';
import { useAuth } from '@shared/lib/auth';
import { useToast } from '@shared/lib/toast';
import StudentShell from '../StudentShell.jsx';
import { INTERESTS, GRADES } from './Signup.jsx';

const IMG_OK = /^image\/(png|jpe?g|gif|webp)$/;

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const p = user.profile || {};
  const [f, setF] = useState({
    firstName: user.firstName,
    lastName: user.lastName,
    bio: user.bio || '',
    school: p.school || '',
    grade: p.grade || '',
    city: p.city || '',
    phone: p.phone || '',
    interests: p.interests || [],
    shareContact: p.shareContact ?? true,
  });
  const [avatar, setAvatar] = useState(user.avatarUrl || null);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const toggle = (i) => setF((s) => ({ ...s, interests: s.interests.includes(i) ? s.interests.filter((x) => x !== i) : [...s.interests, i] }));

  const pickImage = async (file) => {
    if (!file) return;
    if (!IMG_OK.test(file.type)) return toast('Izaberi sliku (PNG, JPG, GIF ili WebP).', 'err');
    setUp(true);
    try {
      const r = await api.upload(file);
      setAvatar(r.url);
      toast('Slika je dodata. Pritisni „Sačuvaj izmene” da je sačuvaš.', 'info', 'Slika spremna');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setUp(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    if (!f.firstName.trim() || !f.lastName.trim()) return setErr('Ime i prezime ne mogu biti prazni.');
    setBusy(true);
    try {
      const r = await api.put('/auth/profile', { ...f, avatarUrl: avatar });
      setUser(r.user);
      toast('Tvoj profil je ažuriran.', 'ok', 'Profil sačuvan');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudentShell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Moj profil</h1>
        <p className="muted">Menjaj podatke koje si uneo/la pri registraciji. Email se ne može menjati.</p>
      </header>
      <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: '1 1 280px', maxWidth: 360, padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
          <Avatar user={{ ...user, firstName: f.firstName || user.firstName, lastName: f.lastName || user.lastName }} src={avatar} style={{ width: 120, height: 120, borderRadius: 36, fontSize: 38 }} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>{f.firstName} {f.lastName}</div>
            <div className="hint">{user.email}</div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn sm" onClick={() => fileRef.current?.click()} disabled={up}><Icon name="camera" size={16} /> {up ? 'Otpremam…' : avatar ? 'Promeni sliku' : 'Dodaj sliku'}</button>
            {avatar && <button type="button" className="btn sm" onClick={() => setAvatar(null)}>Ukloni</button>}
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => { pickImage(e.target.files[0]); e.target.value = ''; }} />
          <span className="hint">PNG, JPG, GIF ili WebP, do 20 MB.</span>
        </section>

        <section className="card" style={{ flex: '999 1 420px', minWidth: 0, padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {err && <div className="errbox" role="alert">{err}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="pi">Ime</label><input className="inp" id="pi" placeholder="Upiši ime" value={f.firstName} onChange={set('firstName')} /></div>
            <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="pp">Prezime</label><input className="inp" id="pp" placeholder="Upiši prezime" value={f.lastName} onChange={set('lastName')} /></div>
          </div>
          <div className="fld"><label className="lbl" htmlFor="pe">Email</label><input className="inp" id="pe" value={user.email} disabled readOnly /></div>
          <div className="fld"><label className="lbl" htmlFor="pb">O meni <span className="muted" style={{ fontWeight: 500 }}>(nije obavezno)</span></label><textarea className="inp" id="pb" maxLength={300} style={{ minHeight: 90 }} placeholder="Nekoliko rečenica o tebi i onome što te zanima." value={f.bio} onChange={set('bio')} /><span className="hint">{f.bio.length} / 300</span></div>
          <div className="fld"><label className="lbl" htmlFor="ps">Škola</label><input className="inp" id="ps" placeholder="npr. Prva kragujevačka gimnazija" value={f.school} onChange={set('school')} /></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="pg">Razred</label>
              <select className="inp" id="pg" value={f.grade} onChange={set('grade')}>
                {f.grade && !GRADES.includes(f.grade) && <option>{f.grade}</option>}
                <option value="">—</option>
                {GRADES.map((g) => <option key={g}>{g}</option>)}
              </select>
            </div>
            <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="pc">Grad</label><input className="inp" id="pc" placeholder="Kragujevac" value={f.city} onChange={set('city')} /></div>
          </div>
          <div className="fld"><label className="lbl" htmlFor="pt">Telefon <span className="muted" style={{ fontWeight: 500 }}>(nije obavezno)</span></label><input className="inp" id="pt" type="tel" placeholder="06x xxx xxxx" value={f.phone} onChange={set('phone')} /></div>
          <div className="fld"><span className="lbl">Interesovanja</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {INTERESTS.map((i) => <button key={i} type="button" className={`pick${f.interests.includes(i) ? ' on' : ''}`} aria-pressed={f.interests.includes(i)} onClick={() => toggle(i)}>{i}</button>)}
            </div>
          </div>
          <label className="chk"><input type="checkbox" checked={f.shareContact} onChange={set('shareContact')} /><span>Dozvoljavam da mentori vide moj email i telefon kada me izdvoje kao istaknutog učenika.</span></label>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn pri" type="submit" disabled={busy} style={{ minHeight: 50 }}><Icon name="check" /> {busy ? 'Čuvam…' : 'Sačuvaj izmene'}</button>
          </div>
        </section>
      </form>
    </StudentShell>
  );
}
