#!/usr/bin/env python3
"""« Devine l'image en pixels » (style pixels) : une vraie photo posée sur un bloc, sur une planche ; un couteau le coupe en
carrés de plus en plus petits, et chaque carré prend la couleur moyenne de la photo à cet endroit. D'abord un seul carré
de couleur, puis 4, 8, 16… jusqu'à 16 384 : on devine de plus en plus, et la réponse s'écrit à la fin. Sans voix, gratuit,
calculé sur l'ordinateur (Pillow et numpy).

    python3 outils/physique/pixels.py <dossier_video> --image <photo> --reponse "UN CHAT" [--question "Devine l'animal"]
        [--centre 0.5,0.45]                   (le point de la photo à garder au centre du carré, de 0 à 1 ; sinon le milieu)
        [--duree tres_courte|courte|moyenne]  (18 s en 24 coups de couteau, 28 s en 34, 48 s en 54)
        [--graine auto --compte <compte>]
    python3 outils/physique/pixels.py <dossier_video> --image <photo> --reponse "…" --apercu <sortie.png> [--etape 0.4]
        -> seulement une image fixe (au moment --etape de la vidéo, de 0 à 1 ; 0,4 par défaut : on ne devine pas encore),
           sans rien noter : pour les 3 accroches de nouvelle_video. Le calcul se fait dans un sous-dossier jetable.

La photo vient de outils/medias.py (Pixabay, gratuit) ou d'une image libre ; JAMAIS une personne reconnaissable, une marque,
un logo ni une œuvre protégée. Il écrit tout : medias/pixels.jpg (la photo recadrée en carré), medias/pixels.bin (la
couleur de chaque carré, étape par étape), medias/pixels.json (les étapes et leurs temps, la question, la réponse),
voix_finale.wav (le son : chaque coup de couteau, une nappe qui monte, la cloche de la réponse), plans.tsx (rien à écrire à
la main), config.json (« sousTitres »: « aucun »), minutage.json sans mots, phrases.txt, physique.json, et note la graine
dans le registre du compte (physique-faites.json).
Les compteurs sont justes : nx × nz carrés et (nx − 1) + (nz − 1) coupes, la même grille que la 3D (moteur/src/formats/pixels.tsx).
"""
import math, pathlib, shutil, subprocess, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402

SR = musique.SR
FIN = 128                 # la dernière grille : 128 × 128 = 16 384 carrés
COTE = 1024               # la photo recadrée en carré
PALIERS = {'tres_courte': (18.0, 24), 'courte': (28.0, 34), 'moyenne': (48.0, 54)}   # durée totale, nombre de coups de couteau
DEBUT, TENUE = 0.45, 3.0  # le premier coup ; la réponse reste à l'écran ce temps-là
SONIE = -20.0
AMBIANCES = ['noyer', 'ardoise', 'lin']
QUESTIONS = ['Devine l’animal', 'Tu le reconnais ?', 'Devine ce que c’est', 'Tu trouves avant la fin ?']


def suite_grilles(k, rng):
    """les grilles (nx, nz) après chaque coup : d'un carré à 128 × 128, une dimension puis l'autre, de plus en plus vite"""
    G, nx, nz = [], 1, 1
    for i in range(1, k + 1):
        cible = max(2, int(round(FIN ** ((i / k) ** 1.2))))   # un peu lent au milieu : on reconnaît vers les deux tiers
        if i == k: nx = nz = FIN
        elif nx <= nz: nx = min(FIN, max(nx + 1, cible))
        else: nz = min(FIN, max(nz + 1, cible))
        G.append((nx, nz))
    return G


def temps_coups(k, duree):
    """le moment de chaque coup : les premiers lents (on regarde la couleur), puis de plus en plus serrés"""
    utile = duree - DEBUT - TENUE
    poids = np.array([1.0 / (1 + 0.035 * i) for i in range(k)])
    pas = utile * poids / poids.sum()
    return [round(DEBUT + float(pas[:i].sum()), 4) for i in range(k)], [round(float(p), 4) for p in pas]


def moyennes(img, nx, nz):
    """la couleur moyenne de chaque carré (ligne par ligne, du haut de la photo vers le bas), en octets RVB"""
    H, W, _ = img.shape
    xs = np.linspace(0, W, nx + 1).astype(int); zs = np.linspace(0, H, nz + 1).astype(int)
    out = np.zeros((nz, nx, 3), np.float64)
    for j in range(nz):
        bande = img[zs[j]:zs[j + 1]]
        for i in range(nx): out[j, i] = bande[:, xs[i]:xs[i + 1]].reshape(-1, 3).mean(0)
    return np.clip(out.round(), 0, 255).astype(np.uint8)


def recadrer(source, centre):
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(source)).convert('RGB')
    w, h = im.size; c = min(w, h)
    cx, cy = centre
    x0 = int(round(min(max(cx * w - c / 2, 0), w - c))); y0 = int(round(min(max(cy * h - c / 2, 0), h - c)))
    return im.crop((x0, y0, x0 + c, y0 + c)).resize((COTE, COTE), Image.LANCZOS)


# ---------------- le son ----------------
def coup(rng):
    """le couteau qui traverse le bloc : un craquement sec, puis le bois de la planche"""
    n = int(0.12 * SR); t = np.arange(n) / SR
    x = musique.filtre(rng.standard_normal(n), 1400, 6000) * np.exp(-t / 0.012)
    for _ in range(3):
        k = int(rng.uniform(0.002, 0.03) * SR); m = int(0.005 * SR)
        x[k:k + m] += musique.filtre(rng.standard_normal(m), 2000, 7000)[:m] * np.exp(-np.arange(m) / (0.0015 * SR)) * 0.7
    b = np.sin(2 * math.pi * rng.uniform(180, 230) * t) * np.exp(-t / 0.02) * 0.6
    k = int(0.035 * SR); x[k:] += b[:n - k]
    return x


