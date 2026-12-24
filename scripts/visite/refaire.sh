#!/bin/bash
# LA VISITE, REFAITE D'UN COUP (24 décembre 2026) : l'accueil et le Studio d'un client inventé dans une page, avec le vrai Studio dedans. À lancer après `npx next build`.
#   scripts/visite/refaire.sh <base d'essai> <dossier de travail hors dépôt> [accueil exporté]
# <base d'essai> : un dossier gardé par un parcours (GARDER_LA_BASE, voir scripts/essai-client/parcours.mts). Aucune clé, aucun réseau, aucune dépense.
set -u; B=$(realpath "$1"); D=$(realpath -m "$2"); A=${3:-}; S=scripts/visite; PORT=${ESSAI_PORT:-3540}; mkdir -p "$D"
export ESSAI_DIR=$B ESSAI_PORT=$PORT ESSAI_CLE=${VISITE_CLIENT:-client} VISITE_CLIENT=${VISITE_CLIENT:-client} DOUBLURE=1 ESSAI_NEXT=start
env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy setsid npx tsx --tsconfig tsconfig.json scripts/essai-client/parcours.mts > "$D/studio.log" 2>&1 < /dev/null & G=$!
trap 'kill -TERM -- -$G 2>/dev/null' EXIT; for i in $(seq 1 120); do curl -s -o /dev/null "http://127.0.0.1:$PORT/api/health" && break; sleep 0.5; done
node $S/navigateur/preparer.cjs "$B/studio.db" "$D/base.db"; rm -f "$D"/r?.json "$D"/n?.json
deux() { "$1" & local a=$!; "$2" & local b=$!; wait $a $b; }
n1() { node $S/navigations.mjs "$B" "$D/n1.json" gestion pilote produit strategie marque imprimes boutique catalogue; }; n3() { node $S/navigations.mjs "$B" "$D/n3.json" produit gestion atelier images videos publications calendrier; }
n2() { node $S/navigations.mjs "$B" "$D/n2.json" pilote publicites blog fichiers prompts connexions /studio/compte /studio; }
r5() { node $S/seul.mjs "$B" "$D"; node $S/details.mjs "$B" "$D/r5.json" "{P}/entreprise" "{P}/products?archives=1" "{P}/carnet" "{P}/site-publication" "{P}/assistante" "/api/projects"; }
r1() { node $S/enregistrer.mjs "$B" ordi "$D/r1.json" gestion produit strategie marque imprimes boutique; }; r2() { node $S/enregistrer.mjs "$B" ordi "$D/r2.json" images videos publications calendrier publicites blog fichiers prompts connexions; }
r4() { node $S/enregistrer.mjs "$B" ordi "$D/r4.json" pilote catalogue atelier; }; r3() { node $S/enregistrer.mjs "$B" tel "$D/r3.json" pilote gestion marque boutique publications publicites catalogue; }
deux n1 n3; deux n2 r5; deux r1 r2; deux r4 r3
python3 $S/images.py "$D" "$B" && node $S/navigateur/construire.mjs "$D" --min && python3 $S/assembler.py "$D" "$B" $A; echo "La visite est dans $D/v"
