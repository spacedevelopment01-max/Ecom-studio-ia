#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : prépare une vidéo complète, sans voix et sans rien payer.

  python3 outils/illusions/fabriquer.py <dossier de la vidéo> --compte <dossier du compte>
        [--famille tourne|anneau|bascule|necker|sphere|silhouette] [--sujet cheval|mot:BRAVO|…] [--graine 1234]
        [--matiere fil|perles|papier] [--accroche "…"] [--defi "phrase 1|phrase 2|…"] [--sans-registre]
  python3 outils/rendu.py <dossier de la vidéo>                  (le rendu, environ 1 min 30 au processeur)
  python3 outils/illusions/controle_illusion.py <dossier>       (les contrôles, à relancer après le rendu)
  python3 outils/illusions/sans_musique.py <dossier>            (la version muette pour TikTok, video-tiktok.mp4)

Sans --famille ni --sujet, Clap tire au hasard une combinaison jamais faite sur la chaîne (registre
<compte>/illusions-faites.json), sans répéter la famille ni le sujet de la veille. La graine fixe tout le reste
(matière, décor, couleurs, vitesse, angle, musique) : même graine, même vidéo.

Écrit dans le dossier : medias/scene.json et medias/illusion.bin (lus par <Illusion> dans moteur/src/formats/illusion),
voix_finale.wav (la musique, -14 LUFS), minutage.json, config.json, plans.tsx, phrases.txt, evenements.json
(les temps des phrases), controle.txt.
"""
import argparse, json, math, pathlib, random, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import sujets as SJ, familles as FA, defis as DF, musique as MU, registre as RG, controle_illusion as CI

# les fils : leur couleur (un métal, ou un émail)
FILS = {'laiton': '#d8a03c', 'cuivre': '#c56f3c', 'argent': '#cfd3da', 'fer': '#59616e', 'ivoire': '#f6efdf', 'rouge': '#b8322c', 'bleu': '#1f4f8a', 'vert': '#1f6b52'}
METAL = ('laiton', 'cuivre', 'argent', 'fer')
# les murs : leur couleur, les fils qui s'y voient bien, et la couleur des perles d'un sujet d'une seule matière
MURS = {
    'platre': ('#dbcebd', ['fer', 'cuivre', 'bleu', 'rouge'], ['#c8402f', '#1f5f8a', '#2f7d5b', '#d98a1f']), 'velours': ('#323c5e', ['laiton', 'argent', 'ivoire', 'cuivre'], ['#f6efdf', '#f2b84b', '#f08a6b', '#9fd6cf']),
    'terre': ('#bf7856', ['ivoire', 'argent', 'bleu', 'vert'], ['#f6efdf', '#23405c', '#1f6b52']), 'sauge': ('#afbea0', ['fer', 'cuivre', 'rouge'], ['#c8402f', '#23405c', '#f6efdf']),
    'chene': ('#678179', ['ivoire', 'laiton', 'argent'], ['#f6efdf', '#f2b84b', '#f08a6b']), 'ardoise': ('#66727b', ['laiton', 'ivoire', 'argent', 'cuivre'], ['#f6efdf', '#f2b84b', '#8e2b2a']),
}
# les mondes de papier : la couleur des cartons découpés qui y ressortent
PAPIERS = {
    'fonds': ['#0f3d58', '#b8402f'], 'mer': ['#1f3a5f', '#8e2b2a'], 'savane': ['#54202a', '#23405c'], 'ferme': ['#8e2b2a', '#23405c', '#3b2a22'], 'foret': ['#1f4d38', '#7a3524'], 'neige': ['#24425f', '#a03434'],
    'desert': ['#6e2b2d', '#23524a'], 'ciel': ['#23405c', '#a03434'], 'nuit': ['#1a2048', '#4b2550'], 'ville': ['#46264a', '#23405c'], 'theatre': ['#2b1a2e', '#7a1c2c', '#1f4d48'],
}
# trois couleurs de perles (les formes ont des bandes) : la première, la deuxième, la touche
TRIOS = [('#c8402f', '#f6efdf', '#f2b84b'), ('#1f7a72', '#f6efdf', '#e8893a'), ('#23508a', '#f6efdf', '#e4614b'), ('#e8a72e', '#f6efdf', '#23405c'), ('#7a4a94', '#f6efdf', '#f2b84b'), ('#2f7d5b', '#f6efdf', '#e4614b'), ('#e4614b', '#23405c', '#f6efdf')]
TONIQUES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A3', 'B3']

PLANS = """import React from 'react';
import {Illusion} from '../formats/illusion';
import config from './config.json';
export const PLANS: [number, number, React.FC][] = [[0, (config as any).duree, Illusion]];
"""


def ecart_de_couleur(a, b):
    """À quel point deux couleurs se distinguent à l'œil (écart dans l'espace Lab : 0 = pareilles, 100 = noir et blanc)."""
    def lab(c):
        v = [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))]
        X, Y, Z = (sum(k * x for k, x in zip(l, v)) for l in ((0.4124, 0.3576, 0.1805), (0.2126, 0.7152, 0.0722), (0.0193, 0.1192, 0.9505))); f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
        x, y, z = f(X / 0.9505), f(Y), f(Z / 1.089); return 116 * y - 16, 500 * (x - y), 200 * (y - z)
    return math.dist(lab(a), lab(b))


def varier(famille, sujet, graine, matiere=None):
    """Tous les réglages d'une vidéo, tirés de la graine, dans des bornes qui restent belles et lisibles."""
    r = random.Random(graine); info = SJ.info(sujet); M = FA.matieres_de(famille, sujet)
    if matiere and matiere not in M: sys.exit(f"La matière « {matiere} » ne va pas avec « {info['nom']} » dans cette famille (au choix : {', '.join(M)}).")
    R = {'graine': graine, 'matiere': matiere or r.choice(M), 'sens': r.choice([1, -1]), 'musique': r.choice(MU.STYLES), 'tonique': r.choice(TONIQUES), 'suite': r.randrange(len(MU.SUITES)),
         'tempo': r.randint(70, 92), 'gamme': r.choice(['penta_majeure', 'penta_mineure', 'egyptienne', 'lydienne_penta']), 'remplir': 0.9}
    # le décor et les couleurs
    if R['matiere'] == 'papier': R['monde'] = info['monde']; R['teintes'] = [r.choice(PAPIERS[R['monde']])]; R['epais'] = 9
    else:
        # une bête de plusieurs couleurs les garde (ses perles, ou son fil émaillé) ; le mur est choisi pour qu'elle s'y détache
        fil = R['matiere'] == 'fil'; bete = info['couleurs'] if info['couleurs'] and (R['matiere'] == 'perles' or fil and len(info['couleurs']) > 1 and r.random() < 0.6) else None; forme = info['genre'] in ('forme', 'lettres')
        teintes = bete or (list(r.choice(TRIOS)) if R['matiere'] == 'perles' and forme else None); vu = {m: min(ecart_de_couleur(MURS[m][0], c) for c in teintes[:3]) if teintes else 99 for m in sorted(MURS)}
        R['monde'] = r.choice([m for m in vu if vu[m] >= min(34, max(vu.values()))]); _, fils, perles = MURS[R['monde']]
        if R['matiere'] == 'perles': R['teintes'] = teintes or [r.choice(perles)]; R['perle'] = round(r.uniform(9.5, 12.0) if forme else r.uniform(7.6, 9.0), 1); R['email'] = r.choice(['laque', 'laque', 'perle', 'bois'])
        else: R['fil'] = 'email' if bete else r.choice(fils if fil else [x for x in fils if x in METAL] or ['argent']); R['teintes'] = bete or [FILS[R['fil']]]; R['epais'] = round(r.uniform(5.2, 6.0) * (1.4 if info['genre'] in ('forme', 'lettres') else 1), 1) if fil else 17; R['ecart'] = round(r.uniform(19.0, 22.0), 1); R['trame'] = 1.25
    if famille == 'tourne': R.update(tour=round(r.uniform(4.6, 6.6), 2), elevation=round(r.uniform(10, 20), 1))
    elif famille == 'anneau':
        vole = bool(info['allure'] and SJ.ALLURES[info['allure']][2])
        R.update(tour=round(r.uniform(10, 13.5), 2), elevation=round(r.uniform(13, 19) + (6 if vole else 0), 1), anneau_k=round(r.uniform(0.92, 1.08), 2), hauteur_vol=0.08 if vole else 0.0, cycle=round(r.uniform(0.92, 1.1), 3))
    elif famille == 'bascule': R.update(tour=round(r.uniform(3.6, 5.0), 2), bascule=r.choice([14.0, 16.0, 18.0]), elevation=0.0)
    elif famille == 'necker': R.update(tour=round(r.uniform(6.0, 9.0), 2), elevation=round(r.uniform(18, 28), 1))
    elif famille == 'sphere': R.update(tour=round(r.uniform(5.0, 8.0), 2), elevation=round(r.uniform(14, 26), 1))
    elif famille == 'silhouette': R.update(tour=round(r.uniform(4.6, 6.4), 2), elevation=round(r.uniform(4, 9), 1))
    if sujet in SJ.ETALES and famille in ('tourne', 'silhouette'): R['elevation'] = round(r.uniform(34, 44), 1)
    if famille in ('tourne', 'silhouette') and info['allure']: R['cycle'] = round(r.uniform(1.0, 1.25), 3)   # il avance sur place
    return R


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


