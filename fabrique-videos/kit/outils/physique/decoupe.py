#!/usr/bin/env python3
"""« La découpe satisfaisante » (style decoupe) : un objet en 3D coupé de plus en plus finement, manche après manche, qui
s'effondre en petits cubes. Sans voix, gratuit, calculé sur l'ordinateur (numpy seul).

    python3 outils/physique/decoupe.py <dossier_video> --graine auto --compte <compte>
        [--objet oignon|pomme|orange|citron|pasteque|kiwi|savon|concombre]   (sinon la graine choisit, en évitant les derniers)
        [--duree tres_courte|courte|moyenne]   (20 s en 4 manches, 36 s en 6, 58 s en 8 ; plus long devient « moyenne »)
        [--accroche "…"] [--fin "…"]           (sinon tirées par la graine)
    python3 outils/physique/decoupe.py <dossier_video> --objet savon --apercu <sortie.png> [--graine …]
        -> seulement une image fixe (la dernière manche, au moment où l'objet s'effondre), sans rien noter : pour les
           3 accroches de nouvelle_video. Le calcul se fait dans un sous-dossier jetable.

Il écrit tout : medias/decoupe.json (l'objet, l'ambiance, les manches et leurs temps, l'accroche), voix_finale.wav (tout
le son : le choc de l'objet sur la planche, chaque coup de couteau, la pluie des cubes, posés à l'échantillon près),
plans.tsx (rien à écrire à la main), config.json (« sousTitres »: « aucun », « musique »: null), minutage.json sans mots,
phrases.txt, physique.json, et note la graine dans le registre du compte (physique-faites.json).
Les compteurs sont justes : le nombre de coupes et de cubes vient de la même grille que la 3D
(moteur/src/formats/decoupe.tsx, mêmes formules).
"""
import math, pathlib, shutil, subprocess, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402

SR = musique.SR
# le catalogue : même liste, mêmes rayons et mêmes formes que OBJETS dans moteur/src/formats/decoupe.tsx
OBJETS = {
    'oignon':    {'forme': 'ell',   'R': (1.0, 0.9, 1.0),    'son': 'croquant', 'nom': 'un oignon rouge'},
    'pomme':     {'forme': 'ell',   'R': (1.0, 0.88, 1.0),   'son': 'croquant', 'nom': 'une pomme'},
    'orange':    {'forme': 'ell',   'R': (1.0, 0.96, 1.0),   'son': 'juteux',   'nom': 'une orange'},
    'citron':    {'forme': 'ell',   'R': (1.15, 0.8, 0.8),   'son': 'juteux',   'nom': 'un citron'},
    'pasteque':  {'forme': 'ell',   'R': (1.22, 0.86, 0.86), 'son': 'juteux',   'nom': 'une pastèque'},
    'kiwi':      {'forme': 'ell',   'R': (1.1, 0.78, 0.78),  'son': 'juteux',   'nom': 'un kiwi'},
    'savon':     {'forme': 'boite', 'R': (1.0, 0.62, 0.78),  'son': 'craie',    'nom': 'un savon'},
    'concombre': {'forme': 'cyl',   'R': (1.2, 0.5, 0.5),    'son': 'croquant', 'nom': 'un concombre'},
}
TEINTES_SAVON = ['#b9a3e3', '#f4a7b9', '#9fe2c4', '#f6e58d', '#9cc9f0']
AMBIANCES = ['noyer', 'ardoise', 'lin']
PALIERS = {'tres_courte': (20.0, 4), 'courte': (36.0, 6), 'moyenne': (58.0, 8)}   # durée totale, nombre de manches
# 3.11, après le premier essai (« encore plus de découpe en plus petit ») : jusqu'à environ 120 000 cubes à la dernière manche
CUBES_MAX, N_MAX = 120000, 64
DEBUT_COUPES, CHUTE, TENUE_FIN = 0.75, 0.55, 1.5
# le tas reste ce temps-là à l'écran, puis l'objet suivant tombe : jamais d'attente (« le temps entre les découpes quand les
# dés tombent, c'est beaucoup trop ») ; tout le reste du temps va aux coupes
APRES = 0.4
SONIE = -22.0   # la vidéo finie : bien plus bas que les vidéos parlées (-14), un bruit de couteau fort agresse l'oreille

ACCROCHES = [
    'Jusqu’à {coupes} coups de couteau. Combien de cubes ?',
    '{Nom} coupé{e} de plus en plus fin. Tu devines le total ?',
    '{manches} manches, toujours plus de coupes. Combien à la fin ?',
    'À ton avis, combien de cubes dans {nom} ?',
    '{coupes} coupes à la dernière manche. Tu paries combien ?',
]
FINS = ['Tu avais parié sur combien ?', 'Tu étais loin ?', 'Tu l’avais deviné ?']


