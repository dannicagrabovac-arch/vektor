# Bezbednost

## Autentikacija

- **Korisnici** (učenik, mentor, organizacija): email + lozinka, `bcryptjs`. Token važi 7 dana.
- **Admin**: nema naloga u bazi. `POST /api/auth/admin-login` poredi šifru sa `ADMIN_PASSWORD` (poređenje preko SHA-256 digest-a),
  vraća token od 2 sata. Ograničenje: 10 pokušaja / 15 min.
- Ostali auth pokušaji: 60 / 15 min (`express-rate-limit`).
- `JWT_SECRET` je obavezan kada je `NODE_ENV=production`; server se inače ne pokreće.
- Pozivnice: jednokratni token (`newToken`) sa rokom važenja, postavljanje lozinke preko `/postavi-lozinku/:token`.

## Autorizacija

- `requireAuth` proverava token i da li je nalog `ACTIVE`.
- `requireRole` ograničava prefikse (`/api/admin`, `/api/org`, `/api/mentor`).
- Mentor menja samo tačke svoje organizacije, a organizacija traži odobrenje admina za izmene na opštem stablu kada je to uključeno.
- Kontakt učenika je vidljiv mentoru samo uz `shareContact`.

## Zaštite

- `helmet` sa strogim CSP-om: samo `self` (uz Google Fonts), bez inline skripti, `frameAncestors: none`.
- Svi ulazi se validiraju zod šemama; telo zahteva je ograničeno na 1 MB.
- Upload: `multer`, do 20 MB, jedan fajl; statički servis šalje `X-Content-Type-Options: nosniff`.
- Prisma parametrizuje upite (nema ručnog SQL-a).

## Preporuke za produkciju

- Postavi jak `JWT_SECRET` i `ADMIN_PASSWORD`, `PUBLIC_URL` i pokreni iza HTTPS reverse proxy-ja (`trust proxy` je podešen).
- Uvedi `prisma migrate` umesto `db push` i redovne bekape baze.
- Razmotri slanje pozivnica mejlom (sada se link vraća u odgovoru i ispisuje u logu).
- Ne koristi `npm run seed` na produkcionoj bazi.
