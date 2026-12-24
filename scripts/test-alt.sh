#!/bin/sh
# Alle browserprøver i tre motorer, fem processer ad gangen, eller ANTAL. Motorerne er blandet, for WebKit uden grafikkort bruger flere kerner. Kør først: node scripts/build.mjs --lokal
#   PW=/sti/til/node_modules/playwright/index.mjs sh scripts/test-alt.sh /mappe/til/svar
# ANTAL=3 kører færre ad gangen, hvis maskinen har andet at lave. WebKit på Linux kan kræve WEBKIT_EXE=/sti/til/start.sh. Byg ikke, mens den kører.
cd "$(dirname "$0")/.." || exit 1
UD="${1:?skriv en mappe til svarene}"; mkdir -p "$UD"; rm -f "$UD"/*.txt; export UD
MELD=$(mktemp -d); export MELD; node scripts/build.mjs --lokal --meld=/api/meld --ud "$MELD" > /dev/null || exit 1
{ # de lange først, så der ikke ventes på dem til sidst
  for m in webkit chromium firefox; do echo "$m|funktioner|resten"; done
  for m in webkit chromium firefox; do echo "$m|uden-net|"; echo "$m|opgradering|"; done
  for m in chromium webkit firefox; do echo "$m|modtager|"; done
  for e in telefon 'ipad stående' 'ipad liggende' 'ipad mini' 'ipad delt' computer; do for m in webkit chromium firefox; do echo "$m|funktioner|$e"; done; done
} | xargs -P "${ANTAL:-5}" -d '\n' -n 1 sh -c '
  m=${1%%|*}; r=${1#*|}; t=${r%%|*}; e=${r#*|}
  if [ "$m" = webkit ] && [ -n "$WEBKIT_EXE" ]; then export PW_EXE="$WEBKIT_EXE" PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1; fi
  [ "$t" = modtager ] && set -- "$MELD" || set --
  node "tests/e2e/$t.mjs" "$@" "--motor=$m" ${e:+"--enhed=$e"} > "$UD/$t-$m-$(echo "$e" | tr " " "-").txt" 2>&1' _
grep -h -E "^FEJL|Error" "$UD"/*.txt
rm -rf "$MELD"
for t in funktioner uden-net opgradering modtager; do for m in chromium firefox webkit; do cat "$UD/$t-$m"-*.txt 2>/dev/null | grep "bestået" | awk -v n="$t $m" '{ for (i = 1; i <= NF; i++) if ($i == "af") { a += $(i-1); b += $(i+1) } } END { if (b) print n ": " a " af " b }'; done; done
