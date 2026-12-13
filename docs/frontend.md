# Frontend

Dve React 19 aplikacije (Vite 8, react-router 7) bez UI biblioteke. Stil je ručno pisan CSS u `shared/styles/vektor.css`.

## Aplikacija za učenike (`app/`)

| Ruta | Strana | Fajl |
|---|---|---|
| `/prijava`, `/registracija` | Prijava, trokoračna registracija | `Login.jsx`, `Signup.jsx` |
| `/` | Moje stablo (mapa sa zoom-om) | `Tree.jsx` |
| `/tacka/:id` | Lekcija ili radno okruženje zadatka | `Node.jsx` |
| `/rang-lista` | Rang lista | `Leaderboard.jsx` |
| `/prilike` | Prilike | `Prilike.jsx` |
| `/profil` | Profil | `Profile.jsx` |
| `/pitanja` | Moja pitanja | `Questions.jsx` |

Build ide u `server/public/app`.

## Panel osoblja (`admin/`)

| Ruta | Uloga | Fajl |
|---|---|---|
| `/admin` | ulaz šifrom | `AdminEntry.jsx` |
| `/admin/organizacije`, `/nova` | Admin | `AdminOrgs.jsx` |
| `/admin/korisnici`, `/stablo`, `/moderacija`, `/podesavanja` | Admin | `AdminMisc.jsx` |
| `/admin/tacka/:id` | Admin uređuje tačku | `MentorNode.jsx` |
| `/firma`, `/fakultet` (+ `/objave`, `/profil`) | Organizacija | `OrgOverview.jsx`, `StaffPosts.jsx`, `StaffProfile.jsx` |
| `/mentor`, `/mentor/stablo`, `/mentor/nova-tacka`, `/mentor/tacka/:id` | Mentor | `MentorOverview.jsx`, `MentorTree.jsx`, `MentorNode.jsx` |
| `/postavi-lozinku/:token` | Prihvatanje pozivnice | `SetPassword.jsx` |

`TreeEditor.jsx` je deljena mapa za mentora i admina: pomeranje i zoom, `+` dugmad na tačkama i vezama,
prevlačenje tačaka, izbor tačke (uredi/obriši/odobri zahtev), dijalog za brisanje.
Build ide u `server/public/admin` sa `base: '/admin/'`.

## Deljeni kod (`shared/`)

| Putanja | Sadržaj |
|---|---|
| `lib/api.js` | fetch omotač sa tokenom i obradom grešaka |
| `lib/auth.jsx` | kontekst korisnika, prijava/odjava |
| `lib/theme.jsx` | svetla/tamna tema |
| `lib/toast.jsx` | obaveštenja |
| `lib/utils.js` | pomoćne funkcije (`scrollMainTo`, `scrollRoot`) |
| `components/Sidebar.jsx` | `Shell` raspored sa bočnom trakom |
| `components/LoginPage.jsx` | zajednička prijava |
| `components/Feed.jsx`, `Markdown.jsx`, `Icon.jsx`, `Avatar.jsx`, `Mascot.jsx`, `Logo.jsx` | UI gradivni blokovi |
| `styles/vektor.css` | tokeni, tema, komponente |

## Raspored (layout)

Na ekranima ≥ 821 px aplikacija je zaključana na visinu prozora (`.appshell`): bočna traka i sadržaj
(`.mainpad`) skroluju nezavisno. Na manjim ekranima je običan skrol stranice. Tema se menja preko atributa na korenu i CSS promenljivih.

## Konvencije

- Tekst interfejsa je na srpskom; identifikatori u kodu na engleskom.
- Ne vraćaj `Promise` iz `useEffect`.
- Nova ruta u `admin/` ide u `App.jsx` kroz `P([uloge], <Strana/>)`; server već prosleđuje `/admin`, `/firma`, `/fakultet`, `/mentor`.
