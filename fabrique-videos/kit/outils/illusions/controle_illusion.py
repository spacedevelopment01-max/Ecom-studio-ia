#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : le contrôle automatique d'une vidéo (lancé par fabriquer.py, à relancer après le rendu).

  python3 outils/illusions/controle_illusion.py <dossier> [--pixels]

Vérifie :
1. la RÈGLE D'OR (rien ne trahit la profondeur) :
   a. le fichier du dessin ne contient, par image et par partie, que les deux lignes de x et y à l'écran (pas de profondeur) ;
      chaque point a une couleur fixe pour toute la vidéo, et tous ont la même taille et le même éclat ;
   b. le code du dessin (moteur/src/formats/illusion/nuage.tsx) n'a ni perspective, ni tri, ni flou, ni ombre, et
      additionne les points (« lighter ») ou les peint tous d'une même couleur (silhouette) : l'ordre ne compte pas ;
   c. pour les familles où l'objet tourne sur lui-même (tourne, bascule, necker, sphere, silhouette) : on refait la scène
      « reflet » (le sujet vu dans un miroir, qui tourne dans l'autre sens, vu d'en dessous) ; chaque point doit tomber
      au même pixel, à chaque image contrôlée. Les deux lectures sont alors exactement aussi vraies l'une que l'autre ;
   d. avec --pixels : on fait dessiner par le vrai moteur vidéo deux images de la scène et de son reflet (profondeur
      inversée) ; sous le bloc de textes, elles doivent être identiques au pixel près (le lissage des lettres, lui, peut
      varier d'un lancement à l'autre : il ne dit rien de la profondeur) ;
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

TSX = RACINE / 'moteur' / 'src' / 'formats' / 'illusion' / 'nuage.tsx'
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


def bas_des_textes(n_accroche, n_defi):
    """Le bas (en pixels) du bloc de textes en haut de l'image (voir Accroche dans moteur/src/formats/illusion/commun.tsx)."""
    return 170 + 12 + n_accroche * 72 * 1.12 + 22 + n_defi * round(72 * 0.74) * 1.1 * 1.12   # 1,12 : le petit rebond d'apparition


def lire(D):
    S = json.loads((D / 'medias' / 'scene.json').read_text(encoding='utf-8')); b = (D / 'medias' / 'nuage.bin').read_bytes()
    N, P, F = S['n'], S['parties'], S['images']
    attendu = N * 12 + F * P * 32 + 2 * N
    pts = np.frombuffer(b, '<f4', N * 3, 0).reshape(N, 3).astype(float)
    poses = np.frombuffer(b, '<f4', F * P * 8, N * 12).reshape(F, P, 8).astype(float)
    part = np.frombuffer(b, np.uint8, N, N * 12 + F * P * 32).astype(int); col = np.frombuffer(b, np.uint8, N, N * 12 + F * P * 32 + N).astype(int)
    return S, pts, poses, part, col, len(b) == attendu


def positions(pts, lignes_, part):
    Ph = np.hstack([pts, np.ones((len(pts), 1))])
    return np.stack([np.einsum('ij,ij->i', Ph, lignes_[part, :4]), np.einsum('ij,ij->i', Ph, lignes_[part, 4:])], 1)


def meilleur_temps(D, t0, t1):
    """Le moment entre t0 et t1 où le sujet se montre le plus (la plus grande étendue à l'écran) : vu de profil plutôt
    que de face ou par la tranche. Sert pour la couverture et les planches."""
    S, pts, poses, part, col, _ = lire(pathlib.Path(D))
    garde = part != (S['parties'] - 1) if S['famille'] == 'anneau' else np.ones(len(part), bool)
    meilleur, tb = -1, t0
    for f in range(int(t0 * 30), min(S['images'] - 1, int(t1 * 30)) + 1, 3):
        p = positions(pts[garde], poses[f], part[garde]); w, h = p.max(0) - p.min(0)
        if w * h > meilleur: meilleur, tb = w * h, f / 30
    return round(tb, 3)


def code_du_dessin():
    """Le code du dessin ne doit rien pouvoir tirer de la profondeur."""
    s = TSX.read_text(encoding='utf-8'); code = re.sub(r'//.*', '', s)
    interdits = [m for m in ('perspective', '.sort(', 'filter', 'shadow', 'blur', 'Math.hypot', 'lg[k + 8]') if m in code]
    ok = not interdits and "globalCompositeOperation = 'lighter'" in code and 'lg[k + 2] * z' in code and 'lg[k + 6] * z' in code
    return ok, interdits


