# Doprinos razvoju

## Tok rada

1. Napravi granu iz `main` (`feature/naziv`).
2. Radi male, fokusirane izmene i proveri `npm run lint` u `app/` i `admin/`.
3. Ako menjaš `schema.prisma`, pokreni `npx prisma db push` i opiši promenu u PR-u.
4. Izgradi frontend (`npm run build:web`) i proveri tok u pregledaču.
5. Otvori pull request sa kratkim opisom i slikama ekrana za UI izmene.

## Gde šta ide

| Izmena | Mesto |
|---|---|
| Nova ruta | odgovarajući `server/src/routes/*.js` + zod šema |
| Zajednička poslovna logika | `server/src/util.js` |
| Nova strana učenika | `app/src/pages/` + ruta u `app/src/App.jsx` |
| Nova strana osoblja | `admin/src/pages/` + ruta u `admin/src/App.jsx` |
| Zajednička komponenta/stil | `shared/` |

## Konvencije

- **Server:** ESM, `async` rute (Express 5 prosleđuje odbijena obećanja error handleru), greške preko `httpError`.
- **Validacija:** svaki ulaz kroz `parse(schema, data)`.
- **Tekst za korisnika:** srpski, poruke grešaka jasne i kratke.
- **Frontend:** funkcionalne komponente, bez novih UI biblioteka; stilovi u `shared/styles/vektor.css`.
- **Commit poruke:** kratke i opisne.

## Podaci za testiranje

Ne pokreći seed na bazi koju neko koristi. Testove piši tako da naprave i obrišu sopstvene podatke.
Postojeći testovi ne postoje (`npm test` je prazan); novi API testovi su dobrodošli.

## Poznata ograničenja

- Mejl se ne šalje (pozivnice kao link).
- Nema automatskih testova.
- Formular za promenu lozinke u adminovim podešavanjima ne može da radi jer admin nema nalog u bazi.
