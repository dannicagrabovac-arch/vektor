import { useEffect, useState } from 'react';
import { api } from '@shared/lib/api';
import { fmtNum, initials } from '@shared/lib/utils';
import Avatar from '@shared/components/Avatar';
import { useAuth } from '@shared/lib/auth';
import StudentShell from '../StudentShell.jsx';

const PERIODS = [['sve', 'Ukupno'], ['mesec', 'Poslednjih 30 dana'], ['nedelja', 'Poslednjih 7 dana']];

const chg = (c) => (c > 0 ? { t: `+${c}`, cls: 'green' } : c < 0 ? { t: `−${Math.abs(c)}`, cls: 'red' } : { t: '0', cls: '' });

export default function Leaderboard() {
  const { user } = useAuth();
  const [f, setF] = useState({ period: 'sve', treeId: '', branchId: '', orgId: '' });
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    api.get(`/leaderboard?${qs}`).then((r) => { setD(r); setErr(''); }).catch((e) => setErr(e.message));
  }, [f]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value, ...(k === 'treeId' ? { branchId: '', orgId: '' } : {}) }));
  const podium = d ? [d.rows[1], d.rows[0], d.rows[2]].filter(Boolean) : [];
  const pad = { 1: 20, 2: 34, 3: 44 };

  return (
    <StudentShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800 }}>Rang lista</h1>
          <p className="muted">Ko je rešio najviše zadataka na izabranoj grani. Mentori ovde traže talente.</p>
        </div>
        <div className="seg" role="group" aria-label="Period">
          {PERIODS.map(([id, l]) => <button key={id} className={f.period === id ? 'on' : ''} onClick={() => setF((s) => ({ ...s, period: id }))}>{l}</button>)}
        </div>
      </header>
      <div className="card" style={{ padding: 16, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
        <div className="fld" style={{ flex: '1 1 200px' }}>
          <label className="lbl" htmlFor="f1">Stablo</label>
          <select className="inp" id="f1" value={d?.applied.treeId || ''} onChange={set('treeId')}>
            {d?.filters.trees.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div className="fld" style={{ flex: '1 1 200px' }}>
          <label className="lbl" htmlFor="f2">Grana</label>
          <select className="inp" id="f2" value={f.branchId} onChange={set('branchId')}>
            <option value="">Sve grane</option>
            {d?.filters.branches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
        </div>
        <div className="fld" style={{ flex: '1 1 240px' }}>
          <label className="lbl" htmlFor="f3">Fakultet / firma</label>
          <select className="inp" id="f3" value={f.orgId} onChange={set('orgId')}>
            <option value="">Svi</option>
            {d?.filters.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      </div>
      {err && <div className="errbox">{err}</div>}
      {d && d.rows.length === 0 && <div className="card empty">Još nema rešenih zadataka za izabrani filter.</div>}
      {podium.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
          {podium.map((p) => (
            <div key={p.userId} className="card" style={{ flex: '1 1 220px', minWidth: 0, padding: 20, paddingTop: pad[p.rank], display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
              <div className={`medal m${p.rank}`}>{p.rank}</div>
              <div className="av" style={{ width: 56, height: 56, borderRadius: 18, fontSize: 18 }}>{initials(p.name.split(' ')[0], p.name.split(' ').slice(-1)[0])}</div>
              <div><div style={{ fontWeight: 800, fontSize: 16 }}>{p.name}</div><div className="hint">{p.school}</div></div>
              <span className="chip green">{p.tasks} zadataka</span>
            </div>
          ))}
        </div>
      )}
      {d && d.rows.length > 0 && (
        <div className="tbox card" style={{ padding: 0 }}>
          <table className="t" style={{ width: '100%', minWidth: 640 }}>
            <thead><tr><th scope="col" style={{ width: '8%' }}>#</th><th scope="col" style={{ width: '34%' }}>Učenik</th><th scope="col" style={{ width: '28%' }}>Škola</th><th scope="col" style={{ width: '12%', textAlign: 'right' }}>Zadaci</th><th scope="col" style={{ width: '10%', textAlign: 'right' }}>XP</th><th scope="col" style={{ width: '8%', textAlign: 'right' }}>Promena</th></tr></thead>
            <tbody>
              {d.rows.slice(3).map((r) => (
                <tr key={r.userId} className={r.me ? 'meRow' : ''}>
                  <td style={{ fontWeight: 800 }}>{r.rank}</td>
                  <td><div className="row"><Avatar name={r.name} />{r.me ? <b>Ti · {r.name}</b> : <b>{r.name}</b>}</div></td>
                  <td className="muted">{r.school}</td>
                  <td style={{ textAlign: 'right', fontWeight: 800 }}>{r.tasks}</td>
                  <td style={{ textAlign: 'right' }}>{fmtNum(r.xp)}</td>
                  <td style={{ textAlign: 'right' }}><span className={`chip ${chg(r.change).cls}`}>{chg(r.change).t}</span></td>
                </tr>
              ))}
              {!d.rows.some((r) => r.me) && (
                <tr className="meRow">
                  <td style={{ fontWeight: 800 }}>{d.me.rank}</td>
                  <td><div className="row"><Avatar user={user} /><b>Ti · {user.firstName} {user.lastName}</b></div></td>
                  <td className="muted">{user.profile?.school}{user.profile?.city ? `, ${user.profile.city}` : ''}</td>
                  <td style={{ textAlign: 'right', fontWeight: 800 }}>{d.me.tasks}</td>
                  <td style={{ textAlign: 'right' }}>{fmtNum(d.me.xp)}</td>
                  <td style={{ textAlign: 'right' }}><span className={`chip ${chg(d.me.change).cls}`}>{chg(d.me.change).t}</span></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </StudentShell>
  );
}