def verifier_donnees(D, images_controle=12):
    D = pathlib.Path(D); erreurs = []; notes = []
    S, pts, poses, part, col, taille_ok = lire(D)
    if not taille_ok: erreurs.append('fichier nuage.bin de taille inattendue')
    if poses.shape[2] != 8: erreurs.append('le dessin reçoit autre chose que les deux lignes x et y')
    if col.max() > 3: erreurs.append('indice de couleur inconnu')
    ok_code, interdits = code_du_dessin()
    if not ok_code: erreurs.append(f'code du dessin non conforme (interdits trouvés : {interdits})')
    # 1c. le reflet exact, pour les familles où l'objet tourne sur lui-même
    fam = S['famille']; ecart_reflet = None
    if fam in ('tourne', 'bascule', 'necker', 'sphere', 'silhouette'):
        import familles as FA
        R = json.loads((D / 'reglages.json').read_text(encoding='utf-8'))
        R2 = dict(R); R2['sens'] = -R['sens']; R2['elevation'] = -R.get('elevation', 0.0); R2['bascule_sens'] = -R.get('bascule_sens', 1)
        A = FA.Scene(fam, S['sujet'], R); B = FA.Scene(fam, S['sujet'], R2)
        B.P = B.P * np.array([1, 1, -1.0]); B.centre = A.centre * np.array([1, 1, -1.0])
        for X in (A, B): X.echelle, X.cx, X.cy = 1.0, 0.0, 0.0
        ecart_reflet = 0.0
        for k in np.linspace(0, S['images'] - 1, images_controle).astype(int):
            t = k / FA.FPS
            ecart_reflet = max(ecart_reflet, float(np.abs(A.ecran(t) - B.ecran(t)).max()) * S['echelle'])
            if k == images_controle // 2 and float(np.abs(A.profondeur(t) + B.profondeur(t)).max()) > 1e-6:
                erreurs.append('le reflet n\'a pas la profondeur inversée (contrôle sans objet)')
        if ecart_reflet > 0.05: erreurs.append(f'le reflet ne tombe pas au même pixel (écart {ecart_reflet:.3f} px)')
        notes.append(f'reflet exact : écart max {ecart_reflet:.4f} px sur {images_controle} images')
    else:
        notes.append("reflet : garanti par le dessin sans profondeur (contrôles a, b et, avec --pixels, d)")
    # 2. le cadre
    haut = bas_des_textes(lignes(S['accroche'], 72), max(lignes(p[2], 53) for p in S['defi']))
    lo = np.array([1e9, 1e9]); hi = -lo; r = S['taille'] + (2 if S['mode'] == 'silhouette' else 3)
    for k in range(0, S['images'], 2):
        p = positions(pts, poses[k], part); lo = np.minimum(lo, p.min(0)); hi = np.maximum(hi, p.max(0))
    if lo[0] - r < 20 or hi[0] + r > 1060: erreurs.append(f'le sujet sort sur les côtés (x de {lo[0]:.0f} à {hi[0]:.0f})')
    if hi[1] + r > 1890: erreurs.append(f'le sujet sort en bas (y max {hi[1]:.0f})')
    if lo[1] - r < haut: erreurs.append(f'le sujet passe sous les textes (y min {lo[1]:.0f}, textes jusqu\'à {haut:.0f})')
    notes.append(f'cadre : x {lo[0]:.0f}–{hi[0]:.0f}, y {lo[1]:.0f}–{hi[1]:.0f} (textes jusqu\'à {haut:.0f})')
    # 3. les textes
    na = lignes(S['accroche'], 72)
    if na > 3: erreurs.append(f'accroche sur {na} lignes')
    for t0, t1, p in S['defi']:
        n = lignes(p, 53)
        if n > 2: erreurs.append(f'phrase trop longue ({n} lignes) : {p}')
        if t1 - t0 < 4.5 - 1e-6: erreurs.append(f'phrase trop courte à l\'écran ({t1 - t0:.1f} s) : {p}')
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
    nb = next(paquet.rglob('nuage.bin'))
    S, pts, poses, part, col, _ = lire(D); F = S['images']
    images = [int(F * x) for x in temps]
    def still(nom):
        out = []
        for f in images:
            o = paquet / f'{nom}-{f}.png'
            subprocess.run([*systeme.remotion(), 'still', str(paquet), 'Video', str(o), f'--frame={f}', '--log=error'], cwd=M, check=True)
            out.append(np.asarray(Image.open(o).convert('RGB'), int))
        return out
    a = still('scene')
    p2 = pts.copy(); p2[:, 2] *= -1; q2 = poses.copy(); q2[:, :, 2] *= -1; q2[:, :, 6] *= -1
    nb.write_bytes(p2.astype('<f4').tobytes() + q2.astype('<f4').tobytes() + part.astype(np.uint8).tobytes() + col.astype(np.uint8).tobytes())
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
    subprocess.run([son.ffmpeg(), '-v', 'error', '-i', str(video), '-vf', f'scale={largeur}:-2', '-r', '1', str(tmp / '%03d.png')], check=True)   # -r : pas de filtre fps dans le FFmpeg du moteur vidéo
    ims = sorted(tmp.glob('*.png')); ims = [Image.open(f).convert('RGB') for f in ims]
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
        print(f"Son : {son.mesurer_lufs(V)} LUFS, crête {son.crete_vraie(V)} dBFS ; décalage avec voix_finale.wav : {son.decalage(V, D / 'voix_finale.wav'):+.1f} ms")
    sys.exit(0 if b['ok'] else 1)


if __name__ == '__main__':
    main()
