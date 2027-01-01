"""Assemble les films de janvier (9:16). V=1 python monte.py <film> <images> <son.wav> <sortie.mp4 | t,t,… sortie.jpg>"""
import json, os, pathlib, subprocess, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v5')]; os.environ['V'] = '1'
import cv2, numpy as np, montage as m
from montage import L, H, IPS, k01, sort, colle
FILM = sys.argv[1]; P_ = json.loads((ICI / 'temps.json').read_text())[FILM]; T = P_['T']; b_ = lambda n: n * T; N = round(P_['fin'] * IPS); r = np.linspace(0, 1, H)[:, None, None]
BLANC, OR, CREME = (255, 255, 255), (255, 200, 84), (255, 240, 206)
class Mots(m.Ligne):
    """une ligne qui claque lettre après lettre et rebondit sur le temps"""
    def __init__(s, texte, a, z, y, taille, pol, haut=BLANC, bas=CREME, esp=0, vite=.010, saute=1.): super().__init__(texte, a, z, y, taille, pol, esp, None, haut, bas, vite); s.sa = saute
    def pose(s, im, t):
        if not s.a <= t < s.z: return
        q = 1 - k01(t, s.z - .07, s.z)
        for i, (g, x, y) in enumerate(s.l):
            u = t - s.a - i * s.v
            if u <= 0 and s.a > 0: continue
            e = 1. if s.a <= 0 else sort(u / .13); d = 0. if s.a <= 0 else s.sa * np.exp(-13 * u) * np.cos(20 * u); k = 1 + .30 * d
            if abs(k - 1) > .01: h, w = g.shape[:2]; g2 = cv2.resize(g, (max(2, int(w * k)), max(2, int(h * k))), interpolation=cv2.INTER_LINEAR); colle(im, g2, s.x + x - (g2.shape[1] - w) / 2, s.y + y - (g2.shape[0] - h) / 2, e * q)
            else: colle(im, g, s.x + x, s.y + y, e * q)
TX, CHOCS, VOILE = [], {}, []   # les lignes, les chocs (en temps), les voiles sombres derrière les mots (début, fin, haut ou bas, force)
def bloc(petit, grands, a, z, y=196, taille=132, a2=None, pet=52, cp=BLANC, cg=(OR, (255, 158, 40)), pas=1.06, pol=None, pop=None):
    a2 = a2 or [a + .05 + .16 * k for k in range(len(grands))]; R = [Mots(petit, a, z, y, pet, pop or POP, cp, cp, 1, .004, .4)] if petit else []; y0 = y + (int(pet * 1.28) if petit else 0); return R + [Mots(g, a2[k], z, y0 + int(k * taille * pas), taille, pol or GRA, *cg) for k, g in enumerate(grands)]
def fin(a, l1, y=200, cg=(OR, (255, 158, 40)), cp=BLANC, t=118): return bloc(l1, ('clapshorts.fr',), a, 99, y, t, pet=46, cg=cg, cp=cp) + [Mots('Paiement unique · Mac et Windows', a + .42, 99, y + 59 + int(t * 1.28), 44, POP, cp, cp, 0, .003, .3)]
def jusque(a, z, y=1470, cg=(BLANC, CREME)): return [Mots('JUSQU’AU 31 JANVIER', a, z, y, 78, GRA, *cg, 0, .010, .8)]
if FILM == 'minuit':
    POP = GRA = 'bricolage-800'; C = P_['compte']
    TX += bloc('TA RÉSOLUTION', ('pour 2027 ?',), -.5, C[3] - .04, taille=150, a2=[-.5]) + bloc(None, ('Le sport ?',), C[3], C[4] - .03, 224, 168, [C[3]], cg=(BLANC, CREME)) + bloc(None, ('Déjà fait.',), C[4], b_(10) - .03, 224, 168, [C[4]], cg=(BLANC, CREME))
    TX += bloc('ET SI C’ÉTAIT', ('des vidéos ?',), b_(10), b_(12.9), taille=156, a2=[b_(11.2)]) + bloc('CERTAINES CHAÎNES EN TIRENT', ('des milliers', 'd’euros par mois'), b_(13), b_(18.8), 180, 122, [b_(14.6), b_(15.7)], 50)
    TX += bloc('CLAP LES CRÉE', ('à ta place',), b_(19), b_(22.9), taille=164, a2=[b_(20.6)])
    for n, w in ((23, 'l’idée'), (25, 'la voix'), (27, 'les images'), (29, 'le montage')): TX += bloc('CLAP FAIT' if n == 23 else None, (w,), b_(n), b_(n + 2) - .02 if n < 29 else b_(31), 196 if n == 23 else 262, 168, [b_(n)])
    TX += bloc('POUR LA NOUVELLE ANNÉE', ('Clap est à',), b_(31.2), b_(34.9), taille=150, a2=[b_(33.4)]) + bloc('CLAP EN JANVIER', (), b_(35), b_(41.9), 330, pet=70) + jusque(b_(38), b_(41.9), 1060) + fin(b_(42), 'LE LOGICIEL QUI FAIT TES VIDÉOS') + jusque(b_(44), 99, 1080) + [Mots('Gains non garantis', b_(44), 99, 1790, 30, POP, BLANC, BLANC, 0, .002, 0)]
    CHOCS = {0: .5, 2: .5, 4: .5, 6: .5, 8: .5, 10: 1.2, 13: .3, 16: .5, 19: .4, 23: .7, 25: .7, 27: .7, 29: .7, 35: 1.2, 38: .3, 42: .5, 46: .3}; VOILE = [(-1, 99, 'haut', .42), (b_(42), 99, 'bas', .80)]
