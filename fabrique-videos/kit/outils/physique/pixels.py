#!/usr/bin/env python3
"""« Devine l'image en pixels » (style pixels) : une vraie photo posée sur un bloc, sur une planche ; chaque coup de couteau
coupe une seule bande en deux, l'une après l'autre en avançant sur le bloc, et chaque carré prend la couleur moyenne de la
photo à cet endroit. D'abord un seul carré de couleur, puis 2, 4, 6, 8, 12, 16, 20… jusqu'à 16 384 (254 coups) : on devine
de plus en plus, et la réponse s'écrit à la fin. Sans voix, gratuit,
calculé sur l'ordinateur (Pillow et numpy).

    python3 outils/physique/pixels.py <dossier_video> --image <photo> --reponse "UN CHAT" [--question "Devine l'animal"]
        [--chute "Un chat… qui te hurle dessus"]  (la version décalée : une photo drôle, et cette chute écrite à la fin à la
                                               place de la réponse, avec un saut de la caméra et un « boing » au lieu des cloches)
        [--meme grumpy-cat]                   (la photo est un mème connu, pris avec outils/memes.py : noté pour ne jamais
                                               ressortir sur la chaîne ; seulement avec --chute)
        [--centre 0.5,0.45]                   (le point de la photo à garder au centre du carré, de 0 à 1 ; sinon le milieu)
        [--duree tres_courte|courte|moyenne]  (22 s, 32 s ou 48 s ; toujours 254 coups de couteau)
        [--graine auto --compte <compte>]
    python3 outils/physique/pixels.py <dossier_video> --image <photo> --reponse "…" --apercu <sortie.png> [--etape 0.06]
        -> seulement une image fixe (au moment --etape des coups, de 0 à 1 ; 0,06 par défaut : une soixantaine de carrés, on ne devine pas encore),
           sans rien noter : pour les 3 accroches de nouvelle_video. Le calcul se fait dans un sous-dossier jetable.

La photo vient de outils/medias.py (Pixabay, gratuit) ou d'une image libre ; JAMAIS une personne reconnaissable, une marque,
un logo ni une œuvre protégée. Il écrit tout : medias/pixels.jpg (la photo recadrée en carré), medias/pixels.bin (la
photo en 128 × 128 carrés, d'où la 3D tire la couleur de chaque bande), medias/pixels.json (les étapes et leurs temps, la question, la réponse),
voix_finale.wav (le son : chaque lame qui tranche, une nappe qui monte, la cloche de la réponse), plans.tsx (rien à écrire à
la main), config.json (« sousTitres »: « aucun »), minutage.json sans mots, phrases.txt, physique.json, et note la graine
dans le registre du compte (physique-faites.json).
Les compteurs sont justes : nx × nz carrés et (nx − 1) + (nz − 1) coupes, les mêmes coupes que la 3D (moteur/src/formats/pixels.tsx).
"""
import math, pathlib, shutil, subprocess, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402

SR = musique.SR
FIN = 128                 # la dernière grille : 128 × 128 = 16 384 carrés
COTE = 1024               # la photo recadrée en carré
PALIERS = {'tres_courte': 22.0, 'courte': 32.0, 'moyenne': 48.0}   # durée totale ; toujours 254 coups de couteau
FORME = 0.55              # le rythme des coups : lents au début (on regarde la couleur), puis de plus en plus serrés
CONTACT = 0.65            # la lame touche la planche à 65 % de son coup (mêmes valeurs que moteur/src/formats/pixels.tsx)
TRAVERSE = 0.2            # elle traverse le bloc pendant les 20 % d'avant
DEBUT, TENUE = 0.45, 3.0  # le premier coup ; la réponse reste à l'écran ce temps-là
SONIE = -20.0
AMBIANCES = ['noyer', 'ardoise', 'lin']
QUESTIONS = ['Devine l’animal', 'Tu le reconnais ?', 'Devine ce que c’est', 'Tu trouves avant la fin ?']


def suite_coupes():
    """chaque coup de couteau coupe UNE bande en deux, l'une après l'autre en avançant sur le bloc (comme la vidéo de
    référence) : les colonnes de gauche à droite, puis les lignes du haut vers le bas, et on recommence, jusqu'à 128 × 128.
    Rend [(axe, position de la coupe en 128es, nx, nz)] : 127 + 127 = 254 coups."""
    bx, bz, C, axe = [0, FIN], [0, FIN], [], 'x'
    while len(bx) - 1 < FIN or len(bz) - 1 < FIN:
        b = bx if axe == 'x' else bz
        if len(b) - 1 < FIN:
            for a, c in list(zip(b, b[1:])):
                m = (a + c) // 2
                b.insert(b.index(c), m)
                C.append((axe, m, len(bx) - 1, len(bz) - 1))
        axe = 'z' if axe == 'x' else 'x'
    return C


