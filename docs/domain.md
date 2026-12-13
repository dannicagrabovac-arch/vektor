# Domenska logika

## Stablo i tačke

- Opšte stablo je jedno (`getGeneralTree`), a svaka organizacija može imati privatno (`createTree`).
- Svaka tačka ima `parentId`; više tačaka sme da ima istog roditelja, pa se stablo grana.
- **Dodavanje:** nova tačka ide *posle* izabrane (`afterId`), a opcionim `beforeId` se ubacuje *između* dve tačke.
- **Brisanje:** tačka sa najviše jednim detetom se izbacuje, a okolne tačke se spajaju (splice).
  Tačka koja se račva na više njih traži potvrdu (`?cascade=1`) i briše sve što iz nje izlazi (`descendantsOf`).
- **Raspored:** server računa koordinate (`placeNewNode`, `placeBranchNode`) tako da se tačke ne preklapaju.
  Mentor ih može ručno pomerati (`PUT /nodes/:id/position`).

### Grane organizacija

Pri kreiranju organizacije server pravi privatno stablo i glavnu granu u opštem stablu (`ensureOrgBranch`).
Mentor sme da dodaje tačke samo na granama svoje organizacije.

## Statusi tačke za učenika

`computeStatuses(nodes, progress, subs)` vraća jedan od:

| Status | Značenje |
|---|---|
| `lock` | Prethodna tačka nije prođena |
| `open` | Može da se počne |
| `cur` | Najskorije započeta, nezavršena |
| `wait` | Zadatak predat, čeka mentora |
| `wrong` | Mentor je vratio (netačno) |
| `done` | Završeno |

Tačke `done`, `wait` i `wrong` otvaraju svoje naslednike. Tačka sa `required: false` ne blokira naslednike.

## XP, nivoi, hintovi

- **XP se dodeljuje tek kada mentor odobri** predaju (`awardXp`). Lekcije se završavaju kvizom/potvrdom.
- **Nivo:** nivo `L` počinje na `75·L·(L−1)` XP (`levelInfo`).
- **Hintovi:** `config.hints[i].cost` se oduzima od XP-a zadatka: `xpAfterHints = max(0, xp − min(xp, Σ cost))`.
  Server odbija zadatak ako je `Σ cost > xp − 1` (`checkHints`), pa učenik uvek dobije bar 1 XP.
- Zadatak nikada ne nosi negativne poene.

## Predaje

- Učenik može da menja predaju dok je `PENDING` i da je ponovo pošalje posle `RETURNED` (`attempt` raste).
- Mentor odlučuje: `approve` (XP i `DONE`) ili `return` (komentar, status `wrong`).

## Pitanja

Učenik postavlja pitanja od nivoa `MIN_LEVEL_TO_ASK` (3). Mentor odgovara; pitanje se može prijaviti, a admin ga u Moderaciji sakriva ili vraća.

## Rang lista

`GET /leaderboard?period=sve|mesec|nedelja&branchId&orgId&treeId`. Rangira se po broju završenih zadataka i XP-u, uz promenu
poretka u odnosu na prethodni period. Vraća prvih 10 i položaj trenutnog učenika.

## Talenti

Mentor beleži učenika kao talenat organizacije (`POST /mentor/talents`). Kontakt je vidljiv samo ako je učenik
uključio `shareContact`. Mentor može da pošalje poruku (`POST /mentor/students/:id/message`).

## Odobravanja

| Šta | Kada | Ko odlučuje |
|---|---|---|
| Objava u Prilikama | `Organization.postsNeedApproval` | Admin (Moderacija) |
| Izmena/brisanje tačke na opštem stablu | `Organization.treeNeedsApproval` | Admin (Moderacija ili direktno sa stabla) |
| Prijavljeno pitanje | Prijava učenika | Admin |

Odobrena izmena se primenjuje funkcijama `applyNodeUpdate` / `removeNode`, a mentor dobija obaveštenje.
