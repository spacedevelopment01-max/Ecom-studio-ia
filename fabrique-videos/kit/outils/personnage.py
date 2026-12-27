#!/usr/bin/env python3
"""Le personnage-présentateur d'une chaîne (style « presentateur »), gratuit : Clap le dessine lui-même.

  python3 outils/personnage.py --options                         -> les réglages possibles (JSON : réglage -> [[valeur, nom]])
  python3 outils/personnage.py --proposer <compte> '<json>'      -> range 3 propositions [{nom, description, config}] dans
                                                                    personnage_propositions (l'atelier de la page les montre)
  python3 outils/personnage.py --changer <compte> '<json>'       -> retouche le personnage gardé (ex. '{"chapeau": "beret"}')
  python3 outils/personnage.py --voir <compte>                   -> le personnage gardé (ou rien)

Une config ne garde que des réglages et des valeurs de la liste (--options) : le reste est refusé, avec la raison.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, pathlib, subprocess, sys
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import comptes
OPTIONS = json.loads((RACINE / 'moteur' / 'src' / 'personnage' / 'options.json').read_text(encoding='utf-8'))
DEFAUT = json.loads((RACINE / 'moteur' / 'src' / 'personnage' / 'defaut.json').read_text(encoding='utf-8'))


def nettoyer(cfg):
    """(config propre, liste des refus)"""
    propre, refus = {}, []
    for k, v in (cfg or {}).items():
        if k not in OPTIONS: refus.append(f'réglage inconnu : {k}'); continue
        if not any(o[0] == v for o in OPTIONS[k]): refus.append(f'{k} : « {v} » n’est pas dans la liste'); continue
        propre[k] = v
    return propre, refus


def main():
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    if a[0] == '--options': print(json.dumps(OPTIONS, ensure_ascii=False, indent=1)); return
    compte = a[1] if len(a) > 1 else None
    if a[0] == '--proposer':   # d'abord vérifier les propositions, ensuite seulement toucher au compte
        try: L = json.loads(a[2])
        except Exception: print('Les propositions ne sont pas du JSON valide.'); sys.exit(2)
        for p in L if isinstance(L, list) else []:
            _, refus = nettoyer(p.get('config'))
            if refus: print(f"Proposition « {p.get('nom', '?')} » refusée : " + ' ; '.join(refus)); sys.exit(2)
    f = comptes.dossier(compte) / 'personnage.json'
    if a[0] == '--voir': print(f.read_text(encoding='utf-8') if f.exists() else '{}'); return
    if a[0] == '--changer':
        x = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {'nom': 'Mon présentateur', 'config': dict(DEFAUT)}
        c, refus = nettoyer(json.loads(a[2]))
        if refus: print('Refusé : ' + ' ; '.join(refus)); sys.exit(2)
        x['config'] = {**x.get('config', {}), **c}
        f.write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8'); print(json.dumps(x, ensure_ascii=False)); return
    if a[0] == '--proposer':
        L = json.loads(a[2])
        if not isinstance(L, list) or not 1 <= len(L) <= 3: print('Il faut 1 à 3 propositions.'); sys.exit(2)
        sortie = []
        for p in L:
            c, refus = nettoyer(p.get('config'))
            if refus: print(f"Proposition « {p.get('nom', '?')} » refusée : " + ' ; '.join(refus)); sys.exit(2)
            sortie.append({'nom': str(p.get('nom', ''))[:40], 'description': str(p.get('description', ''))[:160], 'config': {**DEFAUT, **c}})
        r = subprocess.run([sys.executable, str(RACINE / 'outils' / 'etat.py'), 'ecrire', 'personnage_propositions', json.dumps(sortie, ensure_ascii=False), '--compte', compte], capture_output=True, text=True)
        if r.returncode: print(r.stdout + r.stderr); sys.exit(3)
        print(json.dumps(sortie, ensure_ascii=False)); return
    print(__doc__); sys.exit(1)


if __name__ == '__main__':
    main()
