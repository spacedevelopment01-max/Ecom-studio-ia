#!/usr/bin/env python3
"""Range dans Clap ce que carres.py a photographié pour « Devine l'image en pixels » : ATELIER=<atelier> python3 ranger_pixels.py [nom …]
(sans nom : tout ce qui est prêt)

    kit/moteur/public/objets/pixels/table-<nom>.webp      la table, son panneau et ses petites choses, vus d'en haut
                                    plaque-<nom>.webp     la plaque où la réponse s'écrit, avec son ombre
                                    lame-<couteau>-<x|z>.webp   le couteau qui coupe une colonne (x) ou une ligne (z)
                                    places.json           le coin de chaque plaque et de chaque lame, en points de la vidéo
    kit/moteur/src/formats/pixels/lumiere.ts              ce que la lumière fait au bord d'un carré (les mesures de `carre:<matiere>`)
"""
import json, os, pathlib, sys
import numpy as np
from PIL import Image
ICI = pathlib.Path(__file__).resolve().parent; SORTIES = pathlib.Path(os.environ.get('ATELIER', '.')) / 'sorties'; MOTEUR = ICI.parent / 'kit' / 'moteur'; OU = MOTEUR / 'public' / 'objets' / 'pixels'; LUMIERE = MOTEUR / 'src' / 'formats' / 'pixels' / 'lumiere.ts'
ZONES = {'gelee': .13, 'savon': .10, 'mat': .16}      # la largeur où le bord s'arrondit, en unités


def lumiere():
    """les mesures, en clarté d'écran : la couleur (1 = telle quelle), puis l'éclat"""
    G = np.array([.2126, .7152, .0722]); S = {}
    for n, z in ZONES.items():
        J = json.loads((SORTIES / f'pix-carre_{n}.json').read_text()); N = J['n']; plat = float(np.array(J['blanc']['plat']) @ G); S[n] = {'zone': z}
        for k in ('gauche', 'droite', 'derriere', 'devant', 'bord_gauche', 'bord_droite', 'bord_derriere', 'bord_devant', 'tranche'):
            b, s = np.array(J['blanc'][k]).reshape(N, 3) @ G / plat, np.array(J['noir'][k]).reshape(N, 3) @ G; S[n][k] = [[round(float(max(0, v) ** (1 / 2.2)), 3) for v in b], [round(float(min(1, max(0, v)) ** (1 / 2.2)), 3) for v in s]]
    t = LUMIERE.read_text(); i = t.index('Record<Matiere, Lumiere> = ') + len('Record<Matiere, Lumiere> = '); LUMIERE.write_text(t[:i] + json.dumps(S, separators=(',', ':')).replace('},"', '},\n  "') + ';\n'); print('rangé la lumière')


def ranger(noms):
    OU.mkdir(parents=True, exist_ok=True); f = OU / 'places.json'; P = json.loads(f.read_text()) if f.exists() else {'lames': {}, 'plaques': {}}
    for p in sorted(SORTIES.glob('pix-*.png')):
        n = p.stem[4:]; genre, nom = n.split('_', 1)
        if noms and n not in noms and nom not in noms: continue
        im = Image.open(p); j = json.loads(p.with_suffix('.json').read_text()) if p.with_suffix('.json').exists() else None
        if genre == 'table': im.convert('RGB').save(OU / f'table-{nom}.webp', quality=88, method=6)
        elif genre == 'plaque': im.save(OU / f'plaque-{nom}.webp', quality=90, method=6); P['plaques'][nom] = [round(v, 3) for v in j['boite']]
        elif genre == 'couteau': c, sens = nom.split('_'); im.save(OU / f'lame-{c}-{sens}.webp', quality=90, method=6); P['lames'].setdefault(c, {})[sens] = [round(j['boite'][0], 3), round(j['boite'][1], 3), j['k']]
        else: continue
        print('rangé', n, im.size)
    f.write_text(json.dumps(P, separators=(',', ':'), sort_keys=True))
    if (not noms or 'lumiere' in noms) and all((SORTIES / f'pix-carre_{n}.json').exists() for n in ZONES): lumiere()
    print(sum(f.stat().st_size for f in OU.iterdir()) // 1024, 'Ko dans', len(list(OU.iterdir())), 'fichiers')


if __name__ == '__main__': ranger(sys.argv[1:])
