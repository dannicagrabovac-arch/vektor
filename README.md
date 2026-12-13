<p align="center">
  <img src="docs/logo.svg" alt="Vektor" height="72" />
</p>

<h1 align="center">Vektor</h1>

<p align="center">
  Platforma koja mladima pomaže da otkriju čime žele da se bave, kroz grananu mapu lekcija i zadataka,<br/>
  a firmama i fakultetima da pronađu talente.
</p>

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-ESM-339933?logo=nodedotjs&logoColor=white" />
  <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Docker" src="https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white" />
</p>

---

## Sadržaj

- [Problem i ideja](#problem-i-ideja)
- [Uloge](#uloge)
- [Ključne funkcionalnosti](#ključne-funkcionalnosti)
- [Arhitektura](#arhitektura)
- [Tehnologije](#tehnologije)
- [Model podataka](#model-podataka)
- [Kako radi napredovanje](#kako-radi-napredovanje)
- [Struktura repozitorijuma](#struktura-repozitorijuma)
- [Pokretanje](#pokretanje)
- [Bezbednost](#bezbednost)
- [Dokumentacija](#dokumentacija)

## Problem i ideja

Mnogi srednjoškolci i studenti nemaju predstavu čime žele da se bave niti koji fakultet da upišu. Vektor taj problem rešava
tako što učenik **sam bira zadatke** i kroz njih postepeno vidi šta mu najbolje ide. Stablo znanja se grana ka različitim
nišama (npr. *mikrokontroleri → ESP32 / Arduino / Raspberry Pi*), a firme i fakulteti koji ga popunjavaju vide ko napreduje
i mogu da pozovu najbolje.

## Uloge

| Uloga | Ulaz | Šta radi |
|---|---|---|
| **Učenik** | `/` (samostalna registracija) | Prolazi stablo, rešava zadatke, skuplja XP, postavlja pitanja, prati rang listu i prilike |
| **Mentor** | `/mentor` | Pravi i uređuje lekcije i zadatke, pregleda rešenja, odgovara na pitanja, beleži talente |
| **Firma / Fakultet** | `/firma`, `/fakultet` | Upravlja mentorima, svojom granom i privatnim stablom, objavljuje vesti |
| **Admin** | `/admin` (samo šifra) | Upravlja organizacijama, opštim stablom, moderacijom i zahtevima za izmene |

## Ključne funkcionalnosti

- **Granato stablo znanja**: svaka tačka može imati više naslednika; mapa sa zoom-om i pomeranjem, tačke se mogu prevlačiti.
- **Opšte i privatno stablo**: jedno zajedničko stablo za sve, plus privatno stablo organizacije (otvoreno svima ili uz pozivni kod).
- **Automatska grana organizacije**: svaka firma/fakultet dobija svoju glavnu granu u opštem stablu, a mentori dodaju tačke samo na njoj.
- **Lekcije i zadaci**: zadatak se predaje kao kod, tekst ili fajl; mentor ga **pregleda** (čeka se → tačno / netačno), XP se dodeljuje tek posle odobrenja.
- **Hintovi sa cenom**: svaki hint košta XP; zadatak nikada ne nosi negativne poene, a zbir cena mora da ostavi bar 1 XP.
- **Nivoi, XP i rang lista**: kroz sve vreme, mesec i nedelju, po grani i organizaciji.
- **Pitanja na tačkama**: učenik od 3. nivoa može da pita, mentor odgovara, admin moderira prijave.
- **Prilike (opportunities corner)**: vesti o radionicama, praksama, takmičenjima i kampovima, uz opcioni odobrenje admina.
- **Talenti**: mentor beleži istaknute učenike (poštuje se njihova saglasnost za deljenje kontakta).
- **Tok odobravanja izmena**: organizacija može da traži da admin odobri svaku izmenu i brisanje na opštem stablu; admin odlučuje u Moderaciji ili direktno sa stabla.
- **Svetla i tamna tema**, responzivan dizajn, obaveštenja unutar aplikacije.

## Arhitektura

Jedan Express server izlaže REST API i služi obe frontend aplikacije kao statičke fajlove. Tako se u produkciji pokreće samo
jedan proces uz PostgreSQL.

```mermaid
flowchart LR
  subgraph Klijenti
    S["Aplikacija za učenike<br/>(React, /)"]
    P["Panel osoblja<br/>(React, /admin /firma /fakultet /mentor)"]
  end
  subgraph Server["Express 5 server (Node.js)"]
    MW["helmet · cors · rate limit · JWT"]
    R["REST rute /api/*"]
    ST["Statički fajlovi + /uploads"]
    MW --> R
  end
  DB[("PostgreSQL 16")]
  PR["Prisma ORM"]

  S -- "HTTPS / JSON" --> MW
  P -- "HTTPS / JSON" --> MW
  R --> PR --> DB
  ST -. "build obe aplikacije" .-> S
  ST -. "build panela" .-> P
```

### Ruting i kontrola pristupa

```mermaid
flowchart TB
  REQ[Zahtev /api/...] --> AUTH{requireAuth<br/>JWT validan?}
  AUTH -- ne --> E401[401]
  AUTH -- da --> ROLE{Uloga}
  ROLE -- ADMIN --> A["/api/admin"]
  ROLE -- ORG --> O["/api/org"]
  ROLE -- MENTOR --> M["/api/mentor"]
  ROLE -- STUDENT --> ST["/api (student + common)"]
  A -.-> C["/api/auth i deljene rute<br/>(posts, notifications, uploads)"]
  O -.-> C
  M -.-> C
  ST -.-> C
```

### Tok prijave

```mermaid
sequenceDiagram
  actor U as Korisnik
  participant F as Frontend
  participant API as Express API
  participant DB as PostgreSQL

  alt Učenik / Mentor / Organizacija
    U->>F: email + lozinka
    F->>API: POST /api/auth/login
    API->>DB: korisnik + bcrypt provera
    API-->>F: JWT (7 dana)
  else Admin
    U->>F: šifra
    F->>API: POST /api/auth/admin-login
    API->>API: poređenje sa ADMIN_PASSWORD (bez baze)
    API-->>F: JWT (2 sata)
  end
  F->>API: zahtevi sa Authorization: Bearer
```

## Tehnologije

| Sloj | Tehnologija | Zašto |
|---|---|---|
| Server | **Node.js (ESM)**, **Express 5** | Jednostavan, brz REST API |
| Baza | **PostgreSQL 16** | Relacioni model, nizovi i JSON polja |
| ORM | **Prisma 6** | Tipizovan pristup, šema kao izvor istine |
| Validacija | **zod 4** | Provera svih ulaza na serveru |
| Autentikacija | **JWT** (`jsonwebtoken`), **bcryptjs** | Bez sesija na serveru |
| Bezbednost | **helmet** (CSP), **express-rate-limit**, **cors** | Zaglavlja i zaštita od brute-force napada |
| Upload | **multer** | Otpremanje fajlova (do 20 MB) |
| Frontend | **React 19**, **react-router-dom 7** | Dve odvojene SPA aplikacije |
| Build | **Vite 8** | Brz razvoj i produkcioni build |
| Lint | **oxlint** | Brza statička analiza |
| Infrastruktura | **Docker Compose** | Lokalni PostgreSQL |

## Model podataka

```mermaid
erDiagram
  Organization ||--o{ User : "zaposleni (ORG, MENTOR)"
  Organization ||--o| Tree : "privatno stablo"
  Organization ||--o{ Branch : "glavna grana"
  Organization ||--o{ Post : objavljuje
  Organization ||--o{ Talent : beleži
  Organization ||--o{ ChangeRequest : traži
  User ||--o| StudentProfile : "učenik"
  User ||--o{ MentorBranch : "mentor na grani"
  User ||--o{ TreeMembership : "član stabla"
  Tree ||--o{ Branch : sadrži
  Tree ||--o{ Node : sadrži
  Branch ||--o{ Node : grupiše
  Branch ||--o{ Branch : podgrane
  Node ||--o{ Node : "sledeće tačke (parentId)"
  Node ||--o{ Progress : "napredak"
  Node ||--o{ Submission : "rešenja"
  Node ||--o{ Question : "pitanja"
  Submission ||--o{ Comment : komentari
  User ||--o{ Progress : ima
  User ||--o{ Submission : predaje
  Post ||--o{ SavedPost : "sačuvano"
```

Pun opis polja i pravila: [docs/database.md](docs/database.md).

## Kako radi napredovanje

Svaka tačka za učenika ima jedan od statusa: `lock` (zaključana), `open` (otvorena), `cur` (u radu),
`wait` (rešenje čeka pregled), `wrong` (vraćeno) ili `done` (završeno). Tačka otvara svoje naslednike kada je
završena ili kada je njeno rešenje predato.

```mermaid
stateDiagram-v2
  [*] --> lock
  lock --> open: prethodna tačka prođena
  open --> cur: učenik počinje
  cur --> wait: predaja zadatka
  cur --> done: lekcija završena
  wait --> done: mentor odobri (XP)
  wait --> wrong: mentor vrati
  wrong --> wait: ponovna predaja
  done --> [*]
```

XP se dodeljuje **samo posle odobrenja mentora**, umanjen za cenu otvorenih hintova. Nivoi rastu kvadratno:
nivo `n+1` počinje na `75·n·(n+1)` XP.

## Struktura repozitorijuma

```text
vektor/
├── server/            Express API, Prisma šema, seed, build skripta
│   ├── src/routes/    auth · admin · org · mentor · student · common
│   ├── src/util.js    statusi tačaka, XP, raspored tačaka na mapi
│   └── prisma/        schema.prisma, seed.js, data/trees.json
├── app/               React aplikacija za učenike (Vite)
├── admin/             React panel: admin, firma/fakultet, mentor (Vite)
├── shared/            zajednički UI, stilovi i lib (alias @shared)
├── docs/              dokumentacija za developere
├── Vektor/            plan projekta, logo i dizajn prototipi
└── docker-compose.yml PostgreSQL za razvoj
```

## Pokretanje

Potrebno: **Node.js 20+**, **Docker** (ili sopstveni PostgreSQL).

```bash
docker compose up -d                    # PostgreSQL na portu 5433

cd server
cp .env.example .env                    # postavi JWT_SECRET i ADMIN_PASSWORD
npm install
npx prisma db push                      # kreira tabele
npm run build:web                       # gradi obe aplikacije u server/public
npm start                               # http://localhost:3000
```

| Adresa | Sadržaj |
|---|---|
| `http://localhost:3000/` | aplikacija za učenike |
| `http://localhost:3000/admin` | admin (ulaz šifrom iz `ADMIN_PASSWORD`) |
| `http://localhost:3000/firma`, `/fakultet`, `/mentor` | paneli osoblja |

**Razvojni režim** (zasebno, sa HMR): `npm run dev` u `server/`, `app/` (port 5173) i `admin/` (port 5174).
Opciono `npm run seed` upisuje demo podatke (**samo za razvoj**, briše se ručno).

Detalji: [docs/getting-started.md](docs/getting-started.md).

## Bezbednost

- Admin nema nalog u bazi: ulazi isključivo šifrom iz `.env`, a token važi 2 sata; pokušaji su ograničeni rate limiterom.
- Lozinke su heširane (`bcryptjs`), tokeni potpisani `JWT_SECRET`-om (obavezan u produkciji).
- Stroga CSP zaglavlja (`helmet`), ulazi se proveravaju `zod` šemama, upload je ograničen na 20 MB.
- Pozivnice za mentore i organizacije koriste jednokratne tokene sa rokom važenja.

Više: [docs/security.md](docs/security.md).

## Dokumentacija

| Dokument | Sadržaj |
|---|---|
| [docs/getting-started.md](docs/getting-started.md) | Instalacija, okruženje, skripte |
| [docs/architecture.md](docs/architecture.md) | Slojevi, tokovi podataka, odluke |
| [docs/database.md](docs/database.md) | Tabele, enumi, relacije |
| [docs/api.md](docs/api.md) | Pregled svih REST ruta |
| [docs/domain.md](docs/domain.md) | Stablo, statusi, XP, hintovi, odobravanja |
| [docs/frontend.md](docs/frontend.md) | Aplikacije, rute, deljeni kod, stilovi |
| [docs/security.md](docs/security.md) | Autentikacija, autorizacija, zaštite |
| [docs/load-testing.md](docs/load-testing.md) | Test opterećenja (Apache Benchmark), rezultati i skaliranje |
| [docs/contributing.md](docs/contributing.md) | Konvencije i tok rada |
