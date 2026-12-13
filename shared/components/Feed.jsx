// "Prilike" – feed objava (koristi ga učenik i osoblje).
import { useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import { api } from '../lib/api';
import { CATEGORY_LABEL, fmtDate } from '../lib/utils';
import { useToast } from '../lib/toast';

const CATS = [['SVE', 'Sve'], ['TAKMICENJE', 'Takmičenja'], ['KAMP', 'Kampovi'], ['PRAKSA', 'Prakse'], ['OTVORENA_VRATA', 'Otvorena vrata'], ['RADIONICA', 'Radionice'], ['SACUVANO', 'Sačuvano']];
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
      (p) => (cat === 'SVE' || (cat === 'SACUVANO' ? p.saved : p.category === cat)) && (!s || `${p.title} ${p.description} ${p.org.name} ${p.place || ''}`.toLowerCase().includes(s)),
    );
  }, [posts, cat, q]);
  const rest = shown;
  const savedCount = (posts || []).filter((p) => p.saved).length;

  const save = async (p) => {
    try {
      const r = await api.post(`/posts/${p.id}/save`);
      setPosts((l) => l.map((x) => (x.id === p.id ? { ...x, saved: r.saved } : x)));
      setDetail((d) => (d && d.id === p.id ? { ...d, saved: r.saved } : d));
      toast(r.saved ? `„${p.title}” je među sačuvanima.` : `„${p.title}” je uklonjeno iz sačuvanih.`, r.saved ? 'ok' : 'info', r.saved ? 'Sačuvano' : 'Uklonjeno');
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
          <p className="muted">Događaji koje objavljuju mentori u ime svojih fakulteta i firmi.</p>
        </div>
        <label className="inpw" style={{ width: 280 }}>
          <Icon name="search" />
          <input type="search" placeholder="Pretraži prilike" aria-label="Pretraži prilike" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </header>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Vrsta">
        {CATS.map(([id, l]) => (
          <button key={id} className={`pick${cat === id ? ' on' : ''}`} aria-pressed={cat === id} onClick={() => setCat(id)}>{id === 'SACUVANO' && <Icon name="bookmark" size={14} />} {l}{id === 'SACUVANO' && savedCount > 0 ? ` (${savedCount})` : ''}</button>
        ))}
      </div>
      {rest.length === 0 && <div className="empty">{cat === 'SACUVANO' ? 'Još ništa nisi sačuvao/la. Pritisni oznaku na događaju da ga sačuvaš.' : 'Nema objava za izabrani filter.'}</div>}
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
            <div className="row" style={{ paddingTop: 12, borderTop: '1px solid var(--line)', gap: 10, flexWrap: 'wrap' }}>
              <div className={`av ${orgAv(p.org.type)}`}>{p.org.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{p.org.name}</div>
                {p.author && <div className="hint">objavio/la {p.author.firstName} {p.author.lastName}</div>}
              </div>
              <button className="btn sm" onClick={() => setDetail(p)}>Detalji</button>
              {p.applyUrl && <a className="btn sm pri" href={p.applyUrl} target="_blank" rel="noreferrer noopener">Prijavi se</a>}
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
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              {detail.applyUrl ? (
                <a className="btn pri" href={detail.applyUrl} target="_blank" rel="noreferrer noopener" style={{ flex: 1 }}>Prijavi se <Icon name="arrowRight" /></a>
              ) : (
                <span className="hint" style={{ flex: 1 }}>Organizator nije dodao link za prijavu.</span>
              )}
              {canSave && <button className="btn" onClick={() => save(detail)}><Icon name="bookmark" /> {detail.saved ? 'Sačuvano' : 'Sačuvaj'}</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
