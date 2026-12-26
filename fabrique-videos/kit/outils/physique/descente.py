#!/usr/bin/env python3
"""La grande descente (style descente) : des coureurs de couleur dévalent un parcours d'obstacles, on mise sur l'un d'eux avant
le départ. Un vrai calcul de physique : des cubes qui basculent, rebondissent et se poussent ; des pics, un plancher qui casse après
N chocs, des trappes, des moulins, des tapis roulants, des portails… Gratuit, sans voix. CLAP NE CHOISIT JAMAIS LE VAINQUEUR :
tous les coureurs sont identiques, c'est la physique et la graine qui décident.

    python3 outils/physique/descente.py <dossier_video> [--graine 48213 | --graine auto --compte <compte>]
            [--coureurs cubes|billes|drapeaux|fruits|animaux|prenoms] [--noms "Léa,Tom,Nina,Hugo"] [--nombre 4 à 8]
            [--decor cahier|neon|glace|lave|jungle|bonbon|espace|chantier] [--regle arrivee|elimination|dernier]
            [--obstacles "pics,plancher,trappes,…"] [--accroche "Mise sur une couleur"]
            [--duree tres_courte|courte|moyenne] [--duree-min 17] [--duree-max 31]

Ce qui n'est pas donné est tiré de la graine, en évitant ce que les dernières courses de la chaîne ont déjà montré.
--regle : arrivee = le premier en bas gagne ; elimination = à chaque barrière, le dernier disparaît, et les deux derniers se
départagent à l'arrivée ;
dernier = le dernier arrivé a perdu (on mise sur le perdant).
--obstacles : ceux à mettre, dans l'ordre (la liste recommence s'il en faut d'autres) : rampes, pics, plancher, trappes, turbo,
plots, moulins, champignons, tapis, portails, pendules, entonnoir.
La durée : celle de la vidéo (ou de la chaîne). Le calcul essaie plusieurs parcours de la même graine et garde le premier qui a la
bonne durée, sans temps mort et avec une course serrée. Il ne regarde QUE ces moments, jamais la couleur qui gagne : les couleurs
et les places sont tirées avant. Même graine et mêmes réglages = même course, même vainqueur.
Écrit : medias/descente.json et medias/descente.bin (lus par <Descente />), voix_finale.wav (la musique, qui joue une note à chaque
choc), son_tiktok.wav, minutage.json, phrases.txt, config.json, evenements.json, physique.json.
"""
import json, math, pathlib, re, sys, time
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402

COULEURS = [('Rouge', '#ff3b4e'), ('Bleu', '#2f7bff'), ('Vert', '#21c45d'), ('Jaune', '#ffc91f'), ('Violet', '#9b5cff'), ('Orange', '#ff8a1f'),
            ('Rose', '#ff6ec7'), ('Turquoise', '#1fd1c7')]
FRUITS = [('La pomme', '🍎', '#e8283c'), ('Le citron', '🍋', '#ffe14a'), ('Le raisin', '🍇', '#8c5bd6'), ('L’orange', '🍊', '#ff8f1f'), ('La fraise', '🍓', '#ff5f9e'),
          ('Le kiwi', '🥝', '#9fd13a'), ('La pêche', '🍑', '#ffb796'), ('La pastèque', '🍉', '#1fae5b'), ('La cerise', '🍒', '#a3122b')]
ANIMAUX = [('Le chien', '🐶', '#d9a066'), ('Le chat', '🐱', '#ffd23f'), ('Le lapin', '🐰', '#f3c6dc'), ('Le renard', '🦊', '#ff7a2e'), ('Le panda', '🐼', '#8d95a8'),
           ('La grenouille', '🐸', '#4fc455'), ('Le cochon', '🐷', '#ff7f9f'), ('Le singe', '🐵', '#9a5f38'), ('La pieuvre', '🐙', '#b05be0'), ('Le requin', '🦈', '#3f8cff')]
DECORS = ['cahier', 'neon', 'glace', 'lave', 'jungle', 'bonbon', 'espace', 'chantier']
REGLES = ['arrivee', 'elimination', 'dernier']
SORTES = ['cubes', 'billes', 'drapeaux', 'fruits', 'animaux', 'prenoms']
OBSTACLES = ['rampes', 'pics', 'plancher', 'trappes', 'turbo', 'plots', 'moulins', 'champignons', 'tapis', 'portails', 'pendules', 'entonnoir']
ACCROCHES = {
    'arrivee': ['Mise sur {quoi}. Interdit de changer !', 'Tu mises sur {quel} ?', 'Un seul va gagner. Lequel ?', 'Choisis avant le départ. Trop tard après !'],
    'elimination': ['Un seul survivra. Lequel ?', 'Le dernier disparaît à chaque barrière', 'Qui sera encore là à la fin ?'],
    'dernier': ['Le dernier arrivé a perdu. Lequel ?', 'Trouve le perdant avant l’arrivée', 'Lequel va finir dernier ?'],
}
QUOI = {'cubes': ('une couleur', 'quelle couleur'), 'billes': ('une couleur', 'quelle couleur'), 'drapeaux': ('un pays', 'quel pays'), 'fruits': ('un fruit', 'quel fruit'),
        'animaux': ('un animal', 'quel animal'), 'prenoms': ('un prénom', 'quel prénom')}

G, D, M = 130.0, 950.0, 540.0; MURS = [G, D]        # les deux murs du parcours, et son milieu (à droite de 955, les boutons des applications)
HZ, DT = 240, 1 / 240                # quatre pas de calcul par soixantième de seconde
GRAVITE, VMAX, VTURBO = 1500.0, 1050.0, 1750.0
DEPART = 1.1                         # la barrière de départ s'ouvre (3, 2, 1…)
COINCE = 3.2                         # un coureur qui n'avance plus depuis ce temps-là saute tout seul


# ─────────────────────────────── le parcours ───────────────────────────────
class Parcours:
    """des murs et des obstacles : des barres à bouts ronds (x1, y1, x2, y2, rayon), avec leur rebond, leur frottement et leur genre.
    `pieces` = ce que le moteur d'images dessine ; `mobiles` = les barres qui bougent avec le temps ; `zones` = turbo et portails."""
    def __init__(self):
        self.barres, self.rebond, self.frotte, self.tapis, self.genre, self.ref = [], [], [], [], [], []
        self.pieces, self.mobiles, self.zones, self.barrieres = [], [], [], []

    def barre(self, x1, y1, x2, y2, r=10.0, rebond=0.32, frotte=0.12, tapis=0.0, genre='mur', ref=-1):
        self.barres.append([x1, y1, x2, y2, r]); self.rebond.append(rebond); self.frotte.append(frotte); self.tapis.append(tapis); self.genre.append(genre); self.ref.append(ref)
        return len(self.barres) - 1

    def piece(self, type_, **k):
        self.pieces.append({'type': type_, **{c: (round(v, 2) if isinstance(v, float) else v) for c, v in k.items()}}); return len(self.pieces) - 1

    def trait(self, x1, y1, x2, y2, r=10.0, **k):
        self.piece('barre', x1=x1, y1=y1, x2=x2, y2=y2, r=r, tapis=k.get('tapis', 0.0)); return self.barre(x1, y1, x2, y2, r, **k)

    def rond(self, x, y, r, sorte='plot', **k):
        p = self.piece('rond', x=x, y=y, r=r, sorte=sorte); return self.barre(x, y, x, y, r, ref=p, **k)


def ob_rampes(P, y, rng, n):
    cote, trou = int(rng.integers(2)), 175.0
    for j in range(3):
        yy, long = y + 60 + j * 235, D - G - trou
        a, b = (G, G + long) if (j + cote) % 2 == 0 else (D, D - long)
        P.trait(a, yy, b, yy + long * 0.27, 12, frotte=0.08)
    return y + 60 + 3 * 235 + 60


