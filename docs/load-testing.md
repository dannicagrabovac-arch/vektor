# Test opterećenja i skalabilnost

Cilj: proveriti kako Vektor API radi sa **100+ istovremenih korisnika** (do 300) i gde su prva uska grla.

## Alat i metodologija

- **Apache Benchmark (`ab` 2.3)**, skripta [`server/scripts/loadtest.sh`](../server/scripts/loadtest.sh).
- Svaki scenario se pušta na 5 nivoa istovremenih korisnika: **10, 50, 100, 200 i 300**, po **2000 zahteva** (ukupno 40 scenarija, 80.000 zahteva).
- Samo rute za **čitanje**, sa pravim JWT tokenom svake uloge; baza se ne menja. Prijava se ne testira pod opterećenjem jer je
  namerno ograničena rate limiterom (60 pokušaja / 15 min, admin 10).
- Baza sa primerima (2 organizacije, trinaestak tačaka, 2 učenika, objave i pitanja), što je **mali skup podataka**.
- Okruženje: jedan Node.js proces (`node src/index.js`), PostgreSQL 16 u Dockeru, sve na istoj mašini zajedno sa `ab`
  (8 jezgara, WSL2). Rezultati su zato **donja granica**: u produkciji klijenti nisu na istoj mašini.

### Pokretanje

```bash
cd server
STUDENT_EMAIL=ucenik@primer.rs MENTOR_EMAIL=mentor@primer.rs PASSWORD=... ADMIN_PASSWORD=... \
  ./scripts/loadtest.sh                # LEVELS="10 100 500" REQUESTS=5000 BASE=http://host:3000 po želji
```

Ako `ab` nije instaliran: `sudo apt install apache2-utils` (ili `AB=/putanja/do/ab`). Izveštaj završava u
`loadtest-results/rezultati.md`, a sirovi `ab` izlaz u `loadtest-results/raw/`.

## Rezultati

Kolone: zahteva u sekundi, srednje vreme odgovora i percentili (ms) pri datom broju istovremenih korisnika.

| Scenario | Korisnika | Zahteva/s | Srednje (ms) | p50 | p95 | p99 | Max | Neuspešnih | Non-2xx |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| health | 10 | 934.65 | 10.699 | 9 | 19 | 30 | 37 | 0 | 0 |
| health | 50 | 1238.89 | 40.359 | 36 | 76 | 87 | 89 | 0 | 0 |
| health | 100 | 1332.24 | 75.062 | 73 | 91 | 101 | 110 | 0 | 0 |
| health | 200 | 1241.87 | 161.047 | 143 | 240 | 245 | 252 | 0 | 0 |
| health | 300 | 1512.27 | 198.378 | 185 | 229 | 253 | 256 | 0 | 0 |
| staticna-strana | 10 | 515.33 | 19.405 | 18 | 32 | 39 | 50 | 0 | 0 |
| staticna-strana | 50 | 704.09 | 71.013 | 67 | 113 | 141 | 148 | 0 | 0 |
| staticna-strana | 100 | 862.99 | 115.876 | 112 | 134 | 139 | 149 | 0 | 0 |
| staticna-strana | 200 | 902.21 | 221.678 | 219 | 242 | 245 | 250 | 0 | 0 |
| staticna-strana | 300 | 774.61 | 387.293 | 345 | 559 | 589 | 600 | 0 | 0 |
| ucenik-mapa-stabla | 10 | 135.75 | 73.665 | 68 | 115 | 148 | 219 | 0 | 0 |
| ucenik-mapa-stabla | 50 | 154.76 | 323.078 | 311 | 425 | 464 | 496 | 0 | 0 |
| ucenik-mapa-stabla | 100 | 142.06 | 703.924 | 671 | 841 | 935 | 959 | 0 | 0 |
| ucenik-mapa-stabla | 200 | 158.03 | 1265.591 | 1261 | 1367 | 1390 | 1418 | 0 | 0 |
| ucenik-mapa-stabla | 300 | 74.45 | 4029.597 | 3863 | 6455 | 6679 | 6763 | 0 | 0 |
| ucenik-rang-lista | 10 | 65.41 | 152.883 | 145 | 252 | 310 | 362 | 0 | 0 |
| ucenik-rang-lista | 50 | 73.78 | 677.733 | 637 | 1085 | 1377 | 1504 | 0 | 0 |
| ucenik-rang-lista | 100 | 78.30 | 1277.177 | 1177 | 1955 | 2322 | 2502 | 0 | 0 |
| ucenik-rang-lista | 200 | 82.91 | 2412.189 | 2292 | 3042 | 3136 | 3230 | 0 | 0 |
| ucenik-rang-lista | 300 | 80.16 | 3742.602 | 3243 | 5768 | 5988 | 6049 | 0 | 0 |
| ucenik-prilike | 10 | 292.40 | 34.200 | 33 | 45 | 52 | 68 | 0 | 0 |
| ucenik-prilike | 50 | 294.39 | 169.843 | 166 | 201 | 272 | 285 | 0 | 0 |
| ucenik-prilike | 100 | 287.18 | 348.218 | 336 | 464 | 569 | 584 | 0 | 0 |
| ucenik-prilike | 200 | 307.63 | 650.134 | 644 | 694 | 707 | 716 | 0 | 0 |
| ucenik-prilike | 300 | 272.26 | 1101.890 | 1134 | 1351 | 1369 | 1375 | 0 | 0 |
| ucenik-sazetak | 10 | 79.84 | 125.248 | 115 | 228 | 290 | 385 | 0 | 0 |
| ucenik-sazetak | 50 | 86.60 | 577.359 | 576 | 741 | 800 | 849 | 0 | 0 |
| ucenik-sazetak | 100 | 101.28 | 987.323 | 935 | 1277 | 1401 | 1463 | 0 | 0 |
| ucenik-sazetak | 200 | 103.65 | 1929.572 | 1976 | 2280 | 2324 | 2356 | 0 | 0 |
| ucenik-sazetak | 300 | 116.27 | 2580.203 | 2453 | 3204 | 3347 | 3378 | 0 | 0 |
| mentor-pregled | 10 | 96.74 | 103.370 | 91 | 175 | 215 | 333 | 0 | 0 |
| mentor-pregled | 50 | 96.64 | 517.403 | 495 | 786 | 930 | 1136 | 0 | 0 |
| mentor-pregled | 100 | 90.97 | 1099.298 | 1071 | 1506 | 1638 | 1815 | 0 | 0 |
| mentor-pregled | 200 | 89.88 | 2225.222 | 2043 | 3204 | 3462 | 3720 | 0 | 0 |
| mentor-pregled | 300 | 94.75 | 3166.290 | 3090 | 3808 | 3868 | 3929 | 0 | 0 |
| admin-pregled | 10 | 211.31 | 47.323 | 44 | 75 | 88 | 112 | 0 | 0 |
| admin-pregled | 50 | 248.96 | 200.839 | 191 | 252 | 303 | 316 | 0 | 0 |
| admin-pregled | 100 | 225.80 | 442.864 | 422 | 624 | 732 | 762 | 0 | 0 |
| admin-pregled | 200 | 229.87 | 870.058 | 845 | 993 | 1028 | 1043 | 0 | 0 |
| admin-pregled | 300 | 243.19 | 1233.603 | 1166 | 1434 | 1478 | 1487 | 0 | 0 |

