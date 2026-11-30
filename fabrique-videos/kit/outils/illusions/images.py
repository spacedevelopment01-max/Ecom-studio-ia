#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : des images de plusieurs vidéos préparées, dessinées par le vrai moteur vidéo, en une
seule préparation du moteur (bien plus rapide que outils/rendu.py --images vidéo par vidéo). Pour vérifier une famille
ou faire une planche (« 30 jours »).

  python3 outils/illusions/images.py <planche.jpg> <dossier>[@t1,t2,…] [<dossier>[@…] …] [--colonnes 6] [--titres]

Sans @…, une image pendant la deuxième phrase du défi, au moment où le sujet se montre le plus. Les dossiers doivent avoir été préparés par fabriquer.py.
"""
import json, pathlib, shutil, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont
ICI = pathlib.Path(__file__).resolve().parent; RACINE = ICI.parents[1]
sys.path.insert(0, str(RACINE / 'outils')); sys.path.insert(0, str(ICI))
import systeme, sujets as SJ, familles as FA, controle_illusion as CI

PLANS = (ICI / 'fabriquer.py').read_text(encoding='utf-8').split('PLANS = """')[1].split('"""')[0]


def preparer(paquet):
    M = RACINE / 'moteur'; C = M / 'src' / 'courante'; P = M / 'public' / 'courante'; P.mkdir(parents=True, exist_ok=True)
    (C / 'plans.tsx').write_text(PLANS, encoding='utf-8')
    (C / 'config.json').write_text(json.dumps({'duree': 90, 'couverture': 1, 'musique': None, 'sons': [], 'sousTitres': 'aucun'}), encoding='utf-8')
    (C / 'minutage.json').write_text(json.dumps({'duree': 90, 'mots': []}), encoding='utf-8')
    if (P / 'medias').exists(): shutil.rmtree(P / 'medias')
    (P / 'medias').mkdir()
    for n in ('scene.json', 'nuage.bin'): (P / 'medias' / n).write_bytes(b'{}' if n.endswith('json') else b'')
    if (C / 'style').exists(): shutil.rmtree(C / 'style')
    (C / 'style').mkdir()
    subprocess.run([systeme.npx(), 'remotion', 'bundle', 'src/index.ts', f'--out-dir={paquet}', '--log=error'], cwd=M, check=True)
    return next(paquet.rglob('courante/medias'))


def main():
    a = sys.argv[1:]; sortie = pathlib.Path(a[0]); col = 6; titres = '--titres' in a
    if '--colonnes' in a: col = int(a[a.index('--colonnes') + 1])
    demandes = [x for x in a[1:] if not x.startswith('--') and not x.isdigit()]
    systeme.tour_moteur(sortie)   # un travail à la fois dans l'atelier du moteur
    paquet = pathlib.Path(tempfile.mkdtemp(prefix='clap-images-')); medias = preparer(paquet)
    vignettes = []
    for d in demandes:
        dos, _, tt = d.partition('@'); D = pathlib.Path(dos).resolve()
        S = json.loads((D / 'medias' / 'scene.json').read_text(encoding='utf-8'))
        k = min(1, len(S['defi']) - 1)
        temps = [float(x) for x in tt.split(',')] if tt else [CI.meilleur_temps(D, S['defi'][k][0] + 0.4, S['defi'][k][1] - 0.2)]
        for n in ('scene.json', 'nuage.bin'): shutil.copy(D / 'medias' / n, medias / n)
        for t in temps:
            o = paquet / f'i{len(vignettes)}.jpg'
            subprocess.run([systeme.npx(), 'remotion', 'still', str(paquet), 'Video', str(o), f'--frame={round(t * 30)}', '--scale=0.4',
                            '--image-format=jpeg', '--log=error'], cwd=RACINE / 'moteur', check=True)
            titre = f"{FA.FAMILLES[S['famille']]} · {SJ.info(S['sujet'])['nom']} · {t:.1f} s"
            vignettes.append((Image.open(o).convert('RGB'), titre, D.name))
            print(o, titre, flush=True)
    w, h = vignettes[0][0].size; hb = 58 if titres else 0; lignes = (len(vignettes) + col - 1) // col
    G = Image.new('RGB', (col * w, lignes * (h + hb)), (14, 14, 18)); d = ImageDraw.Draw(G)
    try: f = ImageFont.truetype('DejaVuSans-Bold.ttf', 15); f2 = ImageFont.truetype('DejaVuSans.ttf', 14)
    except OSError: f = f2 = ImageFont.load_default()
    for i, (im, titre, nom) in enumerate(vignettes):
        x, y = (i % col) * w, (i // col) * (h + hb); G.paste(im, (x, y))
        if titres: d.text((x + 8, y + h + 6), nom, fill=(255, 210, 63), font=f); d.text((x + 8, y + h + 28), titre[:52], fill=(220, 220, 230), font=f2)
    G.save(sortie, quality=88); shutil.rmtree(paquet, ignore_errors=True); print(sortie)


if __name__ == '__main__':
    main()