def ob_pics(P, y, rng, n):
    cote = int(rng.integers(2)); k = 5
    for j in range(k):
        yy, prof, gauche = y + 110 + j * 185, float(rng.uniform(225, 300)), (j + cote) % 2 == 0
        m, s = (G, 1) if gauche else (D, -1)
        P.piece('pic', x=m, y=yy, l=prof * s, h=72.0)
        P.barre(m, yy - 72, m + prof * s, yy, 7, rebond=0.5, frotte=0.05, genre='pic'); P.barre(m + prof * s, yy, m, yy + 72, 7, rebond=0.5, frotte=0.05, genre='pic')
        if j in (1, 3): P.rond(m + (prof + 265) * s, yy + 20, 34.0, 'mine', rebond=0.85, frotte=0.02, genre='mine')
    return y + 110 + k * 185 + 30


def ob_plancher(P, y, rng, n):
    bord, yp = 150.0, y + 430
    P.trait(G, y, G + bord, y + 190, 11); P.trait(D, y, D - bord, y + 190, 11)
    P.trait(G + bord, y + 190, G + bord, yp + 50, 11); P.trait(D - bord, y + 190, D - bord, yp + 50, 11)
    N = int(rng.integers(3 * n, 4 * n + 3)); p = P.piece('plancher', x1=G + bord + 11, x2=D - bord - 11, y=yp, coups=N)
    P.barre(G + bord + 8, yp, D - bord - 8, yp, 13, rebond=0.6, frotte=0.1, genre='plancher', ref=p)
    return yp + 150


def ob_trappes(P, y, rng, n):
    per = float(rng.uniform(2.0, 2.6)); ph = float(rng.uniform(0, 1))
    for j in range(2):
        yy = y + 150 + j * 265
        for cote in (0, 1):
            p = P.piece('trappe', cote=cote, y=yy, periode=per, phase=(ph + 0.5 * cote + 0.25 * j) % 1.0)
            b = P.barre(*((G, yy, M, yy) if cote == 0 else (D, yy, M, yy)), 12, rebond=0.2, frotte=0.12, genre='trappe', ref=p)
            P.mobiles.append(('trappe', b, p))
    return y + 150 + 2 * 265 + 20


def ob_turbo(P, y, rng, n):
    cx, larg = float(rng.uniform(G + 230, D - 230)), 165.0
    P.trait(G, y + 20, cx - larg, y + 200, 11); P.trait(D, y + 20, cx + larg, y + 200, 11)
    P.trait(cx - larg, y + 200, cx - larg, y + 640, 11); P.trait(cx + larg, y + 200, cx + larg, y + 640, 11)
    p = P.piece('turbo', x1=cx - larg + 11, x2=cx + larg - 11, y1=y + 230, y2=y + 640); P.zones.append(('turbo', cx - larg, cx + larg, y + 230, y + 640, p))
    for j in range(3): P.rond(G + 150 + j * 260 + float(rng.uniform(-40, 40)), y + 850 + (j % 2) * 70, 36.0, 'mine', rebond=0.85, frotte=0.02, genre='mine')
    return y + 1010


def ob_plots(P, y, rng, n):
    for j in range(5):
        pas = 820 / 5
        for i in range(5 if j % 2 else 4): P.rond(G + (pas * (i + 0.5) if j % 2 else pas * (i + 1)), y + 70 + j * 118, 15.0, 'plot', rebond=0.45, frotte=0.05, genre='plot')
    return y + 70 + 5 * 118 + 20


def ob_moulins(P, y, rng, n):
    sens = float(rng.choice([-1, 1])); w = float(rng.uniform(2.0, 2.8))
    for cx, s in ((G + 215, sens), (D - 215, -sens)):
        a0 = float(rng.uniform(0, 3)); p = P.piece('moulin', x=cx, y=y + 230, l=168.0, omega=w * s, a0=a0)
        for bras in (0, 1): P.mobiles.append(('moulin', P.barre(cx - 168, y + 230, cx + 168, y + 230, 11, rebond=0.3, frotte=0.15, genre='moulin', ref=p), p, bras))
    P.rond(M, y + 470, 24.0, 'plot', rebond=0.5, genre='plot')
    return y + 560


def ob_champignons(P, y, rng, n):
    for x, yy in ((G + 205, 90), (D - 205, 90), (M, 250), (G + 205, 410), (D - 205, 410)):
        P.rond(x + float(rng.uniform(-25, 25)), y + yy + float(rng.uniform(-20, 20)), 46.0, 'champignon', rebond=0.9, frotte=0.02, genre='champignon')
    return y + 540


def ob_tapis(P, y, rng, n):
    cote = int(rng.integers(2))
    for j in range(3):
        gauche, yy = (j + cote) % 2 == 0, y + 110 + j * 205
        if gauche: P.trait(G, yy, G + 600, yy, 14, frotte=0.55, rebond=0.12, tapis=430.0, genre='tapis')
        else: P.trait(D, yy, D - 600, yy, 14, frotte=0.55, rebond=0.12, tapis=430.0, genre='tapis')
    return y + 110 + 3 * 205


def ob_portails(P, y, rng, n):
    l = (D - G) / 3; sorties = [float(x) for x in rng.permutation([560.0, 800.0, 1040.0])]; xs = [G + 150, M, D - 150]; xs = [xs[int(k)] for k in rng.permutation(3)]
    for x in (G + l, G + 2 * l): P.trait(x, y + 60, x, y + 420, 11)
    P.trait(G, y + 420, D, y + 420, 13)
    for k in range(3):
        cx = G + l * (k + 0.5); p = P.piece('portail', x=cx, y=y + 330, r=74.0, sx=xs[k], sy=y + sorties[k], teinte=k)
        P.zones.append(('portail', cx, y + 330, 74.0, xs[k], y + sorties[k], p))
    for i in range(5): P.rond(G + 137 * (i + 1), y + 920, 15.0, 'plot', rebond=0.45, genre='plot')
    return y + 1130


def ob_pendules(P, y, rng, n):
    w = float(rng.uniform(2.3, 3.0))
    for k, cx in enumerate((M - 205, M + 205)):
        p = P.piece('pendule', x=cx, y=y + 10, l=330.0, r=52.0, amplitude=0.95, pulsation=w, phase=k * math.pi + float(rng.uniform(0, 0.8)))
        P.mobiles.append(('pendule', P.barre(cx, y + 340, cx, y + 340, 52, rebond=0.7, frotte=0.05, genre='pendule', ref=p), p))
    return y + 520


def ob_entonnoir(P, y, rng, n):
    cx, col = float(rng.uniform(M - 120, M + 120)), 82.0
    P.piece('vibre', x1=G, x2=cx - col, y1=y, y2=y + 330, y3=y + 460); P.piece('vibre', x1=D, x2=cx + col, y1=y, y2=y + 330, y3=y + 460)
    for s, m in ((-1, G), (1, D)):
        P.mobiles.append(('vibre', P.barre(m, y, cx + s * col, y + 330, 12, frotte=0.05), s, (m, y, cx + s * col, y + 330)))
        P.mobiles.append(('vibre', P.barre(cx + s * col, y + 330, cx + s * col, y + 460, 12, frotte=0.05), s, (cx + s * col, y + 330, cx + s * col, y + 460)))
    P.rond(cx, y + 640, 40.0, 'champignon', rebond=0.9, genre='champignon')
    return y + 760


FAIRE = {'rampes': ob_rampes, 'pics': ob_pics, 'plancher': ob_plancher, 'trappes': ob_trappes, 'turbo': ob_turbo, 'plots': ob_plots, 'moulins': ob_moulins,
         'champignons': ob_champignons, 'tapis': ob_tapis, 'portails': ob_portails, 'pendules': ob_pendules, 'entonnoir': ob_entonnoir}


