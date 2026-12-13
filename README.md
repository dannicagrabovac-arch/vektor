# Vektor

Platforma za učenje preko grananog stabla znanja. Učenik, mentor, firma/fakultet i admin.

- `server/` Express + Prisma (PostgreSQL), služi i build-ove aplikacija
- `app/` React aplikacija za učenike (`/`)
- `admin/` React panel. Rute: `/admin` (admin, ulaz sa šifrom), `/fakultet` i `/firma` (nalozi organizacija), `/mentor`. Obična prijava je na početnoj (`/prijava`)
- `shared/` zajednički stilovi, komponente i lib (alias `@shared`)

## Pokretanje

```bash
docker compose up -d                 # Postgres na portu 5433
cd server && cp .env.example .env    # po potrebi izmeni JWT_SECRET
npm install && npx prisma db push && npm run seed
npm run build:web                    # gradi app i admin u server/public
npm start                            # http://localhost:3000  (admin: /admin)
```

Razvoj: `npm run dev` u `server/`, `npm run dev` u `app/` (5173) i `admin/` (5174).
U dev režimu su origin-i različiti, pa se osoblje prijavljuje posebno na admin panelu.

## Demo nalozi (lozinka `vektor123`)

| Uloga | Email |
|---|---|
| Firma | kontakt@volta.primer |
| Mentor | jelena.m@volta.primer |
| Učenik | ana.n@primer.rs |

**Admin panel** ima posebnu stranicu za ulaz: `/admin`. Prijavljuje se samo šifrom koja je u `server/.env` kao `ADMIN_PASSWORD` . Admin nema nalog u bazi: šifra daje JWT koji važi 2 sata i otvara sve admin funkcije.

Pozivnice nemaju slanje mejla: link `http://localhost:<PORT>/postavi-lozinku/<token>` (PORT iz `server/.env`) se vraća u odgovoru i ispisuje u logu servera.
