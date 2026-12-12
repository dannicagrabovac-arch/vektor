import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import Avatar from '@shared/components/Avatar';
import Markdown from '@shared/components/Markdown';
import { api } from '@shared/lib/api';
import { useAuth } from '@shared/lib/auth';
import { useToast } from '@shared/lib/toast';
import { MentorShell } from '../shells.jsx';

const KINDS = [['CODE', 'Kod'], ['TEXT', 'Tekst'], ['FILE', 'Fajl']];

export default function MentorNode() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const taRef = useRef(null);
  const fileRef = useRef(null);

  const [trees, setTrees] = useState(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    type: 'TASK', title: '', content: '', xp: 60, minutes: 25, difficulty: '', required: true,
    kinds: ['CODE', 'TEXT'], criteria: '', sampleIn: '', sampleOut: '',
    quizOn: false, quizQ: '', quizOpts: ['', '', ''], quizCorrect: 0, quizExplain: '',
  });
  const [place, setPlace] = useState({ treeId: '', branchId: '', afterId: '' });
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    api.get('/mentor/trees').then((r) => setTrees(r.trees)).catch((e) => toast(e.message, 'err'));
  }, [toast]);

  // izmena postojeće tačke
  useEffect(() => {
    if (!editing) return;
    api.get(`/mentor/nodes/${id}`).then(({ node: n }) => {
      const c = n.config || {};
      setPlace({ treeId: n.treeId, branchId: n.branchId, afterId: n.afterId });
      setF({
        type: n.type, title: n.title, content: n.content || '', xp: n.xp, minutes: n.minutes, difficulty: n.difficulty || '', required: n.required,
        kinds: c.kinds || ['CODE', 'TEXT'], criteria: (c.criteria || []).join('\n'), sampleIn: c.sample?.input || '', sampleOut: c.sample?.output || '',
        quizOn: !!c.quiz, quizQ: c.quiz?.question || '', quizOpts: c.quiz?.options?.length ? c.quiz.options : ['', '', ''], quizCorrect: c.quiz?.correct || 0, quizExplain: c.quiz?.explain || '',
        status: n.status,
      });
    }).catch((e) => toast(e.message, 'err'));
  }, [editing, id, toast]);

  // podrazumevano mesto za novu tačku: kraj prve grane koja ima tačke
  useEffect(() => {
    if (editing || !trees || place.treeId) return;
    const t = trees[0];
    const b = t.branches.find((x) => x.nodes.length) || t.branches[0];
    if (!b) return;
    const last = [...b.nodes].reverse().find((n) => n.type !== 'GOAL') || null;
    setPlace({ treeId: t.id, branchId: b.id, afterId: last ? last.id : t.startId });
  }, [trees, editing, place.treeId]);

  const nodeTitle = useMemo(() => {
    const m = {};
    trees?.forEach((t) => {
      if (t.startId) m[t.startId] = 'Start';
      t.branches.forEach((b) => b.nodes.forEach((n) => (m[n.id] = n.title)));
    });
    return m;
  }, [trees]);

  const tree = trees?.find((t) => t.id === place.treeId);
  const branch = tree?.branches.find((b) => b.id === place.branchId);
  const placeMain = tree && branch ? `${tree.name} · ${branch.label}` : 'Izaberi mesto';
  const placeSub = place.afterId ? `Posle „${nodeTitle[place.afterId] || '…'}”` : '';

  const insert = (before, after = before, placeholder = '') => {
    const ta = taRef.current;
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    const sel = f.content.slice(s, e) || placeholder;
    const next = f.content.slice(0, s) + before + sel + after + f.content.slice(e);
    setF((x) => ({ ...x, content: next }));
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  };
  const insertLine = (prefix) => {
    const ta = taRef.current;
    const s = f.content.lastIndexOf('\n', ta.selectionStart - 1) + 1;
    setF((x) => ({ ...x, content: x.content.slice(0, s) + prefix + x.content.slice(s) }));
    requestAnimationFrame(() => ta.focus());
  };
  const uploadImage = async (file) => {
    if (!file) return;
    try {
      const r = await api.upload(file);
      insert(`\n![${file.name}](${r.url})\n`, '');
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  const save = async (status) => {
    if (f.title.trim().length < 3) return toast('Unesi naziv tačke (najmanje 3 znaka).', 'err');
    if (!place.afterId || !place.branchId) return toast('Izaberi mesto na stablu.', 'err');
    const config =
      f.type === 'TASK'
        ? {
            kinds: f.kinds.length ? f.kinds : ['TEXT'],
            criteria: f.criteria.split('\n').map((s) => s.trim()).filter(Boolean),
            sample: f.sampleIn || f.sampleOut ? { input: f.sampleIn, output: f.sampleOut } : undefined,
          }
        : f.quizOn && f.quizQ.trim() && f.quizOpts.filter((o) => o.trim()).length >= 2
          ? { quiz: { question: f.quizQ.trim(), options: f.quizOpts.map((o) => o.trim()).filter(Boolean), correct: Math.min(f.quizCorrect, f.quizOpts.filter((o) => o.trim()).length - 1), explain: f.quizExplain || undefined } }
          : null;
    const body = {
      ...place, type: f.type, title: f.title.trim(), content: f.content, xp: Number(f.xp) || 0, minutes: Number(f.minutes) || 0,
      difficulty: f.difficulty || null, required: f.required, status, config,
    };
    setBusy(true);
    try {
      if (editing) await api.put(`/mentor/nodes/${id}`, body);
      else await api.post('/mentor/nodes', body);
      toast(status === 'DRAFT' ? 'Nacrt je sačuvan.' : 'Tačka je objavljena na stablu.');
      nav('/mentor');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const isTask = f.type === 'TASK';
  const toggleKind = (k) => setF((s) => ({ ...s, kinds: s.kinds.includes(k) ? s.kinds.filter((x) => x !== k) : [...s.kinds, k] }));

  return (
    <MentorShell>
      <div className="crumbs"><Link to="/mentor">Pregled</Link><Icon name="chevronRight" size={14} /><span style={{ color: 'var(--ink)' }}>{editing ? 'Izmena tačke' : 'Nova tačka'}</span></div>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800 }}>{editing ? 'Izmena tačke na stablu' : 'Nova tačka na stablu'}</h1>
          <p className="muted">Lekcija uči, zadatak proverava. Obe mogu da budu uslov za dalje.</p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Link className="btn" to="/mentor">Otkaži</Link>
          <button className="btn" disabled={busy} onClick={() => save('DRAFT')}>Sačuvaj nacrt</button>
          <button className="btn pri" disabled={busy} onClick={() => save('PUBLISHED')}><Icon name="check" /> {editing ? 'Sačuvaj izmene' : 'Objavi tačku'}</button>
        </div>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: '999 1 560px', minWidth: 0, padding: 26, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }} role="group" aria-label="Tip tačke">
            <button className={`typ${!isTask ? ' on' : ''}`} onClick={() => setF({ ...f, type: 'LESSON', xp: f.xp === 60 ? 20 : f.xp })}>
              <span className="ki" style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--teal)', color: '#173753' }}><Icon name="book" /></span>
              <span><b style={{ display: 'block' }}>Lekcija</b><span className="hint">Tekst, slike i kratka provera</span></span>
            </button>
            <button className={`typ${isTask ? ' on' : ''}`} onClick={() => setF({ ...f, type: 'TASK', xp: f.xp === 20 ? 60 : f.xp })}>
              <span className="ki" style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--pink)', color: '#7A1F38' }}><Icon name="code" /></span>
              <span><b style={{ display: 'block' }}>Zadatak</b><span className="hint">Učenik predaje rešenje, ti ocenjuješ</span></span>
            </button>
          </div>
          <div className="fld"><label className="lbl" htmlFor="nz">Naziv</label><input className="inp" id="nz" value={f.title} onChange={set('title')} placeholder={isTask ? 'npr. Drugi najveći broj' : 'npr. Funkcije u C++'} /></div>
          <div className="fld"><span className="lbl" id="mlbl">Mesto na stablu</span>
            <button type="button" className="place" onClick={() => setMapOpen(true)} aria-describedby="mlbl">
              <span style={{ width: 36, height: 36, borderRadius: 11, display: 'grid', placeItems: 'center', background: 'var(--tealSoft)', flex: 'none' }}><Icon name="branch" /></span>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14.5 }}>{placeMain}</b><span className="hint">{placeSub}</span></span>
              <span className="chip teal">Izaberi na stablu</span>
            </button>
          </div>

          <div className="fld"><span className="lbl">Sadržaj</span>
            <div style={{ border: '1.5px solid var(--line)', borderRadius: 14, overflow: 'hidden', background: 'var(--surface)' }}>
              <div className="tool" role="toolbar" aria-label="Formatiranje">
                <button type="button" aria-label="Podebljano" onClick={() => insert('**', '**', 'tekst')}><Icon name="bold" size={16} /></button>
                <button type="button" aria-label="Kurziv" onClick={() => insert('*', '*', 'tekst')}><Icon name="italic" size={16} /></button>
                <button type="button" aria-label="Naslov" onClick={() => insertLine('## ')} style={{ fontWeight: 800, fontSize: 13 }}>H</button>
                <button type="button" aria-label="Lista" onClick={() => insertLine('- ')}><Icon name="list" size={16} /></button>
                <button type="button" aria-label="Link" onClick={() => insert('[', '](https://)', 'tekst linka')}><Icon name="link" size={16} /></button>
                <button type="button" aria-label="Ubaci sliku" onClick={() => fileRef.current?.click()}><Icon name="image" size={16} /></button>
                <button type="button" aria-label="Ubaci kod" onClick={() => insert('\n```\n', '\n```\n', 'kod')}><Icon name="code" size={16} /></button>
                <button type="button" aria-label="Meowl savet" onClick={() => insertLine('> **Meowl savet:** ')} style={{ fontSize: 11, fontWeight: 800, width: 'auto', padding: '0 8px' }}>Savet</button>
                <span style={{ flex: 1 }} />
                <button type="button" aria-label="Pregled" aria-pressed={preview} onClick={() => setPreview((p) => !p)} style={{ width: 'auto', padding: '0 10px', fontSize: 12.5, fontWeight: 700, background: preview ? 'var(--surface2)' : undefined }}><Icon name="eye" size={14} />&nbsp;Pregled</button>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => { uploadImage(e.target.files[0]); e.target.value = ''; }} />
              </div>
              {preview ? (
                <div style={{ padding: 16, minHeight: 200 }}><Markdown source={f.content || '_Nema sadržaja._'} /></div>
              ) : (
                <textarea ref={taRef} value={f.content} onChange={set('content')} aria-label="Sadržaj" placeholder={isTask ? 'Opiši šta učenik treba da uradi. Podržano: **podebljano**, *kurziv*, `kod`, ## naslovi, liste…' : 'Napiši lekciju. Podržano: ## naslovi, **podebljano**, slike, kod, liste…'} style={{ width: '100%', minHeight: 220, padding: 16, border: 0, outline: 'none', resize: 'vertical', background: 'transparent', font: 'inherit', fontSize: 15, lineHeight: 1.6 }} />
              )}
            </div>
          </div>

          {isTask ? (
            <>
              <div className="fld"><span className="lbl">Kako učenik predaje rešenje</span>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {KINDS.map(([k, l]) => (
                    <button key={k} type="button" className="chip" aria-pressed={f.kinds.includes(k)} onClick={() => toggleKind(k)} style={f.kinds.includes(k) ? { background: 'var(--pri)', color: 'var(--onpri)', border: 0 } : { background: 'none', border: '1px solid var(--line)' }}>
                      {f.kinds.includes(k) && <Icon name="check" size={14} />} {l}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="si">Primer ulaza</label><textarea className="inp" id="si" style={{ minHeight: 70, fontFamily: 'ui-monospace, Menlo, monospace' }} value={f.sampleIn} onChange={set('sampleIn')} /></div>
                <div className="fld" style={{ flex: '1 1 200px' }}><label className="lbl" htmlFor="so">Primer izlaza</label><textarea className="inp" id="so" style={{ minHeight: 70, fontFamily: 'ui-monospace, Menlo, monospace' }} value={f.sampleOut} onChange={set('sampleOut')} /></div>
              </div>
              <div className="fld"><label className="lbl" htmlFor="kr">Šta proveravaš (vidi učenik) – jedna stavka po redu</label><textarea className="inp" id="kr" style={{ minHeight: 80 }} value={f.criteria} onChange={set('criteria')} placeholder={'Radi kada su svi brojevi isti.\nNe sortira ceo niz.'} /></div>
            </>
          ) : (
            <div className="fld" style={{ gap: 10 }}>
              <div className="row" style={{ justifyContent: 'space-between', minHeight: 46, padding: '0 14px', borderRadius: 13, background: 'var(--surface2)' }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>Kratka provera znanja na kraju</span>
                <button className={`toggle${f.quizOn ? ' on' : ''}`} aria-label="Provera znanja" aria-pressed={f.quizOn} onClick={() => setF({ ...f, quizOn: !f.quizOn })}><i /></button>
              </div>
              {f.quizOn && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input className="inp" aria-label="Pitanje" placeholder="Pitanje" value={f.quizQ} onChange={set('quizQ')} />
                  {f.quizOpts.map((o, i) => (
                    <div key={i} className="row">
                      <input type="radio" name="correct" aria-label={`Tačan odgovor ${i + 1}`} checked={f.quizCorrect === i} onChange={() => setF({ ...f, quizCorrect: i })} style={{ width: 20, height: 20, accentColor: '#173753' }} />
                      <input className="inp" placeholder={`Ponuđeni odgovor ${i + 1}`} value={o} onChange={(e) => setF({ ...f, quizOpts: f.quizOpts.map((x, j) => (j === i ? e.target.value : x)) })} />
                    </div>
                  ))}
                  <input className="inp" aria-label="Objašnjenje" placeholder="Objašnjenje tačnog odgovora (nije obavezno)" value={f.quizExplain} onChange={set('quizExplain')} />
                  <span className="hint">Označi tačan odgovor. Prazna polja se preskaču.</span>
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}>
            <div className="fld" style={{ flex: '1 1 110px' }}><label className="lbl" htmlFor="xp">XP</label><input className="inp" id="xp" type="number" min="0" max="1000" value={f.xp} onChange={set('xp')} /></div>
            <div className="fld" style={{ flex: '1 1 110px' }}><label className="lbl" htmlFor="mn">Procena (min)</label><input className="inp" id="mn" type="number" min="0" max="600" value={f.minutes} onChange={set('minutes')} /></div>
            {isTask && <div className="fld" style={{ flex: '1 1 130px' }}><label className="lbl" htmlFor="df">Težina</label><select className="inp" id="df" value={f.difficulty} onChange={set('difficulty')}><option value="">—</option><option>Lako</option><option>Srednje</option><option>Teško</option></select></div>}
            <div className="row" style={{ flex: '2 1 260px', justifyContent: 'space-between', minHeight: 46, padding: '0 14px', borderRadius: 13, background: 'var(--surface2)' }}>
              <span style={{ fontWeight: 700, fontSize: 14 }}>Obavezna za dalje napredovanje</span>
              <button className={`toggle${f.required ? ' on' : ''}`} onClick={() => setF({ ...f, required: !f.required })} aria-label="Obavezna tačka" aria-pressed={f.required}><i /></button>
            </div>
          </div>
        </section>

        <aside style={{ flex: '1 1 300px', maxWidth: 380, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="eyebrow">Gde se pojavljuje</div>
            <div style={{ position: 'relative', aspectRatio: '4 / 3', borderRadius: 16, backgroundColor: 'var(--surface2)', backgroundImage: 'radial-gradient(var(--dot) 1.3px, transparent 1.4px)', backgroundSize: '18px 18px', overflow: 'hidden' }}>
              <svg viewBox="0 0 300 225" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                <path d="M70 180 Q100 140 130 130" fill="none" stroke="#2A7F62" strokeWidth="4" strokeLinecap="round" />
                <path d="M130 130 Q170 100 190 80" fill="none" stroke="#2A7F62" strokeWidth="4" strokeLinecap="round" />
                <path d="M190 80 Q230 60 250 40" fill="none" stroke="#EF476F" strokeWidth="4" strokeDasharray="8 8" strokeLinecap="round" />
              </svg>
              {[[23, 80, '#2A7F62'], [43, 58, '#2A7F62'], [63, 36, 'var(--pri)']].map(([l, t, c]) => <div key={l} style={{ position: 'absolute', left: `${l}%`, top: `${t}%`, transform: 'translate(-50%, -50%)', width: 30, height: 30, borderRadius: 10, background: c }} />)}
              <div style={{ position: 'absolute', left: '83%', top: '18%', transform: 'translate(-50%, -50%)', width: 38, height: 38, borderRadius: 12, background: '#FFD9DA', border: '3px dashed #EF476F' }} />
              <span className="chip pink" style={{ position: 'absolute', right: 8, bottom: 8 }}>Nova tačka</span>
            </div>
            <p className="hint">{placeMain}{placeSub ? `: ${placeSub.toLowerCase()}` : ''}. Učenici koji su završili prethodnu tačku dobijaju obaveštenje.</p>
            <button className="btn sm" onClick={() => setMapOpen(true)} style={{ alignSelf: 'flex-start' }}>Promeni mesto</button>
          </section>
          <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="eyebrow">Pregled za učenika</div>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              <span className={`chip ${isTask ? 'out' : 'teal'}`}>{isTask ? 'Zadatak' : 'Lekcija'}</span>
              <span className="chip green">+{f.xp || 0} XP</span>
              <span className="chip">{f.minutes || 0} min</span>
            </div>
            <b style={{ fontSize: 17 }}>{f.title || 'Naziv tačke'}</b>
            <div className="row"><Avatar user={user} /><span style={{ fontSize: 13.5, fontWeight: 700 }}>{user.firstName} {user.lastName} · {user.org?.name}</span></div>
          </section>
        </aside>
      </div>

      {mapOpen && trees && <MapModal trees={trees} place={place} setPlace={setPlace} editingId={editing ? id : null} title={f.title || 'Nova tačka'} onClose={() => setMapOpen(false)} placeMain={placeMain} placeSub={placeSub} />}
    </MentorShell>
  );
}

function MapModal({ trees, place, setPlace, editingId, title, onClose, placeMain, placeSub }) {
  const tree = trees.find((t) => t.id === place.treeId) || trees[0];
  return (
    <div className="overlay">
      <section className="card" role="dialog" aria-modal="true" aria-labelledby="mapt" style={{ width: '100%', maxWidth: 920, padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h2 id="mapt" style={{ fontSize: 22, fontWeight: 800 }}>Gde ide nova tačka?</h2><p className="muted" style={{ fontSize: 14 }}>Pritisni plus posle tačke na koju se nastavlja, ili plus na kraju grane.</p></div>
          <button className="ib" onClick={onClose} aria-label="Zatvori"><Icon name="x" /></button>
        </div>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div className="seg" role="group" aria-label="Stablo">
            {trees.map((t) => <button key={t.id} className={t.id === tree.id ? 'on' : ''} onClick={() => t.id !== tree.id && setPlace({ treeId: t.id, branchId: '', afterId: '' })}>{t.name}</button>)}
          </div>
          <div className="row" style={{ gap: 14, flexWrap: 'wrap', fontSize: 13, fontWeight: 600, color: 'var(--mute)' }}>
            <span className="row" style={{ gap: 6 }}><i className="lgsw" style={{ background: 'var(--tealSoft)', border: '1.5px solid var(--teal)' }} />Lekcija</span>
            <span className="row" style={{ gap: 6 }}><i className="lgsw" style={{ background: 'var(--surface)', border: '1.5px solid var(--line)' }} />Zadatak</span>
            <span className="row" style={{ gap: 6 }}><i className="lgsw" style={{ background: 'var(--pink)', border: '2px dashed #EF476F' }} />Nova tačka</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '48vh', overflow: 'auto' }}>
          {tree.branches.map((br) => {
            const nodes = br.nodes.filter((n) => n.id !== editingId);
            const pick = (afterId) => setPlace({ treeId: tree.id, branchId: br.id, afterId });
            const isHere = place.treeId === tree.id && place.branchId === br.id;
            const Plus = ({ after, end, label }) =>
              isHere && place.afterId === after ? (
                <span className="tn new"><Icon name="plus" size={14} />{title}</span>
              ) : (
                <button type="button" className={`tplus${end ? ' end' : ''}`} onClick={() => pick(after)} aria-label={label} title={label}><Icon name="plus" size={16} />{end && <span>Na kraj</span>}</button>
              );
            return (
              <div key={br.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '14px 16px', borderRadius: 16, background: 'var(--surface2)' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 14.5 }}>{br.label}</b><span className="hint">{nodes.length} tačaka</span></div>
                <div style={{ overflowX: 'auto' }}>
                  <div className="trail">
                    {nodes.length === 0 && tree.startId && (
                      <>
                        <span className="tn">Start</span>
                        <Plus after={tree.startId} end label={`Prva tačka u grani ${br.label}`} />
                      </>
                    )}
                    {nodes.map((n, i) => (
                      <span key={n.id} style={{ display: 'contents' }}>
                        <span className={`tn ${n.type === 'LESSON' ? 'L' : ''}`}>{n.title}</span>
                        {n.type !== 'GOAL' && <Plus after={n.id} end={i === nodes.length - 1 || nodes[i + 1].type === 'GOAL'} label={`Dodaj posle „${n.title}”`} />}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
          <p style={{ fontSize: 14 }}><b>{placeMain}</b> · {placeSub}</p>
          <button className="btn pri" onClick={onClose} disabled={!place.afterId}><Icon name="check" /> Gotovo</button>
        </div>
      </section>
    </div>
  );
}