def parcours(rng, n, suite, regle):
    """le départ, les obstacles dans l'ordre, l'arrivée"""
    P = Parcours(); y = 260.0
    porte = P.barre(G, 0, D, 0, 12, rebond=0.2, genre='depart', ref=P.piece('depart', y=0.0))
    for k, nom in enumerate(suite):
        P.piece('partie', nom=nom, y=y); y = FAIRE[nom](P, y, rng, max(2, n - len(P.barrieres)))       # un plancher compte ceux qui restent : à deux, il lui faut moins de chocs
        # « elimination » : n - 2 barrières réparties le long du parcours ; il en reste deux, et c'est l'arrivée qui les départage
        q, w = max(1, len(suite) - 1), min(n - 2, len(suite) - 1)
        if regle == 'elimination' and k < q and (k + 1) * w // q > k * w // q: P.barrieres.append(round(y + 40, 1)); P.piece('barriere', y=y + 40, k=len(P.barrieres) - 1); y += 120
        else: y += 60
    fin = y + 60; P.piece('arrivee', y=fin); sol = fin + 430
    P.barre(G, sol, D, sol, 14, rebond=0.15, frotte=0.4, genre='sol'); P.piece('sol', y=sol)
    P.barre(G, -900, G, sol + 20, 10, frotte=0.03); P.barre(D, -900, D, sol + 20, 10, frotte=0.03)
    return P, porte, fin


# ─────────────────────────────── la physique ───────────────────────────────
def ouverture(t, periode, phase):
    """une trappe : 0 fermée, 1 ouverte ; elle s'ouvre et se referme en un quart de seconde"""
    u = (t / periode + phase) % 1.0; k = 0.25 / periode
    return min(1.0, u / k) if u < 0.5 else max(0.0, 1 - (u - 0.5) / k)