# ---------------- la grille (mêmes formules que lesCubes dans decoupe.tsx) ----------------
def profondeur(forme, R, x, y, z):
    A, B, C = R
    if forme == 'ell': return np.sqrt((x / A) ** 2 + (y / B) ** 2 + (z / C) ** 2)
    if forme == 'boite': return np.maximum(np.maximum(np.abs(x) / A, np.abs(y) / B), np.abs(z) / C)
    return np.maximum(np.abs(x) / A, np.sqrt((y / B) ** 2 + (z / C) ** 2))


def grille(obj, n):
    """les centres x des cubes d'une manche à n coupes par axe (même ordre de calcul que le moteur)"""
    A, B, C = obj['R']; k = n + 1
    sx, sy, sz = 2 * A / k, 2 * B / k, 2 * C / k
    i = np.arange(k, dtype=float)
    X, Y, Z = np.meshgrid(-A + sx * (i + 0.5), -B + sy * (i + 0.5), -C + sz * (i + 0.5), indexing='ij')
    garde = profondeur(obj['forme'], obj['R'], X, Y, Z) <= 1
    return X[garde]


def nombre_cubes(obj, n):
    return int(len(grille(obj, n)))


def suite_manches(obj, manches, rng):
    """le nombre de coupes par axe à chaque manche : de 1 ou 2 jusqu'au plus grand qui reste sous CUBES_MAX, en croissant"""
    plafond = 1
    while nombre_cubes(obj, plafond + 1) <= CUBES_MAX and plafond < N_MAX: plafond += 1
    haut = int(round(plafond * rng.uniform(0.82, 1.0)))
    bas = int(rng.choice([1, 2]))
    S = []
    for i in range(manches):
        v = int(round(bas * (haut / bas) ** (i / max(1, manches - 1))))
        S.append(max(v, S[-1] + 1) if S else v)
    return S


def vague_de(n):
    """le temps que met la vague (les cubes qui tombent de gauche à droite)"""
    return round(0.55 + 0.3 * min(1.0, n / 40), 4)


def fixe(n):
    """ce qui ne dépend pas des coupes : l'objet qui tombe, la vague, la chute des derniers cubes, le tas qu'on voit"""
    return DEBUT_COUPES + 0.3 + vague_de(n) + 0.08 + CHUTE + APRES


def repartir(suite, total_s):
    """le temps des coupes de chaque manche : tout le temps qui reste, plus pour les manches qui ont plus de coupes, mais
    jamais plus lent que 0,4 s par coupe (les premières manches ne traînent pas)"""
    reste = total_s - TENUE_FIN - sum(fixe(n) for n in suite)
    poids = [(3 * n) ** 0.55 for n in suite]; lent = [0.4 * 3 * n for n in suite]
    dc = [0.0] * len(suite); libres = list(range(len(suite)))
    while libres:
        P = sum(poids[i] for i in libres); R = reste - sum(dc[i] for i in range(len(suite)) if i not in libres)
        trop = [i for i in libres if R * poids[i] / P > lent[i]]
        if not trop:
            for i in libres: dc[i] = R * poids[i] / P
            break
        for i in trop: dc[i] = lent[i]; libres.remove(i)
    return [round(max(0.25, d), 4) for d in dc]


# ---------------- le son (bruit filtré, numpy seul) ----------------
def bande(x, f1, f2):
    return musique.filtre(x, f1, f2)


def env(n, tau):
    return np.exp(-np.arange(n) / (tau * SR))


def coup(profil, rng):
    """un coup de couteau : le craquement de la matière (couches qui cèdent), puis le bois de la planche"""
    n = int(0.11 * SR)
    if profil == 'craie':   # le savon : un grattement sec, fait de mille petits éclats
        x = np.zeros(n)
        for _ in range(60):
            k = int(rng.uniform(0, 0.085) * SR); m = int(0.002 * SR)
            x[k:k + m] += rng.standard_normal(m) * env(m, 0.0006) * rng.uniform(0.3, 1)
        return bande(x, 2200, 8000) * 1.2
    haut, bas = (1300, 5500) if profil == 'croquant' else (700, 4200)
    x = bande(rng.standard_normal(n), haut, bas) * env(n, 0.014)
    for _ in range(5 if profil == 'croquant' else 3):   # les couches qui cèdent
        k = int(rng.uniform(0.002, 0.04) * SR); m = int(0.006 * SR)
        x[k:k + m] += bande(rng.standard_normal(m), haut + 600, bas + 1500)[:m] * env(m, 0.0015) * 0.8
    if profil == 'juteux':   # le jus : un petit bruit mouillé, plus grave
        m = int(0.08 * SR); w = bande(rng.standard_normal(m), 300, 2200) * env(m, 0.02)
        w *= 0.6 + 0.4 * np.sin(np.arange(m) / SR * 2 * math.pi * rng.uniform(35, 60))
        x[:m] += w * 0.7
    return x