**Neuspešnih zahteva: 0 od 80.000.** Nije bilo grešaka (non-2xx), prekida veze niti pada servera.

### Sažetak pri 100 istovremenih korisnika

| Scenario | Zahteva/s | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|
| health | 1332.24 | 73 | 91 | 101 |
| staticna-strana | 862.99 | 112 | 134 | 139 |
| ucenik-mapa-stabla | 142.06 | 671 | 841 | 935 |
| ucenik-rang-lista | 78.30 | 1177 | 1955 | 2322 |
| ucenik-prilike | 287.18 | 336 | 464 | 569 |
| ucenik-sazetak | 101.28 | 935 | 1277 | 1401 |
| mentor-pregled | 90.97 | 1071 | 1506 | 1638 |
| admin-pregled | 225.80 | 422 | 624 | 732 |

## Zaključci

1. **Stabilnost:** server izdržava 300 istovremenih korisnika bez ijedne greške. Rate limiter i `helmet` ne smetaju običnom saobraćaju.
2. **Propusnost je ograničena, a ne latencija po zahtevu.** Zahteva u sekundi ostaje skoro isti od 10 do 300 korisnika, a vreme odgovora
   raste skoro linearno sa brojem korisnika. To je ponašanje jednog Node.js procesa sa ograničenim brojem veza ka bazi: zahtevi čekaju u redu.
3. **Najlakši:** `health` i statički fajlovi (900–1500 zahteva/s), zatim prilike i adminov pregled (oko 230–300 zahteva/s).
4. **Najskuplji:** rang lista (~80 zahteva/s), sažetak učenika (~100), pregled mentora (~95) i mapa stabla (~150, ali pri 300 korisnika
   pada na ~75 uz p95 od 6,5 s). Ovi upiti računaju XP i statuse iz više tabela pri svakom zahtevu.
5. **Prihvatljivo vreme odgovora:** do ~50 istovremenih korisnika svi scenariji ostaju ispod ~1,1 s (p95). Pri 100 korisnika najsporije
   rute dostižu 1,3–2 s, a pri 300 i do 6 s.

> Napomena: 100 istovremenih zahteva ne znači 100 aktivnih korisnika. Učenik između klikova čita sadržaj, pa 100 aktivnih
> korisnika obično pravi svega nekoliko desetina zahteva u sekundi, što je u okviru izmerene propusnosti.

## Preporuke za skaliranje

| Uska grla | Predlog |
|---|---|
| Rang lista, sažetak, pregled mentora | Keširati rezultat na 30–60 s (npr. u memoriji ili Redis), jer se sporo menjaju |
| Jedan Node proces | Pokrenuti više instanci (`cluster` ili PM2) iza reverse proxy-ja; API je bez stanja (JWT), pa se skalira horizontalno |
| Veze ka bazi | Povećati `connection_limit` u `DATABASE_URL` i, kod više instanci, koristiti PgBouncer |
| Mapa stabla i agregati | Dodati indekse za upite po `userId`/`nodeId`, smanjiti broj upita po zahtevu (npr. jedan `groupBy`) |
| Statika | Služiti preko nginx-a/CDN-a, uz keširanje `assets/` |
| Praćenje | Uvesti metrike (p95, broj veza u bazi) pre nego što saobraćaj poraste |

Preporuka je da se posle svake takve izmene test ponovi istom skriptom i uporede rezultati.
