#!/usr/bin/env python3
"""« Devine l'image en pixels » (style pixels) : un pavé de matière colorée sur une vraie table vue d'en haut (une confiserie, une
savonnerie, un goûter, un atelier de mosaïque, une chocolaterie, un coin bricolage). Chaque coup de couteau coupe une seule bande en
deux, l'une après l'autre en avançant sur le pavé, et chaque carré prend la couleur moyenne de la photo à cet endroit. D'abord un seul
carré de couleur, puis 2, 4, 6, 8, 12, 16, 20… jusqu'à 16 384 (254 coups) : on devine de plus en plus, puis les carrés se retournent,
la photo nette apparaît et la réponse tombe sur la question. Sans voix, gratuit, calculé sur l'ordinateur (Pillow et numpy).

    python3 outils/physique/pixels.py <dossier_video> --image <photo> --reponse "Un chat" [--question "Devine l'animal"]
        [--table confiserie|savonnerie|gouter|mosaique|chocolaterie|bricolage]   (sinon une que la chaîne n'a pas montrée depuis 3 vidéos)
        [--couteau confiseur|sujihiki]        (la lame à bout rond ou la longue lame damassée ; sinon pas celle de la dernière vidéo)
        [--chute "Un chat… qui te hurle dessus"]  (la version décalée : une photo drôle, et cette chute écrite à la fin à la
                                               place de la réponse, avec un bond de la caméra et un « boing » au lieu des cloches)
        [--meme grumpy-cat]                   (la photo est un mème connu, pris avec outils/memes.py : noté pour ne jamais
                                               ressortir sur la chaîne ; seulement avec --chute)
        [--centre 0.5,0.45]                   (le point de la photo à garder au centre du carré, de 0 à 1 ; sinon le milieu)
        [--duree tres_courte|courte|moyenne]  (22 s, 32 s ou 48 s ; toujours 254 coups de couteau)
        [--graine auto --compte <compte>]
        [--comme <image d'accroche>]          (la vidéo reprend tout ce que montrait cette image : la photo et son cadrage, la
                                               question, la réponse, la table, le couteau ; ce que tu écris en plus passe devant)
    python3 outils/physique/pixels.py <dossier_video> --image <photo> --reponse "…" --apercu <sortie.png> [--etape 0.06]
        -> seulement une image fixe (la couverture : soixante-quatre carrés, on ne devine pas encore ; --etape, de 0 à 1, en montre un autre
           moment), avec sa fiche à côté pour --comme, sans rien noter : pour les 3 accroches de nouvelle_video. Le calcul se fait
           dans un sous-dossier jetable.

La photo vient de outils/medias.py (Pixabay, gratuit) ou d'une image libre ; JAMAIS une personne reconnaissable, une marque,
un logo ni une œuvre protégée. Il écrit tout : medias/pixels.jpg (la photo recadrée en carré), medias/pixels.bin (la
photo en 128 × 128 carrés, d'où vient la couleur de chaque bande), medias/pixels.json (les étapes et leurs temps, la question, la réponse),
voix_finale.wav (le son : chaque lame qui tranche, une nappe qui monte, la cloche de la réponse), plans.tsx (rien à écrire à
la main), config.json (« sousTitres »: « aucun »), minutage.json sans mots, phrases.txt, physique.json, et note la graine
dans le registre du compte (physique-faites.json).
Les compteurs sont justes : nx × nz carrés et (nx − 1) + (nz − 1) coupes, les mêmes coupes que l'image (moteur/src/formats/pixels.tsx).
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
CONTACT = 0.65            # la lame touche la table à 65 % de son coup (mêmes valeurs que moteur/src/formats/pixels/table.ts)
TRAVERSE = 0.2            # elle traverse le pavé pendant les 20 % d'avant
DEBUT, TENUE = 0.45, 3.0  # le premier coup ; la réponse reste à l'écran ce temps-là
SONIE = -20.0
TABLES = ['confiserie', 'savonnerie', 'gouter', 'mosaique', 'chocolaterie', 'bricolage']   # même liste que TABLES dans moteur/src/formats/pixels/panneau.ts
COUTEAUX = ['confiseur', 'sujihiki']                                                      # et COUTEAUX dans moteur/src/formats/pixels.tsx
AUTREMENT = {'chocolatier': 'chocolaterie', 'chocolat': 'chocolaterie', 'savon': 'savonnerie', 'bonbon': 'confiserie', 'mosaiste': 'mosaique', 'atelier': 'bricolage', 'cuisine': 'gouter'}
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
    étapes en découlent : l'image fait la moyenne des carrés qu'une bande contient"""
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


