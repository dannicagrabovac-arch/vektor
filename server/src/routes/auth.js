import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db.js';
import { signToken, requireAuth } from '../auth.js';
import { httpError, parse, publicUser, levelInfo } from '../util.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Previše pokušaja. Pokušaj ponovo za nekoliko minuta.' },
});

const password = z
  .string({ error: 'Lozinka je obavezna.' })
  .min(8, 'Lozinka mora imati najmanje 8 znakova.')
  .max(100)
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), 'Lozinka mora imati slova i bar jedan broj.');
const email = z.string().trim().toLowerCase().pipe(z.email('Unesi ispravan email.'));

async function userPayload(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { org: true, student: true } });
  const extra = {};
  if (user.student) {
    extra.profile = {
      school: user.student.school,
      grade: user.student.grade,
      city: user.student.city,
      shareContact: user.student.shareContact,
      streak: user.student.streak,
      ...levelInfo(user.student.xp),
    };
  }
  return publicUser(user, extra);
}

router.post('/register', limiter, async (req, res) => {
  const d = parse(
    z.object({
      firstName: z.string().trim().min(1, 'Unesi ime.').max(60),
      lastName: z.string().trim().min(1, 'Unesi prezime.').max(60),
      email,
      password,
      school: z.string().trim().max(120).optional(),
      grade: z.string().trim().max(60).optional(),
      city: z.string().trim().max(60).optional(),
      phone: z.string().trim().max(30).optional(),
      interests: z.array(z.string().max(40)).max(20).default([]),
      shareContact: z.boolean().default(false),
      acceptTerms: z.literal(true, { error: 'Moraš da prihvatiš uslove korišćenja.' }),
    }),
    req.body,
  );
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw httpError(409, 'Nalog sa ovim emailom već postoji.');
  const general = await prisma.tree.findFirst({ where: { kind: 'GENERAL' } });
  const user = await prisma.user.create({
    data: {
      email: d.email,
      passwordHash: await bcrypt.hash(d.password, 10),
      firstName: d.firstName,
      lastName: d.lastName,
      role: 'STUDENT',
      student: {
        create: { school: d.school, grade: d.grade, city: d.city, phone: d.phone || null, interests: d.interests, shareContact: d.shareContact },
      },
      memberships: general ? { create: { treeId: general.id } } : undefined,
    },
  });
  res.status(201).json({ token: signToken(user), user: await userPayload(user.id) });
});

router.post('/login', limiter, async (req, res) => {
  const d = parse(z.object({ email, password: z.string().min(1, 'Unesi lozinku.') }), req.body);
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  const bad = httpError(401, 'Pogrešan email ili lozinka.');
  if (!user) throw bad;
  if (!user.passwordHash) throw httpError(403, 'Nalog još nema lozinku. Otvori link iz pozivnice da je postaviš.');
  if (!(await bcrypt.compare(d.password, user.passwordHash))) throw bad;
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  res.json({ token: signToken(user), user: await userPayload(user.id) });
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await userPayload(req.user.id) });
});

// ===== Pozivnice (firma/fakultet/mentor postavljaju lozinku preko linka) =====
router.get('/invite/:token', async (req, res) => {
  const u = await prisma.user.findUnique({ where: { inviteToken: req.params.token }, include: { org: true } });
  if (!u || !u.inviteExpires || u.inviteExpires < new Date()) throw httpError(404, 'Pozivnica nije važeća ili je istekla.');
  res.json({ firstName: u.firstName, lastName: u.lastName, email: u.email, role: u.role, org: u.org?.name || null });
});

router.post('/set-password', limiter, async (req, res) => {
  const d = parse(z.object({ token: z.string().min(10), password }), req.body);
  const u = await prisma.user.findUnique({ where: { inviteToken: d.token } });
  if (!u || !u.inviteExpires || u.inviteExpires < new Date()) throw httpError(404, 'Pozivnica nije važeća ili je istekla.');
  const user = await prisma.user.update({
    where: { id: u.id },
    data: { passwordHash: await bcrypt.hash(d.password, 10), status: 'ACTIVE', inviteToken: null, inviteExpires: null },
  });
  if (user.role === 'ORG' && user.orgId) await prisma.organization.update({ where: { id: user.orgId }, data: { status: 'ACTIVE' } });
  res.json({ token: signToken(user), user: await userPayload(user.id) });
});

router.post('/change-password', requireAuth, async (req, res) => {
  const d = parse(z.object({ current: z.string().min(1), password }), req.body);
  if (!req.user.passwordHash || !(await bcrypt.compare(d.current, req.user.passwordHash))) throw httpError(400, 'Trenutna lozinka nije tačna.');
  await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: await bcrypt.hash(d.password, 10) } });
  res.json({ ok: true });
});

export default router;
