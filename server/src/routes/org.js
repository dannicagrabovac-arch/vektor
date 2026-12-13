import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { httpError, parse, inviteData, inviteUrl, createTree, getGeneralTree, ensureOrgBranch } from '../util.js';

const router = Router();

const splitName = (n) => {
  const parts = n.trim().split(/\s+/);
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') || '-' };
};

// "Tehnologija · Programiranje" za podgrane, "Embedded" za delove privatnog stabla
// Grane koje organizacija sme da koristi: njena glavna grana (i podgrane) u opštem stablu + delovi privatnog stabla.
async function ownBranches(orgId, treeId) {
  const bs = await prisma.branch.findMany({
    where: { OR: [{ orgId }, ...(treeId ? [{ treeId }] : [])] },
    include: { parent: true, _count: { select: { nodes: true } } },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
  });
  return bs.map((b) => ({
    id: b.id,
    treeId: b.treeId,
    parentId: b.parentId,
    name: b.name,
    main: !!b.orgId && !b.parentId,
    label: b.parent ? `${b.parent.name} · ${b.name}` : b.name,
    nodes: b._count.nodes,
    inGeneral: !!b.orgId,
  }));
}

async function loadTree(orgId) {
  const tree = await prisma.tree.findUnique({
    where: { orgId },
    include: { branches: { orderBy: { position: 'asc' }, include: { _count: { select: { nodes: true } } } }, _count: { select: { nodes: true } } },
  });
  if (!tree) return null;
  return {
    id: tree.id,
    name: tree.name,
    enabled: tree.enabled,
    entryMode: tree.entryMode,
    joinCode: tree.joinCode,
    nodes: tree._count.nodes,
    branches: tree.branches.map((b) => ({ id: b.id, name: b.name, nodes: b._count.nodes })),
  };
}

