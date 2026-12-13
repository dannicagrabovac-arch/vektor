import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import { api } from '@shared/lib/api';
import { useToast } from '@shared/lib/toast';
import { timeAgo } from '@shared/lib/utils';
import { AdminShell } from '../shells.jsx';
import TreeEditor from '../components/TreeEditor.jsx';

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
  const [treeId, setTreeId] = useState('');
  useEffect(() => {
    api.get('/admin/branches').then((r) => setTreeId(r.treeId)).catch((e) => toast(e.message, 'err'));
  }, [toast]);
  return (
    <AdminShell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Opšte stablo</h1>
        <p className="muted">Isto stablo kakvo vide učenici i mentori. Izaberi tačku da je urediš ili obrišeš, a tačke prevlačiš da im promeniš mesto.</p>
      </header>
      {treeId && <TreeEditor base="/admin" treeId={treeId} height="calc(100vh - 190px)" />}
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
    <AdminShell moderation={m ? m.questions.length + m.posts.length + m.changes.length : 0}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Moderacija</h1>
        <p className="muted">Izmene stabla, prijavljena pitanja učenika i objave koje čekaju odobrenje.</p>
      </header>
      <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: 18, fontWeight: 800 }}>Izmene na opštem stablu</h2>
          <span className="chip pink">Potrebno odobrenje admina</span>
        </div>
        {m?.changes.length === 0 && <div className="empty">Nema zahteva za izmenu ili brisanje tačaka.</div>}
        {m?.changes.map((c) => (
          <div key={c.id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <span className={`chip ${c.kind === 'DELETE' ? 'red' : 'teal'}`}>{c.kind === 'DELETE' ? (c.cascade ? 'Brisanje cele grane' : 'Brisanje') : 'Izmena'}</span>
                <b>{c.node}</b>
              </div>
              <div className="hint">{c.org} · {c.mentor} · {timeAgo(c.createdAt)}</div>
              {c.kind === 'EDIT' && <p className="muted" style={{ fontSize: 13.5 }}>{c.changed.length ? `Menja: ${c.changed.join(', ')}.` : 'Bez vidljivih promena sadržaja (možda je promenjeno mesto na stablu).'}</p>}
              {c.kind === 'DELETE' && c.cascade && <p className="muted" style={{ fontSize: 13.5 }}>Tačka se račva na više tačaka. Briše se i sve što iz nje izlazi.</p>}
            </div>
            <Link className="btn sm" to="/admin/stablo">Stablo</Link>
            <button className="btn sm danger" onClick={() => act(`/admin/changes/${c.id}`, 'reject', 'Zahtev je odbijen.')}>Odbij</button>
            <button className="btn sm pri" onClick={() => act(`/admin/changes/${c.id}`, 'approve', 'Zahtev je odobren i primenjen.')}><Icon name="check" size={14} /> Odobri</button>
          </div>
        ))}
      </section>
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
    <AdminShell lock>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 28, minHeight: 0 }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'center' }}>
          <h1 style={{ fontSize: 36, fontWeight: 800 }}>Podešavanja</h1>
          <p className="muted" style={{ fontSize: 16 }}>Nalog administratora.</p>
        </header>
        <form className="card" onSubmit={save} style={{ width: '100%', maxWidth: 540, padding: 34, display: 'flex', flexDirection: 'column', gap: 20, fontSize: 16 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, textAlign: 'center' }}>Promena lozinke</h2>
          {err && <div className="errbox" role="alert">{err}</div>}
          <div className="fld"><label className="lbl" htmlFor="c1">Trenutna lozinka</label><input className="inp" id="c1" type="password" autoComplete="current-password" style={{ minHeight: 52, fontSize: 16 }} value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required /></div>
          <div className="fld"><label className="lbl" htmlFor="c2">Nova lozinka</label><input className="inp" id="c2" type="password" autoComplete="new-password" style={{ minHeight: 52, fontSize: 16 }} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /><span className="hint" style={{ fontSize: 13.5 }}>Najmanje 8 znakova, slova i bar jedan broj.</span></div>
          <button className="btn pri" style={{ alignSelf: 'center', minHeight: 50, padding: '0 28px', fontSize: 16 }}>Sačuvaj lozinku</button>
        </form>
      </div>
    </AdminShell>
  );
}
