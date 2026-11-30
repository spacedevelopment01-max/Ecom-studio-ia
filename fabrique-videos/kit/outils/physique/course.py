#!/usr/bin/env python3
"""La course éliminatoire (style course) : des billes aux couleurs de pays (ou de clubs) dans une arène vue de dessus ;
le mur s'abîme sous les chocs et cède bloc par bloc ; les billes qui passent par un trou sont éliminées ; la dernière
qui reste gagne. Gratuit, sans voix. CLAP NE CHOISIT JAMAIS LE VAINQUEUR : c'est la physique et la graine qui décident.

    python3 outils/physique/course.py <dossier_video> [--graine 48213 | --graine auto --compte <compte>]
            [--billes 12] [--equipes "France,Italie,Japon,…"] [--equipes-fichier equipes.json]
            [--accroche "Quel pays restera le dernier ?"] [--duree-min 26] [--duree-max 52] [--son notes|kit:<fichier>]

--equipes : des noms de la liste PAYS ci-dessous (sinon, tirés de la graine). --equipes-fichier : pour des clubs ou
des équipes inventées, [{"nom": "Les Rouges", "bandes": ["#d62828", "#ffffff"], "sens": "v"}, …] — des couleurs et
un nom seulement, jamais de logo ni d'écusson.
La durée : avec la même graine, le calcul cherche une partie dont le vainqueur est connu entre --duree-min et
--duree-max secondes (en rendant le mur plus ou moins solide). Il ne regarde QUE la durée, jamais qui gagne ; les
places de départ et les couleurs sont tirées avant. Même graine = même course, même vainqueur.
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

CENTRE = (664, 1000)
RA, EP = 330.0, 44.0          # rayon intérieur de l'arène, épaisseur du mur
NB = 28                       # blocs du mur
DT = 1 / 600


def simuler(graine, essai, n, rayon, pv, tmax, apres=4.5):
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
    pv_depart = pv_blocs.copy(); casse = [None] * NB; coups = [[] for _ in range(NB)]
    etat = np.zeros(n, int)       # 0 en course, 1 en train de sortir, 2 éliminée
    elim = [None] * n; ech = []; t = 0.0; i = 0; vainqueur = None; tv = None
    span = 2 * np.pi / NB; demi_angle = math.asin(rayon / RA) * 0.55
    ech.append(p.copy())
    while True:
        t += DT; i += 1
        p += v * DT
        en = np.where(etat == 0)[0]
        # chocs entre billes (masses égales : on échange les vitesses le long de la ligne des centres)
        if len(en) > 1:
            P = p[en]; dvec = P[:, None, :] - P[None, :, :]; dist = np.sqrt((dvec ** 2).sum(2)) + np.eye(len(en)) * 1e9
            ii, jj = np.where(np.triu(dist < 2 * rayon, 1))
            for a, b in zip(ii, jj):
                A, Bb = en[a], en[b]; nrm = (p[A] - p[Bb]) / dist[a, b]
                rel = float((v[A] - v[Bb]) @ nrm)
                if rel < 0: v[A] -= rel * nrm; v[Bb] += rel * nrm
                rec = (2 * rayon - dist[a, b]) / 2 + 0.05; p[A] += nrm * rec; p[Bb] -= nrm * rec
        # le plot central (s'il y en a un)
        if pv['bumper']:
            dc = p[en] - C; dd = np.sqrt((dc ** 2).sum(1))
            for k in np.where(dd < pv['bumper'] + rayon)[0]:
                A = en[k]; nrm = dc[k] / dd[k]; vn = float(v[A] @ nrm)
                if vn < 0: v[A] -= 2 * vn * nrm
                p[A] = C + nrm * (pv['bumper'] + rayon + 0.05)
        # le mur
        dc = p - C; dd = np.sqrt((dc ** 2).sum(1)); phi = np.arctan2(dc[:, 1], dc[:, 0])
        rot = pv['angle0'] + pv['omega'] * t
        for A in np.where((etat == 0) & (dd + rayon >= RA))[0]:
            rel = (phi[A] - rot) % (2 * np.pi)
            b0 = int(((rel - demi_angle) % (2 * np.pi)) // span); b1 = int(((rel + demi_angle) % (2 * np.pi)) // span)
            blocs = {b0, b1, int(rel // span) % NB}
            if vainqueur is None and all(casse[b] is not None for b in blocs):
                etat[A] = 1; continue
            nrm = dc[A] / dd[A]; vn = float(v[A] @ nrm)
            if vn > 0:
                v[A] -= 2 * vn * nrm
                b = int(rel // span) % NB
                if casse[b] is None and vn > 0.25 * v0:
                    pv_blocs[b] -= 1; coups[b].append(round(t, 4))
                    if pv_blocs[b] <= 0: casse[b] = round(t, 4)
            p[A] = C + nrm * (RA - rayon - 0.05)
        # les billes qui sortent : éliminées quand elles ont passé le mur
        for A in np.where((etat == 1) & (dd - rayon > RA + EP))[0]:
            etat[A] = 2; elim[A] = round(t, 4)
        # vitesse ramenée doucement vers v0 (l'arène « vit » sans jamais s'arrêter)
        s = np.sqrt((v ** 2).sum(1)) + 1e-9; k = (etat == 0)
        v[k] *= (1 + 0.003 * (v0 / s[k] - 1))[:, None]
        if i % 10 == 0: ech.append(p.copy())
        if vainqueur is None and (etat == 0).sum() == 1 and (etat == 1).sum() == 0:
            vainqueur = int(np.where(etat == 0)[0][0]); tv = round(t, 4)
        if vainqueur is not None and t > tv + apres: break
        if vainqueur is None and t > tmax: return None
        if (etat == 0).sum() == 0 and vainqueur is None: return None   # deux billes sorties ensemble : partie nulle, on en cherche une autre
    return {'ech': np.array(ech, np.float32), 'pv': pv_depart.tolist(), 'elim': elim, 'casse': casse, 'coups': coups, 'vainqueur': vainqueur, 'tv': tv}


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
    a = commun.arguments(sys.argv[1:], {'graine': 'auto', 'duree_min': '26', 'duree_max': '52', 'son': 'notes'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0]); D.mkdir(parents=True, exist_ok=True)
    graine = commun.choisir_graine(a, 'course', D.name)
    r0 = np.random.default_rng(graine)
    # les équipes (tirées AVANT la course, l'ordre des places de départ aussi)
    if a.get('equipes_fichier'):
        equipes = [bandes_de(e) for e in json.loads(pathlib.Path(a['equipes_fichier']).read_text(encoding='utf-8'))]
    elif a.get('equipes'):
        noms = [x.strip() for x in str(a['equipes']).split(',') if x.strip()]
        inconnus = [x for x in noms if x not in PAYS]
        if inconnus: sys.exit('Pays inconnus (utilise --equipes-fichier pour eux) : ' + ', '.join(inconnus))
        equipes = [bandes_de({'nom': x}) for x in noms]
    else:
        n = int(a.get('billes') or r0.integers(8, 21))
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
    pv = {'vitesse': float(r0.uniform(360, 460)), 'solidite': int(r0.integers(3, 6)), 'omega': float(r0.choice([-1, 1]) * r0.uniform(0.12, 0.3)),
          'angle0': float(r0.uniform(0, 2 * np.pi)), 'bumper': float(r0.choice([0, 0, 46, 58]))}
    tmin, tmax = float(a['duree_min']), float(a['duree_max'])
    t0 = time.time(); res = None; meilleur = None
    for essai in range(30):
        x = simuler(graine, essai, n, rayon, pv, tmax)
        if x is not None: x['essai'] = essai
        if x is not None and tmin <= x['tv'] <= tmax: res = x; break
        if x is None: pv['solidite'] = max(1, pv['solidite'] - 1)        # trop long : un mur moins solide
        elif x['tv'] < tmin: pv['solidite'] += 1                         # trop court : plus solide
        if x is not None and (meilleur is None or abs(x['tv'] - (tmin + tmax) / 2) < abs(meilleur['tv'] - (tmin + tmax) / 2)): meilleur = x
    if res is None and meilleur is not None:
        print(f'⚠️ Aucune course entre {tmin:g} et {tmax:g} s avec cette graine : la plus proche finit à {meilleur["tv"]:.1f} s.')
    res = res or meilleur
    if res is None: sys.exit('Aucune course ne finit dans la durée voulue : essaie une autre graine.')
    calcul = round(time.time() - t0, 1)
    essai = res['essai']; tv = res['tv']; duree = round(tv + 4.5, 2); W = res['vainqueur']
    ordre = sorted([k for k in range(n) if res['elim'][k] is not None], key=lambda k: res['elim'][k])
    print(f'Course, graine {graine}, essai {essai}, {n} billes : vainqueur {equipes[W]["nom"]} à {tv:.1f} s ; calcul {calcul} s')

    accroche = a.get('accroche') or str(r0.choice(ACCROCHES))
    T = res['ech'][: int(duree * 60) + 2]
    (D / 'medias').mkdir(exist_ok=True)
    (D / 'medias' / 'course.bin').write_bytes(T.astype('<f4').tobytes())
    scene = {'format': 'course', 'graine': graine, 'essai': essai, 'accroche': accroche, 'centre': CENTRE, 'ra': RA, 'ep': EP, 'nbBlocs': NB,
             'angle0': pv['angle0'], 'omega': pv['omega'], 'bumper': pv['bumper'], 'rayon': rayon, 'hz': 60, 'nbEch': int(T.shape[0]),
             'equipes': equipes, 'elim': res['elim'], 'vainqueur': W, 'tv': tv, 'duree': duree, 'solidite': pv['solidite'],
             'blocs': [{'casse': res['casse'][b], 'coups': res['coups'][b], 'pv': res['pv'][b]} for b in range(NB)]}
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
                                                       'fin': tv, 'duree': duree, 'calcul_s': calcul, 'accroche': accroche, 'son': mode_son, 'lufs': lufs})
    commun.noter_graine(a.get('compte'), 'course', graine, D.name, resume)
    print(f'Vidéo de {duree} s, son à {lufs} LUFS. Dans plans.tsx : <Course /> sur [0, {duree}].')


if __name__ == '__main__': main()
