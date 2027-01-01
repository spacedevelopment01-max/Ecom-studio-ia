# bash vendeur/combat/compile.sh : combat.c (le calcul des combattants) → moteur/src/combat/calcul-wasm.js, que le moteur lit.
# Il faut clang (avec la cible wasm32) et lld ; rien de cela n'est demandé aux clients : le résultat est livré tout fait.
cd "$(dirname "$0")" && T=$(mktemp) && clang --target=wasm32 -O3 -ffast-math -msimd128 -mbulk-memory -nostdlib -fvisibility=hidden -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all -Wl,-z,stack-size=262144 -o "$T" combat.c \
&& mkdir -p ../../moteur/src/combat && python3 -c "
import base64, sys
open('../../moteur/src/combat/calcul-wasm.js', 'w').write(\"// fabriqué par vendeur/combat/compile.sh à partir de combat.c : ne pas modifier à la main\nexport const WASM = '\" + base64.b64encode(open(sys.argv[1], 'rb').read()).decode() + \"';\n\")" "$T"; c=$?; rm -f "$T"; exit $c
