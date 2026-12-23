#!/usr/bin/env python3
"""La course éliminatoire (style course) : des billes aux couleurs de pays (ou de clubs) dans une arène vue de dessus ;
le mur s'abîme sous les chocs et cède bloc par bloc ; les billes qui passent par un trou sont éliminées ; la dernière
qui reste gagne. Gratuit, sans voix. CLAP NE CHOISIT JAMAIS LE VAINQUEUR : c'est la physique et la graine qui décident.

    python3 outils/physique/course.py <dossier_video> [--graine 48213 | --graine auto --compte <compte>]
            [--billes 12] [--equipes "France,Italie,Japon,…"] [--equipes-fichier equipes.json]
            [--accroche "Quel pays restera le dernier ?"] [--duree tres_courte|courte|moyenne] [--duree-min 17] [--duree-max 31]
            [--son notes|kit:<fichier>]

--equipes : des noms de la liste PAYS ci-dessous (sinon, tirés de la graine). --equipes-fichier : pour des clubs ou
des équipes inventées, [{"nom": "Les Rouges", "bandes": ["#d62828", "#ffffff"], "sens": "v"}, …] — des couleurs et
un nom seulement, jamais de logo ni d'écusson.
La durée : celle de la vidéo (ou de la chaîne), sauf --duree ou --duree-min / --duree-max (le moment où le vainqueur est
connu). Avec la même graine, le calcul cherche une partie de cette durée-là, où la première bille sort dans les premières
secondes et où il se passe toujours quelque chose (en rendant le mur plus ou moins solide, avec quelques blocs déjà
fissurés). Il ne regarde QUE ces moments, jamais qui gagne ; les places de départ et les couleurs sont tirées avant.
Même graine = même course, même vainqueur.
Écrit : medias/course.json et medias/course.bin (lus par <Course />), voix_finale.wav (nappe, pulsation, une note à
chaque élimination, un arpège pour le vainqueur), son_tiktok.wav, minutage.json, phrases.txt, config.json,
evenements.json, physique.json.
"""
import json, math, pathlib, sys, time
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402

# Des drapeaux dessinés simplement : des bandes (« h » horizontales, « v » verticales), une croix ou un disque.
# Les armoiries et les étoiles sont volontairement absentes : seulement des couleurs et un nom.
B, R, W, J, V, N, O = '#1f4fbf', '#d8262e', '#ffffff', '#f7c600', '#1a8f3c', '#151515', '#f28a1c'
PAYS = {
    'France': ('v', [B, W, R]), 'Italie': ('v', [V, W, R]), 'Allemagne': ('h', [N, R, J]), 'Belgique': ('v', [N, J, R]),
    'Pays-Bas': ('h', [R, W, B]), 'Colombie': ('h', [J, J, B, R]), 'Ukraine': ('h', ['#2a62c9', '#ffd23a']), 'Irlande': ('v', [V, W, O]),
    'Autriche': ('h', [R, W, R]), 'Pologne': ('h', [W, R]), 'Espagne': ('h', [R, J, J, R]), 'Portugal': ('v', [V, V, R, R, R]),
    'Roumanie': ('v', ['#1b3f9a', J, R]), 'Hongrie': ('h', [R, W, V]), 'Bulgarie': ('h', [W, '#0a9a5a', R]), 'Estonie': ('h', ['#2f7bd8', N, W]),
    'Lituanie': ('h', ['#fdb913', '#006a44', '#c1272d']), 'Lettonie': ('h', ['#9e3039', '#9e3039', W, '#9e3039', '#9e3039']),
    'Côte d’Ivoire': ('v', [O, W, V]), 'Nigeria': ('v', ['#118751', W, '#118751']), 'Mali': ('v', ['#14b53a', '#fcd116', '#ce1126']),
    'Gabon': ('h', ['#009e60', '#fcd116', '#3a75c4']), 'Bolivie': ('h', ['#d52b1e', '#f9e300', '#007934']), 'Pérou': ('v', [R, W, R]),
    'Argentine': ('h', ['#74acdf', W, '#74acdf']), 'Thaïlande': ('h', [R, W, '#2d2a4a', '#2d2a4a', W, R]), 'Indonésie': ('h', [R, W]),
    'Japon': ('disque', [W, '#bc002d']), 'Bangladesh': ('disque', ['#006a4e', '#f42a41']),
    'Suède': ('croix', ['#006aa7', '#fecc00']), 'Danemark': ('croix', ['#c8102e', W]), 'Finlande': ('croix', [W, '#003580']),
    'Norvège': ('croix2', ['#ba0c2f', W, '#00205b']), 'Islande': ('croix2', ['#02529c', W, '#dc1e35']),
    'Suisse': ('plus', ['#da291c', W]), 'Grèce': ('h', ['#0d5eaf', W, '#0d5eaf', W, '#0d5eaf', W, '#0d5eaf', W, '#0d5eaf']),
    'Luxembourg': ('h', ['#ed2939', W, '#00a1de']), 'Arménie': ('h', ['#d90012', '#0033a0', '#f2a800']), 'Tchéquie': ('h', [W, '#d7141a']),
    'Sierra Leone': ('h', ['#1eb53a', W, '#0072c6']), 'Guinée': ('v', ['#ce1126', '#fcd116', '#009460'])
}
ACCROCHES = ['Quel pays restera le dernier ?', 'Lequel sera le dernier dans l’arène ?', 'Qui va rester jusqu’au bout ?', 'Le dernier pays dans l’arène gagne. Lequel ?']

