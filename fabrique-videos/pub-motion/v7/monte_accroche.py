"""Assemble une version : l'ouverture et ses mots, puis le film. V=1 python monte_accroche.py <numéro> <son.wav> <sortie.mp4 | i,i,… sortie.jpg>  (images de l'ouverture : v8/o<numéro>)"""
import os, pathlib, subprocess, sys; os.environ['V'] = '1'; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI), str(ICI.parent / 'v6'), str(ICI.parent / 'v5')]
from fiches import FICHES
import json; n, *reste = sys.argv[1:]; n = int(n); FILM, IM, W, _, BL = FICHES[n]; S_ = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad')
if FILM == 'montre': import montage as F; DOS = S_ / 'v5/v'; PET, GRA, HAUT, BASC = 'cinzel-800', 'bodoni-moda-800', F.IV, F.OR; mk = lambda *a, **k: F.Ligne(*a, **k)
else: sys.argv = ['x', FILM]; import monte as F; DOS = S_ / {'demande': 'v6/dv', 'palace': 'v6/pv'}[FILM]; PET, GRA, HAUT, BASC = F.PET, F.GRA, F.HAUT, F.BASC; mk = lambda *a, **k: F.Mots(*a, **k)
import cv2, numpy as np; from PIL import ImageFont; from montage import L, H, POL, GR, k01
def tient(s, pol, t, esp, large=960):
    """la plus grande taille qui tient dans l'image"""
    while ImageFont.truetype(str(POL / f'{pol}.ttf'), t).getlength(s) + esp * (len(s) - 1) > large: t -= 1
    return t
TX = []; HP = 196
for petites, grandes, a, z, qd, sous in BL:
    y = HP
    for i, p in enumerate(petites): t = tient(p, PET, 48, 4); TX.append(mk(p, a, z, y, t, PET, 4, vite=.004)); y += 64
    y += 6 if petites else 20
    for g, q in zip(grandes, qd): t = tient(g, GRA, 158 if len(grandes) > 1 else 168, 0); TX.append(mk(g, q, z, y, t, GRA, 0, vite=.012)); y += int(t * 1.14)
    if sous: t = tient(sous[0], PET, 48, 4); TX.append(mk(sous[0], sous[1], z, y + 26, t, PET, 4, vite=.004))
TX.append(mk('Gains non garantis', -.5, 99, 1500, 35, 'jost-600-normal', 1, haut=(255, 255, 255), bas=(255, 255, 255), vite=0.))
r = np.linspace(0, 1, H)[:, None, None]; VO = (.80 * np.clip((.42 - r) / .24, 0, 1) ** .9).astype(np.float32); TEINTE = np.array({'palace': (1, 26, 17), 'demande': (2, 5, 16), 'montre': (4, 3, 4)}[FILM], np.float32)
CHOCS = [q for *_, qd, _ in [(b[4], b[4], b[5]) for b in BL] for q in qd if q > .2]
def image(i):
    t = i / 24; im = cv2.imread(str(S_ / f'v8/o{n}/{i:04d}.jpg'))[..., ::-1]; c = max((np.exp(-9 * (t - q)) for q in CHOCS if t >= q), default=0) * .5; h, w = im.shape[:2]; k = L / w * (1 + .035 * c); im = cv2.warpAffine(im, np.array([[k, 0, (L - w * k) / 2], [0, k, (H - h * k) / 2]], np.float32), (L, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT).astype(np.float32)
    im += .55 * (im - cv2.GaussianBlur(im, (0, 0), 1.5)); im *= 1 + .10 * c; im = im * (1 - VO) + TEINTE * VO; im += GR[i % 5]
    for q in TX: q.pose(im, t)
    return np.clip(im, 0, 255).astype(np.uint8)
if len(reste) == 3: cv2.imwrite(reste[2], np.hstack([cv2.resize(image(int(x)), (360, 640), interpolation=cv2.INTER_AREA) for x in reste[1].split(',')])[..., ::-1]); sys.exit()
bande, sortie = reste; ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{H}', '-r', '24', '-i', '-', '-i', bande, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', '12M', '-bufsize', '22M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', sortie], stdin=subprocess.PIPE)
for i in range(IM): ff.stdin.write(image(i).tobytes())
for i in range(F.N): ff.stdin.write(F.image(str(DOS), i).tobytes())
ff.stdin.close(); ff.wait(); print('fait', sortie, IM + F.N, 'images')
