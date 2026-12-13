import { useRef, useState } from 'react';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import { api } from '@shared/lib/api';
import { useAuth } from '@shared/lib/auth';
import { useToast } from '@shared/lib/toast';
import { MentorShell, OrgShell } from '../shells.jsx';

const IMG_OK = /^image\/(png|jpe?g|gif|webp)$/;

// Profil mentora (slika, ime, opis) i profil fakulteta/firme (logo, naziv, grad, sajt, opis).
export default function StaffProfile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const isOrg = user.role === 'ORG';
  const o = user.org || {};
  const fileRef = useRef(null);
  const [f, setF] = useState(
    isOrg
      ? { name: o.name || '', city: o.city || '', website: o.website || '', description: o.description || '' }
      : { firstName: user.firstName, lastName: user.lastName, bio: user.bio || '' },
  );
  const [img, setImg] = useState(isOrg ? o.logoUrl || null : user.avatarUrl || null);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const pickImage = async (file) => {
    if (!file) return;
    if (!IMG_OK.test(file.type)) return toast('Izaberi sliku (PNG, JPG, GIF ili WebP).', 'err');
    setUp(true);
    try {
      const r = await api.upload(file);
      setImg(r.url);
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
    setBusy(true);
    try {
      if (isOrg) {
        const r = await api.put('/org/profile', { ...f, website: f.website || null, logoUrl: img });
        setUser({ ...user, org: { ...user.org, ...r.org } });
      } else {
        if (!f.firstName.trim() || !f.lastName.trim()) throw new Error('Ime i prezime ne mogu biti prazni.');
        const r = await api.put('/auth/profile', { ...f, avatarUrl: img });
        setUser(r.user);
      }
      toast('Profil je ažuriran.', 'ok', 'Profil sačuvan');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  const Shell = isOrg ? OrgShell : MentorShell;
  const shownName = isOrg ? f.name : `${f.firstName} ${f.lastName}`;
  return (
    <Shell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>{isOrg ? (o.type === 'FACULTY' ? 'Profil fakulteta' : 'Profil firme') : 'Moj profil'}</h1>
        <p className="muted">{isOrg ? 'Ovo vide učenici u Prilikama i na stablima.' : 'Menjaj ime, sliku i opis. Email se ne može menjati.'}</p>
      </header>
      <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: '1 1 280px', maxWidth: 360, padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
          <Avatar name={shownName || '?'} cls={isOrg ? 'n' : undefined} src={img} style={{ width: 120, height: 120, borderRadius: 36, fontSize: 38 }} />
          <div><div style={{ fontWeight: 800, fontSize: 18 }}>{shownName}</div><div className="hint">{user.email}</div></div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn sm" onClick={() => fileRef.current?.click()} disabled={up}><Icon name="camera" size={16} /> {up ? 'Otpremam…' : img ? 'Promeni sliku' : isOrg ? 'Dodaj logo' : 'Dodaj sliku'}</button>
            {img && <button type="button" className="btn sm" onClick={() => setImg(null)}>Ukloni</button>}
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => { pickImage(e.target.files[0]); e.target.value = ''; }} />
          <span className="hint">PNG, JPG, GIF ili WebP, do 20 MB.</span>
        </section>
        <section className="card" style={{ flex: '999 1 420px', minWidth: 0, padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {err && <div className="errbox" role="alert">{err}</div>}
          {isOrg ? (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <div className="fld" style={{ flex: '2 1 260px' }}><label className="lbl" htmlFor="on">Naziv</label><input className="inp" id="on" value={f.name} onChange={set('name')} /></div>
                <div className="fld" style={{ flex: '1 1 160px' }}><label className="lbl" htmlFor="oc">Grad</label><input className="inp" id="oc" value={f.city} onChange={set('city')} /></div>
              </div>
              <div className="fld"><label className="lbl" htmlFor="oe">Email za prijavu</label><input className="inp" id="oe" value={user.email} disabled readOnly /></div>
              <div className="fld"><label className="lbl" htmlFor="ow">Sajt</label><input className="inp" id="ow" placeholder="https://" value={f.website} onChange={set('website')} /></div>
              <div className="fld"><label className="lbl" htmlFor="od">Opis</label><textarea className="inp" id="od" maxLength={600} style={{ minHeight: 110 }} placeholder="Prikazuje se učenicima." value={f.description} onChange={set('description')} /><span className="hint">{f.description.length} / 600</span></div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="pi">Ime</label><input className="inp" id="pi" placeholder="Upiši ime" value={f.firstName} onChange={set('firstName')} /></div>
                <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="pp">Prezime</label><input className="inp" id="pp" placeholder="Upiši prezime" value={f.lastName} onChange={set('lastName')} /></div>
              </div>
              <div className="fld"><label className="lbl" htmlFor="pe">Email</label><input className="inp" id="pe" value={user.email} disabled readOnly /></div>
              <div className="fld"><label className="lbl" htmlFor="pb">O meni <span className="muted" style={{ fontWeight: 500 }}>(nije obavezno)</span></label><textarea className="inp" id="pb" maxLength={300} style={{ minHeight: 100 }} placeholder="Nekoliko rečenica o tebi i onome čime se baviš." value={f.bio} onChange={set('bio')} /><span className="hint">{f.bio.length} / 300</span></div>
              <div className="fld"><label className="lbl">Organizacija</label><input className="inp" value={user.org?.name || ''} disabled readOnly /></div>
            </>
          )}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn pri" type="submit" disabled={busy} style={{ minHeight: 50 }}><Icon name="check" /> {busy ? 'Čuvam…' : 'Sačuvaj izmene'}</button>
          </div>
        </section>
      </form>
    </Shell>
  );
}
