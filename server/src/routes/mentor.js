import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { httpError, parse, placeNewNode, placeBranchNode, awardXp, getGeneralTree, ensureOrgBranch, xpAfterHints, hintPenalty, descendantsOf } from '../util.js';

const router = Router();

const fullName = (u) => `${u.firstName} ${u.lastName}`.trim();
const branchLabel = (b) => (b ? (b.parent ? `${b.parent.name} · ${b.name}` : b.name) : '');

// ===== Pregled =====
router.get('/overview', async (req, res) => {
  const me = req.user;
  const orgId = me.orgId;
  const myNodes = await prisma.node.findMany({
    where: { authorId: me.id, type: { in: ['LESSON', 'TASK'] } },
    include: { tree: true, branch: { include: { parent: true } } },
    orderBy: { createdAt: 'desc' },
  });
  const myIds = myNodes.map((n) => n.id);

  const [pending, questions, subStats, studentRows, talentCount] = await Promise.all([
    prisma.submission.findMany({
      where: { status: 'PENDING', node: { orgId } },
      include: { user: true, node: true, comments: { include: { author: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: { updatedAt: 'asc' },
      take: 50,
    }),
    prisma.question.findMany({
      where: { status: 'OPEN', node: { orgId } },
      include: { user: true, node: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.submission.groupBy({ by: ['nodeId', 'status'], where: { nodeId: { in: myIds }, status: { not: 'DRAFT' } }, _count: true }),
    prisma.progress.findMany({ where: { nodeId: { in: myIds } }, select: { userId: true }, distinct: ['userId'] }),
    prisma.talent.count({ where: { mentorId: me.id } }),
  ]);

  const progs = pending.length
    ? await prisma.progress.findMany({ where: { OR: pending.map((s) => ({ userId: s.userId, nodeId: s.nodeId })) }, select: { userId: true, nodeId: true, hintsUsed: true } })
    : [];
  const hints = new Map(progs.map((p) => [`${p.userId}:${p.nodeId}`, p.hintsUsed]));

  const stat = new Map();
  for (const s of subStats) {
    const e = stat.get(s.nodeId) || { total: 0, approved: 0 };
    e.total += s._count;
    if (s.status === 'APPROVED') e.approved += s._count;
    stat.set(s.nodeId, e);
  }
  const lessonViews = await prisma.progress.groupBy({ by: ['nodeId'], where: { nodeId: { in: myIds } }, _count: true });
  const views = new Map(lessonViews.map((v) => [v.nodeId, v._count]));

  const nodes = myNodes.map((n) => {
    const s = stat.get(n.id) || { total: 0, approved: 0 };
    return {
      id: n.id,
      title: n.title,
      type: n.type,
      status: n.status,
      tree: n.tree.name,
      branch: n.branch?.name || '',
      attempts: n.type === 'TASK' ? s.total : views.get(n.id) || 0,
      passRate: n.type === 'TASK' && s.total ? Math.round((s.approved / s.total) * 100) : null,
    };
  });

  // istaknuti učenici: top 3 po svakoj (gornjoj) grani na kojoj mentor ima tačke
  const topNames = new Set();
  const branchIds = new Set();
  for (const n of myNodes) {
    if (n.branch) {
      topNames.add(n.branch.parent ? n.branch.parent.id : n.branch.id);
      branchIds.add(n.branch.id);
    }
  }
  const featured = [];
  for (const topId of topNames) {
    const top = await prisma.branch.findUnique({ where: { id: topId }, include: { children: true } });
    const ids = [top.id, ...top.children.map((c) => c.id)];
    const done = await prisma.progress.findMany({
      where: { status: 'DONE', node: { type: 'TASK', branchId: { in: ids } }, user: { role: 'STUDENT' } },
      select: { userId: true },
    });
    const counts = new Map();
    done.forEach((d) => counts.set(d.userId, (counts.get(d.userId) || 0) + 1));
    [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .forEach(([userId, tasks], i) => featured.push({ userId, tasks, branch: top.name, place: i + 1 }));
  }
  const users = await prisma.user.findMany({ where: { id: { in: featured.map((f) => f.userId) } }, include: { student: true } });
  const talents = await prisma.talent.findMany({ where: { orgId } });
  const talentSet = new Set(talents.map((t) => t.studentId));
  const uMap = new Map(users.map((u) => [u.id, u]));
  const featuredOut = featured
    .filter((f) => uMap.has(f.userId))
    .map((f) => {
      const u = uMap.get(f.userId);
      const share = u.student?.shareContact;
      return {
        studentId: u.id,
        name: fullName(u),
        branch: f.branch,
        place: f.place,
        tasks: f.tasks,
        email: share ? u.email : null,
        phone: share ? u.student?.phone : null,
        shared: !!share,
        noted: talentSet.has(u.id),
      };
    });

  res.json({
    me: { id: me.id, firstName: me.firstName, lastName: me.lastName, org: me.org?.name },
    branches: [...new Set(myNodes.map((n) => (n.branch ? (n.branch.parent ? n.branch.parent.name : n.branch.name) : null)).filter(Boolean))],
    stats: { pending: pending.length, questions: questions.length, students: studentRows.length, talents: talentCount },
    pending: pending.map((s) => ({
      id: s.id,
      student: fullName(s.user),
      studentId: s.userId,
      node: s.node.title,
      attempt: s.attempt,
      kind: s.kind,
      language: s.language,
      content: s.content ? s.content.slice(0, 6000) : null,
      fileName: s.fileName,
      fileUrl: s.fileUrl,
      xp: xpAfterHints(s.node, hints.get(`${s.userId}:${s.nodeId}`) || []),
      xpMax: s.node.xp,
      hintCost: hintPenalty(s.node, hints.get(`${s.userId}:${s.nodeId}`) || []),
      updatedAt: s.updatedAt,
      comments: s.comments.map((c) => ({ id: c.id, author: fullName(c.author), mine: c.authorId === me.id, body: c.body, createdAt: c.createdAt })),
    })),
    questions: questions.map((q) => ({ id: q.id, student: `${q.user.firstName} ${q.user.lastName[0] || ''}.`, node: q.node.title, body: q.body, createdAt: q.createdAt })),
    nodes,
    featured: featuredOut,
  });
});

router.post('/submissions/:id/review', async (req, res) => {
  const d = parse(z.object({ action: z.enum(['approve', 'return']), comment: z.string().trim().max(2000).optional() }), req.body);
  const sub = await prisma.submission.findUnique({ where: { id: req.params.id }, include: { node: true, user: true } });
  if (!sub || sub.node.orgId !== req.user.orgId) throw httpError(404, 'Rešenje ne postoji.');
  if (sub.status !== 'PENDING') throw httpError(409, 'Ovo rešenje je već pregledano.');
  if (d.action === 'return' && !d.comment) throw httpError(400, 'Napiši komentar da učenik zna šta da popravi.');

  const prog0 = await prisma.progress.findUnique({ where: { userId_nodeId: { userId: sub.userId, nodeId: sub.nodeId } } });
  const award = xpAfterHints(sub.node, prog0?.hintsUsed || []); // otvoreni hintovi smanjuju XP
  await prisma.$transaction(async (tx) => {
    const approve = d.action === 'approve';
    await tx.submission.update({
      where: { id: sub.id },
      data: { status: approve ? 'APPROVED' : 'RETURNED', reviewerId: req.user.id, reviewedAt: new Date(), xpAwarded: approve ? award : 0 },
    });
    if (d.comment) await tx.comment.create({ data: { submissionId: sub.id, authorId: req.user.id, body: d.comment } });
    if (approve) {
      const prev = await tx.progress.findUnique({ where: { userId_nodeId: { userId: sub.userId, nodeId: sub.nodeId } } });
      const fresh = !prev || prev.status !== 'DONE';
      await tx.progress.upsert({
        where: { userId_nodeId: { userId: sub.userId, nodeId: sub.nodeId } },
        create: { userId: sub.userId, nodeId: sub.nodeId, status: 'DONE', xpAwarded: award, completedAt: new Date() },
        update: { status: 'DONE', completedAt: new Date(), xpAwarded: award },
      });
      if (fresh) await awardXp(tx, sub.userId, award);
    }
    await tx.notification.create({
      data: {
        userId: sub.userId,
        text: approve ? `${fullName(req.user)} je ocenio/la kao tačno tvoje rešenje: ${sub.node.title} (+${award} XP${award < sub.node.xp ? ` od ${sub.node.xp}, hintovi su oduzeli ${sub.node.xp - award}` : ''}).` : `${fullName(req.user)} je ocenio/la kao netačno „${sub.node.title}”. Pročitaj smernice i pošalji ponovo.`,
        href: `/tacka/${sub.nodeId}`,
      },
    });
  });
  res.json({ ok: true });
});

router.post('/questions/:id/answer', async (req, res) => {
  const d = parse(z.object({ answer: z.string().trim().min(2, 'Napiši odgovor.').max(2000) }), req.body);
  const q = await prisma.question.findUnique({ where: { id: req.params.id }, include: { node: true } });
  if (!q || q.node.orgId !== req.user.orgId) throw httpError(404, 'Pitanje ne postoji.');
  await prisma.question.update({ where: { id: q.id }, data: { answer: d.answer, answeredById: req.user.id, answeredAt: new Date(), status: 'ANSWERED' } });
  await prisma.notification.create({ data: { userId: q.userId, text: `${fullName(req.user)} je odgovorio/la na tvoje pitanje (${q.node.title}).`, href: `/tacka/${q.nodeId}` } });
  res.json({ ok: true });
});

// ===== Talenti =====
router.post('/talents', async (req, res) => {
  const d = parse(z.object({ studentId: z.string() }), req.body);
  const s = await prisma.user.findFirst({ where: { id: d.studentId, role: 'STUDENT' } });
  if (!s) throw httpError(404, 'Učenik ne postoji.');
  await prisma.talent.upsert({
    where: { orgId_studentId: { orgId: req.user.orgId, studentId: s.id } },
    create: { orgId: req.user.orgId, studentId: s.id, mentorId: req.user.id },
    update: {},
  });
  res.status(201).json({ ok: true });
});

router.delete('/talents/:studentId', async (req, res) => {
  await prisma.talent.deleteMany({ where: { orgId: req.user.orgId, studentId: req.params.studentId } });
  res.json({ ok: true });
});

router.post('/students/:id/message', async (req, res) => {
  const d = parse(z.object({ text: z.string().trim().max(500).optional() }), req.body);
  const s = await prisma.user.findFirst({ where: { id: req.params.id, role: 'STUDENT' } });
  if (!s) throw httpError(404, 'Učenik ne postoji.');
  await prisma.notification.create({
    data: {
      userId: s.id,
      text: d.text || `${fullName(req.user)} iz organizacije ${req.user.org?.name} je primetio/la tvoj rad i želi da te pozove na razgovor. Uključi deljenje kontakta u profilu.`,
    },
  });
  res.json({ ok: true });
});

// ===== Stabla za izbor mesta nove tačke =====
router.get('/trees', async (req, res) => {
  await getGeneralTree();
  if (req.user.orgId) await ensureOrgBranch(await prisma.organization.findUnique({ where: { id: req.user.orgId } }));
  const trees = await prisma.tree.findMany({
    where: { OR: [{ kind: 'GENERAL' }, { orgId: req.user.orgId }] },
    include: { branches: { include: { parent: true }, orderBy: { position: 'asc' } }, nodes: { orderBy: { createdAt: 'asc' } } },
    orderBy: { kind: 'asc' },
  });
  const out = trees.map((t) => {
    const start = t.nodes.find((n) => n.type === 'START');
    const depth = (n) => {
      let d = 0;
      let c = n;
      while (c && c.parentId && d < 100) {
        c = t.nodes.find((x) => x.id === c.parentId);
        d++;
      }
      return d;
    };
    // mentor bira samo među granama svoje ustanove (u opštem stablu: glavna grana organizacije i njene podgrane)
    const leafBranches = t.kind === 'GENERAL' ? t.branches.filter((b) => b.orgId === req.user.orgId) : t.branches;
    return {
      id: t.id,
      name: t.name,
      kind: t.kind,
      startId: start?.id || null,
      branches: leafBranches.map((b) => ({
        id: b.id,
        name: b.parent ? b.name : b.name,
        label: branchLabel(b),
        nodes: t.nodes
          .filter((n) => n.branchId === b.id && n.type !== 'START')
          .sort((a, c) => depth(a) - depth(c))
          .map((n) => ({ id: n.id, title: n.title, type: n.type, parentId: n.parentId, mine: n.authorId === req.user.id })),
      })),
    };
  });
  res.json({ trees: out });
});

// ===== Tačke (lekcije i zadaci) =====
export const nodeBody = z.object({
  treeId: z.string(),
  branchId: z.string(),
  afterId: z.string(),
  type: z.enum(['LESSON', 'TASK']),
  title: z.string().trim().min(3, 'Naziv je prekratak.').max(120),
  description: z.string().trim().max(400).optional().default(''),
  content: z.string().max(40000).default(''),
  xp: z.coerce.number().int().min(0).max(1000).default(20),
  minutes: z.coerce.number().int().min(0).max(600).default(15),
  difficulty: z.enum(['Lako', 'Srednje', 'Teško']).nullish(),
  required: z.boolean().default(true),
  beforeId: z.string().nullish(), // ako je zadato: tačka se ubacuje na vezu afterId → beforeId; inače je novo dete tačke afterId
  status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
  config: z
    .object({
      hints: z.array(z.object({ text: z.string().trim().min(1).max(600), cost: z.coerce.number().int().min(0).max(500).default(0) })).max(6).optional(),
      kinds: z.array(z.enum(['CODE', 'TEXT', 'FILE'])).optional(),
      criteria: z.array(z.string().max(200)).max(12).optional(),
      sample: z.object({ input: z.string().max(2000), output: z.string().max(2000) }).partial().optional(),
      quiz: z
        .object({ question: z.string().max(300), options: z.array(z.string().max(120)).min(2).max(6), correct: z.number().int().min(0), explain: z.string().max(300).optional() })
        .nullish(),
    })
    .nullish(),
});

function checkHints(d) {
  const sum = (d.config?.hints || []).reduce((a, h) => a + h.cost, 0);
  if (d.type === 'TASK' && sum > Math.max(0, d.xp - 1)) throw httpError(400, 'Zbir cena hintova mora da bude manji od XP zadatka (mora da ostane bar 1 XP).');
}

async function validatePlacement(req, d, ignoreId) {
  checkHints(d);
  const tree = await prisma.tree.findUnique({ where: { id: d.treeId } });
  if (!tree || (tree.kind === 'PRIVATE' && tree.orgId !== req.user.orgId)) throw httpError(403, 'Ne možeš da dodaješ tačke na ovo stablo.');
  const branch = await prisma.branch.findFirst({ where: { id: d.branchId, treeId: tree.id } });
  if (!branch) throw httpError(400, 'Grana ne pripada izabranom stablu.');
  if (tree.kind === 'GENERAL' && branch.orgId !== req.user.orgId) throw httpError(403, 'Možeš da dodaješ tačke samo na granama svoje ustanove.');
  const after = await prisma.node.findFirst({ where: { id: d.afterId, treeId: tree.id } });
  if (!after || after.type === 'GOAL') throw httpError(400, 'Izaberi tačku posle koje se nastavlja.');
  if (ignoreId && after.id === ignoreId) throw httpError(400, 'Tačka ne može da se nastavlja sama na sebe.');
  return { tree, branch, after };
}

async function insertNode(tx, d, req, { tree, branch, after }, existingId) {
  const all = await tx.node.findMany({ where: { treeId: tree.id, id: { not: existingId || undefined } } });
  // Bez beforeId: nova tačka je NOVO dete tačke "after", postojeća deca ostaju (tačka može da ima više sledećih).
  // Sa beforeId: ubacuje se na vezu after → before, pa before postaje dete nove tačke.
  const before = d.beforeId ? all.find((n) => n.id === d.beforeId) : null;
  if (d.beforeId && (!before || before.parentId !== after.id)) throw httpError(400, 'Te dve tačke nisu povezane.');
  if (before && before.orgId !== req.user.orgId) throw httpError(403, 'Ne možeš da ubaciš tačku ispred tačke druge ustanove.');
  const followers = before ? [before] : [];
  const hasKids = all.some((n) => n.parentId === after.id);
  const pos = before ? placeNewNode(all, after, before) : hasKids ? placeBranchNode(all, after) : placeNewNode(all, after, null);
  const data = {
    treeId: tree.id,
    branchId: branch.id,
    parentId: after.id,
    type: d.type,
    status: d.status,
    title: d.title,
    description: d.description || null,
    content: d.content || null,
    xp: d.xp,
    minutes: d.minutes,
    difficulty: d.difficulty || null,
    required: d.required,
    config: d.config ?? undefined,
    authorId: req.user.id,
    orgId: req.user.orgId,
  };
  const node = existingId
    ? await tx.node.update({ where: { id: existingId }, data: { ...data, x: pos.x, y: pos.y } })
    : await tx.node.create({ data: { ...data, x: pos.x, y: pos.y } });
  if (followers.length) await tx.node.updateMany({ where: { id: { in: followers.map((f) => f.id) } }, data: { parentId: node.id } });
  return node;
}

router.get('/nodes/:id', async (req, res) => {
  const n = await prisma.node.findFirst({ where: { id: req.params.id, authorId: req.user.id } });
  if (!n) throw httpError(404, 'Tačka ne postoji.');
  res.json({
    node: { id: n.id, treeId: n.treeId, branchId: n.branchId, afterId: n.parentId, type: n.type, title: n.title, description: n.description, content: n.content, xp: n.xp, minutes: n.minutes, difficulty: n.difficulty, required: n.required, status: n.status, config: n.config },
  });
});

router.post('/nodes', async (req, res) => {
  const d = parse(nodeBody, req.body);
  const place = await validatePlacement(req, d);
  const node = await prisma.$transaction((tx) => insertNode(tx, d, req, place));
  if (node.status === 'PUBLISHED') await notifyFollowers(node, place.after, req.user);
  res.status(201).json({ id: node.id });
});

// Primena izmene tačke (koristi je i admin kad odobri zahtev). req.user mora da ima id i orgId vlasnika tačke.
export async function applyNodeUpdate(req, cur, d) {
  const place = await validatePlacement(req, d, cur.id);
  const moved = cur.parentId !== d.afterId || cur.branchId !== d.branchId || cur.treeId !== d.treeId || !!d.beforeId;
  if (!moved) {
    await prisma.node.update({
      where: { id: cur.id },
      data: { type: d.type, status: d.status, title: d.title, description: d.description || null, content: d.content || null, xp: d.xp, minutes: d.minutes, difficulty: d.difficulty || null, required: d.required, config: d.config ?? undefined },
    });
  } else {
    // pomeranje: deca se prebacuju na prethodnika, pa se tačka ubacuje na novo mesto
    await prisma.$transaction(async (tx) => {
      await tx.node.updateMany({ where: { parentId: cur.id }, data: { parentId: cur.parentId } });
      await insertNode(tx, d, req, place, cur.id);
    });
  }
}

// Da li izmene/brisanje tačke traže odobrenje admina (samo na opštem stablu i samo ako je organizaciji to uključeno)
async function needsApproval(orgId, treeId) {
  if (!orgId) return false;
  const [org, tree] = await Promise.all([prisma.organization.findUnique({ where: { id: orgId }, select: { treeNeedsApproval: true } }), prisma.tree.findUnique({ where: { id: treeId }, select: { kind: true } })]);
  return !!org?.treeNeedsApproval && tree?.kind === 'GENERAL';
}

// Zahtev ide adminu; ako za istu tačku već čeka zahtev iste vrste, samo se osvežava.
async function submitRequest(req, cur, kind, { payload, cascade = false } = {}) {
  const exist = await prisma.changeRequest.findFirst({ where: { nodeId: cur.id, kind, status: 'PENDING' } });
  const data = { payload: payload ?? undefined, cascade, nodeTitle: cur.title, userId: req.user.id };
  if (exist) await prisma.changeRequest.update({ where: { id: exist.id }, data });
  else await prisma.changeRequest.create({ data: { ...data, orgId: req.user.orgId, nodeId: cur.id, kind } });
}

router.put('/nodes/:id', async (req, res) => {
  const d = parse(nodeBody, req.body);
  const cur = await prisma.node.findFirst({ where: { id: req.params.id, authorId: req.user.id } });
  if (!cur) throw httpError(404, 'Tačka ne postoji ili nije tvoja.');
  if (await needsApproval(req.user.orgId, cur.treeId)) {
    await validatePlacement(req, d, cur.id);
    await submitRequest(req, cur, 'EDIT', { payload: d });
    return res.status(202).json({ ok: true, pending: true });
  }
  await applyNodeUpdate(req, cur, d);
  res.json({ ok: true });
});

// Brisanje: tačka sa najviše jednim detetom — okolne se spajaju. Tačka koja se račva na više — briše se sve što iz nje izlazi (traži potvrdu: ?cascade=1).
// Ručno pomeranje tačke na mapi (samo tačke tvoje ustanove)
router.put('/nodes/:id/position', async (req, res) => {
  const d = parse(z.object({ x: z.coerce.number().min(20).max(980), y: z.coerce.number().min(20).max(680) }), req.body);
  const cur = await prisma.node.findUnique({ where: { id: req.params.id } });
  if (!cur || cur.type === 'START' || cur.orgId !== req.user.orgId) throw httpError(404, 'Tačka ne postoji ili nije vaše ustanove.');
  await prisma.node.update({ where: { id: cur.id }, data: { x: Math.round(d.x), y: Math.round(d.y) } });
  res.json({ ok: true });
});

// Brisanje: tačka sa najviše jednim detetom — okolne se spajaju. Tačka koja se račva na više — briše se sve što iz nje izlazi (traži potvrdu).
// orgId: ako je zadat, cela grana ispod tačke mora da pripada toj ustanovi. dry: samo proveri i vrati šta bi se desilo.
export async function removeNode(cur, { cascade = false, orgId = null, dry = false } = {}) {
  const all = await prisma.node.findMany({ where: { treeId: cur.treeId }, select: { id: true, parentId: true, orgId: true, title: true } });
  const kids = all.filter((n) => n.parentId === cur.id);
  if (kids.length <= 1) {
    if (!dry) {
      await prisma.$transaction([
        prisma.node.updateMany({ where: { parentId: cur.id }, data: { parentId: cur.parentId } }),
        prisma.node.delete({ where: { id: cur.id } }),
      ]);
    }
    return { multi: false, deleted: 1 };
  }
  const sub = descendantsOf(all, cur.id);
  if (orgId && sub.some((n) => n.orgId !== orgId)) throw httpError(403, 'Ispod ove tačke su tačke druge ustanove, pa se ne može obrisati cela grana.');
  if (!cascade) return { multi: true, needsCascade: true, count: sub.length, deleted: 0 };
  if (!dry) await prisma.node.deleteMany({ where: { id: { in: [cur.id, ...sub.map((n) => n.id)] } } });
  return { multi: true, deleted: sub.length + 1 };
}

router.delete('/nodes/:id', async (req, res) => {
  const cur = await prisma.node.findUnique({ where: { id: req.params.id } });
  if (!cur || cur.type === 'START' || cur.orgId !== req.user.orgId) throw httpError(404, 'Tačka ne postoji ili nije vaše ustanove.');
  const cascade = req.query.cascade === '1';
  const approval = await needsApproval(req.user.orgId, cur.treeId);
  const r = await removeNode(cur, { cascade, orgId: req.user.orgId, dry: approval });
  if (r.needsCascade) return res.status(409).json({ error: 'Tačka se račva na više tačaka. Potvrdi brisanje cele grane.', needsCascade: true, count: r.count });
  if (approval) {
    await submitRequest(req, cur, 'DELETE', { cascade: r.multi });
    return res.status(202).json({ ok: true, pending: true });
  }
  res.json({ ok: true, deleted: r.deleted });
});

// ===== Mapa stabla za mentora (ista kao kod učenika, ali sa svim tačkama) =====
router.get('/trees/:id/map', async (req, res) => {
  const tree = await prisma.tree.findUnique({ where: { id: req.params.id } });
  if (!tree || (tree.kind === 'PRIVATE' && tree.orgId !== req.user.orgId)) throw httpError(404, 'Stablo ne postoji.');
  const [nodes, branches, pend, needs] = await Promise.all([
    prisma.node.findMany({ where: { treeId: tree.id }, include: { branch: { include: { parent: true } }, org: true } }),
    prisma.branch.findMany({ where: { treeId: tree.id, ...(tree.kind === 'GENERAL' ? { orgId: req.user.orgId } : {}) }, include: { parent: true }, orderBy: { position: 'asc' } }),
    prisma.changeRequest.findMany({ where: { status: 'PENDING', node: { treeId: tree.id } }, select: { nodeId: true, kind: true } }),
    needsApproval(req.user.orgId, tree.id),
  ]);
  const pendMap = new Map(pend.map((r) => [r.nodeId, r.kind]));
  res.json({
    tree: { id: tree.id, name: tree.name, kind: tree.kind },
    needsApproval: needs,
    branches: branches.map((b) => ({ id: b.id, label: branchLabel(b) })),
    nodes: nodes.map((n) => ({
      id: n.id,
      t: { START: 'S', LESSON: 'L', TASK: 'Z', GOAL: 'G' }[n.type],
      x: n.x,
      y: n.y,
      p: n.parentId,
      title: n.title,
      draft: n.status !== 'PUBLISHED',
      branchId: n.branchId,
      br: n.branch ? branchLabel(n.branch) : '',
      org: n.org?.name || '',
      own: n.orgId === req.user.orgId,
      mine: n.authorId === req.user.id,
      pending: pendMap.get(n.id) || null,
    })),
  });
});

async function notifyFollowers(node, after, author) {
  const done = await prisma.progress.findMany({ where: { nodeId: after.id, status: 'DONE' }, select: { userId: true }, take: 300 });
  if (!done.length && after.type !== 'START') return;
  let ids = done.map((d) => d.userId);
  if (after.type === 'START') {
    const members = await prisma.treeMembership.findMany({ where: { treeId: node.treeId }, select: { userId: true }, take: 300 });
    ids = members.map((m) => m.userId);
  }
  if (!ids.length) return;
  await prisma.notification.createMany({
    data: ids.map((userId) => ({ userId, text: `Nova tačka na tvom stablu: ${node.title} (${fullName(author)}).`, href: `/tacka/${node.id}` })),
  });
}

export default router;
