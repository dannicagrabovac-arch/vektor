import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import { api } from '@shared/lib/api';
import { useToast } from '@shared/lib/toast';

const TAG = { S: 'Start', L: 'Lekcija', Z: 'Zadatak', G: 'Cilj' };

// Mapa stabla kakvu vidi i učenik. Mentor na njoj dodaje tačke (+ na tački = novo dete, + na vezi = ubacivanje između)
// i briše ih. onAdd({ afterId, beforeId, branchId, treeId }) — šta da se desi kad pritisne plus.
export default function TreeEditor({ treeId, onAdd, base = '/mentor', disabledId = null, marker = null, height = 'calc(100vh - 200px)', showEdit = true }) {
  const toast = useToast();
  const [map, setMap] = useState(null);
  const [sel, setSel] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [ask, setAsk] = useState(null); // dijalog za brisanje
  const [busy, setBusy] = useState(false);
  const [w, setW] = useState(1100);
  const wrap = useRef(null);
  const mapRef = useRef(null);
  const drag = useRef(null);
  const ndrag = useRef(null); // pomeranje tačke
  const moved = useRef(false);

  const load = useCallback(() => api.get(`${base}/trees/${treeId}/map`).then(setMap).catch((e) => toast(e.message, 'err')), [treeId, base, toast]);
  useEffect(() => {
    setMap(null);
    setSel(null);
    load();
  }, [load]);
  useEffect(() => {
    const on = () => wrap.current && setW(wrap.current.clientWidth);
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const W = Math.round(Math.max(w * 1.15, 1300) * zoom);
  const H = Math.round(W * 0.7);

  const data = useMemo(() => {
    if (!map) return null;
    const all = Object.fromEntries(map.nodes.map((n) => [n.id, n]));
    const kids = {};
    map.nodes.forEach((n) => n.p && (kids[n.p] = [...(kids[n.p] || []), n.id]));
    const edges = map.nodes
      .filter((n) => n.p && all[n.p])
      .map((n) => {
        const a = all[n.p];
        const cx = (a.x + n.x) / 2 + (n.y - a.y) * 0.18;
        const cy = (a.y + n.y) / 2 - (n.x - a.x) * 0.18;
        return { id: n.id, a, b: n, d: `M${a.x} ${a.y} Q${cx} ${cy} ${n.x} ${n.y}`, mx: (a.x + 2 * cx + n.x) / 4, my: (a.y + 2 * cy + n.y) / 4 };
      });
    return { all, kids, edges };
  }, [map]);

  // centriraj na početak pri učitavanju
  useEffect(() => {
    const el = mapRef.current;
    if (!el || !data) return;
    const start = map.nodes.find((n) => n.t === 'S');
    if (start) el.scrollTo({ left: (start.x / 1000) * W - el.clientWidth / 2, top: (start.y / 700) * H - el.clientHeight / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map?.tree.id, !!data]);

  const onDown = (e) => {
    if (e.target.closest('button')) return;
    const el = mapRef.current;
    drag.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop };
    el.classList.add('drag');
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    mapRef.current.scrollLeft = d.l - (e.clientX - d.x);
    mapRef.current.scrollTop = d.t - (e.clientY - d.y);
  };
  const onUp = () => {
    drag.current = null;
    mapRef.current?.classList.remove('drag');
  };

  // Pomeranje tačke prevlačenjem: pomak u pikselima → jedinice mape (0..1000 x 0..700)
  const startNode = (e, n) => {
    if (!n.own || n.t === 'S' || e.button !== 0) return;
    e.stopPropagation();
    ndrag.current = { id: n.id, sx: e.clientX, sy: e.clientY, x: n.x, y: n.y, nx: n.x, ny: n.y };
    moved.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const moveNode = (e) => {
    const d = ndrag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!moved.current && Math.hypot(dx, dy) < 5) return;
    moved.current = true;
    d.nx = Math.max(20, Math.min(980, d.x + (dx / W) * 1000));
    d.ny = Math.max(20, Math.min(680, d.y + (dy / H) * 700));
    setMap((m) => ({ ...m, nodes: m.nodes.map((x) => (x.id === d.id ? { ...x, x: d.nx, y: d.ny } : x)) }));
  };
  const endNode = async () => {
    const d = ndrag.current;
    ndrag.current = null;
    if (!d || !moved.current) return;
    try {
      await api.put(`${base}/nodes/${d.id}/position`, { x: d.nx, y: d.ny });
    } catch (err) {
      toast(err.message, 'err');
      load();
    }
    setTimeout(() => { moved.current = false; }, 0);
  };

  const branchFor = (n) => (map.branches.some((b) => b.id === n.branchId) ? n.branchId : map.branches[0]?.id || '');
  const addChild = (n) => onAdd({ treeId: map.tree.id, afterId: n.id, beforeId: null, branchId: branchFor(n) });
  const addBetween = (e) => onAdd({ treeId: map.tree.id, afterId: e.a.id, beforeId: e.b.id, branchId: branchFor(e.b.own ? e.b : e.a) });

  const subtree = (id) => {
    const out = [];
    const stack = [...(data.kids[id] || [])];
    while (stack.length) {
      const c = stack.pop();
      out.push(data.all[c]);
      stack.push(...(data.kids[c] || []));
    }
    return out;
  };
  const askDelete = (n) => {
    const kids = data.kids[n.id] || [];
    if (kids.length > 1) {
      const sub = subtree(n.id);
      setAsk({ n, cascade: true, sub, foreign: sub.some((x) => !x.own) });
    } else {
      setAsk({ n, cascade: false, sub: [], parent: data.all[n.p], child: kids[0] ? data.all[kids[0]] : null });
    }
  };
  // Admin odmah odobrava (ili odbija) zahtev mentora za izabranu tačku, bez odlaska u Moderaciju
  const decide = async (req, action) => {
    setBusy(true);
    try {
      await api.post(`/admin/changes/${req.id}`, { action });
      toast(action === 'approve' ? (req.kind === 'DELETE' ? 'Brisanje je odobreno i primenjeno.' : 'Izmena je odobrena i primenjena.') : 'Zahtev je odbijen.');
      if (action === 'approve' && req.kind === 'DELETE') setSel(null);
      load();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const doDelete = async () => {
    setBusy(true);
    try {
      const r = await api.del(`${base}/nodes/${ask.n.id}${ask.cascade ? '?cascade=1' : ''}`);
      toast(r.pending ? 'Zahtev za brisanje je poslat adminu. Čeka odobrenje.' : r.deleted > 1 ? `Obrisano tačaka: ${r.deleted}.` : 'Tačka je obrisana.');
      setAsk(null);
      setSel(null);
      load();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  if (!map || !data) return <div className="loading" style={{ minHeight: 200 }}>Učitavam stablo…</div>;
  const s = sel && data.all[sel] ? data.all[sel] : null;
  const isAdmin = base === '/admin';
  const approval = !!map.needsApproval && !isAdmin; // mentor: izmene i brisanje idu adminu na odobrenje

  return (
    <div ref={wrap} style={{ position: 'relative', height, minHeight: 360, borderRadius: 20, overflow: 'hidden', border: '1px solid var(--line)' }}>
      <div className="map" ref={mapRef} role="region" aria-label="Mapa stabla" onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}>
        <div className="mcv" style={{ width: W, height: H }} onClick={(e) => e.target === e.currentTarget && setSel(null)}>
          <svg viewBox="0 0 1000 700" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
            {data.edges.map((e) => <path key={e.id} d={e.d} className="eg done" vectorEffect="non-scaling-stroke" />)}
          </svg>
          {data.edges.map((e) => {
            const ok = !!onAdd && e.b.own && e.b.id !== disabledId && e.a.id !== disabledId && e.b.t !== 'G';
            return ok && (
              <button key={`p${e.id}`} className="te-plus edge" style={{ left: `${e.mx / 10}%`, top: `${e.my / 7}%` }} onClick={() => addBetween(e)} aria-label={`Ubaci tačku između „${e.a.title}” i „${e.b.title}”`} title="Ubaci tačku između">
                <Icon name="plus" size={13} />
              </button>
            );
          })}
          {map.nodes.map((n) => {
            const isMarked = marker && marker.afterId === n.id;
            return (
              <span key={n.id} style={{ display: 'contents' }}>
                <button
                  className={`nd ${n.t} done${s?.id === n.id ? ' sel' : ''}`}
                  style={{ left: `${n.x / 10}%`, top: `${n.y / 7}%`, opacity: n.id === disabledId ? 0.45 : n.draft ? 0.6 : 1, cursor: n.own && n.t !== 'S' ? 'grab' : 'pointer', touchAction: n.own ? 'none' : undefined, ...(n.own || n.t === 'S' ? {} : { background: 'var(--surface)', color: 'var(--mute)', border: '2px solid var(--line)' }) }}
                  onClick={() => !moved.current && setSel(n.id)}
                  onPointerDown={(e) => startNode(e, n)}
                  onPointerMove={moveNode}
                  onPointerUp={endNode}
                  onPointerCancel={endNode}
                  aria-label={`${TAG[n.t]}: ${n.title}`}
                >
                  <Icon name={n.t === 'S' ? 'flag' : n.t === 'L' ? 'book' : n.t === 'Z' ? 'code' : 'target'} size={22} />
                </button>
                <span className="ndl" style={{ left: `${n.x / 10}%`, top: `${n.y / 7}%` }} aria-hidden="true">{n.title}{n.draft ? ' (nacrt)' : ''}</span>
                {n.pending && <span className="te-badge" style={{ left: `${n.x / 10}%`, top: `${n.y / 7}%` }} title="Čeka odobrenje admina"><Icon name="clock" size={12} /></span>}
                {onAdd && n.t !== 'G' && n.id !== disabledId && (
                  <button className="te-plus" style={{ left: `${n.x / 10}%`, top: `${n.y / 7}%` }} onClick={() => addChild(n)} aria-label={`Dodaj tačku posle „${n.title}”`} title="Dodaj sledeću tačku">
                    <Icon name="plus" size={14} />
                  </button>
                )}
                {isMarked && <span className="te-mark" style={{ left: `${n.x / 10}%`, top: `${n.y / 7}%` }} aria-hidden="true" />}
              </span>
            );
          })}
          {marker && marker.pos && <div className="te-new" style={{ left: `${marker.pos.x / 10}%`, top: `${marker.pos.y / 7}%` }}><Icon name="plus" size={16} /></div>}
        </div>
      </div>

      <div className="zoomc">
        <button className="ib float" onClick={() => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(1)))} aria-label="Uvećaj"><Icon name="plus" /></button>
        <button className="ib float" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))} aria-label="Umanji"><Icon name="minus" /></button>
      </div>

      {s && (
        <section className="selcard float" aria-label="Izabrana tačka">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className={`chip ${s.t === 'L' ? 'teal' : s.t === 'Z' ? 'out' : ''}`}>{TAG[s.t]}</span>
              {s.draft && <span className="chip">Nacrt</span>}
              {!s.own && s.t !== 'S' && <span className="chip">{s.org || 'Druga ustanova'}</span>}
              {isAdmin && s.org && <span className="chip">{s.org}</span>}
              {s.pending && <span className="chip pink">Čeka odobrenje admina</span>}
            </div>
            <button className="ib sm" onClick={() => setSel(null)} aria-label="Zatvori"><Icon name="x" /></button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {s.br && <span className="eyebrow">{s.br}</span>}
            <b style={{ fontSize: 17 }}>{s.title}</b>
            {approval && s.own && s.t !== 'S' && <span className="hint" style={{ color: 'var(--pinkInk)', fontWeight: 700 }}>Izmena i brisanje traže odobrenje admina.</span>}
            <span className="hint">Vodi ka {(data.kids[s.id] || []).length} {(data.kids[s.id] || []).length === 1 ? 'tački' : 'tačaka'}.</span>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {onAdd && s.t !== 'G' && <button className="btn sm pri" onClick={() => addChild(s)}><Icon name="plus" size={14} /> Dodaj sledeću</button>}
            {showEdit && (isAdmin || s.mine) && (s.t === 'L' || s.t === 'Z') && <Link className="btn sm" to={`${isAdmin ? '/admin' : '/mentor'}/tacka/${s.id}`}><Icon name="edit" size={14} /> {approval ? 'Zatraži izmenu' : 'Uredi'}</Link>}
            {isAdmin && s.requests?.map((r) => (
              <span key={r.id} style={{ display: 'contents' }}>
                <button className="btn sm" style={{ background: 'var(--greenSoft)', color: 'var(--greenFg)', borderColor: 'transparent' }} disabled={busy} onClick={() => decide(r, 'approve')}><Icon name="check" size={14} /> {r.kind === 'DELETE' ? 'Odobri brisanje' : 'Odobri izmenu'}</button>
                <button className="btn sm" disabled={busy} onClick={() => decide(r, 'reject')}>Odbij</button>
              </span>
            ))}
            {s.own && s.t !== 'S' && <button className="btn sm danger" onClick={() => askDelete(s)}><Icon name="trash" size={14} /> {approval ? 'Zatraži brisanje' : 'Obriši'}</button>}
          </div>
        </section>
      )}

      {ask && (
        <div className="overlay" style={{ position: 'fixed', alignItems: 'center' }} onClick={() => !busy && setAsk(null)}>
          <section className="card te-dlg" role="alertdialog" aria-modal="true" aria-labelledby="deltitle" onClick={(e) => e.stopPropagation()}>
            <div className={`te-ic${ask.cascade ? ' red' : ''}`}>
              {ask.cascade ? (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>
              ) : <Icon name="trash" size={24} />}
            </div>
            {approval && <span className="chip pink" style={{ alignSelf: 'flex-start' }}>Potrebno odobrenje admina</span>}
            <h2 id="deltitle" style={{ fontSize: 20, fontWeight: 800 }}>{approval ? (ask.cascade ? 'Zatraži brisanje cele grane' : `Zatraži brisanje „${ask.n.title}”`) : ask.cascade ? 'Briše se cela grana' : `Obrisati „${ask.n.title}”?`}</h2>
            {approval && <p style={{ fontSize: 14, fontWeight: 600 }}>Tačka se ne briše odmah. Zahtev ide adminu i brisanje se primenjuje tek kad ga odobri.</p>}
            {ask.cascade ? (
              <>
                <p style={{ fontSize: 14.5 }}>Tačka <b>„{ask.n.title}”</b> se račva na više tačaka. Ako je obrišeš, <b>nestaje i sve što se iz nje račva</b>: ukupno <b>{ask.sub.length + 1} {ask.sub.length + 1 < 5 ? 'tačke' : 'tačaka'}</b>. Učenicima nestaje i napredak na tim tačkama. Ovo se ne može poništiti.</p>
                <ul className="te-list">
                  {ask.sub.slice(0, 8).map((x) => <li key={x.id}>{x.title}</li>)}
                  {ask.sub.length > 8 && <li className="hint">… i još {ask.sub.length - 8}</li>}
                </ul>
                {ask.foreign && <p style={{ fontSize: 14, color: 'var(--redFg)', fontWeight: 700 }}>U ovoj grani su i tačke druge ustanove, pa brisanje neće biti dozvoljeno.</p>}
              </>
            ) : (
              <p style={{ fontSize: 14.5 }}>
                {ask.child && ask.parent
                  ? <>Tačke oko nje se spajaju: <b>„{ask.parent.title}”</b> će voditi pravo ka <b>„{ask.child.title}”</b>.</>
                  : 'Tačka nema sledećih tačaka, samo se uklanja sa stabla.'} Učenicima nestaje napredak na ovoj tački.
              </p>
            )}
            <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn" onClick={() => setAsk(null)} disabled={busy}>Otkaži</button>
              <button className="btn pri" style={{ background: 'var(--red)', color: '#fff' }} onClick={doDelete} disabled={busy || ask.foreign}>
                <Icon name="trash" size={15} /> {approval ? 'Pošalji zahtev adminu' : ask.cascade ? `Obriši ${ask.sub.length + 1} tačaka` : 'Obriši tačku'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