def calculer(D, a, noter=True):
    D = pathlib.Path(D); D.mkdir(parents=True, exist_ok=True)
    if not a.get('image') or not pathlib.Path(a['image']).exists(): sys.exit('Il faut --image <photo> (une vraie photo, prise avec outils/medias.py).')
    if not a.get('reponse'): sys.exit('Il faut --reponse "…" (ce qu’il faut deviner, écrit à la fin).')
    graine = commun.choisir_graine(a, 'pixels', D.name)
    rng = np.random.default_rng(graine)
    palier = a.get('duree') if a.get('duree') in PALIERS else ('courte' if not a.get('duree') else 'moyenne')
    duree, k = PALIERS[palier]
    centre = tuple(float(v) for v in str(a.get('centre') or '0.5,0.5').split(','))[:2]
    im = recadrer(a['image'], centre)
    (D / 'medias').mkdir(parents=True, exist_ok=True)
    im.save(D / 'medias' / 'pixels.jpg', quality=92)
    tab = np.asarray(im)
    grilles = [(1, 1)] + suite_grilles(k, rng)
    tc, pas = temps_coups(k, duree)
    octets, etapes, o = bytearray(), [], 0
    for i, (nx, nz) in enumerate(grilles):
        c = moyennes(tab, nx, nz).tobytes(); octets += c
        e = {'nx': nx, 'nz': nz, 'o': o, 'coupes': (nx - 1) + (nz - 1), 'pixels': nx * nz}
        if i:
            px, pz = grilles[i - 1]
            axe = 'x' if nx != px else 'z'
            n = nx if axe == 'x' else nz
            # le couteau descend sur une des nouvelles lignes, jamais deux fois au même endroit de suite
            pos = round(-0.5 + (int(rng.integers(1, n)) / n), 4)
            e.update({'t': tc[i - 1], 'd': round(min(0.55, pas[i - 1] * 0.9), 4), 'axe': axe, 'pos': pos})
        else: e['t'] = 0.0
        etapes.append(e); o += len(c)
    (D / 'medias' / 'pixels.bin').write_bytes(bytes(octets))
    revele = round(tc[-1] + min(0.55, pas[-1] * 0.9) * 0.6 + 0.35, 3)
    question = a.get('question') or str(rng.choice(QUESTIONS))
    reponse = str(a['reponse']).strip()
    scene = {'format': 'pixels', 'graine': graine, 'ambiance': str(rng.choice(AMBIANCES)), 'question': question, 'reponse': reponse,
             'duree': duree, 'revele': revele, 'balancement': round(float(rng.uniform(0, 6.28)), 3), 'etapes': etapes}
    commun.ecrire_json(D / 'medias' / 'pixels.json', scene, joli=True)

    # ---------- le son : chaque coup, une nappe qui monte doucement, la cloche de la réponse ----------
    piste = musique.Piste(duree)
    banque = [coup(rng) for _ in range(12)]
    for e in etapes[1:]:
        contact = e['t'] + e['d'] * 0.55
        piste.poser(contact - 0.02, banque[int(rng.integers(12))], gain=0.85, pan=float(e['pos']) * 0.6 if e['axe'] == 'x' else 0.0)
    h = musique.Harmonie(rng, mode=str(rng.choice(['majeur', 'lydien', 'mixolydien'])))
    h.nappe(piste, 0.0, duree, gain=0.07)
    h.pulsation(piste, DEBUT, revele, bpm=int(rng.integers(100, 118)), gain=0.05, monte=lambda t: 0.5 + 0.5 * min(1.0, t / revele))
    for j, r in enumerate((0, 2, 4)): piste.poser(revele + 0.04 * j, musique.cloche(musique.hz(h.degre(r) + 24), 2.6), gain=0.35)
    piste.reverb(1.4, 0.14, 7000)
    lufs = piste.ecrire(D / 'voix_finale.wav', lufs=SONIE, crete_db=-6.0)
    couverture = round(tc[int(k * 0.55)] + 0.4, 2)   # on devine à peine : la plus forte envie de rester
    commun.preparer_sans_voix(D, duree, couverture=couverture, phrases=f'0.0\t{question}\n{revele:.1f}\t{reponse}\n')
    cfg = commun.json.loads((D / 'config.json').read_text(encoding='utf-8')); cfg['sonie'] = SONIE
    commun.ecrire_json(D / 'config.json', cfg, joli=True)
    (D / 'plans.tsx').write_text(
        "// Devine l'image en pixels : tout vient du calcul (outils/physique/pixels.py, medias/pixels.json).\n"
        "// <Pixels question=\"…\" reponse=\"…\" /> change les textes sans refaire le calcul.\n"
        "import React from 'react';\nimport {Pixels} from '../formats/pixels';\n\n"
        f"export const PLANS: [number, number, React.FC][] = [[0, {duree}, () => <Pixels />]];\n", encoding='utf-8')
    der = etapes[-1]
    commun.resume_physique(D, 'pixels', graine, 0, {'palier': palier, 'duree': duree, 'coups': k, 'coupes': der['coupes'], 'pixels': der['pixels'],
                                                    'question': question, 'reponse': reponse, 'revele': revele, 'couverture': couverture, 'lufs': lufs,
                                                    'image': str(a['image'])})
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
        k = float(a.get('etape') or 0.4)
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