def dessiner(D, scene, graine, accroche, phrases):
    """Écrit medias/scene.json et medias/illusion.bin : tout ce que le dessin reçoit. -> (les phrases avec leurs temps, la durée)"""
    R, famille, sujet = scene.R, scene.famille, scene.sujet
    # les textes : combien de lignes, et où commence la place du sujet (sous les textes)
    ta = CI.lignes(accroche, 72); td = max(CI.lignes(p, 53) for p in phrases)
    if ta > 3 or td > 2: sys.exit(f'Texte trop long (accroche {ta} lignes, défi {td} lignes au plus) : raccourcis-le.')
    textes = CI.places(ta, td); defi, duree = calendrier(scene, phrases); scene.boucler(duree)
    scene.cadrer(duree, textes['bas'] + 30); meta = scene.ecrire(D, duree)
    S = {'version': 3, 'famille': famille, 'sujet': sujet, 'nom': SJ.info(sujet)['nom'], 'graine': graine, 'matiere': R['matiere'], 'monde': R['monde'], 'teintes': R['teintes'], 'metal': R.get('fil') in METAL,
         'gros': round((R['perle'] if R['matiere'] == 'perles' else R['epais']) * scene.finesse, 2), 'email': R.get('email'), 'accroche': accroche, 'defi': defi, 'textes': textes, 'echelle': round(scene.echelle, 4), **meta}
    (D / 'medias' / 'scene.json').write_text(json.dumps(S, ensure_ascii=False), encoding='utf-8')
    return defi, duree


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('dossier'); a.add_argument('--compte', required=True)
    a.add_argument('--famille'); a.add_argument('--sujet'); a.add_argument('--graine', type=int); a.add_argument('--matiere', choices=['fil', 'perles', 'papier', 'tiges'])
    a.add_argument('--accroche'); a.add_argument('--defi'); a.add_argument('--sans-registre', action='store_true')
    o = a.parse_args(); t0 = time.time(); CI.pillow()
    D = pathlib.Path(o.dossier); C = pathlib.Path(o.compte); o.sujet = SJ.trouver(o.sujet) if o.sujet else None
    reg = [e for e in RG.charger(C) if pathlib.Path(e.get('dossier', '')).resolve() != D.resolve()]   # refaire la même vidéo est permis
    famille, sujet, graine = RG.tirer(C, reg, o.famille, o.sujet, o.graine, o.matiere)
    if o.graine is None:   # si on peut : ni le décor ni la matière des deux dernières vidéos de la chaîne
        deja = lambda R: sum(2 * (e.get('monde') == R['monde']) + (e.get('matiere') == R['matiere']) for e in reg[-2:]); graine = min((graine + 7919 * k for k in range(12)), key=lambda g: deja(varier(famille, sujet, g, o.matiere)))
    R = varier(famille, sujet, graine, o.matiere)
    scene = FA.Scene(famille, sujet, R); allure = scene.allure or ''
    verbe = SJ.ALLURES[allure][0] if allure else 'tourne'
    accroche = (o.accroche or DF.remplir(DF.accroche(graine, famille), sujet, R['sens'], verbe)).strip()
    if o.defi: phrases = [p.strip() for p in o.defi.split('|') if p.strip()]
    else:
        phrases = DF.suite(graine, sujet, famille, R['sens'], verbe, nombre=7 if graine % 4 == 0 else 6, marche=allure in ('marche', 'galope', 'dandine'))
        phrases = [p for p in phrases if CI.lignes(p, 53) <= 2]
    if not phrases: sys.exit('Le défi est vide.')
    # les textes écrits par Clap : jamais deux fois la même suite de phrases sur une chaîne (règle du propriétaire), et pas
    # la même accroche dans les 30 dernières vidéos (la banque d'essai, elle, n'est pas contrôlée : elle sert au premier passage)
    simple = lambda x: ' '.join(''.join(c for c in x.lower() if c.isalnum() or c == ' ').split())
    for e in reg:
        if o.defi and [simple(x) for x in e.get('defi', [])] == [simple(x) for x in phrases]:
            sys.exit(f"Cette suite de phrases a déjà servi sur cette chaîne (vidéo n° {e.get('n')}, {e.get('dossier', '')}) : écris-en une autre.")
    if o.accroche and any(simple(e.get('accroche', '')) == simple(accroche) for e in reg[-30:]):
        sys.exit('Cette accroche a déjà servi dans les 30 dernières vidéos de la chaîne : écris-en une autre.')
    defi, duree = dessiner(D, scene, graine, accroche, phrases)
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
    (D / 'medias' / 'nuage.bin').unlink(missing_ok=True)   # le fichier d'une ancienne version de cette vidéo
    bilan = CI.verifier_donnees(D)
    if not bilan['ok']: sys.exit('Contrôle refusé : ' + ' ; '.join(bilan['erreurs']))
    if not o.sans_registre:
        RG.ajouter(C, {'famille': famille, 'sujet': sujet, 'graine': graine, 'dossier': str(D), 'accroche': accroche, 'defi': phrases, 'matiere': R['matiere'], 'monde': R['monde'], 'musique': R['musique']})
    print(f"Illusion « {FA.FAMILLES[famille]} » : {SJ.info(sujet)['nom']}, en {FA.MATIERES[R['matiere']]}, graine {graine}, {duree} s, {len(defi)} phrases, "
          f"décor {R['monde']}, musique {R['musique']}. Son : {lufs} LUFS. {bilan['resume']} Calcul : {time.time() - t0:.1f} s")


if __name__ == '__main__':
    main()
