import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import Markdown, { parseHeadings } from '@shared/components/Markdown';
import { api } from '@shared/lib/api';
import { useToast } from '@shared/lib/toast';
import { timeAgo, scrollMainTo, scrollRoot } from '@shared/lib/utils';
import StudentShell from '../StudentShell.jsx';
import { useSummary } from '../StudentLayout.jsx';

export default function NodePage() {
  const { id } = useParams();
  const toast = useToast();
  const { reload } = useSummary();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await api.get(`/nodes/${id}`);
      setD(r);
      setErr('');
      if (r.node.status !== 'done') api.post(`/nodes/${id}/start`).then(reload).catch(() => {});
    } catch (e) {
      setErr(e.message);
    }
  }, [id, reload]);

  useEffect(() => {
    setD(null);
    load();
    scrollMainTo(0);
  }, [load]);

  if (err)
    return (
      <StudentShell>
        <div className="card empty" style={{ padding: 40 }}>
          <p style={{ marginBottom: 14 }}>{err}</p>
          <Link className="btn pri" to="/">Nazad na stablo</Link>
        </div>
      </StudentShell>
    );
  if (!d) return <StudentShell><div className="empty">Učitavam…</div></StudentShell>;
  return (
    <StudentShell>
      {d.node.type === 'LESSON' ? <Lesson d={d} reload={() => { load(); reload(); }} toast={toast} /> : <Task d={d} reload={() => { load(); reload(); }} toast={toast} />}
    </StudentShell>
  );
}

const Crumbs = ({ d }) => (
  <div className="crumbs">
    <Link to="/">Moje stablo</Link>
    {d.node.crumbs.map((c) => (
      <span key={c} style={{ display: 'contents' }}>
        <Icon name="chevronRight" size={14} />
        <span>{c}</span>
      </span>
    ))}
    <Icon name="chevronRight" size={14} />
    <span style={{ color: 'var(--ink)' }}>{d.node.title}</span>
  </div>
);

function MentorCard({ mentor }) {
  if (!mentor) return null;
  return (
    <div className="row" style={{ padding: '8px 14px 8px 8px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--line)' }}>
      <Avatar name={mentor.name} />
      <div>
        <div className="hint">Mentor</div>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{mentor.name}{mentor.org ? ` · ${mentor.org}` : ''}</div>
      </div>
    </div>
  );
}

// ===================== ZADATAK =====================
const KIND_META = { CODE: ['Kod', 'code'], TEXT: ['Tekst', 'edit'], FILE: ['Fajl', 'paperclip'] };

