import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireRole } from '../auth.js';
import { httpError, parse, levelInfo, computeStatuses, latestSubmissionStatuses, hintsOf, xpAfterHints, hintPenalty, awardXp, MIN_LEVEL_TO_ASK, getGeneralTree } from '../util.js';

const router = Router();
const S = requireRole('STUDENT');
const fullName = (u) => `${u.firstName} ${u.lastName}`.trim();
const label = (b) => (b ? (b.parent ? `${b.parent.name} · ${b.name}` : b.name) : '');

async function ensureGeneral(userId) {
  const g = await getGeneralTree();
  await prisma.treeMembership.upsert({ where: { userId_treeId: { userId, treeId: g.id } }, create: { userId, treeId: g.id }, update: {} });
  return g;
}

async function accessibleTree(userId, treeId) {
  const tree = await prisma.tree.findUnique({ where: { id: treeId }, include: { org: true } });
  if (!tree) throw httpError(404, 'Stablo ne postoji.');
  if (tree.kind === 'GENERAL') {
    await ensureGeneral(userId);
    return tree;
  }
  const m = await prisma.treeMembership.findUnique({ where: { userId_treeId: { userId, treeId } } });
  if (!m || !tree.enabled) throw httpError(403, 'Nisi član ovog stabla.');
  return tree;
}

// ===== Stabla =====
router.get('/trees', S, async (req, res) => {
  const general = await ensureGeneral(req.user.id);
  const mem = await prisma.treeMembership.findMany({ where: { userId: req.user.id }, include: { tree: { include: { org: true } } } });
  const joinedIds = new Set(mem.map((m) => m.treeId));
  const joined = mem.map((m) => m.tree).filter((t) => t.enabled);
  const avail = await prisma.tree.findMany({ where: { kind: 'PRIVATE', enabled: true, id: { notIn: [...joinedIds] } }, include: { org: true } });
  const out = (t) => ({ id: t.id, name: t.name, kind: t.kind, org: t.org ? { name: t.org.name, type: t.org.type } : null, entryMode: t.entryMode });
  res.json({ general: general.id, joined: joined.map(out).sort((a, b) => (a.kind === 'GENERAL' ? -1 : 1)), available: avail.map(out) });
});

router.post('/trees/:id/join', S, async (req, res) => {
  const d = parse(z.object({ code: z.string().trim().optional() }), req.body);
  const t = await prisma.tree.findUnique({ where: { id: req.params.id } });
  if (!t || t.kind !== 'PRIVATE' || !t.enabled) throw httpError(404, 'Stablo ne postoji.');
  if (t.entryMode === 'CODE' && (d.code || '').toUpperCase() !== (t.joinCode || '').toUpperCase()) throw httpError(403, 'Pozivni kod nije tačan.');
  await prisma.treeMembership.upsert({ where: { userId_treeId: { userId: req.user.id, treeId: t.id } }, create: { userId: req.user.id, treeId: t.id }, update: {} });
  res.json({ ok: true });
});

router.get('/trees/:id/map', S, async (req, res) => {
  const tree = await accessibleTree(req.user.id, req.params.id);
  const [nodes, progress] = await Promise.all([
    prisma.node.findMany({ where: { treeId: tree.id, status: 'PUBLISHED' }, include: { branch: { include: { parent: true } }, author: true, org: true } }),
    prisma.progress.findMany({ where: { userId: req.user.id, node: { treeId: tree.id } } }),
  ]);
  const subs = await latestSubmissionStatuses(req.user.id, nodes.map((n) => n.id));
  const { status, curId } = computeStatuses(nodes, progress, subs);
  const vis = nodes.filter((n) => status.get(n.id) !== 'lock');
  const done = vis.filter((n) => status.get(n.id) === 'done' && n.type !== 'START').length;
  res.json({
    tree: { id: tree.id, name: tree.kind === 'PRIVATE' ? `${tree.name} · privatno` : tree.name, kind: tree.kind },
    curId: curId && status.get(curId) === 'cur' ? curId : null,
    done,
    nodes: vis.map((n) => ({
      id: n.id,
      t: { START: 'S', LESSON: 'L', TASK: 'Z', GOAL: 'G' }[n.type],
      s: status.get(n.id),
      x: n.x,
      y: n.y,
      p: n.parentId,
      title: n.title,
      br: n.type === 'START' ? 'Početak' : n.type === 'GOAL' ? 'Cilj grane' : label(n.branch),
      desc: n.description || '',
      xp: n.xp,
      min: n.minutes,
      mentor: n.author ? `${fullName(n.author)}${n.org ? ` · ${n.org.name}` : ''}` : '',
    })),
  });
});

