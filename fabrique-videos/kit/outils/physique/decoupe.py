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
le son : le choc de l'objet sur la planche, chaque coup de couteau, la pluie des cubes, posés à l'échantillon près, tous
de vrais enregistrements de la banque de bruitages),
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
# 12 décembre 2026 (« le couteau ne va pas assez vite pour le nombre de coupes qu'il fait ») : chaque coupe comptée se voit,
# au moins 0,08 s chacune (deux à trois images à 30 images par seconde, le rythme d'un chef qui coupe très vite) ; avant, la
# dernière manche en faisait une toutes les 1,2 image, et le compteur allait plus vite que le couteau
PAS_MIN = 0.08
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


def suite_manches(obj, manches, rng, total_s=None):
    """le nombre de coupes par axe à chaque manche : de 1 ou 2 jusqu'au plus grand qui reste sous CUBES_MAX, en croissant,
    et jamais plus de coupes que le couteau n'a le temps d'en faire à l'image (PAS_MIN par coupe, sur la durée de la vidéo)"""
    plafond = 1
    while nombre_cubes(obj, plafond + 1) <= CUBES_MAX and plafond < N_MAX: plafond += 1
    haut = int(round(plafond * rng.uniform(0.82, 1.0)))
    bas = int(rng.choice([1, 2]))

    def suite(h):
        S = []
        for i in range(manches):
            v = int(round(bas * (h / bas) ** (i / max(1, manches - 1))))
            S.append(max(v, S[-1] + 1) if S else v)
        return S
    S = suite(haut)
    while total_s is not None and haut > bas + manches and PAS_MIN * 3 * sum(S) > temps_des_coupes(S, total_s):
        haut -= 1; S = suite(haut)
    return S


def temps_des_coupes(suite, total_s):
    """le temps qui reste aux coupes, une fois ôtés ce qui ne dépend pas d'elles et la fin"""
    return total_s - TENUE_FIN - sum(fixe(n) for n in suite)


def vague_de(n):
    """le temps que met la vague (les cubes qui tombent de gauche à droite)"""
    return round(0.55 + 0.3 * min(1.0, n / 40), 4)


def fixe(n):
    """ce qui ne dépend pas des coupes : l'objet qui tombe, la vague, la chute des derniers cubes, le tas qu'on voit"""
    return DEBUT_COUPES + 0.3 + vague_de(n) + 0.08 + CHUTE + APRES


def repartir(suite, total_s):
    """le temps des coupes de chaque manche : au moins PAS_MIN par coupe (le couteau fait vraiment chaque coupe à l'image),
    puis le temps qui reste, plus pour les manches qui ont plus de coupes, mais jamais plus lent que 0,4 s par coupe (les
    premières manches ne traînent pas)"""
    reste = temps_des_coupes(suite, total_s)
    mins = [PAS_MIN * 3 * n for n in suite]
    poids = [(3 * n) ** 0.55 for n in suite]; lent = [max(m, 0.4 * 3 * n) for m, n in zip(mins, suite)]
    dc = list(mins); libres = list(range(len(suite)))
    while libres:
        P = sum(poids[i] for i in libres); R = reste - sum(dc[i] for i in range(len(suite)) if i not in libres) - sum(mins[i] for i in libres)
        R = max(0.0, R)
        trop = [i for i in libres if mins[i] + R * poids[i] / P > lent[i]]
        if not trop:
            for i in libres: dc[i] = mins[i] + R * poids[i] / P
            break
        for i in trop: dc[i] = lent[i]; libres.remove(i)
    return [round(max(0.25, d), 4) for d in dc]


# ---------------- le son : de vrais enregistrements, jamais un bruit calculé ----------------
# règle du propriétaire (12 décembre 2026 : « J'avais dit plus d'ancien bruitage d'avant, c'est vraiment pas beau niveau
# oreille ») : le couteau est la vraie lame qu'il a choisie à l'écoute pour « Devine l'image en pixels » (« lame-tranche-1 »),
# l'objet qui tombe sur la planche et la chute des dés (« des-tombent-1 », des pommes de terre versées, choisi à l'écoute :
# « a ») viennent de la banque de bruitages (Freesound CC0). Un son absent
# de la banque (installation abîmée) reste muet : jamais l'ancien bruit calculé à sa place.
from pixels import lire_lame, coup_de_lame  # noqa: E402

