#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : le contrôle automatique d'une vidéo (lancé par fabriquer.py, à relancer après le rendu).

  python3 outils/illusions/controle_illusion.py <dossier> [--pixels]

Vérifie :
1. la RÈGLE D'OR (rien ne trahit la profondeur, donc rien ne dit dans quel sens ça tourne) :
   a. le fichier du dessin ne contient, par image, que les deux lignes qui donnent x et y à l'écran (pas de profondeur) ;
   b. le code du dessin (moteur/src/formats/illusion/) n'a ni perspective, ni tri : un point de l'écran ne sait que la distance
      du brin le plus proche (les fils sont soudés là où ils se croisent), et les perles se posent dans un ordre tiré au hasard,
      le même à toutes les images ;
   c. on refait la scène « reflet » (le sujet vu dans un miroir, qui tourne dans l'autre sens, vu d'en dessous) : elle doit
      donner au dessin exactement les mêmes nombres. Les deux lectures sont alors aussi vraies l'une que l'autre ;
   d. avec --pixels : on fait dessiner par le vrai moteur vidéo deux images de la scène et de son reflet (profondeur
      inversée) ; sous les textes, elles doivent être identiques au pixel près ;
2. rien ne sort de l'image et rien ne passe sous les textes, à aucune image ;
3. les textes : l'accroche tient sur 3 lignes au plus, chaque phrase du défi sur 2 lignes, aucun mot coupé, chaque phrase
   reste au moins 4,5 s ;