def temps_coups(n, duree):
    """le début de chaque coup et sa durée : le premier prend plus d'une seconde, les derniers quelques images"""
    utile = duree - DEBUT - TENUE
    T = [DEBUT + utile * (i / n) ** FORME for i in range(n + 1)]
    return [round(T[i], 4) for i in range(n)], [round(T[i + 1] - T[i], 4) for i in range(n)]


def fines(img):
    """la photo en 128 × 128 carrés (moyenne exacte de chaque carré de 8 × 8 points) : toutes les couleurs de toutes les
    étapes en découlent, la 3D faisant la moyenne des carrés qu'une bande contient"""
    a = np.asarray(img, np.float64).reshape(FIN, COTE // FIN, FIN, COTE // FIN, 3).mean((1, 3))
    return np.clip(a.round(), 0, 255).astype(np.uint8)


def recadrer(source, centre):
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(source)).convert('RGB')
    w, h = im.size; c = min(w, h)
    cx, cy = centre
    x0 = int(round(min(max(cx * w - c / 2, 0), w - c))); y0 = int(round(min(max(cy * h - c / 2, 0), h - c)))
    return im.crop((x0, y0, x0 + c, y0 + c)).resize((COTE, COTE), Image.LANCZOS)


# ---------------- le son ----------------
def boing(rng):
    """le « boing » de dessin animé de la version décalée : un ressort qui vibre en descendant"""
    d = 0.7; t = np.arange(int(d * SR)) / SR
    f = rng.uniform(150, 190) * (1 + 0.9 * np.exp(-t / 0.08)) * (1 + 0.12 * np.exp(-t / 0.3) * np.sin(2 * math.pi * rng.uniform(11, 15) * t))
    ph = 2 * math.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)) * np.exp(-t / 0.22) * np.minimum(1, t / 0.004)
    return x / np.abs(x).max() * 0.8


def tranche(rng, d):
    """la lame qui TRANCHE (pas un choc) : un frottement aigu qui glisse dans la matière, de fines fibres qui cèdent, le fil
    du métal qui chante à peine, et la planche presque muette sous la lame"""
    d = min(0.30, max(0.06, d)); m = int(d * SR); n = m + int(0.14 * SR); t = np.arange(n) / SR
    env = np.zeros(n); a = int(0.010 * SR)
    env[:a] = np.linspace(0, 1, a) ** 2
    env[a:m] = np.linspace(1.0, 0.6, m - a)
    env[m:] = 0.6 * np.exp(-np.arange(n - m) / (0.022 * SR))
    glisse = np.clip(t / d, 0, 1)
    x = musique.filtre(rng.standard_normal(n), 3800, 11000) * env * (0.75 + 0.25 * glisse)     # le fil qui frotte
    x += musique.filtre(rng.standard_normal(n), 1300, 3600) * env * 0.55 * (1 - glisse)        # la matière qui s'ouvre
    for _ in range(int(rng.integers(5, 12))):                                                 # les fibres qui cèdent
        k = int(rng.uniform(0.0, d * 0.95) * SR); g = int(0.002 * SR)
        x[k:k + g] += musique.filtre(rng.standard_normal(g + 256), 3000, 9000)[:g] * np.hanning(g) * rng.uniform(0.15, 0.35)
    for f, amp, tau in ((rng.uniform(2900, 3300), 0.05, 0.10), (rng.uniform(5100, 5600), 0.035, 0.07), (rng.uniform(7400, 8300), 0.02, 0.05)):
        x += np.sin(2 * math.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / tau) * amp * env.max()   # le métal
    b = np.zeros(n); tb = np.arange(n - m) / SR
    b[m:] = musique.filtre(rng.standard_normal(n - m), 90, 500) * np.exp(-tb / 0.012) * 0.25        # la planche, à peine
    x += b
    return x / (np.abs(x).max() + 1e-9) * 0.8


KIT = pathlib.Path(__file__).resolve().parents[2]


def couteaux_banque():
    """les vrais enregistrements d'un couteau qui tranche sur une planche (la banque de bruitages, situation « couteau »)"""
    B = KIT / 'moteur' / 'public'
    try: C = commun.json.loads((B / 'bruitages' / 'catalogue.json').read_text(encoding='utf-8'))
    except Exception: return []
    return [B / x['fichier'] for x in C if any(s[0] == 'couteau' for s in x.get('situations') or []) and (B / x['fichier']).exists()]


