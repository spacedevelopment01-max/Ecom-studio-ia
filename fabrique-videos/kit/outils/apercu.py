#!/usr/bin/env python3
"""Fabrique une ou plusieurs images fixes (1080x1920) à partir de fichiers .tsx, pour montrer une accroche, une mascotte ou un style sans faire de vidéo.

  python3 outils/apercu.py <fichier.tsx> <sortie.png> [<fichier2.tsx> <sortie2.png> …] [--compte donnees/comptes/<compte>] [--format profil|banniere]
  Plusieurs images : toutes dans la même commande (le moteur ne se prépare qu'une fois : trois images prennent à peine plus de temps qu'une).
  --format profil : 800 × 800 (photo de profil des réseaux) ; --format banniere : 2560 × 1440 (bannière YouTube : le texte et
  le logo dans la zone visible partout, 1546 × 423 au centre). Sans --format : 1080 × 1920.

Chaque fichier exporte  export const APERCU: React.FC = () => …  (une scène fixe, comme un plan à l'image 0).
Il peut importer '../dessins', '../commun', '../scene', '../vectoriel', et './style/…' ou './style/propositions/…' (les dessins du compte,
copiés avec --compte). Une mascotte est un fichier autonome : elle n'importe que 'react' (ainsi elle marche partout).
Les vraies images (3.17) : si le dossier du fichier .tsx a un dossier medias/ (ou avec --medias <dossier>), il est donné au
moteur comme pour un rendu : media('medias/…') de '../formats/base' y trouve les photos, la carte vue du ciel, les autocollants.
Une couverture d'idée se fait donc dans idees/<id>/ avec ses images dans idees/<id>/medias/.
Gratuit : rien n'est envoyé à aucun service.
"""
import json, shutil, sys, os, pathlib, re, tempfile
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import objets, systeme
M = RACINE / 'moteur'; C = M / 'src' / 'courante'; P = M / 'public' / 'courante'
VALEURS = ('--compte', '--format', '--medias')

def lire_demande(a):
    """([(fichier .tsx, image)], {option: valeur})"""
    noms, opt, i = [], {}, 0
    while i < len(a):
        if a[i] in VALEURS: opt[a[i]] = a[i + 1] if i + 1 < len(a) else ''; i += 2; continue
        if not a[i].startswith('--'): noms.append(pathlib.Path(a[i]).resolve())
        i += 1
    return list(zip(noms[::2], noms[1::2])) if len(noms) % 2 == 0 else [], opt

def lots(paires, medias=None):
    """les images faites ensemble : la même préparation du moteur pour toutes celles qui ont les mêmes vraies images (ou aucune) ; une
    image en 3D se fait seule. [{'med': dossier ou None, 'gl': […], 'paires': […]}]"""
    L = []
    for src, out in paires:
        med = pathlib.Path(medias).resolve() if medias else src.parent / 'medias'
        med = med if med.is_dir() else None
        # 3.29 : une image en 3D : rendu logiciel, comme au montage
        # (les deux sortes de guillemets, comme outils/rendu.py : écrit avec des guillemets doubles, l'aperçu en 3D sortait vide)
        gl = ['--gl=swangle'] if re.search(r"""modules/3d['"]""", src.read_text(encoding='utf-8')) else []
        l = L[-1] if L else None
        if l and not gl and not l['gl'] and (med is None or l['med'] in (None, med)): l['paires'].append((src, out)); l['med'] = l['med'] or med
        else: L.append({'med': med, 'gl': gl, 'paires': [(src, out)]})
    return L

def ensemble(n):
    """le dessin qui montre l'image n° i à l'instant i (3.33) : chacune est figée à son image 0, comme si elle était seule"""
    return ("import React from 'react';\nimport {Freeze, useCurrentFrame} from 'remotion';\n" + ''.join(f"import {{APERCU as A{i}}} from './apercu-{i}';\n" for i in range(n))
            + f"const TOUTES: React.FC[] = [{', '.join(f'A{i}' for i in range(n))}];\n"
            + "export const APERCU: React.FC = () => { const i = useCurrentFrame(), A = TOUTES[i] || TOUTES[0]; return <Freeze key={i} frame={0}><A /></Freeze>; };\n")

def poser(med, paires):
    """les dessins et les vraies images dans l'atelier du moteur"""
    # 3.17 : les vraies images de la vidéo ou de l'idée (photos, carte vue du ciel, autocollants), comme au rendu
    if (P / 'medias').exists(): shutil.rmtree(P / 'medias')
    if med: P.mkdir(parents=True, exist_ok=True); shutil.copytree(med, P / 'medias')
    systeme.vider_apercus(M)
    if len(paires) == 1: shutil.copy(paires[0][0], C / 'apercu.tsx'); return
    for i, (src, _) in enumerate(paires): shutil.copy(src, C / f'apercu-{i}.tsx')
    (C / 'apercu.tsx').write_text(ensemble(len(paires)), encoding='utf-8')

