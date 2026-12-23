#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : prépare une vidéo complète, sans voix et sans rien payer.

  python3 outils/illusions/fabriquer.py <dossier de la vidéo> --compte <dossier du compte>
        [--famille tourne|anneau|bascule|necker|sphere|silhouette] [--sujet cheval|mot:BRAVO|…] [--graine 1234]
        [--accroche "…"] [--defi "phrase 1|phrase 2|…"] [--sans-registre]
  python3 outils/rendu.py <dossier de la vidéo>                  (le rendu, environ 1 min 30 au processeur)
  python3 outils/illusions/controle_illusion.py <dossier>       (les contrôles, à relancer après le rendu)
  python3 outils/illusions/sans_musique.py <dossier>            (la version muette pour TikTok, video-tiktok.mp4)

Sans --famille ni --sujet, Clap tire au hasard une combinaison jamais faite sur la chaîne (registre
<compte>/illusions-faites.json), sans répéter la famille ni le sujet de la veille. La graine fixe tout le reste
(couleurs, vitesse, angle, densité, musique) : même graine, même vidéo.

Écrit dans le dossier : medias/scene.json et medias/nuage.bin (lus par <Illusion> dans moteur/src/formats/illusion),
voix_finale.wav (la musique, -14 LUFS), minutage.json, config.json, plans.tsx, phrases.txt, evenements.json
(les temps des phrases), controle.txt.
"""
import argparse, json, math, pathlib, random, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
import sujets as SJ, familles as FA, defis as DF, musique as MU, registre as RG, controle_illusion as CI

PALETTES = {   # sombres et élégantes : fond, points (principal, secondaire, touche, anneau), couleur des phrases
    'argent': ('rgba(30,50,90,0.45)', ['rgba(255,255,255,1)', 'rgba(170,215,255,1)', 'rgba(255,205,110,1)', 'rgba(110,130,190,1)'], '#FFD23F'),
    'or': ('rgba(70,50,20,0.45)', ['rgba(255,228,170,1)', 'rgba(255,186,90,1)', 'rgba(255,255,255,1)', 'rgba(160,120,70,1)'], '#FFE08A'),
    'rose': ('rgba(80,30,60,0.45)', ['rgba(255,222,236,1)', 'rgba(255,138,190,1)', 'rgba(255,236,170,1)', 'rgba(160,95,140,1)'], '#FFB3D1'),
    'vert_eau': ('rgba(15,60,60,0.45)', ['rgba(222,255,246,1)', 'rgba(100,228,200,1)', 'rgba(255,220,120,1)', 'rgba(70,150,140,1)'], '#9FF5DD'),
    'lavande': ('rgba(50,35,90,0.45)', ['rgba(240,232,255,1)', 'rgba(178,150,255,1)', 'rgba(255,210,140,1)', 'rgba(120,100,180,1)'], '#D6C2FF'),
    'corail': ('rgba(80,35,30,0.45)', ['rgba(255,236,222,1)', 'rgba(255,140,112,1)', 'rgba(140,220,255,1)', 'rgba(170,105,95,1)'], '#FFB59E'),
    'glacier': ('rgba(20,55,80,0.45)', ['rgba(236,250,255,1)', 'rgba(120,210,255,1)', 'rgba(200,255,250,1)', 'rgba(85,140,180,1)'], '#BDEBFF'),
    'emeraude': ('rgba(15,60,35,0.45)', ['rgba(226,255,232,1)', 'rgba(90,220,142,1)', 'rgba(255,230,140,1)', 'rgba(65,140,95,1)'], '#B6F5C8'),
    'cuivre': ('rgba(70,40,25,0.45)', ['rgba(255,232,212,1)', 'rgba(230,152,92,1)', 'rgba(160,220,255,1)', 'rgba(150,105,78,1)'], '#FFC79A'),
    'ambre': ('rgba(75,45,10,0.45)', ['rgba(255,246,222,1)', 'rgba(255,172,62,1)', 'rgba(255,115,95,1)', 'rgba(160,115,60,1)'], '#FFD27A'),
}
TONIQUES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A3', 'B3']

L_, H_ = 1080, 1920

PLANS = """import React from 'react';
import {Illusion} from '../formats/illusion';
import config from './config.json';
export const PLANS: [number, number, React.FC][] = [[0, (config as any).duree, Illusion]];
"""


def varier(famille, sujet, graine):
    """Tous les réglages d'une vidéo, tirés de la graine, dans des bornes qui restent belles et lisibles."""
    r = random.Random(graine); info = SJ.info(sujet)
    pal = r.choice(sorted(PALETTES))
    R = {'graine': graine, 'palette': pal, 'sens': r.choice([1, -1]), 'taille': round(r.uniform(2.9, 3.6), 2), 'alpha': 0.9,
         'musique': r.choice(MU.STYLES), 'tonique': r.choice(TONIQUES), 'suite': r.randrange(len(MU.SUITES)), 'tempo': r.randint(70, 92),
         'gamme': r.choice(['penta_majeure', 'penta_mineure', 'egyptienne', 'lydienne_penta'])}
    base_n = SJ.SUJETS.get(sujet, {}).get('n', 3600)
    if famille == 'tourne':
        R.update(tour=round(r.uniform(4.5, 7.0), 2), elevation=round(r.uniform(14, 26), 1), roulis=round(r.uniform(-8, 8), 1), n=int(base_n * r.uniform(0.9, 1.15)))
    elif famille == 'anneau':
        a = info['allure']
        R.update(tour=round(r.uniform(10, 13.5), 2), elevation=round(r.uniform(13, 20) + (8 if a in ('vol', 'avion') else 0), 1), roulis=0.0,
                 anneau_k=round(r.uniform(0.92, 1.08), 2), remplir=0.92, cycle=round(FA.CYCLES[a] * r.uniform(0.9, 1.12), 3),
                 hauteur_vol=0.08 if a in FA.EN_L_AIR else 0.0, n=int(base_n * r.uniform(0.85, 1.0)), taille=round(r.uniform(2.8, 3.3), 2))
    elif famille == 'bascule':
        R.update(tour=round(r.uniform(3.6, 5.0), 2), bascule=r.choice([14.0, 16.0, 18.0]), elevation=0.0, roulis=0.0, n=int(base_n * r.uniform(0.95, 1.2)))
    elif famille == 'necker':
        R.update(tour=round(r.uniform(6.0, 9.0), 2), elevation=round(r.uniform(18, 28), 1), roulis=round(r.uniform(-6, 6), 1), n=r.randint(2400, 3000), taille=round(r.uniform(2.6, 3.1), 2))
    elif famille == 'sphere':
        R.update(tour=round(r.uniform(5.0, 8.0), 2), elevation=round(r.uniform(14, 28), 1), roulis=round(r.uniform(-8, 8), 1), n=r.randint(2800, 4400),
                 bandes=r.choice([4, 6, 8]))
    elif famille == 'silhouette':
        R.update(tour=round(r.uniform(4.5, 6.5), 2), elevation=round(r.uniform(5, 10), 1), roulis=0.0, n=16000, taille=6.0,
                 silhouette=r.choice(['lune', 'lune', 'claire']))
    return R


