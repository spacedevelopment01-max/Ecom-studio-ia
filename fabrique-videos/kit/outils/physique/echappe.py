#!/usr/bin/env python3
"""« La balle va-t-elle s'échapper ? » (style echappe) : calcule toute la vidéo, son compris. Gratuit, sans voix.

    python3 outils/physique/echappe.py <dossier_video> [--graine 48213 | --graine auto --compte <compte>]
            [--regle couches|grossit|naissance|accelere] [--accroche "…"] [--duree tres_courte|courte|moyenne]
            [--duree-min 17] [--duree-max 31]   (le moment de l'évasion ; sinon, la durée de la vidéo ou de la chaîne)
            [--son notes|kit:musiques/suspense.wav]

Les règles (tirées de la graine si --regle est absent) :
  couches    des anneaux emboîtés qui tournent ; chaque fois qu'une balle passe une ouverture, l'anneau se brise ;
  grossit    la balle grossit à chaque rebond (elle peut devenir trop grosse pour sortir : c'est la physique qui dit) ;
  naissance  une nouvelle balle naît à chaque rebond ; la vidéo finit quand la première sort ;
  accelere   la balle va plus vite à chaque rebond, l'ouverture est étroite.
Le calcul cherche, avec la même graine, une partie de la durée voulue (il ne choisit jamais
autre chose que la durée : ce qui arrive dedans, c'est la physique). Même graine = même vidéo.
Le son (--son notes, par défaut) : une nappe d'accords et, à chaque rebond, la note suivante d'une mélodie douce prise
dans l'accord du moment (jamais un bruit sec répété) ; une cloche quand un anneau casse ; un arpège à l'évasion.
--son kit:<fichier> : seulement une musique du kit, sans aucune note.
Écrit : medias/echappe.json et medias/echappe.bin (lus par <Echappe />), voix_finale.wav, son_tiktok.wav (sans
musique ni notes, pour TikTok), minutage.json, phrases.txt, config.json, evenements.json, physique.json.
"""
import math, pathlib, sys, time
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique, balles  # noqa: E402

CENTRE = (540, 1045)   # le cercle (rayon 455) finit à 1500 : au-dessus de la légende des applications
REGLES = ['couches', 'grossit', 'naissance', 'accelere']
ACCROCHES = {
    'couches': ['Elle va traverser les {n} anneaux ?', 'Elle passera les {n} anneaux ?', '{n} anneaux. Elle sortira ?'],
    'couches_plusieurs': ['Laquelle traversera les {n} anneaux ?', 'Une des deux passera les {n} anneaux ?', '{n} anneaux. Une balle sortira ?'],
    'grossit': ['Elle grossit à chaque rebond. Elle sortira ?', 'Elle sortira avant d’être trop grosse ?', 'Elle va s’échapper ?'],
    'naissance': ['Combien de balles avant qu’une sorte ?', 'Laquelle sortira la première ?', 'Une balle va s’échapper ?'],
    'accelere': ['Elle accélère à chaque rebond. Elle sortira ?', 'Elle va s’échapper ?', 'De plus en plus vite… elle sortira ?'],
}
SOUS = {
    'couches': 'Un anneau se brise quand elle passe',
    'grossit': 'Règle : elle grossit à chaque rebond',
    'naissance': 'Chaque rebond de la blanche ajoute une balle',
    'accelere': 'Règle : elle accélère à chaque rebond',
}


