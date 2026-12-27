#!/usr/bin/env python3
"""Range dans Clap ce que decoupes.py a photographié pour la découpe satisfaisante (et pour « Devine l'image en pixels », qui se passe
dans les mêmes cuisines) : ATELIER=<atelier> python3 ranger_decoupe.py [nom …]   (sans nom : tout ce qui est prêt)

    kit/moteur/public/objets/decoupe/<objet>.webp, <objet>-peau.webp, <objet>.json   la photo, la peau dépliée, la forme (la même pour le
                                                                                     calcul du nombre de morceaux, outils/physique/decoupe.py)
    cuisine-<nom>.webp, enseigne-<nom>.webp, lame-<couteau>-<sens>.webp, lames.json, lumiere.json
"""
import json, os, pathlib, sys
from PIL import Image
ICI = pathlib.Path(__file__).resolve().parent; SORTIES = pathlib.Path(os.environ.get('ATELIER', '.')) / 'sorties'; OU = ICI.parent / 'kit' / 'moteur' / 'public' / 'objets' / 'decoupe'


def ranger(noms):
    OU.mkdir(parents=True, exist_ok=True); lames = json.loads((OU / 'lames.json').read_text()) if (OU / 'lames.json').exists() else {}
    for f in sorted(SORTIES.glob('cut-*.png')):
        n = f.stem[4:]; q = n[:-5] if n.endswith('_peau') else n
        if noms and q not in noms: continue
        im = Image.open(f)
        if n.startswith('cuisine_'): im.convert('RGB').save(OU / f'cuisine-{n[8:]}.webp', quality=88, method=6)
        elif n.startswith('enseigne_'): im.save(OU / f'enseigne-{n[9:]}.webp', quality=90, method=6)
        elif n.startswith('couteau_'):
            c, sens = n[8:].split('_'); j = json.loads(f.with_suffix('.json').read_text()); im.save(OU / f'lame-{c}-{sens}.webp', quality=90, method=6); lames.setdefault(c, {})[sens] = [round(j['boite'][0] - 40, 3), round(j['boite'][1] - 71, 3), j['k']]
        elif n.endswith('_peau'): im.convert('RGB').save(OU / f'{q}-peau.webp', quality=86, method=6)
        elif f.with_suffix('.json').exists():
            j = json.loads(f.with_suffix('.json').read_text()); im.save(OU / f'{n}.webp', quality=90, method=6)
            (OU / f'{n}.json').write_text(json.dumps({'boite': j['boite'], 'R': j['R'], 'rayons': [round(v, 3) for v in j['rayons']]}, separators=(',', ':')))
        else: continue
        print('rangé', n)
    (OU / 'lames.json').write_text(json.dumps(lames, separators=(',', ':'), sort_keys=True))
    lum = SORTIES / 'cut-lumiere.json'
    if lum.exists() and (not noms or 'lumiere' in noms): j = json.loads(lum.read_text()); (OU / 'lumiere.json').write_text(json.dumps({k: [round(x, 4) for x in v] if isinstance(v, list) else v for k, v in j.items()}, separators=(',', ':')))
    print(sum(f.stat().st_size for f in OU.iterdir()) // 1024, 'Ko dans', len(list(OU.iterdir())), 'fichiers')


if __name__ == '__main__': ranger(sys.argv[1:])
