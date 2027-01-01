#!/usr/bin/env python3
"""« Le combat » (style combat) : deux géants, chacun fait d'une matière vivante (lave, marbre, glace, foudre…), s'affrontent comme au
cinéma : coups, rochers qui explosent, transformations, rayons, planète qui se fissure. Sans voix, gratuit : Clap calcule tout sur
l'ordinateur, les images (moteur/src/combat), la musique (composée pour cette vidéo, chaque coup tombe sur un temps) et les sons.

    python3 outils/physique/combat.py <dossier_video> --graine auto --compte <compte>
        [--un lave] [--deux marbre]            les deux combattants ; sinon la graine choisit, en évitant les derniers de la chaîne
        [--gagnant un|deux]                    sinon la graine choisit
        [--lieux arene,orage,nuit]             un à trois lieux, dans l'ordre (sinon la graine choisit)
        [--nom-un "…"] [--nom-deux "…"]        le nom écrit à l'image (sinon la matière : « La lave »)
        [--duree tres_courte|courte|moyenne]   (environ 20 s, 37 s ou 62 s ; plus long devient « moyenne »)
        [--accroche "…"] [--fin "…"]           la question du début, celle de la fin (sinon tirées par la graine)
        [--comme <image d'accroche>]           la vidéo reprend tout ce que montrait cette image
    python3 outils/physique/combat.py <dossier_video> --un lave --deux glace --apercu <sortie.png> [--graine …]
        -> seulement une image fixe et sa fiche <sortie>.json pour --comme, sans rien noter : pour les 3 accroches de nouvelle_video.
    python3 outils/physique/combat.py --liste   -> les matières et les lieux possibles

Il écrit tout : medias/combat.json (les combattants, les lieux, la suite des prises), voix_finale.wav (tout le son), son_tiktok.wav (les chocs sans la musique), plans.tsx (rien à
écrire à la main), config.json (« sousTitres »: « aucun », « musique »: null), minutage.json sans mots, phrases.txt, physique.json, et note la
graine dans le registre du compte.
"""
import importlib.util, json, math, pathlib, random, shutil, subprocess, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402
from pixels import lire_lame  # noqa: E402

SR = musique.SR; KIT = pathlib.Path(__file__).resolve().parents[2]
SONIE = -15.0

# ---------------- les combattants ----------------
# matière : (nom écrit à l'image, corps, taille, cheveux, tenue, pointes aux épaules)
MATIERES = {
    'lave': ('La lave', 'colosse', 1.20, 'pics', 'guerrier', 1), 'marbre': ('Le marbre', 'athlete', 1.06, 'longs', 'gardien', 0),
    'glace': ('La glace', 'athlete', 1.10, 'pics', 'chevalier', 0), 'obsidienne': ('La pierre noire', 'athlete', 1.10, 'crete', 'guerrier', 1),
    'bronze': ('Le bronze', 'colosse', 1.14, 'cornes', 'gardien', 0), 'or': ('L’or', 'athlete', 1.06, 'sculptes', 'moine', 0),
    'fer': ('Le fer', 'colosse', 1.16, 'crete', 'chevalier', 0), 'jade': ('Le jade', 'guerriere', 1.10, 'longs', 'gardien', 0),
    'ombre': ('L’ombre', 'athlete', 1.12, 'pics', 'nu', 1), 'eau': ('L’eau', 'guerriere', 1.08, 'longs', 'moine', 0),
    'sable': ('Le sable', 'colosse', 1.14, 'cornes', 'guerrier', 0), 'foudre': ('La foudre', 'athlete', 1.10, 'pics', 'guerrier', 0),
}
AUTREMENT = {'feu': 'lave', 'volcan': 'lave', 'magma': 'lave', 'statue': 'marbre', 'pierre': 'marbre', 'froid': 'glace', 'hiver': 'glace', 'neige': 'glace', 'glacier': 'glace',
             'pierrenoire': 'obsidienne', 'verrenoir': 'obsidienne', 'cristal': 'obsidienne', 'soleil': 'or', 'lumiere': 'or', 'metal': 'fer', 'acier': 'fer', 'robot': 'fer', 'emeraude': 'jade', 'foret': 'jade', 'nature': 'jade',
             'nuit': 'ombre', 'tenebres': 'ombre', 'noir': 'ombre', 'ocean': 'eau', 'mer': 'eau', 'vague': 'eau', 'pluie': 'eau', 'desert': 'sable', 'terre': 'sable', 'dune': 'sable', 'orage': 'foudre', 'eclair': 'foudre', 'electricite': 'foudre', 'tonnerre': 'foudre', 'tempete': 'foudre'}
