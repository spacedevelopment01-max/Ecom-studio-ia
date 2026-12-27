#!/usr/bin/env python3
"""« La découpe satisfaisante » (style decoupe) : dans une vraie cuisine, un couteau de chef coupe un fruit, un gâteau ou la
Terre entière de plus en plus finement, manche après manche ; à chaque manche tout s'écroule en morceaux. Sans voix, gratuit,
calculé sur l'ordinateur (numpy seul).

    python3 outils/physique/decoupe.py <dossier_video> --graine auto --compte <compte>
        [--objet pomme|orange|citron|citronvert|kiwi|pasteque|oignon|grenade|avocat|concombre|savon|terre|bonbon|gateau]
        [--cuisine campagne|bistrot|mer|chef|marche|jardin] [--couteau chef|nakiri]
                                               (sinon la graine choisit, en évitant ceux des dernières vidéos de la chaîne)
        [--duree tres_courte|courte|moyenne]   (20 s en 4 manches, 36 s en 6, 58 s en 8 ; plus long devient « moyenne »)
        [--accroche "…"] [--fin "…"]           (sinon tirées par la graine ; un nombre de coupes écrit dans l'accroche est tenu :
                                                « Jusqu'à 105 coups de couteau » -> 105 coupes à la dernière manche)
        [--comme <image d'accroche>]           (la vidéo reprend tout ce que montrait cette image : l'objet, la cuisine, le
                                                couteau, les coupes, l'accroche)
    python3 outils/physique/decoupe.py <dossier_video> --objet savon --apercu <sortie.png> [--graine …]
        -> seulement une image fixe (la dernière manche, au moment où l'objet s'écroule), et sa fiche <sortie>.json pour
           --comme, sans rien noter : pour les 3 accroches de nouvelle_video. Le calcul se fait dans un sous-dossier jetable.

Il écrit tout : medias/decoupe.json (l'objet, la cuisine, le couteau, les manches et leurs temps, l'accroche), voix_finale.wav
(tout le son : le choc de l'objet sur la planche, chaque coup de couteau, la pluie des morceaux, posés à l'échantillon près,
tous de vrais enregistrements de la banque de bruitages), plans.tsx (rien à écrire à la main), config.json (« sousTitres »:
« aucun », « musique »: null), minutage.json sans mots, phrases.txt, physique.json, et note la graine dans le registre du
compte (physique-faites.json).
Les compteurs sont justes : le nombre de coupes et de morceaux vient de la même forme et de la même règle que l'image
(moteur/public/objets/decoupe/<objet>.json, la vraie forme de l'objet ; moteur/src/formats/decoupe/morceaux.ts, casesDe).
"""
import functools, math, pathlib, re, shutil, subprocess, sys, unicodedata
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402

SR = musique.SR
# les objets qu'on sait couper : chacun a sa photo, sa peau et sa vraie forme dans moteur/public/objets/decoupe, et sa chair dans moteur/src/formats/decoupe/chairs.ts
OBJETS = {
    'pomme': 'une pomme', 'orange': 'une orange', 'citron': 'un citron', 'citronvert': 'un citron vert', 'kiwi': 'un kiwi',
    'pasteque': 'une pastèque', 'oignon': 'un oignon rouge', 'grenade': 'une grenade', 'avocat': 'un avocat',
    'concombre': 'un concombre', 'savon': 'un savon', 'terre': 'la Terre', 'bonbon': 'un bonbon géant',
    'gateau': 'un gâteau arc-en-ciel',
}
AUTREMENT = {'oignonrouge': 'oignon', 'lime': 'citronvert', 'planete': 'terre', 'planeteterre': 'terre', 'globe': 'terre', 'bonbongeant': 'bonbon',
             'gateauarcenciel': 'gateau', 'arcenciel': 'gateau', 'melondeau': 'pasteque', 'concombres': 'concombre'}
