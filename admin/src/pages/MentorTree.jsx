import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@shared/lib/api';
import { useToast } from '@shared/lib/toast';
import { MentorShell } from '../shells.jsx';
import TreeEditor from '../components/TreeEditor.jsx';

// Stablo kao kod učenika: mentor dodaje tačke (+ na tački ili na vezi) i briše ih.
export default function MentorTree() {
  const nav = useNavigate();
  const toast = useToast();
  const [trees, setTrees] = useState(null);
  const [treeId, setTreeId] = useState('');

  useEffect(() => {
    api.get('/mentor/trees').then((r) => { setTrees(r.trees); setTreeId(r.trees[0]?.id || ''); }).catch((e) => toast(e.message, 'err'));
  }, [toast]);

  const add = (p) => {
    const q = new URLSearchParams({ tree: p.treeId, branch: p.branchId, after: p.afterId });
    if (p.beforeId) q.set('before', p.beforeId);
    nav(`/mentor/nova-tacka?${q}`);
  };

  return (
    <MentorShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800 }}>Stablo</h1>
          <p className="muted">Plus na tački dodaje novu tačku posle nje, plus na vezi ubacuje tačku između dve tačke. Tačke svoje ustanove prevlači da im promeniš mesto. Izaberi tačku da je obrišeš.</p>
        </div>
        {trees && trees.length > 1 && (
          <div className="seg" role="group" aria-label="Stablo">
            {trees.map((t) => <button key={t.id} className={t.id === treeId ? 'on' : ''} onClick={() => setTreeId(t.id)}>{t.name}</button>)}
          </div>
        )}
      </header>
      {treeId && <TreeEditor key={treeId} treeId={treeId} onAdd={add} />}
    </MentorShell>
  );
}