def lame_banque():
    """la lame du couteau : un vrai enregistrement d'une lame qui tranche (banque de bruitages, « lame-tranche-1 », choisi à
    l'écoute par le propriétaire le 11 décembre 2026 parmi 8 : « la 3 c'est la meilleure »)"""
    B = KIT / 'moteur' / 'public'
    try: C = commun.json.loads((B / 'bruitages' / 'catalogue.json').read_text(encoding='utf-8'))
    except Exception: return None
    f = next((B / x['fichier'] for x in C if x['id'] == 'lame-tranche-1'), None)
    return f if f and f.exists() else None


def lire_lame(f):
    """le son de la lame, de son attaque à sa fin, sans les aigus qui piquent (« ça fait mal aux oreilles »)"""
    sys.path.insert(0, str(KIT / "outils")); import systeme
    # en wav (le FFmpeg réduit des clients n'écrit pas de son « brut ») : un fichier de passage, lu puis effacé
    import tempfile, wave
    with tempfile.TemporaryDirectory() as tmp:
        w = pathlib.Path(tmp) / 'lame.wav'
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(f), '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', str(w)], capture_output=True)
        if not w.exists(): return None
        with wave.open(str(w)) as r: x = np.frombuffer(r.readframes(r.getnframes()), np.int16).astype(np.float64) / 32768.0
    if len(x) < int(0.1 * SR): return None
    e = np.abs(x); i = int(np.argmax(e > e.max() * 0.08))   # l'attaque
    y = musique.filtre(x[max(0, i - int(0.005 * SR)):], 50, 8000)
    return y / (np.abs(y).max() + 1e-9) * 0.8


