import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '@shared/components/Icon';
import Mascot from '@shared/components/Mascot';
import Logo from '@shared/components/Logo';
import Avatar from '@shared/components/Avatar';
import { api } from '@shared/lib/api';
import { useAuth } from '@shared/lib/auth';
import { useTheme } from '@shared/lib/theme';
import { useToast } from '@shared/lib/toast';
import { fmtNum, timeAgo, avClass } from '@shared/lib/utils';
import { useSummary } from '../StudentLayout.jsx';

const TAG = { S: 'Start', L: 'Lekcija', Z: 'Zadatak', G: 'Cilj' };
const ST_LABEL = { done: 'Tačno', cur: 'U toku', open: 'Možeš da kreneš', wait: 'Čeka se pregled', wrong: 'Netačno' };

export default function TreePage() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const { summary, reload } = useSummary();

  const [trees, setTrees] = useState(null);
  const [treeId, setTreeId] = useState(() => {
    try {
      return localStorage.getItem('vektor_tree') || null;
    } catch {
      return null;
    }
  });
  const [map, setMap] = useState(null);
  const [selId, setSelId] = useState(undefined); // undefined = podrazumevano (trenutna), null = zatvoreno
  const [atId, setAtId] = useState(null);
  const [hop, setHop] = useState('');
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [q, setQ] = useState('');
  const [sf, setSf] = useState(false);
  const [sOpen, setSOpen] = useState(false);
  const sRef = useRef(null);
  const [act, setAct] = useState(0);
  const [treeMenu, setTreeMenu] = useState(false);
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const mapRef = useRef(null);
  const drag = useRef(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [bell, setBell] = useState(null);

  const loadTrees = useCallback(() => api.get('/trees').then(setTrees), []);
  useEffect(() => {
    loadTrees().catch((e) => toast(e.message, 'err'));
  }, [loadTrees, toast]);

  const activeId = useMemo(() => {
    if (!trees) return null;
    return trees.joined.some((t) => t.id === treeId) ? treeId : trees.general;
  }, [trees, treeId]);

  useEffect(() => {
    if (!activeId) return;
    setMap(null);
    setSelId(undefined);
    setAtId(null);
    api.get(`/trees/${activeId}/map`).then(setMap).catch((e) => toast(e.message, 'err'));
  }, [activeId, toast]);

  const chooseTree = (id) => {
    setTreeId(id);
    try {
      localStorage.setItem('vektor_tree', id);
    } catch {
      /* ignore */
    }
  };

  const data = useMemo(() => {
    if (!map) return null;
    const all = Object.fromEntries(map.nodes.map((n) => [n.id, n]));
    const walked = (n) => ['done', 'cur', 'wait', 'wrong'].includes(n.s);
    const depth = (n) => (!n.p || !all[n.p] ? 0 : 1 + depth(all[n.p]));
    let deep = null;
    map.nodes.filter(walked).forEach((n) => {
      if (!deep || depth(n) > depth(deep)) deep = n;
    });
    const longSet = {};
    let c = deep;
    while (c) {
      longSet[c.id] = true;
      c = c.p ? all[c.p] : null;
    }
    const curve = (a, b) => {
      const cx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18;
      const cy = (a.y + b.y) / 2 - (b.x - a.x) * 0.18;
      return `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`;
    };
    const edges = [];
    const glow = [];
    map.nodes.filter((n) => n.p && all[n.p]).forEach((n) => {
      const a = all[n.p];
      const d = curve(a, n);
      const isLong = longSet[n.id] && longSet[a.id];
      if (isLong) glow.push(d);
      edges.push({ d, cls: `eg ${isLong ? 'long' : walked(n) ? 'done' : 'maybe'}` });
    });
    const start = map.nodes.find((n) => n.t === 'S');
    return { all, edges, glow, longLen: Object.keys(longSet).length - 1, start };
  }, [map]);

  const defaultId = map ? map.curId || data.start?.id : null;
  const hereId = atId && data?.all[atId] ? atId : defaultId;
  const shownSel = selId === undefined ? map?.curId || null : selId;
  const sel = shownSel && data?.all[shownSel] ? data.all[shownSel] : null;
  const here = hereId ? data.all[hereId] : null;
  const qLow = q.trim().toLowerCase();
  const results = useMemo(() => (qLow && map ? map.nodes.filter((n) => n.title.toLowerCase().includes(qLow)).slice(0, 8) : []), [qLow, map]);
  const hitId = sf && results[act] ? results[act].id : null;

  // veličina platna: veće od ekrana da grane i nazivi imaju mesta, pa se platno prevlači
  const W = Math.round(Math.max(vp.w * 1.2, 1700) * zoom);
  const H = Math.round(W * 0.7);
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const centerOn = useCallback(
    (n, smooth = false) => {
      const el = mapRef.current;
      if (!el || !n) return;
      el.scrollTo({ left: (n.x / 1000) * W - el.clientWidth / 2, top: (n.y / 700) * H - el.clientHeight / 2, behavior: smooth ? 'smooth' : 'auto' });
    },
    [W, H],
  );
  const hereKey = here?.id;
  useEffect(() => {
    if (here) centerOn(here);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, zoom, vp.w, hereKey === undefined]);

  const chooseResult = (n) => {
    pick(n);
    setQ('');
    setSf(false);
    centerOn(n, true);
  };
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

  const pick = (n) => {
    setSelId(n.id);
    setAtId(n.id);
    setHop((h) => (h === 'hopA' ? 'hopB' : 'hopA'));
  };

  const openBell = async () => {
    if (bell) return setBell(null);
    const r = await api.get('/notifications');
    setBell(r.notifications);
    if (r.unread) {
      api.post('/notifications/read').then(reload);
    }
  };

  const tree = trees?.joined.find((t) => t.id === activeId);
  const cta = (n) => {
    if (n.t === 'L') return n.s === 'done' ? 'Ponovi lekciju' : 'Otvori lekciju';
    if (n.s === 'wait') return 'Pogledaj / izmeni rešenje';
    if (n.s === 'wrong') return 'Pročitaj smernice i pošalji ponovo';
    return n.s === 'done' ? 'Pogledaj rešenje' : 'Otvori radno okruženje';
  };

  if (!trees || (!map && activeId)) return <div className="loading">Učitavam stablo…</div>;

  return (
    <div style={{ position: 'relative', minHeight: '100vh', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}>
      <div className="map" ref={mapRef} aria-label="Mapa tvog stabla" role="region" onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}>
        <div className="mcv" style={{ width: W, height: H }}>
          <svg viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            {data.glow.map((d, i) => <path key={`g${i}`} d={d} className="eg glow" vectorEffect="non-scaling-stroke" />)}
            {data.edges.map((e, i) => <path key={i} d={e.d} className={e.cls} vectorEffect="non-scaling-stroke" />)}
          </svg>
          {map.nodes.map((n) => {
            const ic = n.t === 'S' ? 'S' : n.s === 'done' ? 'done' : n.s === 'wait' ? 'wait' : n.s === 'wrong' ? 'wrong' : n.t;
            const hit = n.id === hitId;
            return (
              <span key={n.id} style={{ display: 'contents' }}>
                <button
                  className={`nd ${n.t} ${n.s}${n.id === shownSel ? ' sel' : ''}${hit ? ' hit' : ''}`}
                  style={{ left: `${n.x / 10}%`, top: `${n.y / 7}%` }}
                  onClick={() => pick(n)}
                  aria-label={`${n.t === 'L' ? 'Lekcija: ' : n.t === 'Z' ? 'Zadatak: ' : ''}${n.title}, ${{ done: 'tačno', cur: 'trenutno', open: 'mogući sledeći korak', wait: 'čeka pregled', wrong: 'netačno' }[n.s]}`}
                >
                  {ic === 'S' && <Icon name="flag" size={22} />}
                  {ic === 'L' && <Icon name="book" size={22} />}
                  {ic === 'Z' && <Icon name="code" size={22} />}
                  {ic === 'G' && <Icon name="target" size={22} />}
                  {ic === 'done' && <Icon name="check" size={22} />}
                  {ic === 'wait' && <Icon name="clock" size={22} />}
                  {ic === 'wrong' && <Icon name="x" size={22} />}
                </button>
                <span className={`ndl${n.s === 'open' ? ' maybe' : ''}${n.t === 'S' ? ' st' : ''}`} style={{ left: `${n.x / 10}%`, top: `${n.y / 7}%` }} aria-hidden="true">{n.title}</span>
              </span>
            );
          })}
          {here && (
            <div className={`mw ${hop}`} style={{ left: `${here.x / 10}%`, top: `${here.y / 7}%` }} aria-hidden="true">
              <div className="mw-in">
                <Mascot size={80} />
              </div>
            </div>
          )}
        </div>
      </div>

      <header className={`topbar${sOpen ? ' sx' : ''}`}>
        <div className="row" style={{ gap: 12 }}>
          <button className="ib float" onClick={() => setMenu(true)} aria-label="Otvori meni" style={{ width: 48, height: 48, borderRadius: 15 }}><Icon name="menu" size={20} /></button>
          <div className="float row" style={{ gap: 10, minHeight: 48, padding: '0 16px 0 10px', borderRadius: 15 }}>
            <Logo size={30} />
            <div style={{ lineHeight: 1.2 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>{map.tree.name}</div>
              <div className="hint" style={{ fontSize: 12 }}>{map.done} pređeno · najduži put {data.longLen} koraka</div>
            </div>
          </div>
        </div>
        <div style={{ position: 'relative' }}>
          <button className="float row" onClick={() => setTreeMenu((v) => !v)} aria-haspopup="listbox" aria-expanded={treeMenu} aria-label="Izbor stabla" style={{ gap: 10, minHeight: 48, padding: '0 14px', borderRadius: 15, border: 0, color: 'var(--ink)', fontWeight: 800, fontSize: 14 }}>
            <Icon name={tree?.kind === 'PRIVATE' ? 'lock' : 'globe'} size={18} />
            <span style={{ textAlign: 'left', lineHeight: 1.2 }}><span className="hint" style={{ display: 'block', fontSize: 11, fontWeight: 700 }}>Trenutno stablo</span>{tree?.name || map.tree.name}</span>
            <Icon name="chevronDown" size={18} />
          </button>
          {treeMenu && (
            <>
              <button className="scrim" style={{ background: 'transparent' }} onClick={() => setTreeMenu(false)} aria-label="Zatvori izbor stabla" />
              <div className="card srch" role="listbox" aria-label="Stabla" style={{ left: '50%', right: 'auto', width: 280, transform: 'translateX(-50%)', zIndex: 21 }}>
                {trees.joined.map((t) => (
                  <button key={t.id} role="option" aria-selected={t.id === activeId} className={t.id === activeId ? 'on' : ''} onClick={() => { chooseTree(t.id); setTreeMenu(false); }}>
                    <span className="si"><Icon name={t.kind === 'GENERAL' ? 'globe' : 'lock'} size={16} /></span>
                    <span style={{ flex: 1, fontWeight: 700, fontSize: 14 }}>{t.name}</span>
                    {t.id === activeId && <Icon name="check" size={16} />}
                  </button>
                ))}
                {trees.available.length > 0 && (
                  <button onClick={() => { setTreeMenu(false); setJoinOpen(true); }}>
                    <span className="si"><Icon name="plus" size={16} /></span>
                    <span style={{ flex: 1, fontWeight: 700, fontSize: 14 }}>Pridruži se privatnom stablu</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        <div className="row" style={{ gap: 10, position: 'relative' }}>
          <div style={{ position: 'relative' }}>
            <label className="inpw float sfield" style={{ width: 240, minHeight: 48, borderRadius: 15 }}>
              <Icon name="search" />
              <input
                ref={sRef}
                type="search"
                placeholder="Pretraži tačke"
                aria-label="Pretraga tačaka"
                role="combobox"
                aria-expanded={sf && results.length > 0}
                value={q}
                onChange={(e) => { setQ(e.target.value); setAct(0); }}
                onFocus={() => setSf(true)}
                onBlur={() => setTimeout(() => { setSf(false); setSOpen(false); }, 150)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setAct((a) => Math.min(a + 1, results.length - 1)); }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); setAct((a) => Math.max(a - 1, 0)); }
                  else if (e.key === 'Enter' && results[act]) chooseResult(results[act]);
                  else if (e.key === 'Escape') { setQ(''); setSf(false); }
                }}
              />
            </label>
            {sf && qLow && (
              <div className="card srch" role="listbox" aria-label="Rezultati pretrage">
                {results.length === 0 && <div className="hint" style={{ padding: '10px 12px' }}>Nema tačaka za „{q}”.</div>}
                {results.map((n, i) => (
                  <button key={n.id} role="option" aria-selected={i === act} className={i === act ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAct(i)} onClick={() => chooseResult(n)}>
                    <span className="si"><Icon name={n.t === 'L' ? 'book' : n.t === 'Z' ? 'code' : n.t === 'G' ? 'target' : 'flag'} size={16} /></span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ display: 'block', fontSize: 14 }}>{n.title}</b>
                      <span className="hint">{TAG[n.t]}{n.br ? ` · ${n.br}` : ''}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="ib float sbtn" aria-label="Pretraga tačaka" onClick={() => { setSOpen(true); setTimeout(() => sRef.current?.focus(), 30); }} style={{ width: 48, height: 48, borderRadius: 15 }}>
            <Icon name="search" size={20} />
          </button>
          <button className="ib float bellb" aria-label="Obaveštenja" onClick={openBell} style={{ width: 48, height: 48, borderRadius: 15 }}>
            <Icon name="bell" size={20} />
            {summary?.unread > 0 && <span className="dot" />}
          </button>
          {bell && (
            <div className="card" style={{ position: 'absolute', right: 0, top: 58, width: 340, maxWidth: '90vw', maxHeight: 360, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <b>Obaveštenja</b>
              {bell.length === 0 && <div className="empty">Nema obaveštenja.</div>}
              {bell.map((n) => (
                <Link key={n.id} to={n.href || '/'} onClick={() => setBell(null)} style={{ textDecoration: 'none', fontSize: 13.5, padding: '8px 10px', borderRadius: 12, background: n.read ? 'transparent' : 'var(--tealSoft)' }}>
                  {n.text}
                  <div className="hint">{timeAgo(n.createdAt)}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="zoomc">
        <button className="ib float" aria-label="Uvećaj" onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.2).toFixed(2)))}><Icon name="plus" /></button>
        <button className="ib float" aria-label="Umanji" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2)))}><Icon name="minus" /></button>
        <button className="ib float" aria-label="Centriraj na trenutnu tačku" onClick={() => { setZoom(1); setAtId(null); centerOn(data.all[map.curId || data.start?.id], true); }}><Icon name="globe" /></button>
      </div>

      <div className="legend float">
        <span className="lg"><svg width="30" height="12" aria-hidden="true"><path d="M3 6 H27" stroke="var(--mPath)" strokeWidth="7" strokeLinecap="round" /></svg>Najduži pređen put</span>
        <span className="lg"><svg width="30" height="12" aria-hidden="true"><path d="M3 6 H27" stroke="var(--mPath)" strokeWidth="4" strokeLinecap="round" opacity=".75" /></svg>Pređeno</span>
        <span className="lg"><svg width="30" height="12" aria-hidden="true"><path d="M3 6 H27" stroke="var(--mMaybe)" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 8" /></svg>Mogući sledeći korak</span>
      </div>

      {sel && (
        <section className="selcard float" aria-label="Izabrana tačka">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className={`chip ${sel.t === 'L' ? 'teal' : sel.t === 'Z' ? 'out' : ''}`}>{TAG[sel.t]}</span>
              {sel.t !== 'G' && <span className={`chip ${sel.s === 'done' ? 'green' : sel.s === 'cur' ? 'pink' : sel.s === 'wrong' ? 'red' : 'teal'}`}>{ST_LABEL[sel.s]}</span>}
            </div>
            <button className="ib sm" onClick={() => setSelId(null)} aria-label="Zatvori"><Icon name="x" /></button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="eyebrow">{sel.br}</span>
            <h2 style={{ fontSize: 21, fontWeight: 800 }}>{sel.title}</h2>
            <p className="muted" style={{ fontSize: 14 }}>{sel.desc}</p>
          </div>
          {(sel.t === 'L' || sel.t === 'Z') && (
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="chip"><Icon name="clock" size={14} /> {sel.min} min</span>
              <span className="chip green">+{sel.xp} XP</span>
              {sel.mentor && <span className="chip out"><Icon name="users" size={14} /> {sel.mentor}</span>}
            </div>
          )}
          {(sel.t === 'L' || sel.t === 'Z') && (
            <button className="btn pri" style={{ width: '100%' }} onClick={() => nav(`/tacka/${sel.id}`)}>
              {cta(sel)} <Icon name="arrowRight" />
            </button>
          )}
        </section>
      )}

      {menu && (
        <>
          <button className="scrim" onClick={() => setMenu(false)} aria-label="Zatvori meni" />
          <aside className="drawer" aria-label="Meni">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <Link className="brand" to="/" aria-label="Vektor početna" style={{ padding: 0 }}><Logo size={38} /><span>Vektor</span></Link>
              <button className="ib sm" onClick={() => setMenu(false)} aria-label="Zatvori meni"><Icon name="x" /></button>
            </div>
            {summary && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, borderRadius: 18, background: 'var(--surface2)' }}>
                <div className="row">
                  <Avatar user={user} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800 }}>{user.firstName} {user.lastName}</div>
                    <div className="hint">{summary.school}</div>
                  </div>
                  {summary.streak > 0 && <span className="chip pink"><Icon name="flame" size={14} /> {summary.streak} dana</span>}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="row" style={{ justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}><span>Nivo {summary.level}</span><span className="muted">{fmtNum(summary.xp)} / {fmtNum(summary.next)} XP</span></div>
                  <div className="bar"><i style={{ width: `${summary.pct}%` }} /></div>
                </div>
              </div>
            )}
            <nav className="nav" aria-label="Glavni meni">
              <Link className="navi on" to="/" onClick={() => setMenu(false)}><Icon name="branch" /><span className="lab">Moje stablo</span></Link>
              <Link className="navi" to="/rang-lista"><Icon name="trophy" /><span className="lab">Rang lista</span></Link>
              <Link className="navi" to="/prilike"><Icon name="megaphone" /><span className="lab">Prilike</span></Link>
              <Link className="navi" to="/pitanja"><Icon name="question" /><span className="lab">Moja pitanja</span></Link>
              <Link className="navi" to="/profil"><Icon name="user" /><span className="lab">Moj profil</span></Link>
            </nav>
            {summary?.direction?.length > 0 && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 18, border: '1px solid var(--line)' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ fontSize: 16, fontWeight: 800 }}>Tvoj pravac</h3><Icon name="compass" /></div>
                <p className="hint">Na osnovu rešenih zadataka i ocena mentora.</p>
                {summary.direction.map((d, i) => (
                  <div key={d.name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div className="row" style={{ justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}><span>{d.name}</span><span>{d.pct}%</span></div>
                    <div className="bar"><i style={{ width: `${d.pct}%`, opacity: 1 - i * 0.25 }} /></div>
                  </div>
                ))}
              </section>
            )}
            {summary?.opportunities?.length > 0 && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 18, border: '1px solid var(--line)' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ fontSize: 16, fontWeight: 800 }}>Prilike za tebe</h3><Link to="/prilike" style={{ fontSize: 13, fontWeight: 700 }}>Sve</Link></div>
                {summary.opportunities.map((o) => (
                  <Link key={o.id} to="/prilike" className="row" style={{ textDecoration: 'none', alignItems: 'flex-start', gap: 12 }}>
                    <div className={`av ${o.orgType === 'COMPANY' ? 'n' : 'p'}`}>{o.org.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</div>
                    <div><div style={{ fontWeight: 700, fontSize: 14 }}>{o.title}</div><div className="hint">{o.org}{o.note ? ` · ${o.note}` : ''}</div></div>
                  </Link>
                ))}
              </section>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 'auto' }}>
              <button className="navi" onClick={toggle}><Icon name={dark ? 'sun' : 'moon'} /><span className="lab">{dark ? 'Svetli režim' : 'Tamni režim'}</span></button>
              <button className="navi" onClick={() => { logout(); nav('/prijava'); }}><Icon name="logout" /><span className="lab">Odjavi se</span></button>
            </div>
          </aside>
        </>
      )}

      {joinOpen && <JoinModal trees={trees.available} onClose={() => setJoinOpen(false)} onJoined={async (id) => { await loadTrees(); chooseTree(id); setJoinOpen(false); }} />}
    </div>
  );
}