# deux matières trop proches se confondent à l'image
PROCHES = [{'or', 'bronze'}, {'lave', 'bronze'}, {'fer', 'obsidienne'}, {'fer', 'ombre'}, {'obsidienne', 'ombre'}, {'foudre', 'ombre'}, {'foudre', 'eau'}, {'eau', 'glace'}, {'foudre', 'glace'}, {'sable', 'bronze'}, {'sable', 'or'}, {'eau', 'jade'}]
EVIDENTS = [('lave', 'glace'), ('lave', 'marbre'), ('lave', 'eau'), ('ombre', 'or'), ('foudre', 'marbre'), ('foudre', 'fer'), ('glace', 'sable'), ('obsidienne', 'marbre'), ('bronze', 'glace'), ('jade', 'obsidienne'), ('sable', 'eau'), ('foudre', 'bronze'), ('ombre', 'marbre'), ('lave', 'jade')]

# ---------------- les lieux ---------------- (nom : fichier, clair ou sombre, directions où le fond est beau)
LIEUX = {
    'desert': ('goegap', 1, (0.2, 2.6, 4.4)), 'arene': ('kourion_ancient_amphitheater', 1, (1.3, 3.1, 4.6)), 'plage': ('noordhoek_sunset', 1, (0.4, 2.4, 3.3, 5.2)),
    'plaine': ('golden_gate_hills', 1, (0.6, 2.2, 3.9, 5.3)), 'orage': ('quarry_cloudy', 0, (0.0, 0.8, 2.4, 3.9, 5.5)), 'aube': ('kiara_1_dawn', 0, (0.0, 0.8, 1.6, 3.1, 5.5)), 'crepuscule': ('qwantani_dusk_2', 0, (0.0, 0.8, 1.6, 2.4)), 'nuit': ('rogland_clear_night', 0, (0.0, 1.5, 3.0, 4.6)),
    'sel': ('quarry_04', 0, (0.5, 2.0, 3.6, 5.1)), 'neige': ('snow_field', 0, (0.4, 1.9, 3.3, 4.9)),
}
LIEUX_AUTREMENT = {'amphitheatre': 'arene', 'colisee': 'arene', 'mer': 'plage', 'coucherdesoleil': 'plage', 'champ': 'plaine', 'prairie': 'plaine', 'tempete': 'orage', 'ruines': 'aube', 'matin': 'aube', 'leverdesoleil': 'aube', 'soir': 'crepuscule', 'rochers': 'crepuscule', 'volcan': 'crepuscule', 'etoiles': 'nuit', 'lacdesel': 'sel', 'banquise': 'neige', 'montagne': 'nuit', 'canyon': 'desert'}

ACCROCHES = ['{Un} contre {deux}. Qui va tomber ?', '{Un} ou {deux} : tu paries sur qui ?', 'Et si {un} affrontait {deux} ?', '{Un} attaque {deux}. Un seul reste debout.']
FINS = ['Tu avais parié sur qui ?', 'Tu l’avais vu venir ?', 'Et contre qui, la prochaine fois ?']