function Task({ d, reload, toast }) {
  const { node } = d;
  const kinds = node.kinds;
  const lastSub = d.submissions[d.submissions.length - 1];
  const pending = lastSub?.status === 'PENDING';
  const done = d.done;
  // Ono što je učenik poslednje radio: nacrt, a ako ga nema, poslednje poslato rešenje.
  const src = d.draft || lastSub || null;
  const [kind, setKind] = useState(src?.kind && kinds.includes(src.kind) ? src.kind : kinds[0]);
  const [lang, setLang] = useState(src?.language || 'C++');
  const [code, setCode] = useState(src?.kind === 'CODE' ? src.content || '' : '');
  const [text, setText] = useState(src?.kind === 'TEXT' ? src.content || '' : '');
  const [file, setFile] = useState(src?.kind === 'FILE' && src.fileUrl ? { url: src.fileUrl, name: src.fileName } : null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const body = () => ({
    kind,
    language: kind === 'CODE' ? lang : null,
    content: kind === 'CODE' ? code : kind === 'TEXT' ? text : null,
    fileName: kind === 'FILE' ? file?.name : null,
    fileUrl: kind === 'FILE' ? file?.url : null,
  });
  const saveDraft = async () => {
    setBusy(true);
    try {
      await api.put(`/nodes/${node.id}/draft`, body());
      toast('Nacrt je sačuvan.');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    setBusy(true);
    try {
      await api.post(`/nodes/${node.id}/submit`, body());
      toast(pending ? 'Izmena je sačuvana. Rešenje i dalje čeka pregled.' : 'Predato! Rešenje čeka pregled mentora. Možeš da nastaviš dalje.');
      reload();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const upload = async (f) => {
    if (!f) return;
    try {
      const r = await api.upload(f);
      setFile({ url: r.url, name: f.name, size: r.size });
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  const attemptNo = d.submissions.length + 1;
  const wrong = lastSub?.status === 'RETURNED' && !pending && !done;
  const statusText = done ? 'Tačno' : pending ? 'Čeka se pregled' : wrong ? 'Netačno · pošalji ponovo' : d.draft ? `${attemptNo}. pokušaj · nacrt sačuvan` : `${attemptNo}. pokušaj`;
  const statusCls = done ? 'chip green' : pending ? 'chip pink' : wrong ? 'chip red' : 'chip';
  const locked = done; // dok se čeka pregled, rešenje može da se menja
  const lines = Math.max(18, code.split('\n').length);

  return (
    <>
      <Crumbs d={d} />
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="chip out"><Icon name="code" size={14} /> Zadatak</span>
            <span className="chip"><Icon name="clock" size={14} /> oko {node.minutes} min</span>
            <span className="chip green">+{d.xpNow ?? node.xp} XP{d.xpNow != null && d.xpNow < node.xp ? ` (od ${node.xp})` : ''}</span>
            {node.difficulty && <span className="chip pink">{node.difficulty}</span>}
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800 }}>{node.title}</h1>
        </div>
        <MentorCard mentor={node.mentor} />
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section className="card" aria-label="Opis zadatka" style={{ flex: '1 1 340px', minWidth: 0, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800 }}>Šta treba da uradiš</h2>
          <Markdown source={node.content || node.description || ''} />
          {node.sample && (node.sample.input || node.sample.output) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {[['Ulaz', node.sample.input], ['Izlaz', node.sample.output]].map(([l, v]) => v && (
                <div key={l} style={{ flex: '1 1 140px', padding: '12px 14px', borderRadius: 14, background: 'var(--surface2)' }}>
                  <div className="eyebrow" style={{ marginBottom: 4 }}>{l}</div>
                  <code style={{ fontSize: 14, whiteSpace: 'pre-line' }}>{v}</code>
                </div>
              ))}
            </div>
          )}
          {d.hints?.length > 0 && !done && <Hints d={d} reload={reload} toast={toast} />}
          {node.criteria.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ fontSize: 15, fontWeight: 800 }}>Mentor gleda</h3>
              {node.criteria.map((c) => (
                <div key={c} className="row" style={{ alignItems: 'flex-start', fontSize: 14 }}><span style={{ color: 'var(--greenFg)' }}><Icon name="check" /></span>{c}</div>
              ))}
            </div>
          )}
        </section>

        <section className="card" aria-label="Radno okruženje" style={{ flex: '999 1 520px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800 }}>Tvoje rešenje</h2>
            <span className={statusCls}>{statusText}</span>
          </div>
          <div className="tabs" role="tablist">
            {kinds.map((k) => (
              <button key={k} role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
                <Icon name={KIND_META[k][1]} size={16} /> {KIND_META[k][0]}
              </button>
            ))}
          </div>

          {kind === 'CODE' && (
            <>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <select className="inp" aria-label="Jezik" style={{ width: 'auto', minHeight: 40 }} value={lang} onChange={(e) => setLang(e.target.value)} disabled={locked}>
                  <option>C++</option><option>Python</option><option>Java</option><option>JavaScript</option>
                </select>
                <button className="btn sm teal" disabled title="Pokretanje koda u pregledaču još nije dostupno. Mentor pregleda tvoje rešenje.">
                  <Icon name="play" size={14} /> Pokreni sa primerom
                </button>
              </div>
              <div className="code">
                <div className="ln">{Array.from({ length: lines }, (_, i) => i + 1).join('\n')}</div>
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  readOnly={locked}
                  spellCheck={false}
                  aria-label="Kod"
                  placeholder="// Napiši rešenje ovde"
                  rows={lines}
                  style={{ flex: 1, minWidth: 0, background: 'transparent', color: 'inherit', border: 0, outline: 'none', resize: 'none', font: 'inherit', padding: '16px 18px', whiteSpace: 'pre', overflow: 'hidden' }}
                />
              </div>
            </>
          )}
          {kind === 'TEXT' && (
            <div className="fld">
              <label className="lbl" htmlFor="obj">Objasni svoje rešenje</label>
              <textarea className="inp" id="obj" style={{ minHeight: 260 }} value={text} onChange={(e) => setText(e.target.value)} readOnly={locked} placeholder="Kako si razmišljao/la, šta je bilo najteže, šta bi uradio/la drugačije…" />
              <span className="hint">Mentorima je ovo često zanimljivije od samog koda.</span>
            </div>
          )}
          {kind === 'FILE' && (
            <>
              <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files[0]); }}>
                <Icon name="upload" size={26} />
                <b style={{ color: 'var(--ink)' }}>Prevuci fajl ovde</b>
                <span style={{ fontSize: 13.5 }}>ili <button type="button" onClick={() => fileRef.current?.click()} style={{ border: 0, background: 'none', padding: 0, color: 'inherit', textDecoration: 'underline', fontWeight: 700 }} disabled={locked}>izaberi sa računara</button> · .cpp, .py, .zip, slike, PDF do 20 MB</span>
                <input ref={fileRef} type="file" hidden onChange={(e) => upload(e.target.files[0])} />
              </div>
              {file && (
                <div className="row" style={{ padding: '12px 14px', borderRadius: 14, background: 'var(--surface2)', fontSize: 14 }}>
                  <Icon name="paperclip" /><span style={{ flex: 1, fontWeight: 700 }}>{file.name}</span>
                  {file.size && <span className="hint">{Math.max(1, Math.round(file.size / 1024))} KB</span>}
                  {!locked && <button className="ib sm" aria-label="Ukloni fajl" onClick={() => setFile(null)}><Icon name="x" /></button>}
                </div>
              )}
            </>
          )}

          {!done && (
            <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
              {!pending && <button className="btn" onClick={saveDraft} disabled={busy}>Sačuvaj nacrt</button>}
              <button className="btn pri" onClick={submit} disabled={busy}><Icon name="send" /> {pending ? 'Sačuvaj izmene' : lastSub ? 'Pošalji ponovo' : 'Predaj rešenje'}</button>
            </div>
          )}
          {(pending || done || wrong) && (
            <div className="row" style={{ gap: 14, padding: '14px 16px', borderRadius: 16, background: wrong ? 'var(--redSoft)' : pending ? 'var(--pink)' : 'var(--greenSoft)', color: pending ? 'var(--pinkInk)' : undefined }}>
              <span style={{ width: 40, height: 40, borderRadius: 13, display: 'grid', placeItems: 'center', background: wrong ? 'var(--red)' : pending ? '#F6C453' : 'var(--green)', color: pending ? '#4A3300' : '#fff', flex: 'none' }}><Icon name={wrong ? 'x' : pending ? 'clock' : 'check'} size={20} /></span>
              <div>
                <div style={{ fontWeight: 800 }}>{done ? `Tačno! Na ovom zadatku imaš ${d.xpEarned ?? 0} od ${d.xpMax ?? node.xp} XP.` : wrong ? 'Mentor je ocenio rešenje kao netačno.' : 'Čeka se pregled mentora.'}</div>
                <div style={{ fontSize: 14 }}>
                  {done
                    ? `Poeni su ti dodati i tačka se računa kao završena.${d.hintCost > 0 ? ` Hintovi koje si otvorio/la oduzeli su ${d.hintCost} XP.` : ''}`
                    : wrong
                      ? 'Pročitaj smernice u komentarima, ispravi rešenje i pošalji ponovo. Možeš i da nastaviš dalje, ali poeni se ne broje dok rešenje nije tačno.'
                      : 'Možeš da izmeniš rešenje dok se ne pregleda i da nastaviš sa sledećim tačkama. Poeni se računaju tek kad mentor oceni kao tačno.'}
                </div>
              </div>
            </div>
          )}
          {(pending || wrong) && d.node.nexts?.map((n) => <Link key={n.id} className="btn" to={`/tacka/${n.id}`}>Nastavi dalje: {n.title} <Icon name="arrowRight" /></Link>)}
          {done && <Link className="btn pri" to="/">Nazad na stablo <Icon name="arrowRight" /></Link>}
        </section>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <Comments d={d} reload={reload} toast={toast} />
        <Ask d={d} reload={reload} toast={toast} />
      </div>
    </>
  );
}

