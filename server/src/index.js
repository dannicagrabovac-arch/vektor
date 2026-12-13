import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { HttpError } from './util.js';
import { requireAuth, requireRole } from './auth.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import orgRoutes from './routes/org.js';
import mentorRoutes from './routes/mentor.js';
import studentRoutes from './routes/student.js';
import commonRoutes from './routes/common.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const PORT = process.env.PORT || 3000;

const app = express();
app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: null,
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/admin', requireAuth, requireRole('ADMIN'), adminRoutes);
app.use('/api/org', requireAuth, requireRole('ORG'), orgRoutes);
app.use('/api/mentor', requireAuth, requireRole('MENTOR'), mentorRoutes);
app.use('/api', requireAuth, commonRoutes, studentRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Nepoznata ruta.' }));

// ===== Statički fajlovi: otpremljeno + build obe aplikacije =====
const uploads = process.env.VERCEL ? '/tmp/uploads' : path.join(root, 'uploads');
fs.mkdirSync(uploads, { recursive: true });
app.use('/uploads', express.static(uploads, { index: false, setHeaders: (r) => r.setHeader('X-Content-Type-Options', 'nosniff') }));

const adminDist = path.join(root, 'public', 'admin');
const appDist = path.join(root, 'public', 'app');
if (fs.existsSync(adminDist)) {
  // panel (admin, firma, fakultet, mentor) – fajlovi su pod /admin/assets, a stranice su na vrhu: /admin, /firma, /fakultet, /mentor
  app.use('/admin/assets', express.static(path.join(adminDist, 'assets')), (_req, res) => res.status(404).end());
  app.use('/admin', express.static(adminDist, { index: false })); // logo.svg i ostali javni fajlovi
  app.get(/^\/(admin|firma|fakultet|mentor|postavi-lozinku)(\/.*)?$/, (_req, res) => res.sendFile(path.join(adminDist, 'index.html')));
}
if (fs.existsSync(appDist)) {
  app.use(express.static(appDist));
  app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(appDist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err?.code === 'P2002') return res.status(409).json({ error: 'Taj podatak već postoji.' });
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Fajl je prevelik (najviše 20 MB).' });
  console.error(err);
  res.status(500).json({ error: 'Došlo je do greške na serveru.' });
});

if (!process.env.VERCEL) app.listen(PORT, () => console.log(`Vektor server: http://localhost:${PORT}`));

export default app;