def parametres(graine, essai, regle, facteur, lent=1.0):
    r = np.random.default_rng([graine, 7, essai])
    P = {'regle': regle, 'facteur': facteur}
    if regle == 'couches':
        n = int(r.integers(8, 13))
        Rs = np.linspace(r.uniform(105, 130), 455, n)
        sens = r.choice([-1, 1])
        ouv = r.uniform(0.5, 0.72) * facteur
        P['anneaux'] = [{'R': float(R), 'ouverture': float(min(2.2, ouv * (1.0 - 0.1 * i / n))), 'angle0': float(r.uniform(0, 2 * math.pi)),
                         'omega': float(sens * (-1) ** i * r.uniform(0.55, 1.5))} for i, R in enumerate(Rs)]
        P.update(gravite=float(r.choice([0.0, r.uniform(1100, 1500), r.uniform(1100, 1500)])), balles=int(r.choice([1, 1, 2])), rayon=17.0, vitesse=float(r.uniform(950, 1200)))
    else:
        ouv = {'grossit': r.uniform(0.7, 0.95), 'naissance': r.uniform(0.3, 0.45), 'accelere': r.uniform(0.3, 0.42)}[regle] * facteur
        P['anneaux'] = [{'R': 450.0, 'ouverture': float(min(2.4, ouv)), 'angle0': float(r.uniform(0, 2 * math.pi)), 'omega': float(r.choice([-1, 1]) * r.uniform(0.55, 1.4))}]
        P.update(gravite=float(r.uniform(1200, 1600)) if regle != 'accelere' or r.random() < 0.5 else 0.0, balles=1,
                 rayon={'grossit': 18.0, 'naissance': 15.0, 'accelere': 18.0}[regle], vitesse=float(r.uniform(900, 1150)))
        P['croissance'] = float(r.uniform(1.0, 2.0)) * lent if regle == 'grossit' else 0.0
        P['max_balles'] = int(r.integers(40, 70)) if regle == 'naissance' else 1
        P['acceleration'] = float(r.uniform(1.012, 1.022)) if regle == 'accelere' else 1.0
    return P


def simuler(graine, essai, P, tmax, apres=commun.APRES):
    """une partie : renvoie (monde, instant de l'issue, issue) ; s'arrête dès que tmax est dépassé"""
    rng = np.random.default_rng([graine, 11, essai])
    M = balles.Monde(rng, CENTRE, P['anneaux'], regle=P['regle'], gravite=P['gravite'], balles=P['balles'], rayon=P['rayon'],
                     vitesse=P['vitesse'], croissance=P.get('croissance', 0), max_balles=P.get('max_balles', 48),
                     acceleration=P.get('acceleration', 1.0))
    fin, issue, i = None, None, 0
    M.enregistrer()
    while True:
        M.pas(); i += 1
        if i % balles.ECH == 0: M.enregistrer()
        if fin is None:
            if M.evasions: fin, issue = M.evasions[0][0], 'evadee'
            elif P['regle'] == 'grossit':
                a = P['anneaux'][0]
                if math.asin(min(1, M.r.max() / a['R'])) > a['ouverture'] / 2 + 0.02: fin, issue = M.t, 'coincee'
            if fin is None and M.t > tmax: return M, None, None
        elif M.t > fin + apres:
            return M, fin, issue


def chercher(graine, regle, tmin, tmax, essais=40):
    """la première partie de cette graine qui a la bonne durée ; sinon la plus proche -> (essai, P, monde, fin, issue) ou None"""
    facteur, lent, meilleur, milieu = 1.0, 1.0, None, (tmin + tmax) / 2
    sans_rien = 7.0 if tmax <= 31 else 10.0   # avec des anneaux, jamais plus longtemps sans qu'un anneau se brise
    for essai in range(essais):
        P = parametres(graine, essai, regle, facteur, lent)
        M, fin, issue = simuler(graine, essai, P, tmax)
        trou = max(np.diff([0.0] + [x[0] for x in M.passages])) if regle == 'couches' and M.passages else 0
        if fin is None: facteur *= 1.12; continue            # trop long : l'ouverture s'élargit un peu
        if tmin <= fin <= tmax and trou <= sans_rien: return essai, P, M, fin, issue
        if meilleur is None or abs(fin - milieu) < abs(meilleur[3] - milieu): meilleur = (essai, P, M, fin, issue)
        # trop court : une balle devenue trop grosse grossira moins vite (resserrer l'ouverture la coincerait encore plus tôt) ;
        # sinon, l'ouverture se resserre
        if fin < tmin and issue == 'coincee': lent *= max(0.5, fin / milieu)
        elif fin < tmin: facteur *= 0.9
    return meilleur


def partie(graine, regle, imposee, tmin, tmax):
    """(règle, partie). 3.33 : la règle tirée n'a aucune partie de la durée voulue (« naissance », une fois sur quatre pour une vidéo
    de 40 à 80 s) : une autre règle, au lieu d'une vidéo trop courte que le contrôleur renvoie. Une règle demandée ne change jamais."""
    reste = [x for x in REGLES if x not in (regle, 'naissance')]; k = graine % len(reste); secours = None
    ecart = lambda m: abs(m[3] - (tmin + tmax) / 2)
    for r in [regle] + ([] if imposee else reste[k:] + reste[:k]):
        m = chercher(graine, r, tmin, tmax)
        if m and tmin <= m[3] <= tmax: return r, m
        if m and (secours is None or ecart(m) < ecart(secours[1])): secours = (r, m)
    return secours or (regle, None)