function Hints({ d, reload, toast }) {
  const open = async (h) => {
    const real = Math.min(h.cost, d.xpNow ?? h.cost); // ne može da se oduzme više nego što zadatak još nosi
    if (!h.opened && real > 0 && !window.confirm(`Otvaranje ovog hinta oduzima ${real} XP (zadatak će nositi ${Math.max(0, (d.xpNow ?? 0) - real)} od ${d.xpMax} XP). Otvoriti?`)) return;
    try {
      await api.post(`/nodes/${d.node.id}/hints/${h.index}`);
      reload();
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h3 style={{ fontSize: 15, fontWeight: 800 }}>Hintovi</h3>
      {d.hints.map((h) => (
        <div key={h.index} style={{ padding: '12px 14px', borderRadius: 14, background: 'var(--surface2)', fontSize: 14 }}>
          {h.opened ? (
            <><b>Hint {h.index + 1}:</b> {h.text}</>
          ) : (
            <div className="row" style={{ justifyContent: 'space-between', gap: 10 }}>
              <span>Hint {h.index + 1}{h.cost > 0 ? ` · oduzima ${Math.min(h.cost, d.xpNow ?? h.cost)} XP` : ' · besplatan'}</span>
              <button className="btn sm teal" onClick={() => open(h)}>Otvori</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Comments({ d, reload, toast }) {
  const [reply, setReply] = useState('');
  const subs = d.submissions.filter((s) => s.comments.length || s.status === 'RETURNED');
  const last = d.submissions[d.submissions.length - 1];
  const send = async () => {
    if (!reply.trim() || !last) return;
    try {
      await api.post(`/submissions/${last.id}/comments`, { body: reply.trim() });
      setReply('');
      reload();
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  return (
    <section className="card" aria-label="Komentari mentora" style={{ flex: '1 1 420px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800 }}>Komentari mentora</h2>
      {subs.length === 0 && <div className="empty">Kad predaš rešenje, ovde se pojavljuju komentari mentora.</div>}
      {subs.map((s) => (
        <div key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {s.comments.map((c) => (
            <div key={c.id} className="row" style={{ alignItems: 'flex-start', gap: 12, flexDirection: c.mine ? 'row-reverse' : 'row' }}>
              <Avatar name={c.author} cls={c.mine ? '' : 'p'} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, alignItems: c.mine ? 'flex-end' : 'flex-start' }}>
                <div className="hint">{c.mine ? 'Ti' : <b style={{ color: 'var(--ink)' }}>{c.author}</b>} · {s.attempt}. pokušaj · {timeAgo(c.createdAt)}</div>
                <div className={c.mine ? 'bubbleR' : 'bubbleL'}>{c.body}</div>
              </div>
            </div>
          ))}
        </div>
      ))}
      {last && last.comments.length > 0 && (
        <div className="row">
          <input className="inp" placeholder="Odgovori mentoru…" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} aria-label="Odgovor mentoru" />
          <button className="ib" onClick={send} aria-label="Pošalji odgovor"><Icon name="send" /></button>
        </div>
      )}
    </section>
  );
}

function Ask({ d, reload, toast }) {
  const [body, setBody] = useState('');
  const send = async () => {
    try {
      await api.post(`/nodes/${d.node.id}/questions`, { body });
      setBody('');
      toast('Pitanje je poslato mentoru.');
      reload();
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  const report = async (id) => {
    try {
      await api.post(`/questions/${id}/report`);
      toast('Hvala, pitanje je prijavljeno moderatoru.');
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  return (
    <section id="pitanja" className="card" aria-label="Pitanje za ovu tačku" style={{ flex: '1 1 360px', minWidth: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800 }}>Pitaj mentora</h2>
        {d.canAsk ? <span className="chip green"><Icon name="check" size={14} /> Otključano od nivoa {d.minLevel}</span> : <span className="chip"><Icon name="lock" size={14} /> Od nivoa {d.minLevel}</span>}
      </div>
      <p className="muted" style={{ fontSize: 14 }}>Pitanje ostaje vezano za ovu tačku, pa ga vide i drugi učenici koji ovde zapnu.</p>
      {d.canAsk ? (
        <>
          <div className="fld"><label className="lbl" htmlFor="pit">Tvoje pitanje</label><textarea className="inp" id="pit" placeholder="npr. Zašto ne mogu da počnem sa najveci = 0?" value={body} onChange={(e) => setBody(e.target.value)} /></div>
          <button className="btn teal" style={{ alignSelf: 'flex-start' }} onClick={send} disabled={body.trim().length < 5}><Icon name="send" /> Pošalji pitanje</button>
        </>
      ) : (
        <div className="okbox" style={{ background: 'var(--surface2)', color: 'var(--mute)' }}>Reši još par tačaka i dostigni nivo {d.minLevel} da bi mogao/la da postavljaš pitanja.</div>
      )}
      {d.questions.length > 0 && (
        <div style={{ paddingTop: 6, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="eyebrow">Već pitano ovde</div>
          {d.questions.map((q) => (
            <div key={q.id} style={{ fontSize: 14 }}>
              <b>{q.body}</b>
              {q.answer ? <div className="muted">{q.answeredBy}: {q.answer}</div> : <div className="hint">{q.mine ? 'Čeka odgovor mentora.' : ''}</div>}
              {!q.mine && <button onClick={() => report(q.id)} style={{ border: 0, background: 'none', padding: 0, fontSize: 12, color: 'var(--mute)', textDecoration: 'underline' }}>Prijavi</button>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ===================== LEKCIJA =====================
function Lesson({ d, reload, toast }) {
  const { node } = d;
  const nav = useNavigate();
  const [pick, setPick] = useState(null);
  const [fb, setFb] = useState(null);
  const [busy, setBusy] = useState(false);
  const [scrolled, setScrolled] = useState(0);
  const heads = useMemo(() => parseHeadings(node.content || ''), [node.content]);
  const solved = fb?.correct || d.done;

  useEffect(() => {
    const root = scrollRoot();
    const f = () => {
      const el = root === window ? document.documentElement : root;
      const h = el.scrollHeight - (root === window ? window.innerHeight : el.clientHeight);
      const y = root === window ? window.scrollY : el.scrollTop;
      setScrolled(h > 0 ? Math.min(100, Math.round((y / h) * 100)) : 100);
    };
    f();
    root.addEventListener('scroll', f, { passive: true });
    return () => root.removeEventListener('scroll', f);
  }, []);

  const answer = async (i) => {
    if (solved) return;
    setPick(i);
    try {
      setFb(await api.post(`/nodes/${node.id}/quiz`, { answer: i }));
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  const finish = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/nodes/${node.id}/complete`, { answer: pick });
      if (r.xp) toast(`Lekcija završena! +${r.xp} XP`);
      reload();
      nav(node.unlocks ? `/tacka/${node.unlocks.id}` : '/');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Crumbs d={d} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}>
        <article className="card" style={{ flex: '999 1 560px', minWidth: 0, maxWidth: 820, padding: '40px 44px', display: 'flex', flexDirection: 'column', gap: 22, fontSize: 16.5, lineHeight: 1.7 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="chip teal"><Icon name="book" size={14} /> Lekcija</span>
            <span className="chip"><Icon name="clock" size={14} /> {node.minutes} min čitanja</span>
            <span className="chip green">+{node.xp} XP</span>
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.1 }}>{node.title}</h1>
          {node.mentor && (
            <div className="row" style={{ gap: 12 }}>
              <Avatar name={node.mentor.name} cls="g" />
              <div style={{ fontSize: 14, lineHeight: 1.4 }}><b>{node.mentor.name}</b><div className="muted">Mentor{node.mentor.org ? ` · ${node.mentor.org}` : ''}</div></div>
            </div>
          )}
          <Markdown source={node.content || node.description || ''} />
          {node.quiz && (
            <section aria-label="Proveri znanje" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 22, borderRadius: 18, border: '1.5px solid var(--line)' }}>
              <div className="eyebrow">Proveri znanje</div>
              <p style={{ fontWeight: 700 }}>{node.quiz.question}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {node.quiz.options.map((o, i) => (
                  <button key={o} className={`pick ans${pick === i && fb ? (fb.correct ? ' okp' : ' badp') : ''}`} onClick={() => answer(i)}>{o}</button>
                ))}
              </div>
              {fb && <p className={fb.correct ? 'ok' : 'bad'} style={{ fontSize: 14.5, fontWeight: 700 }}>{fb.correct ? `Tačno! ${fb.explain || ''}` : 'Nije to. Probaj ponovo.'}</p>}
              {d.done && !fb && <p className="ok" style={{ fontSize: 14.5, fontWeight: 700 }}>Već si rešio/la ovu proveru.</p>}
            </section>
          )}
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
            <Link className="btn" to="/"><Icon name="arrowLeft" /> Nazad na stablo</Link>
            {d.done ? (
              node.unlocks && <Link className="btn pri" to={`/tacka/${node.unlocks.id}`}>Sledeće: {node.unlocks.title} <Icon name="arrowRight" /></Link>
            ) : (
              <button className="btn pri" onClick={finish} disabled={busy || (node.quiz && !fb?.correct)} title={node.quiz && !fb?.correct ? 'Prvo tačno odgovori na proveru znanja' : undefined}>
                Završi lekciju{node.unlocks ? ` · sledeće: ${node.unlocks.title}` : ''} <Icon name="arrowRight" />
              </button>
            )}
          </div>
        </article>
        <aside className="sidecol" style={{ flex: '1 1 240px', maxWidth: 300, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <nav className="card" aria-label="Sadržaj lekcije" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="eyebrow">Sadržaj</div>
            {heads.length === 0 && <span className="hint">Kratka lekcija bez poglavlja.</span>}
            {heads.map((h) => (
              <a key={h.id} href={`#${h.id}`} className="row muted" style={{ textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>
                <span style={{ width: 16 }} />{h.text}
              </a>
            ))}
            <div className="bar" style={{ marginTop: 4 }}><i style={{ width: `${solved ? 100 : scrolled}%`, background: '#2A7F62' }} /></div>
            <span className="hint">Pročitano {solved ? 100 : scrolled}%</span>
          </nav>
          {node.unlocks && (
            <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="eyebrow">Otključava</div>
              {node.nexts.map((n) => <div key={n.id} className="row" style={{ fontWeight: 700, fontSize: 14 }}><Icon name={n.type === 'LESSON' ? 'book' : 'code'} /> {n.title}</div>)}
              {node.required && <p className="hint">Lekcija je obavezna pre ove tačke na grani.</p>}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
