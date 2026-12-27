#!/usr/bin/env python3
"""Le fond hypnotique (style fondhypnotique) : l'animation physique de la moitié basse de l'écran, pendant que
l'histoire se raconte en haut. Elle ne touche ni à la voix ni au minutage : elle se règle sur leur durée.

    python3 outils/physique/fond.py <dossier_video> [--graine 48213 | --graine auto --compte <compte>]
            [--mode <animation>] [--duree 27.5]
    python3 outils/physique/fond.py --liste      -> toutes les animations (une cinquantaine)

À lancer APRÈS outils/prepare.py (la durée vient de minutage.json ; --duree pour un essai). Une cinquantaine d'animations,
chacune différente à chaque graine (couleurs, nombre, rythme, cadrage), jamais une que la chaîne a eue récemment. Trois sont
calculées ici (la physique), toutes les autres se dessinent directement à l'image (moteur/src/formats/hypno/, liste.json) :
  galton    des billes tombent à travers des clous et se rangent dans des colonnes en couches de couleur ; quand une
            colonne est pleine, le fond s'ouvre, tout s'écoule et ça recommence ;
  pendules  une rangée de pendules de longueurs différentes : leurs balancements dessinent des vagues, des spirales,
            puis se réalignent (une vraie loi physique : la période dépend de la longueur) ;
  anneaux   des balles rebondissent sans fin dans un anneau de laiton qui tourne, chacune tire son ruban.
Écrit medias/fond.json (et medias/fond.bin pour galton et anneaux), lus par <FondHypnotique />. Aucun son : la voix
et la musique de config.json restent seules (le fond est fait pour apaiser, pas pour distraire).
"""
import json, math, pathlib, sys, time
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, balles  # noqa: E402

HAUT, BAS = 960, 1920          # la moitié basse de l'écran
PALETTES = [                    # des peintures, les mêmes que celles des autres animations (hypno/matieres.ts)
    ['#e2483d', '#f08a24', '#f6c445', '#4fb477', '#2f9ec4', '#3f5fd0', '#8a5bd0', '#ee7fa8'],
    ['#c8402f', '#e8833a', '#f3c969', '#8fb76b', '#3c8f86', '#24648c', '#3b3f78', '#9b3f63'],
    ['#f2a0a4', '#f8c48a', '#fbe5a0', '#a9dcb4', '#8fd0dc', '#9db3ee', '#c3a5e8', '#f0b0d6'],
    ['#e63b5c', '#ff8a4a', '#ffd15c', '#25b99a', '#1794d1', '#5a4fd6', '#b04ad0', '#ff6fae'],
    ['#1f4e8c', '#2d86b8', '#6fc3d6', '#f3e6c4', '#f2b84b', '#e8713a', '#c03a48', '#6a2c5c'],
]


