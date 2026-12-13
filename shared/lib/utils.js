export const initials = (first = '', last = '') =>
  `${(first[0] || '').toUpperCase()}${(last[0] || '').toUpperCase()}` || '?';

export const fullName = (u) => (u ? `${u.firstName} ${u.lastName}`.trim() : '');

// stabilna boja avatara iz id-a (klase iz dizajna: '', p, g, n)
const AV = ['', 'p', 'g', 'n'];
export const avClass = (seed = '') => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AV[h % 3]; // bez 'n' (tamna) – ona je rezervisana za organizacije
};

export const fmtNum = (n) => Number(n || 0).toLocaleString('sr-RS');

const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];
export const fmtDate = (d) => {
  if (!d) return '';
  const x = new Date(d);
  return `${x.getDate()}. ${MONTHS[x.getMonth()]}`;
};

export const timeAgo = (d) => {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'upravo sada';
  if (s < 3600) return `pre ${Math.floor(s / 60)} min`;
  if (s < 86400) return `pre ${Math.floor(s / 3600)} h`;
  const days = Math.floor(s / 86400);
  if (days === 1) return 'juče';
  if (days < 30) return `pre ${days} dana`;
  return fmtDate(d);
};

// Na širim ekranima se skroluje samo sadržaj (.mainpad), a ne cela stranica.
export const scrollRoot = () => document.querySelector('.appshell > .mainpad') || window;
export const scrollMainTo = (top = 0) => {
  const el = scrollRoot();
  if (el === window) window.scrollTo(0, top);
  else el.scrollTop = top;
};

export const levelInfo = (xp = 0) => {
  // nivo L počinje na 75·L·(L−1) XP  (1:0, 2:150, 3:450, 4:900, 5:1500 …)
  let level = 1;
  while (xp >= 75 * (level + 1) * level) level++;
  const start = 75 * level * (level - 1);
  const next = 75 * (level + 1) * level;
  return { level, start, next, pct: Math.min(100, Math.round(((xp - start) / (next - start)) * 100)) };
};

export const CATEGORY_LABEL = {
  RADIONICA: 'Radionica',
  PRAKSA: 'Praksa',
  TAKMICENJE: 'Takmičenje',
  KAMP: 'Kamp',
  OTVORENA_VRATA: 'Otvorena vrata',
};

export function downloadCsv(filename, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Gde živi panel osoblja: fakulteti i firme imaju svaki svoju putanju na vrhu, mentor /mentor, admin /admin.
export const orgBase = (org) => (org?.type === 'FACULTY' ? '/fakultet' : '/firma');
export const staffHome = (u) => (u.role === 'ADMIN' ? '/admin/organizacije' : u.role === 'ORG' ? orgBase(u.org) : '/mentor');