# ---------------- l'histoire ----------------
# la même action vue d'ailleurs, sur le temps : [temps où l'on coupe, ce que fait la caméra (voir `coupe` dans moteur/src/combat/scene.js)]
COUPES = {
    'charge': [(1, {'az': .35, 'q': .66, 'haut': .5, 'ro': .1})],
    'rafale': [(1, {'sur': 'b', 'dir': [-.62, .02, .78], 'dist': 1.75}), (2, {'az': .9, 'q': .7, 'h': .05, 'ro': .06}), (3, {'sur': 'a', 'dir': [.80, -.12, .6], 'dist': 1.9})],
    'marteau': [(1.5, {'az': .7, 'q': .72, 'h': -.1, 'ro': .08}), (3, {'sur': 'a', 'dir': [.85, -.05, .5], 'dist': 1.9, 'haut': 1.1})],
    'pied': [(1.5, {'sur': 'b', 'dir': [.75, .12, .66], 'dist': 2.9, 'haut': .9, 'foc': 1.0, 'ro': .1})], 'uppercut': [(1.5, {'sur': 'b', 'dir': [.5, -.55, .66], 'dist': 2.9, 'haut': .9, 'foc': 1.0, 'ro': -.1})],
    'ecrase': [(2, {'az': -.5, 'q': .6, 'h': .1, 'ro': .06})], 'ciel': [(2, {'az': .8, 'q': .75, 'h': -.2, 'ro': .12}), (4, {'az': -.7, 'q': .8, 'h': .2, 'ro': -.1})],
    'rayons': [(2, {'sur': 'b', 'dir': [-.80, -.10, .58], 'dist': 2.6, 'haut': 1.35}), (3, {'sur': 'a', 'dir': [.80, -.10, .58], 'dist': 2.6, 'haut': 1.35}), (4, {})],
    'paume': [(2, {'sur': 'b', 'dir': [-.72, .0, .70], 'dist': 2.1, 'haut': 1.4}), (3, {'sur': 'a', 'dir': [.78, -.08, .62], 'dist': 2.2, 'haut': 1.4})], 'lutte': [(2, {'az': .8, 'q': .62, 'h': .05, 'ro': .06})], 'atterrissage': [(2, {'sur': 'a', 'dir': [.92, .02, .38], 'dist': 2.1, 'haut': .95})],
}


def histoire(rng, palier, P, V, lieux):
    """la suite des prises, en temps de musique. P : celui qui attaque et finira par tomber ; V : celui qui reste calme.
    Chaque combat a la même colonne vertébrale (le coup arrêté d'un doigt, la riposte, la colère, les pouvoirs, la planète, le silence, la
    chute), et des échanges tirés au sort, qui s'enchaînent vraiment : qui est projeté traverse le décor, glisse, se relève."""
    R, n = [], len(lieux); court, long_ = palier == 'tres_courte', palier == 'moyenne'
    acte = {'lieu': 0, 'cote': 1, 'angle': 0.0, 'faits': []}

    def scene(part):   # un nouveau moment : le lieu, le côté de la caméra, ce qu'il y a derrière
        acte['lieu'] = min(n - 1, int(part * n)); acte['cote'] = rng.choice((-1, 1)); L = LIEUX[lieux[acte['lieu']]][2]; a = rng.choice([x for x in L if x != acte.get('base')] or L); acte['base'] = a; acte['angle'] = a + rng.uniform(-.15, .15)

    def met(coup, temps, qui, niveau, **o): acte['avant'] = coup; R.append({'coup': coup, 'temps': temps, 'qui': qui, 'niveau': niveau, 'lieu': acte['lieu'], 'cote': acte['cote'], 'angle': round(acte['angle'], 3), **o})

    def pioche(*L):   # jamais deux fois la même passe d'armes tant qu'il en reste une autre
        k = rng.choice([x for x in L if x not in acte['faits']] or L); acte['faits'].append(k); return k

    def encaisse(q, fort):   # ce qui arrive à celui qu'on vient de projeter
        k = pioche('traverse', 'ecrase', 'glissade')
        if k == 'traverse': met('traverse', 4, q, fort)
        elif k == 'ecrase': met('ecrase', 3, q, fort)
        else: met('glissade', 3, q, fort)

    def attaque(q, fort):   # q attaque et tient le dessus
        k = pioche('combo', 'poursuite', 'marteau', 'pied')
        if k == 'combo': met('combo', 4, q, fort)
        elif k == 'poursuite': met('poursuite', 4, q, fort)
        elif k == 'marteau': met('marteau', 4, q, fort)
        else: met('pied', 3, q, fort)
        return k

    # 1. la promesse, dès la première image ; puis la riposte, et le premier grand vol plané
    scene(0); met('charge', 2, P, 3); met('arret', 4, P, 2); met('regard', 2, V, 1, nom=V)
    if not court: met(pioche('rafale', 'rafale', 'derriere'), 4, P, 3)
    if long_: met('mepris', 3, V, 1); attaque(P, 3); met('regard', 1, V, 2, serre=.9)
    met('suspendu', 5, V, 3); acte['faits'].append('traverse'); met('traverse', 4, P, 3)
    if not court: met('glissade', 3, P, 2)
    met('regard', 2, P, 1, serre=1, luit=1, nom=P)
    # 2. la colère : il prend le dessus
    scene(.34); met('transformation', 5, P, 4, etat={P: {'luit': 1.25, 'aura': .17}})
    if court: met('poursuite', 4, P, 4)
    else:
        k = attaque(P, 4)
        if k != 'poursuite': acte['faits'].append('poursuite'); met('poursuite', 4, P, 4)
        else: attaque(P, 4); encaisse(V, 4)
        met('plongeon', 5, P, 4)
        if long_: met('derriere', 4, P, 3); attaque(P, 4); met('lutte', 4, P, 4); met('uppercut', 3, P, 4); met('atterrissage', 3, V, 4, vue='haut')
    # 3. les pouvoirs : l'autre se dévoile à son tour
    if not court: scene(.5); met('transformation', 5, V, 4, etat={V: {'luit': 1.2, 'aura': .16}})
    met('ciel', 5 if court else 6, P, 4)
    if long_: attaque(V, 4); encaisse(P, 4); met('derriere', 4, P, 3); met('ciel', 6, V, 4)
    if not court: met('uppercut', 3, V, 4); met('atterrissage', 3, P, 4, vue='haut')
    scene(.99)
    if not court: met('paume', 4, P, 4)
    met('rayons', 6 if court else 7, P, 4); met('planete', 4 if court else 5, P, 4)
    # 4. le silence, puis la chute
    acte['angle'] = rng.choice(LIEUX[lieux[acte['lieu']]][2]); met('front', 6, V, 0); met('brise', 6, P, 2, fin=1)
    for r in R: r['coupes'] = [(k, o) for k, o in COUPES.get(r['coup'], []) if k < r['temps']]
    return R