# ---------------- galton : la planche à clous ----------------
def galton(rng, duree):
    dx = float(rng.choice([58, 62, 66])); dy = dx * 0.85; rp = 6.5
    rb = dx / 6 * float(rng.uniform(0.91, 0.965))     # rayon des billes : trois de front par colonne, et elles se lisent sur un téléphone
    lignes = 9 if dx < 62 else 8                      # les colonnes gardent assez de hauteur pour une belle cloche
    y0 = HAUT + 90                                    # première rangée de clous (un seul clou : un triangle qui s'élargit)
    ybac = y0 + lignes * dy + 18                       # haut des colonnes
    sol = BAS - 52
    demi = (lignes / 2 + 1.5) * dx
    gauche, droite = 540 - demi, 540 + demi
    nb_col = int((droite - gauche) // dx); larg = (droite - gauche) / nb_col
    cols_x = [gauche + larg * (k + 0.5) for k in range(nb_col)]
    par_rang = max(1, int(larg // (2 * rb + 0.6)))
    pas_rang = (2 * rb) * 0.9
    rangs = int((sol - ybac - 10) // pas_rang)
    cap = par_rang * rangs
    debit = float(rng.uniform(8.5, 10.5)) * (62 / dx) ** 2.2                 # billes par seconde
    vague = float(rng.uniform(1.6, 2.6))               # une nouvelle couleur toutes les … secondes
    pal = PALETTES[int(rng.integers(len(PALETTES)))]
    g = 1700.0; DT = 1 / 600; ech = 10
    rows_y = np.array([y0 + j * dy for j in range(lignes)])
    # l'état
    billes = []        # dict par bille
    actives = []       # indices des billes qui tombent
    P = np.zeros((0, 2)); V = np.zeros((0, 2))
    remplie = [0] * nb_col
    places = [list(rng.permutation(par_rang)) for _ in range(nb_col)]
    cycle, ouvert, t, reserve = 0, None, -10.0, 0.0    # on commence 10 s avant l'image 0 : le tas est déjà là
    ferme = -99.0                                      # quand le fond s'est refermé pour la dernière fois
    ouvertures = []
    pas = 0
    while t < duree + 0.5:
        t += DT; pas += 1
        # le fond s'ouvre quand une colonne est presque pleine ; il se referme 1,6 s plus tard
        if ouvert is None and max(remplie) >= cap - par_rang and t < duree - 3.5:   # jamais de vidage dans les dernières secondes
            ouvert = t; ouvertures.append(round(t, 3))
            for b in billes:
                if b['cycle'] == cycle and b.get('pose') is not None: b['vide'] = round(t, 3)
        if ouvert is not None and t - ouvert > 0.6:
            ouvert = None; cycle += 1; remplie = [0] * nb_col; ferme = t
            # les billes encore en route se rangeront dans les colonnes vides (au lieu de tomber au travers)
            for i in actives: billes[i].pop('col', None); billes[i].pop('cible', None); billes[i]['cycle'] = cycle
            places = [list(rng.permutation(par_rang)) for _ in range(nb_col)]
        # le bec verse sans arrêt (les billes qui arrivent pendant que le fond est ouvert passent au travers)
        if True:
            # pendant le vidage et juste après, le bec verse trois fois plus : les colonnes ne restent pas vides
            # (et dès qu'une colonne approche du haut : ces billes arrivent juste après le vidage)
            bientot = max(remplie) >= cap - par_rang - 8 and t < duree - 3.5
            reserve += debit * DT * (3.0 if bientot or ouvert is not None or t - ferme < 1.5 else 1.0)
            while reserve >= 1:
                reserve -= 1
                x = 540 + rng.normal(0, 3.5)
                billes.append({'ne': t, 'cycle': cycle if ouvert is None else cycle + 1, 'c': int(((t + 10) // vague) % len(pal)), 'traj': []})
                P = np.vstack([P, [x, HAUT + 46]]); V = np.vstack([V, [rng.normal(0, 25), 60]]); actives.append(len(billes) - 1)
        if not actives: continue
        V[:, 1] += g * DT
        # dans les clous, la bille roule plus qu'elle ne vole : sa vitesse reste modeste (vitesse limite)
        sp = np.sqrt((V ** 2).sum(1)); lent = (P[:, 1] < ybac) & (sp > 520)
        V[lent] *= (520 / sp[lent])[:, None]
        P += V * DT
        # les clous : on regarde la rangée la plus proche et le clou le plus proche
        j = np.clip(np.round((P[:, 1] - y0) / dy).astype(int), 0, lignes - 1)
        decal = (j % 2) * 0.5
        k = np.round((P[:, 0] - 540) / dx - decal)
        px = 540 + (k + decal) * dx; py = rows_y[j]
        d = P - np.stack([px, py], 1); dist = np.sqrt((d ** 2).sum(1)) + 1e-9
        dans = np.abs(k + decal) <= j / 2 + 0.01         # seulement les clous du triangle
        choc = (dist < rb + rp) & (P[:, 1] < ybac) & dans
        if choc.any():
            n_ = d[choc] / dist[choc, None]
            vn = (V[choc] * n_).sum(1)
            vt = V[choc] - vn[:, None] * n_
            rebond = np.where(vn < 0, -0.25 * vn, vn)
            V[choc] = vt * 0.5 + rebond[:, None] * n_
            # la bille repart du côté du clou où elle l'a touché, avec une petite vitesse de côté : à chaque rangée,
            # une demi-case à gauche ou à droite (c'est ce qui dessine la cloche d'une vraie planche de Galton)
            cote = np.where(np.abs(n_[:, 0]) < 0.05, rng.choice([-1.0, 1.0], choc.sum()), np.sign(n_[:, 0]))
            V[choc, 0] = cote * rng.uniform(60, 110, choc.sum())
            P[choc] = np.stack([px[choc], py[choc]], 1) + n_ * (rb + rp + 0.1)
        # les bords penchés du triangle (comme sur une vraie planche de Galton)
        lim = 540 + ((P[:, 1] - y0) / dy / 2 + 0.75) * dx
        dehors = (P[:, 1] < ybac) & (np.abs(P[:, 0] - 540) > lim - 540)
        if dehors.any():
            sg = np.sign(P[dehors, 0] - 540)
            P[dehors, 0] = 540 + sg * (lim[dehors] - 540); V[dehors, 0] = -sg * np.abs(V[dehors, 0]) * 0.1
        # les parois
        P[:, 0] = np.clip(P[:, 0], gauche + rb, droite - rb)
        V[(P[:, 0] <= gauche + rb + 0.01) | (P[:, 0] >= droite - rb - 0.01), 0] *= -0.5
        # l'arrivée dans une colonne : la bille descend droit vers sa place
        fini = []
        for q, i in enumerate(actives):
            b = billes[i]
            if pas % ech == 0:
                if not b['traj']: b['e0'] = int(round(t * 60))
                b['traj'].append((round(float(P[q, 0]), 1), round(float(P[q, 1]), 1)))
            if P[q, 1] >= ybac - rb:
                if 'col' not in b:
                    col = int(np.clip((P[q, 0] - gauche) // larg, 0, nb_col - 1))
                    if remplie[col] >= cap: col = int(np.argmin(remplie))
                    n0 = remplie[col]; remplie[col] += 1
                    rg, pl = divmod(n0, par_rang)
                    pl = places[col][pl] if rg % 2 == 0 else par_rang - 1 - places[col][pl]
                    off = (rg % 2) * 0.5 if par_rang > 1 else 0
                    b['col'] = col
                    b['cible'] = (gauche + larg * col + rb + 0.4 + (min(pl + off, par_rang - 0.5)) * (larg - 2 * rb - 0.8) / max(1, par_rang - 0.5),
                                  sol - rb - rg * pas_rang)
                cx_, cy_ = b['cible']
                P[q, 0] += (cx_ - P[q, 0]) * 0.08; V[q, 0] = 0
                if P[q, 1] >= cy_:
                    b['pose'] = round(t, 4); b['xy'] = (round(cx_, 1), round(cy_, 1)); fini.append(q)
                    if ouvert is not None: b['vide'] = round(t, 4)   # le fond est ouvert : elle passe
        if fini:
            garde = [q for q in range(len(actives)) if q not in set(fini)]
            actives = [actives[q] for q in garde]; P = P[garde]; V = V[garde]
    # rangement : on n'écrit que ce qui se voit à partir de l'image 0
    traj, index = [], []
    for b in billes:
        debut_ech = b.get('e0', int(round(b['ne'] * 60)))
        index.append([debut_ech, len(traj) // 2, len(b['traj'])])
        for x, y in b['traj']: traj += [x, y]
    print(f'  galton : {len(billes)} billes, colonnes de {cap}, fond ouvert à {ouvertures}')
    donnees = {'mode': 'galton', 'palette': pal, 'rb': rb, 'rp': rp, 'dx': dx, 'dy': dy, 'lignes': lignes, 'y0': y0, 'ybac': ybac, 'sol': sol,
               'gauche': gauche, 'droite': droite, 'nbCol': nb_col, 'larg': larg, 'ouvertures': ouvertures,
               'billes': [[round(b['ne'], 3), b['c'], b.get('pose'), *(b.get('xy') or (None, None)), b.get('vide')] for b in billes], 'index': index}
    return donnees, np.array(traj, np.float32)


# ---------------- pendules : la vague de pendules ----------------
def pendules(rng, duree):
    n = int(rng.integers(15, 25))
    cycle = float(rng.uniform(40, 64))                 # tous réalignés après … secondes
    K = int(rng.integers(18, 30))                      # oscillations du plus long pendule pendant un cycle
    vue = str(rng.choice(['dessus', 'face']))
    pal = PALETTES[int(rng.integers(len(PALETTES)))]
    amplitude = float(rng.uniform(0.32, 0.45))         # radians
    depart = float(rng.uniform(0, cycle * 0.25))       # on entre dans le cycle déjà en mouvement
    periodes = [cycle / (K + k) for k in range(n)]
    longueurs = [9.81 * (T / (2 * math.pi)) ** 2 for T in periodes]   # en mètres : L = g (T / 2π)²
    return {'mode': 'pendules', 'n': n, 'cycle': cycle, 'K': K, 'vue': vue, 'palette': pal, 'amplitude': amplitude, 'depart': depart,
            'periodes': periodes, 'longueurs': longueurs, 'teinte0': float(rng.uniform(0, 360))}, None


# ---------------- anneaux : des balles qui rebondissent sans fin ----------------
def anneaux(rng, duree):
    centre = (540, HAUT + 480)
    R = float(rng.uniform(380, 415))
    M = balles.Monde(rng, centre, [{'R': R, 'ouverture': 0.0, 'angle0': 0.0, 'omega': 0.0}], gravite=float(rng.uniform(700, 1100)),
                     balles=int(rng.integers(5, 10)), rayon=float(rng.uniform(13, 18)), vitesse=float(rng.uniform(600, 900)), ferme=True, ecart=3.0)
    M.enregistrer()
    i = 0
    while M.t < duree + 0.5:
        M.pas(); i += 1
        if i % balles.ECH == 0: M.enregistrer()
    T = balles.tableau(M)
    return {'mode': 'anneaux', 'centre': centre, 'R': R, 'nbEch': int(T.shape[0]), 'nbBalles': int(T.shape[1]), 'hz': 60,
            'palette': PALETTES[int(rng.integers(len(PALETTES)))], 'teinte0': float(rng.uniform(0, 360)), 'rebonds': [[round(x[0], 3), x[1], round(x[2], 1), round(x[3], 1)] for x in M.rebonds],
            'tourne': float(rng.choice([-1, 1]) * rng.uniform(0.15, 0.4))}, T


# ---------------- le choix de l'animation ----------------
CALCULEES = {'galton': galton, 'pendules': pendules, 'anneaux': anneaux}
LISTE = pathlib.Path(__file__).resolve().parents[2] / 'moteur' / 'src' / 'formats' / 'hypno' / 'liste.json'


def motifs():
    """les animations dessinées directement à l'image (moteur/src/formats/hypno/) : [{id, nom}]"""
    try: return json.loads(LISTE.read_text(encoding='utf-8'))['motifs']
    except Exception: return []


def toutes_animations():
    return list(CALCULEES) + [m['id'] for m in motifs()]


def choisir_animation(rng, compte):
    """une animation au hasard, jamais une de celles que la chaîne a eues récemment (le spectateur ne revoit pas la même
    avant d'avoir vu presque toutes les autres)"""
    toutes = toutes_animations()
    deja = [x.get('resume') for x in commun.registre(compte).get('fondhypnotique', [])] if compte else []
    recentes = set(deja[-max(0, len(toutes) - 5):])
    libres = [m for m in toutes if m not in recentes] or toutes
    return str(rng.choice(libres))


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto'})
    if a.get('liste'):
        print('Les animations du fond (--mode <id>) :')
        print('  galton : la planche à clous, pendules : la vague de pendules, anneaux : les balles dans un anneau')
        for m in motifs(): print(f"  {m['id']} : {m['nom']}")
        return
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0])
    if a.get('duree'): duree = float(a['duree'])
    elif (D / 'minutage.json').exists(): duree = float(json.loads((D / 'minutage.json').read_text(encoding='utf-8'))['duree']) + 0.6
    else: sys.exit('Il faut minutage.json (lance d’abord outils/prepare.py) ou --duree.')
    graine = commun.choisir_graine(a, 'fondhypnotique', D.name)
    rng = np.random.default_rng(graine)
    mode = a.get('mode') or choisir_animation(rng, a.get('compte'))
    if mode not in toutes_animations(): sys.exit(f'Animation inconnue : {mode}. Liste : python3 outils/physique/fond.py --liste')
    t0 = time.time()
    if mode in CALCULEES: donnees, binaire = CALCULEES[mode](rng, duree)
    else: donnees, binaire = {'mode': 'motif', 'motif': mode}, None
    donnees.update({'graine': graine, 'duree': round(duree, 2)})
    (D / 'medias').mkdir(parents=True, exist_ok=True)
    # fond.bin existe toujours (vide pour les pendules, calculés directement à l'image)
    (D / 'medias' / 'fond.bin').write_bytes((binaire if binaire is not None else np.zeros(1, np.float32)).astype('<f4').tobytes())
    donnees['binaire'] = binaire is not None
    commun.ecrire_json(D / 'medias' / 'fond.json', donnees)
    calcul = round(time.time() - t0, 1)
    commun.resume_physique(D, 'fondhypnotique', graine, 0, {'mode': mode, 'duree': round(duree, 2), 'calcul_s': calcul})
    commun.noter_graine(a.get('compte'), 'fondhypnotique', graine, D.name, mode)
    print(f'Fond « {mode} », graine {graine}, {duree:.1f} s, calcul {calcul} s. Dans plans.tsx : <FondHypnotique /> sur toute la vidéo.')


if __name__ == '__main__': main()
