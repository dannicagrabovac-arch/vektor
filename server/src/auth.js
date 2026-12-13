import jwt from 'jsonwebtoken';
import { prisma } from './db.js';
import { httpError } from './util.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret-promeni-u-produkciji';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET mora biti podešen u produkciji.');
}

export const signToken = (user) => jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: '7d' });

// Admin nema nalog u bazi: ko ima ovaj token (dobija se samo uz ADMIN_PASSWORD) može sve admin funkcije, 2 sata.
export const ADMIN_TOKEN_TTL = '2h';
export const signAdminToken = () => jwt.sign({ sub: 'admin', role: 'ADMIN', admin: true }, SECRET, { expiresIn: ADMIN_TOKEN_TTL });
export const ADMIN_USER = Object.freeze({ id: 'admin', email: '', firstName: 'Administrator', lastName: '', role: 'ADMIN', status: 'ACTIVE', org: null, virtual: true });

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
  if (payload.admin === true && payload.role === 'ADMIN') {
    req.user = ADMIN_USER;
    return next();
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
