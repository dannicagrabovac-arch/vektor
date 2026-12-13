# REST API

Osnova: `/api`. Odgovori su JSON, greške su `{ "error": "poruka", "details": ... }`.
Zaštićene rute traže `Authorization: Bearer <JWT>`.

| Prefiks | Uloga | Fajl |
|---|---|---|
| `/api/auth` | javno / prijavljen | `routes/auth.js` |
| `/api/admin` | `ADMIN` | `routes/admin.js` |
| `/api/org` | `ORG` | `routes/org.js` |
| `/api/mentor` | `MENTOR` | `routes/mentor.js` |
| `/api` | prijavljen (učenik i zajedničko) | `routes/student.js`, `routes/common.js` |

Ostalo: `GET /api/health` vraća `{ ok: true }`.

## Auth `/api/auth`

| Metoda | Putanja | Opis |
|---|---|---|
| POST | `/register` | Registracija učenika |
| POST | `/login` | Prijava (`email`, `password`, `role`) |
| POST | `/admin-login` | Admin ulaz šifrom (limit 10 / 15 min) |
| GET | `/me` | Trenutni korisnik |
| GET | `/invite/:token` | Podaci o pozivnici |
| POST | `/set-password` | Postavljanje lozinke iz pozivnice |
| PUT | `/profile` | Izmena profila |
| POST | `/change-password` | Promena lozinke |

## Učenik

| Metoda | Putanja | Opis |
|---|---|---|
| GET | `/trees` | Dostupna stabla |
| POST | `/trees/:id/join` | Ulazak u stablo (kod ako je potreban) |
| GET | `/trees/:id/map` | Mapa sa statusima tačaka |
| GET | `/me/summary` | XP, nivo, serija |
| GET | `/nodes/:id` | Tačka sa sadržajem, hintovima i XP-om |
| POST | `/nodes/:id/start` | Početak rada |
| PUT | `/nodes/:id/draft` | Nacrt rešenja |
| POST | `/nodes/:id/submit` | Predaja (ili izmena predaje na čekanju) |
| POST | `/nodes/:id/hints/:index` | Otvara hint |
| POST | `/nodes/:id/complete` | Završetak lekcije |
| POST | `/nodes/:id/quiz` | Provera kviza |
| POST | `/nodes/:id/questions` | Pitanje na tački |
| POST | `/questions/:id/report` | Prijava pitanja |
| GET | `/me/questions` | Moja pitanja |
| POST | `/submissions/:id/comments` | Komentar na predaju |
| GET | `/leaderboard` | Rang lista (`period`, `treeId`, `branchId`, `orgId`) |

## Zajedničko (prijavljen)

| Metoda | Putanja | Opis |
|---|---|---|
| POST | `/uploads` | Otpremanje fajla (do 20 MB) |
| GET | `/posts` | Prilike |
| POST | `/posts/:id/save` | Sačuvaj/ukloni objavu |
| GET/POST | `/staff/posts` | Objave osoblja |
| DELETE | `/staff/posts/:id` | Brisanje objave |
| GET | `/notifications` | Obaveštenja |
| POST | `/notifications/read` | Označi pročitano |

## Mentor `/api/mentor`

| Metoda | Putanja | Opis |
|---|---|---|
| GET | `/overview` | Rešenja, pitanja, istaknuti učenici |
| POST | `/submissions/:id/review` | `approve` ili `return` |
| POST | `/questions/:id/answer` | Odgovor na pitanje |
| POST/DELETE | `/talents`, `/talents/:studentId` | Talenti |
| POST | `/students/:id/message` | Poruka učeniku |
| GET | `/trees`, `/trees/:id/map` | Stabla i mapa za uređivanje |
| POST | `/nodes` | Kreiranje tačke |
| GET | `/nodes/:id` | Čitanje tačke |
| PUT | `/nodes/:id` | Izmena (202 ako čeka odobrenje) |
| PUT | `/nodes/:id/position` | Pomeranje tačke |
| DELETE | `/nodes/:id` | Brisanje (`?cascade=1` za tačku sa više izlaza), 202 ako čeka odobrenje |

## Organizacija `/api/org`

| Metoda | Putanja | Opis |
|---|---|---|
| GET | `/overview` | Pregled |
| PUT | `/profile` | Profil organizacije |
| POST/PUT/DELETE | `/mentors`, `/mentors/:id` | Upravljanje mentorima |
| POST | `/mentors/:id/invite` | Nova pozivnica |
| PUT | `/tree` | Podešavanja privatnog stabla |
| POST/DELETE | `/tree/branches`, `/tree/branches/:id` | Grane privatnog stabla |
| POST/PUT/DELETE | `/branches`, `/branches/:id` | Grane u opštem stablu |
| DELETE | `/talents/:id` | Uklanjanje talenta |

## Admin `/api/admin`

| Metoda | Putanja | Opis |
|---|---|---|
| GET | `/overview` | Statistika |
| GET/POST/PUT/DELETE | `/orgs`, `/orgs/:id` | Organizacije |
| POST | `/orgs/:id/invite` | Pozivnica |
| GET/DELETE | `/users`, `/users/:id` | Korisnici |
| GET/POST/PUT/DELETE | `/branches`, `/branches/:id` | Grane |
| GET | `/trees/:id/map` | Mapa opšteg stabla |
| GET/PUT/DELETE | `/nodes/:id` | Tačka |
| PUT | `/nodes/:id/position` | Pomeranje |
| GET | `/moderation` | Prijave, objave i zahtevi na čekanju |
| POST | `/moderation/question/:id` | Odluka o pitanju |
| POST | `/moderation/post/:id` | Odluka o objavi |
| POST | `/changes/:id` | `approve` ili `reject` zahteva za izmenu |