# ---------------- la musique ---------------- (le compositeur de Clap, outils/musique.py ; il a le même nom que celui d'ici)
def compositeur():
    s = importlib.util.spec_from_file_location('compositeur', KIT / 'outils' / 'musique.py'); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def composer(niveaux, b, duree, accents, rng):
    """niveaux : la force de chaque temps (0 silence, 1 tension, 2 élan, 3 combat, 4 sommet) ; accents : (instant, force) des grands chocs"""
    C = compositeur(); P = C.Partition(); ton = 36 + rng.randrange(0, 5); N = len(niveaux)
    MIN, MAJ = (0, 3, 7), (0, 4, 7); suite = rng.choice([[(0, MIN), (8, MAJ), (10, MAJ), (0, MIN)], [(0, MIN), (0, MIN), (8, MAJ), (10, MAJ)], [(0, MIN), (8, MAJ), (3, MAJ), (10, MAJ)], [(0, MIN), (5, MIN), (8, MAJ), (7, MAJ)]])
    motif = rng.choice([[0, 0, 7, 0, 3, 0, 7, 0], [0, 7, 0, 3, 0, 7, 0, 8], [0, 0, 3, 0, 0, 7, 3, 0], [0, 12, 7, 0, 3, 7, 0, 12]]); air = rng.choice([[(0, 1.5, 0), (1.5, .5, 2), (2, 1, 3), (3, 1, 2), (4, 1.5, 4), (5.5, .5, 3), (6, 2, 2)], [(0, 2, 4), (2, 1, 3), (3, 1, 2), (4, 3, 0), (7, 1, 1)], [(0, .5, 0), (.5, .5, 2), (1, 2, 4), (3, 1, 5), (4, 1.5, 4), (5.5, .5, 2), (6, 2, 3)]])
    GAMME = (0, 2, 3, 5, 7, 8, 10, 12, 14, 15); tam = rng.choice([(0, .75, 1.5, 2.5, 3, 3.5), (0, .5, 1.5, 2, 2.75, 3.5), (0, 1, 1.5, 2.5, 3, 3.25, 3.75)])
    P.piste('cordes', 'cordes', -.25, .62, .18); P.piste('violoncelle', 'violoncelle', .25, .55, .15); P.piste('basse', 'contrebasse', 0, .85, .08); P.piste('cuivres', 'cuivres', .15, .60, .3); P.piste('trombone', 'trombone', -.15, .62, .25); P.piste('cor', rng.choice(['cor', 'trompette']), 0, .62, .35); P.piste('choeur', 'choeur', 0, .60, .5); P.piste('tension', 'tremolo', 0, .5, .3)
    for k, L in enumerate(niveaux):
        t = k * b; r, iv = suite[(k // 4) % 4]; h = ton + r; f = (0, .5, .66, .80, .95)[L]; q = k % 4
        if L == 0:
            if k % 2 == 0: P.n('basse', t, b * 2, ton, .42); P.x(t, 'puissant', 'tom_grave', .34)   # un cœur qui bat
            continue
        for j in range(4):   # le moteur : les cordes, quatre notes par temps
            m = motif[(q % 2) * 4 + j]; m = iv[1] if m == 3 else m; P.n('cordes', t + j * b / 4, b / 4 * .8, h + 12 + m, f * (1 if j == 0 else .72))
            if L >= 3: P.n('violoncelle', t + j * b / 4, b / 4 * .8, h + (0 if m < 12 else 12), f * (1 if j == 0 else .7))
        if L == 1 and q == 0: [P.n('tension', t, b * 4, h + 24 + i, .4) for i in iv]
        if L >= 2:
            for j in range(2): P.n('basse', t + j * b / 2, b / 2 * .85, h if h < 44 else h - 12, f)
        if L >= 3 and q == 0: [P.n('trombone', t, b * 1.6, h + 12 + i, f * .9) for i in (0, 7)]; P.n('cuivres', t + 2.5 * b, b * 1.2, h + 24 + iv[1], f * .8)
        if L >= 4 and q == 0: [P.n('choeur', t, b * 3.9, h + 24 + i, .8) for i in iv]
        if L >= 3 and k % 8 == 0:
            for x, d, g in air:
                if k + x < N and niveaux[int(k + x)] >= 3: P.n('cor', t + x * b, d * b * .95, ton + 24 + GAMME[g + (2 if L == 4 else 0)], f * .95)
        for x in tam:   # les tambours
            if int(x) == q and L >= 2: P.x(t + (x - q) * b, 'puissant', 'tom_grave' if x != 2.5 else 'tom_bas', f * (1 if x == 0 else .78))
        if L == 1 and q in (0, 2): P.x(t, 'puissant', 'tom_grave', .5)
        if L >= 2 and q in (0, 2): P.x(t, 'orchestre', 'grosse_caisse', f)
        if L >= 3 and q in (1, 3): P.x(t, 'orchestre', 'caisse_claire', f * .9)
        if L >= 4: [P.x(t + j * b / 4, 'orchestre', 'caisse_claire', .34) for j in range(4)]
        if k + 1 < N and niveaux[k + 1] > L >= 1 and niveaux[k + 1] >= 3: [P.x(t + j * b / 4, 'puissant', 'tom_grave', .5 + .12 * j) for j in range(4)]
        if L >= 3 and (k == 0 or niveaux[k - 1] < L): P.x(t, 'orchestre', 'cymbale', .85)
    for t, f in accents: P.x(t, 'orchestre', 'grosse_caisse', f); P.x(t, 'puissant', 'tom_grave', f); [P.n('trombone', t, b * .8, ton + i, f * .9) for i in (12, 19)]
    P.vivant(random.Random(rng.random())); x = C.au_volume(C.jouer(P, C.Banque(), duree)); i = np.arange(int(duree * SR)) / SR * C.R
    return np.stack([np.interp(i, np.arange(x.shape[1]), x[c]) for c in range(2)]), {'temps': round(60 / b, 1), 'tonique': ton}


# ---------------- les sons : de vrais enregistrements de la banque de Clap ----------------
# ce que la mise en scène demande -> [(bruitages possibles, gain, hauteur, coupe en secondes)]
SONS = {
    'choc': [(('canon-1', 'canon-2'), .9, .85, 1.6), (('impact-fort-1',), .8, .9, 1.2), (('coup-poing-1',), .6, .75, .8)], 'choc2': [(('impact-fort-1',), .9, .72, 1.3), (('explosion-loin-1',), .7, 1.1, 1.4)],
    'coup': [(('coup-poing-2', 'coup-poing-3'), .8, .85, .5), (('impact-sourd-2',), .5, .9, .4)], 'coup2': [(('coup-poing-3', 'coup-poing-2'), .8, .75, .5), (('impact-sourd-2',), .5, .75, .4)],
    'onde': [(('impact-sourd-1', 'impact-sourd-3'), .8, .55, 2.2)], 'roche': [(('pierre-choc-1', 'pierre-choc-2'), .8, .8, 2.0), (('chute-sol-1', 'chute-sol-2'), .6, .7, 1.8)], 'explosion': [(('explosion-loin-1',), 1, .7, 2.6), (('canon-2', 'canon-1'), .8, .6, 2.0), (('tonnerre-1', 'tonnerre-3'), .5, .9, 3.0)],
    'grondement': [(('tremblement-1', 'tremblement-2', 'tremblement-3'), .55, .85, 2.4)], 'charge': [(('electricite-1',), .5, .8, 1.6)], 'rayon': [(('electricite-1',), .55, .55, 2.2), (('volcan-1', 'volcan-2'), .55, .9, 2.4)], 'goutte': [(('goutte-1',), .8, .8, 1.5)], 'disparait': [(('impact-sourd-2',), .5, 1.3, .3)], 'course': [(('impact-sourd-2',), .0, 1, .3)],
}


def banque_de_sons():
    B = KIT / 'moteur' / 'public'; garde = {}
    try: C = {x['id']: B / x['fichier'] for x in json.loads((B / 'bruitages' / 'catalogue.json').read_text(encoding='utf-8'))}
    except Exception: C = {}

    def son(ident, hauteur, coupe):
        if ident not in garde: garde[ident] = lire_lame(C[ident]) if ident in C and C[ident].exists() else None
        x = garde[ident]
        if x is None: return None   # un son absent reste muet : jamais un bruit calculé à sa place
        y = np.interp(np.arange(0, len(x) - 1, hauteur), np.arange(len(x)), x)[:int(coupe * SR)].copy(); f = min(len(y) // 2, int(.25 * coupe * SR))
        if f: y[-f:] *= np.linspace(1, 0, f) ** 1.5
        return y
    return son


def melange(duree, sons, mus, prises, b, rng, tiktok=None):
    bruit, piste = banque_de_sons(), musique.Piste(duree)
    for s in sons:
        for noms, g, h, c in SONS.get(s['son'], []):
            y = bruit(rng.choice(noms), h * rng.uniform(.94, 1.06), c)
            if y is not None: piste.poser(s['t'], y, g * s.get('v', 1) * .8, rng.uniform(-.2, .2))
    for p in prises:   # les pas lourds de celui qui charge : deux par temps
        if p['coup'] == 'charge':
            for k in range(int(round(p['d'] / (b / 2)))):
                y = bruit('impact-sourd-2', .62 + .04 * (k % 2), .4)
                if y is not None: piste.poser(p['t'] + k * b / 2, y, .7, .15 * (-1) ** k)
    piste.reverb(1.1, .10, 6000); E = np.stack([piste.g[:piste.n], piste.d[:piste.n]]); n = min(E.shape[1], mus.shape[1]); E, M = E[:, :n], mus[:, :n]
    if tiktok: piste.g[:] = 0; piste.d[:] = 0; piste.g[:n] = E[0]; piste.d[:n] = E[1]; piste.ecrire(tiktok, lufs=-20)   # les chocs seuls : la musique se pose dans TikTok
    k = int(.01 * SR); e = np.abs(E).max(0); m = len(e) // k + 1; q = np.zeros(m * k); q[:len(e)] = e; q = q.reshape(m, k).max(1)   # la musique s'écarte un instant sous chaque choc
    for i in range(1, m): q[i] = max(q[i], q[i - 1] * .93)
    M = M * (1 - .55 * np.clip(np.interp(np.arange(n), np.arange(m) * k, q) / .8, 0, 1)); piste.g[:] = 0; piste.d[:] = 0; piste.g[:n] = E[0] * 1.15 + M[0] * 1.5; piste.d[:n] = E[1] * 1.15 + M[1] * 1.5
    return piste


# ---------------- le calcul ----------------
def choisir_deux(a, M, rng, deja):
    veut = lambda c: a.get(c) or M.get(c); mat = lambda c: commun.lequel(veut(c), MATIERES, 'Combattant inconnu', AUTREMENT) if veut(c) else None; un, deux = mat('un'), mat('deux')
    if un and deux and un == deux: deux = None; print(f'Deux fois « {un} » : on ne les distinguerait pas. L’adversaire est choisi parmi les autres.')
    faits = [set(x.get('combattants', [])) for x in deja[-6:]]; va = lambda x, y: x != y and {x, y} not in PROCHES
    if un and deux: return un, deux
    if un or deux:
        s = un or deux; L = [x for x in MATIERES if va(s, x)]; L = [x for x in L if {s, x} not in faits] or L; x = rng.choice(L); return (un, x) if un else (x, deux)
    L = [p for p in EVIDENTS if set(p) not in faits] or EVIDENTS; p = list(rng.choice(L)); rng.shuffle(p); return tuple(p)


def choisir_lieux(a, M, rng, deja, palier):
    v, pris, veut = a.get('lieux') or M.get('noms_lieux'), [], 2 if palier == 'tres_courte' else 3
    if v:
        L = [commun.lequel(x, LIEUX, 'Lieu inconnu', LIEUX_AUTREMENT) for x in (v.split(',') if isinstance(v, str) else v) if str(x).strip()][:3]
        pris = L
    vus = [x for d in deja[-2:] for x in d.get('lieux', [])]; clair = [x for x in LIEUX if LIEUX[x][1]]; sombre = [x for x in LIEUX if not LIEUX[x][1]]; libre = lambda T, pris=(): rng.choice([x for x in T if x not in vus and x not in pris] or [x for x in T if x not in pris])
    while len(pris) < veut: pris.append(libre(sombre if pris else clair, tuple(pris)))   # il commence au grand jour et finit dans la nuit ou l'orage
    return pris[:veut]


def fiche(m, nom):
    n, corps, taille, cheveux, tenue, pics = MATIERES[m]; return {'nom': nom or n, 'matiere': m, 'corps': corps, 'taille': taille, 'cheveux': cheveux, 'tenue': tenue, 'pics': pics}


def calculer(D, a, noter=True):
    D = pathlib.Path(D); D.mkdir(parents=True, exist_ok=True); M = commun.comme(a)
    graine = int(M['graine']) if M and str(a.get('graine', 'auto')) == 'auto' else commun.choisir_graine(a, 'combat', D.name); rng = random.Random(graine)
    deja = [x for x in commun.registre(a['compte']).get('combat', []) if x.get('video') != D.name] if a.get('compte') else []; palier = commun.duree_voulue(a, D)[0]
    un, deux = choisir_deux(a, M, rng, deja); lieux = choisir_lieux(a, M, rng, deja, palier); gagnant = str(a.get('gagnant') or M.get('gagnant') or rng.choice(('un', 'deux')))
    if gagnant not in ('un', 'deux'): sys.exit('--gagnant : « un » (le premier combattant) ou « deux » (le second)')
    V = 0 if gagnant == 'un' else 1; P = 1 - V; C = [fiche(un, a.get('nom_un') or (M.get('noms') or [None])[0]), fiche(deux, a.get('nom_deux') or (M.get('noms') or [None, None])[1])]
    bpm = rng.randrange(138, 149, 2); b = 60 / bpm; R = histoire(rng, palier, P, V, lieux); mots = {'un': C[0]['nom'], 'deux': C[1]['nom']}; bas = lambda s: s[0].lower() + s[1:] if s.split(' ')[0].split('’')[0].lower() in ('le', 'la', 'les', 'l', 'un', 'une') else s
    accroche = a.get('accroche') or M.get('accroche') or rng.choice(ACCROCHES).format(Un=mots['un'], un=bas(mots['un']), deux=bas(mots['deux'])); fin = a.get('fin') or M.get('fin') or rng.choice(FINS)
    prises, niveaux, textes, t = [], [], [], 0
    for r in R:
        d = r['temps'] * b; prises.append({k: v for k, v in r.items() if k not in ('temps', 'niveau', 'nom', 'fin', 'coupes')} | {'d': round(d, 5)} | ({'coupes': [{'t': round(k * b, 4), **o} for k, o in r['coupes']]} if r['coupes'] else {})); niveaux += [r['niveau']] * r['temps']
        if 'nom' in r: textes.append({'t': round(t * b + .05, 3), 'd': round(d - .05, 3), 'nom': C[r['nom']]['nom'], 'qui': r['nom']})
        t += r['temps']
    duree = round(t * b, 2); scene = {'format': 'combat', 'version': 1, 'graine': graine, 'temps': b, 'duree': duree, 'un': un, 'deux': deux, 'gagnant': gagnant, 'noms': [c['nom'] for c in C], 'noms_lieux': lieux, 'accroche': accroche, 'fin': fin, 'lieux': [LIEUX[x][0] for x in lieux], 'combattants': C, 'prises': prises, 'textes': textes}
    f = D / 'medias' / 'combat.json'; commun.ecrire_json(f, scene, joli=True)
    import systeme
    r = subprocess.run([systeme.node(), '--no-warnings', str(KIT / 'moteur' / 'src' / 'combat' / 'minutage.mjs'), str(f)], capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit('La mise en scène du combat a échoué : ' + (r.stderr or '').strip()[-600:])
    J = json.loads(r.stdout); grands = sorted({round(s['t'], 3) for s in J['sons'] if s['son'] in ('choc', 'choc2', 'explosion')})
    mus, info = composer(niveaux, b, duree, [(x, .9) for x in grands if niveaux[min(len(niveaux) - 1, int(x / b))] >= 2], rng); piste = melange(duree, J['sons'], mus, J['prises'], b, rng, D / 'son_tiktok.wav'); lufs = piste.ecrire(D / 'voix_finale.wav', lufs=SONIE, crete_db=-2.0)
    couverture = next(p['t'] + p['d'] * .80 for p in J['prises'] if p['coup'] == 'arret')
    commun.preparer_sans_voix(D, duree, couverture=couverture, phrases=f'0.0\t{accroche}\n{duree - 2.0:.1f}\t{fin}\n'); cfg = json.loads((D / 'config.json').read_text(encoding='utf-8')); cfg['sonie'] = SONIE; commun.ecrire_json(D / 'config.json', cfg, joli=True)
    (D / 'plans.tsx').write_text("// Le combat : tout vient du calcul (outils/physique/combat.py, medias/combat.json).\n// <Combat accroche=\"…\" fin=\"…\" /> change les textes sans refaire le calcul.\nimport React from 'react';\nimport {Combat} from '../formats/combat';\n\n" f"export const PLANS: [number, number, React.FC][] = [[0, {duree}, () => <Combat />]];\n", encoding='utf-8')
    gagne, perd = C[V]['nom'], C[P]['nom']; resume = f'{un} contre {deux}, {gagne} gagne, {len(prises)} prises'
    commun.resume_physique(D, 'combat', graine, 0, {'combattants': [un, deux], 'gagnant': gagnant, 'lieux': lieux, 'palier': palier, 'duree': duree, 'noms': [c['nom'] for c in C], 'fin_combat': round(next(p['t'] for p in J['prises'] if p['coup'] == 'front'), 2), 'prises': len(prises), 'tempo': bpm, 'accroche': accroche, 'fin': fin, 'couverture': round(couverture, 2), 'lufs': lufs})
    if noter: commun.noter_graine(a.get('compte'), 'combat', graine, D.name, resume, combattants=[un, deux], lieux=lieux)
    print(f'{C[0]["nom"]} contre {C[1]["nom"]} ({gagne} reste debout), lieux : {", ".join(lieux)}, {len(prises)} prises en {duree} s ({palier}), musique composée à {bpm} temps par minute, son à {lufs} LUFS. Accroche : « {accroche} »')
    return scene, couverture


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto'})
    if a.get('liste'): print('Matières : ' + ', '.join(MATIERES) + '\nLieux : ' + ', '.join(LIEUX)); return
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0])
    if a.get('apercu'):
        T = D / f'.apercu-{pathlib.Path(a["apercu"]).stem}'
        if T.exists(): shutil.rmtree(T)
        a['duree'] = commun.duree_voulue(a, D)[0]; scene, couv = calculer(T, a, noter=False); subprocess.run([sys.executable, str(commun.RACINE / 'outils' / 'rendu.py'), str(T), '--images', f'{couv:.1f}'], check=True)
        im = next((T / 'images').glob('*.jpg')); sortie = pathlib.Path(a['apercu']); sortie.parent.mkdir(parents=True, exist_ok=True)
        if sortie.suffix.lower() == '.png':
            from PIL import Image
            Image.open(im).save(sortie)
        else: shutil.copy(im, sortie)
        shutil.rmtree(T, ignore_errors=True); commun.ranger_fiche(sortie, scene); print(f'Aperçu : {sortie}\nPour monter exactement cette vidéo : --comme {sortie}'); return
    calculer(D, a)


if __name__ == '__main__': main()