4. aucun bruit de pas (règle permanente) : le son du style n'en sait pas faire, et seules les phrases ont un temps de son ;
5. si la vidéo est rendue : planche d'une image par seconde, sonie (-14 LUFS) et crête (sous -1 dB, sans saturation).
"""
import json, math, pathlib, re, shutil, subprocess, sys, tempfile
import numpy as np
ICI = pathlib.Path(__file__).resolve().parent; RACINE = ICI.parents[1]
sys.path.insert(0, str(RACINE / 'outils')); sys.path.insert(0, str(ICI))   # le dossier du style d'abord : son.py est le sien
import aide   # noqa: E402  « --help » : le mode d’emploi, tout de suite

DESSIN = RACINE / 'moteur' / 'src' / 'formats' / 'illusion'
LARGEUR_ACCROCHE, LARGEUR_DEFI = 924, 960
_police = {}


def pillow():
    """Pillow (le module d'images de Python) sert aux lettres, aux silhouettes, à la mesure des textes et aux planches."""
    try: import PIL  # noqa: F401
    except ImportError: sys.exit("Il manque Pillow (module d'images de Python) : lance « python3 outils/moteur.py --reparer » "
                                 "(il l'installe tout seul), puis recommence.")


def _fonte(taille):
    if taille in _police: return _police[taille]
    from PIL import ImageFont
    f = None
    # la police installée sur l'ordinateur, sinon celle que le kit fournit au moteur vidéo (mêmes largeurs, vérifié)
    for p in ('/usr/share/fonts/opentype/inter/Inter-Black.otf', '/Library/Fonts/Inter-Black.otf', 'C:/Windows/Fonts/Inter-Black.otf', 'Inter-Black.otf',
              str(RACINE / 'moteur' / 'public' / 'polices' / 'Inter-900.woff2')):
        try: f = ImageFont.truetype(p, taille); break
        except OSError: pass
    _police[taille] = f; return f


def _largeur(mot, taille):
    f = _fonte(taille)
    return f.getlength(mot) if f else 0.64 * taille * len(mot)   # sans la police : une estimation prudente


def lignes(texte, taille, largeur=None):
    """Nombre de lignes du texte à cette taille (coupure aux espaces, comme le navigateur). 99 si un mot ne tient pas."""
    largeur = largeur or (LARGEUR_ACCROCHE if taille >= 70 else LARGEUR_DEFI)
    texte = re.sub(r' ([?!:;»])', '\u202f\\1', texte)
    n, ligne = 1, ''
    for mot in texte.split():
        if _largeur(mot, taille) > largeur: return 99
        essai = (ligne + ' ' + mot).strip()
        if _largeur(essai, taille) <= largeur: ligne = essai
        else: n += 1; ligne = mot
    return n


def places(n_accroche, n_defi):
    """Où vont les textes (en points de l'écran) : l'accroche et le panneau du défi, [haut, hauteur, nombre de lignes], et le bas du tout."""
    y, h = 196, {1: 112, 2: 200, 3: 262}.get(n_accroche, 262); yd, hd = y + h + 42, n_defi * 62 + 46; return {'titre': [y, h, n_accroche], 'defi': [yd, hd, n_defi], 'bas': yd + hd + 10}


def lire(D):
    """-> (la scène, poses K×N×3, phase de chaque image, lignes images×8, le fichier a-t-il la bonne taille)"""
    S = json.loads((D / 'medias' / 'scene.json').read_text(encoding='utf-8'))
    if S.get('version', 0) < 3: sys.exit("Cette vidéo a été préparée par une ancienne version de Clap : elle se monte toujours, mais pour la contrôler, prépare-la de nouveau (outils/illusions/fabriquer.py).")
    b = (D / 'medias' / 'illusion.bin').read_bytes(); K, N, F = S['poses'], S['n'], S['images']; a = K * N * 12
    attendu = a + F * 36 + N + (-N % 4) + S['rangs'] * 8 + S['faces'] * 12 + S['aretes'] * 8
    if len(b) != attendu: return S, None, None, None, False
    return S, np.frombuffer(b, '<f4', K * N * 3, 0).reshape(K, N, 3).astype(float), np.frombuffer(b, '<f4', F, a).astype(float), np.frombuffer(b, '<f4', F * 8, a + F * 4).reshape(F, 8).astype(float), True


def positions(P, phase, lignes_, f):
    """Où tombe chaque point à l'écran, à l'image f : exactement ce que fait le dessin."""
    q = phase[f]; k = int(q) % len(P); w = q - int(q); X = P[k] if w < 1e-6 else P[k] * (1 - w) + P[(k + 1) % len(P)] * w; g = lignes_[f]
    return np.stack([X @ g[:3] + g[3], X @ g[4:7] + g[7]], 1)


def meilleur_temps(D, t0, t1):
    """Le moment entre t0 et t1 où le sujet se montre le plus (la plus grande étendue à l'écran) : vu de profil plutôt
    que de face ou par la tranche. Sert pour la couverture et les planches."""
    S, P, phase, lg, _ = lire(pathlib.Path(D)); meilleur, tb = -1, t0
    for f in range(int(t0 * 30), min(S['images'] - 1, int(t1 * 30)) + 1, 3):
        p = positions(P, phase, lg, f); w, h = p.max(0) - p.min(0)
        if w * h > meilleur: meilleur, tb = w * h, f / 30
    return round(tb, 3)


def code_du_dessin():
    """Le code du dessin ne doit rien pouvoir tirer de la profondeur."""
    code = '\n'.join(re.sub(r'/\*.*?\*/|//[^\n]*', '', f.read_text(encoding='utf-8'), flags=re.S) for f in sorted(DESSIN.glob('*.ts*')))
    interdits = [m for m in ('perspective', '.sort(', 'zIndex', 'profondeur') if m in code]
    return not interdits and 'projeter(' in code, interdits


def verifier_donnees(D, images_controle=16):
    D = pathlib.Path(D); erreurs = []; notes = []; S, P, phase, lg, taille_ok = lire(D)
    if not taille_ok: return {'ok': False, 'erreurs': ['fichier illusion.bin de taille inattendue'], 'notes': [], 'resume': 'Contrôle : ÉCHEC.', 'haut': 0, 'cadre': None}
    ok_code, interdits = code_du_dessin()
    if not ok_code: erreurs.append(f'code du dessin non conforme (interdits trouvés : {interdits})')
    # 1c. le reflet exact : la même scène, lue dans l'autre sens, donne les mêmes nombres au dessin
    import familles as FA
    R = json.loads((D / 'reglages.json').read_text(encoding='utf-8')); A = FA.Scene(S['famille'], S['sujet'], R); A.boucler((S['images'] - 1) / FA.FPS); A.echelle, A.cx, A.cy = 1.0, 0.0, 0.0; B = A.reflet(); ecart = fidele = 0.0; tourner = lambda x: min(abs(x) % S['poses'], -abs(x) % S['poses'])   # le pas de la bête revient à son début
    for k in np.linspace(0, S['images'] - 1, images_controle).astype(int):
        t = k / FA.FPS; a = A.lignes(t); ecart = max(ecart, float(np.abs(a - B.lignes(t)).max()) * S['echelle'], tourner(A.phase(t) - B.phase(t))); g = lg[k]
        fidele = max(fidele, float(np.abs(a[[0, 1, 2, 4, 5, 6]] * S['echelle'] - g[[0, 1, 2, 4, 5, 6]]).max()), tourner(A.phase(t) - phase[k]))
        if float(np.abs(A.profondeur(t) + B.profondeur(t)).max()) > 1e-6: erreurs.append("le reflet n'a pas la profondeur inversée (contrôle sans objet)"); break
    if ecart > 0.01: erreurs.append(f'le reflet ne tombe pas au même endroit (écart {ecart:.3f})')
    if fidele > 0.05: erreurs.append(f'le fichier du dessin ne correspond pas aux réglages (écart {fidele:.3f})')
    notes.append(f'reflet exact : écart {ecart:.4f} sur {images_controle} images')
    # 2. le cadre
    haut = S['textes']['bas']; lo = np.array([1e9, 1e9]); hi = -lo; r = S['gros'] * (1.0 if S['matiere'] in ('perles', 'tiges') else 0.5) + 2; Q = P[:, ::max(1, S['n'] // 1500)]
    for k in range(0, S['images'], 2): p = positions(Q, phase, lg, k); lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
    if lo[0] - r < 40 or hi[0] + r > 1040: erreurs.append(f'le sujet sort sur les côtés (x de {lo[0]:.0f} à {hi[0]:.0f})')
    if hi[1] + r > 1640: erreurs.append(f'le sujet descend trop bas (y max {hi[1]:.0f})')
    if lo[1] - r < haut: erreurs.append(f"le sujet passe sous les textes (y min {lo[1]:.0f}, textes jusqu'à {haut:.0f})")
    notes.append(f"cadre : x {lo[0]:.0f}–{hi[0]:.0f}, y {lo[1]:.0f}–{hi[1]:.0f} (textes jusqu'à {haut:.0f})")
    # 3. les textes
    na = lignes(S['accroche'], 72)
    if na > 3: erreurs.append(f'accroche sur {na} lignes')
    for t0, t1, p in S['defi']:
        n = lignes(p, 53)
        if n > 2: erreurs.append(f'phrase trop longue ({n} lignes) : {p}')
        if t1 - t0 < 4.5 - 1e-6: erreurs.append(f"phrase trop courte à l'écran ({t1 - t0:.1f} s) : {p}")
    # 4. aucun bruit de pas
    import son
    ev = json.loads((D / 'evenements.json').read_text(encoding='utf-8')) if (D / 'evenements.json').exists() else {}
    if hasattr(son, 'pas') or any(k != 'phrases' for k in ev): erreurs.append('un bruit de pas est possible (interdit) : le son doit être la musique seule')
    if _fonte(72) is None: notes.append('police Inter absente : longueur des textes estimée')
    resume = ('Contrôle : OK. ' if not erreurs else 'Contrôle : ÉCHEC. ') + ' ; '.join(notes) + '.'
    return {'ok': not erreurs, 'erreurs': erreurs, 'notes': notes, 'resume': resume, 'haut': haut, 'cadre': (lo.tolist(), hi.tolist())}


def pixels(D, temps=(0.4, 0.73)):
    """Fait dessiner par le moteur vidéo deux images de la scène, puis de son reflet (profondeur inversée) : -> écart max."""
    import rendu, systeme
    from PIL import Image
    D = pathlib.Path(D).resolve(); rendu.preparer_moteur(D); M = RACINE / 'moteur'
    paquet = pathlib.Path(tempfile.mkdtemp(prefix='clap-reflet-'))
    subprocess.run([*systeme.remotion(), 'bundle', 'src/index.ts', f'--out-dir={paquet}', '--log=error'], cwd=M, check=True)
    nb = next(paquet.rglob('illusion.bin'))
    S, P, phase, lg, _ = lire(D); F = S['images']; brut = nb.read_bytes(); k = S['poses'] * S['n'] * 12
    images = [int(F * x) for x in temps]
    def still(nom):
        out = []
        for f in images:
            o = paquet / f'{nom}-{f}.png'
            subprocess.run([*systeme.remotion(), 'still', str(paquet), 'Video', str(o), f'--frame={f}', '--log=error'], cwd=M, check=True)
            out.append(np.asarray(Image.open(o).convert('RGB'), int))
        return out
    a = still('scene')
    P2 = P.copy(); P2[:, :, 2] *= -1; g2 = lg.copy(); g2[:, [2, 6]] *= -1
    nb.write_bytes(P2.astype('<f4').tobytes() + brut[k:k + F * 4] + g2.astype('<f4').tobytes() + brut[k + F * 36:])
    b = still('reflet')
    # on compare le dessin, sous le bloc de textes (le lissage des lettres peut varier d'un lancement à l'autre)
    h = int(verifier_donnees(D)['haut']) + 1
    ecart = max(int(np.abs(x[h:] - y[h:]).max()) for x, y in zip(a, b)); differents = sum(int((np.abs(x[h:] - y[h:]).max(2) > 0).sum()) for x, y in zip(a, b))
    shutil.rmtree(paquet, ignore_errors=True)
    return ecart, differents, images


def planche(video, sortie, largeur=180, colonnes=9):
    """Une image par seconde de la vidéo finie, avec le temps écrit dessus (à regarder en entier)."""
    import son
    from PIL import Image, ImageDraw, ImageFont
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='clap-planche-'))
    ims = son._systeme().une_image_par_seconde(video, tmp, largeur); ims = [Image.open(f).convert('RGB') for f in ims]
    h = ims[0].height; rangs = (len(ims) + colonnes - 1) // colonnes
    G = Image.new('RGB', (colonnes * largeur, rangs * h), (40, 40, 40)); d = ImageDraw.Draw(G)
    try: fnt = ImageFont.truetype('DejaVuSans-Bold.ttf', 18)
    except OSError: fnt = ImageFont.load_default()
    for i, im in enumerate(ims):
        x, y = (i % colonnes) * largeur, (i // colonnes) * h
        G.paste(im, (x, y)); d.rectangle([x + 3, y + 3, x + 52, y + 26], fill=(0, 0, 0)); d.text((x + 7, y + 5), f'{i} s', fill=(255, 210, 63), font=fnt)
    G.save(sortie, quality=90)
    shutil.rmtree(tmp, ignore_errors=True)


def main():
    pillow(); D = pathlib.Path(sys.argv[1]); b = verifier_donnees(D)
    print(b['resume'])
    for e in b['erreurs']: print('  ERREUR :', e)
    if '--pixels' in sys.argv:
        e, n, im = pixels(D)
        print(f"Moteur vidéo, scène et reflet (images {im}) : écart max {e} sur 255, {n} pixels différents -> {'identiques' if e == 0 else 'DIFFÉRENTS'}")
    V = D / 'video.mp4'
    if V.exists():
        import son
        planche(V, D / 'planche-secondes.jpg'); print('Planche :', D / 'planche-secondes.jpg')
        print(f"Son : {son.mesurer_lufs(V)} LUFS, crête {son.crete_vraie(V)} dBFS ; décalage avec voix_finale.wav : {(lambda x: 'mesure impossible' if x is None else f'{x:+.1f} ms')(son.decalage(V, D / 'voix_finale.wav'))}")
    sys.exit(0 if b['ok'] else 1)


if __name__ == '__main__':
    main()