KIT = pathlib.Path(__file__).resolve().parents[2]
LAME, CHOCS, DES = 'lame-tranche-1', ('bois-choc-1', 'bois-choc-2', 'bois-choc-3'), 'des-tombent-1'


def plus_aigu(x, r):
    """le même son joué r fois plus vite (r > 1 : plus court et plus clair ; r < 1 : plus long et plus grave)"""
    return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)


def son_banque(ident):
    """le vrai enregistrement « ident » de la banque de bruitages, lu de son attaque à sa fin (ou None s'il manque)"""
    B = KIT / 'moteur' / 'public'
    try: C = commun.json.loads((B / 'bruitages' / 'catalogue.json').read_text(encoding='utf-8'))
    except Exception: return None
    f = next((B / x['fichier'] for x in C if x.get('id') == ident), None)
    return lire_lame(f) if f and f.exists() else None


def raccourci(x, d):
    """les d premières secondes d'un son, avec une fin douce (jamais un clic)"""
    y = x[:max(1, int(d * SR))].copy(); f = min(len(y) // 3, int(0.02 * SR))
    if f: y[-f:] *= np.linspace(1, 0, f)
    return y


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
    suite = suite_manches(obj, k, rng, total_s)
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
    piste = musique.Piste(duree)      # l'objet qui tombe sur la planche, dans une pièce
    couteau = musique.Piste(duree)    # le couteau reste sec, comme dans « Devine l'image en pixels »
    lame = son_banque(LAME)
    chocs = [c for c in (son_banque(i) for i in CHOCS) if c is not None]
    des = son_banque(DES)
    for m in manches:
        t0, n = m['debut'], m['n']
        if t0 > 0 and chocs: piste.poser(t0 + 0.42, raccourci(chocs[int(rng.integers(len(chocs)))], 0.5), gain=0.5)   # à la première manche, l'objet est déjà posé
        total = 3 * n; d = m['dc'] / total
        gain = 0.4 if d > 0.25 else (0.25 if d > 0.1 else 0.15)   # jamais trop fort ; quand les coups se serrent, chacun plus doux
        for i in range(total):
            axe = 'x' if i < n else 'z' if i < 2 * n else 'y'
            R = obj['R'][{'x': 0, 'z': 2, 'y': 1}[axe]]; v = -R + 2 * R * (i % n + 1) / (n + 1)
            tc = DEBUT_COUPES + m['dc'] * i / total + d * 0.55
            pan = (v / R) * 0.5 if axe == 'x' else 0.0
            if lame is not None: couteau.poser(t0 + max(DEBUT_COUPES + m['dc'] * i / total, tc - 0.07), coup_de_lame(rng, lame, d), gain=gain, pan=pan)
        # la chute des dés : UN vrai enregistrement de morceaux qui tombent ensemble, posé quand les premiers touchent
        # la planche (règle du propriétaire, 12 décembre 2026 : « C'est quoi ce son dégueulasse des cubes qui tombent », puis
        # « trouve un son qui irait bien avec la chute des dés ») ; jamais des centaines de petits chocs empilés (crépitement)
        if des is not None:
            c = max(1, m['cubes'])
            r = 0.9 + 0.25 * min(1.0, np.log10(c) / 4.5)         # peu de gros dés : plus grave ; des milliers de petits : plus clair
            g = 0.3 + 0.4 * min(1.0, np.log10(c) / 4.5)          # plus il y a de dés, plus la chute est pleine
            piste.poser(t0 + m['accord'] + 0.08, plus_aigu(des, r), gain=g)   # vu image par image : les dés du bas touchent la planche dès le passage de la vague
    piste.reverb(0.6, 0.06, 7000)
    piste.g += couteau.g; piste.d += couteau.d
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