CENTRE = (664, 890)   # l'arène et la règle finissent au-dessus de la légende des applications (vers 1510)
RA, EP = 330.0, 44.0          # rayon intérieur de l'arène, épaisseur du mur
NB = 28                       # blocs du mur
PREMIERE, TEMPS_MORT, TEMPS_MORT_LONG = 4.5, 8.0, 12.0   # la première bille sort avant 4,5 s ; jamais plus de 8 s sans qu'une bille sorte (12 s dans une longue)
PAS, DT = 4, 1 / 240          # 4 pas de calcul par image du mouvement (60 par seconde) : une bille avance de moins de 4 pixels par pas
RETOUR = 0.03                 # la vitesse revient doucement vers la normale : 3 % de l'écart à chaque image (l'arène « vit » sans jamais s'arrêter)


def simuler(graine, essai, n, rayon, pv, tmax, apres=commun.APRES):
    """une course : renvoie un dict (ou None si personne n'a gagné avant tmax)"""
    rng = np.random.default_rng([graine, 31, essai])
    C = np.array(CENTRE, float)
    # des places de départ sans chevauchement
    p = []
    while len(p) < n:
        a, d = rng.uniform(0, 2 * np.pi), math.sqrt(rng.uniform(0.02, 1)) * (RA - rayon - 8)
        q = C + d * np.array([math.cos(a), math.sin(a)])
        if all(np.linalg.norm(q - x) > 2 * rayon + 6 for x in p) and (not pv['bumper'] or np.linalg.norm(q - C) > pv['bumper'] + rayon + 6): p.append(q)
    p = np.array(p); dirs = rng.uniform(0, 2 * np.pi, n)
    v0 = pv['vitesse']
    v = np.stack([np.cos(dirs), np.sin(dirs)], 1) * v0
    # chaque bloc a sa solidité (tirée de la graine) : le mur ne cède pas partout en même temps
    pv_blocs = np.maximum(1, np.round(pv['solidite'] * rng.uniform(0.35, 1.35, NB))).astype(int)
    # 3.33 : un trou dès la première image (on comprend le danger tout de suite) et quelques blocs déjà fissurés : la première
    # bille sort dans les premières secondes (avant, souvent après 9 s)
    tires = [int(x) for x in rng.choice(NB, 1 + pv['fissures'], replace=False)]; trou, fissures = tires[0], tires[1:]; pv_blocs[fissures] = 1
    pv_depart = pv_blocs.copy(); casse = [None] * NB; casse[trou] = 0.0; coups = [[] for _ in range(NB)]
    # une course longue : le mur s'effrite aussi tout seul, un bloc toutes les `chute` secondes, dans un ordre tiré avant le départ
    chute = float(pv.get('chute') or 0); a_tomber = [int(x) for x in rng.permutation(NB)] if chute else []; tombes = {}
    etat = np.zeros(n, int)       # 0 en course, 1 en train de sortir, 2 éliminée
    elim = [None] * n; ech = [p.copy()]; i = 0; vainqueur = None; tv = None
    span = 2 * np.pi / NB; demi_angle = math.asin(rayon / RA) * 0.55; TOUR = 2 * math.pi
    # 3.33 : tout ce qui peut se calculer d'un coup l'est (une course d'une minute se cherchait pendant plusieurs minutes)
    contact, bord, sortie = (2 * rayon) ** 2, (RA - rayon) ** 2, (RA + EP + rayon) ** 2; plot = (pv['bumper'] + rayon) ** 2 if pv['bumper'] else 0
    def paires():
        en = np.flatnonzero(etat == 0); x, y = np.triu_indices(len(en), 1); return en[x], en[y]
    ia, ib = paires()
    while True:
        i += 1; t = i * DT
        p += v * DT
        # chocs entre billes (masses égales : on échange les vitesses le long de la ligne des centres)
        if len(ia):
            ec = p[ia] - p[ib]; d2 = ec[:, 0] ** 2 + ec[:, 1] ** 2
            if d2.min() < contact:
                for q in np.flatnonzero(d2 < contact):
                    A, B2 = ia[q], ib[q]; ecart = p[A] - p[B2]; d = math.hypot(ecart[0], ecart[1])
                    if d >= 2 * rayon: continue
                    nrm = ecart / d if d > 1e-6 else np.array([1.0, 0.0]); rel = float((v[A] - v[B2]) @ nrm)
                    if rel < 0: v[A] -= rel * nrm; v[B2] += rel * nrm
                    rec = (2 * rayon - d) / 2 + 0.05; p[A] += nrm * rec; p[B2] -= nrm * rec
        dc = p - C; dd2 = dc[:, 0] ** 2 + dc[:, 1] ** 2
        # le plot central (s'il y en a un)
        if plot and dd2.min() < plot:
            for A in np.flatnonzero((dd2 < plot) & (etat == 0)):
                d = max(1e-6, math.sqrt(dd2[A])); nrm = dc[A] / d; vn = float(v[A] @ nrm)
                if vn < 0: v[A] -= 2 * vn * nrm
                p[A] = C + nrm * (pv['bumper'] + rayon + 0.05)
        # le mur
        if dd2.max() >= bord:
            rot = pv['angle0'] + pv['omega'] * t; partie = False
            for A in np.flatnonzero((dd2 >= bord) & (etat == 0)):
                rel = (math.atan2(dc[A][1], dc[A][0]) - rot) % TOUR
                b = int(rel // span) % NB; blocs = {int(((rel - demi_angle) % TOUR) // span) % NB, int(((rel + demi_angle) % TOUR) // span) % NB, b}
                if vainqueur is None and all(casse[x] is not None for x in blocs):
                    etat[A] = 1; partie = True; continue
                nrm = dc[A] / math.sqrt(dd2[A]); vn = float(v[A] @ nrm)
                if vn > 0:
                    v[A] -= 2 * vn * nrm
                    if casse[b] is None and vn > 0.25 * v0:
                        pv_blocs[b] -= 1; coups[b].append(round(t, 4))
                        if pv_blocs[b] <= 0: casse[b] = round(t, 4)
                p[A] = C + nrm * (RA - rayon - 0.05)
            if partie: ia, ib = paires()
            # les billes qui sortent : éliminées quand elles ont passé le mur
            for A in np.flatnonzero((dd2 > sortie) & (etat == 1)):
                etat[A] = 2; elim[A] = round(t, 4)
        # le bloc qui tombe tout seul (jamais choisi d'après la place des billes)
        if chute and vainqueur is None and t >= chute * (len(tombes) + 1):
            b = next((x for x in a_tomber if casse[x] is None), None)
            if b is None: chute = 0
            else: casse[b] = round(t, 4); tombes[b] = round(t, 4)
        if vainqueur is None:
            reste = int((etat == 0).sum())
            if reste == 1 and not (etat == 1).any(): vainqueur = int(np.flatnonzero(etat == 0)[0]); tv = round(t, 4)
            elif reste == 0: return None                                # deux billes sorties ensemble : partie nulle, on en cherche une autre
            elif t > tmax: return None
        elif t > tv + apres: break
        if i % PAS == 0:
            v *= (1 + RETOUR * (v0 / (np.sqrt(v[:, 0] ** 2 + v[:, 1] ** 2) + 1e-9) - 1))[:, None]
            ech.append(p.copy())
    return {'ech': np.array(ech, np.float32), 'pv': pv_depart.tolist(), 'elim': elim, 'casse': casse, 'coups': coups, 'vainqueur': vainqueur, 'tv': tv,
            'fissures': sorted(fissures), 'tombes': tombes}


def defaut(x, tmin, tmax):
    """ce qui manque à une partie (0, 0, 0 = rien) : la durée d'abord, puis la première sortie, puis les temps morts ; jamais qui gagne"""
    s = sorted(t for t in x['elim'] if t is not None); mort = TEMPS_MORT if tmax <= 40 else TEMPS_MORT_LONG
    return (round(max(0.0, tmin - x['tv'], x['tv'] - tmax), 2), round(max(0.0, s[0] - PREMIERE), 2), round(max(0.0, float(max(np.diff([0.0] + s))) - mort), 2))


def chercher(graine, n, rayon, pv, tmin, tmax, essais=80):
    """la première partie de cette graine qui a la bonne durée, une sortie dans les premières secondes et aucun temps mort ;
    sinon, celle qui s'en approche le plus. `pv` (la solidité du mur, le nombre de blocs déjà fissurés) est réglé en route."""
    meilleur, milieu, solide, longue = None, (tmin + tmax) / 2, float(pv['solidite']), tmin > 40
    # une course d'une minute : un mur très solide, et un bloc qui tombe tout seul de temps en temps (sinon, la fin traîne)
    if longue: pv.update({'solidite': 45, 'fissures': 0, 'chute': 14.0 if tmin < 50 else 17.0})
    for essai in range(essais):
        if not longue: pv['solidite'] = max(1, round(solide))
        x = simuler(graine, essai, n, rayon, pv, tmax)
        if x is None:                                                  # trop long (ou partie nulle)
            if longue: pv['chute'] = max(8.0, pv['chute'] - 1)
            else: solide = max(1.0, solide * 0.9)
            continue
        x.update({'essai': essai, 'solidite': pv['solidite'], 'chute': pv.get('chute', 0)}); m = defaut(x, tmin, tmax)
        if meilleur is None or m < defaut(meilleur, tmin, tmax): meilleur = x
        if m == (0, 0, 0): break
        if x['tv'] < tmin:                                             # trop court
            if longue: pv['chute'] = min(20.0, pv['chute'] + 1)
            else: solide += max(1.0, solide * (min(milieu / x['tv'], 1.6) - 1) * 0.6)
        if m[1] > 0 and not longue: pv['fissures'] = min(6, pv['fissures'] + 1)   # personne ne sort au début : un bloc fissuré de plus
    return meilleur


FAMILLES = {'rouge': (210, 35, 40), 'blanc': (250, 250, 250), 'bleu': (30, 70, 180), 'bleu clair': (110, 170, 225), 'vert': (20, 140, 70),
            'jaune': (250, 205, 20), 'noir': (20, 20, 20), 'orange': (240, 135, 30), 'bordeaux': (150, 45, 55)}


def famille(sens, bandes):
    """la « signature » d'un drapeau : sa forme (bandes en long, en large, croix…) et ses familles de couleurs ; deux
    drapeaux de même signature se confondent sur une bille (Pologne et Indonésie, Irlande et Côte d'Ivoire)"""
    def proche(h):
        c = tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
        return min(FAMILLES, key=lambda k: sum((a - b) ** 2 for a, b in zip(c, FAMILLES[k])))
    f = {proche(h) for h in bandes}
    if f == {'bordeaux', 'blanc'}: f = {'rouge', 'blanc'}
    return (sens if sens in ('h', 'v') else 'autre-' + sens, frozenset(f))


def bandes_de(e):
    if e['nom'] in PAYS and 'bandes' not in e:
        sens, b = PAYS[e['nom']]; return {'nom': e['nom'], 'sens': sens, 'bandes': b}
    return {'nom': e['nom'], 'sens': e.get('sens', 'h'), 'bandes': e['bandes']}


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto', 'son': 'notes'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0]); D.mkdir(parents=True, exist_ok=True)
    graine = commun.choisir_graine(a, 'course', D.name)
    r0 = np.random.default_rng(graine); tmin, tmax, palier = commun.bornes_issue(a, D)
    # les équipes (tirées AVANT la course, l'ordre des places de départ aussi)
    if a.get('equipes_fichier'):
        equipes = [bandes_de(e) for e in json.loads(pathlib.Path(a['equipes_fichier']).read_text(encoding='utf-8'))]
    elif a.get('equipes'):
        noms = [x.strip() for x in str(a['equipes']).split(',') if x.strip()]
        inconnus = [x for x in noms if x not in PAYS]
        if inconnus: sys.exit('Pays inconnus (utilise --equipes-fichier pour eux) : ' + ', '.join(inconnus))
        equipes = [bandes_de({'nom': x}) for x in noms]
    else:
        n = int(a.get('billes') or r0.integers(14 if tmin > 40 else 8, 21))   # une longue course à 9 billes traîne : 20 s sans une sortie
        # jamais deux drapeaux qui se ressemblent (rouge et blanc, par exemple) : on doit reconnaître chaque bille
        equipes, vus = [], []
        for x in r0.permutation(sorted(PAYS)):
            sig = famille(*PAYS[x])
            if sig in vus: continue
            equipes.append(bandes_de({'nom': str(x)})); vus.append(sig)
            if len(equipes) == n: break
    equipes = [equipes[k] for k in r0.permutation(len(equipes))]
    if a.get('billes') and len(equipes) < int(a['billes']):
        print(f'⚠️ {len(equipes)} billes seulement : il n’y a pas assez de drapeaux bien différents pour {a["billes"]}.')
    n = len(equipes)
    if not 4 <= n <= 24: sys.exit('Il faut entre 4 et 24 équipes.')
    rayon = 34.0 if n <= 10 else 29.0 if n <= 14 else 25.0
    # un tirage à part pour la course : elle ne dépend que de la graine et du nombre de billes, jamais des pays ni de la façon de les donner
    rc = np.random.default_rng([graine, 7])
    pv = {'vitesse': float(rc.uniform(360, 460)), 'solidite': int(rc.integers(3, 6)), 'omega': float(rc.choice([-1, 1]) * rc.uniform(0.12, 0.3)),
          'angle0': float(rc.uniform(0, 2 * np.pi)), 'bumper': float(rc.choice([0, 0, 46, 58])), 'fissures': 2}
    t0 = time.time(); res = chercher(graine, n, rayon, pv, tmin, tmax)
    if res is None: sys.exit('Aucune course ne finit dans la durée voulue : essaie une autre graine.')
    if defaut(res, tmin, tmax)[0] > 0:
        print(f'⚠️ Aucune course entre {tmin:g} et {tmax:g} s avec cette graine : la plus proche finit à {res["tv"]:.1f} s.')
    calcul = round(time.time() - t0, 1)
    essai = res['essai']; tv = res['tv']; duree = round(tv + commun.APRES, 2); W = res['vainqueur']
    ordre = sorted([k for k in range(n) if res['elim'][k] is not None], key=lambda k: res['elim'][k])
    print(f'Course, graine {graine}, essai {essai}, {n} billes : vainqueur {equipes[W]["nom"]} à {tv:.1f} s ; calcul {calcul} s')

    accroche = a.get('accroche') or str(r0.choice(ACCROCHES))
    T = res['ech'][: int(duree * 60) + 2]
    (D / 'medias').mkdir(exist_ok=True)
    (D / 'medias' / 'course.bin').write_bytes(T.astype('<f4').tobytes())
    scene = {'format': 'course', 'graine': graine, 'essai': essai, 'accroche': accroche, 'centre': CENTRE, 'ra': RA, 'ep': EP, 'nbBlocs': NB,
             'angle0': pv['angle0'], 'omega': pv['omega'], 'bumper': pv['bumper'], 'rayon': rayon, 'hz': 60, 'nbEch': int(T.shape[0]),
             'equipes': equipes, 'elim': res['elim'], 'vainqueur': W, 'tv': tv, 'duree': duree, 'solidite': res['solidite'], 'chute': res['chute'],
             'blocs': [{'casse': res['casse'][b], 'coups': res['coups'][b], 'pv': res['pv'][b], 'fissure': b in res['fissures'], 'tombe': b in res['tombes']} for b in range(NB)]}
    commun.ecrire_json(D / 'medias' / 'course.json', scene)

    # ---------- le son ----------
    H = musique.Harmonie(r0, mode=str(r0.choice(['mineur', 'dorien', 'mineur'])))
    piste = musique.Piste(duree); tik = musique.Piste(duree)
    mode_son = str(a['son'])
    restant = lambda t: sum(1 for k in range(n) if res['elim'][k] is None or res['elim'][k] > t)
    if mode_son == 'notes':
        H.nappe(piste, 0, duree, gain=0.10)
        bpm = float(r0.integers(96, 121))
        H.pulsation(piste, 0, tv, bpm=bpm, gain=0.11, monte=lambda t: 0.8 + 0.35 * (1 - (restant(t) - 1) / max(1, n - 1)))
        mel = musique.Melodie(H, r0, timbre='celesta', bas=64, haut=86)
    for k in ordre:
        te = res['elim'][k]
        if mode_son == 'notes':
            piste.poser(te, mel.son(mel.note_suivante(te)), gain=0.3, pan=0.3)
        s = musique.souffle(0.5, rng=np.random.default_rng(k + 5))
        piste.poser(te - 0.15, s, gain=0.07); tik.poser(te - 0.15, s, gain=0.3)
    for b in range(NB):
        tb = res['casse'][b]
        if tb is not None and tb <= tv:
            th = musique._basse(70.0, 0.25) * np.exp(-np.arange(int(0.25 * musique.SR)) / musique.SR / 0.06)
            piste.poser(tb, th, gain=0.16); tik.poser(tb, th, gain=0.4)
    if mode_son == 'notes':
        for j, m in enumerate(H.notes_accord(tv, 64, 96)[-7:]):
            piste.poser(tv + 0.1 * j, musique.celesta(musique.hz(m), 2.8), gain=0.24, pan=-0.6 + 0.2 * j)
        for m in H.notes_accord(tv, 48, 67)[:4]:
            piste.poser(tv + 0.05, musique.cloche(musique.hz(m), 4.0), gain=0.14)
    piste.reverb(2.0, 0.24)
    lufs = piste.ecrire(D / 'voix_finale.wav')
    tik.reverb(1.4, 0.2); tik.ecrire(D / 'son_tiktok.wav', lufs=-24)
    commun.preparer_sans_voix(D, duree, couverture=round(tv * 0.62, 2))
    if mode_son.startswith('kit:'):
        cfg = json.loads((D / 'config.json').read_text(encoding='utf-8')); cfg['musique'] = {'fichier': mode_son[4:], 'volume': 0.5}
        commun.ecrire_json(D / 'config.json', cfg, joli=True)
    commun.ecrire_json(D / 'evenements.json', {'eliminations': [res['elim'][k] for k in ordre], 'murs': sorted(x for x in res['casse'] if x), 'vainqueur': tv})
    resume = f"{n} billes, vainqueur {equipes[W]['nom']} à {tv:.1f} s"
    commun.resume_physique(D, 'course', graine, essai, {'billes': n, 'vainqueur': equipes[W]['nom'], 'ordre_elimination': [equipes[k]['nom'] for k in ordre],
                                                       'fin': tv, 'duree': duree, 'palier': palier, 'premiere_sortie': res['elim'][ordre[0]], 'calcul_s': calcul, 'accroche': accroche, 'son': mode_son, 'lufs': lufs})
    commun.noter_graine(a.get('compte'), 'course', graine, D.name, resume)
    print(f'Vidéo de {duree} s, son à {lufs} LUFS. Dans plans.tsx : <Course /> sur [0, {duree}].')


if __name__ == '__main__': main()
