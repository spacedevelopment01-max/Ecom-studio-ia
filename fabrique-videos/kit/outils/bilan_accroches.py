#!/usr/bin/env python3
"""Le bilan des accroches d'une chaîne : quels leviers ont gardé le plus de monde (recettes/accroche.md, point 10). Gratuit.

  python3 outils/bilan_accroches.py --compte <compte> [--json]

Pour chaque vidéo qui a ses résultats (`resultats` : reste = % des gens restés au lieu de faire défiler, fin = % regardé
jusqu'au bout, depart = seconde où ils partent le plus) et une accroche choisie avec son levier, il range les chiffres par
levier et dit lesquels marchent sur cette chaîne. Sans résultats, il le dit : les leviers se choisissent alors par la recette.
"""
import json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
from systeme import lire_texte

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

def nombre(x):
    m = re.search(r'\d+(?:[.,]\d+)?', str(x if x is not None else ''))
    return float(m.group(0).replace(',', '.')) if m else None

def levier_de(v):
    """le levier de l'accroche choisie (champ `levier` de l'accroche, posé depuis 3.12)"""
    A, i = v.get('accroches') or [], v.get('accroche_choisie')
    if isinstance(i, int) and 0 <= i < len(A) and isinstance(A[i], dict): return A[i].get('levier')
    return None

def bilan(compte):
    e = json.loads(lire_texte(comptes.dossier(compte) / 'etat.json'))
    par = {}
    for vid, v in (e.get('videos') or {}).items():
        R, lv = v.get('resultats') or {}, levier_de(v)
        if not R or not lv: continue
        b = par.setdefault(lv, {'videos': [], 'reste': [], 'fin': [], 'depart_tot': 0})
        b['videos'].append(vid)
        for k in ('reste', 'fin'):
            n = nombre(R.get(k))
            if n is not None: b[k].append(n)
        d = nombre(R.get('depart'))
        if d is not None and d <= 5: b['depart_tot'] += 1
    L = []
    for lv, b in par.items():
        moy = lambda x: round(sum(x) / len(x), 1) if x else None
        L.append({'levier': lv, 'videos': len(b['videos']), 'reste': moy(b['reste']), 'fin': moy(b['fin']), 'partent_avant_5s': b['depart_tot']})
    L.sort(key=lambda x: (-(x['reste'] if x['reste'] is not None else -1), -(x['fin'] or 0)))
    return L

def main():
    a = sys.argv[1:]
    if '--compte' not in a: print(__doc__); sys.exit(1)
    L = bilan(a[a.index('--compte') + 1])
    if '--json' in a: print(json.dumps(L, ensure_ascii=False)); return
    if not L:
        print('Pas encore de résultats rangés avec leur levier sur cette chaîne : choisis les leviers d’après la recette (fiches du style et du sujet), et varie-les.')
        return
    print('Les leviers de cette chaîne, du plus efficace au moins efficace (moyennes des vidéos notées) :')
    for x in L:
        r = f"{x['reste']} % restent" if x['reste'] is not None else 'reste inconnu'
        f = f", {x['fin']} % jusqu'au bout" if x['fin'] is not None else ''
        p = f", {x['partent_avant_5s']} vidéo(s) où ils partent avant 5 s" if x['partent_avant_5s'] else ''
        print(f"  {x['levier']} : {x['videos']} vidéo(s), {r}{f}{p}")
    print('Garde la variété : jamais deux vidéos de suite avec le même levier, même s’il marche.')

if __name__ == '__main__': main()