CUISINES = ['campagne', 'bistrot', 'mer', 'chef', 'marche', 'jardin']   # même liste que CUISINES dans moteur/src/formats/decoupe.tsx
COUTEAUX = ['chef', 'nakiri']
TEINTES_SAVON = ['#b9a3e3', '#f4a7b9', '#9fe2c4', '#f6e58d', '#9cc9f0']
PALIERS = {'tres_courte': (20.0, 4), 'courte': (36.0, 6), 'moyenne': (58.0, 8)}   # durée totale, nombre de manches
# 3.11, après le premier essai (« encore plus de découpe en plus petit ») : jusqu'à environ 120 000 morceaux à la dernière manche
MORCEAUX_MAX, N_MAX = 120000, 64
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
    'Jusqu’à {coupes} coups de couteau. Combien de morceaux ?',
    '{Nom} en tout petits morceaux : tu dirais combien ?',
    '{Nom} coupé{e} de plus en plus fin. Tu devines le total ?',
    '{manches} manches, toujours plus de coupes. Combien à la fin ?',
    'À ton avis, combien de morceaux dans {nom} ?',
    '{coupes} coupes à la dernière manche. Tu paries combien ?',
]
FINS = ['Tu avais parié sur combien ?', 'Tu étais loin ?', 'Tu l’avais deviné ?']


# la peau de la Terre est faite de vraies photos prises d'en haut : leur licence demande ce crédit dans la description (le même que outils/carte.py)
CREDITS = {'terre': 'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0'}


def lequel(mot, possibles, quoi):
    """« Pastèque », « un citron vert », « la Terre » -> le nom que l'outil connaît ; un nom inconnu arrête tout, avec la liste"""
    m = re.sub(r'[^a-z]', '', re.sub(r"^\s*(?:(?:une|un|les|le|la|des|du)\s+|l['’]\s*)", '', ''.join(c for c in unicodedata.normalize('NFD', str(mot).lower()) if unicodedata.category(c) != 'Mn')))
    m = AUTREMENT.get(m, m)
    if m not in possibles and m[:-1] in possibles: m = m[:-1]
    if m not in possibles: sys.exit(f'{quoi} « {mot} ». Possibles : {", ".join(possibles)}')
    return m


# ---------------- les morceaux (la vraie forme de l'objet, et la même règle que casesDe dans formats/decoupe/morceaux.ts) ----------------
KIT = pathlib.Path(__file__).resolve().parents[2]
NU, NV = 96, 48


@functools.lru_cache(maxsize=None)
def forme(objet):
    """les demi-tailles de l'objet, et la distance de son centre à sa peau dans 96 × 48 directions (relevées dans l'atelier)"""
    F = commun.json.loads((KIT / 'moteur' / 'public' / 'objets' / 'decoupe' / f'{objet}.json').read_text(encoding='utf-8'))
    return tuple(F['R']), np.array(F['rayons'], dtype=float)


def profondeur(objet, x, y, z):
    """0 au centre, 1 sur la peau, plus grand dehors"""
    T = forme(objet)[1]; r = np.sqrt(x * x + y * y + z * z); milieu = r < 1e-9; q = np.where(milieu, 1.0, r)
    u = np.arctan2(z, x) / (2 * math.pi) * NU - 0.5; v = np.arccos(np.clip(y / q, -1, 1)) / math.pi * NV - 0.5
    u = np.where(u < 0, u + NU, u); v = np.clip(v, 0, NV - 1.001)
    fu, j = np.floor(u), np.floor(v).astype(int); a, b, i = u - fu, v - j, fu.astype(int) % NU; k, s = j * NU, np.where(i + 1 == NU, 0, i + 1)
    R = (T[k + i] * (1 - a) + T[k + s] * a) * (1 - b) + (T[k + NU + i] * (1 - a) + T[k + NU + s] * a) * b
    return np.where(milieu, 0.0, r / R)


def axes_de(objet, n):
    """les 3n coupes d'une manche, partagées entre la longueur, la hauteur et la profondeur pour que les morceaux soient de
    vrais dés : un concombre est coupé bien plus de fois dans sa longueur"""
    R = forme(objet)[0]; juste = [(3 * n + 3) * r / sum(R) for r in R]; k = [max(2, int(x)) for x in juste]
    while sum(k) < 3 * n + 3: i = max(range(3), key=lambda c: juste[c] - k[c]); k[i] += 1
    while sum(k) > 3 * n + 3: i = max((c for c in range(3) if k[c] > 2), key=lambda c: k[c] - juste[c]); k[i] -= 1
    return [x - 1 for x in k]


