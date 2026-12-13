# Arhitektura

## Pregled

Monorepo sa tri paketa i jednim serverom:

| Paket | Uloga |
|---|---|
| `server/` | Express 5 API + statički servis build-ova, Prisma/PostgreSQL |
| `app/` | React SPA za učenike, služi se na `/` |
| `admin/` | React SPA za admina, firme/fakultete i mentore (`/admin`, `/firma`, `/fakultet`, `/mentor`) |
| `shared/` | Zajednički UI, stilovi, API klijent (importuje se kao `@shared`) |

```mermaid
flowchart TB
  subgraph Browser
    A[app SPA]
    B[admin SPA]
  end
  subgraph Server
    direction TB
    H[helmet + cors + json]
    AR["/api/auth"]
    ADM["/api/admin"]
    ORG["/api/org"]
    MEN["/api/mentor"]
    STU["/api (student + common)"]
    U["util.js: statusi, XP, raspored"]
    H --> AR & ADM & ORG & MEN & STU
    ADM & ORG & MEN & STU --> U
  end
  A & B --> H
  U --> P[(Prisma / PostgreSQL)]
```

## Slojevi na serveru

- **`index.js`**: bezbednosna zaglavlja, montiranje ruta po ulozi, statički fajlovi i globalni error handler.
- **`auth.js`**: JWT (`signToken`, `signAdminToken`), `requireAuth`, `requireRole`.
- **`routes/*.js`**: po jedan ruter za ulogu. Svaka ruta validira ulaz zod šemom (`parse`) i baca `httpError`.
- **`util.js`**: poslovna logika koja se deli: `computeStatuses`, `levelInfo`, `xpAfterHints`, `placeNewNode`,
  `placeBranchNode`, `ensureOrgBranch`, `awardXp`, kreiranje stabala.
- **`db.js`**: jedinstveni `PrismaClient`.

### Rukovanje greškama

Ruta baca `HttpError(status, poruka, detalji?)`. Globalni handler vraća `{ error, details }`. Prisma greška `P2002`
(duplikat) postaje 409, prevelik upload 413, ostalo 500.

## Frontend

Obe aplikacije dele `@shared` (alias u `vite.config.js`):
`lib/api.js` (fetch + token), `lib/auth.jsx` (kontekst korisnika), `lib/theme.jsx`, `lib/toast.jsx`,
`components/*` (Sidebar/Shell, Feed, Markdown, Icon...), `styles/vektor.css`.

Detalji u [frontend.md](frontend.md).

## Ključne arhitekturne odluke

| Odluka | Razlog |
|---|---|
| Admin bez naloga u bazi | Nema podataka koje treba štititi ni resetovati; pristup je samo šifrom iz okruženja |
| Dve SPA aplikacije | Učenik i osoblje imaju potpuno različite interfejse i ne treba da dele bundle |
| Jedan server za sve | Jednostavno pokretanje i bez CORS problema u produkciji |
| Status tačaka se računa, ne čuva | Izvodi se iz `Progress` i poslednje predaje, pa nema neusklađenosti |
| Odobrenje izmena kao `ChangeRequest` | Mentor menja opšte stablo samo uz saglasnost admina kada organizacija to traži |
| Prisma `db push` | Brz razvoj bez istorije migracija u ranoj fazi |

## Tok predaje zadatka

```mermaid
sequenceDiagram
  actor Uc as Učenik
  actor Me as Mentor
  participant API
  participant DB
  Uc->>API: POST /nodes/:id/start
  Uc->>API: POST /nodes/:id/hints/:index (opciono, košta XP)
  Uc->>API: POST /nodes/:id/submit
  API->>DB: Submission PENDING, status tačke "wait"
  Me->>API: GET /mentor/overview
  Me->>API: POST /submissions/:id/review
  alt odobreno
    API->>DB: Submission APPROVED, Progress DONE, awardXp(xp − cena hintova)
    API-->>Uc: obaveštenje
  else vraćeno
    API->>DB: Submission RETURNED (status "wrong")
    API-->>Uc: obaveštenje + komentar
  end
```

## Tok izmene tačke uz odobrenje

```mermaid
flowchart LR
  M[Mentor menja/briše tačku na opštem stablu] --> Q{treeNeedsApproval?}
  Q -- ne --> D[Primeni odmah]
  Q -- da --> R[ChangeRequest PENDING]
  R --> AD[Admin: Moderacija ili stablo]
  AD -- odobri --> D
  AD -- odbij --> X[REJECTED + obaveštenje mentoru]
```
