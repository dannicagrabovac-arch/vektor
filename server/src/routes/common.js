import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireRole } from '../auth.js';
import { httpError, parse } from '../util.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', '..', 'uploads');
if (process.env.VERCEL) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ===== Otpremanje fajlova (slike u lekcijama, rešenja učenika) =====
const ALLOWED = new Set(['.cpp', '.c', '.h', '.py', '.java', '.js', '.txt', '.zip', '.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp']);
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `${crypto.randomBytes(12).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED.has(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(httpError(400, 'Ovaj tip fajla nije dozvoljen.'));
  },
});

router.post('/uploads', upload.single('file'), (req, res) => {
  if (!req.file) throw httpError(400, 'Fajl nije poslat.');
  res.status(201).json({ url: `/uploads/${req.file.filename}`, name: req.file.originalname, size: req.file.size });
});

// ===== Prilike (feed objava) – vide svi prijavljeni =====
const postOut = (p, savedSet) => ({
  id: p.id,
  title: p.title,
  category: p.category,
  description: p.description,
  eventDate: p.eventDate,
  dateLabel: p.dateLabel,
  place: p.place,
  note: p.note,
  applyUrl: p.applyUrl,
  featured: p.featured,
  status: p.status,
  createdAt: p.createdAt,
  saved: savedSet ? savedSet.has(p.id) : false,
  org: { id: p.org.id, name: p.org.name, type: p.org.type, website: p.org.website, logoUrl: p.org.logoUrl },
  author: p.author ? { firstName: p.author.firstName, lastName: p.author.lastName } : null,
});

router.get('/posts', async (req, res) => {
  const [posts, saved] = await Promise.all([
    prisma.post.findMany({ where: { status: 'APPROVED' }, include: { org: true, author: true }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], take: 100 }),
    prisma.savedPost.findMany({ where: { userId: req.user.id } }),
  ]);
  const set = new Set(saved.map((s) => s.postId));
  res.json({ posts: posts.map((p) => postOut(p, set)) });
});

router.post('/posts/:id/save', async (req, res) => {
  const key = { userId_postId: { userId: req.user.id, postId: req.params.id } };
  const existing = await prisma.savedPost.findUnique({ where: key });
  if (existing) {
    await prisma.savedPost.delete({ where: key });
    return res.json({ saved: false });
  }
  if (!(await prisma.post.findUnique({ where: { id: req.params.id } }))) throw httpError(404, 'Objava ne postoji.');
  await prisma.savedPost.create({ data: { userId: req.user.id, postId: req.params.id } });
  res.json({ saved: true });
});

// ===== Objave osoblja (firma/fakultet i mentori) =====
const staff = requireRole('ORG', 'MENTOR');
const postBody = z.object({
  title: z.string().trim().min(3, 'Naslov je prekratak.').max(120),
  category: z.enum(['RADIONICA', 'PRAKSA', 'TAKMICENJE', 'KAMP', 'OTVORENA_VRATA']),
  description: z.string().trim().min(10, 'Opis je prekratak (najmanje 10 znakova).').max(2000),
  eventDate: z.string().trim().optional().nullable(),
  dateLabel: z.string().trim().max(60).optional().nullable(),
  place: z.string().trim().max(120).optional().nullable(),
  note: z.string().trim().max(120).optional().nullable(),
  applyUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .refine((u) => !u || /^https?:\/\//i.test(u), 'Link mora da počne sa http:// ili https://'),
  featured: z.boolean().optional(),
});

router.get('/staff/posts', staff, async (req, res) => {
  const posts = await prisma.post.findMany({ where: { orgId: req.user.orgId }, include: { org: true, author: true }, orderBy: { createdAt: 'desc' } });
  res.json({ posts: posts.map((p) => postOut(p)) });
});

router.post('/staff/posts', staff, async (req, res) => {
  const d = parse(postBody, req.body);
  const org = await prisma.organization.findUnique({ where: { id: req.user.orgId } });
  const date = d.eventDate ? new Date(d.eventDate) : null;
  if (date && Number.isNaN(date.getTime())) throw httpError(400, 'Datum nije ispravan.');
  const p = await prisma.post.create({
    data: {
      orgId: org.id,
      authorId: req.user.id,
      title: d.title,
      category: d.category,
      description: d.description,
      eventDate: date,
      dateLabel: d.dateLabel || null,
      place: d.place || null,
      note: d.note || null,
      applyUrl: d.applyUrl || null,
      featured: d.featured ?? false,
      status: org.postsNeedApproval ? 'PENDING' : 'APPROVED',
    },
    include: { org: true, author: true },
  });
  res.status(201).json({ post: postOut(p), pending: p.status === 'PENDING' });
});

router.delete('/staff/posts/:id', staff, async (req, res) => {
  const p = await prisma.post.findFirst({ where: { id: req.params.id, orgId: req.user.orgId } });
  if (!p) throw httpError(404, 'Objava ne postoji.');
  if (req.user.role === 'MENTOR' && p.authorId !== req.user.id) throw httpError(403, 'Možeš da obrišeš samo svoje objave.');
  await prisma.post.delete({ where: { id: p.id } });
  res.json({ ok: true });
});

// ===== Obaveštenja =====
router.get('/notifications', async (req, res) => {
  const list = await prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 30 });
  res.json({ notifications: list, unread: list.filter((n) => !n.read).length });
});

router.post('/notifications/read', async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user.id, read: false }, data: { read: true } });
  res.json({ ok: true });
});

export default router;