// Firma/fakultet sama uređuje svoj profil (naziv, grad, sajt, opis, logo)
router.put('/profile', async (req, res) => {
  const d = parse(
    z.object({
      name: z.string().trim().min(2, 'Naziv je prekratak.').max(120).optional(),
      city: z.string().trim().max(60).nullable().optional(),
      website: z.string().trim().max(200).nullable().optional().refine((u) => !u || /^https?:\/\//i.test(u), 'Sajt mora da počne sa http:// ili https://'),
      description: z.string().trim().max(600).nullable().optional(),
      logoUrl: z.string().regex(/^\/uploads\/[a-f0-9]+\.(png|jpe?g|gif|webp)$/i, 'Slika nije ispravna.').nullable().optional(),
    }),
    req.body,
  );
  const data = {};
  for (const k of ['name', 'city', 'website', 'description', 'logoUrl']) if (d[k] !== undefined) data[k] = d[k] || null;
  if (data.name === null) delete data.name;
  const org = await prisma.organization.update({ where: { id: req.user.orgId }, data });
  res.json({ org: { id: org.id, name: org.name, type: org.type, logoUrl: org.logoUrl, city: org.city, website: org.website, description: org.description } });
});

router.get('/overview', async (req, res) => {
  const orgId = req.user.orgId;
  const org = await prisma.organization.findUnique({ where: { id: orgId } });
  const general = await getGeneralTree();
  const tree = await loadTree(orgId);

  const mentors = await prisma.user.findMany({
    where: { orgId, role: 'MENTOR' },
    include: { mentorBranches: { include: { branch: { include: { parent: true } } } }, _count: { select: { nodesAuthored: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const [generalNodes, privateNodes, talents] = await Promise.all([
    prisma.node.count({ where: { orgId, treeId: general.id, type: { in: ['LESSON', 'TASK'] } } }),
    tree ? prisma.node.count({ where: { orgId, treeId: tree.id, type: { in: ['LESSON', 'TASK'] } } }) : 0,
    prisma.talent.findMany({
      where: { orgId },
      include: { student: { include: { student: true } }, mentor: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const students = (await prisma.progress.findMany({ where: { node: { orgId } }, select: { userId: true }, distinct: ['userId'] })).length;

  // za talente: broj završenih zadataka i najjača grana
  const talentRows = [];
  for (const t of talents) {
    const done = await prisma.progress.findMany({
      where: { userId: t.studentId, status: 'DONE', node: { type: 'TASK' } },
      include: { node: { include: { branch: { include: { parent: true } } } } },
    });
    const counts = new Map();
    for (const p of done) {
      const b = p.node.branch;
      const name = b ? (b.parent ? b.parent.name : b.name) : null;
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const s = t.student;
    talentRows.push({
      id: t.id,
      name: `${s.firstName} ${s.lastName}`,
      school: [s.student?.school, s.student?.city].filter(Boolean).join(', '),
      branch: top ? top[0] : '—',
      tasks: done.length,
      mentor: t.mentor ? `${t.mentor.firstName} ${t.mentor.lastName}` : '—',
      email: s.student?.shareContact ? s.email : null,
      phone: s.student?.shareContact ? s.student?.phone : null,
    });
  }

  await ensureOrgBranch(org);
  const opts = await ownBranches(orgId, tree?.id);
  res.json({
    org: { id: org.id, name: org.name, type: org.type, city: org.city, website: org.website, description: org.description, allowPrivateTree: org.allowPrivateTree },
    stats: { mentors: mentors.length, nodes: generalNodes + privateNodes, generalNodes, privateNodes, students, talents: talents.length },
    mentors: mentors.map((m) => ({
      id: m.id,
      name: `${m.firstName} ${m.lastName}`,
      email: m.email,
      status: m.status,
      branches: m.mentorBranches.map((mb) => (mb.branch.parent ? mb.branch.name : mb.branch.name)),
      branchIds: m.mentorBranches.map((mb) => mb.branchId),
      nodes: m._count.nodesAuthored,
    })),
    tree,
    orgBranches: opts.filter((o) => o.inGeneral),
    branchOptions: opts,
    talents: talentRows,
  });
});

// ===== Mentori =====
const mentorBody = z.object({
  name: z.string().trim().min(2, 'Unesi ime i prezime.').max(100),
  email: z.string().trim().toLowerCase().pipe(z.email('Unesi ispravan email.')),
  branchIds: z.array(z.string()).max(30).default([]),
});

async function checkBranchIds(req, ids) {
  if (!ids.length) return;
  const tree = await prisma.tree.findUnique({ where: { orgId: req.user.orgId } });
  const ok = await prisma.branch.count({ where: { id: { in: ids }, OR: [{ orgId: req.user.orgId }, ...(tree ? [{ treeId: tree.id }] : [])] } });
  if (ok !== new Set(ids).size) throw httpError(400, 'Mentor može da radi samo na granama tvoje organizacije.');
}

router.post('/mentors', async (req, res) => {
  const d = parse(mentorBody, req.body);
  await checkBranchIds(req, d.branchIds);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw httpError(409, 'Nalog sa ovim emailom već postoji.');
  const inv = inviteData();
  const m = await prisma.user.create({
    data: {
      ...splitName(d.name),
      email: d.email,
      role: 'MENTOR',
      status: 'INVITED',
      orgId: req.user.orgId,
      ...inv,
      mentorBranches: { create: d.branchIds.map((branchId) => ({ branchId })) },
    },
  });
  const link = inviteUrl(inv.inviteToken, req);
  console.log(`[pozivnica] ${d.email}: ${link}`);
  res.status(201).json({ id: m.id, inviteUrl: link });
});

async function ownMentor(req) {
  const m = await prisma.user.findFirst({ where: { id: req.params.id, orgId: req.user.orgId, role: 'MENTOR' } });
  if (!m) throw httpError(404, 'Mentor ne postoji.');
  return m;
}

router.put('/mentors/:id', async (req, res) => {
  const d = parse(mentorBody.partial({ email: true }), req.body);
  const m = await ownMentor(req);
  await prisma.$transaction([
    prisma.user.update({ where: { id: m.id }, data: splitName(d.name) }),
    prisma.mentorBranch.deleteMany({ where: { userId: m.id } }),
    prisma.mentorBranch.createMany({ data: d.branchIds.map((branchId) => ({ userId: m.id, branchId })) }),
  ]);
  res.json({ ok: true });
});

router.delete('/mentors/:id', async (req, res) => {
  const m = await ownMentor(req);
  await prisma.user.delete({ where: { id: m.id } });
  res.json({ ok: true });
});

router.post('/mentors/:id/invite', async (req, res) => {
  const m = await ownMentor(req);
  const inv = inviteData();
  await prisma.user.update({ where: { id: m.id }, data: inv });
  res.json({ inviteUrl: inviteUrl(inv.inviteToken, req) });
});

// ===== Privatno stablo =====
router.put('/tree', async (req, res) => {
  const d = parse(
    z.object({
      enabled: z.boolean().optional(),
      name: z.string().trim().min(2).max(80).optional(),
      entryMode: z.enum(['ALL', 'CODE']).optional(),
      joinCode: z.string().trim().max(30).nullish(),
    }),
    req.body,
  );
  const org = await prisma.organization.findUnique({ where: { id: req.user.orgId }, include: { tree: true } });
  if (!org.allowPrivateTree) throw httpError(403, 'Administrator nije omogućio privatno stablo za vašu organizaciju.');
  let tree = org.tree;
  if (!tree) tree = await createTree({ orgId: org.id, name: `${org.name} Akademija`, kind: 'PRIVATE', enabled: false });
  const entryMode = d.entryMode ?? tree.entryMode;
  let joinCode = d.joinCode === undefined ? tree.joinCode : d.joinCode || null;
  if (entryMode === 'CODE' && !joinCode) joinCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  await prisma.tree.update({
    where: { id: tree.id },
    data: { enabled: d.enabled ?? tree.enabled, name: d.name ?? tree.name, entryMode, joinCode: entryMode === 'CODE' ? joinCode : null },
  });
  res.json({ tree: await loadTree(org.id) });
});

async function ownTree(req) {
  const t = await prisma.tree.findUnique({ where: { orgId: req.user.orgId } });
  if (!t) throw httpError(404, 'Privatno stablo ne postoji.');
  return t;
}

router.post('/tree/branches', async (req, res) => {
  const d = parse(z.object({ name: z.string().trim().min(2, 'Naziv je prekratak.').max(60) }), req.body);
  const t = await ownTree(req);
  const count = await prisma.branch.count({ where: { treeId: t.id } });
  const b = await prisma.branch.create({ data: { treeId: t.id, name: d.name, position: count } });
  res.status(201).json({ branch: { id: b.id, name: b.name, nodes: 0 } });
});

// ===== Grane organizacije u opštem stablu (pod glavnom granom koja se pravi automatski) =====
router.post('/branches', async (req, res) => {
  const d = parse(z.object({ name: z.string().trim().min(2, 'Naziv je prekratak.').max(60) }), req.body);
  const org = await prisma.organization.findUnique({ where: { id: req.user.orgId } });
  const main = await ensureOrgBranch(org);
  const count = await prisma.branch.count({ where: { parentId: main.id } });
  if (await prisma.branch.findFirst({ where: { parentId: main.id, name: { equals: d.name, mode: 'insensitive' } } })) throw httpError(409, 'Grana sa tim imenom već postoji.');
  const b = await prisma.branch.create({ data: { treeId: main.treeId, parentId: main.id, orgId: org.id, name: d.name, position: count } });
  res.status(201).json({ branch: { id: b.id, name: b.name, nodes: 0 } });
});

router.put('/branches/:id', async (req, res) => {
  const d = parse(z.object({ name: z.string().trim().min(2, 'Naziv je prekratak.').max(60) }), req.body);
  const b = await prisma.branch.findFirst({ where: { id: req.params.id, orgId: req.user.orgId, parentId: { not: null } } });
  if (!b) throw httpError(404, 'Grana ne postoji.');
  await prisma.branch.update({ where: { id: b.id }, data: { name: d.name } });
  res.json({ ok: true });
});

router.delete('/branches/:id', async (req, res) => {
  const b = await prisma.branch.findFirst({ where: { id: req.params.id, orgId: req.user.orgId, parentId: { not: null } }, include: { _count: { select: { nodes: true } } } });
  if (!b) throw httpError(404, 'Grana ne postoji (glavna grana se ne briše).');
  if (b._count.nodes > 0) throw httpError(400, 'Grana ima tačke. Prvo ih ukloni.');
  await prisma.branch.delete({ where: { id: b.id } });
  res.json({ ok: true });
});

router.delete('/tree/branches/:id', async (req, res) => {
  const t = await ownTree(req);
  const b = await prisma.branch.findFirst({ where: { id: req.params.id, treeId: t.id }, include: { _count: { select: { nodes: true } } } });
  if (!b) throw httpError(404, 'Deo ne postoji.');
  if (b._count.nodes > 0) throw httpError(400, 'Deo ima tačke. Prvo ih ukloni.');
  await prisma.branch.delete({ where: { id: b.id } });
  res.json({ ok: true });
});

router.delete('/talents/:id', async (req, res) => {
  const t = await prisma.talent.findFirst({ where: { id: req.params.id, orgId: req.user.orgId } });
  if (!t) throw httpError(404, 'Talenat ne postoji.');
  await prisma.talent.delete({ where: { id: t.id } });
  res.json({ ok: true });
});

export default router;