// ===== Sažetak za meni =====
router.get('/me/summary', S, async (req, res) => {
  const general = await ensureGeneral(req.user.id);
  const profile = await prisma.studentProfile.findUnique({ where: { userId: req.user.id } });
  const tops = await prisma.branch.findMany({ where: { treeId: general.id, parentId: null }, include: { children: true } });
  const [nodes, done, posts, newPosts, unread] = await Promise.all([
    prisma.node.findMany({ where: { treeId: general.id, status: 'PUBLISHED', type: { in: ['LESSON', 'TASK'] } }, select: { id: true, branchId: true } }),
    prisma.progress.findMany({ where: { userId: req.user.id, status: 'DONE' }, select: { nodeId: true } }),
    prisma.post.findMany({ where: { status: 'APPROVED' }, include: { org: true }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], take: 2 }),
    prisma.post.count({ where: { status: 'APPROVED', createdAt: { gte: new Date(Date.now() - 30 * 86400000) } } }),
    prisma.notification.count({ where: { userId: req.user.id, read: false } }),
  ]);
  const doneSet = new Set(done.map((d) => d.nodeId));
  const cur = await prisma.progress.findFirst({
    where: { userId: req.user.id, status: 'IN_PROGRESS', node: { status: 'PUBLISHED', type: { in: ['LESSON', 'TASK'] } } },
    include: { node: true },
    orderBy: { updatedAt: 'desc' },
  });
  const direction = tops
    .map((b) => {
      const ids = new Set([b.id, ...b.children.map((c) => c.id)]);
      const inB = nodes.filter((n) => ids.has(n.branchId));
      const d = inB.filter((n) => doneSet.has(n.id)).length;
      const interest = profile.interests.includes(b.name) ? 1 : 0;
      return { name: b.name, pct: inB.length ? Math.round((d / inB.length) * 100) : 0, interest };
    })
    .sort((a, b) => b.pct - a.pct || b.interest - a.interest)
    .slice(0, 3);
  res.json({
    xp: profile.xp,
    streak: profile.streak,
    ...levelInfo(profile.xp),
    school: [profile.school, profile.city].filter(Boolean).join(', '),
    direction,
    current: cur ? { id: cur.nodeId, title: cur.node.title, type: cur.node.type } : null,
    newPosts: Math.min(newPosts, 99),
    unread,
    opportunities: posts.map((p) => ({ id: p.id, title: p.title, org: p.org.name, orgType: p.org.type, note: p.dateLabel || p.note || '' })),
  });
});

// ===== Tačka (lekcija / zadatak) =====
async function loadNodeFor(req) {
  const node = await prisma.node.findFirst({
    where: { id: req.params.id, status: 'PUBLISHED' },
    include: { branch: { include: { parent: true } }, author: true, org: true, tree: true },
  });
  if (!node) throw httpError(404, 'Tačka ne postoji.');
  await accessibleTree(req.user.id, node.treeId);
  const [nodes, progress] = await Promise.all([
    prisma.node.findMany({ where: { treeId: node.treeId, status: 'PUBLISHED' } }),
    prisma.progress.findMany({ where: { userId: req.user.id, node: { treeId: node.treeId } } }),
  ]);
  const subs = await latestSubmissionStatuses(req.user.id, nodes.map((n) => n.id));
  const { status } = computeStatuses(nodes, progress, subs);
  return { node, status: status.get(node.id), nodes, progress };
}

