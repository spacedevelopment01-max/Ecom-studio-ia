#!/usr/bin/env python3
"""Lit et modifie donnees/etat.json, que la page affiche. Écrit toujours le fichier en entier, proprement.

  python3 outils/etat.py voir                              -> affiche l'état
  python3 outils/etat.py demandes                          -> demandes en attente
  python3 outils/etat.py ecrire <chemin> '<json>'          -> ex. ecrire videos.lion.etape 3
                                                              ex. ecrire chaine.noms '[{"nom":"…","raison":"…"}]'
  python3 outils/etat.py video <id> '<json>'               -> crée ou complète la vidéo <id>
  python3 outils/etat.py faite <id_demande> ["réponse"]     -> marque une demande comme traitée (avec un mot pour l'utilisateur)
  python3 outils/etat.py travail <id_demande>              -> marque une demande « en cours » (la page affiche « Claude travaille… »)
  python3 outils/etat.py erreur <id_demande> "explication" -> la demande a échoué ; la page affiche l'explication en rouge
  python3 outils/etat.py gout "phrase"                     -> retient un goût de l'utilisateur dans donnees/gouts.md
"""
import json, sys, pathlib, time, os
F = pathlib.Path(__file__).resolve().parent.parent / 'donnees' / 'etat.json'
VIDE = {'chaine': {}, 'mise_en_route': {'etape': 1}, 'idees': [], 'videos': {}, 'ordre_videos': [], 'demandes': []}
def lire():
    return json.loads(F.read_text()) if F.exists() else json.loads(json.dumps(VIDE))
def ecrire(e):
    tmp = F.with_suffix('.tmp'); tmp.write_text(json.dumps(e, ensure_ascii=False, indent=1)); os.replace(tmp, F)
def poser(e, chemin, valeur):
    cles = chemin.split('.'); o = e
    for c in cles[:-1]: o = o.setdefault(c, {})
    o[cles[-1]] = valeur
if __name__ == '__main__':
    a = sys.argv[1:]; e = lire()
    if not a or a[0] == 'voir': print(json.dumps(e, ensure_ascii=False, indent=1))
    elif a[0] == 'demandes': print(json.dumps([d for d in e['demandes'] if d['statut'] in ('en_attente', 'en_cours')], ensure_ascii=False, indent=1))
    elif a[0] == 'ecrire':
        try: v = json.loads(a[2])
        except json.JSONDecodeError: v = a[2]
        poser(e, a[1], v); ecrire(e); print('ok')
    elif a[0] == 'video':
        v = e['videos'].setdefault(a[1], {'id': a[1], 'etape': 1, 'cree': time.strftime('%Y-%m-%d')})
        v.update(json.loads(a[2]))
        if a[1] not in e['ordre_videos']: e['ordre_videos'].insert(0, a[1])
        ecrire(e); print('ok')
    elif a[0] in ('faite', 'travail', 'erreur'):
        for d in e['demandes']:
            if d['id'] == a[1]:
                d['statut'] = {'faite': 'faite', 'travail': 'en_cours', 'erreur': 'erreur'}[a[0]]
                if len(a) > 2: d['reponse'] = a[2]
        ecrire(e); print('ok')
    elif a[0] == 'gout':
        g = F.parent / 'gouts.md'
        txt = g.read_text() if g.exists() else "# Les goûts de l'utilisateur (Claude les relit avant chaque tâche)\n\n"
        if ('- ' + a[1]) not in txt: g.write_text(txt.rstrip('\n') + '\n- ' + a[1] + '\n')
        print('ok')
    else: print(__doc__)
