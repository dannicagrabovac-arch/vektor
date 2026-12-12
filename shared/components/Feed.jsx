// "Prilike" – feed objava (koristi ga učenik i osoblje).
import { useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import Mascot from './Mascot';
import { api } from '../lib/api';
import { CATEGORY_LABEL, fmtDate } from '../lib/utils';
import { useToast } from '../lib/toast';

const CATS = [['SVE', 'Sve'], ['TAKMICENJE', 'Takmičenja'], ['KAMP', 'Kampovi'], ['PRAKSA', 'Prakse'], ['OTVORENA_VRATA', 'Otvorena vrata'], ['RADIONICA', 'Radionice']];
const orgAv = (t) => (t === 'COMPANY' ? 'n' : 'p');
const dateOf = (p) => p.dateLabel || fmtDate(p.eventDate);

export default function Feed({ canSave = true }) {
  const toast = useToast();
  const [posts, setPosts] = useState(null);
  const [cat, setCat] = useState('SVE');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    api.get('/posts').then((r) => setPosts(r.posts)).catch((e) => toast(e.message, 'err'));
  }, [toast]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (posts || []).filter(
      (p) => (cat === 'SVE' || p.category === cat) && (!s || `${p.title} ${p.description} ${p.org.name} ${p.place || ''}`.toLowerCase().includes(s)),
    );
  }, [posts, cat, q]);
  const featured = shown.find((p) => p.featured);
  const rest = shown.filter((p) => p !== featured);

  const save = async (p) => {
    try {
      const r = await api.post(`/posts/${p.id}/save`);
      setPosts((l) => l.map((x) => (x.id === p.id ? { ...x, saved: r.saved } : x)));
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  if (!posts) return <div className="empty">Učitavam…</div>;
  return (
    <>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800 }}>Prilike</h1>
          <p className="muted">Događaji koje objavljuju mentori u ime svojih firmi i fakulteta.</p>
        </div>
        <label className="inpw" style={{ width: 280 }}>
          <Icon name="search" />
          <input type="search" placeholder="Pretraži prilike" aria-label="Pretraži prilike" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </header>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Vrsta">
        {CATS.map(([id, l]) => (
          <button key={id} className={`pick${cat === id ? ' on' : ''}`} aria-pressed={cat === id} onClick={() => setCat(id)}>{l}</button>
        ))}
      </div>
      {featured && (
        <section style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center', padding: '28px 32px', borderRadius: 26, background: '#173753', color: '#FFFFFF' }}>
          <div style={{ flex: '999 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <span className="chip pink">Izdvojeno</span>
              <span className="chip" style={{ background: 'rgba(184,216,216,.18)', color: '#DDF0F0' }}>{CATEGORY_LABEL[featured.category]}</span>
            </div>
            <h2 style={{ fontSize: 30, fontWeight: 800, color: '#FFFFFF' }}>{featured.title}</h2>
            <p style={{ color: '#D5E8E8', maxWidth: '60ch' }}>{featured.description}</p>
            <div className="row" style={{ gap: 18, flexWrap: 'wrap', fontSize: 14, color: '#D5E8E8' }}>
              {dateOf(featured) && <span className="row" style={{ gap: 6 }}><Icon name="calendar" /> {dateOf(featured)}</span>}
              {featured.place && <span className="row" style={{ gap: 6 }}><Icon name="pin" /> {featured.place}</span>}
              {featured.note && <span className="row" style={{ gap: 6 }}><Icon name="clock" /> {featured.note}</span>}
            </div>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
              {featured.applyUrl ? (
                <a className="btn teal" href={featured.applyUrl} target="_blank" rel="noreferrer noopener">Prijavi se <Icon name="arrowRight" /></a>
              ) : (
                <button className="btn teal" onClick={() => setDetail(featured)}>Detalji <Icon name="arrowRight" /></button>
              )}
              {canSave && (
                <button className="btn" onClick={() => save(featured)} style={{ background: 'transparent', color: '#FFFFFF', borderColor: 'rgba(255,255,255,.35)' }}>
                  <Icon name="bookmark" /> {featured.saved ? 'Sačuvano' : 'Sačuvaj'}
                </button>
              )}
            </div>
          </div>
          <div className="flap" style={{ flex: '1 1 160px', display: 'grid', placeItems: 'center' }}><Mascot size={150} /></div>
        </section>
      )}
      {rest.length === 0 && !featured && <div className="empty">Nema objava za izabrani filter.</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 18 }}>
        {rest.map((p) => (
          <article key={p.id} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="chip teal">{CATEGORY_LABEL[p.category]}</span>
              {canSave && (
                <button className="ib sm" aria-label={p.saved ? 'Ukloni iz sačuvanih' : 'Sačuvaj'} onClick={() => save(p)} style={p.saved ? { background: 'var(--pri)', color: 'var(--onpri)' } : undefined}>
                  <Icon name="bookmark" />
                </button>
              )}
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 800 }}>{p.title}</h3>
            <p className="muted" style={{ fontSize: 14, flex: 1 }}>{p.description}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              {dateOf(p) && <span className="row" style={{ gap: 8 }}><Icon name="calendar" /> {dateOf(p)}</span>}
              {(p.place || p.note) && <span className="row" style={{ gap: 8 }}><Icon name="pin" /> {[p.place, p.note].filter(Boolean).join(' · ')}</span>}
            </div>
            <div className="row" style={{ paddingTop: 12, borderTop: '1px solid var(--line)', gap: 10 }}>
              <div className={`av ${orgAv(p.org.type)}`}>{p.org.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{p.org.name}</div>
                {p.author && <div className="hint">objavio/la {p.author.firstName} {p.author.lastName}</div>}
              </div>
              <button className="btn sm pri" onClick={() => setDetail(p)}>Detalji</button>
            </div>
          </article>
        ))}
      </div>
      {detail && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={detail.title} onClick={() => setDetail(null)}>
          <div className="card" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 560, padding: 28, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="chip teal">{CATEGORY_LABEL[detail.category]}</span>
              <button className="ib sm" onClick={() => setDetail(null)} aria-label="Zatvori"><Icon name="x" /></button>
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 800 }}>{detail.title}</h2>
            <p style={{ whiteSpace: 'pre-line' }}>{detail.description}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontWeight: 600, fontSize: 14 }}>
              {dateOf(detail) && <span className="row" style={{ gap: 8 }}><Icon name="calendar" /> {dateOf(detail)}</span>}
              {detail.place && <span className="row" style={{ gap: 8 }}><Icon name="pin" /> {detail.place}</span>}
              {detail.note && <span className="row" style={{ gap: 8 }}><Icon name="clock" /> {detail.note}</span>}
              <span className="row" style={{ gap: 8 }}><Icon name="building" /> {detail.org.name}{detail.org.website ? ` · ${detail.org.website}` : ''}</span>
            </div>
            {detail.applyUrl && <a className="btn pri" href={detail.applyUrl} target="_blank" rel="noreferrer noopener">Prijavi se <Icon name="arrowRight" /></a>}
          </div>
        </div>
      )}
    </>
  );
}
