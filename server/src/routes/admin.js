import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { httpError, parse, inviteData, inviteUrl, createTree, getGeneralTree, ensureOrgBranch } from '../util.js';
import { nodeBody, applyNodeUpdate, removeNode } from './mentor.js';

const router = Router();
const isCompany = (t) => t === 'COMPANY';

const orgBody = z.object({
  type: z.enum(['COMPANY', 'FACULTY']),
  name: z.string().trim().min(2, 'Unesi naziv organizacije.').max(120),
  city: z.string().trim().max(80).optional().default(''),
  email: z.string().trim().toLowerCase().pipe(z.email('Unesi ispravan email.')),
  website: z.string().trim().max(200).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
  allowPrivateTree: z.boolean().default(true),
  postsNeedApproval: z.boolean().default(false),
  treeNeedsApproval: z.boolean().default(false),
});

async function orgRow(o) {
  const [mentors, nodes] = await Promise.all([
    prisma.user.count({ where: { orgId: o.id, role: 'MENTOR' } }),
    prisma.node.count({ where: { orgId: o.id, type: { in: ['LESSON', 'TASK'] } } }),
  ]);
  return {
    id: o.id,
    name: o.name,
    type: o.type,
    city: o.city,
    email: o.email,
    website: o.website,
    description: o.description,
    allowPrivateTree: o.allowPrivateTree,
    postsNeedApproval: o.postsNeedApproval,
    treeNeedsApproval: o.treeNeedsApproval,
    status: o.status,
    mentors,
    nodes,
  };
}

router.get('/overview', async (_req, res) => {
  const [orgs, companies, mentors, students, nodes, pendingPosts, reported] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { type: 'COMPANY' } }),
    prisma.user.count({ where: { role: 'MENTOR' } }),
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.node.count({ where: { type: { in: ['LESSON', 'TASK'] } } }),
    prisma.post.count({ where: { status: 'PENDING' } }),
    prisma.question.count({ where: { reported: true, status: { not: 'HIDDEN' } } }),
  ]);
  res.json({ orgs, companies, faculties: orgs - companies, mentors, students, nodes, moderation: pendingPosts + reported });
});

// ===== Organizacije =====
router.get('/orgs', async (_req, res) => {
  const list = (await prisma.organization.findMany({ orderBy: { createdAt: 'desc' } })).sort((a, b) => (a.type === b.type ? 0 : a.type === 'FACULTY' ? -1 : 1));
  res.json({ orgs: await Promise.all(list.map(orgRow)) });
});

router.post('/orgs', async (req, res) => {
  const d = parse(orgBody, req.body);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw httpError(409, 'Nalog sa ovim emailom već postoji.');
  const inv = inviteData();
  const org = await prisma.$transaction(async (tx) => {
    const o = await tx.organization.create({
      data: {
        name: d.name,
        type: d.type,
        city: d.city || null,
        email: d.email,
        website: d.website || null,
        description: d.description || null,
        allowPrivateTree: d.allowPrivateTree,
        postsNeedApproval: d.postsNeedApproval,
        treeNeedsApproval: d.treeNeedsApproval,
        users: { create: { email: d.email, firstName: d.name, lastName: '', role: 'ORG', status: 'INVITED', ...inv } },
      },
    });
    if (d.allowPrivateTree) {
      await createTree({ orgId: o.id, name: isCompany(d.type) ? `${o.name} Akademija` : o.name, kind: 'PRIVATE', enabled: false, description: `Privatno stablo – ${o.name}` }, tx);
    }
    await ensureOrgBranch(o, tx); // glavna grana organizacije u opštem stablu
    return o;
  });
  const link = inviteUrl(inv.inviteToken, req);
  console.log(`[pozivnica] ${d.email}: ${link}`);
  res.status(201).json({ org: await orgRow(org), inviteUrl: link });
});