if FILM == 'coffre':
    POP, GRA = 'oswald-700', 'oswald-700'; CF = ((255, 246, 214), (255, 196, 70)); W = dict(cg=(BLANC, (255, 244, 220)), cp=(255, 206, 92), pas=1.14)
    TX += bloc('DERRIÈRE CETTE PORTE', ('IL Y A UN SECRET',), -.5, b_(4.9), 190, 132, [-.5], 62, **W) + bloc('DES CHAÎNES GAGNENT', ('DES MILLIERS', 'D’EUROS PAR MOIS'), b_(5), b_(10.4), 180, 122, [b_(6.6), b_(7.6)], 62, **W)
    TX += bloc('SANS JAMAIS MONTRER', ('UN VISAGE',), b_(10.5), b_(13.9), 190, 178, [b_(11.9)], 62, **W) + bloc(None, ('LEUR SECRET ?',), b_(14), b_(15.9), 236, 154, [b_(14)], **W) + bloc('ELLES PUBLIENT', ('ENCORE', 'ET ENCORE'), b_(16), b_(20.2), 180, 152, [b_(17.3), b_(18.3)], 62, **W)
    TX += bloc('CLAP FABRIQUE', ('LES VIDÉOS', 'POUR TOI'), b_(20.3), b_(23.9), 180, 152, [b_(21.2), b_(22.2)], 62, **W)
    for n, w in ((24, 'L’IDÉE'), (26, 'LE TEXTE'), (28, 'LA VOIX'), (30, 'LE MONTAGE')): TX += bloc('CLAP FAIT' if n == 24 else None, (w,), b_(n), b_(n + 2) - .02 if n < 30 else b_(32.6), 190 if n == 24 else 269, 184, [b_(n)], 62, **W)
    TX += bloc(None, ('EN JANVIER',), b_(33.4), b_(41) - .03, 210, 176, [b_(33.4)], **W) + jusque(b_(38.6), b_(41) - .03, 446, CF) + bloc('LE 31 JANVIER', ('LA PORTE', 'SE REFERME'), b_(41.3), b_(45.6), 180, 150, [b_(42.9), b_(43.9)], 62, **W) + fin(b_(46), 'LE LOGICIEL QUI FAIT TES VIDÉOS', cg=CF, t=150) + bloc(None, ('−40 %',), b_(47), 99, 1400, 230, [b_(47)], **W) + jusque(b_(47.6), 99, 1690, CF) + [Mots('Gains non garantis', b_(47), 99, 1812, 30, POP, BLANC, BLANC, 0, .002, 0)]
    CHOCS = {0: .4, 1.6: .6, 5: 1., 8: .3, 14: .4, 16: .3, 18: .3, 20.3: .4, 24: .7, 26: .7, 28: .7, 30: .7, 33: .8, 37: 1.3, 41: .5, 46: 1., 47: .4}; VOILE = [(-1, 99, 'haut', .78), (b_(46), 99, 'bas', .85)]
