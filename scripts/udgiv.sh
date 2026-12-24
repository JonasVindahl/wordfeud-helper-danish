#!/bin/sh
# Prøver, bygger og lægger siden ud. Skiftet sker på ét øjeblik, og de gamle udgaver bliver liggende.
#   MAAL=vært:/mappe sh scripts/udgiv.sh                    byg og læg ud
#   MAAL=vært:/mappe sh scripts/udgiv.sh --tilbage          vis udgaverne
#   MAAL=vært:/mappe sh scripts/udgiv.sh --tilbage UDGAVE   gå tilbage til en af dem
set -e
cd "$(dirname "$0")/.."
: "${MAAL:?skriv hvor den skal hen, fx MAAL=vært:/mappe}"; VAERT=${MAAL%%:*}; MAPPE=${MAAL#*:}
skift() { ssh "$VAERT" "cd '$MAPPE/udgaver' && test -f '$1/version.json' && ln -sfn '$1' ny && mv -T ny nu && readlink nu"; }
if [ "$1" = --tilbage ]; then if [ -n "$2" ]; then skift "$2"; else ssh "$VAERT" "cd '$MAPPE/udgaver' && ls -1d 2* && echo nu: \$(readlink nu)"; fi; exit; fi
node --test tests/unit/ > /dev/null || { echo 'en prøve fejler, intet er lagt ud'; exit 1; }
UD=$(mktemp -d); trap 'rm -rf "$UD"' EXIT; mkdir -p "$UD/modtager/server" "$UD/modtager/src/engine"
node scripts/build.mjs --meld=/api/meld --ud "$UD/side"
cp server/*.mjs "$UD/modtager/server/"; cp src/engine/languages.js "$UD/modtager/src/engine/"; echo '{"type":"module"}' > "$UD/modtager/package.json"
ID=$(date +%Y%m%d-%H%M%S)-$(node -p "JSON.parse(fs.readFileSync('$UD/side/version.json')).app")
F="-rlt --chmod=D755,F644 --chown=root:root"
ssh "$VAERT" "mkdir -p '$MAPPE/udgaver' '$MAPPE/konf' '$MAPPE/modtager'"
rsync $F "$UD/side/" "$MAAL/udgaver/$ID/"
KONF=$(rsync $F -ci server/nginx.conf "$MAAL/konf/" | grep '^<f' || true)
NYT=$(rsync $F -ci "$UD/modtager/" "$MAAL/modtager/" | grep '^<f' || true)
[ -z "$(rsync -rcn --itemize-changes "$UD/side/" "$MAAL/udgaver/$ID/" | grep '^<f' || true)" ] || { echo 'filerne kom ikke rigtigt over, siden er ikke skiftet'; exit 1; }
skift "$ID"
[ -z "$KONF" ] || echo 'nginx.conf er ændret. Genstart appen, så den nye bruges.'
[ -z "$NYT" ] || echo 'Modtageren er ændret. Genstart appen, så den nye bruges.'