def nombre_morceaux(objet, axes):
    """combien de morceaux : chaque case de la découpe où il y a de l'objet (son milieu, ou un de ses 27 points)"""
    R = forme(objet)[0]; k = [a + 1 for a in axes]; s = [2 * r / c for r, c in zip(R, k)]
    X, Y, Z = (g.ravel() for g in np.meshgrid(*[-r + p * (np.arange(c, dtype=float) + 0.5) for r, p, c in zip(R, s, k)], indexing='ij'))
    dehors = profondeur(objet, X, Y, Z) > 1; n = int(len(X) - dehors.sum()); X, Y, Z = X[dehors], Y[dehors], Z[dehors]; P = (-0.36, 0.0, 0.36)
    for q in range(27):
        if not len(X): break
        dehors = profondeur(objet, X + P[q % 3] * s[0], Y + P[q // 3 % 3] * s[1], Z + P[q // 9] * s[2]) > 1
        n += int(len(X) - dehors.sum()); X, Y, Z = X[dehors], Y[dehors], Z[dehors]
    return n


@functools.lru_cache(maxsize=None)
def plafond(objet):
    """la découpe la plus fine permise : le plus grand nombre de coupes par sens qui reste sous MORCEAUX_MAX"""
    bas, haut = 1, N_MAX
    while bas < haut:
        m = (bas + haut + 1) // 2
        if nombre_morceaux(objet, axes_de(objet, m)) <= MORCEAUX_MAX: bas = m
        else: haut = m - 1
    return bas


def nombres_dits(accroche):
    """ce que l'accroche annonce : « Jusqu'à 105 coups de couteau » -> {'coupes': 105} ; « 6 manches » -> {'manches': 6}"""
    return {('manches' if quoi == 'manche' else 'coupes'): int(re.sub(r'\D', '', n)) for n, quoi in re.findall(r'(\d[\d\s]*)\s*(coup|coupe|manche)s?\b', accroche.lower())}


def suite_manches(objet, manches, rng, total_s=None, voulu=None):
    """le nombre de coupes par sens (en moyenne) à chaque manche : de 1 ou 2 jusqu'au plus grand permis, en croissant, et
    jamais plus de coupes que le couteau n'a le temps d'en faire à l'image (PAS_MIN par coupe, sur la durée de la vidéo).
    voulu : le nombre de coupes de la dernière manche, quand l'accroche l'annonce"""
    haut = int(round(plafond(objet) * rng.uniform(0.82, 1.0)))
    bas = int(rng.choice([1, 2]))

    def suite(h, bas=bas):
        S = []
        for i in range(manches):
            v = int(round(bas * (h / bas) ** (i / max(1, manches - 1))))
            S.append(max(v, S[-1] + 1) if S else v)
        return S
    if voulu is not None:   # l'accroche dit vrai, ou le calcul s'arrête
        tient = {S[-1]: S for b in (3 - bas, bas) for S in (suite(h, b) for h in range(manches + 1, plafond(objet) + 1)) if total_s is None or PAS_MIN * 3 * sum(S) <= temps_des_coupes(S, total_s)}
        if voulu % 3 or voulu // 3 not in tient: sys.exit(f'L’accroche annonce {voulu} coupes, mais avec cet objet et cette durée la dernière manche en a de {3 * min(tient)} à {3 * max(tient)}, toujours un multiple de 3 : change le nombre, ou écris une accroche sans nombre.')
        return tient[voulu // 3]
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
def pas_encore(rng, possibles, faits):
    """au hasard, mais jamais un de ceux que la chaîne vient de montrer"""
    return str(rng.choice([x for x in possibles if x not in faits] or list(possibles)))


def calculer(D, a, noter=True):
    D = pathlib.Path(D); D.mkdir(parents=True, exist_ok=True)
    M = commun.comme(a); veut = lambda cle, dans=None: a.get(cle) or M.get(dans or cle)   # ce que la commande dit, sinon ce que montrait l'image choisie
    graine = int(M['graine']) if M and str(a.get('graine', 'auto')) == 'auto' else commun.choisir_graine(a, 'decoupe', D.name)
    rng = np.random.default_rng(graine)
    deja = [x for x in commun.registre(a['compte']).get('decoupe', []) if x.get('video') != D.name] if a.get('compte') else []
    objet = lequel(veut('objet'), OBJETS, 'Objet inconnu') if veut('objet') else pas_encore(rng, OBJETS, [x.get('resume', '').split(',')[0] for x in deja[-8:]])
    cuisine = lequel(veut('cuisine', 'ambiance'), CUISINES, 'Cuisine inconnue') if veut('cuisine', 'ambiance') else pas_encore(rng, CUISINES, [x.get('cuisine') for x in deja[-3:]])
    couteau = lequel(veut('couteau'), COUTEAUX, 'Couteau inconnu') if veut('couteau') else pas_encore(rng, COUTEAUX, [x.get('couteau') for x in deja[-1:]])
    nom, R = OBJETS[objet], forme(objet)[0]
    palier = commun.duree_voulue(a, D)[0]
    total_s, k = PALIERS[palier]
    dit, deja_vu = nombres_dits(veut('accroche') or ''), [m['n'] for m in M.get('manches', [])] if M.get('objet') == objet else []
    if dit.get('manches', k) != k: sys.exit(f'L’accroche annonce {dit["manches"]} manches, mais une vidéo « {palier} » en a {k} : écris {k}, ou change --duree.')
    suite = deja_vu if len(deja_vu) == k and dit.get('coupes', 3 * deja_vu[-1]) == 3 * deja_vu[-1] else suite_manches(objet, k, rng, total_s, dit.get('coupes'))
    manches, debut = [], 0.0
    for i, (n, dc) in enumerate(zip(suite, repartir(suite, total_s))):
        vague = vague_de(n); accord = round(DEBUT_COUPES + dc + 0.3, 4); axes = axes_de(objet, n)
        d = fixe(n) + dc + (TENUE_FIN if i == k - 1 else 0)
        manches.append({'n': n, 'axes': axes, 'debut': round(debut, 4), 'duree': round(d, 4), 'coupes': 3 * n,
                        'cubes': nombre_morceaux(objet, axes), 'dc': dc, 'accord': accord, 'vague': vague})
        debut += d
    duree = round(debut, 2)
    der = manches[-1]
    mots = {'coupes': der['coupes'], 'manches': k, 'nom': nom, 'Nom': nom[0].upper() + nom[1:], 'e': 'e' if nom.startswith(('une ', 'la ')) else ''}
    accroche = veut('accroche') or str(rng.choice(ACCROCHES)).format(**mots)
    fin = veut('fin') or str(rng.choice(FINS))
    scene = {'format': 'decoupe', 'version': 3, 'graine': graine, 'objet': objet, 'teinte': M.get('teinte') or str(rng.choice(TEINTES_SAVON)),
             'ambiance': cuisine, 'couteau': couteau, 'accroche': accroche, 'fin': fin, 'duree': duree, 'chute': CHUTE,
             'debutCoupes': DEBUT_COUPES, 'manches': manches}
    commun.ecrire_json(D / 'medias' / 'decoupe.json', scene, joli=True)
    (D / 'medias' / 'CREDITS.txt').unlink(missing_ok=True)
    if objet in CREDITS: (D / 'medias' / 'CREDITS.txt').write_text(CREDITS[objet] + '\n', encoding='utf-8')

    # ---------- le son ----------
    piste = musique.Piste(duree)      # l'objet qui tombe sur la planche, dans une pièce
    sec = musique.Piste(duree)        # le couteau reste sec, comme dans « Devine l'image en pixels »
    lame = son_banque(LAME)
    chocs = [c for c in (son_banque(i) for i in CHOCS) if c is not None]
    des = son_banque(DES)
    for m in manches:
        t0, total, (ax, ay, az) = m['debut'], m['coupes'], m['axes']
        if t0 > 0 and chocs: piste.poser(t0 + 0.42, raccourci(chocs[int(rng.integers(len(chocs)))], 0.5), gain=0.5)   # à la première manche, l'objet est déjà posé
        d = m['dc'] / total
        gain = 0.4 if d > 0.25 else (0.25 if d > 0.1 else 0.15)   # jamais trop fort ; quand les coups se serrent, chacun plus doux
        for i in range(total):   # d'abord de gauche à droite (le son suit la lame), puis de l'arrière vers l'avant, puis de bas en haut
            tc = DEBUT_COUPES + m['dc'] * i / total + d * 0.55
            pan = (2 * (i + 1) / (ax + 1) - 1) * 0.5 if i < ax else 0.0
            if lame is not None: sec.poser(t0 + max(DEBUT_COUPES + m['dc'] * i / total, tc - 0.07), coup_de_lame(rng, lame, d), gain=gain, pan=pan)
        # la chute des morceaux : UN vrai enregistrement de morceaux qui tombent ensemble, posé quand les premiers touchent
        # la planche (règle du propriétaire, 12 décembre 2026 : « C'est quoi ce son dégueulasse des cubes qui tombent », puis
        # « trouve un son qui irait bien avec la chute des dés ») ; jamais des centaines de petits chocs empilés (crépitement)
        if des is not None:
            c = max(1, m['cubes'])
            r = 0.9 + 0.25 * min(1.0, np.log10(c) / 4.5)         # peu de gros dés : plus grave ; des milliers de petits : plus clair
            g = 0.3 + 0.4 * min(1.0, np.log10(c) / 4.5)          # plus il y a de dés, plus la chute est pleine
            piste.poser(t0 + m['accord'] + 0.08, plus_aigu(des, r), gain=g)   # vu image par image : les dés du bas touchent la planche dès le passage de la vague
    piste.reverb(0.6, 0.06, 7000)
    piste.g += sec.g; piste.d += sec.d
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
    resume = f"{objet}, {k} manches, {der['coupes']} coupes, {der['cubes']} morceaux"
    commun.resume_physique(D, 'decoupe', graine, 0, {'objet': objet, 'cuisine': cuisine, 'couteau': couteau, 'palier': palier, 'duree': duree,
                                                     'manches': [m['coupes'] for m in manches], 'coupes': der['coupes'], 'cubes': der['cubes'],
                                                     'accroche': accroche, 'fin': fin, 'couverture': round(couverture, 2), 'lufs': lufs})
    if noter: commun.noter_graine(a.get('compte'), 'decoupe', graine, D.name, resume, cuisine=cuisine, couteau=couteau)
    print(f'{mots["Nom"]}, cuisine « {cuisine} », {k} manches ({", ".join(str(m["coupes"]) for m in manches)} coupes), '
          f'{der["cubes"]} morceaux à la fin, vidéo de {duree} s ({palier}), son à {lufs} LUFS. Accroche : « {accroche} »'
          + (f'\nCrédit à mettre dans la description de publication : « {CREDITS[objet]} »' if objet in CREDITS else ''))
    return scene, couverture


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0])
    if a.get('apercu'):
        if a.get('objet'): a['objet'] = lequel(a['objet'], OBJETS, 'Objet inconnu')
        T = D / f'.apercu-{a.get("objet") or "objet"}'
        if T.exists(): shutil.rmtree(T)
        a['duree'] = commun.duree_voulue(a, D)[0]   # la durée de la vraie vidéo : le même nombre de manches que celle qu'on montera
        scene, couv = calculer(T, a, noter=False)
        subprocess.run([sys.executable, str(commun.RACINE / 'outils' / 'rendu.py'), str(T), '--images', f'{couv:.1f}'], check=True)
        im = next((T / 'images').glob('*.jpg'))
        sortie = pathlib.Path(a['apercu']); sortie.parent.mkdir(parents=True, exist_ok=True)
        if sortie.suffix.lower() == '.png':
            from PIL import Image
            Image.open(im).save(sortie)
        else:
            shutil.copy(im, sortie)
        shutil.rmtree(T, ignore_errors=True)
        commun.ranger_fiche(sortie, scene)
        print(f'Aperçu : {sortie}\nPour monter exactement cette vidéo : --comme {sortie}')
        return
    calculer(D, a)


if __name__ == '__main__': main()