router.put('/orgs/:id', async (req, res) => {
  const d = parse(orgBody, req.body);
  const org = await prisma.organization.findUnique({ where: { id: req.params.id }, include: { tree: true } });
  if (!org) throw httpError(404, 'Organizacija ne postoji.');
  if (d.email !== org.email && (await prisma.user.findUnique({ where: { email: d.email } }))) throw httpError(409, 'Nalog sa ovim emailom već postoji.');
  const updated = await prisma.$transaction(async (tx) => {
    const o = await tx.organization.update({
      where: { id: org.id },
      data: {
        name: d.name,
        type: d.type,
        city: d.city || null,
        email: d.email,
        website: d.website || null,
        description: d.description || null,
        allowPrivateTree: d.allowPrivateTree,
        postsNeedApproval: d.postsNeedApproval,
        treeNeedsApproval: d.treeNeedsApproval,
      },
    });
    if (d.email !== org.email) await tx.user.updateMany({ where: { orgId: org.id, role: 'ORG' }, data: { email: d.email } });
    const main = await ensureOrgBranch(o, tx);
    if (main.name !== d.name) await tx.branch.update({ where: { id: main.id }, data: { name: d.name } });
    await tx.user.updateMany({ where: { orgId: org.id, role: 'ORG' }, data: { firstName: d.name } });
    if (!d.allowPrivateTree && org.tree) await tx.tree.update({ where: { id: org.tree.id }, data: { enabled: false } });
    if (d.allowPrivateTree && !org.tree) {
      await createTree({ orgId: org.id, name: isCompany(d.type) ? `${d.name} Akademija` : d.name, kind: 'PRIVATE', enabled: false }, tx);
    }
    return o;
  });
  res.json({ org: await orgRow(updated) });
});

router.delete('/orgs/:id', async (req, res) => {
  const org = await prisma.organization.findUnique({ where: { id: req.params.id } });
  if (!org) throw httpError(404, 'Organizacija ne postoji.');
  await prisma.$transaction([
    prisma.node.deleteMany({ where: { orgId: org.id } }), // tačke organizacije nestaju sa stabala
    prisma.user.deleteMany({ where: { orgId: org.id } }),
    prisma.organization.delete({ where: { id: org.id } }), // grane organizacije se brišu kaskadno
  ]);
  res.json({ ok: true });
});

router.post('/orgs/:id/invite', async (req, res) => {
  const u = await prisma.user.findFirst({ where: { orgId: req.params.id, role: 'ORG' } });
  if (!u) throw httpError(404, 'Nalog organizacije ne postoji.');
  const inv = inviteData();
  await prisma.user.update({ where: { id: u.id }, data: inv });
  res.json({ inviteUrl: inviteUrl(inv.inviteToken, req) });
});