router.get('/nodes/:id', S, async (req, res) => {
  const { node, status, nodes } = await loadNodeFor(req);
  if (status === 'lock') throw httpError(403, 'Ova tačka još nije otključana.');
  const profile = await prisma.studentProfile.findUnique({ where: { userId: req.user.id } });
  const lvl = levelInfo(profile.xp);

  const subs = await prisma.submission.findMany({
    where: { nodeId: node.id, userId: req.user.id },
    include: { comments: { include: { author: true }, orderBy: { createdAt: 'asc' } } },
    orderBy: { createdAt: 'asc' },
  });
  const questions = await prisma.question.findMany({
    where: { nodeId: node.id, status: { not: 'HIDDEN' }, OR: [{ userId: req.user.id }, { status: 'ANSWERED' }] },
    include: { answeredBy: true },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  const nexts = nodes.filter((n) => n.parentId === node.id && n.type !== 'GOAL').sort((a, b) => a.createdAt - b.createdAt);
  const next = nexts[0];
  const cfg = node.config || {};
  const quiz = cfg.quiz ? { question: cfg.quiz.question, options: cfg.quiz.options } : null;
  const done = status === 'done';
  const prog = await prisma.progress.findUnique({ where: { userId_nodeId: { userId: req.user.id, nodeId: node.id } } });
  const used = prog?.hintsUsed || [];
  const hints = hintsOf(node).map((h, i) => ({ index: i, cost: h.cost || 0, opened: used.includes(i), text: used.includes(i) || done ? h.text : null }));

  res.json({
    hints,
    xpNow: xpAfterHints(node, used),
    xpMax: node.xp,
    hintCost: hintPenalty(node, used),
    xpEarned: done ? prog?.xpAwarded ?? 0 : null,
    node: {
      id: node.id,
      type: node.type,
      title: node.title,
      description: node.description,
      content: node.content,
      xp: node.xp,
      minutes: node.minutes,
      difficulty: node.difficulty,
      required: node.required,
      status,
      treeId: node.treeId,
      crumbs: [node.tree.kind === 'PRIVATE' ? node.tree.name : null, node.branch?.parent?.name, node.branch?.name].filter(Boolean),
      mentor: node.author ? { name: fullName(node.author), org: node.org?.name || null } : null,
      kinds: cfg.kinds?.length ? cfg.kinds : ['CODE', 'TEXT', 'FILE'],
      criteria: cfg.criteria || [],
      sample: cfg.sample || null,
      quiz,
      nexts: nexts.map((n) => ({ id: n.id, title: n.title, type: n.type })),
      unlocks: next ? { id: next.id, title: next.title, type: next.type } : null,
    },
    done,
    draft: (() => {
      const d = subs.find((s) => s.status === 'DRAFT');
      return d ? { kind: d.kind, language: d.language, content: d.content, fileName: d.fileName, fileUrl: d.fileUrl } : null;
    })(),
    submissions: subs
      .filter((s) => s.status !== 'DRAFT')
      .map((s) => ({
        id: s.id,
        attempt: s.attempt,
        status: s.status,
        xp: s.xpAwarded,
        kind: s.kind,
        language: s.language,
        content: s.content,
        fileName: s.fileName,
        fileUrl: s.fileUrl,
        createdAt: s.createdAt,
        comments: s.comments.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt, mine: c.authorId === req.user.id, author: fullName(c.author) })),
      })),
    questions: questions.map((q) => ({
      id: q.id,
      body: q.body,
      answer: q.answer,
      answeredBy: q.answeredBy ? q.answeredBy.firstName : null,
      mine: q.userId === req.user.id,
      status: q.status,
    })),
    canAsk: lvl.level >= MIN_LEVEL_TO_ASK,
    minLevel: MIN_LEVEL_TO_ASK,
  });
});

async function touch(userId, nodeId) {
  await prisma.progress.upsert({
    where: { userId_nodeId: { userId, nodeId } },
    create: { userId, nodeId, status: 'IN_PROGRESS' },
    update: { updatedAt: new Date() },
  });
}

router.post('/nodes/:id/start', S, async (req, res) => {
  const { node, status } = await loadNodeFor(req);
  if (status === 'lock') throw httpError(403, 'Ova tačka još nije otključana.');
  if (['LESSON', 'TASK'].includes(node.type) && status !== 'done') await touch(req.user.id, node.id);
  res.json({ ok: true });
});

const subBody = z.object({
  kind: z.enum(['CODE', 'TEXT', 'FILE']),
  language: z.string().trim().max(20).nullish(),
  content: z.string().max(60000).nullish(),
  fileName: z.string().max(200).nullish(),
  fileUrl: z
    .string()
    .max(300)
    .nullish()
    .refine((u) => !u || /^\/uploads\/[a-f0-9]+\.[a-z0-9]+$/.test(u), 'Neispravan fajl.'),
});

