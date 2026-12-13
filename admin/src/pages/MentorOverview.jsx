import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import { useAuth } from '@shared/lib/auth';
import { api } from '@shared/lib/api';
import { useToast } from '@shared/lib/toast';
import { timeAgo } from '@shared/lib/utils';
import { MentorShell } from '../shells.jsx';
import { PostForm } from './StaffPosts.jsx';
import { useHashScroll } from '../hooks.js';

const greet = () => {
  const h = new Date().getHours();
  return h < 11 ? 'Dobro jutro' : h < 18 ? 'Dobar dan' : 'Dobro veče';
};

export default function MentorOverview() {
  const toast = useToast();
  const nav = useNavigate();
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [selId, setSelId] = useState(null);
  const [comment, setComment] = useState('');
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  useHashScroll(!!d);

  const load = useCallback(() => api.get('/mentor/overview').then(setD).catch((e) => toast(e.message, 'err')), [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
      await load();
      return true;
    } catch (e) {
      toast(e.message, 'err');
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!d) return <MentorShell><div className="empty">Učitavam…</div></MentorShell>;
  const sel = d.pending.find((p) => p.id === selId) || d.pending[0];
  const review = async (action) => {
    if (action === 'return' && !comment.trim()) return toast('Napiši komentar da učenik zna šta da popravi.', 'err');
    const ok = await run(() => api.post(`/mentor/submissions/${sel.id}/review`, { action, comment: comment.trim() || undefined }), action === 'approve' ? `Odobreno · +${sel.xp} XP` : 'Vraćeno na doradu.');
    if (ok) {
      setComment('');
      setSelId(null);
    }
  };
  const delNode = (n) => window.confirm(`Obrisati tačku „${n.title}”? Napredak učenika na njoj se briše.`) && run(() => api.del(`/mentor/nodes/${n.id}`), 'Tačka je obrisana.');

  return (
    <MentorShell pending={d.stats.pending} questions={d.stats.questions}>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div className="row" style={{ gap: 16 }}>
          <Link to="/mentor/profil" aria-label="Moj profil"><Avatar user={user} style={{ width: 64, height: 64, borderRadius: 20, fontSize: 22 }} /></Link>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1 style={{ fontSize: 30, fontWeight: 800 }}>{greet()}, {d.me.firstName}</h1>
            <p className="muted">{d.me.org}{d.branches.length ? ` · mentor na granama ${d.branches.join(', ')}` : ''}</p>
          </div>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <a className="btn" href="#objava"><Icon name="megaphone" /> Objavi vest</a>
          <Link className="btn pri" to="/mentor/nova-tacka"><Icon name="plus" /> Nova tačka</Link>
        </div>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki" style={{ background: 'var(--pink)', color: '#7A1F38' }}><Icon name="inbox" /></div><b>{d.stats.pending}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>rešenja čeka pregled</span></div>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki"><Icon name="question" /></div><b>{d.stats.questions}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>novih pitanja učenika</span></div>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki"><Icon name="users" /></div><b>{d.stats.students}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>učenika na tvojim tačkama</span></div>
        <div className="card kpi" style={{ flex: '1 1 200px', minWidth: 0 }}><div className="ki" style={{ background: 'var(--greenSoft)', color: 'var(--greenFg)' }}><Icon name="star" /></div><b>{d.stats.talents}</b><span className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>zabeleženih talenata</span></div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section id="resenja" className="card" aria-label="Rešenja za pregled" style={{ flex: '999 1 520px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Rešenja za pregled</h2><span className="chip pink">{d.pending.length} novih</span></div>
          {d.pending.length === 0 && <div className="empty">Nema rešenja koja čekaju pregled. 🎉</div>}
          {sel && (
            <div className="featured" style={{ border: '1.5px solid var(--pri)', borderRadius: 18, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <Avatar name={sel.student} />
                <div style={{ flex: 1, minWidth: 160 }}><b>{sel.student}</b><div className="hint">{sel.node} · {sel.attempt}. pokušaj · {timeAgo(sel.updatedAt)}</div></div>
                <span className="chip">{sel.kind === 'CODE' ? `Kod${sel.language ? ` · ${sel.language}` : ''}` : sel.kind === 'TEXT' ? 'Tekst' : 'Fajl'}</span>
              </div>
              {sel.content && <pre style={{ margin: 0, padding: '12px 14px', borderRadius: 12, background: 'var(--code)', color: '#E3EEF0', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12.5, lineHeight: 1.6, overflowX: 'auto', whiteSpace: sel.kind === 'TEXT' ? 'pre-wrap' : 'pre' }}>{sel.content}</pre>}
              {sel.fileUrl && <a className="btn sm" href={sel.fileUrl} target="_blank" rel="noreferrer noopener" style={{ alignSelf: 'flex-start' }}><Icon name="download" size={14} /> {sel.fileName || 'Preuzmi fajl'}</a>}
              {sel.comments.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="eyebrow">Prethodni komentari</div>
                  {sel.comments.map((c) => <div key={c.id} style={{ fontSize: 13.5 }}><b>{c.mine ? 'Ti' : c.author}:</b> <span className="muted">{c.body}</span></div>)}
                </div>
              )}
              <div className="fld"><label className="lbl" htmlFor="kom">Komentar za {sel.student.split(' ')[0]}</label><textarea className="inp" id="kom" style={{ minHeight: 80 }} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Šta je dobro, šta da popravi…" /></div>
              {sel.hintCost > 0 && <p className="hint">Učenik je otvorio hintove: oduzeto {sel.hintCost} XP, pa zadatak nosi {sel.xp} od {sel.xpMax} XP.</p>}
              <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button className="btn" disabled={busy} onClick={() => review('return')}>Netačno · pošalji smernice</button>
                <button className="btn pri" disabled={busy} onClick={() => review('approve')}><Icon name="check" /> Tačno · +{sel.xp} XP{sel.hintCost > 0 ? ` (od ${sel.xpMax})` : ''}</button>
              </div>
            </div>
          )}
          {d.pending.filter((p) => p.id !== sel?.id).map((p) => (
            <div key={p.id} className="row" style={{ padding: '10px 4px', borderBottom: '1px solid var(--line)' }}>
              <Avatar name={p.student} />
              <div style={{ flex: 1, minWidth: 0 }}><b>{p.student}</b><div className="hint">{p.node} · {timeAgo(p.updatedAt)}</div></div>
              <button className="btn sm" onClick={() => { setSelId(p.id); setComment(''); }}>Pregledaj</button>
            </div>
          ))}
        </section>

        <section id="pitanja" className="card" aria-label="Pitanja učenika" style={{ flex: '1 1 320px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Pitanja učenika</h2><span className="chip">{d.questions.length}</span></div>
          {d.questions.length === 0 && <div className="empty">Nema novih pitanja.</div>}
          {d.questions.map((q) => (
            <div key={q.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
              <div className="hint"><b style={{ color: 'var(--ink)' }}>{q.student}</b> · na tački {q.node}</div>
              <p style={{ fontSize: 14 }}>{q.body}</p>
              <div className="row">
                <input className="inp" style={{ minHeight: 40, fontSize: 14 }} placeholder="Odgovori…" aria-label={`Odgovor za ${q.student}`} value={answers[q.id] || ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
                <button className="ib sm" aria-label="Pošalji odgovor" disabled={busy || (answers[q.id] || '').trim().length < 2} onClick={() => run(() => api.post(`/mentor/questions/${q.id}/answer`, { answer: answers[q.id].trim() }), 'Odgovor je poslat.')}><Icon name="send" /></button>
              </div>
            </div>
          ))}
        </section>
      </div>

      <section className="card" aria-label="Moje tačke" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Moje tačke na stablu</h2><Link className="btn sm pri" to="/mentor/nova-tacka"><Icon name="plus" size={14} /> Nova tačka</Link></div>
        <div className="tbox">
          <table className="t" style={{ minWidth: 760 }}>
            <thead><tr><th scope="col" style={{ width: '30%' }}>Naziv</th><th scope="col" style={{ width: '12%' }}>Tip</th><th scope="col" style={{ width: '22%' }}>Stablo · grana</th><th scope="col" style={{ width: '11%', textAlign: 'right' }}>Pokušaji</th><th scope="col" style={{ width: '12%', textAlign: 'right' }}>Prolaznost</th><th scope="col" style={{ width: '13%', textAlign: 'right' }}>Akcije</th></tr></thead>
            <tbody>
              {d.nodes.length === 0 && <tr><td colSpan="6" className="empty">Još nemaš tačaka. Dodaj prvu lekciju ili zadatak.</td></tr>}
              {d.nodes.map((n) => (
                <tr key={n.id}>
                  <th scope="row" style={{ textAlign: 'left' }}>{n.title}{n.status === 'DRAFT' && <span className="chip pink" style={{ marginLeft: 8 }}>Nacrt</span>}</th>
                  <td><span className={`chip ${n.type === 'LESSON' ? 'teal' : 'out'}`}>{n.type === 'LESSON' ? 'Lekcija' : 'Zadatak'}</span></td>
                  <td className="muted">{n.tree.replace(' · privatno', '')} · {n.branch}</td>
                  <td style={{ textAlign: 'right' }}>{n.attempts}</td>
                  <td style={{ textAlign: 'right' }}>{n.passRate == null ? '—' : `${n.passRate}%`}</td>
                  <td><div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                    <button className="ib sm" aria-label={`Izmeni ${n.title}`} onClick={() => nav(`/mentor/tacka/${n.id}`)}><Icon name="edit" /></button>
                    <button className="ib sm" aria-label={`Obriši ${n.title}`} style={{ color: 'var(--redFg)' }} onClick={() => delNode(n)}><Icon name="trash" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section id="istaknuti" className="card" aria-label="Istaknuti učenici" style={{ flex: '999 1 520px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Istaknuti učenici na tvojim granama</h2><p className="muted" style={{ fontSize: 14 }}>Kontakt vidiš samo kod učenika koji su to dozvolili. Zabeleženi odlaze u Talente tvoje organizacije.</p></div>
          <div className="tbox">
            <table className="t" style={{ minWidth: 640 }}>
              <thead><tr><th scope="col" style={{ width: '30%' }}>Učenik</th><th scope="col" style={{ width: '14%', textAlign: 'right' }}>Zadaci</th><th scope="col" style={{ width: '34%' }}>Kontakt</th><th scope="col" style={{ width: '22%' }} /></tr></thead>
              <tbody>
                {d.featured.length === 0 && <tr><td colSpan="4" className="empty">Još nema učenika sa rešenim zadacima na tvojim granama.</td></tr>}
                {d.featured.map((s) => (
                  <tr key={`${s.studentId}-${s.branch}`}>
                    <th scope="row" style={{ textAlign: 'left' }}><div className="row"><Avatar name={s.name} /><div>{s.name}<div className="hint" style={{ fontWeight: 500 }}>{s.branch} · {s.place}. mesto</div></div></div></th>
                    <td style={{ textAlign: 'right', fontWeight: 800 }}>{s.tasks}</td>
                    <td className="muted" style={{ fontSize: 13.5 }}>
                      {s.shared ? <>{s.email}{s.phone && <><br />{s.phone}</>}</> : <span className="row" style={{ gap: 6 }}><Icon name="lock" size={14} /> Učenik nije podelio kontakt</span>}
                    </td>
                    <td><div className="row" style={{ justifyContent: 'flex-end' }}>
                      {s.noted ? (
                        <button className="chip green" onClick={() => run(() => api.del(`/mentor/talents/${s.studentId}`), 'Uklonjeno iz talenata.')} title="Ukloni iz talenata" style={{ border: 0 }}><Icon name="check" size={14} /> Zabeleženo</button>
                      ) : (
                        <button className="btn sm" onClick={() => run(() => api.post('/mentor/talents', { studentId: s.studentId }), 'Učenik je zabeležen kao talenat.')}><Icon name="star" size={14} /> Zabeleži</button>
                      )}
                      {!s.shared && !s.noted && <button className="btn sm" onClick={() => run(() => api.post(`/mentor/students/${s.studentId}/message`, {}), 'Poruka je poslata učeniku.')}><Icon name="mail" size={14} /> Pošalji poruku</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section id="objava" className="card" aria-label="Objavi u Prilike" style={{ flex: '1 1 340px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h2 style={{ fontSize: 18, fontWeight: 800 }}>Objavi u Prilike</h2><p className="muted" style={{ fontSize: 14 }}>Vest izlazi u ime {d.me.org}.</p></div>
          <PostForm compact />
        </section>
      </div>
    </MentorShell>
  );
}