// ===== Korisnici =====
router.get('/users', async (req, res) => {
  const role = ['ORG', 'MENTOR', 'STUDENT'].includes(req.query.role) ? req.query.role : undefined;
  const q = String(req.query.q || '').trim();
  const users = await prisma.user.findMany({
    where: {
      role,
      ...(q ? { OR: [{ firstName: { contains: q, mode: 'insensitive' } }, { lastName: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {}),
    },
    include: { org: true, student: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json({
    users: users.map((u) => ({
      id: u.id,
      name: u.role === 'ORG' ? u.firstName : `${u.firstName} ${u.lastName}`.trim(),
      email: u.email,
      role: u.role,
      status: u.status,
      org: u.org?.name || null,
      xp: u.student?.xp ?? null,
      createdAt: u.createdAt,
    })),
  });
});

router.delete('/users/:id', async (req, res) => {
  if (req.params.id === req.user.id) throw httpError(400, 'Ne možeš da obrišeš sopstveni nalog.');
  const u = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!u) throw httpError(404, 'Korisnik ne postoji.');
  if (u.role === 'ORG') throw httpError(400, 'Nalog organizacije se briše brisanjem organizacije.');
  await prisma.user.delete({ where: { id: u.id } });
  res.json({ ok: true });
});

// ===== Opšte stablo: grane =====
router.get('/branches', async (_req, res) => {
  const tree = await getGeneralTree();
  const branches = await prisma.branch.findMany({ where: { treeId: tree.id }, orderBy: [{ position: 'asc' }, { name: 'asc' }], include: { _count: { select: { nodes: true } } } });
  res.json({
    treeId: tree.id,
    branches: branches.map((b) => ({ id: b.id, name: b.name, parentId: b.parentId, nodes: b._count.nodes })),
  });
});

router.post('/branches', async (req, res) => {
  const d = parse(z.object({ name: z.string().trim().min(2, 'Naziv je prekratak.').max(60), parentId: z.string().nullish() }), req.body);
  const tree = await getGeneralTree();
  if (d.parentId) {
    const p = await prisma.branch.findFirst({ where: { id: d.parentId, treeId: tree.id } });
    if (!p) throw httpError(404, 'Nadređena grana ne postoji.');
  }
  const count = await prisma.branch.count({ where: { treeId: tree.id, parentId: d.parentId || null } });
  const b = await prisma.branch.create({ data: { treeId: tree.id, name: d.name, parentId: d.parentId || null, position: count } });
  res.status(201).json({ branch: { id: b.id, name: b.name, parentId: b.parentId, nodes: 0 } });
});

router.put('/branches/:id', async (req, res) => {
  const d = parse(z.object({ name: z.string().trim().min(2).max(60) }), req.body);
  const b = await prisma.branch.update({ where: { id: req.params.id }, data: { name: d.name } });
  res.json({ branch: { id: b.id, name: b.name, parentId: b.parentId } });
});

router.delete('/branches/:id', async (req, res) => {
  const b = await prisma.branch.findUnique({ where: { id: req.params.id }, include: { _count: { select: { nodes: true, children: true } } } });
  if (!b) throw httpError(404, 'Grana ne postoji.');
  if (b._count.nodes > 0 || b._count.children > 0) throw httpError(400, 'Grana ima tačke ili podgrane. Prvo ih ukloni.');
  await prisma.branch.delete({ where: { id: b.id } });
  res.json({ ok: true });
});

// ===== Opšte stablo: mapa (ista kao kod mentora; admin sme sve da pomera i briše) =====
router.get('/trees/:id/map', async (req, res) => {
  const tree = await prisma.tree.findUnique({ where: { id: req.params.id } });
  if (!tree || tree.kind !== 'GENERAL') throw httpError(404, 'Stablo ne postoji.');
  const [nodes, pend] = await Promise.all([
    prisma.node.findMany({ where: { treeId: tree.id }, include: { branch: { include: { parent: true } }, org: true } }),
    prisma.changeRequest.findMany({ where: { status: 'PENDING', node: { treeId: tree.id } }, select: { id: true, nodeId: true, kind: true, cascade: true } }),
  ]);
  const pendMap = new Map(pend.map((r) => [r.nodeId, r.kind]));
  const label = (b) => (b ? (b.parent ? `${b.parent.name} · ${b.name}` : b.name) : '');
  res.json({
    tree: { id: tree.id, name: tree.name, kind: tree.kind },
    branches: [],
    nodes: nodes.map((n) => ({
      id: n.id,
      t: { START: 'S', LESSON: 'L', TASK: 'Z', GOAL: 'G' }[n.type],
      x: n.x,
      y: n.y,
      p: n.parentId,
      title: n.title,
      draft: n.status !== 'PUBLISHED',
      branchId: n.branchId,
      br: label(n.branch),
      org: n.org?.name || '',
      own: true,
      mine: false,
      pending: pendMap.get(n.id) || null,
      requests: pend.filter((r) => r.nodeId === n.id).map((r) => ({ id: r.id, kind: r.kind, cascade: r.cascade })),
    })),
  });
});

router.put('/nodes/:id/position', async (req, res) => {
  const d = parse(z.object({ x: z.coerce.number().min(20).max(980), y: z.coerce.number().min(20).max(680) }), req.body);
  const cur = await prisma.node.findUnique({ where: { id: req.params.id } });
  if (!cur || cur.type === 'START') throw httpError(404, 'Tačka ne postoji.');
  await prisma.node.update({ where: { id: cur.id }, data: { x: Math.round(d.x), y: Math.round(d.y) } });
  res.json({ ok: true });
});

router.delete('/nodes/:id', async (req, res) => {
  const cur = await prisma.node.findUnique({ where: { id: req.params.id } });
  if (!cur || cur.type === 'START') throw httpError(404, 'Tačka ne postoji.');
  const r = await removeNode(cur, { cascade: req.query.cascade === '1' });
  if (r.needsCascade) return res.status(409).json({ error: 'Tačka se račva na više tačaka. Potvrdi brisanje cele grane.', needsCascade: true, count: r.count });
  res.json({ ok: true, deleted: r.deleted });
});

// Admin direktno uređuje sadržaj tačke (bez pomeranja na stablu)
const nodeFields = nodeBody.omit({ treeId: true, branchId: true, afterId: true, beforeId: true });
router.get('/nodes/:id', async (req, res) => {
  const n = await prisma.node.findUnique({ where: { id: req.params.id } });
  if (!n || n.type === 'START') throw httpError(404, 'Tačka ne postoji.');
  res.json({
    node: { id: n.id, treeId: n.treeId, branchId: n.branchId, afterId: n.parentId, type: n.type, title: n.title, description: n.description, content: n.content, xp: n.xp, minutes: n.minutes, difficulty: n.difficulty, required: n.required, status: n.status, config: n.config },
  });
});
router.put('/nodes/:id', async (req, res) => {
  const d = parse(nodeFields, req.body);
  const n = await prisma.node.findUnique({ where: { id: req.params.id } });
  if (!n || n.type === 'START') throw httpError(404, 'Tačka ne postoji.');
  const sum = (d.config?.hints || []).reduce((a, h) => a + h.cost, 0);
  if (d.type === 'TASK' && sum > Math.max(0, d.xp - 1)) throw httpError(400, 'Zbir cena hintova mora da bude manji od XP zadatka (mora da ostane bar 1 XP).');
  await prisma.node.update({
    where: { id: n.id },
    data: { type: d.type, status: d.status, title: d.title, description: d.description || null, content: d.content || null, xp: d.xp, minutes: d.minutes, difficulty: d.difficulty || null, required: d.required, config: d.config ?? undefined },
  });
  res.json({ ok: true });
});

// ===== Moderacija =====
router.get('/moderation', async (_req, res) => {
  const [questions, posts, changes] = await Promise.all([
    prisma.question.findMany({
      where: { reported: true, status: { not: 'HIDDEN' } },
      include: { node: true, user: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.post.findMany({ where: { status: 'PENDING' }, include: { org: true, author: true }, orderBy: { createdAt: 'desc' } }),
    prisma.changeRequest.findMany({ where: { status: 'PENDING' }, include: { org: true, user: true, node: true }, orderBy: { createdAt: 'asc' } }),
  ]);
  const FIELDS = { title: 'naziv', description: 'opis', content: 'sadržaj', xp: 'XP', minutes: 'minuti', difficulty: 'težina', required: 'obaveznost', status: 'status', type: 'tip', config: 'podešavanja zadatka' };
  res.json({
    changes: changes.map((c) => ({
      id: c.id,
      kind: c.kind,
      org: c.org.name,
      mentor: `${c.user.firstName} ${c.user.lastName}`,
      nodeId: c.nodeId,
      node: c.node.title,
      cascade: c.cascade,
      createdAt: c.createdAt,
      changed: c.kind === 'EDIT' ? Object.keys(FIELDS).filter((k) => JSON.stringify(c.payload?.[k] ?? null) !== JSON.stringify(c.node[k] ?? null) && !(c.payload?.[k] === '' && !c.node[k])).map((k) => FIELDS[k]) : [],
    })),
    questions: questions.map((q) => ({ id: q.id, body: q.body, node: q.node.title, user: `${q.user.firstName} ${q.user.lastName}`, createdAt: q.createdAt })),
    posts: posts.map((p) => ({ id: p.id, title: p.title, org: p.org.name, author: p.author ? `${p.author.firstName} ${p.author.lastName}` : null, description: p.description, createdAt: p.createdAt })),
  });
});

router.post('/moderation/question/:id', async (req, res) => {
  const d = parse(z.object({ action: z.enum(['hide', 'dismiss']) }), req.body);
  await prisma.question.update({ where: { id: req.params.id }, data: d.action === 'hide' ? { status: 'HIDDEN', reported: false } : { reported: false } });
  res.json({ ok: true });
});

// Zahtevi mentora za izmenu/brisanje tačaka (organizacije kojima je uključeno odobrenje admina)
router.post('/changes/:id', async (req, res) => {
  const d = parse(z.object({ action: z.enum(['approve', 'reject']), note: z.string().trim().max(500).optional() }), req.body);
  const c = await prisma.changeRequest.findUnique({ where: { id: req.params.id }, include: { node: true } });
  if (!c || c.status !== 'PENDING') throw httpError(404, 'Zahtev ne postoji ili je već obrađen.');
  if (d.action === 'approve') {
    const owner = { user: { id: c.node.authorId, orgId: c.node.orgId } };
    if (c.kind === 'EDIT') await applyNodeUpdate(owner, c.node, parse(nodeBody, c.payload));
    else await removeNode(c.node, { cascade: c.cascade });
  }
  // zahtev za brisanje nestaje zajedno sa tačkom (kaskadno), pa se rezultat ne čuva ako je tačka obrisana
  const alive = await prisma.changeRequest.findUnique({ where: { id: c.id } });
  if (alive) await prisma.changeRequest.update({ where: { id: c.id }, data: { status: d.action === 'approve' ? 'APPROVED' : 'REJECTED', note: d.note || null, decidedAt: new Date() } });
  const what = c.kind === 'EDIT' ? 'izmenu' : 'brisanje';
  await prisma.notification.create({
    data: { userId: c.userId, text: d.action === 'approve' ? `Admin je odobrio ${what} tačke „${c.nodeTitle}”.` : `Admin je odbio ${what} tačke „${c.nodeTitle}”${d.note ? `: ${d.note}` : '.'}` },
  });
  res.json({ ok: true });
});

router.post('/moderation/post/:id', async (req, res) => {
  const d = parse(z.object({ action: z.enum(['approve', 'reject']) }), req.body);
  await prisma.post.update({ where: { id: req.params.id }, data: { status: d.action === 'approve' ? 'APPROVED' : 'REJECTED' } });
  res.json({ ok: true });
});

export default router;