def coup_de_lame(rng, lame, d):
    """un coup : la vraie lame, un peu plus grave ou plus aiguë à chaque fois (jamais deux fois tout à fait la même), aussi
    longue que le coup le permet"""
    r = float(rng.uniform(0.93, 1.07))
    y = np.interp(np.arange(0, len(lame) - 1, r), np.arange(len(lame)), lame)
    y = y[:max(int(0.1 * SR), min(len(y), int(max(d, 0.08) * 1.4 * SR)))].copy()
    f = min(len(y) // 3, int(0.03 * SR)); y[-f:] *= np.linspace(1, 0, f)
    return y


def court(texte, n, quoi):
    """un texte écrit en grand sur le panneau ou sur la plaque : trop long, il devient petit et ne se lit plus au téléphone"""
    if texte and len(texte) > n: sys.exit(f'{quoi} tient en {n} caractères au plus ({len(texte)} ici) : raccourcis « {texte} ».')
    return texte


def calculer(D, a, noter=True):
    D = pathlib.Path(D); D.mkdir(parents=True, exist_ok=True)
    M = commun.comme(a); veut = lambda cle, dans=None: a.get(cle) or M.get(dans or cle)   # ce que la commande dit, sinon ce que montrait l'image choisie
    image = veut('image')
    if not image: sys.exit('Il faut --image <photo> (une vraie photo, prise avec outils/medias.py).')
    if not pathlib.Path(image).exists(): sys.exit(f'La photo n’est pas là : {image}. Redonne-la avec --image <photo> (une vraie photo, prise avec outils/medias.py).')
    if not veut('reponse'): sys.exit('Il faut --reponse "…" (ce qu’il faut deviner, écrit à la fin).')
    graine = int(M['graine']) if M and str(a.get('graine', 'auto')) == 'auto' else commun.choisir_graine(a, 'pixels', D.name)
    rng, decor = np.random.default_rng(graine), np.random.default_rng([graine, 6])   # le décor a son propre tirage : le choisir à la main ne change pas le son
    deja = [x for x in commun.registre(a['compte']).get('pixels', []) if x.get('video') != D.name] if a.get('compte') else []
    table = commun.lequel(veut('table', 'ambiance'), TABLES, 'Table inconnue', AUTREMENT) if veut('table', 'ambiance') else commun.pas_encore(decor, TABLES, [x.get('table') for x in deja[-3:]])
    couteau = commun.lequel(veut('couteau'), COUTEAUX, 'Couteau inconnu') if veut('couteau') else commun.pas_encore(decor, COUTEAUX, [x.get('couteau') for x in deja[-1:]])
    palier = commun.duree_voulue(a, D)[0]
    duree = PALIERS[palier]
    centre = tuple(float(v) for v in str(veut('centre') or '0.5,0.5').split(','))[:2]
    im = recadrer(image, centre)
    (D / 'medias').mkdir(parents=True, exist_ok=True)
    im.save(D / 'medias' / 'pixels.jpg', quality=92)
    (D / 'medias' / 'pixels.bin').write_bytes(fines(im).tobytes())   # 128 × 128 × RVB, ligne par ligne du haut
    coupes = suite_coupes(); k = len(coupes)
    tc, pas = temps_coups(k, duree)
    etapes = [{'nx': 1, 'nz': 1, 'coupes': 0, 'pixels': 1, 't': 0.0}]
    for i, (axe, cut, nx, nz) in enumerate(coupes):
        etapes.append({'nx': nx, 'nz': nz, 'coupes': i + 1, 'pixels': nx * nz, 't': tc[i], 'd': pas[i], 'axe': axe, 'cut': cut})
    revele = round(tc[-1] + pas[-1] + 0.3, 3)
    question = court(str(veut('question') or rng.choice(QUESTIONS)).strip(), 44, 'La question')
    reponse = court(str(veut('reponse')).strip(), 40, 'La réponse')
    chute = str(veut('chute') or '').strip() or None   # la version décalée : la chute drôle s'écrit à la place de la réponse
    if chute and len(chute) > 30: sys.exit('La chute tient en 30 caractères au plus : elle doit claquer, en grand, sur deux lignes au plus.')
    meme = str(veut('meme') or '').strip() or None   # un mème connu (outils/memes.py) : seulement dans la version décalée
    if meme and not chute: sys.exit('Un mème va avec la version décalée : ajoute --chute "…".')
    scene = {'format': 'pixels', 'version': 2, 'graine': graine, 'ambiance': table, 'couteau': couteau, 'question': question, 'reponse': reponse, 'chute': chute,
             'duree': duree, 'revele': revele, 'etapes': etapes}
    commun.ecrire_json(D / 'medias' / 'pixels.json', scene, joli=True)

    # ---------- le son : chaque coup, une nappe qui monte doucement, la cloche de la réponse ----------
    piste = musique.Piste(duree)
    # le couteau : une vraie lame qui tranche (banque de bruitages, Freesound CC0) ; sans elle (installation abîmée), le
    # couteau calculé d'avant, plus doux
    f_lame = a.get('lame') or lame_banque()
    lame = lire_lame(f_lame) if f_lame else None
    sec = musique.Piste(duree)   # le couteau reste sec : sans l'écho de la musique (« ça résonne comme dans une bulle »)
    for e in etapes[1:]:
        contact = e['t'] + e['d'] * CONTACT
        pan = (e['cut'] / FIN - 0.5) * 0.5 if e['axe'] == 'x' else 0.0
        gain = 0.4 if e['d'] > 0.25 else (0.25 if e['d'] > 0.1 else 0.15)   # sous la musique, jamais trop fort (« attention à pas mettre trop fort le son ») ; quand les coups se serrent, chacun plus doux
        if lame is not None:
            # la lame traverse le pavé pendant TRAVERSE de son coup : le son tranche pendant ce temps
            sec.poser(contact - min(0.25, max(0.04, e['d'] * TRAVERSE)), coup_de_lame(rng, lame, e['d']), gain=gain, pan=pan)
        else:
            # la lame traverse le pavé pendant TRAVERSE de son coup : le son tranche pendant ce temps et finit sur la planche
            sec.poser(contact - min(0.30, max(0.06, e['d'] * TRAVERSE)), musique.filtre(tranche(rng, e['d'] * TRAVERSE), 60, 6000), gain=gain * 0.7, pan=pan)
    h = musique.Harmonie(rng, mode=str(rng.choice(['majeur', 'lydien', 'mixolydien'])))
    h.nappe(piste, 0.0, duree, gain=0.07)
    h.pulsation(piste, DEBUT, revele, bpm=int(rng.integers(100, 118)), gain=0.05, monte=lambda t: 0.5 + 0.5 * min(1.0, t / revele))
    if chute:   # décalé : un « boing » de dessin animé quand la photo saute, puis un accord léger
        piste.poser(revele, boing(rng), gain=0.55)
        for j, r in enumerate((0, 4)): piste.poser(revele + 0.45 + 0.05 * j, musique.cloche(musique.hz(h.degre(r) + 24), 1.8), gain=0.2)
    else:
        for j, r in enumerate((0, 2, 4)): piste.poser(revele + 0.04 * j, musique.cloche(musique.hz(h.degre(r) + 24), 2.6), gain=0.35)
    piste.reverb(1.4, 0.14, 7000)
    piste.g += sec.g; piste.d += sec.d
    lufs = piste.ecrire(D / 'voix_finale.wav', lufs=SONIE, crete_db=-6.0)
    # la couverture : le pavé en 64 carrés, on devine à peine (la plus forte envie de rester), jamais la réponse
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
                                                    'lufs': lufs, 'image': str(image), 'table': table, 'couteau': couteau})
    if noter: commun.noter_graine(a.get('compte'), 'pixels', graine, D.name, f"{reponse}, {k} coups", table=table, couteau=couteau)
    print(f'{k} coups de couteau, de 1 à {der["pixels"]} carrés ({der["coupes"]} coupes), réponse « {reponse} » à {revele} s, '
          f'vidéo de {duree} s ({palier}), son à {lufs} LUFS. Table : {table}, couteau : {couteau}. Question : « {question} »')
    return {**scene, 'image': str(image), 'centre': f'{centre[0]},{centre[1]}', 'meme': meme}, couverture