router.put('/nodes/:id/draft', S, async (req, res) => {
  const d = parse(subBody, req.body);
  const { node, status } = await loadNodeFor(req);
  if (node.type !== 'TASK' || status === 'lock') throw httpError(400, 'Nije zadatak ili je zaključan.');
  const draft = await prisma.submission.findFirst({ where: { nodeId: node.id, userId: req.user.id, status: 'DRAFT' } });
  const data = { kind: d.kind, language: d.language || null, content: d.content ?? null, fileName: d.fileName || null, fileUrl: d.fileUrl || null };
  if (draft) await prisma.submission.update({ where: { id: draft.id }, data });
  else {
    const n = await prisma.submission.count({ where: { nodeId: node.id, userId: req.user.id, status: { not: 'DRAFT' } } });
    await prisma.submission.create({ data: { ...data, nodeId: node.id, userId: req.user.id, attempt: n + 1, status: 'DRAFT' } });
  }
  await touch(req.user.id, node.id);
  res.json({ ok: true });
});

router.post('/nodes/:id/submit', S, async (req, res) => {
  const d = parse(subBody, req.body);
  const { node, status } = await loadNodeFor(req);
  if (node.type !== 'TASK' || status === 'lock') throw httpError(400, 'Nije zadatak ili je zaključan.');
  if (status === 'done') throw httpError(409, 'Ovaj zadatak je već završen.');
  // dok čeka pregled, učenik može da izmeni predato rešenje (ostaje "čeka se")
  const pend = await prisma.submission.findFirst({ where: { nodeId: node.id, userId: req.user.id, status: 'PENDING' } });
  const kinds = node.config?.kinds?.length ? node.config.kinds : ['CODE', 'TEXT', 'FILE'];
  if (!kinds.includes(d.kind)) throw httpError(400, 'Ovaj način predaje nije dozvoljen za zadatak.');
  if (d.kind === 'FILE' ? !d.fileUrl : !d.content?.trim()) throw httpError(400, d.kind === 'FILE' ? 'Dodaj fajl pre predaje.' : 'Rešenje je prazno.');
  if (pend) {
    await prisma.submission.update({ where: { id: pend.id }, data: { kind: d.kind, language: d.language || null, content: d.content ?? null, fileName: d.fileName || null, fileUrl: d.fileUrl || null } });
    return res.json({ ok: true, attempt: pend.attempt, edited: true });
  }

  const n = await prisma.submission.count({ where: { nodeId: node.id, userId: req.user.id, status: { not: 'DRAFT' } } });
  await prisma.$transaction(async (tx) => {
    await tx.submission.deleteMany({ where: { nodeId: node.id, userId: req.user.id, status: 'DRAFT' } });
    await tx.submission.create({
      data: { nodeId: node.id, userId: req.user.id, kind: d.kind, language: d.language || null, content: d.content ?? null, fileName: d.fileName || null, fileUrl: d.fileUrl || null, status: 'PENDING', attempt: n + 1 },
    });
    await tx.progress.upsert({ where: { userId_nodeId: { userId: req.user.id, nodeId: node.id } }, create: { userId: req.user.id, nodeId: node.id }, update: { updatedAt: new Date() } });
    if (node.authorId) await tx.notification.create({ data: { userId: node.authorId, text: `${fullName(req.user)} je predao/la rešenje: ${node.title}.` } });
  });
  res.status(201).json({ ok: true, attempt: n + 1 });
});

router.post('/nodes/:id/hints/:index', S, async (req, res) => {
  const i = Number(req.params.index);
  const { node, status } = await loadNodeFor(req);
  if (status === 'lock' || status === 'done') throw httpError(400, 'Hint nije dostupan.');
  const hints = hintsOf(node);
  if (!Number.isInteger(i) || !hints[i]) throw httpError(404, 'Hint ne postoji.');
  const prev = await prisma.progress.findUnique({ where: { userId_nodeId: { userId: req.user.id, nodeId: node.id } } });
  const used = prev?.hintsUsed || [];
  const next = used.includes(i) ? used : [...used, i];
  await prisma.progress.upsert({
    where: { userId_nodeId: { userId: req.user.id, nodeId: node.id } },
    create: { userId: req.user.id, nodeId: node.id, hintsUsed: next },
    update: { hintsUsed: next },
  });
  res.json({ text: hints[i].text, cost: hints[i].cost || 0, xpNow: xpAfterHints(node, next), hintCost: hintPenalty(node, next) });
});

