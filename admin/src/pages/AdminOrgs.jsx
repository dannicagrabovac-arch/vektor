import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import { api } from '@shared/lib/api';
import { useToast } from '@shared/lib/toast';
import { fmtNum } from '@shared/lib/utils';
import { AdminShell } from '../shells.jsx';

const EMPTY = { type: 'FACULTY', name: '', city: '', email: '', website: '', description: '', allowPrivateTree: true, postsNeedApproval: false, treeNeedsApproval: false };
const ini = (n) => n.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const AVC = ['n', 'p', 'g', ''];

export default function AdminOrgs({ openNew = false }) {
  const toast = useToast();
  const nav = useNavigate();
  const [orgs, setOrgs] = useState(null);
  const [ov, setOv] = useState(null);
  const [mod, setMod] = useState(null);
  const [branches, setBranches] = useState(null);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState(openNew ? { ...EMPTY } : null); // null = zatvoren
  const [editId, setEditId] = useState(null);
  const [invite, setInvite] = useState(null);

  const load = useCallback(async () => {
    try {
      const [o, v, m, b] = await Promise.all([api.get('/admin/orgs'), api.get('/admin/overview'), api.get('/admin/moderation'), api.get('/admin/branches')]);
      setOrgs(o.orgs);
      setOv(v);
      setMod(m);
      setBranches(b.branches);
    } catch (e) {
      toast(e.message, 'err');
    }
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);
  // "Nova organizacija" iz menija menja samo adresu (/nova), pa forma mora da reaguje na to
  useEffect(() => {
    setEditId(null);
    setForm(openNew ? { ...EMPTY } : null);
  }, [openNew]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (orgs || []).filter((o) => (filter === 'all' || o.type === filter) && (!s || `${o.name} ${o.city || ''}`.toLowerCase().includes(s)));
  }, [orgs, filter, q]);

  const openNewForm = () => { setEditId(null); setForm({ ...EMPTY }); };
  const openEdit = (o) => { setEditId(o.id); setForm({ type: o.type, name: o.name, city: o.city || '', email: o.email, website: o.website || '', description: o.description || '', allowPrivateTree: o.allowPrivateTree, postsNeedApproval: o.postsNeedApproval, treeNeedsApproval: !!o.treeNeedsApproval }); };
  const close = () => { setForm(null); setEditId(null); if (openNew) nav('/admin/organizacije', { replace: true }); };

  const del = async (o) => {
    if (!window.confirm(`Obrisati organizaciju „${o.name}” zajedno sa njenim nalozima i privatnim stablom? Ovo se ne može poništiti.`)) return;
    try {
      await api.del(`/admin/orgs/${o.id}`);
      toast('Organizacija je obrisana.');
      load();
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  const topBranches = (branches || []).filter((b) => !b.parentId);
  const modCount = mod ? mod.questions.length + mod.posts.length + (mod.changes?.length || 0) : 0;

  return (
    <AdminShell moderation={modCount}>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800 }}>Organizacija</h1>
        </div>
        <button className="btn pri" onClick={openNewForm}><Icon name="plus" /> Nova organizacija</button>
      </header>

      {ov && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki"><Icon name="building" /></div><b>{ov.orgs}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>organizacije · {ov.faculties} fakulteta, {ov.companies} firmi</span></div>
          <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki"><Icon name="users" /></div><b>{fmtNum(ov.mentors)}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>mentora</span></div>
          <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki" style={{ background: 'var(--pink)', color: '#7A1F38' }}><Icon name="user" /></div><b>{fmtNum(ov.students)}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>učenika</span></div>
          <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki" style={{ background: 'var(--greenSoft)', color: 'var(--greenFg)' }}><Icon name="branch" /></div><b>{fmtNum(ov.nodes)}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>tačaka na stablima</span></div>
        </div>
      )}

      <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div className="seg" role="group" aria-label="Tip">
            {[['all', 'Sve'], ['FACULTY', 'Fakulteti'], ['COMPANY', 'Firme']].map(([id, l]) => <button key={id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{l}</button>)}
          </div>
          <label className="inpw" style={{ width: 280 }}><Icon name="search" /><input type="search" placeholder="Pretraži po nazivu ili gradu" aria-label="Pretraga organizacija" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        </div>
        <div className="tbox">
          <table className="t" style={{ minWidth: 860 }}>
            <thead><tr><th scope="col" style={{ width: '32%' }}>Organizacija</th><th scope="col" style={{ width: '12%' }}>Tip</th><th scope="col" style={{ width: '14%' }}>Grad</th><th scope="col" style={{ width: '10%', textAlign: 'right' }}>Mentori</th><th scope="col" style={{ width: '10%', textAlign: 'right' }}>Tačke</th><th scope="col" style={{ width: '11%' }}>Status</th><th scope="col" style={{ width: '11%', textAlign: 'right' }}>Akcije</th></tr></thead>
            <tbody>
              {!orgs && <tr><td colSpan="7" className="empty">Učitavam…</td></tr>}
              {orgs && shown.length === 0 && <tr><td colSpan="7" className="empty">Nema organizacija.</td></tr>}
              {shown.map((o, i) => (
                <tr key={o.id}>
                  <td><div className="row"><div className={`av ${AVC[i % 3]}`}>{ini(o.name)}</div><div><b>{o.name}</b><div className="hint">{o.email}</div></div></div></td>
                  <td><span className={`chip ${o.type === 'COMPANY' ? 'teal' : 'pink'}`}>{o.type === 'COMPANY' ? 'Firma' : 'Fakultet'}</span></td>
                  <td className="muted">{o.city}</td>
                  <td style={{ textAlign: 'right' }}>{o.mentors}</td>
                  <td style={{ textAlign: 'right' }}>{o.nodes}</td>
                  <td><span className={`chip ${o.status === 'ACTIVE' ? 'green' : 'out'}`}>{o.status === 'ACTIVE' ? 'Aktivna' : 'Čeka prijavu'}</span></td>
                  <td><div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                    <button className="ib sm" aria-label={`Izmeni ${o.name}`} onClick={() => openEdit(o)}><Icon name="edit" /></button>
                    <button className="ib sm" aria-label={`Obriši ${o.name}`} style={{ color: 'var(--redFg)' }} onClick={() => del(o)}><Icon name="trash" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22 }}>
        <section className="card" style={{ flex: '1 1 360px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Moderacija</h2><span className="chip pink">{modCount}</span></div>
          {modCount === 0 && <p className="muted" style={{ fontSize: 14 }}>Nema stavki koje čekaju.</p>}
          {mod?.questions.slice(0, 2).map((q) => (
            <div key={q.id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}><Icon name="flag" /><span style={{ flex: 1, fontSize: 14 }}>Prijavljeno pitanje na tački „{q.node}”</span><Link className="btn sm" to="/admin/moderacija">Pogledaj</Link></div>
          ))}
          {mod?.posts.slice(0, 2).map((p) => (
            <div key={p.id} className="row" style={{ padding: '10px 0' }}><Icon name="megaphone" /><span style={{ flex: 1, fontSize: 14 }}>Nova objava čeka odobrenje · {p.org}</span><Link className="btn sm" to="/admin/moderacija">Pogledaj</Link></div>
          ))}
        </section>
        <section className="card" style={{ flex: '1 1 360px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800 }}>Opšte stablo</h2>
          <p className="muted" style={{ fontSize: 14 }}>Grane prvog nivoa uređuje admin. Mentori dodaju tačke unutar njih.</p>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {topBranches.map((b) => <span key={b.id} className="chip">{b.name}</span>)}
            <Link className="btn sm" to="/admin/stablo"><Icon name="plus" size={14} /> Grana</Link>
          </div>
        </section>
      </div>

      {form && <OrgModal form={form} setForm={setForm} editId={editId} onClose={close} onSaved={(link) => { close(); if (link) setInvite(link); load(); }} />}
      {invite && <InviteModal link={invite} onClose={() => setInvite(null)} />}
    </AdminShell>
  );
}

function OrgModal({ form, setForm, editId, onClose, onSaved }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      if (editId) {
        await api.put(`/admin/orgs/${editId}`, form);
        toast('Organizacija je sačuvana.');
        onSaved(null);
      } else {
        const r = await api.post('/admin/orgs', form);
        toast('Organizacija je dodata.');
        onSaved(r.inviteUrl);
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={editId ? 'Izmeni organizaciju' : 'Nova organizacija'}>
      <div className="card" style={{ width: '100%', maxWidth: 640, padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>{editId ? 'Izmeni organizaciju' : 'Nova organizacija'}</h2>
          <button className="ib sm" onClick={onClose} aria-label="Zatvori"><Icon name="x" /></button>
        </div>
        {err && <div className="errbox" role="alert">{err}</div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }} role="radiogroup" aria-label="Tip organizacije">
          <button className={`typ${form.type === 'FACULTY' ? ' on' : ''}`} role="radio" aria-checked={form.type === 'FACULTY'} onClick={() => setForm({ ...form, type: 'FACULTY' })}>
            <Icon name="graduation" size={20} /><span><b style={{ display: 'block' }}>Fakultet</b><span className="hint">Sa smerovima kao delovima</span></span>
          </button>
          <button className={`typ${form.type === 'COMPANY' ? ' on' : ''}`} role="radio" aria-checked={form.type === 'COMPANY'} onClick={() => setForm({ ...form, type: 'COMPANY' })}>
            <Icon name="building" size={20} /><span><b style={{ display: 'block' }}>Firma</b><span className="hint">Kompanija, studio, startap</span></span>
          </button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <div className="fld" style={{ flex: '2 1 260px' }}><label className="lbl" htmlFor="an">Naziv</label><input className="inp" id="an" placeholder="npr. Nimbus Labs" value={form.name} onChange={set('name')} /></div>
          <div className="fld" style={{ flex: '1 1 160px' }}><label className="lbl" htmlFor="ag">Grad</label><input className="inp" id="ag" placeholder="Novi Sad" value={form.city} onChange={set('city')} /></div>
        </div>
        <div className="fld"><label className="lbl" htmlFor="ae">Email za prijavu</label><input className="inp" id="ae" type="email" placeholder="kontakt@organizacija.rs" value={form.email} onChange={set('email')} /><span className="hint">{editId ? 'Promena emaila menja i email za prijavu.' : 'Dobićeš link za postavljanje lozinke koji prosleđuješ organizaciji.'}</span></div>
        <div className="fld"><label className="lbl" htmlFor="aw">Sajt</label><input className="inp" id="aw" placeholder="https://" value={form.website} onChange={set('website')} /></div>
        <div className="fld"><label className="lbl" htmlFor="ad">Kratak opis</label><textarea className="inp" id="ad" style={{ minHeight: 80 }} placeholder="Prikazuje se učenicima na profilu i u Prilikama." value={form.description} onChange={set('description')} /></div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <div className="row" style={{ flex: '1 1 240px', justifyContent: 'space-between', padding: '0 14px', borderRadius: 13, background: 'var(--surface2)', minHeight: 56 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>Dozvoli privatno stablo</span>
            <button className={`toggle${form.allowPrivateTree ? ' on' : ''}`} aria-label="Dozvoli privatno stablo" aria-pressed={form.allowPrivateTree} onClick={() => setForm({ ...form, allowPrivateTree: !form.allowPrivateTree })}><i /></button>
          </div>
          <div className="row" style={{ flex: '1 1 240px', justifyContent: 'space-between', padding: '0 14px', borderRadius: 13, background: 'var(--surface2)', minHeight: 56 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>Objave traže odobrenje</span>
            <button className={`toggle${form.postsNeedApproval ? ' on' : ''}`} aria-label="Objave traže odobrenje" aria-pressed={form.postsNeedApproval} onClick={() => setForm({ ...form, postsNeedApproval: !form.postsNeedApproval })}><i /></button>
          </div>
          <div className="row" style={{ flex: '1 1 100%', justifyContent: 'space-between', gap: 12, padding: '10px 14px', borderRadius: 13, background: 'var(--surface2)', minHeight: 56 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>Izmene i brisanje tačaka na opštem stablu traže odobrenje admina<br /><span className="hint" style={{ fontWeight: 500 }}>Mentori šalju zahtev, a primenjuje se tek kad ga odobriš u Moderaciji.</span></span>
            <button className={`toggle${form.treeNeedsApproval ? ' on' : ''}`} aria-label="Izmene stabla traže odobrenje" aria-pressed={!!form.treeNeedsApproval} onClick={() => setForm({ ...form, treeNeedsApproval: !form.treeNeedsApproval })}><i /></button>
          </div>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10, paddingTop: 6 }}>
          <button className="btn" onClick={onClose}>Otkaži</button>
          <button className="btn pri" onClick={save} disabled={busy}><Icon name="check" /> {busy ? 'Čuvam…' : 'Sačuvaj organizaciju'}</button>
        </div>
      </div>
    </div>
  );
}

export function InviteModal({ link, onClose }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast('Link je kopiran.');
    } catch {
      toast('Kopiraj link ručno.', 'err');
    }
  };
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Link za postavljanje lozinke">
      <div className="card" style={{ width: '100%', maxWidth: 560, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800 }}>Pozivnica je spremna</h2>
        <p className="muted" style={{ fontSize: 14 }}>Slanje mejlova još nije povezano. Prosledi ovaj link osobi da postavi lozinku (važi 7 dana):</p>
        <input className="inp" readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Link pozivnice" />
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <button className="btn" onClick={copy}>Kopiraj link</button>
          <button className="btn pri" onClick={onClose}>Gotovo</button>
        </div>
      </div>
    </div>
  );
}