def main():
    a = commun.arguments(sys.argv[1:], {'graine': 'auto'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0])
    if a.get('apercu'):
        T = D / '.apercu-pixels'
        if T.exists(): shutil.rmtree(T)
        a['duree'] = commun.duree_voulue(a, D)[0]   # la durée de la vraie vidéo : le même rythme que celle qu'on montera
        fiche, t = calculer(T, a, noter=False)
        if a.get('etape'):
            E = fiche['etapes']; e = E[max(1, min(len(E) - 1, int(len(E) * float(a['etape']))))]; t = min(fiche['revele'] - 0.2, e['t'] + e['d'] * (CONTACT + 0.3))   # jamais la réponse
        subprocess.run([sys.executable, str(commun.RACINE / 'outils' / 'rendu.py'), str(T), '--images', f'{t:.2f}'], check=True)
        im = next((T / 'images').glob('*.jpg'))
        sortie = pathlib.Path(a['apercu']); sortie.parent.mkdir(parents=True, exist_ok=True)
        if sortie.suffix.lower() == '.png':
            from PIL import Image
            Image.open(im).save(sortie)
        else:
            shutil.copy(im, sortie)
        shutil.rmtree(T, ignore_errors=True)
        commun.ranger_fiche(sortie, fiche)
        print(f'Aperçu : {sortie}\nPour monter exactement cette vidéo : --comme {sortie}')
        return
    calculer(D, a)


if __name__ == '__main__': main()
