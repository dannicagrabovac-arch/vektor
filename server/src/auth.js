import jwt from 'jsonwebtoken';
import { prisma } from './db.js';
import { httpError } from './util.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret-promeni-u-produkciji';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET mora biti podešen u produkciji.');
}

export const signToken = (user) => jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: '7d' });

export async function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(httpError(401, 'Potrebna je prijava.'));
  let payload;
  try {
    payload = jwt.verify(token, SECRET);
  } catch {
    return next(httpError(401, 'Sesija je istekla. Prijavi se ponovo.'));
  }
  const user = await prisma.user.findUnique({ where: { id: payload.sub }, include: { org: true } });
  if (!user || user.status !== 'ACTIVE') return next(httpError(401, 'Nalog nije aktivan.'));
  req.user = user;
  next();
}

export const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user.role) ? next() : next(httpError(403, 'Nemaš dozvolu za ovu akciju.'));