def vitesses_affichees(M, g, n):
    """3.33 : combien de fois la balle va plus vite qu'au départ, rebond après rebond. On la mesure toujours à la même hauteur
    (celle du centre) : lue sur place, la pesanteur la faisait baisser en haut du cercle (« ×1,5 » puis « ×0,6 »), alors que
    la règle dit qu'elle accélère. Un nombre qui ne redescend jamais."""
    y = CENTRE[1]; r = M.rebonds[:n]; plus = 1.0; L = []
    if not r: return L
    p, q = M.ech[0][1][0], M.ech[1][1][0]; v0 = float(np.linalg.norm(q - p)) * 60
    base = math.sqrt(max(1.0, v0 ** 2 - 2 * g * (float(p[1] + q[1]) / 2 - y)))
    for x in r:
        plus = max(plus, math.sqrt(max(0.0, x[4] ** 2 - 2 * g * (x[3] - y))) / base); L.append(round(plus, 2))
    return L


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto', 'son': 'notes'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0]); D.mkdir(parents=True, exist_ok=True)
    graine = commun.choisir_graine(a, 'echappe', D.name)
    r0 = np.random.default_rng(graine)
    tmin, tmax, palier = commun.bornes_issue(a, D)
    # « naissance » finit presque toujours avant 50 s : jamais tirée pour une vidéo qui doit dépasser la minute
    regle = a.get('regle') or str(r0.choice([x for x in REGLES if x != 'naissance' or tmin < 50]))
    if regle not in REGLES: sys.exit(f'Règle inconnue « {regle} ». Possibles : {", ".join(REGLES)}')
    t0 = time.time(); regle, meilleur = partie(graine, regle, bool(a.get('regle')), tmin, tmax)
    if meilleur is None: sys.exit('Aucune partie ne finit dans la durée voulue : essaie une autre graine ou une autre règle.')
    essai, P, M, fin, issue = meilleur
    calcul = round(time.time() - t0, 1)
    if not tmin <= fin <= tmax:
        print(f'⚠️ Aucune partie entre {tmin:g} et {tmax:g} s avec cette graine : la plus proche finit à {fin:.1f} s '
              '(change de graine ou de règle ; « naissance » finit en général avant 45 s).')
    duree = round(fin + commun.APRES, 2)
    # ce que l'écran affiche à l'instant de l'issue : les balles continuent de rebondir (et de naître) après, sans compter
    nr, nb = len([1 for x in M.rebonds if x[0] <= fin]), len([1 for x in M.ne if x <= fin])
    print(f'Règle {regle}, graine {graine}, essai {essai} : {issue} à {fin:.2f} s, {nr} rebonds, {nb} balles, calcul {calcul} s')

    # ---------- l'image : données pour <Echappe /> ----------
    n_ech = min(len(M.ech), int(duree * 60) + 2)
    T = balles.tableau(M)[:n_ech]
    teinte0 = float(r0.uniform(0, 360))
    teintes = [(teinte0 + 360 * ((i * 0.61803398875) % 1)) % 360 for i in range(len(M.r))]
    liste = ACCROCHES['couches_plusieurs'] if regle == 'couches' and P['balles'] > 1 else ACCROCHES[regle]
    accroche = a.get('accroche') or str(r0.choice(liste)).replace('{n}', str(len(P['anneaux'])))
    (D / 'medias').mkdir(exist_ok=True)
    (D / 'medias' / 'echappe.bin').write_bytes(T.astype('<f4').tobytes())
    reb = [[round(x[0], 4), x[1], round(x[2], 1), round(x[3], 1), round(x[4])] for x in M.rebonds if x[0] <= duree]
    scene = {
        'format': 'echappe', 'graine': graine, 'essai': essai, 'regle': regle, 'accroche': accroche, 'regleTexte': SOUS[regle],
        'centre': CENTRE, 'epaisseur': 10, 'anneaux': [{**x, 'casse': M.casse[i]} for i, x in enumerate(P['anneaux'])],
        'fin': round(fin, 4), 'issue': issue, 'duree': duree, 'hz': 60, 'nbEch': n_ech, 'nbBalles': int(T.shape[1]),
        'teinte0': teinte0, 'teintes': [round(x, 1) for x in teintes], 'naissances': [round(float(x), 4) for x in M.ne],
        'rebonds': reb, 'evasions': M.evasions, 'rayon0': P['rayon'], 'croissance': P.get('croissance', 0),
        'acceleration': P.get('acceleration', 1), 'vitesse0': round(float(np.linalg.norm(M.ech[0][1][0] - M.ech[1][1][0]) * 60)),
    }
    if regle == 'accelere': scene['vitesses'] = vitesses_affichees(M, P['gravite'], len(reb))
    commun.ecrire_json(D / 'medias' / 'echappe.json', scene)

    # ---------- le son ----------
    H = musique.Harmonie(r0)
    piste = musique.Piste(duree); tik = musique.Piste(duree)
    mode_son = str(a['son'])
    if mode_son == 'notes':
        mel = musique.Melodie(H, r0)
        derniere, dense = -1.0, 0.0
        for (t, i, x, y, v, k) in M.rebonds:
            if t > fin + 0.05 or t < 0: continue
            ecart = t - derniere
            dense = dense * math.exp(-max(0, ecart) / 0.6) + 1
            if ecart < 0.085: continue                 # deux rebonds presque ensemble : une seule note
            g = 0.34 / max(1, dense) ** 0.45 * (0.75 + 0.25 * min(1, v / 1200))
            piste.poser(t, mel.son(mel.note_suivante(t)), gain=g, pan=(x - 540) / 600)
            derniere = t
        H.nappe(piste, 0, duree, gain=0.11)
    for (t, k, i) in M.passages:
        if t > fin + 0.05: continue
        if mode_son == 'notes':
            for j, m in enumerate(H.notes_accord(t, 72, 90)[:3]):
                piste.poser(t + 0.03 * j, musique.cloche(musique.hz(m), 2.4), gain=0.16, pan=(j - 1) * 0.4)
        piste.poser(t, musique.souffle(0.7, rng=np.random.default_rng(int(t * 1000))), gain=0.10)
        tik.poser(t, musique.souffle(0.7, rng=np.random.default_rng(int(t * 1000))), gain=0.3)
    if mode_son == 'notes':
        notes = H.notes_accord(fin, 60, 96)
        if issue == 'evadee':
            for j, m in enumerate(notes[-6:]):
                piste.poser(fin + 0.09 * j, musique.celesta(musique.hz(m), 2.6), gain=0.22, pan=-0.5 + 0.2 * j)
        else:
            for j, m in enumerate(reversed(notes[:5])):
                piste.poser(fin + 0.12 * j, musique.celesta(musique.hz(m), 2.6), gain=0.2, pan=0.5 - 0.2 * j)
        for j, m in enumerate(H.notes_accord(fin, 48, 64)[:3]):
            piste.poser(fin + 0.02, musique.cloche(musique.hz(m), 3.2), gain=0.16)
    piste.reverb()
    lufs = piste.ecrire(D / 'voix_finale.wav') if mode_son == 'notes' or M.passages else None
    if lufs is None: musique.silence(D / 'voix_finale.wav', duree)
    tik.reverb(1.6, 0.2); tik.ecrire(D / 'son_tiktok.wav', lufs=-26)
    commun.preparer_sans_voix(D, duree, couverture=min(fin - 0.6, fin * 0.8))
    if mode_son.startswith('kit:'):
        import json
        cfg = json.loads((D / 'config.json').read_text(encoding='utf-8'))
        cfg['musique'] = {'fichier': mode_son[4:], 'volume': 0.5}
        commun.ecrire_json(D / 'config.json', cfg, joli=True)
    commun.ecrire_json(D / 'evenements.json', {'rebonds': [x[0] for x in M.rebonds if x[0] <= fin], 'passages': [x[0] for x in M.passages], 'fin': fin})
    resume = f"{regle}, {issue} à {fin:.1f} s, {nr} rebonds"
    commun.resume_physique(D, 'echappe', graine, essai, {'regle': regle, 'issue': issue, 'fin': fin, 'duree': duree, 'palier': palier, 'calcul_s': calcul,
                                                        'rebonds': nr, 'balles': nb,
                                                        'accroche': accroche, 'son': mode_son, 'lufs': lufs})
    commun.noter_graine(a.get('compte'), 'echappe', graine, D.name, resume)
    print(f'Vidéo de {duree} s, son à {lufs} LUFS. Dans plans.tsx : <Echappe /> sur [0, {duree}].')


if __name__ == '__main__': main()