def bois(rng):
    n = int(0.06 * SR); t = np.arange(n) / SR
    return np.sin(2 * math.pi * rng.uniform(190, 230) * t) * np.exp(-t / 0.018) * 0.55 + bande(rng.standard_normal(n), 400, 3000) * env(n, 0.004) * 0.3


def choc(rng):
    n = int(0.25 * SR); t = np.arange(n) / SR
    return np.sin(2 * math.pi * 95 * t) * np.exp(-t / 0.05) + bande(rng.standard_normal(n), 200, 1500) * np.exp(-t / 0.02) * 0.4


def grain(profil, rng):
    n = int(0.014 * SR)
    f1, f2 = {'croquant': (1600, 6500), 'juteux': (1000, 4800), 'craie': (2400, 8000)}[profil]
    return bande(rng.standard_normal(n), f1, f2) * env(n, 0.0022)


# ---------------- le calcul ----------------
def calculer(D, a, noter=True):
    D = pathlib.Path(D); D.mkdir(parents=True, exist_ok=True)
    graine = commun.choisir_graine(a, 'decoupe', D.name)
    rng = np.random.default_rng(graine)
    objet = a.get('objet')
    if not objet:
        recents = [x.get('resume', '').split(',')[0] for x in commun.registre(a['compte']).get('decoupe', [])[-4:]] if a.get('compte') else []
        libres = [o for o in OBJETS if o not in recents] or list(OBJETS)
        objet = str(rng.choice(libres))
    if objet not in OBJETS: sys.exit(f'Objet inconnu « {objet} ». Possibles : {", ".join(OBJETS)}')
    obj = OBJETS[objet]
    palier = a.get('duree') if a.get('duree') in PALIERS else ('courte' if not a.get('duree') else 'moyenne')
    total_s, k = PALIERS[palier]
    suite = suite_manches(obj, k, rng)
    manches, debut = [], 0.0
    for i, (n, dc) in enumerate(zip(suite, repartir(suite, total_s))):
        vague = vague_de(n); accord = round(DEBUT_COUPES + dc + 0.3, 4)
        d = fixe(n) + dc + (TENUE_FIN if i == k - 1 else 0)
        manches.append({'n': n, 'debut': round(debut, 4), 'duree': round(d, 4), 'coupes': 3 * n, 'cubes': nombre_cubes(obj, n),
                        'dc': dc, 'accord': accord, 'vague': vague})
        debut += d
    duree = round(debut, 2)
    der = manches[-1]
    mots = {'coupes': der['coupes'], 'manches': k, 'nom': obj['nom'], 'Nom': obj['nom'][0].upper() + obj['nom'][1:], 'e': 'e' if obj['nom'].startswith('une') else ''}
    accroche = a.get('accroche') or str(rng.choice(ACCROCHES)).format(**mots)
    fin = a.get('fin') or str(rng.choice(FINS))
    scene = {'format': 'decoupe', 'graine': graine, 'objet': objet, 'teinte': str(rng.choice(TEINTES_SAVON)),
             'ambiance': str(rng.choice(AMBIANCES)), 'accroche': accroche, 'fin': fin, 'duree': duree, 'chute': CHUTE,
             'debutCoupes': DEBUT_COUPES, 'balancement': round(float(rng.uniform(0, 6.28)), 3), 'manches': manches}
    commun.ecrire_json(D / 'medias' / 'decoupe.json', scene, joli=True)

    # ---------- le son ----------
    piste = musique.Piste(duree)
    profil = obj['son']; A = obj['R'][0]
    banque = {'coup': [coup(profil, rng) for _ in range(16)], 'bois': [bois(rng) for _ in range(8)], 'grain': [grain(profil, rng) for _ in range(32)]}
    for m in manches:
        t0, n = m['debut'], m['n']
        if t0 > 0: piste.poser(t0 + 0.42, choc(rng), gain=0.9)   # à la première manche, l'objet est déjà posé
        total = 3 * n; force = 1.0 if total < 20 else 0.75 if total < 50 else 0.55
        for i in range(total):
            axe = 'x' if i < n else 'z' if i < 2 * n else 'y'
            R = obj['R'][{'x': 0, 'z': 2, 'y': 1}[axe]]; v = -R + 2 * R * (i % n + 1) / (n + 1)
            d = m['dc'] / total; tc = DEBUT_COUPES + m['dc'] * i / total + d * 0.55
            pan = (v / R) * 0.5 if axe == 'x' else 0.0
            piste.poser(t0 + max(DEBUT_COUPES + m['dc'] * i / total, tc - 0.07), banque['coup'][int(rng.integers(16))], gain=force * 0.8, pan=pan)
            if axe != 'y': piste.poser(t0 + tc, banque['bois'][int(rng.integers(8))], gain=force * 0.7, pan=pan)
        # la pluie des cubes : un grain par cube qui touche la planche (au plus 2 500 : au-delà, l'oreille n'entend qu'une averse)
        xs = grille(obj, n)
        garde = xs if len(xs) <= 2500 else rng.choice(xs, 2500, replace=False)
        g = 0.9 if len(xs) < 40 else 0.5 if len(xs) < 400 else 0.22
        for x in garde:
            t = t0 + m['accord'] + m['vague'] * (x + A) / (2 * A) + rng.uniform(0, 0.08) + CHUTE * rng.uniform(0.85, 1.0)
            piste.poser(t, banque['grain'][int(rng.integers(32))], gain=g * rng.uniform(0.5, 1.0), pan=float(x / A) * 0.6)
    piste.reverb(1.2, 0.12, 7000)
    lufs = piste.ecrire(D / 'voix_finale.wav', lufs=SONIE, crete_db=-8.0)   # des coups secs : crêtes tenues basses
    couverture = der['debut'] + der['accord'] + der['vague'] * 0.45
    commun.preparer_sans_voix(D, duree, couverture=couverture, phrases=f'0.0\t{accroche}\n{duree - 2.2:.1f}\t{fin}\n')
    cfg = commun.json.loads((D / 'config.json').read_text(encoding='utf-8')); cfg['sonie'] = SONIE   # lu par outils/rendu.py
    commun.ecrire_json(D / 'config.json', cfg, joli=True)
    (D / 'plans.tsx').write_text(
        "// La découpe satisfaisante : tout vient du calcul (outils/physique/decoupe.py, medias/decoupe.json).\n"
        "// <Decoupe accroche=\"…\" fin=\"…\" /> change les textes sans refaire le calcul.\n"
        "import React from 'react';\nimport {Decoupe} from '../formats/decoupe';\n\n"
        f"export const PLANS: [number, number, React.FC][] = [[0, {duree}, () => <Decoupe />]];\n", encoding='utf-8')
    resume = f"{objet}, {k} manches, {der['coupes']} coupes, {der['cubes']} cubes"
    commun.resume_physique(D, 'decoupe', graine, 0, {'objet': objet, 'palier': palier, 'duree': duree, 'manches': [m['n'] for m in manches],
                                                     'coupes': der['coupes'], 'cubes': der['cubes'], 'accroche': accroche, 'fin': fin,
                                                     'couverture': round(couverture, 2), 'lufs': lufs})
    if noter: commun.noter_graine(a.get('compte'), 'decoupe', graine, D.name, resume)
    print(f'{obj["nom"].capitalize()}, {k} manches ({", ".join(str(m["n"]) for m in manches)} coupes par sens), '
          f'{der["cubes"]} cubes à la fin, vidéo de {duree} s ({palier}), son à {lufs} LUFS. Accroche : « {accroche} »')
    return scene, couverture


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0])
    if a.get('apercu'):
        T = D / f'.apercu-{a.get("objet") or "objet"}'
        if T.exists(): shutil.rmtree(T)
        _, couv = calculer(T, a, noter=False)
        subprocess.run([sys.executable, str(commun.RACINE / 'outils' / 'rendu.py'), str(T), '--images', f'{couv:.1f}'], check=True)
        im = next((T / 'images').glob('*.jpg'))
        sortie = pathlib.Path(a['apercu']); sortie.parent.mkdir(parents=True, exist_ok=True)
        if sortie.suffix.lower() == '.png':
            from PIL import Image
            Image.open(im).save(sortie)
        else:
            shutil.copy(im, sortie)
        shutil.rmtree(T, ignore_errors=True)
        print(f'Aperçu : {sortie}')
        return
    calculer(D, a)


if __name__ == '__main__': main()
