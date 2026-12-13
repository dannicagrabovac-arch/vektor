import crypto from 'node:crypto';
import { prisma } from './db.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
export const httpError = (status, message, details) => new HttpError(status, message, details);

// zod parsiranje sa srpskom porukom
export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  const field = issue.path.join('.');
  throw httpError(400, issue.message && !issue.message.startsWith('Invalid') ? issue.message : `Neispravan unos${field ? ` (${field})` : ''}.`, r.error.issues);
}

export const newToken = () => crypto.randomBytes(24).toString('hex');

// nivo L počinje na 75·L·(L−1) XP: 1:0, 2:150, 3:450, 4:900, 5:1500 …
export function levelInfo(xp = 0) {
  let level = 1;
  while (xp >= 75 * (level + 1) * level) level++;
  const start = 75 * level * (level - 1);
  const next = 75 * (level + 1) * level;
  return { level, xp, start, next, pct: Math.min(100, Math.round(((xp - start) / (next - start)) * 100)) };
}

export const MIN_LEVEL_TO_ASK = 3;

export function publicUser(u, extra = {}) {
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    role: u.role,
    status: u.status,
    avatarUrl: u.avatarUrl || null,
    bio: u.bio || null,
    org: u.org ? { id: u.org.id, name: u.org.name, type: u.org.type, logoUrl: u.org.logoUrl || null, city: u.org.city, website: u.org.website, description: u.org.description } : null,
    ...extra,
  };
}

// ===== Statusi čvorova na stablu za jednog učenika =====
// done  – završeno; cur – u toku; open – mogući sledeći korak; lock – zaključano (ne prikazuje se)
export function computeStatuses(nodes, progress) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const prog = new Map(progress.map((p) => [p.nodeId, p]));
  const status = new Map();

  // najskorije započeta tačka koja nije završena = "cur"
  let curId = null;
  let curTime = 0;
  for (const p of progress) {
    if (p.status === 'IN_PROGRESS' && byId.has(p.nodeId)) {
      const t = new Date(p.updatedAt).getTime();
      if (t >= curTime) {
        curTime = t;
        curId = p.nodeId;
      }
    }
  }

  const resolve = (n, guard = 0) => {
    if (status.has(n.id)) return status.get(n.id);
    if (guard > 200) return 'lock';
    let s;
    const p = prog.get(n.id);
    if (n.type === 'START') s = 'done';
    else if (n.type !== 'GOAL' && p?.status === 'DONE') s = 'done';
    else {
      const parent = n.parentId ? byId.get(n.parentId) : null;
      const ps = parent ? resolve(parent, guard + 1) : 'done';
      const parentOk = ps === 'done' || (parent && parent.required === false && (ps === 'open' || ps === 'cur'));
      if (n.id === curId && n.type !== 'GOAL') s = 'cur';
      else s = parentOk ? 'open' : 'lock';
    }
    status.set(n.id, s);
    return s;
  };
  nodes.forEach((n) => resolve(n));
  return { status, curId };
}

// ===== Pozicija nove tačke na mapi (0..1000 x 0..700) =====
export function placeNewNode(allNodes, after, next) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let x;
  let y;
  if (after && next) {
    x = (after.x + next.x) / 2;
    y = (after.y + next.y) / 2;
  } else if (after) {
    const parent = allNodes.find((n) => n.id === after.parentId);
    let dx = parent ? after.x - parent.x : after.x - 500;
    let dy = parent ? after.y - parent.y : after.y - 350;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    x = after.x + dx * 110;
    y = after.y + dy * 110;
  } else {
    x = 500;
    y = 350;
  }
  x = clamp(x, 50, 950);
  y = clamp(y, 50, 650);
  // izbegni preklapanje sa postojećim tačkama
  for (let i = 0; i < 12; i++) {
    const hit = allNodes.find((n) => Math.hypot(n.x - x, n.y - y) < 60);
    if (!hit) break;
    const ang = (i % 2 === 0 ? 1 : -1) * (Math.PI / 3) * (1 + Math.floor(i / 2) * 0.5);
    const base = after ? Math.atan2(y - after.y, x - after.x) : 0;
    x = clamp((after ? after.x : 500) + Math.cos(base + ang) * (110 + i * 6), 50, 950);
    y = clamp((after ? after.y : 350) + Math.sin(base + ang) * (110 + i * 6), 50, 650);
  }
  return { x: Math.round(x), y: Math.round(y) };
}

export function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

// aktivnost učenika: streak (uzastopni dani) i XP
export async function awardXp(tx, userId, xp) {
  const today = startOfDay();
  const p = await tx.studentProfile.findUnique({ where: { userId } });
  if (!p) return;
  let streak = p.streak;
  const last = p.lastActiveOn ? startOfDay(p.lastActiveOn) : null;
  if (!last) streak = 1;
  else {
    const diff = Math.round((today - last) / 86400000);
    if (diff === 1) streak += 1;
    else if (diff > 1) streak = 1;
  }
  await tx.studentProfile.update({ where: { userId }, data: { xp: { increment: xp }, streak, lastActiveOn: today } });
}

// Svako stablo ima početnu tačku (Start). Stablo se pravi samo kada zatreba, nikakvi demo podaci se ne dodaju.
export async function createTree(data, client = prisma) {
  const tree = await client.tree.create({ data });
  await client.node.create({ data: { treeId: tree.id, type: 'START', title: 'Start', x: 500, y: 350 } });
  return tree;
}

// Opšte stablo je jedno za sve; ako ne postoji (prazna baza), pravi se prazno.
let creatingGeneral = null; // da paralelni zahtevi ne naprave dva opšta stabla
export async function getGeneralTree(client = prisma) {
  const existing = await client.tree.findFirst({ where: { kind: 'GENERAL' } });
  if (existing) return existing;
  if (!creatingGeneral) {
    creatingGeneral = createTree({ name: 'Opšte stablo', kind: 'GENERAL', description: 'Zajedničko stablo za sve učenike.' }).finally(() => {
      creatingGeneral = null;
    });
  }
  return creatingGeneral;
}

// Link za postavljanje lozinke (nema slanja mejlova – link se vraća adminu/firmi i ispisuje u konzoli).
export function inviteData() {
  return { inviteToken: newToken(), inviteExpires: new Date(Date.now() + 7 * 86400000) };
}
export function inviteUrl(token) {
  // adresa servera se uvek gradi od PORT-a iz .env (PUBLIC_URL je samo za pravi domen u produkciji)
  const base = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');
  return `${base}/postavi-lozinku/${token}`;
}
