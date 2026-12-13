import { useCallback, useEffect, useState } from 'react';
import Icon from '@shared/components/Icon';
import { api } from '@shared/lib/api';
import { useAuth } from '@shared/lib/auth';
import { useToast } from '@shared/lib/toast';
import { CATEGORY_LABEL, fmtDate, timeAgo } from '@shared/lib/utils';
import { OrgShell, MentorShell } from '../shells.jsx';

export function PostForm({ onCreated, compact }) {
  const toast = useToast();
  const [f, setF] = useState({ title: '', category: 'RADIONICA', eventDate: '', place: '', description: '', applyUrl: '', featured: false });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post('/staff/posts', { ...f, eventDate: f.eventDate || null, applyUrl: f.applyUrl || null, place: f.place || null });
      toast(r.pending ? 'Objava čeka odobrenje administratora.' : 'Objavljeno u Prilikama.');
      setF({ title: '', category: 'RADIONICA', eventDate: '', place: '', description: '', applyUrl: '', featured: false });
      onCreated?.();
    } catch (ex) {
      toast(ex.message, 'err');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="fld"><label className="lbl" htmlFor="on">Naslov</label><input className="inp" id="on" placeholder="npr. Radionica lemljenja" value={f.title} onChange={set('title')} required minLength={3} /></div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <div className="fld" style={{ flex: '1 1 140px' }}><label className="lbl" htmlFor="ot">Vrsta</label><select className="inp" id="ot" value={f.category} onChange={set('category')}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="fld" style={{ flex: '1 1 140px' }}><label className="lbl" htmlFor="od">Datum</label><input className="inp" id="od" type="date" value={f.eventDate} onChange={set('eventDate')} /></div>
      </div>
      <div className="fld"><label className="lbl" htmlFor="op">Mesto</label><input className="inp" id="op" placeholder="Kragujevac ili Online" value={f.place} onChange={set('place')} /></div>
      <div className="fld"><label className="lbl" htmlFor="oo">Opis</label><textarea className="inp" id="oo" placeholder="Šta, gde, za koga i kako se prijaviti." value={f.description} onChange={set('description')} required minLength={10} /></div>
      {<div className="fld"><label className="lbl" htmlFor="ou">Link za prijavu (dugme „Prijavi se” vodi na njega)</label><input className="inp" id="ou" placeholder="https://" value={f.applyUrl} onChange={set('applyUrl')} /></div>}
      <button className="btn pri" disabled={busy}><Icon name="megaphone" /> {busy ? 'Objavljujem…' : 'Objavi'}</button>
    </form>
  );
}

export default function StaffPosts() {
  const { user } = useAuth();
  const toast = useToast();
  const [posts, setPosts] = useState(null);
  const load = useCallback(() => api.get('/staff/posts').then((r) => setPosts(r.posts)).catch((e) => toast(e.message, 'err')), [toast]);
  useEffect(() => {
    load();
  }, [load]);
  const del = async (p) => {
    if (!window.confirm(`Obrisati objavu „${p.title}”?`)) return;
    try {
      await api.del(`/staff/posts/${p.id}`);
      load();
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  const Shell = user.role === 'ORG' ? OrgShell : MentorShell;
  return (
    <Shell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Objave</h1>
        <p className="muted">Vesti izlaze u ime {user.org?.name} i vide ih svi učenici u Prilikama.</p>
      </header>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: '999 1 480px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800 }}>Objavljeno</h2>
          {posts?.length === 0 && <div className="empty">Još nema objava.</div>}
          {posts?.map((p) => (
            <div key={p.id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <b>{p.title}</b>
                <div className="hint">{CATEGORY_LABEL[p.category]} · {p.dateLabel || fmtDate(p.eventDate) || 'bez datuma'} · {timeAgo(p.createdAt)}</div>
              </div>
              <span className={`chip ${p.status === 'APPROVED' ? 'green' : p.status === 'PENDING' ? 'pink' : 'red'}`}>{{ APPROVED: 'Objavljeno', PENDING: 'Čeka odobrenje', REJECTED: 'Odbijeno' }[p.status]}</span>
              {(user.role === 'ORG' || p.author?.firstName === user.firstName) && <button className="ib sm" aria-label={`Obriši ${p.title}`} style={{ color: 'var(--redFg)' }} onClick={() => del(p)}><Icon name="trash" /></button>}
            </div>
          ))}
        </section>
        <section className="card" style={{ flex: '1 1 340px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Objavi u Prilike</h2><p className="muted" style={{ fontSize: 14 }}>Vest izlazi u ime {user.org?.name}.</p></div>
          <PostForm onCreated={load} />
        </section>
      </div>
    </Shell>
  );
}