def dessiner(lot, fmt, nav):
    """les images d'un lot ; rend celles qui manquent encore"""
    rem = systeme.remotion()
    if len(lot['paires']) > 1:
        l, h = {'profil': (800, 800), 'banniere': (2560, 1440)}.get(fmt, (1080, 1920)); n = len(lot['paires'])
        with tempfile.TemporaryDirectory(prefix='clap-apercus-') as T:
            T = pathlib.Path(T); (T / 'taille.json').write_text(json.dumps({'l': l, 'h': h, 'n': n}), encoding='utf-8')
            code = objets.lancer([*rem, 'render', 'src/index.ts', 'Apercus', str(T / 'images'), '--sequence', '--image-format=png', '--concurrency=1',
                                f'--props={T / "taille.json"}', *nav, '--log=error'], cwd=M)
            faites = sorted((T / 'images').glob('*.png'), key=lambda f: int(re.search(r'(\d+)\.png$', f.name).group(1))) if code == 0 else []
            if len(faites) == n:
                for f, (_, out) in zip(faites, lot['paires']): out.parent.mkdir(parents=True, exist_ok=True); shutil.copy(f, out)
                return []
        print('Les images ne se sont pas faites ensemble : je les refais une par une.')
    comp, rate = {'profil': 'Profil', 'banniere': 'Banniere'}.get(fmt, 'Apercu'), []
    for src, out in lot['paires']:
        if len(lot['paires']) > 1: poser(lot['med'], [(src, out)])
        out.parent.mkdir(parents=True, exist_ok=True)
        if objets.lancer([*rem, 'still', 'src/index.ts', comp, str(out), *nav, *lot['gl'], '--log=error'], cwd=M): rate.append(src)
    return rate

def main():
    paires, opt = lire_demande(sys.argv[1:])
    if not paires: print(__doc__); sys.exit(1)
    absents = [str(s) for s, _ in paires if not s.is_file()]
    if absents: sys.exit('Dessin introuvable : ' + ', '.join(absents))
    # 3.34 : une pièce du décor ou un lieu qui n'existe pas laisserait un trou dans l'image : dit tout de suite, avec les plus proches
    trous = [f'- {s.name}, ' + objets.phrase(x) + '.' for s, _ in paires for x in objets.absents(s.read_text(encoding='utf-8'))]
    trous += [f'- {s.name}, {x}' for s, _ in paires for x in objets.lieux_absents(s.read_text(encoding='utf-8'), opt.get('--medias') or s.parent / 'medias')]
    if trous: sys.exit('Ce dessin demande ce que Clap n’a pas :\n' + '\n'.join(trous) + '\nCorrige ces noms (python3 outils/objets.py --chercher "<mot>" --style <style> trouve le bon), puis refais l’image.')
    systeme.tour_moteur(paires[0][1].parent)   # un travail à la fois dans l'atelier du moteur
    if '--compte' in opt:
        # 3.18 : la dernière vidéo montée (peut-être d'une autre chaîne) reste dans l'atelier et importe les dessins de SA chaîne ;
        # ils vont être remplacés par ceux de ce compte, et le contrôle du moteur échouerait sur elle. Le rendu la remet toujours.
        (C / 'plans.tsx').write_text("import React from 'react';\nexport const PLANS: [number, number, React.FC][] = [];\n", encoding='utf-8')
        style = pathlib.Path(opt['--compte']).resolve() / 'style'
        if (C / 'style').exists(): shutil.rmtree(C / 'style')
        (C / 'style').mkdir()
        if style.is_dir():
            for f in style.glob('*.tsx'):
                if not f.name.startswith('apercu'): shutil.copy(f, C / 'style' / f.name)
            if (style / 'propositions').is_dir():
                (C / 'style' / 'propositions').mkdir()
                for f in (style / 'propositions').glob('*.tsx'):
                    if not f.name.startswith('apercu'): shutil.copy(f, C / 'style' / 'propositions' / f.name)
    import identite   # 3.17 : l'aperçu prend l'identité visuelle de la chaîne (rendu de base sans --compte)
    identite.vers_moteur(pathlib.Path(opt['--compte']).resolve() if '--compte' in opt else None, M / 'src', identite.univers_video(paires[0][0].resolve().parent)['style'])
    # 3.34 : et le monde du sujet de SA vidéo, pas celui de la dernière vidéo montée (peut-être d'une autre chaîne)
    try: cfg = json.loads((C / 'config.json').read_text(encoding='utf-8'))
    except Exception: cfg = {}
    try: propre = json.loads((paires[0][0].resolve().parent / 'config.json').read_text(encoding='utf-8'))
    except Exception: propre = {}
    monde = identite.univers_video(paires[0][0].resolve().parent)
    (C / 'config.json').write_text(json.dumps({**cfg, **monde, 'sujet': propre.get('sujet') or monde['sujet'], 'univers': propre.get('univers')}, ensure_ascii=False), encoding='utf-8')
    nav, rate = [f'--browser-executable={os.environ["NAVIGATEUR"]}'] if os.environ.get('NAVIGATEUR') else [], []
    try:
        # 3.31 : seules les erreurs de ces dessins arrêtent l'image (voir systeme.verifier_dessins)
        poser(None, paires)
        if not systeme.verifier_dessins(M): sys.exit('Ce dessin a des erreurs (voir ci-dessus) : corrige-le, puis refais l’image.'
            + (' (' + ', '.join(f'apercu-{i}.tsx = {s.name}' for i, (s, _) in enumerate(paires)) + ')' if len(paires) > 1 else ''))
        for lot in lots(paires, opt.get('--medias')):
            poser(lot['med'], lot['paires']); rate += dessiner(lot, opt.get('--format', ''), nav)
        for src, out in paires:
            if src not in rate: print('Aperçu :', out)
        objets.dire(objets.vus(), temps=False)
        if rate: sys.exit('Image impossible : ' + ', '.join(s.name for s in rate) + ' (voir l’erreur ci-dessus).')
    finally:
        if (P / 'medias').exists(): shutil.rmtree(P / 'medias', ignore_errors=True)
        systeme.vider_apercus(M)

if __name__ == '__main__': main()
