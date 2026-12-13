#!/usr/bin/env bash
# Test opterećenja (Apache Benchmark) za Vektor API: simulira 10 do 200+ istovremenih korisnika.
#
# Koristi SAMO rute za čitanje, pa ne menja podatke u bazi. Prijavljuje se jednom po ulozi
# (ab ne prolazi rate limit na /api/auth, pa se prijava ne testira pod opterećenjem), a zatim
# svaki scenario pušta sa istim tokenom.
#
# Upotreba (server mora da radi):
#   BASE=http://localhost:3000 \
#   STUDENT_EMAIL=... MENTOR_EMAIL=... PASSWORD=... ADMIN_PASSWORD=... \
#   ./scripts/loadtest.sh
#
# Promenljive:
#   BASE            adresa servera (podrazumevano http://localhost:3000)
#   AB              putanja do ab programa (podrazumevano "ab")
#   REQUESTS        broj zahteva po scenariju i nivou (podrazumevano 2000)
#   LEVELS          nivoi istovremenih korisnika (podrazumevano "10 50 100 200 300")
#   OUT             folder za izveštaj (podrazumevano ./loadtest-results)
#   STUDENT_EMAIL, MENTOR_EMAIL, PASSWORD   nalozi za prijavu (admin: ADMIN_PASSWORD)
set -eo pipefail
shopt -s lastpipe 2>/dev/null || true

BASE="${BASE:-http://localhost:3000}"
AB="${AB:-ab}"
REQUESTS="${REQUESTS:-2000}"
LEVELS="${LEVELS:-10 50 100 200 300}"
OUT="${OUT:-./loadtest-results}"
: "${STUDENT_EMAIL:?postavi STUDENT_EMAIL}" "${MENTOR_EMAIL:?postavi MENTOR_EMAIL}" "${PASSWORD:?postavi PASSWORD}" "${ADMIN_PASSWORD:?postavi ADMIN_PASSWORD}"

command -v "$AB" >/dev/null || { echo "Nema ab programa. Instaliraj apache2-utils ili postavi AB=/putanja/do/ab"; exit 1; }
curl -fsS "$BASE/api/health" >/dev/null || { echo "Server ne odgovara na $BASE"; exit 1; }

mkdir -p "$OUT/raw"
json() { node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const j=JSON.parse(d);console.log($1)})"; }
login() { # $1 email, $2 uloga
  curl -fsS -X POST "$BASE/api/auth/login" -H 'content-type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"$PASSWORD\",\"role\":\"$2\"}" | json 'j.token'
}

echo "> prijava (3 zahteva)"
ST=$(login "$STUDENT_EMAIL" STUDENT)
MT=$(login "$MENTOR_EMAIL" MENTOR)
AT=$(curl -fsS -X POST "$BASE/api/auth/admin-login" -H 'content-type: application/json' \
  -d "$(node -e 'console.log(JSON.stringify({password:process.env.ADMIN_PASSWORD}))')" | json 'j.token')
TREE=$(curl -fsS "$BASE/api/trees" -H "Authorization: Bearer $ST" | json 'j.general')

# naziv|token|putanja
SCENARIOS=(
  "health||/api/health"
  "staticna-strana||/"
  "ucenik-mapa-stabla|$ST|/api/trees/$TREE/map"
  "ucenik-rang-lista|$ST|/api/leaderboard"
  "ucenik-prilike|$ST|/api/posts"
  "ucenik-sazetak|$ST|/api/me/summary"
  "mentor-pregled|$MT|/api/mentor/overview"
  "admin-pregled|$AT|/api/admin/overview"
)

CSV="$OUT/rezultati.csv"
echo "scenario,korisnika,zahteva,rps,srednje_ms,p50_ms,p95_ms,p99_ms,max_ms,neuspesnih,non2xx" > "$CSV"

for sc in "${SCENARIOS[@]}"; do
  IFS='|' read -r NAME TOKEN PATH_ <<< "$sc"
  for C in $LEVELS; do
    N=$REQUESTS; [ "$N" -lt "$C" ] && N=$C
    RAW="$OUT/raw/${NAME}-c${C}.txt"
    HDR=(); [ -n "$TOKEN" ] && HDR=(-H "Authorization: Bearer $TOKEN")
    "$AB" -q -n "$N" -c "$C" -s 30 "${HDR[@]}" "$BASE$PATH_" > "$RAW" 2>&1 || true
    RPS=$(grep -m1 'Requests per second' "$RAW" | awk '{print $4}') || true
    MEAN=$(grep -m1 'Time per request.*(mean)$' "$RAW" | awk '{print $4}') || true
    P50=$(grep -m1 '^  50%' "$RAW" | awk '{print $2}') || true; P95=$(grep -m1 '^  95%' "$RAW" | awk '{print $2}') || true
    P99=$(grep -m1 '^  99%' "$RAW" | awk '{print $2}') || true; MAX=$(grep -m1 '^ 100%' "$RAW" | awk '{print $2}') || true
    FAIL=$(grep -m1 'Failed requests' "$RAW" | awk '{print $3}') || true; NON=$(grep -m1 'Non-2xx' "$RAW" | awk '{print $3}') || true
    echo "$NAME,$C,$N,${RPS:-0},${MEAN:-0},${P50:-0},${P95:-0},${P99:-0},${MAX:-0},${FAIL:-0},${NON:-0}" >> "$CSV"
    printf '%-22s c=%-4s %9s req/s  p95=%5s ms  neuspesnih=%s non2xx=%s\n' "$NAME" "$C" "${RPS:-?}" "${P95:-?}" "${FAIL:-0}" "${NON:-0}"
  done
done

# Markdown tabela
MD="$OUT/rezultati.md"
node -e '
const rows=require("fs").readFileSync(process.argv[1],"utf8").trim().split("\n").slice(1).map(l=>l.split(","));
let o="| Scenario | Korisnika | Zahteva/s | Srednje (ms) | p50 | p95 | p99 | Max | Neuspešnih | Non-2xx |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n";
for(const r of rows)o+=`| ${r[0]} | ${r[1]} | ${r[3]} | ${r[4]} | ${r[5]} | ${r[6]} | ${r[7]} | ${r[8]} | ${r[9]} | ${r[10]} |\n`;
require("fs").writeFileSync(process.argv[2],o);
' "$CSV" "$MD"
echo; echo "Izveštaj: $MD  (sirovi ab izlaz: $OUT/raw)"
