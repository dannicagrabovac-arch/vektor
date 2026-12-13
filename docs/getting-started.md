# Početak rada

## Preduslovi

- Node.js 20 ili noviji i npm
- Docker (za PostgreSQL) ili sopstvena PostgreSQL 16 instanca

## Instalacija

```bash
docker compose up -d                  # iz korena repozitorijuma; Postgres na 5433
cd server
cp .env.example .env
npm install
npx prisma db push                    # primenjuje šemu na bazu
(cd ../app && npm install)
(cd ../admin && npm install)
```

## Promenljive okruženja (`server/.env`)

| Promenljiva | Opis |
|---|---|
| `DATABASE_URL` | PostgreSQL konekcija (podrazumevano `localhost:5433`, korisnik/lozinka/baza `vektor`) |
| `JWT_SECRET` | Tajna za potpis tokena. **Obavezna u produkciji** (`NODE_ENV=production`) |
| `PORT` | Port servera (podrazumevano 3000) |
| `ADMIN_PASSWORD` | Šifra za ulaz admina. Admin ne postoji u bazi |
| `PUBLIC_URL` | Opciono: javni domen za linkove pozivnica |

## Skripte

| Gde | Komanda | Šta radi |
|---|---|---|
| `server` | `npm start` | Pokreće server |
| `server` | `npm run dev` | Server uz `nodemon` |
| `server` | `npm run build:web` | Gradi `app` i `admin` u `server/public` |
| `server` | `npm run db:push` | `prisma db push` |
| `server` | `npm run db:studio` | Prisma Studio |
| `server` | `npm run seed` | Demo podaci (samo razvoj) |
| `app`, `admin` | `npm run dev` | Vite dev server (5173, 5174) sa proxy-jem na `/api` |
| `app`, `admin` | `npm run build` | Produkcioni build |
| `app`, `admin` | `npm run lint` | oxlint |

## Dva načina rada

**Produkcija / jedan proces.** `npm run build:web`, pa `npm start`. Server služi sve na portu 3000.

**Razvoj.** Tri procesa: `server` (3000), `app` (5173), `admin` (5174). Vite prosleđuje `/api` i `/uploads` na server.
U razvoju su origin-i različiti, pa se osoblje prijavljuje posebno u panelu (token se čuva po aplikaciji).

## Prvi koraci

1. Otvori `/admin` i uđi šifrom iz `ADMIN_PASSWORD`.
2. Napravi organizaciju (firmu ili fakultet). Odgovor sadrži link `/postavi-lozinku/<token>`,
   a ispisuje se i u logu servera (mejl se ne šalje).
3. Organizacija postavlja lozinku, dodaje mentore (isti tok pozivnice) i grane.
4. Mentor dodaje tačke na stablo, a učenici se registruju na `/registracija`.

## Napomene

- `prisma db push` se koristi umesto migracija. Za produkciju razmisli o `prisma migrate`.
- Otpremljeni fajlovi idu u `server/uploads/` (van gita).
- Build izlaz `server/public/` je u `.gitignore`.
