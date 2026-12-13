import { useCallback, useEffect, useState } from 'react';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import { api } from '@shared/lib/api';
import { useAuth } from '@shared/lib/auth';
import { useToast } from '@shared/lib/toast';
import { downloadCsv, fmtNum, orgBase } from '@shared/lib/utils';
import { Link } from 'react-router-dom';
import { OrgShell } from '../shells.jsx';
import { InviteModal } from './AdminOrgs.jsx';
import { useHashScroll } from '../hooks.js';

const ini = (n) => n.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export default function OrgOverview() {
  const { user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState(null);
  const [invite, setInvite] = useState(null);
  const [edit, setEdit] = useState(null);
  const [f, setF] = useState({ name: '', email: '', branchId: '' });
  const [newPart, setNewPart] = useState('');
  const [newGen, setNewGen] = useState('');
  useHashScroll(!!d);

  const load = useCallback(() => api.get('/org/overview').then(setD).catch((e) => toast(e.message, 'err')), [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, ok) => {
    try {
      const r = await fn();
      if (ok) toast(ok);
      await load();
      return r;
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  const sendInvite = async (e) => {
    e.preventDefault();
    const r = await run(() => api.post('/org/mentors', { name: f.name, email: f.email, branchIds: f.branchId ? [f.branchId] : [] }), 'Mentor je dodat.');
    if (r) {
      setInvite(r.inviteUrl);
      setF({ name: '', email: '', branchId: '' });
    }
  };

  if (!d) return <OrgShell><div className="empty">Učitavam…</div></OrgShell>;
  const { org, stats, mentors, tree } = d;
  const isFac = org.type === 'FACULTY';

  const exportCsv = () =>
    downloadCsv('talenti.csv', [['Učenik', 'Škola', 'Grana', 'Zadaci', 'Zabeležio/la', 'Email', 'Telefon'], ...d.talents.map((t) => [t.name, t.school, t.branch, t.tasks, t.mentor, t.email || '', t.phone || ''])]);

  return (
    <OrgShell talents={stats.talents}>
      <header id="profil" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div className="row" style={{ gap: 16 }}>
          <Link to={`${orgBase(org)}/profil`} aria-label="Profil organizacije"><Avatar name={org.name} cls="n" src={user?.org?.logoUrl || null} style={{ width: 64, height: 64, borderRadius: 20, fontSize: 22 }} /></Link>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}><h1 style={{ fontSize: 30, fontWeight: 800 }}>{org.name}</h1><span className="chip teal">{isFac ? 'Fakultet' : 'Firma'}</span></div>
            <p className="muted">Upravljaš mentorima, stablima i talentima. <Link to={`${orgBase(org)}/profil`}>Uredi profil</Link>{org.city ? ` · ${org.city}` : ''}</p>
          </div>
        </div>
        <a className="btn pri" href="#mentori"><Icon name="plus" /> Dodaj mentora</a>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki"><Icon name="users" /></div><b>{stats.mentors}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>mentora</span></div>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki"><Icon name="branch" /></div><b>{stats.nodes}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>tačke · {stats.generalNodes} opšte, {stats.privateNodes} privatne</span></div>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki" style={{ background: 'var(--pink)', color: '#7A1F38' }}><Icon name="chart" /></div><b>{fmtNum(stats.students)}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>učenika na vašim granama</span></div>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki" style={{ background: 'var(--greenSoft)', color: 'var(--greenFg)' }}><Icon name="star" /></div><b>{stats.talents}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>sačuvanih talenata</span></div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section className="card" id="mentori" aria-label="Mentori" style={{ flex: '999 1 560px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800 }}>Mentori</h2>
          <div className="tbox">
            <table className="t" style={{ minWidth: 620 }}>
              <thead><tr><th scope="col" style={{ width: '36%' }}>Mentor</th><th scope="col" style={{ width: '24%' }}>Grane</th><th scope="col" style={{ width: '12%', textAlign: 'right' }}>Tačke</th><th scope="col" style={{ width: '14%' }}>Status</th><th scope="col" style={{ width: '14%', textAlign: 'right' }}>Akcije</th></tr></thead>
              <tbody>
                {mentors.length === 0 && <tr><td colSpan="5" className="empty">Još nema mentora. Pozovi prvog desno.</td></tr>}
                {mentors.map((m) => (
                  <tr key={m.id}>
                    <th scope="row" style={{ textAlign: 'left' }}><div className="row"><Avatar name={m.name} /><div>{m.name}<div className="hint" style={{ fontWeight: 500 }}>{m.email}</div></div></div></th>
                    <td className="muted">{m.branches.join(', ') || '—'}</td>
                    <td style={{ textAlign: 'right' }}>{m.nodes}</td>
                    <td><span className={`chip ${m.status === 'ACTIVE' ? 'green' : 'pink'}`}>{m.status === 'ACTIVE' ? 'Aktivan' : 'Pozvan'}</span></td>
                    <td><div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                      {m.status === 'INVITED' && <button className="ib sm" aria-label={`Novi link za ${m.name}`} title="Novi link pozivnice" onClick={async () => { const r = await run(() => api.post(`/org/mentors/${m.id}/invite`)); if (r) setInvite(r.inviteUrl); }}><Icon name="link" /></button>}
                      <button className="ib sm" aria-label={`Izmeni ${m.name}`} onClick={() => setEdit({ id: m.id, name: m.name, branchIds: m.branchIds })}><Icon name="edit" /></button>
                      <button className="ib sm" aria-label={`Obriši ${m.name}`} style={{ color: 'var(--redFg)' }} onClick={() => window.confirm(`Ukloniti mentora ${m.name}?`) && run(() => api.del(`/org/mentors/${m.id}`), 'Mentor je uklonjen.')}><Icon name="trash" /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <form className="card" onSubmit={sendInvite} aria-label="Pozovi mentora" style={{ flex: '1 1 320px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Pozovi mentora</h2><p className="muted" style={{ fontSize: 14 }}>Dobija link za postavljanje lozinke.</p></div>
          <div className="fld"><label className="lbl" htmlFor="mi">Ime i prezime</label><input className="inp" id="mi" placeholder="Ime Prezime" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></div>
          <div className="fld"><label className="lbl" htmlFor="me">Email</label><input className="inp" id="me" type="email" placeholder={`ime@${isFac ? 'fakultet' : 'firma'}.rs`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></div>
          <div className="fld"><label className="lbl" htmlFor="mg">Grana</label>
            <select className="inp" id="mg" value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value })}>
              <option value="">— bez dodeljene grane —</option>
              {d.branchOptions.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          </div>
          <button className="btn pri"><Icon name="send" /> Pošalji pozivnicu</button>
        </form>
      </div>

      <section className="card" id="stabla" aria-label="Stabla" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Gde vaši mentori objavljuju tačke</h2><p className="muted" style={{ fontSize: 14 }}>Opšte stablo je podrazumevano. Privatno stablo možete dodati za svoje {isFac ? 'smerove' : 'timove'}.</p></div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'stretch' }}>
          <div className="radio on" style={{ flex: '1 1 320px' }}>
            <span className="rd" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <b>Opšte stablo</b>
              <span className="muted" style={{ fontSize: 14 }}>Vaša glavna grana „{d.orgBranches.find((b) => b.main)?.name || org.name}” se pravi automatski. Dalje je granate sami, a mentori biraju grane unutar nje.</span>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="chip">{stats.generalNodes} tačaka</span>
                {d.orgBranches.filter((b) => !b.main).map((b) => (
                  <span key={b.id} className="chip" style={{ background: 'var(--surface)' }}>
                    {b.name} · {b.nodes}
                    <button aria-label={`Ukloni ${b.name}`} onClick={() => run(() => api.del(`/org/branches/${b.id}`), 'Grana je uklonjena.')} style={{ border: 0, background: 'none', padding: 0, color: 'var(--mute)', display: 'grid' }}><Icon name="x" size={13} /></button>
                  </span>
                ))}
              </div>
              <form className="row" style={{ gap: 6 }} onSubmit={async (e) => { e.preventDefault(); if (newGen.trim().length > 1) { await run(() => api.post('/org/branches', { name: newGen.trim() }), 'Grana je dodata.'); setNewGen(''); } }}>
                <input className="inp" style={{ minHeight: 36, width: 170, fontSize: 13 }} placeholder="Nova grana (npr. Embedded)" aria-label="Naziv nove grane" value={newGen} onChange={(e) => setNewGen(e.target.value)} />
                <button className="btn sm"><Icon name="plus" size={14} /> Dodaj granu</button>
              </form>
            </div>
          </div>
          <div className={`radio${tree?.enabled ? ' on' : ''}`} style={{ flex: '1 1 420px', flexDirection: 'column', gap: 14 }}>
            {!org.allowPrivateTree ? (
              <div className="muted" style={{ fontSize: 14 }}>Privatno stablo nije omogućeno za vašu organizaciju. Javite se administratoru.</div>
            ) : (
              <>
                <div className="row" style={{ justifyContent: 'space-between', width: '100%', gap: 14 }}>
                  <div><b>Privatno stablo: {tree?.name}</b><div className="muted" style={{ fontSize: 14 }}>Samo učenici koji ga izaberu. Delovi su vaši {isFac ? 'smerovi' : 'timovi'}.</div></div>
                  <button className={`toggle${tree?.enabled ? ' on' : ''}`} aria-label="Privatno stablo" aria-pressed={!!tree?.enabled} onClick={() => run(() => api.put('/org/tree', { enabled: !tree?.enabled }), tree?.enabled ? 'Privatno stablo je isključeno.' : 'Privatno stablo je uključeno.')}><i /></button>
                </div>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {tree?.branches.map((b) => (
                    <span key={b.id} className="chip" style={{ background: 'var(--surface)' }}>
                      {b.name} · {b.nodes}
                      <button aria-label={`Ukloni ${b.name}`} onClick={() => run(() => api.del(`/org/tree/branches/${b.id}`), 'Deo je uklonjen.')} style={{ border: 0, background: 'none', padding: 0, color: 'var(--mute)', display: 'grid' }}><Icon name="x" size={13} /></button>
                    </span>
                  ))}
                  <form className="row" style={{ gap: 6 }} onSubmit={async (e) => { e.preventDefault(); if (newPart.trim().length > 1) { await run(() => api.post('/org/tree/branches', { name: newPart.trim() }), 'Deo je dodat.'); setNewPart(''); } }}>
                    <input className="inp" style={{ minHeight: 36, width: 150, fontSize: 13 }} placeholder={isFac ? 'Novi smer' : 'Novi deo'} aria-label="Naziv novog dela" value={newPart} onChange={(e) => setNewPart(e.target.value)} />
                    <button className="btn sm"><Icon name="plus" size={14} /> Dodaj deo</button>
                  </form>
                </div>
                <div className="row" style={{ gap: 10, flexWrap: 'wrap', fontSize: 14 }}>
                  <span style={{ fontWeight: 700 }}>Ko može da uđe:</span>
                  <div className="seg">
                    <button className={tree?.entryMode !== 'CODE' ? 'on' : ''} onClick={() => run(() => api.put('/org/tree', { entryMode: 'ALL' }))}>Svi učenici</button>
                    <button className={tree?.entryMode === 'CODE' ? 'on' : ''} onClick={() => run(() => api.put('/org/tree', { entryMode: 'CODE' }))}>Uz pozivni kod</button>
                  </div>
                  {tree?.entryMode === 'CODE' && <span className="chip">Kod: <b>{tree.joinCode}</b></span>}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="card" id="talenti" aria-label="Talenti" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Talenti</h2><p className="muted" style={{ fontSize: 14 }}>Učenici koje su vaši mentori zabeležili, sa kontaktom koji su podelili.</p></div>
          <button className="btn" onClick={exportCsv} disabled={!d.talents.length}><Icon name="download" /> Izvezi CSV</button>
        </div>
        <div className="tbox">
          <table className="t" style={{ minWidth: 820 }}>
            <thead><tr><th scope="col" style={{ width: '24%' }}>Učenik</th><th scope="col" style={{ width: '16%' }}>Grana</th><th scope="col" style={{ width: '10%', textAlign: 'right' }}>Zadaci</th><th scope="col" style={{ width: '18%' }}>Zabeležio/la</th><th scope="col" style={{ width: '28%' }}>Kontakt</th><th scope="col" style={{ width: '4%' }} /></tr></thead>
            <tbody>
              {d.talents.length === 0 && <tr><td colSpan="6" className="empty">Mentori još nisu zabeležili nijednog učenika.</td></tr>}
              {d.talents.map((t) => (
                <tr key={t.id}>
                  <th scope="row" style={{ textAlign: 'left' }}><div className="row"><Avatar name={t.name} /><div>{t.name}<div className="hint" style={{ fontWeight: 500 }}>{t.school}</div></div></div></th>
                  <td>{t.branch}</td>
                  <td style={{ textAlign: 'right', fontWeight: 800 }}>{t.tasks}</td>
                  <td className="muted">{t.mentor}</td>
                  <td style={{ fontSize: 13.5 }}>
                    {t.email ? <div className="row" style={{ gap: 6 }}><Icon name="mail" size={14} /> {t.email}</div> : <div className="row muted" style={{ gap: 6 }}><Icon name="lock" size={14} /> Kontakt nije podeljen</div>}
                    {t.phone && <div className="row" style={{ gap: 6 }}><Icon name="phone" size={14} /> {t.phone}</div>}
                  </td>
                  <td><button className="ib sm" aria-label={`Ukloni ${t.name} iz talenata`} onClick={() => run(() => api.del(`/org/talents/${t.id}`), 'Uklonjeno iz talenata.')}><Icon name="x" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {edit && <EditMentor edit={edit} options={d.branchOptions} onClose={() => setEdit(null)} onSave={async () => { await run(() => api.put(`/org/mentors/${edit.id}`, { name: edit.name, branchIds: edit.branchIds }), 'Mentor je izmenjen.'); setEdit(null); }} setEdit={setEdit} />}
      {invite && <InviteModal link={invite} onClose={() => setInvite(null)} />}
      <span className="sr">{user.email}</span>
    </OrgShell>
  );
}

function EditMentor({ edit, setEdit, options, onClose, onSave }) {
  const tog = (id) => setEdit({ ...edit, branchIds: edit.branchIds.includes(id) ? edit.branchIds.filter((x) => x !== id) : [...edit.branchIds, id] });
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Izmeni mentora">
      <div className="card" style={{ width: '100%', maxWidth: 520, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ fontSize: 22, fontWeight: 800 }}>Izmeni mentora</h2><button className="ib sm" onClick={onClose} aria-label="Zatvori"><Icon name="x" /></button></div>
        <div className="fld"><label className="lbl" htmlFor="en">Ime i prezime</label><input className="inp" id="en" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
        <div className="fld"><span className="lbl">Grane</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {options.map((b) => <button key={b.id} type="button" className={`pick${edit.branchIds.includes(b.id) ? ' on' : ''}`} aria-pressed={edit.branchIds.includes(b.id)} onClick={() => tog(b.id)}>{b.label}</button>)}
          </div>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}><button className="btn" onClick={onClose}>Otkaži</button><button className="btn pri" onClick={onSave}><Icon name="check" /> Sačuvaj</button></div>
      </div>
    </div>
  );
}