def simuler(P, porte, fin, n, places, demi, coin, regle, rng, tmax):
    """une descente. `demi` = la moitié du côté d'un cube (ou le rayon d'une bille), `coin` = le rayon de ses coins (coin = demi : une bille).
    Renvoie un dict : les positions 60 fois par seconde, les chocs, les planchers cassés, l'ordre d'arrivée… (None si trop long)"""
    e = demi - coin; I = (2 * demi) ** 2 / 6 if e > 0 else demi ** 2 / 2
    pos = np.array([[x, -demi - 26.0 - 14 * (k % 2)] for k, x in enumerate(places)], float); vit = np.zeros((n, 2)); ang = rng.uniform(-0.2, 0.2, n) if e > 0 else np.zeros(n); rot = rng.uniform(-1, 1, n)
    B = np.array(P.barres, float); m = len(B); genre = P.genre; rebond = P.rebond; frotte = P.frotte; tapis = P.tapis; ref = P.ref
    vx = np.zeros(m); vy = np.zeros(m); vw = np.zeros(m); px = np.zeros(m); py = np.zeros(m)          # la vitesse propre de chaque barre
    haut, bas = np.minimum(B[:, 1], B[:, 3]) - B[:, 4], np.maximum(B[:, 1], B[:, 3]) + B[:, 4]
    for mo in P.mobiles:                                                                                # une barre qui bouge : toute la zone qu'elle balaie
        if mo[0] in ('moulin', 'pendule'):
            q = P.pieces[mo[2]]; haut[mo[1]] = q['y'] - (190 if mo[0] == 'moulin' else 60); bas[mo[1]] = q['y'] + (190 if mo[0] == 'moulin' else 400)
    existe = np.ones(m, bool); planchers = [k for k, q in enumerate(P.pieces) if q['type'] == 'plancher']
    coins = np.array([[e, e], [-e, e], [-e, -e], [e, -e]] if e > 0 else [[0.0, 0.0]]); nc = len(coins)
    etat = np.zeros(n, int)                                                                             # 0 en course, 1 arrivé, 2 éliminé
    arrive, elimine = [None] * n, [None] * n; coups = {}; casse = {}; chocs, sauts, passages, touches = [], [], [], []
    plus_bas, depuis = pos[:, 1].copy(), np.zeros(n); dernier_choc = np.full(n, -9.0); dernier_portail = np.full(n, -9.0)
    traj = []; actifs = np.arange(m); proche = (2 * (e * math.sqrt(2) + coin)) ** 2; ouvert = False; barriere = 0; issue = None; fin_calcul = None; i = 0
    vmax_i = np.full(n, VMAX)
    def pousser(a, cx, cy, nx, ny, prof, r, mu, sx, sy, b=None, elan=0.0):
        """un contact : l'impulsion qui sépare, le frottement, puis on écarte ; `b` = un autre coureur ; renvoie la force du choc"""
        ax, ay = cx - pos[a, 0], cy - pos[a, 1]
        wx, wy = vit[a, 0] - rot[a] * ay - sx, vit[a, 1] + rot[a] * ax - sy
        if b is not None:
            bx, by = cx - pos[b, 0], cy - pos[b, 1]; wx -= vit[b, 0] - rot[b] * by; wy -= vit[b, 1] + rot[b] * bx
        vn = wx * nx + wy * ny; part = 0.8 if b is None else 0.4
        corr = max(0.0, prof - 0.4) * part; pos[a, 0] += nx * corr; pos[a, 1] += ny * corr
        if b is not None: pos[b, 0] -= nx * corr; pos[b, 1] -= ny * corr
        if vn >= 0: return 0.0
        rn = ax * ny - ay * nx; k = 1 + rn * rn / I
        if b is not None: rb = bx * ny - by * nx; k += 1 + rb * rb / I
        rr = r if vn < -70 else 0.0; j = -(1 + rr) * vn / k
        if elan and vn < -30: j = max(j, (elan - vn) / k)
        tx, ty = -ny, nx; vt = wx * tx + wy * ty; rt = ax * ty - ay * tx; kt = 1 + rt * rt / I
        if b is not None: rtb = bx * ty - by * tx; kt += 1 + rtb * rtb / I
        jt = max(-mu * j, min(mu * j, -vt / kt)); fx, fy = j * nx + jt * tx, j * ny + jt * ty
        vit[a, 0] += fx; vit[a, 1] += fy; rot[a] += (ax * fy - ay * fx) / I
        if b is not None: vit[b, 0] -= fx; vit[b, 1] -= fy; rot[b] -= (bx * fy - by * fx) / I
        return -vn
    def choquer(t, a, force, cx, cy, quoi):
        if force > 210 and t - dernier_choc[a] > 0.085: dernier_choc[a] = t; chocs.append((t, int(a), float(force), float(cx), float(cy), quoi))
    while True:
        t = i * DT
        if i % 4 == 0: traj.append(np.concatenate([pos, ang[:, None]], 1).copy())
        if not ouvert and t >= DEPART: ouvert = True; existe[porte] = False
        en = etat < 2
        # les barres qui bougent
        for mo in P.mobiles:
            b = mo[1]
            if not existe[b]: continue
            if mo[0] == 'trappe':
                q = P.pieces[mo[2]]; o, o2 = ouverture(t, q['periode'], q['phase']), ouverture(t + DT, q['periode'], q['phase']); L = (M - G) * (1 - o)
                s = 1 if q['cote'] == 0 else -1; bord = G if q['cote'] == 0 else D; B[b, 2] = bord + s * max(2.0, L); vx[b] = 0.0
            elif mo[0] == 'moulin':
                q = P.pieces[mo[2]]; a = q['a0'] + q['omega'] * t + mo[3] * math.pi / 2; dx, dy = q['l'] * math.cos(a), q['l'] * math.sin(a)
                B[b, :4] = (q['x'] - dx, q['y'] - dy, q['x'] + dx, q['y'] + dy); vw[b] = q['omega']; px[b], py[b] = q['x'], q['y']
            elif mo[0] == 'pendule':
                q = P.pieces[mo[2]]; a = q['amplitude'] * math.sin(q['pulsation'] * t + q['phase']); w = q['amplitude'] * q['pulsation'] * math.cos(q['pulsation'] * t + q['phase'])
                x, y = q['x'] + q['l'] * math.sin(a), q['y'] + q['l'] * math.cos(a); B[b, :4] = (x, y, x, y); vx[b], vy[b] = q['l'] * math.cos(a) * w, -q['l'] * math.sin(a) * w
            else:                                                                                       # l'entonnoir vibre : rien ne reste coincé en travers
                dec = 13 * math.sin(t * 13 + (0 if mo[2] < 0 else 1.3)); x1, y1, x2, y2 = mo[3]; B[b, :4] = (x1 + (dec if x1 not in (G, D) else 0), y1, x2 + dec, y2); vx[b] = 13 * 13 * math.cos(t * 13 + (0 if mo[2] < 0 else 1.3))
        # l'élan
        vit[en, 1] += GRAVITE * DT; vmax_i[:] = VMAX
        for z in P.zones:
            if z[0] == 'turbo':
                for a in np.flatnonzero(en & (pos[:, 0] > z[1]) & (pos[:, 0] < z[2]) & (pos[:, 1] > z[3]) & (pos[:, 1] < z[4] + 260)):
                    vmax_i[a] = VTURBO
                    if pos[a, 1] < z[4]: vit[a, 1] += 3000 * DT; vit[a, 0] *= 0.985
            else:
                for a in np.flatnonzero(en & (np.hypot(pos[:, 0] - z[1], pos[:, 1] - z[2]) < z[3]) & (t - dernier_portail > 0.8)):
                    passages.append((t, int(a), z[6], float(pos[a, 0]), float(pos[a, 1]))); pos[a] = (z[4], z[5]); vit[a] = (float(rng.uniform(-120, 120)), 260.0); dernier_portail[a] = t; plus_bas[a] = z[5]; depuis[a] = t
        v = np.hypot(vit[:, 0], vit[:, 1]); trop = v > vmax_i
        if trop.any(): vit[trop] *= (vmax_i[trop] / v[trop])[:, None]
        rot *= 1 - 0.6 * DT; np.clip(rot, -16, 16, out=rot); pos += vit * DT; ang += rot * DT
        if i % 12 == 0:
            ys = pos[en, 1]; actifs = np.flatnonzero(existe & (bas > ys.min() - 90) & (haut < ys.max() + 90)) if len(ys) else actifs[:0]
            if len(actifs) > 26:                                                                        # le peloton est étiré : seulement les barres proches d'un coureur
                pres = np.zeros(len(actifs), bool)
                for yy in ys: pres |= (bas[actifs] > yy - 90) & (haut[actifs] < yy + 90)
                actifs = actifs[pres]
        c, s = np.cos(ang), np.sin(ang); K = np.stack([c[:, None] * coins[:, 0] - s[:, None] * coins[:, 1], s[:, None] * coins[:, 0] + c[:, None] * coins[:, 1]], -1) + pos[:, None, :]
        if len(actifs):
            A = B[actifs]; d = A[:, 2:4] - A[:, :2]; L2 = d[:, 0] ** 2 + d[:, 1] ** 2 + 1e-9
            KK = K.reshape(-1, 2); w = KK[:, None, :] - A[None, :, :2]; u = np.clip((w[..., 0] * d[:, 0] + w[..., 1] * d[:, 1]) / L2, 0, 1)
            ex, ey = w[..., 0] - u * d[:, 0], w[..., 1] - u * d[:, 1]; dd = ex * ex + ey * ey; lim = A[:, 4] + coin
            for k, b_ in zip(*np.nonzero(dd < lim * lim)):
                a = k // nc
                if etat[a] == 2: continue
                b = int(actifs[b_]); dist = math.sqrt(dd[k, b_]) or 1e-6; nx, ny = ex[k, b_] / dist, ey[k, b_] / dist; r = A[b_, 4]
                touches.append((a, b, KK[k, 0] - nx * coin, KK[k, 1] - ny * coin, nx, ny, lim[b_] - dist))
            if e > 0:                                                                                   # le bout d'une barre (ou un plot) contre le plat d'un cube
                bouts = np.concatenate([A[:, :2], A[:, 2:4]]); ray = np.concatenate([A[:, 4], A[:, 4]]); r0 = bouts[None, :, :] - pos[:, None, :]
                lx = r0[..., 0] * c[:, None] + r0[..., 1] * s[:, None]; ly = -r0[..., 0] * s[:, None] + r0[..., 1] * c[:, None]
                qx, qy = np.clip(lx, -e, e), np.clip(ly, -e, e); hx, hy = lx - qx, ly - qy; hh = hx * hx + hy * hy; lim2 = ray + coin
                for a, b_ in zip(*np.nonzero((hh < lim2 * lim2) & ((np.abs(lx) < e) | (np.abs(ly) < e)))):
                    if etat[a] == 2: continue
                    dist = math.sqrt(hh[a, b_])
                    if dist < 1e-6:                                                                     # le bout est entré dans le cube : on sort par la face la plus proche
                        gx, gy = e - abs(lx[a, b_]), e - abs(ly[a, b_])
                        ux, uy = ((1.0 if lx[a, b_] > 0 else -1.0), 0.0) if gx < gy else (0.0, (1.0 if ly[a, b_] > 0 else -1.0)); prof = lim2[b_] + min(gx, gy); dist = 0.0
                    else: ux, uy = hx[a, b_] / dist, hy[a, b_] / dist; prof = lim2[b_] - dist
                    wx, wy = ux * c[a] - uy * s[a], ux * s[a] + uy * c[a]; b = int(actifs[b_ % len(actifs)])
                    qxw, qyw = qx[a, b_] * c[a] - qy[a, b_] * s[a] + pos[a, 0], qx[a, b_] * s[a] + qy[a, b_] * c[a] + pos[a, 1]
                    touches.append((a, b, qxw + wx * coin, qyw + wy * coin, -wx, -wy, prof))
            for a, b, cx, cy, nx, ny, prof in touches:
                g = genre[b]; sx, sy = vx[b] - vw[b] * (cy - py[b]), vy[b] + vw[b] * (cx - px[b])
                if tapis[b]:
                    lx_, ly_ = B[b, 2] - B[b, 0], B[b, 3] - B[b, 1]; ll = math.hypot(lx_, ly_) or 1; dessus = 1 if ny < 0 else -1; sx += tapis[b] * lx_ / ll * dessus; sy += tapis[b] * ly_ / ll * dessus
                force = pousser(a, cx, cy, nx, ny, prof, rebond[b], frotte[b], sx, sy, elan=560.0 if g == 'champignon' else 610.0 if g == 'plancher' and ny < -0.5 else 0.0)
                if g == 'plancher' and force > 110 and existe[b]:
                    p = ref[b]; L = coups.setdefault(p, [])
                    if not L or t - L[-1] > 0.03: L.append(t)
                    if len(L) >= P.pieces[p]['coups']: casse[p] = t; existe[b] = False; actifs = actifs[actifs != b]
                choquer(t, a, force, cx, cy, g)
            touches.clear()
        # les coureurs entre eux
        for a in range(n):
            if etat[a] == 2: continue
            for b in range(a + 1, n):
                if etat[b] == 2: continue
                gx, gy = pos[a, 0] - pos[b, 0], pos[a, 1] - pos[b, 1]; g2 = gx * gx + gy * gy
                if g2 >= proche: continue
                if e == 0:
                    dist = math.sqrt(g2) or 1e-6
                    if dist < 2 * coin:
                        nx, ny = gx / dist, gy / dist; f = pousser(a, pos[b, 0] + nx * coin, pos[b, 1] + ny * coin, nx, ny, 2 * coin - dist, 0.45, 0.08, 0, 0, b=b)
                        if f: choquer(t, a, f, pos[b, 0] + nx * coin, pos[b, 1] + ny * coin, 'coureur')
                    continue
                for u_, w_, sg in ((a, b, 1), (b, a, -1)):                                              # chaque coin de l'un contre le plat (ou le coin) de l'autre
                    for q in range(4):
                        rx, ry = K[u_, q, 0] - pos[w_, 0], K[u_, q, 1] - pos[w_, 1]; lx, ly = rx * c[w_] + ry * s[w_], -rx * s[w_] + ry * c[w_]
                        qx, qy = max(-e, min(e, lx)), max(-e, min(e, ly)); hx, hy = lx - qx, ly - qy; hh = hx * hx + hy * hy
                        if hh >= 4 * coin * coin: continue
                        dist = math.sqrt(hh)
                        if dist < 1e-6:
                            gx_, gy_ = e - abs(lx), e - abs(ly); hx, hy = ((1.0 if lx > 0 else -1.0), 0.0) if gx_ < gy_ else (0.0, (1.0 if ly > 0 else -1.0)); prof = 2 * coin + min(gx_, gy_)
                        else: hx, hy = hx / dist, hy / dist; prof = 2 * coin - dist
                        nx, ny = hx * c[w_] - hy * s[w_], hx * s[w_] + hy * c[w_]                        # de w_ vers u_
                        f = pousser(u_, K[u_, q, 0] - nx * coin, K[u_, q, 1] - ny * coin, nx, ny, prof, 0.35, 0.12, 0, 0, b=w_)
                        if f: choquer(t, u_, f, K[u_, q, 0] - nx * coin, K[u_, q, 1] - ny * coin, 'coureur')
        # le moteur ne laisse jamais personne dehors
        dehors = en & ((pos[:, 0] < G + 6) | (pos[:, 0] > D - 6))
        if dehors.any(): pos[dehors, 0] = np.clip(pos[dehors, 0], G + demi, D - demi)
        # un coureur coincé saute tout seul (la même règle pour tous)
        if i % 24 == 0 and ouvert:
            for a in np.flatnonzero(etat == 0):
                if pos[a, 1] > plus_bas[a] + 26: plus_bas[a] = pos[a, 1]; depuis[a] = t
                elif t - depuis[a] > COINCE and not any(p not in casse and P.pieces[p]['y'] - 260 < pos[a, 1] < P.pieces[p]['y'] for p in planchers):
                    vit[a] = (float(rng.uniform(-420, 420)), -float(rng.uniform(420, 640))); rot[a] = float(rng.uniform(-9, 9)); depuis[a] = t - COINCE + 1.1; sauts.append((t, int(a)))
        # l'élimination : à chaque barrière, le dernier disparaît
        if regle == 'elimination' and issue is None and barriere < len(P.barrieres):
            encore = np.flatnonzero(etat == 0); passes = [a for a in encore if pos[a, 1] > P.barrieres[barriere]]
            if len(encore) > 1 and len(passes) >= len(encore) - 1:
                for a in encore:
                    if a not in passes: etat[a] = 2; elimine[a] = t; chocs.append((t, int(a), 900.0, float(pos[a, 0]), float(pos[a, 1]), 'elimine')); pos[a] = np.nan; vit[a] = 0
                barriere += 1
        # l'arrivée
        for a in np.flatnonzero(etat == 0):
            if pos[a, 1] > fin: etat[a] = 1; arrive[a] = t
        reste = int((etat == 0).sum())
        if issue is None:
            if regle == 'dernier':
                if reste == 1: issue = (t, int(np.flatnonzero(etat == 0)[0]))
            elif (etat == 1).any(): issue = (t, int(np.flatnonzero(etat == 1)[0]))
            elif regle == 'elimination' and reste == 1: issue = (t, int(np.flatnonzero(etat == 0)[0]))
            if issue: fin_calcul = t + commun.APRES + 0.2
        if fin_calcul and t >= fin_calcul: break
        if t > tmax + 6 and issue is None: return None
        i += 1
    return {'traj': np.array(traj), 'issue': issue, 'arrive': arrive, 'elimine': elimine, 'coups': coups, 'casse': casse, 'chocs': chocs, 'sauts': sauts, 'passages': passages}