def rayon_plein(scene, duree):
    """Silhouette : le plus petit rayon de point (en px) qui la remplit sans trou, mesuré sur plusieurs images."""
    from PIL import Image, ImageDraw, ImageFilter
    for r in (4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 8.0, 9.0, 10.0, 11.0):
        pire = 0.0
        for t in np.linspace(0, duree * 0.9, 5):
            p = scene.ecran(float(t)); im = Image.new('L', (L_, H_), 0); d = ImageDraw.Draw(im)
            for x, y in p: d.ellipse([x - r, y - r, x + r, y + r], fill=255)
            plein = np.asarray(im) > 0
            ferme = np.asarray(im.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))) > 0
            trous = (ferme & ~plein).sum() / max(1, plein.sum()); pire = max(pire, trous)
        if pire < 0.002: return r
    return 11.0


def calendrier(scene, phrases):
    """Cale les phrases sur le mouvement : chacune apparaît sur un battement (un demi-tour, un quart d'anneau, une pose)
    et reste au moins 5 s (7 s pour « changer de sens », le plus dur). -> ([[t0, t1, texte]…], durée)."""
    f = scene.famille; T = scene.periode()
    u = T / 4 if f in ('tourne', 'necker', 'sphere', 'silhouette') else T / 8   # quart de tour ; huitième d'anneau ou de bascule
    t = u * max(1, math.ceil(1.8 / u)); out = []
    for i, p in enumerate(phrases):
        long = 6.5 if i == 1 else (4.5 if i == len(phrases) - 1 else 5.0)
        d = u * math.ceil(long / u); out.append([round(t, 3), round(t + d, 3), p]); t += d
    fin = t
    plein = T * math.ceil(fin / T - 1e-6)            # une vidéo = un nombre entier de périodes : elle boucle sans à-coup
    duree = plein if plein - fin <= 4.0 else u * math.ceil(fin / u - 1e-6)
    duree = round(duree * 30) / 30                    # un nombre entier d'images
    out[-1][1] = round(duree, 3)
    return out, round(duree, 3)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('dossier'); a.add_argument('--compte', required=True)
    a.add_argument('--famille'); a.add_argument('--sujet'); a.add_argument('--graine', type=int)
    a.add_argument('--accroche'); a.add_argument('--defi'); a.add_argument('--sans-registre', action='store_true')
    o = a.parse_args(); t0 = time.time(); CI.pillow()
    D = pathlib.Path(o.dossier); C = pathlib.Path(o.compte)
    reg = [e for e in RG.charger(C) if pathlib.Path(e.get('dossier', '')).resolve() != D.resolve()]   # refaire la même vidéo est permis
    famille, sujet, graine = RG.tirer(C, reg, o.famille, o.sujet, o.graine)
    R = varier(famille, sujet, graine)
    scene = FA.Scene(famille, sujet, R)
    verbe = FA.VERBES.get(scene.allure or '', 'tourne')
    accroche = (o.accroche or DF.remplir(DF.accroche(graine, famille), sujet, R['sens'], verbe)).strip()
    if o.defi: phrases = [p.strip() for p in o.defi.split('|') if p.strip()]
    else:
        phrases = DF.suite(graine, sujet, famille, R['sens'], verbe, nombre=7 if graine % 4 == 0 else 6,
                           marche=scene.allure in ('quadrupede', 'bipede', 'dandine', 'insecte'))
        phrases = [p for p in phrases if CI.lignes(p, round(72 * 0.74)) <= 2]
    if not phrases: sys.exit('Le défi est vide.')
    # les textes écrits par Clap : jamais deux fois la même suite de phrases sur une chaîne (règle du propriétaire), et pas
    # la même accroche dans les 30 dernières vidéos (la banque d'essai, elle, n'est pas contrôlée : elle sert au premier passage)
    simple = lambda x: ' '.join(''.join(c for c in x.lower() if c.isalnum() or c == ' ').split())
    for e in reg:
        if o.defi and [simple(x) for x in e.get('defi', [])] == [simple(x) for x in phrases]:
            sys.exit(f"Cette suite de phrases a déjà servi sur cette chaîne (vidéo n° {e.get('n')}, {e.get('dossier', '')}) : écris-en une autre.")
    if o.accroche and any(simple(e.get('accroche', '')) == simple(accroche) for e in reg[-30:]):
        sys.exit('Cette accroche a déjà servi dans les 30 dernières vidéos de la chaîne : écris-en une autre.')
    # les textes : combien de lignes, et où commence la place du sujet (sous les textes)
    ta = CI.lignes(accroche, 72); td = max(CI.lignes(p, round(72 * 0.74)) for p in phrases)
    if ta > 3 or td > 2: sys.exit(f'Texte trop long (accroche {ta} lignes, défi {td} lignes au plus) : raccourcis-le.')
    haut = CI.bas_des_textes(ta, td) + 40
    defi, duree = calendrier(scene, phrases)
    scene.cadrer(duree, haut)
    if famille == 'silhouette': R['taille'] = rayon_plein(scene, duree)
    meta = scene.ecrire(D, duree)
    fond, couleurs, texte = PALETTES[R['palette']]
    centre_y = (haut + FA.BAS) / 2
    S = {'version': 2, 'famille': famille, 'sujet': sujet, 'graine': graine, 'mode': 'silhouette' if famille == 'silhouette' else 'lueur',
         'accroche': accroche, 'defi': defi, 'texte': texte, 'couleurs': couleurs, 'taille': R['taille'], 'alpha': R['alpha'],
         'echelle': round(scene.echelle, 4), 'fond': {'cx': 540, 'cy': round(centre_y), 'r': 700, 'couleur': fond}, **meta}
    if famille == 'silhouette':
        lune = R['silhouette'] == 'lune'; c1 = couleurs[1]; c0 = couleurs[0]
        rd = min(470, (FA.BAS - haut) / 2)
        S['silhouette'] = {'couleur': 'rgba(8,8,14,1)' if lune else c1,
                           'disque': {'cx': 540, 'cy': round(centre_y), 'r': round(rd), 'centre': c0.replace(',1)', ',0.95)'), 'bord': c1.replace(',1)', ',0.55)')} if lune else None}
        if not lune: S['silhouette'].pop('disque')
    (D / 'medias' / 'scene.json').write_text(json.dumps(S, ensure_ascii=False), encoding='utf-8')
    # le son : la musique et une note d'accent pile à chaque phrase (aucun bruit de pas)
    accents = [p[0] for p in defi]
    P = MU.composer(R['musique'], duree, accents, graine, R['tonique'], R['suite'], R['tempo'], R['gamme'])
    lufs = P.ecrire(D / 'voix_finale.wav')
    (D / 'minutage.json').write_text(json.dumps({'duree': duree, 'mots': []}), encoding='utf-8')
    couverture = CI.meilleur_temps(D, 0.3, defi[0][0] - 0.1)         # avant la 1re phrase, le sujet sous son meilleur jour
    (D / 'config.json').write_text(json.dumps({'duree': duree, 'couverture': couverture, 'musique': None, 'sons': [], 'sousTitres': 'aucun'}), encoding='utf-8')
    (D / 'plans.tsx').write_text(PLANS, encoding='utf-8')
    (D / 'phrases.txt').write_text(f"  0.00-{duree:6.2f} {accroche}\n" + ''.join(f"{t0:6.2f}-{t1:6.2f} {p}\n" for t0, t1, p in defi), encoding='utf-8')
    (D / 'evenements.json').write_text(json.dumps({'phrases': accents}), encoding='utf-8')
    (D / 'controle.txt').write_text("Vidéo sans voix (illusion d'optique) : rien à comparer.\n", encoding='utf-8')
    (D / 'reglages.json').write_text(json.dumps({'famille': famille, 'sujet': sujet, **R}, ensure_ascii=False, indent=1), encoding='utf-8')
    bilan = CI.verifier_donnees(D)
    if not bilan['ok']: sys.exit('Contrôle refusé : ' + ' ; '.join(bilan['erreurs']))
    if not o.sans_registre:
        RG.ajouter(C, {'famille': famille, 'sujet': sujet, 'graine': graine, 'dossier': str(D), 'accroche': accroche, 'defi': phrases,
                       'palette': R['palette'], 'musique': R['musique']})
    print(f"Illusion « {FA.FAMILLES[famille]} » : {SJ.info(sujet)['nom']}, graine {graine}, {duree} s, {len(defi)} phrases, "
          f"palette {R['palette']}, musique {R['musique']}. Son : {lufs} LUFS. {bilan['resume']} Calcul : {time.time() - t0:.1f} s")


if __name__ == '__main__':
    main()
