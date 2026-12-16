#!/usr/bin/env python3
"""Fabrique une image fixe (1080x1920) à partir d'un fichier .tsx, pour montrer une mascotte ou un style sans faire de vidéo.

  python3 outils/apercu.py <fichier.tsx> <sortie.png> [--compte donnees/comptes/<compte>] [--format profil|banniere]
  --format profil : 800 × 800 (photo de profil des réseaux) ; --format banniere : 2560 × 1440 (bannière YouTube : le texte et
  le logo dans la zone visible partout, 1546 × 423 au centre). Sans --format : 1080 × 1920.

Le fichier exporte  export const APERCU: React.FC = () => …  (une scène fixe, comme un plan à l'image 0).
Il peut importer '../dessins', '../commun', '../scene', '../vectoriel', et './style/…' ou './style/propositions/…' (les dessins du compte,
copiés avec --compte). Une mascotte est un fichier autonome : elle n'importe que 'react' (ainsi elle marche partout).
Les vraies images (3.17) : si le dossier du fichier .tsx a un dossier medias/ (ou avec --medias <dossier>), il est donné au
moteur comme pour un rendu : media('medias/…') de '../formats/base' y trouve les photos, la carte vue du ciel, les autocollants.
Une couverture d'idée se fait donc dans idees/<id>/ avec ses images dans idees/<id>/medias/.
Gratuit : rien n'est envoyé à aucun service.
"""
import shutil, subprocess, sys, os, pathlib, re
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import systeme
M = RACINE / 'moteur'; C = M / 'src' / 'courante'
VIDE = "import React from 'react';\nimport {AbsoluteFill} from 'remotion';\nexport const APERCU: React.FC = () => <AbsoluteFill style={{background: '#1a2342'}} />;\n"
if len(sys.argv) < 3: print(__doc__); sys.exit(1)
src, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
systeme.tour_moteur(out.parent)   # un travail à la fois dans l'atelier du moteur
if '--compte' in sys.argv:
    # 3.18 : la dernière vidéo montée (peut-être d'une autre chaîne) reste dans l'atelier et importe les dessins de SA chaîne ;
    # ils vont être remplacés par ceux de ce compte, et le contrôle du moteur échouerait sur elle. Le rendu la remet toujours.
    (C / 'plans.tsx').write_text("import React from 'react';\nexport const PLANS: [number, number, React.FC][] = [];\n", encoding='utf-8')
    style = pathlib.Path(sys.argv[sys.argv.index('--compte') + 1]).resolve() / 'style'
    if (C / 'style').exists(): shutil.rmtree(C / 'style')
    (C / 'style').mkdir()
    if style.is_dir():
        for f in style.glob('*.tsx'):
            if not f.name.startswith('apercu'): shutil.copy(f, C / 'style' / f.name)
        if (style / 'propositions').is_dir():
            (C / 'style' / 'propositions').mkdir()
            for f in (style / 'propositions').glob('*.tsx'):
                if not f.name.startswith('apercu'): shutil.copy(f, C / 'style' / 'propositions' / f.name)
# 3.17 : les vraies images de la vidéo ou de l'idée (photos, carte vue du ciel, autocollants), comme au rendu
P = M / 'public' / 'courante'
med = pathlib.Path(sys.argv[sys.argv.index('--medias') + 1]).resolve() if '--medias' in sys.argv else src.parent / 'medias'
if (P / 'medias').exists(): shutil.rmtree(P / 'medias')
if med.is_dir(): P.mkdir(parents=True, exist_ok=True); shutil.copytree(med, P / 'medias')
import identite   # 3.17 : l'aperçu prend l'identité visuelle de la chaîne (rendu de base sans --compte)
identite.vers_moteur(pathlib.Path(sys.argv[sys.argv.index('--compte') + 1]).resolve() if '--compte' in sys.argv else None, M / 'src')
shutil.copy(src, C / 'apercu.tsx')
try:
    # 3.31 : seules les erreurs de ce dessin arrêtent l'image (voir systeme.verifier_dessins)
    if not systeme.verifier_dessins(M): sys.exit('Ce dessin a des erreurs (voir ci-dessus) : corrige-le, puis refais l’image.')
    nav = [f'--browser-executable={os.environ["NAVIGATEUR"]}'] if os.environ.get('NAVIGATEUR') else []
    fmt = sys.argv[sys.argv.index('--format') + 1] if '--format' in sys.argv else ''
    comp = {'profil': 'Profil', 'banniere': 'Banniere'}.get(fmt, 'Apercu')
    # 3.29 : une image en 3D (le style « Le décryptage » a des décors en 3D) : rendu logiciel, comme au montage
    # (les deux sortes de guillemets, comme outils/rendu.py : écrit avec des guillemets doubles, l'aperçu en 3D sortait vide)
    gl = ['--gl=swangle'] if re.search(r"""(modules/3d|formats/(decoupe|pixels|decryptage))['"]""", src.read_text(encoding='utf-8')) else []
    subprocess.run([*systeme.remotion(), 'still', 'src/index.ts', comp, str(out), *nav, *gl, '--log=error'], cwd=M, check=True)
    print('Aperçu :', out)
finally:
    if (P / 'medias').exists(): shutil.rmtree(P / 'medias', ignore_errors=True)
    (C / 'apercu.tsx').write_text("// Remplacé par outils/apercu.py le temps d'une image d'aperçu (mascotte, style d'une chaîne). Ne pas modifier.\n" + VIDE, encoding='utf-8')