# ─────────────────────────────── le film : ralenti, places, caméra ───────────────────────────────
def lisser(x, sigma):
    """un lissage sans retard (tout est déjà calculé : la caméra sait où va la course)"""
    r = max(1, int(sigma * 60 * 3)); g = np.exp(-0.5 * (np.arange(-r, r + 1) / (sigma * 60)) ** 2); g /= g.sum()
    return np.convolve(np.pad(x, r, mode='edge'), g, 'valid')


def filmer(x, n, regle, fin):
    """le temps du film (au ralenti autour de l'issue), les places de chacun à chaque image, le meneur et la caméra"""
    ti, W = x['issue']; T = x['traj']; dernier = (len(T) - 1) / 60
    def vitesse(t):
        doux = lambda u: u * u * (3 - 2 * u) if 0 < u < 1 else float(u >= 1)
        return 1 - 0.7 * doux((t - (ti - 0.62)) / 0.22) * (1 - doux((t - ti - 0.05) / 0.3))
    phys, t = [], 0.0
    while t < dernier: phys.append(t); t += vitesse(t) / 60
    phys = np.array(phys); film = np.arange(len(phys)) / 60; vers = lambda q: float(np.interp(q, phys, film))
    k = np.clip(phys * 60, 0, len(T) - 1.001); i0 = k.astype(int); f = (k - i0)[:, None, None]; S = T[i0] * (1 - f) + T[i0 + 1] * f
    # la place de chacun : les arrivés dans l'ordre, puis les plus bas ; un éliminé reste derrière ceux qui courent encore
    y = S[:, :, 1].copy(); cle = np.where(np.isnan(y), -1e6, y)
    for a in range(n):
        if x['arrive'][a] is not None: cle[phys >= x['arrive'][a], a] = 1e6 - x['arrive'][a] * 100
        if x['elimine'][a] is not None: cle[phys >= x['elimine'][a], a] = -1e6 + x['elimine'][a] * 100
    ordre = np.argsort(-cle, axis=1, kind='stable')
    # le classement écrit : deux coureurs n'échangent leur place à l'écran que si le dépassement tient un instant (sinon, au coude à
    # coude, leurs noms resteraient l'un sur l'autre)
    aff, tient, rang = [int(a) for a in ordre[0]], {}, np.empty_like(ordre)
    for j in range(len(ordre)):
        for q in range(n - 1):
            a, b = aff[q], aff[q + 1]; ecart = cle[j, b] - cle[j, a]; m = tient.get((a, b), 0) + 1 if ecart > 14 else 0; tient[(a, b)] = m
            if m >= 9 or (ecart > 0 and max(abs(cle[j, a]), abs(cle[j, b])) > 5e5): aff[q], aff[q + 1] = b, a; tient[(a, b)] = 0   # arrivé ou éliminé : tout de suite
        for q, a in enumerate(aff): rang[j, a] = q
    rangs = np.stack([lisser(rang[:, a].astype(float), 0.07) for a in range(n)], 1)
    # les changements de meneur (ou de lanterne rouge) qui durent au moins un quart de seconde
    qui = ordre[:, 0] if regle == 'arrivee' else np.array([[a for a in o if x['elimine'][a] is None or phys[j] < x['elimine'][a]][-1] for j, o in enumerate(ordre)])
    meneurs, courant, j = [], int(qui[int(1.6 * 60)]) if len(qui) > 100 else int(qui[-1]), int(1.6 * 60)
    fin_course = vers(ti)
    while j < min(len(qui), int(fin_course * 60)):
        if qui[j] != courant and (qui[j:j + 15] == qui[j]).all(): courant = int(qui[j]); meneurs.append((j / 60, courant))
        j += 1
    # la caméra : les meneurs dans une course à l'arrivée, les derniers quand c'est derrière que tout se joue
    cible = np.zeros(len(phys)); sujet = np.zeros(len(phys))
    for j in range(len(phys)):
        en = [a for a in ordre[j] if not np.isnan(y[j, a]) and not (x['arrive'][a] is not None and phys[j] > x['arrive'][a])] or [W]
        if regle == 'arrivee' and phys[j] >= ti: en = [W]
        g = en[:3] if regle == 'arrivee' else en[-2:]; p = np.array([0.5, 0.3, 0.2][:len(g)] if regle == 'arrivee' else [0.4, 0.6][-len(g):]); ys = np.array([y[j, a] for a in g])
        cible[j] = float((ys * p).sum() / p.sum()); sujet[j] = y[j, en[0] if regle == 'arrivee' else en[-1]]
    trou = np.isnan(cible)
    if trou.any(): cible[trou] = np.interp(np.flatnonzero(trou), np.flatnonzero(~trou), cible[~trou])
    trou = np.isnan(sujet)
    if trou.any(): sujet[trou] = np.interp(np.flatnonzero(trou), np.flatnonzero(~trou), sujet[~trou])
    cy = lisser(cible, 0.34); cy = np.clip(cy, sujet - 330, sujet + 300); cy = lisser(cy, 0.13)
    doux = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))
    pose = doux((film - fin_course - 0.3) / 1.0); cy = cy * (1 - pose) + (fin + 430 - 51) * pose   # le sol au même endroit de l'écran, quelle que soit la règle
    zoom = 1.14 - 0.14 * doux((film - 1.0) / 1.0) + 0.2 * doux((film - (fin_course - 1.5)) / 1.3) + 0.36 * doux((film - fin_course - 0.35) / 1.1)
    wx = np.where(np.isnan(S[:, W, 0]), M, S[:, W, 0]); vers_lui = doux((film - (fin_course - 1.2)) / 1.4); cx = lisser(M + (wx - M) * vers_lui * 0.8, 0.12)
    return {'phys': phys, 'S': S, 'rangs': rangs, 'ordre': ordre, 'meneurs': meneurs, 'cam': np.stack([cx, cy, zoom, phys], 1), 'vers': vers, 'fin': fin_course}


