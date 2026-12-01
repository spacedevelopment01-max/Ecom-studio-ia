#!/usr/bin/env python3
"""La banque de bruitages de Clap (moteur/public/bruitages/, environ 4 500 sons libres de droits, en près de 50 catégories ; jamais montrée à l'utilisateur, elle sert au montage).

  python3 outils/bruitages.py --liste                       -> les catégories, leur nombre de sons et à quoi elles servent
  python3 outils/bruitages.py --choisir <catégorie> --compte <compte> [--video <id>] [--n 3] [--entendu <mot>]
        -> n sons de cette catégorie (avec `entendu` : ce qu'on y entend vraiment ; --entendu filtre sur ce mot), ceux que la
           chaîne a le moins entendus d'abord ;
           affiche leurs chemins, à écrire tels quels dans config.json : "sons": [[temps, "bruitages/passage/passage-s07.mp3", volume?], …]
           et les note comme utilisés par cette chaîne (donnees/comptes/<compte>/bruitages.json)
Gratuit. Les sons viennent de banques du domaine public (CC0, voir moteur/public/bruitages/LICENCES.txt) ou sont fabriqués par
le calcul ; au montage, chacun est joué un peu plus grave ou plus aigu selon son moment.
"""
import json, random, sys, pathlib, time
RACINE = pathlib.Path(__file__).resolve().parent.parent
BANQUE = RACINE / 'moteur' / 'public' / 'bruitages'


def catalogue():
    try: return json.loads((BANQUE / 'catalogue.json').read_text(encoding='utf-8'))
    except Exception: return []


def arg(a, nom, defaut=None):
    return a[a.index(nom) + 1] if nom in a and a.index(nom) + 1 < len(a) else defaut


def main():
    a = sys.argv[1:]
    C = catalogue()
    if not a or a[0] == '--liste':
        cats = {}
        for x in C: cats.setdefault(x['categorie'], [x['description'], 0])[1] += 1
        print(json.dumps({k: {'sons': v[1], 'pour': v[0]} for k, v in sorted(cats.items())}, ensure_ascii=False, indent=1)); return
    if a[0] == '--choisir':
        cat, compte, n = a[1], arg(a, '--compte'), int(arg(a, '--n', 1))
        L = [x for x in C if x['categorie'] == cat]
        mot = arg(a, '--entendu')   # ne garder que les sons où l'on entend ce mot (« porte qui claque », « verre »…)
        if mot and L:
            L2 = [x for x in L if mot.lower() in str(x.get('entendu', '')).lower()]
            if L2: L = L2
        if not L: print(f'Catégorie inconnue : {cat}. Les catégories : python3 outils/bruitages.py --liste'); sys.exit(1)
        F = RACINE / 'donnees' / 'comptes' / compte / 'bruitages.json' if compte else None
        try: U = json.loads(F.read_text(encoding='utf-8')) if F else {}
        except Exception: U = {}
        random.seed(f'{compte}-{arg(a, "--video", "")}-{time.time()}')
        L.sort(key=lambda x: (U.get(x['id'], 0), random.random()))
        pris = L[:n]
        if F:
            for x in pris: U[x['id']] = U.get(x['id'], 0) + 1
            F.parent.mkdir(parents=True, exist_ok=True); F.write_text(json.dumps(U), encoding='utf-8')
        print(json.dumps([{'fichier': x['fichier'], 'duree': x['duree'], 'entendu': x.get('entendu', x.get('description', ''))} for x in pris], ensure_ascii=False)); return
    print(__doc__); sys.exit(1)


if __name__ == '__main__':
    main()