function JoinModal({ trees, onClose, onJoined }) {
  const toast = useToast();
  const [codes, setCodes] = useState({});
  const join = async (t) => {
    try {
      await api.post(`/trees/${t.id}/join`, { code: codes[t.id] || '' });
      toast(`Pridružio/la si se: ${t.name}`);
      onJoined(t.id);
    } catch (e) {
      toast(e.message, 'err');
    }
  };
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Privatna stabla" onClick={onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 520, padding: 26, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Privatna stabla</h2>
          <button className="ib sm" onClick={onClose} aria-label="Zatvori"><Icon name="x" /></button>
        </div>
        <p className="muted" style={{ fontSize: 14 }}>Fakulteti i firme imaju svoja stabla sa sopstvenim zadacima. Možeš da radiš i opšte i privatno.</p>
        {trees.map((t) => (
          <div key={t.id} className="row" style={{ gap: 12, flexWrap: 'wrap', padding: 12, borderRadius: 14, background: 'var(--surface2)' }}>
            <div className={`av ${avClass(t.id) || 'n'}`}>{t.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>
            <div style={{ flex: 1, minWidth: 140 }}><b>{t.name}</b><div className="hint">{t.org?.name}{t.entryMode === 'CODE' ? ' · uz pozivni kod' : ''}</div></div>
            {t.entryMode === 'CODE' && <input className="inp" style={{ width: 120, minHeight: 38 }} placeholder="Kod" value={codes[t.id] || ''} onChange={(e) => setCodes({ ...codes, [t.id]: e.target.value })} aria-label="Pozivni kod" />}
            <button className="btn sm pri" onClick={() => join(t)}>Pridruži se</button>
          </div>
        ))}
      </div>
    </div>
  );
}