if FILM == 'train':
    POP, GRA = 'jost-600-normal', 'limelight-400-normal'; CT = (BLANC, (255, 232, 196)); W = dict(cg=CT, cp=(255, 214, 140), pas=1.10)
    TX += bloc('CERTAINES CHAÎNES GAGNENT', ('des milliers', 'd’euros par mois'), -.5, b_(5.1), 150, 104, [-.5, -.5], 50, **W) + bloc('ET TOI, TU ES ENCORE', ('sur le quai ?',), b_(5.4), b_(9.9), 170, 146, [b_(7.3)], 58, **W)
    TX += bloc('À BORD, C’EST CLAP', ('qui fabrique', 'les vidéos'), b_(10), b_(15.3), 160, 138, [b_(12.2), b_(13.1)], 58, **W)
    for n, z, w, p_ in ((16, 18.9, 'le thème', 'TU CHOISIS'), (19, 21.9, 'l’histoire', 'CLAP ÉCRIT'), (22, 24.9, 'la voix', 'CLAP FAIT'), (25, 28.1, 'les images', 'CLAP MONTE')): TX += bloc(p_, (w,), b_(n) - (.1 if n == 16 else 0), b_(z), 190, 176, [b_(n + .6)], 62, **W)
    TX += bloc('TON BILLET', ('de janvier',), b_(28.4), b_(33.9), 190, 168, [b_(29.4)], 62, **W) + bloc('LE TRAIN PART', ('le 31',), b_(34.1), b_(38.7), 190, 190, [b_(35.6)], 62, **W) + bloc('IL TE RESTE', ('une place',), b_(38.9), b_(42.8), 190, 176, [b_(40)], 62, **W)
    TX += fin(b_(43), 'LE LOGICIEL QUI FAIT TES VIDÉOS', 190, cg=CT, t=124) + bloc(None, ('−40 %',), b_(43.6), 99, 1380, 250, [b_(43.6)], pol='jost-800-normal', **W) + [Mots('JUSQU’AU 31 JANVIER', b_(44.2), 99, 1672, 62, POP, *CT, 2, .008, .6), Mots('Gains non garantis', b_(43.6), 99, 1800, 30, POP, BLANC, BLANC, 0, .002, 0)]
    CHOCS = {0: .3, 6: .9, 10: 1.1, 16: .5, 19: .5, 22: .5, 25: .5, 31: 1.2, 34: .6, 36.6: .4, 39: .6, 43: .5, 43.6: .5}; VOILE = [(-1, 99, 'haut', .62), (b_(43), 99, 'bas', .85)]
if FILM == 'parfum':
    POP, GRA = 'jost-600-normal', 'playfair-display-800-italic'; CP = (BLANC, (255, 232, 226)); W = dict(cg=CP, cp=(255, 226, 190), pas=1.16)
    TX += bloc(None, ('Tu sens ça ?',), -.5, b_(1.9), 200, 168, [-.5], **W) + bloc('C’EST L’ODEUR', ('de milliers', 'd’euros par mois'), b_(2), b_(5.9), 130, 122, [b_(2.9), b_(3.8)], 54, **W) + bloc('CERTAINES CHAÎNES', ('la connaissent', 'bien'), b_(6), b_(8.9), 130, 130, [b_(7), b_(8)], 54, **W)
    TX += bloc(None, ('L’ingrédient ?',), b_(9.1), b_(10.9), 200, 148, [b_(9.1)], **W) + bloc('DES VIDÉOS', ('sans montrer', 'un visage'), b_(11), b_(14.9), 130, 138, [b_(12.4), b_(13.3)], 62, **W) + bloc('CLAP LES CRÉE', ('sur ton', 'ordinateur'), b_(15.1), b_(18.7), 130, 146, [b_(16.4), b_(17)], 58, **W)
    for n, w, q in ((19, 'l’idée', 'NOTE DE TÊTE'), (21, 'la voix', 'NOTE DE CŒUR'), (23, 'les images', 'NOTE DE FOND')): TX += bloc(q, (w,), b_(n), b_(n + 2) - .02, 190, 176, [b_(n + .05)], 56, **W)
    TX += bloc(None, ('En janvier',), b_(25.1), b_(30.9), 200, 176, [b_(25.1)], **W) + [Mots('JUSQU’AU 31 JANVIER', b_(28.8), b_(30.9), 1745, 66, POP, *CP, 2, .008, .6)] + fin(b_(31), 'L’ESSENCE DE LA NOUVELLE ANNÉE', 130, cg=CP, t=142) + bloc(None, ('−40 %',), b_(33.6), 99, 1440, 210, [b_(33.6)], pol='jost-800-normal', **W) + [Mots('JUSQU’AU 31 JANVIER', b_(34.2), 99, 1690, 62, POP, *CP, 2, .008, .6), Mots('Gains non garantis', b_(33.6), 99, 1806, 30, POP, BLANC, BLANC, 0, .002, 0)]
    CHOCS = {1: .7, 3: .5, 6: .7, 9: .4, 15: .5, 19: .6, 21: .6, 23: .6, 25: .6, 27: 1.1, 31: .8, 33.6: .5}; VOILE = [(-1, 99, 'haut', .42), (b_(31), 99, 'bas', .70)]
