import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@shared/lib/api';
import { timeAgo } from '@shared/lib/utils';
import StudentShell from '../StudentShell.jsx';

export default function Questions() {
  const [qs, setQs] = useState(null);
  useEffect(() => {
    api.get('/me/questions').then((r) => setQs(r.questions)).catch(() => setQs([]));
  }, []);
  return (
    <StudentShell>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 30, fontWeight: 800 }}>Moja pitanja</h1>
        <p className="muted">Pitanja koja si postavio/la mentorima. Nova pitanja ostavljaš na samoj tački, od nivoa 3.</p>
      </header>
      <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {!qs && <div className="empty">Učitavam…</div>}
        {qs && qs.length === 0 && <div className="empty">Još nisi postavio/la nijedno pitanje.</div>}
        {qs?.map((q) => (
          <div key={q.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
            <div className="hint">
              <Link to={`/tacka/${q.nodeId}`} style={{ fontWeight: 700 }}>{q.node}</Link> · {timeAgo(q.createdAt)}
            </div>
            <b>{q.body}</b>
            {q.answer ? (
              <div className="bubbleL"><b>{q.answeredBy}:</b> {q.answer}</div>
            ) : (
              <span className="chip" style={{ alignSelf: 'flex-start' }}>Čeka odgovor</span>
            )}
          </div>
        ))}
      </section>
    </StudentShell>
  );
}