# ─────────────────────────────── le choix du parcours ───────────────────────────────
VIFS, REGROUPENT = ['pics', 'champignons', 'moulins', 'plots', 'trappes', 'pendules'], ['plancher', 'entonnoir', 'trappes']


def suite_de(rng, k, voulus):
    """k obstacles : ceux demandés, dans l'ordre ; sinon, un vif d'abord (il se passe quelque chose tout de suite), jamais deux fois le
    même à la suite, et avant l'arrivée un qui regroupe le peloton : tout peut encore basculer"""
    if voulus: return [voulus[i % len(voulus)] for i in range(k)]
    L = [str(rng.choice(VIFS))]; reste = []
    while len(L) < k:
        if not reste: reste = [str(x) for x in rng.permutation(OBSTACLES)]
        x = reste.pop(0)
        if x != L[-1]: L.append(x)
    if k >= 3:
        bout = [x for x in REGROUPENT if x != L[-3]] if k > 3 else REGROUPENT
        L[-2] = str(rng.choice([x for x in bout if x != L[-1]] or REGROUPENT))
        if L[-1] in ('rampes', L[-2]): L[-1] = str(rng.choice([x for x in ('pics', 'plots', 'champignons', 'moulins') if x != L[-2]]))
    if k >= 4 and 'plancher' not in L: L[k // 2] = 'plancher' if 'plancher' not in (L[k // 2 - 1], L[k // 2 + 1]) else L[k // 2]
    return L


def defaut(x, F, tmin, tmax, regle, n):
    """ce qui manque à cette course, sans jamais regarder QUI gagne : la durée, un temps mort, un suspense trop mince, des sauts de
    dépannage en trop"""
    tv = F['fin']; cy = F['cam'][:, 1]; vu = lambda t, y: abs(y - cy[min(len(cy) - 1, int(t * 60))]) < 720
    ev = sorted([commun_t for t, a, f, cx, cyy, q in x['chocs'] if vu(commun_t := F['vers'](t), cyy)] + [F['vers'](t) for L in x['coups'].values() for t in L] + [F['vers'](q[0]) for q in x['passages']] + [F['vers'](t) for t in x['casse'].values()])
    ev = [DEPART] + [t for t in ev if DEPART < t < tv - 1.0] + [tv - 1.0]; mort = max(b - a for a, b in zip(ev, ev[1:]))
    arr = sorted(t for t in x['arrive'] if t is not None); serre = (arr[1] - arr[0]) if regle == 'arrivee' and len(arr) > 1 else (2.5 if regle == 'arrivee' else 0.6)
    change = len(F['meneurs']); voulu = 2 if tv < 21 else 3 if tv < 36 else 6
    return (round(max(0, tmin - tv, tv - tmax), 1), round(max(0, mort - 1.7), 1) + round(max(0, serre - 1.5), 1) + 0.4 * max(0, voulu - change) + 0.5 * max(0, len(x['sauts']) - max(2, tv / 9)))


def chercher(graine, n, forme, regle, tmin, tmax, voulus, essais=70, budget=75):
    demi = (36.0 if n <= 5 else 33.0 if n == 6 else 30.0) if forme == 'cube' else (37.0 if n <= 5 else 34.0 if n == 6 else 31.0); coin = round(demi * 0.3, 1) if forme == 'cube' else demi
    larg = (D - G) / n; places = [G + larg * (k + 0.5) for k in range(n)]; k = max(2, min(15, round(((tmin + tmax) / 2 - 2.5) / 3.7))); meilleur, t0 = None, time.time()
    for essai in range(essais):
        if meilleur and time.time() - t0 > budget: break                                                # un ordinateur lent garde la meilleure trouvée jusque-là
        rng = np.random.default_rng([graine, 53, essai]); suite = suite_de(rng, k, voulus); P, porte, fin = parcours(rng, n, suite, regle)
        x = simuler(P, porte, fin, n, places, demi, coin, regle, rng, tmax)
        if x is None: k = max(2, k - 1); continue
        F = filmer(x, n, regle, fin); m = defaut(x, F, tmin, tmax, regle, n)
        if meilleur is None or m < meilleur[0]: meilleur = (m, essai, x, F, P, fin, suite, demi, coin)
        if m == (0, 0): break
        if F['fin'] < tmin: k = min(16, k + 1)
        elif F['fin'] > tmax: k = max(2, k - 1)
    return meilleur


# ─────────────────────────────── les coureurs, le palmarès, les commentaires ───────────────────────────────
def loin(a, b):
    """à quel point deux couleurs se distinguent à l'œil (0 : la même ; 200 et plus : sans hésiter)"""
    (r, v, u), (r2, v2, u2) = [[int(h.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)] for h in (a, b)]; m = (r + r2) / 2
    return ((2 + m / 256) * (r - r2) ** 2 + 4 * (v - v2) ** 2 + (2 + (255 - m) / 256) * (u - u2) ** 2) ** 0.5


def distincts(candidats, n):
    """n coureurs, dans l'ordre du tirage, aux couleurs qu'on ne confond jamais : [(fiche, [couleurs possibles])] -> fiches. Trois
    pays rouges dans la même course, et plus personne ne sait lequel est le sien"""
    pris, ecart = [], lambda h: min([loin(h, p['couleur']) for p in pris] or [999])
    for seuil in (200, 150, 100):
        for e, C in candidats:
            if len(pris) < n and all(p['nom'] != e['nom'] for p in pris) and ecart(c := max(C, key=ecart)) >= seuil: pris.append({**e, 'couleur': c})
    while len(pris) < min(n, len(candidats)):                                                          # plus assez de couleurs franches : la plus éloignée de celles déjà prises
        e, C = max((x for x in candidats if all(p['nom'] != x[0]['nom'] for p in pris)), key=lambda x: max(map(ecart, x[1]))); pris.append({**e, 'couleur': max(C, key=ecart)})
    return pris


def coureurs_de(sorte, noms, n, r0):
    """[{nom, couleur, emoji ?, sens ?, bandes ?}], dans un ordre tiré AVANT la course"""
    if sorte == 'drapeaux':
        import course
        inconnus = [x for x in noms if x not in course.PAYS]
        if inconnus: sys.exit('Pays inconnus : ' + ', '.join(inconnus) + '. Connus : ' + ', '.join(sorted(course.PAYS)))
        L, vus = [], []
        for x in noms or [str(x) for x in r0.permutation(sorted(course.PAYS))]:
            sig = course.famille(*course.PAYS[x])                                                       # jamais deux drapeaux qui se ressemblent
            if sig in vus and not noms: continue
            e = course.bandes_de({'nom': x}); vus.append(sig); vives = [h for h in e['bandes'] if loin(h, '#ffffff') > 120 and loin(h, '#000000') > 200]
            L.append((e, vives or ['#8a93a6']))
        L = distincts(L, n)
    elif sorte in ('fruits', 'animaux'):
        T = FRUITS if sorte == 'fruits' else ANIMAUX; voulus = [x.lower() for x in noms]
        T2 = [t for v in voulus for t in T if v in t[0].lower()] if noms else [T[int(k)] for k in r0.permutation(len(T))]
        if noms and len(T2) != len(noms): sys.exit(f'Noms possibles pour « {sorte} » : ' + ', '.join(t[0] for t in T))
        L = distincts([({'nom': a, 'emoji': b}, [c]) for a, b, c in T2], n)
    else:
        noms = noms or ([str(x) for x in r0.permutation(['Léa', 'Tom', 'Nina', 'Hugo', 'Zoé', 'Max', 'Lily', 'Sam'])] if sorte == 'prenoms' else [])
        C = COULEURS[:n] if n <= 6 else COULEURS                                                        # les six couleurs les plus faciles à distinguer d'abord
        L = [{'nom': noms[k] if k < len(noms) else C[k][0], 'couleur': C[k][1]} for k in range(n)]
    return [L[int(k)] for k in r0.permutation(len(L))]


def palmares(a, D, sorte, regle, noms):
    """les VRAIES courses de la chaîne, déjà publiées, avec les mêmes coureurs : (numéro de celle-ci, victoires de chacun avant elle).
    Rien de publié : (None, None), et la vidéo n'affiche ni numéro ni classement."""
    if not a.get('compte'): return None, None
    try: V = json.loads((commun.dossier_compte(a['compte']) / 'etat.json').read_text(encoding='utf-8')).get('videos') or {}
    except Exception: return None, None
    def publiee(v): return bool(v.get('publiee')) or (v.get('publication_auto') or {}).get('statut') in ('publiee', 'envoyee')
    deja = [x for x in commun.registre(a['compte']).get('descente', []) if x.get('video') != D.name and x.get('sorte') == sorte and (x.get('regle') == 'dernier') == (regle == 'dernier') and publiee(V.get(x.get('video')) or {})]
    if not deja: return None, None
    return len(deja) + 1, [sum(1 for x in deja if x.get('vainqueur') == nom) for nom in noms]


DEVANT = ['{} passe devant !', '{} prend la tête !', 'Et voilà {} devant !']
REMONTE = ['{} double tout le monde !', '{} revient de loin !']
DANGER = ['{} est en danger !', '{} traîne derrière !', 'Attention, {} !']


def commenter(x, F, C, regle, n):
    """ce que dirait un ami devant la course : seulement ce qui se passe vraiment, une phrase à la fois"""
    t_ = F['vers']; dit = lambda k: C[k]['nom']; dans = lambda k: re.sub(r'^(Le |La |L’)', lambda m: m.group().lower(), C[k]['nom']); L = []; fin = F['fin']; ordre, phys = F['ordre'], F['phys']; place = lambda t, a: int(np.flatnonzero(ordre[min(len(ordre) - 1, max(0, int(t * 60)))] == a)[0])
    M_ = F['meneurs']
    for j, (t, a) in enumerate(M_):
        if (M_[j + 1][0] if j + 1 < len(M_) else fin) - t < 0.7: continue
        if regle == 'arrivee': loin = place(t - 3.5, a) >= max(2, n - 2); L.append((t, 4 if loin else 2, REMONTE if loin else DEVANT, a))
        else: L.append((t, 2, DANGER, a))
    L += [(t_(t), 3, 'Le plancher casse !', None) for t in x['casse'].values()]
    L += [(t_(q[0]), 1, f'Un portail pour {dans(q[1])} !', q[1]) for q in x['passages']]
    L += [(t_(t), 3, f'{dit(a)} se décoince !', a) for t, a in x['sauts']]
    L += [(t_(t), 6, f'{dit(a)} disparaît !', a) for a, t in enumerate(x['elimine']) if t is not None]
    garde, dites = [], {}
    for c in sorted(L, key=lambda c: (-c[1], c[0])):
        genre = c[2] if isinstance(c[2], str) else c[2][0]                                              # une belle remontée se dit deux fois au plus, le reste laisse sa place
        if 2.2 < c[0] < fin - 1.6 and all(abs(c[0] - g[0]) > 2.0 for g in garde) and dites.get(genre, 0) < (2 if c[2] is REMONTE else 3): garde.append(c); dites[genre] = dites.get(genre, 0) + 1
    R, fois = [], {}
    for t, _, s, k in sorted(garde, key=lambda c: c[0]):
        if not isinstance(s, str): i = fois.get(s[0], 0); fois[s[0]] = i + 1; s = s[i % len(s)]; s = s.format(dit(k) if s.startswith('{}') else dans(k))   # jamais deux fois la même phrase de suite
        R.append({'t': round(t, 3), 'texte': s, 'k': k})
    return R


# ─────────────────────────────── le son ───────────────────────────────
def sonner(D, r0, duree, x, F, regle, mode_son):
    """la course joue sa musique : une note douce à chaque choc, un battement qui accélère l'envie, un coup sourd sur le plancher"""
    H = musique.Harmonie(r0, mode=str(r0.choice(['mineur', 'dorien', 'majeur'])), mesure=2.4); piste, tik = musique.Piste(duree), musique.Piste(duree); t_ = F['vers']; fin = F['fin']; notes = mode_son == 'notes'
    sourd = lambda f, d: musique._basse(f, d) * np.exp(-np.arange(int(d * musique.SR)) / musique.SR / (d * 0.28))
    dep = t_(DEPART); dur = t_(x['issue'][0] - 0.62)                                                    # le battement se tait pendant le ralenti : on retient son souffle
    if notes:
        H.nappe(piste, 0, duree, gain=0.10); bpm = float(r0.integers(112, 129)); av = lambda t: min(1.0, max(0.0, (t - dep) / max(1.0, dur - dep)))
        H.pulsation(piste, dep, dur, bpm=bpm, gain=0.12, monte=lambda t: 0.8 + 0.5 * av(t))
        t = dep
        while t < dur: piste.poser(t, sourd(58.0, 0.24), gain=0.17 + 0.08 * av(t)); t += 60 / bpm
        N = H.notes_accord(0, 64, 90)
        for j in range(3): piste.poser(j * dep / 3, musique.celesta(musique.hz(N[min(j, len(N) - 1)]), 1.0), gain=0.34)
        for m in N[2:5]: piste.poser(dep, musique.celesta(musique.hz(m + 12 if m < 76 else m), 1.8), gain=0.26)
    for j in range(4): tik.poser(j * dep / 3, sourd(90.0 if j < 3 else 60.0, 0.25), gain=0.5)
    mel = musique.Melodie(H, r0, timbre=str(r0.choice(['celesta', 'kalimba'])), bas=62, haut=86, duree_note=1.1); cy = F['cam'][:, 1]; libre = -1.0
    for t, a, f, cx, y, quoi in x['chocs']:
        tf = t_(t)
        if tf < libre or tf > fin - 0.02 or abs(y - cy[min(len(cy) - 1, int(tf * 60))]) > 900 or quoi == 'elimine': continue
        libre = tf + (0.085 if f > 500 else 0.12); g = min(1.0, 0.35 + f / 1300)
        if notes: piste.poser(tf, mel.son(mel.note_suivante(tf)), gain=0.21 * g, pan=float((cx - M) / 700))
        if f > 620: tik.poser(tf, sourd(120.0, 0.12), gain=0.22 * g)
    for p, L in x['coups'].items():
        for t in L: piste.poser(t_(t), sourd(84.0, 0.2), gain=0.2); tik.poser(t_(t), sourd(84.0, 0.2), gain=0.4)
    for t in x['casse'].values():
        for P_ in (piste, tik): P_.poser(t_(t), sourd(46.0, 0.6), gain=0.5); P_.poser(t_(t), musique.souffle(0.5, rng=np.random.default_rng(3)), gain=0.2)
    for q in x['passages']:
        if not notes: continue
        for j, m in enumerate(H.notes_accord(t_(q[0]), 68, 92)[:5]): piste.poser(t_(q[0]) + 0.05 * j, musique.harpe(musique.hz(m), 1.4), gain=0.13)
    for a, t in enumerate(x['elimine']):
        if t is None: continue
        for P_ in (piste, tik): P_.poser(t_(t) - 0.1, musique.souffle(0.6, rng=np.random.default_rng(a + 5)), gain=0.22); P_.poser(t_(t), sourd(52.0, 0.5), gain=0.35)
    for P_ in (piste, tik): P_.poser(max(0, fin - 0.9), musique.souffle(1.0, rng=np.random.default_rng(9)) * np.linspace(0.1, 1, int(1.0 * musique.SR)), gain=0.2)
    if notes:
        gagne = regle != 'dernier'; N = H.notes_accord(fin, 60, 96)[-8:]
        for j, m in enumerate(N if gagne else N[::-1][:5]): piste.poser(fin + 0.09 * j, musique.celesta(musique.hz(m), 2.6), gain=0.26, pan=-0.6 + 0.17 * j)
        for m in H.notes_accord(fin, 48, 67)[:4]: piste.poser(fin, musique.cloche(musique.hz(m), 3.6), gain=0.15)
    piste.poser(fin, sourd(50.0, 0.6), gain=0.45); tik.poser(fin, sourd(50.0, 0.6), gain=0.6)
    piste.reverb(1.6, 0.18); lufs = piste.ecrire(D / 'voix_finale.wav'); tik.reverb(1.2, 0.15); tik.ecrire(D / 'son_tiktok.wav', lufs=-24)
    return lufs


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto', 'son': 'notes'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0]); D.mkdir(parents=True, exist_ok=True); graine = commun.choisir_graine(a, 'descente', D.name); r0 = np.random.default_rng([graine, 11]); tmin, tmax, palier = commun.bornes_issue(a, D)
    passe = commun.registre(a['compte']).get('descente', [])[-4:] if a.get('compte') else []
    def choix(cle, possibles, tirables=None):
        """ce qui est demandé, sinon un tirage (parmi `tirables`) qui évite ce que les dernières courses de la chaîne ont déjà montré"""
        v = a.get(cle)
        if isinstance(v, str) and v not in ('auto', ''):
            if v not in possibles: sys.exit(f'--{cle} : {v} inconnu. Possibles : ' + ', '.join(possibles))
            return v
        P = tirables or possibles; vus = [x.get(cle) for x in passe][-min(3, len(P) - 1):]; L = [x for x in P if x not in vus] or P
        return str(r0.choice(L))
    noms = [x.strip() for x in str(a['noms']).split(',') if x.strip()] if isinstance(a.get('noms'), str) else []
    sorte = choix('coureurs', SORTES, ['cubes', 'prenoms'] if noms else None); decor = choix('decor', DECORS); regle = choix('regle', REGLES)
    voulus = [x.strip() for x in str(a['obstacles']).split(',') if x.strip()] if isinstance(a.get('obstacles'), str) else None
    if voulus and [x for x in voulus if x not in OBSTACLES]: sys.exit('Obstacles inconnus : ' + ', '.join(x for x in voulus if x not in OBSTACLES) + '. Possibles : ' + ', '.join(OBSTACLES))
    n = int(a.get('nombre') or len(noms) or r0.integers(5, 8 if regle == 'elimination' else 7))
    if not 4 <= n <= 8: sys.exit('Il faut entre 4 et 8 coureurs.')
    C = coureurs_de(sorte, noms, n, r0); n = len(C)
    if n < 4: sys.exit('Il faut entre 4 et 8 coureurs.')
    t0 = time.time(); m = chercher(graine, n, 'cube' if sorte in ('cubes', 'prenoms') else 'bille', regle, tmin, tmax, voulus)
    if m is None: sys.exit('Aucune course ne finit dans la durée voulue : essaie une autre graine.')
    (hors, _), essai, x, F, P, yfin, suite, demi, coin = m; W = x['issue'][1]; tv = round(F['fin'], 3); calcul = round(time.time() - t0, 1)
    if hors > 0: print(f'⚠️ Aucune course entre {tmin:g} et {tmax:g} s avec cette graine : la plus proche finit à {tv:.1f} s.')
    duree = round(tv + commun.APRES, 2); nb = min(int(duree * 60) + 2, len(F['cam'])); t_ = F['vers']
    classe = [int(k) for k in F['ordre'][nb - 1]]
    if regle != 'dernier': classe = [W] + [k for k in classe if k != W]
    numero, avant = palmares(a, D, sorte, regle, [c['nom'] for c in C])
    accroche = a.get('accroche') if isinstance(a.get('accroche'), str) else str(r0.choice(ACCROCHES[regle])).format(quoi=QUOI[sorte][0], quel=QUOI[sorte][1])
    print(f"Descente, graine {graine}, essai {essai}, {n} coureurs ({sorte}), décor {decor}, règle {regle} : {C[W]['nom']} {'perd' if regle == 'dernier' else 'gagne'} à {tv:.1f} s ; {len(F['meneurs'])} changements en tête ; calcul {calcul} s")
    (D / 'medias').mkdir(exist_ok=True); lot = np.concatenate([F['cam'][:nb]] + [np.concatenate([F['S'][:nb, k], F['rangs'][:nb, k:k + 1]], 1) for k in range(n)], 1); (D / 'medias' / 'descente.bin').write_bytes(lot.astype('<f4').tobytes())
    r3 = lambda v: None if v is None else round(t_(v), 3)
    vu = [(round(t_(t), 3), k, round(f), round(cx), round(cy), q) for t, k, f, cx, cy, q in x['chocs'] if t_(t) < duree and q != 'elimine']
    scene = {'format': 'descente', 'graine': graine, 'essai': essai, 'accroche': accroche, 'sorte': sorte, 'decor': decor, 'regle': regle, 'n': n, 'demi': demi, 'coin': coin, 'murs': MURS, 'depart': round(t_(DEPART), 3), 'arrivee': yfin, 'suite': suite,
             'coureurs': C, 'vainqueur': W, 'classement': classe, 'tv': tv, 'duree': duree, 'nbEch': nb, 'hz': 60, 'pieces': P.pieces, 'barrieres': P.barrieres,
             'coups': {str(p): [round(t_(t), 3) for t in L] for p, L in x['coups'].items()}, 'casse': {str(p): r3(t) for p, t in x['casse'].items()}, 'chocs': vu, 'arrive': [r3(t) for t in x['arrive']], 'elimine': [r3(t) for t in x['elimine']],
             'passages': [[r3(q[0]), q[1], q[2], round(q[3]), round(q[4])] for q in x['passages']], 'meneurs': [[round(t, 3), k] for t, k in F['meneurs']], 'dits': commenter(x, F, C, regle, n), 'numero': numero, 'palmares': avant, 'quel': QUOI[sorte][1]}
    commun.ecrire_json(D / 'medias' / 'descente.json', scene)
    mode_son = str(a['son']); lufs = sonner(D, r0, duree, x, F, regle, mode_son)
    commun.preparer_sans_voix(D, duree, couverture=0.5)
    if mode_son.startswith('kit:'):
        cfg = json.loads((D / 'config.json').read_text(encoding='utf-8')); cfg['musique'] = {'fichier': mode_son[4:], 'volume': 0.5}; commun.ecrire_json(D / 'config.json', cfg, joli=True)
    commun.ecrire_json(D / 'evenements.json', {'issue': tv, 'meneurs': [round(t, 2) for t, _ in F['meneurs']], 'planchers': [r3(t) for t in x['casse'].values()], 'eliminations': sorted(t for t in scene['elimine'] if t)})
    resume = f"{n} {sorte}, décor {decor}, règle {regle}, {'perdant' if regle == 'dernier' else 'vainqueur'} {C[W]['nom']} à {tv:.1f} s"
    commun.resume_physique(D, 'descente', graine, essai, {'coureurs': [c['nom'] for c in C], 'sorte': sorte, 'decor': decor, 'regle': regle, 'obstacles': suite, 'vainqueur': C[W]['nom'], 'classement': [C[k]['nom'] for k in classe], 'fin': tv, 'duree': duree, 'palier': palier,
                                                          'changements': len(F['meneurs']), 'calcul_s': calcul, 'accroche': accroche, 'numero': numero, 'son': mode_son, 'lufs': lufs})
    commun.noter_graine(a.get('compte'), 'descente', graine, D.name, resume, sorte=sorte, coureurs=sorte, decor=decor, regle=regle, vainqueur=C[W]['nom'])
    print(f'Vidéo de {duree} s, son à {lufs} LUFS. Dans plans.tsx : <Descente /> sur [0, {duree}].')


if __name__ == '__main__': main()