def coups_reels(fichiers):
    """chaque coup de lame de ces enregistrements, séparé : de son attaque jusqu'au coup suivant (0,32 s au plus), avec un
    fondu, sans les aigus qui piquent (« ça fait mal aux oreilles », décembre 2026)"""
    sys.path.insert(0, str(KIT / "outils")); import systeme
    coups = []
    for f in fichiers:
        b = subprocess.run([systeme.ffmpeg(), '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
        x = np.frombuffer(b, np.float32).astype(np.float64)
        h = int(0.005 * SR); m = len(x) // h
        if m < 20: continue
        e = 20 * np.log10(np.sqrt((x[:m * h].reshape(m, h) ** 2).mean(1)) + 1e-7)
        seuil = e.max() - 22; debuts, bas = [], True
        for i in range(2, m):
            if bas and e[i] > seuil and e[i] - e[max(0, i - 10):i].min() > 10: debuts.append(i); bas = False
            elif e[i] < seuil - 6: bas = True
        for k, i in enumerate(debuts):
            a0 = max(0, i * h - int(0.004 * SR))
            fin = min(a0 + int(0.32 * SR), (debuts[k + 1] * h - int(0.01 * SR)) if k + 1 < len(debuts) else len(x))
            y = x[a0:fin]
            if len(y) < int(0.06 * SR): continue
            y = musique.filtre(y, 50, 7000)
            fo = min(len(y) // 3, int(0.04 * SR)); y[-fo:] *= np.linspace(1, 0, fo)
            coups.append(y / (np.abs(y).max() + 1e-9) * 0.8)
    return coups


def calculer(D, a, noter=True):
    D = pathlib.Path(D); D.mkdir(parents=True, exist_ok=True)
    if not a.get('image') or not pathlib.Path(a['image']).exists(): sys.exit('Il faut --image <photo> (une vraie photo, prise avec outils/medias.py).')
    if not a.get('reponse'): sys.exit('Il faut --reponse "…" (ce qu’il faut deviner, écrit à la fin).')
    graine = commun.choisir_graine(a, 'pixels', D.name)
    rng = np.random.default_rng(graine)
    palier = a.get('duree') if a.get('duree') in PALIERS else ('courte' if not a.get('duree') else 'moyenne')
    duree = PALIERS[palier]
    centre = tuple(float(v) for v in str(a.get('centre') or '0.5,0.5').split(','))[:2]
    im = recadrer(a['image'], centre)
    (D / 'medias').mkdir(parents=True, exist_ok=True)
    im.save(D / 'medias' / 'pixels.jpg', quality=92)
    (D / 'medias' / 'pixels.bin').write_bytes(fines(im).tobytes())   # 128 × 128 × RVB, ligne par ligne du haut
    coupes = suite_coupes(); k = len(coupes)
    tc, pas = temps_coups(k, duree)
    etapes = [{'nx': 1, 'nz': 1, 'coupes': 0, 'pixels': 1, 't': 0.0}]
    for i, (axe, cut, nx, nz) in enumerate(coupes):
        etapes.append({'nx': nx, 'nz': nz, 'coupes': i + 1, 'pixels': nx * nz, 't': tc[i], 'd': pas[i], 'axe': axe, 'cut': cut})
    revele = round(tc[-1] + pas[-1] + 0.3, 3)
    question = a.get('question') or str(rng.choice(QUESTIONS))
    reponse = str(a['reponse']).strip()
    chute = str(a.get('chute') or '').strip() or None   # la version décalée : la chute drôle s'écrit à la place de la réponse
    if chute and len(chute) > 30: sys.exit('La chute tient en 30 caractères au plus : elle doit claquer, en grand, sur deux lignes au plus.')
    meme = str(a.get('meme') or '').strip() or None   # un mème connu (outils/memes.py) : seulement dans la version décalée
    if meme and not chute: sys.exit('Un mème va avec la version décalée : ajoute --chute "…".')
    scene = {'format': 'pixels', 'graine': graine, 'ambiance': str(rng.choice(AMBIANCES)), 'question': question, 'reponse': reponse, 'chute': chute,
             'duree': duree, 'revele': revele, 'balancement': round(float(rng.uniform(0, 6.28)), 3), 'etapes': etapes}
    commun.ecrire_json(D / 'medias' / 'pixels.json', scene, joli=True)

    # ---------- le son : chaque coup, une nappe qui monte doucement, la cloche de la réponse ----------
    piste = musique.Piste(duree)
    # le couteau : de vrais coups de lame sur une planche (banque de bruitages, Freesound CC0), jamais deux fois de suite le
    # même ; sans banque (installation abîmée), le couteau calculé d'avant, plus doux
    reels = coups_reels(a.get('couteaux') or couteaux_banque()); avant = -1
    couteau = musique.Piste(duree)   # le couteau reste sec : sans l'écho de la musique (« ça résonne comme dans une bulle »)
    for e in etapes[1:]:
        contact = e['t'] + e['d'] * CONTACT
        pan = (e['cut'] / FIN - 0.5) * 0.5 if e['axe'] == 'x' else 0.0
        gain = 0.8 if e['d'] > 0.25 else (0.5 if e['d'] > 0.1 else 0.3)   # quand les coups se serrent, chacun plus doux
        if reels:
            kc = int(rng.integers(len(reels)))
            if kc == avant and len(reels) > 1: kc = (kc + 1) % len(reels)
            avant = kc; y = reels[kc]
            if e['d'] < 0.3: y = y[:max(int(0.06 * SR), int(e['d'] * 1.2 * SR))].copy(); f = min(len(y) // 3, int(0.02 * SR)); y[-f:] *= np.linspace(1, 0, f)
            couteau.poser(contact - 0.01, y, gain=gain, pan=pan)   # l'attaque du vrai coup tombe quand la lame touche la planche
        else:
            # la lame traverse le bloc pendant TRAVERSE de son coup : le son tranche pendant ce temps et finit sur la planche
            couteau.poser(contact - min(0.30, max(0.06, e['d'] * TRAVERSE)), musique.filtre(tranche(rng, e['d'] * TRAVERSE), 60, 6000), gain=gain * 0.7, pan=pan)
    h = musique.Harmonie(rng, mode=str(rng.choice(['majeur', 'lydien', 'mixolydien'])))
    h.nappe(piste, 0.0, duree, gain=0.07)
    h.pulsation(piste, DEBUT, revele, bpm=int(rng.integers(100, 118)), gain=0.05, monte=lambda t: 0.5 + 0.5 * min(1.0, t / revele))
    if chute:   # décalé : un « boing » de dessin animé quand la photo saute, puis un accord léger
        piste.poser(revele, boing(rng), gain=0.55)
        for j, r in enumerate((0, 4)): piste.poser(revele + 0.45 + 0.05 * j, musique.cloche(musique.hz(h.degre(r) + 24), 1.8), gain=0.2)
    else:
        for j, r in enumerate((0, 2, 4)): piste.poser(revele + 0.04 * j, musique.cloche(musique.hz(h.degre(r) + 24), 2.6), gain=0.35)
    piste.reverb(1.4, 0.14, 7000)
    piste.g += couteau.g; piste.d += couteau.d
    lufs = piste.ecrire(D / 'voix_finale.wav', lufs=SONIE, crete_db=-6.0)
    # la couverture : le bloc en 64 carrés, on devine à peine (la plus forte envie de rester), jamais la réponse
    e64 = next(e for e in etapes if e['pixels'] >= 64)
    couverture = round(e64['t'] + e64['d'] * (CONTACT + 0.3), 2)   # avant le coup suivant
    commun.preparer_sans_voix(D, duree, couverture=couverture, phrases=f'0.0\t{question}\n{revele:.1f}\t{chute or reponse}\n')
    cfg = commun.json.loads((D / 'config.json').read_text(encoding='utf-8')); cfg['sonie'] = SONIE
    commun.ecrire_json(D / 'config.json', cfg, joli=True)
    (D / 'plans.tsx').write_text(
        "// Devine l'image en pixels : tout vient du calcul (outils/physique/pixels.py, medias/pixels.json).\n"
        "// <Pixels question=\"…\" reponse=\"…\" /> change les textes sans refaire le calcul.\n"
        "import React from 'react';\nimport {Pixels} from '../formats/pixels';\n\n"
        f"export const PLANS: [number, number, React.FC][] = [[0, {duree}, () => <Pixels />]];\n", encoding='utf-8')
    der = etapes[-1]
    commun.resume_physique(D, 'pixels', graine, 0, {'palier': palier, 'duree': duree, 'coups': k, 'coupes': der['coupes'], 'pixels': der['pixels'],
                                                    'question': question, 'reponse': reponse, 'chute': chute, 'meme': meme, 'revele': revele, 'couverture': couverture,
                                                    'lufs': lufs, 'image': str(a['image'])})
    if noter: commun.noter_graine(a.get('compte'), 'pixels', graine, D.name, f"{reponse}, {k} coups")
    print(f'{k} coups de couteau, de 1 à {der["pixels"]} carrés ({der["coupes"]} coupes), réponse « {reponse} » à {revele} s, '
          f'vidéo de {duree} s ({palier}), son à {lufs} LUFS. Question : « {question} »')
    return scene, couverture


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0])
    if a.get('apercu'):
        T = D / '.apercu-pixels'
        if T.exists(): shutil.rmtree(T)
        scene, _ = calculer(T, a, noter=False)
        k = float(a.get('etape') or 0.06)
        t = min(scene['duree'] - 0.1, max(0.0, scene['etapes'][max(1, int(len(scene['etapes']) * k))]['t'] + 0.5))
        subprocess.run([sys.executable, str(commun.RACINE / 'outils' / 'rendu.py'), str(T), '--images', f'{t:.1f}'], check=True)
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