router.post('/nodes/:id/complete', S, async (req, res) => {
  const d = parse(z.object({ answer: z.number().int().nullish() }), req.body);
  const { node, status } = await loadNodeFor(req);
  if (node.type !== 'LESSON' || status === 'lock') throw httpError(400, 'Nije lekcija ili je zaključana.');
  const quiz = node.config?.quiz;
  if (quiz && d.answer !== quiz.correct) throw httpError(400, 'Prvo tačno odgovori na proveru znanja.');
  const prev = await prisma.progress.findUnique({ where: { userId_nodeId: { userId: req.user.id, nodeId: node.id } } });
  if (prev?.status === 'DONE') return res.json({ ok: true, xp: 0 });
  await prisma.$transaction(async (tx) => {
    await tx.progress.upsert({
      where: { userId_nodeId: { userId: req.user.id, nodeId: node.id } },
      create: { userId: req.user.id, nodeId: node.id, status: 'DONE', xpAwarded: node.xp, completedAt: new Date() },
      update: { status: 'DONE', xpAwarded: node.xp, completedAt: new Date() },
    });
    await awardXp(tx, req.user.id, node.xp);
  });
  res.json({ ok: true, xp: node.xp });
});

router.post('/nodes/:id/quiz', S, async (req, res) => {
  const d = parse(z.object({ answer: z.number().int() }), req.body);
  const { node } = await loadNodeFor(req);
  const quiz = node.config?.quiz;
  if (!quiz) throw httpError(400, 'Lekcija nema proveru znanja.');
  const correct = d.answer === quiz.correct;
  res.json({ correct, explain: quiz.explain || null });
});

router.post('/nodes/:id/questions', S, async (req, res) => {
  const d = parse(z.object({ body: z.string().trim().min(5, 'Pitanje je prekratko.').max(1000) }), req.body);
  const { node, status } = await loadNodeFor(req);
  if (status === 'lock') throw httpError(403, 'Tačka je zaključana.');
  const profile = await prisma.studentProfile.findUnique({ where: { userId: req.user.id } });
  if (levelInfo(profile.xp).level < MIN_LEVEL_TO_ASK) throw httpError(403, `Pitanja se otključavaju od nivoa ${MIN_LEVEL_TO_ASK}.`);
  const q = await prisma.question.create({ data: { nodeId: node.id, userId: req.user.id, body: d.body } });
  if (node.authorId) await prisma.notification.create({ data: { userId: node.authorId, text: `Novo pitanje na tački „${node.title}”.` } });
  res.status(201).json({ id: q.id });
});

router.post('/questions/:id/report', S, async (req, res) => {
  const q = await prisma.question.findUnique({ where: { id: req.params.id } });
  if (!q) throw httpError(404, 'Pitanje ne postoji.');
  await prisma.question.update({ where: { id: q.id }, data: { reported: true } });
  res.json({ ok: true });
});

router.get('/me/questions', S, async (req, res) => {
  const qs = await prisma.question.findMany({ where: { userId: req.user.id }, include: { node: true, answeredBy: true }, orderBy: { createdAt: 'desc' } });
  res.json({
    questions: qs.map((q) => ({ id: q.id, nodeId: q.nodeId, node: q.node.title, body: q.body, answer: q.answer, answeredBy: q.answeredBy ? fullName(q.answeredBy) : null, status: q.status, createdAt: q.createdAt })),
  });
});

router.post('/submissions/:id/comments', S, async (req, res) => {
  const d = parse(z.object({ body: z.string().trim().min(1).max(1500) }), req.body);
  const s = await prisma.submission.findFirst({ where: { id: req.params.id, userId: req.user.id }, include: { node: true } });
  if (!s) throw httpError(404, 'Rešenje ne postoji.');
  const c = await prisma.comment.create({ data: { submissionId: s.id, authorId: req.user.id, body: d.body } });
  const target = s.reviewerId || s.node.authorId;
  if (target) await prisma.notification.create({ data: { userId: target, text: `${fullName(req.user)} je odgovorio/la na komentar (${s.node.title}).` } });
  res.status(201).json({ id: c.id });
});

