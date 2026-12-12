import { useCallback, useEffect, useState } from 'react';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import { api } from '@shared/lib/api';
import { useToast } from '@shared/lib/toast';
import { timeAgo } from '@shared/lib/utils';
import { AdminShell } from '../shells.jsx';

const ROLE = { ADMIN: 'Admin', ORG: 'Organizacija', MENTOR: 'Mentor', STUDENT: 'Učenik' };

export function AdminUsers() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const load = useCallback(() => {
    const qs = new URLSearchParams({ ...(role && { role }), ...(q && { q }) }).toString();
    api.get(`/admin/users?${qs}`).then((r) => setUsers(r.users)).catch((e) => toast(e.message, 'err'));
  }, [role, q, toast]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  const del = async (u) => {
    if (!window.confirm(`Obrisati nalog ${u.name} (${u.email})?`)) return;
    try {
      await api.del(`/admin/users/${u.id}`);
      toast('Nalog je obrisan.');
      load();
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  return (
    <AdminShell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Korisnici</h1>
        <p className="muted">Svi nalozi na platformi. Nalozi organizacija se brišu brisanjem organizacije.</p>
      </header>
      <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div className="seg" role="group" aria-label="Uloga">
            {[['', 'Svi'], ['STUDENT', 'Učenici'], ['MENTOR', 'Mentori'], ['ORG', 'Organizacije']].map(([id, l]) => <button key={id} className={role === id ? 'on' : ''} onClick={() => setRole(id)}>{l}</button>)}
          </div>
          <label className="inpw" style={{ width: 280 }}><Icon name="search" /><input type="search" placeholder="Ime ili email" aria-label="Pretraga korisnika" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        </div>
        <div className="tbox">
          <table className="t" style={{ minWidth: 760 }}>
            <thead><tr><th scope="col">Korisnik</th><th scope="col">Uloga</th><th scope="col">Organizacija</th><th scope="col">Status</th><th scope="col">Registrovan</th><th scope="col" style={{ textAlign: 'right' }}>Akcije</th></tr></thead>
            <tbody>
              {!users && <tr><td colSpan="6" className="empty">Učitavam…</td></tr>}
              {users?.length === 0 && <tr><td colSpan="6" className="empty">Nema korisnika.</td></tr>}
              {users?.map((u) => (
                <tr key={u.id}>
                  <td><div className="row"><Avatar name={u.name} /><div><b>{u.name}</b><div className="hint">{u.email}</div></div></div></td>
                  <td><span className="chip out">{ROLE[u.role]}</span></td>
                  <td className="muted">{u.org || '—'}</td>
                  <td><span className={`chip ${u.status === 'ACTIVE' ? 'green' : 'pink'}`}>{u.status === 'ACTIVE' ? 'Aktivan' : 'Pozvan'}</span></td>
                  <td className="muted">{timeAgo(u.createdAt)}</td>
                  <td><div className="row" style={{ justifyContent: 'flex-end' }}>
                    {(u.role === 'STUDENT' || u.role === 'MENTOR') && <button className="ib sm" aria-label={`Obriši ${u.name}`} style={{ color: 'var(--redFg)' }} onClick={() => del(u)}><Icon name="trash" /></button>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

export function AdminTree() {
  const toast = useToast();
  const [branches, setBranches] = useState(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const load = useCallback(() => api.get('/admin/branches').then((r) => setBranches(r.branches)).catch((e) => toast(e.message, 'err')), [toast]);
  useEffect(() => {
    load();
  }, [load]);
  const add = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/branches', { name, parentId: parentId || null });
      setName('');
      toast('Grana je dodata.');
      load();
    } catch (ex) {
      toast(ex.message, 'err');
    }
  };
  const rename = async (b) => {
    const n = window.prompt('Novi naziv grane:', b.name);
    if (!n || n === b.name) return;
    try {
      await api.put(`/admin/branches/${b.id}`, { name: n });
      load();
    } catch (ex) {
      toast(ex.message, 'err');
    }
  };
  const del = async (b) => {
    if (!window.confirm(`Obrisati granu „${b.name}”?`)) return;
    try {
      await api.del(`/admin/branches/${b.id}`);
      load();
    } catch (ex) {
      toast(ex.message, 'err');
    }
  };
  const tops = (branches || []).filter((b) => !b.parentId);
  const Row = ({ b, sub }) => (
    <div className="row" style={{ padding: '8px 0', paddingLeft: sub ? 28 : 0, borderBottom: '1px solid var(--line)' }}>
      {sub && <Icon name="chevronRight" size={14} />}
      <b style={{ flex: 1 }}>{b.name}</b>
      <span className="chip">{b.nodes} tačaka</span>
      <button className="ib sm" aria-label={`Preimenuj ${b.name}`} onClick={() => rename(b)}><Icon name="edit" /></button>
      <button className="ib sm" aria-label={`Obriši ${b.name}`} style={{ color: 'var(--redFg)' }} onClick={() => del(b)}><Icon name="trash" /></button>
    </div>
  );
  return (
    <AdminShell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Opšte stablo</h1>
        <p className="muted">Grane prvog nivoa uređuje admin. Mentori dodaju tačke unutar njih.</p>
      </header>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: '999 1 480px', minWidth: 0, padding: 22 }}>
          {!branches && <div className="empty">Učitavam…</div>}
          {tops.map((t) => (
            <div key={t.id}>
              <Row b={t} />
              {branches.filter((b) => b.parentId === t.id).map((c) => <Row key={c.id} b={c} sub />)}
            </div>
          ))}
        </section>
        <form className="card" onSubmit={add} style={{ flex: '1 1 300px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800 }}>Nova grana</h2>
          <div className="fld"><label className="lbl" htmlFor="bn">Naziv</label><input className="inp" id="bn" value={name} onChange={(e) => setName(e.target.value)} placeholder="npr. Arhitektura" required minLength={2} /></div>
          <div className="fld"><label className="lbl" htmlFor="bp">Nadređena grana</label>
            <select className="inp" id="bp" value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">— grana prvog nivoa —</option>
              {tops.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <button className="btn pri"><Icon name="plus" /> Dodaj granu</button>
        </form>
      </div>
    </AdminShell>
  );
}

export function AdminModeration() {
  const toast = useToast();
  const [m, setM] = useState(null);
  const load = useCallback(() => api.get('/admin/moderation').then(setM).catch((e) => toast(e.message, 'err')), [toast]);
  useEffect(() => {
    load();
  }, [load]);
  const act = async (url, action, msg) => {
    try {
      await api.post(url, { action });
      toast(msg);
      load();
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  return (
    <AdminShell moderation={m ? m.questions.length + m.posts.length : 0}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Moderacija</h1>
        <p className="muted">Prijavljena pitanja učenika i objave koje čekaju odobrenje.</p>
      </header>
      <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800 }}>Prijavljena pitanja</h2>
        {m?.questions.length === 0 && <div className="empty">Nema prijavljenih pitanja.</div>}
        {m?.questions.map((q) => (
          <div key={q.id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}><b>{q.body}</b><div className="hint">{q.user} · na tački „{q.node}” · {timeAgo(q.createdAt)}</div></div>
            <button className="btn sm" onClick={() => act(`/admin/moderation/question/${q.id}`, 'dismiss', 'Prijava je odbačena.')}>Ostavi</button>
            <button className="btn sm danger" onClick={() => act(`/admin/moderation/question/${q.id}`, 'hide', 'Pitanje je sakriveno.')}>Sakrij</button>
          </div>
        ))}
      </section>
      <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800 }}>Objave na čekanju</h2>
        {m?.posts.length === 0 && <div className="empty">Nema objava na čekanju.</div>}
        {m?.posts.map((p) => (
          <div key={p.id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}><b>{p.title}</b><div className="hint">{p.org}{p.author ? ` · ${p.author}` : ''} · {timeAgo(p.createdAt)}</div><p className="muted" style={{ fontSize: 14 }}>{p.description}</p></div>
            <button className="btn sm danger" onClick={() => act(`/admin/moderation/post/${p.id}`, 'reject', 'Objava je odbijena.')}>Odbij</button>
            <button className="btn sm pri" onClick={() => act(`/admin/moderation/post/${p.id}`, 'approve', 'Objava je odobrena.')}><Icon name="check" size={14} /> Odobri</button>
          </div>
        ))}
      </section>
    </AdminShell>
  );
}

export function AdminSettings() {
  const toast = useToast();
  const [f, setF] = useState({ current: '', password: '' });
  const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/auth/change-password', f);
      setF({ current: '', password: '' });
      toast('Lozinka je promenjena.');
    } catch (ex) {
      setErr(ex.message);
    }
  };
  return (
    <AdminShell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Podešavanja</h1>
        <p className="muted">Nalog administratora.</p>
      </header>
      <form className="card" onSubmit={save} style={{ maxWidth: 460, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800 }}>Promena lozinke</h2>
        {err && <div className="errbox" role="alert">{err}</div>}
        <div className="fld"><label className="lbl" htmlFor="c1">Trenutna lozinka</label><input className="inp" id="c1" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required /></div>
        <div className="fld"><label className="lbl" htmlFor="c2">Nova lozinka</label><input className="inp" id="c2" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /><span className="hint">Najmanje 8 znakova, slova i bar jedan broj.</span></div>
        <button className="btn pri" style={{ alignSelf: 'flex-start' }}>Sačuvaj lozinku</button>
      </form>
    </AdminShell>
  );
}
