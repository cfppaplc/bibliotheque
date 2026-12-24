#!/bin/bash
# Lot « essentiel » (23 déc. 2026) : les tests qui attrapent les bris les plus probables, en deux moitiés lancées en même temps.
# À lancer avant chaque publication :  bash outils/tests/essentiel.sh     (le serveur local est démarré au besoin)
cd "$(dirname "$0")/../.." || exit 1
curl -s -o /dev/null http://localhost:8791/ || { setsid python3 -m http.server 8791 >/dev/null 2>&1 & sleep 1.5; }
ESSENTIEL=1 LOT=1/2 node outils/tests/fonctions.js > /tmp/essentiel-1.txt 2>/dev/null &
ESSENTIEL=1 LOT=2/2 node outils/tests/fonctions.js > /tmp/essentiel-2.txt 2>/dev/null &
wait
grep -hE "^(ok|ÉCHEC)|→" /tmp/essentiel-1.txt /tmp/essentiel-2.txt | cut -c1-220
if grep -qh "^ÉCHEC" /tmp/essentiel-1.txt /tmp/essentiel-2.txt; then echo "ESSENTIEL : ÉCHEC"; exit 1; fi
echo "ESSENTIEL : tout passe ($(grep -ch '^ok' /tmp/essentiel-1.txt /tmp/essentiel-2.txt | paste -sd+ | bc) tests)"