if FILM == 'boule':
    POP = GRA = 'baloo2-800'; CB = (BLANC, (196, 240, 255)); W = dict(cg=CB, cp=(255, 206, 150), pas=1.02)
    TX += bloc('TU DORS', ('et tes vidéos', 'tournent'), -.5, b_(5.9), 120, 148, [-.5, b_(2.8)], 66, **W) + bloc('DES CHAÎNES GAGNENT', ('des milliers', 'd’euros par mois'), b_(6), b_(12.9), 130, 128, [b_(9), b_(10.3)], 58, **W)
    TX += bloc('ET TU N’AS MÊME PAS', ('à les monter',), b_(13), b_(17.4), 150, 158, [b_(14.8)], 62, **W)
    for n, z, p_, w in ((17.6, 20.9, 'CLAP TROUVE', 'l’histoire'), (21, 23.8, 'IL FAIT', 'la voix'), (23.9, 27.8, 'IL ASSEMBLE', 'les images')): TX += bloc(p_, (w,), b_(n), b_(z), 150, 186, [b_(n + .9)], 66, **W)
    TX += bloc('TOUT LE MOIS', ('de janvier',), b_(28), b_(35.9), 150, 186, [b_(29)], 66, **W) + [Mots('JUSQU’AU 31 JANVIER', b_(32.5), b_(35.9), 1560, 74, POP, *CB, 1, .008, .6)] + bloc('DEMAIN MATIN', ('une vidéo', 'peut t’attendre'), b_(36.1), b_(42.9), 120, 138, [b_(38.6), b_(40.2)], 64, **W)
    TX += fin(b_(43), 'LE LOGICIEL QUI FAIT TES VIDÉOS', 150, cg=CB, t=150) + bloc(None, ('−40 %',), b_(44), 99, 1370, 260, [b_(44)], **W) + [Mots('JUSQU’AU 31 JANVIER', b_(44.8), 99, 1664, 66, POP, *CB, 1, .008, .6), Mots('Gains non garantis', b_(44), 99, 1800, 32, POP, BLANC, BLANC, 0, .002, 0)]
    CHOCS = {0: .3, 6: 1., 9: .8, 16: .4, 18: .6, 21: .6, 24: .6, 31: 1.2, 36: .4, 38.6: .7, 43: .7, 44: .5}; VOILE = [(-1, 99, 'haut', .45), (b_(43), 99, 'bas', .75)]
GR = m.GR; HAUT = (1 - np.clip(r / .30, 0, 1)) ** .8; BAS = np.clip((r - .70) / .28, 0, 1) ** .9
def image(d, i):
    t = i / IPS; im = cv2.imread(f'{d}/{i:04d}.jpg')[..., ::-1]; h, w = im.shape[:2]; c = max((v * np.exp(-9 * (t - b_(n))) for n, v in CHOCS.items() if t >= b_(n) - 1e-6), default=0); k = L / w * (1 + .05 * c); im = cv2.warpAffine(im, np.array([[k, 0, (L - w * k) / 2], [0, k, (H - h * k) / 2]], np.float32), (L, H), flags=cv2.INTER_CUBIC if k > 1.02 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    im += NET * (im - cv2.GaussianBlur(im, (0, 0), 1.5)); im *= 1 + .20 * c
    for a, z, ou, f in VOILE:
        p = min(k01(t, a - .1, a + .1), 1 - k01(t, z - .1, z + .1))
        if p > 0: im *= 1 - f * p * (HAUT if ou == 'haut' else BAS)
    im += GR[i % 5]
    for q in TX: q.pose(im, t)
    return np.clip(im, 0, 255).astype(np.uint8)
NET = .45
if __name__ == '__main__':
    d, bande, *r_ = sys.argv[2:]
    if len(r_) == 2: R = [image(d, round(float(x) * IPS)) for x in r_[0].split(',')]; n = min(8, len(R)); w = 1980 // n; R = [cv2.resize(x, (w, w * H // L), interpolation=cv2.INTER_AREA) for x in R]; R += [R[0] * 0] * (-len(R) % n); cv2.imwrite(r_[1], np.vstack([np.hstack(R[k:k + n]) for k in range(0, len(R), n)])[..., ::-1]); sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{H}', '-r', str(IPS), '-i', '-', '-i', bande, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '14M', '-bufsize', '24M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', r_[0]], stdin=subprocess.PIPE)
    for i in range(N): ff.stdin.write(image(d, i).tobytes())
    ff.stdin.close(); ff.wait(); print('fait', r_[0], N, 'images')