// ===== Rang lista =====
const DAY = 86400000;
function windowFor(period, shiftDays = 0) {
  const end = new Date(Date.now() - shiftDays * DAY);
  if (period === 'nedelja') return { gte: new Date(end.getTime() - 7 * DAY), lte: end };
  if (period === 'mesec') return { gte: new Date(end.getTime() - 30 * DAY), lte: end };
  return { lte: end };
}

// Rang lista ide po XP-u (zadaci i lekcije), a broj rešenih zadataka je samo dodatna informacija.
async function ranking(filters, window) {
  const rows = await prisma.progress.findMany({
    where: { status: 'DONE', completedAt: window, user: { role: 'STUDENT' }, node: { type: { in: ['TASK', 'LESSON'] }, ...filters } },
    select: { userId: true, xpAwarded: true, node: { select: { type: true } } },
  });
  const m = new Map();
  rows.forEach((r) => {
    const e = m.get(r.userId) || { userId: r.userId, tasks: 0, xp: 0 };
    if (r.node.type === 'TASK') e.tasks++;
    e.xp += r.xpAwarded;
    m.set(r.userId, e);
  });
  return [...m.values()].sort((a, b) => b.xp - a.xp || b.tasks - a.tasks || a.userId.localeCompare(b.userId));
}

router.get('/leaderboard', S, async (req, res) => {
  const general = await ensureGeneral(req.user.id);
  const period = ['sve', 'mesec', 'nedelja'].includes(req.query.period) ? req.query.period : 'sve';
  const treeId = req.query.treeId || general.id;
  const tree = await accessibleTree(req.user.id, treeId);

  const branches = await prisma.branch.findMany({ where: { treeId: tree.id }, include: { parent: true, children: true }, orderBy: { position: 'asc' } });
  const filters = { treeId: tree.id };
  const branchId = req.query.branchId || '';
  if (branchId) {
    const b = branches.find((x) => x.id === branchId);
    if (!b) throw httpError(400, 'Grana ne postoji.');
    filters.branchId = { in: [b.id, ...b.children.map((c) => c.id)] };
  }
  const orgId = req.query.orgId || '';
  if (orgId) filters.orgId = orgId;

  const [now, before] = await Promise.all([ranking(filters, windowFor(period)), ranking(filters, windowFor(period, 7))]);
  const prevRank = new Map(before.map((r, i) => [r.userId, i + 1]));
  const change = (userId, rank) => (prevRank.has(userId) ? prevRank.get(userId) - rank : before.length + 1 - rank);

  const top = now.slice(0, 10);
  const users = await prisma.user.findMany({ where: { id: { in: top.map((t) => t.userId) } }, include: { student: true } });
  const uMap = new Map(users.map((u) => [u.id, u]));
  const rows = top.map((t, i) => {
    const u = uMap.get(t.userId);
    return { rank: i + 1, userId: t.userId, name: fullName(u), avatarUrl: u.avatarUrl || null, school: [u.student?.school, u.student?.city].filter(Boolean).join(', '), tasks: t.tasks, xp: t.xp, change: change(t.userId, i + 1), me: t.userId === req.user.id };
  });
  const idx = now.findIndex((r) => r.userId === req.user.id);
  const me = idx >= 0 ? { rank: idx + 1, tasks: now[idx].tasks, xp: now[idx].xp, change: change(req.user.id, idx + 1) } : { rank: now.length + 1, tasks: 0, xp: 0, change: 0 };

  const orgs = await prisma.organization.findMany({ where: { nodes: { some: { treeId: tree.id } } }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const mem = await prisma.treeMembership.findMany({ where: { userId: req.user.id }, include: { tree: true } });
  res.json({
    rows,
    me,
    filters: {
      trees: mem.filter((m) => m.tree.enabled).map((m) => ({ id: m.treeId, name: m.tree.name })),
      branches: branches.filter((b) => !b.children.length).map((b) => ({ id: b.parentId ? b.id : b.id, label: label(b) })),
      orgs,
    },
    applied: { treeId: tree.id, branchId, orgId, period },
  });
});

export default router;
