"""Les vidéos UGC tournées sur de vraies images : l'écran de Clap est posé dans un vrai plan filmé (libre de droits), suivi image par image.
  python3 -B reel.py <chat|feu|tele|quiz|bougie> <plan.json> <dossier des plans filmés> <écrans de Clap> <textes> <vidéos de Clap> <sortie.mp4> [--de n --a n] [--images s,s,…]"""
import functools, json, pathlib, subprocess, sys
import cv2
import numpy as np
L, H, FPS = 1080, 1920, 30; RNG = np.random.default_rng(3); GRAIN = [cv2.GaussianBlur(RNG.normal(0, 1, (H // 2, L // 2, 1)).astype(np.float32), (0, 0), .7) for _ in range(8)]
doux = lambda k: (lambda k: k * k * (3 - 2 * k))(min(1.0, max(0.0, k)))
def entre(t, cles):
    """une valeur qui glisse d'une clé à l'autre : [(instant, valeur), …]"""
    if t <= cles[0][0]: return cles[0][1]
    for (a, u), (b, v) in zip(cles, cles[1:]):
        if t <= b: return u + (v - u) * doux((t - a) / (b - a))
    return cles[-1][1]
class Plan:
    """un plan filmé, lu image par image (une image filmée = une image de la vidéo : le mouvement reste parfaitement fluide)"""
    def __init__(s, fichier): s.c = cv2.VideoCapture(str(fichier)); s.k = -1; s.im = None; s.n = int(s.c.get(cv2.CAP_PROP_FRAME_COUNT)); s.fps = s.c.get(cv2.CAP_PROP_FPS)
    def __call__(s, k):
        k = int(max(0, k))
        if k < s.k or k > s.k + 60: s.c.set(cv2.CAP_PROP_POS_FRAMES, k); s.k = k - 1
        while s.k < k:
            ok, im = s.c.read(); s.k += 1
            if ok: s.im = im
        return s.im
def cadre(cx, cy, h, t=0.0, graine=0, force=1.0, roul=0.0, taille=(1920, 1080)):
    """le recadrage vertical : on garde « h » pixels de haut autour de (cx, cy), tenu à la main ; ne sort jamais de l'image filmée"""
    q = lambda *f: sum(a * np.sin(2 * np.pi * v * t + graine * 1.7 + p) for v, a, p in f); s = H / h; m = force * h / 1080
    dx = m * q((.23, 3.4, 0), (.61, 1.7, 2.1), (1.37, .8, 4.4), (2.9, .28, 1.3)); dy = m * q((.19, 3.0, 1.2), (.53, 1.9, 3.7), (1.61, .8, .6), (3.3, .28, 5.0)); r = np.deg2rad(roul + force * q((.27, .16, 2.2), (.9, .07, 4.0)))
    b = h / 2 + abs(np.sin(r)) * h * .3; w = h * L / H / 2 + abs(np.sin(r)) * h * .5; W_, H_ = taille; cx = min(max(cx + dx, w), W_ - w); cy = min(max(cy + dy, b), H_ - b) if b * 2 < H_ else H_ / 2
    c, n = np.cos(r) * s, np.sin(r) * s; return np.array([[c, -n, L / 2 - c * cx + n * cy], [n, c, H / 2 - n * cx - c * cy], [0, 0, 1.]])
def agrandir(F, T): s = np.hypot(T[0, 0], T[1, 0]); return cv2.warpAffine(F, T[:2], (L, H), flags=cv2.INTER_CUBIC if s > .7 else cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)
COINS = lambda w, h: np.float32([[0, 0], [w, 0], [w, h], [0, h]])
def pose(F, T, Q, S, gain=(.96, .90, .87), noir=(9, 7, 7), flou=.9, cache=None, plus=None, rond=0, expo=1.0):
    """pose l'écran S dans le quadrilatère Q du plan (déjà recadré par T) ; cache : ce qui passe devant, plus : ce qui s'ajoute devant (moustaches, flammes, reflets)"""
    lq = np.hypot(*(T[:2, :2] @ (Q[1] - Q[0]))); w = int(round(min(S.shape[1], max(64, lq)))); h = int(round(S.shape[0] * w / S.shape[1])); S = cv2.resize(S, (w, h), interpolation=cv2.INTER_AREA) if w < S.shape[1] else S; h, w = S.shape[:2]
    P = cv2.perspectiveTransform(np.float32(Q)[None], T)[0]; G = cv2.getPerspectiveTransform(COINS(w, h), P.astype(np.float32)); M = np.full((h, w), 255, np.uint8)
    if rond: M[:] = 0; r = int(rond * w); cv2.rectangle(M, (r, 0), (w - r, h), 255, -1); cv2.rectangle(M, (0, r), (w, h - r), 255, -1); [cv2.circle(M, (x, y), r, 255, -1, cv2.LINE_AA) for x in (r, w - r - 1) for y in (r, h - r - 1)]
    x = cv2.warpPerspective(S, G, (L, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); a = cv2.warpPerspective(cv2.copyMakeBorder(M, 2, 2, 2, 2, cv2.BORDER_CONSTANT), G @ np.array([[1, 0, -2], [0, 1, -2], [0, 0, 1.]]), (L, H), flags=cv2.INTER_LINEAR).astype(np.float32)[..., None] / 255
    if flou: x = cv2.GaussianBlur(x, (0, 0), flou); a = cv2.GaussianBlur(a, (0, 0), max(.6, flou * .8))[..., None]
    x = x * np.float32(gain) * expo + np.float32(noir)
    if cache is not None: a = a * (1 - agrandir(cache, T)[..., None])
    R = F.astype(np.float32) * (1 - a) + x * a
    if plus is not None: w = agrandir(plus, T)[..., None] * a; R = R * (1 - w) + np.float32((236, 240, 242)) * w   # les moustaches, claires, par-dessus
    return R
def pellicule(F, i, net=.5, grain=2.2):
    """le petit coup de netteté et le grain d'un téléphone : ils unifient le plan filmé et l'écran posé"""
    F = F.astype(np.float32); F = F + net * (F - cv2.GaussianBlur(F, (0, 0), 1.7)); g = F.mean(2, keepdims=True); return np.clip(F + cv2.resize(np.roll(GRAIN[i % 8], (i * 37) % 211, 1), (L, H), interpolation=cv2.INTER_LINEAR)[..., None] * grain * (1.2 - g / 255 * .6), 0, 255).astype(np.uint8)
# ---------- le chat : le détourage de l'ordinateur donne la forme, le bleu du ciel affiché donne les poils et les moustaches ----------
class Chat:
    def __init__(s, D): s.D = D; s.P = Plan(D / 'v/28282.mp4'); s.S = [np.load(D / f't-chat{x}.npz') for x in 'ABD']; s.V = cv2.VideoCapture(str(D / 'v/28282.mp4')); s.fixe = None; s.oi = None; s.f_ = {}; s.deb = round(float(s.S[2]['a']) * 25) + 2
    def lire(s, k): s.V.set(cv2.CAP_PROP_POS_FRAMES, k); return s.V.read()[1]
    def coins(s, k):
        for z in s.S:
            d = round(float(z['a']) * 25)
            if d <= k < d + len(z['Q']): return z['Q'][k - d]
        raise SystemExit(f'image {k} non suivie')
    def devant(s, F, k, Q):
        """(cache, moustaches) : ce qui, du chat, passe devant l'écran"""
        A = next(m for m in (cv2.imread(str(f), 0) for f in (s.D / f'm/{e:05d}.png' for d in range(60) for e in (k - d, k + d)) if f.exists()) if m is not None)   # hors de l'écran, le contour d'une image voisine suffit
        G = cv2.getPerspectiveTransform(np.float32([[0, 0], [1, 0], [1, 1], [0, 1]]), np.float32(Q)); poly = lambda *p: np.int32(cv2.perspectiveTransform(np.float32(p)[None], G)[0]); Z = np.zeros(A.shape, np.uint8); cv2.fillConvexPoly(Z, poly([0, 0], [1, 0], [1, 1], [0, 1]), 1); V = np.zeros_like(Z); cv2.fillConvexPoly(V, poly([0, .093], [.985, .093], [.985, .935], [0, .935]), 1)
        I = F.astype(np.int16); br = cv2.GaussianBlur((I[..., 0] - I[..., 2]).astype(np.float32), (0, 0), .8); lum = I.max(2)
        X = cv2.warpPerspective(F, cv2.getPerspectiveTransform(np.float32(Q), np.float32([[0, 0], [960, 0], [960, 540], [0, 540]])), (960, 540)).astype(np.int16); X = X[..., 0] - X[..., 2] < 62; xs = np.arange(500, 936, 6); ys = np.array([150 + int(np.argmax(X[150:330, x])) for x in xs]); c_ = np.polyfit(xs, ys, 1); d_ = np.abs(np.polyval(c_, xs) - ys); c_ = np.polyfit(xs[d_ <= np.median(d_) + 2], ys[d_ <= np.median(d_) + 2], 1); yc = lambda x, e: (np.polyval(c_, x) + e) / 540
        fil = np.zeros_like(Z); cv2.fillConvexPoly(fil, poly([-.01, yc(-10, -6)], [1, yc(960, -6)], [1, yc(960, 40)], [-.01, yc(-10, 46)]), 1)   # le câble où se tenait le vrai oiseau : une droite, mesurée sur chaque image
        # dans l'écran, tout ce qui n'est pas bleu est le chat, le câble ou le vrai oiseau ; hors de l'écran, le contour calculé suffit
        Kf = ((V > 0) & (br < 34)).astype(np.uint8); Ko = cv2.morphologyEx(Kf, cv2.MORPH_OPEN, np.ones((47, 9), np.uint8)); oi = s.separe(F, k, Q); Kr = Kf * (1 - fil) * (1 - oi) * cv2.dilate(Ko, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71))); large = np.where(V > 0, Kr, (A > 128).astype(np.uint8)); Kr = np.maximum(Kr, cv2.morphologyEx(large, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (81, 81))) * fil * Kf); hb = np.zeros_like(Z); cv2.fillConvexPoly(hb, poly([0, 0], [1, 0], [1, .093], [0, .093]), 1); Kh = cv2.morphologyEx(((hb > 0) & (lum < 150) & (br < 34)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); N = np.where(V > 0, Kr, np.where(hb > 0, Kh, (A > 128).astype(np.uint8))).astype(np.uint8); face = ((V > 0) | (hb > 0)) & (N > 0); A = np.where((V > 0) | (hb > 0), N * 255, A).astype(np.uint8)
        N = cv2.morphologyEx(N, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))); n, lab, st, _ = cv2.connectedComponentsWithStats(N); g = 1 + int(np.argmax([st[j, 4] * (st[j, 0] < Q[0][0] - 20) for j in range(1, n)])); ec = V + hb > 0; plus_ = [j for j in range(1, n) if j != g and st[j, 4] > 1500 and st[j, 0] < Q[0][0] + .42 * (Q[1][0] - Q[0][0]) and ec[lab == j].mean() > .6]; lab[np.isin(lab, plus_)] = g; C = (lab == g).astype(np.uint8); C = np.maximum(C, cv2.morphologyEx(C, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))) * ((A > 90) | face).astype(np.uint8)); n2, l2, s2, _ = cv2.connectedComponentsWithStats(1 - C); C[np.isin(l2, [j for j in range(1, n2) if s2[j, 4] < 1800])] = 1; fil = fil * (cv2.morphologyEx(C, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)) == 0)   # sans trou
        pres = cv2.dilate(C, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))); autre = cv2.dilate((((lab > 0) & (lab != g) | (oi > 0)) & (V > 0)).astype(np.uint8), np.ones((9, 9), np.uint8))   # près du chat, sans l'oiseau
        cle = np.clip(1 - (br - 22) / 62, 0, 1); Af = cv2.dilate(np.maximum(A, cv2.dilate(C * face.astype(np.uint8), np.ones((5, 5), np.uint8)) * 255), np.ones((3, 3), np.uint8)).astype(np.float32) / 255; a = np.where(V > 0, cle * pres * (1 - fil) * np.clip((Af - .10) / .25, 0, 1), np.clip((A / 255. - .5) / .35, 0, 1) * pres); coeur = cv2.erode(C, np.ones((7, 7), np.uint8)); a = np.maximum(a * (1 - autre * (1 - C)), coeur).astype(np.float32); a = cv2.GaussianBlur(a, (0, 0), .7)
        ciel = ((br > 95) & (V > 0)).astype(np.float32); f = 9; pt = lambda x: cv2.GaussianBlur(cv2.resize(x, None, fx=1 / f, fy=1 / f, interpolation=cv2.INTER_AREA), (0, 0), 6); fond = pt(F.astype(np.float32) * ciel[..., None]) / (pt(ciel)[..., None] + 1e-3); fond = cv2.resize(fond, (F.shape[1], F.shape[0]))
        bas = np.zeros_like(Z); cv2.fillConvexPoly(bas, poly([-.05, .80], [1.05, .80], [1.05, 1.02], [-.05, 1.02]), 1); coin = np.zeros_like(Z); cv2.fillConvexPoly(coin, poly([-.06, .74], [1.05, .74], [1.05, 1.05], [-.06, 1.05]), 1); gros = cv2.dilate(cv2.erode(C * (cv2.GaussianBlur(lum.astype(np.float32), (0, 0), 2) > 48).astype(np.uint8), np.ones((15, 15), np.uint8)), np.ones((17, 17), np.uint8)) | cv2.morphologyEx(C, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (45, 45))) * (1 - coin); clair = C * (cv2.GaussianBlur(lum.astype(np.float32), (0, 0), 2) > 48).astype(np.uint8); gros = np.where(coin > 0, cv2.dilate(cv2.morphologyEx(clair, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))), np.ones((9, 9), np.uint8)), gros); a = np.where((bas > 0) & (gros == 0), 0, a)   # la barre du bas de l'écran n'est pas le chat
        haut = np.zeros_like(Z); cv2.fillConvexPoly(haut, poly([-.02, -.02], [1.02, -.02], [1.02, .10], [-.02, .10]), 1); a = np.where(haut > 0, a * np.clip((190 - lum) / 45, 0, 1), a); a = np.clip((cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.1) - .22) / .62, 0, 1)
        bw = np.zeros_like(Z); cv2.fillConvexPoly(bw, poly([0.02, .44], [.98, .44], [.98, .90], [.02, .90]), 1)   # les moustaches sont au bas de la tête
        d = F.astype(np.float32)[..., 2] - fond[..., 2] - 9; zone = cv2.dilate(C, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (141, 141))) * (br > 62) * (V > 0) * bw
        if s.fixe is not None: d = d - cv2.dilate(cv2.warpPerspective(s.fixe, G @ np.diag([1 / 960, 1 / 540, 1.]), (F.shape[1], F.shape[0])), np.ones((3, 3), np.uint8)) * 1.6   # ce qui ne bouge jamais dans l'écran (des traits de la page) n'est pas une moustache
        m = np.clip(d / (235 - np.minimum(fond[..., 2], 200)), 0, 1) * zone * (1 - autre) * (1 - cv2.dilate((a > .05).astype(np.uint8), np.ones((9, 9), np.uint8)))
        coeur2 = cv2.erode(C, np.ones((11, 11), np.uint8)).astype(np.float32); J = F.astype(np.float32); fl = lambda x, g: cv2.GaussianBlur(x, (0, 0), g); ext = fl(J * coeur2[..., None], 7) / (fl(coeur2, 7)[..., None] + 1e-4); w = 1 - (np.clip((br + 4) / 26, 0, 1) * (1 - np.minimum(fl(coeur2, 1.5) * 1.02, 1)) * np.maximum(V, haut))[..., None]; ok = np.minimum(fl(coeur2, 7) * 60, 1)[..., None]; J = J * w + (ext * ok + J * (1 - ok)) * (1 - w)   # la couleur du bord vient des poils, jamais de l'écran
        return J, a, np.clip(m * 1.15, 0, .85)
    def separe(s, F, k, Q):
        """le vrai oiseau touche parfois l'oreille : sa silhouette vient de l'image la plus proche où il est seul (oiseaux.npz)"""
        if s.oi is None: Z = np.load(s.D / 'oiseaux.npz'); s.oi = (Z['k'], Z['m'])
        ks, m = s.oi
        if 1187 <= k < 1336:   # le chat ne bouge pas : son profil a été relevé une fois, tout ce qui est à droite est l'oiseau
            B = np.ones((540, 960), np.uint8); cv2.fillPoly(B, [np.int32([[0, 0], [302, 0], [272, 20], [251, 45], [236, 65], [223, 85], [215, 105], [214, 140], [209, 165], [196, 185], [176, 208], [150, 229], [128, 242], [60, 275], [60, 540], [0, 540]])], 0); return cv2.warpPerspective(B, cv2.getPerspectiveTransform(np.float32([[0, 0], [960, 0], [960, 540], [0, 540]]), np.float32(Q)), (F.shape[1], F.shape[0]), flags=cv2.INTER_NEAREST)
        n = int(np.abs(ks - k).argmin())
        if abs(int(ks[n]) - k) > 70: return np.zeros(F.shape[:2], np.uint8)
        B = np.unpackbits(m[n], axis=1)[:, :960]
        B = cv2.dilate(B, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))); return cv2.warpPerspective(B, cv2.getPerspectiveTransform(np.float32([[0, 0], [960, 0], [960, 540], [0, 540]]), np.float32(Q)), (F.shape[1], F.shape[0]), flags=cv2.INTER_NEAREST)
    def figer(s, ks):
        """les traits fixes de la page affichée au tournage, vus sur plusieurs images : ils ne passent pas pour des moustaches"""
        if ks in s.f_: s.fixe = s.f_[ks]; return
        L_ = []
        for k in range(*ks):
            Q = s.coins(k); G = cv2.getPerspectiveTransform(np.float32(Q), np.float32([[0, 0], [960, 0], [960, 540], [0, 540]])); X = cv2.warpPerspective(s.lire(k), G, (960, 540)).astype(np.float32)[..., 2]; L_.append(X - cv2.medianBlur(X.astype(np.uint8), 31).astype(np.float32) - 6)
        s.fixe = s.f_[ks] = np.clip(np.median(np.stack(L_), 0), 0, 120).astype(np.float32)
# ---------- les textes, comme dans l'appli ----------
class Textes:
    def __init__(s, R, dossier, Y, defaut=1330): s.P = R['phrases']; s.D = dossier; s.Y = Y; s.d = defaut; s.R = R
    @functools.lru_cache(48)
    def img(s, n): T = cv2.imread(f'{s.D}/{n}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); q = np.flatnonzero(T[..., 3].any(1)); return T[q[0]:q[-1] + 1]
    def colle(s, F, n, y, e=1.0):
        T = s.img(n)
        if abs(e - 1) > .004: h, w = T.shape[:2]; T = cv2.warpAffine(T, np.float32([[e, 0, w / 2 * (1 - e)], [0, e, h / 2 * (1 - e)]]), (w, h), flags=cv2.INTER_LINEAR)
        y = int(y - T.shape[0] / 2); a = T[..., 3:] / 255; F[y:y + T.shape[0]] = np.clip(F[y:y + T.shape[0]] * (1 - a) + T[..., :3] * a + .5, 0, 255).astype(np.uint8)
    def __call__(s, F, t):
        for k, p in enumerate(s.P):
            G = p['groupes']; suite = s.P[k + 1]['debut'] if k + 1 < len(s.P) else 99
            for j, q in enumerate(G):
                z = G[j + 1]['debut'] - .03 if j + 1 < len(G) else min(p['fin'] + .22, suite - .03)
                if q['debut'] - (.03 if k + j else 1) <= t < z: u = min(1, (t - q['debut'] + .05) / .13) if k + j else 1; s.colle(F, f'{k}-{j}', s.Y.get((k, j), s.Y.get(k, s.d)), .86 + .14 * (1 - (1 - u) ** 3))
    def etiquette(s, F, t, n, a, z, y): 
        if a <= t < z: u = min(1, (t - a) / .16); s.colle(F, n, y, .8 + .2 * (1 - (1 - u) ** 3))
# ---------- les vidéos ----------
@functools.lru_cache(24)
def ecran(f, zone=None):
    I = cv2.imread(str(f)); assert I is not None, f
    if zone: x, y, w = zone; h = round(w * 9 / 16); I = I[y:y + h, max(x, 0):x + w]; I = cv2.copyMakeBorder(I, 0, 0, max(-x, 0), 0, cv2.BORDER_REPLICATE)
    return I
class Video:
    def __init__(s, A): s.R = json.load(open(A[2])); s.P = s.R['phrases']; s.D = pathlib.Path(A[3]); s.E = pathlib.Path(A[4]); s.vids = pathlib.Path(A[6]); s.N = round(s.R['duree'] * FPS); s.T = Textes(s.R, A[5], s.Y); s.prepare()
    def g(s, k, j=0): return s.P[k]['groupes'][j]['debut']
    def trame(s, i): t = i / FPS; F = np.ascontiguousarray(pellicule(s.image(t, i), i)); s.T(F, t); s.plus(F, t); return F
    def plus(s, F, t): pass
class VideoChat(Video):
    """le chat qui guette le pigeon en dessin animé"""
    Y = {k: 1450 for k in range(6)}
    def prepare(s):
        s.c = Chat(s.D); s.pig = Plan(s.D / 'oiseau-bande.mp4'); g = s.g; e = s.E
        s.plans = [(0, 905), (s.P[1]['debut'] - .08, 1239), (s.P[2]['debut'] - .08, 860), (s.P[3]['debut'] - .06, 806), (g(3, 3) - .12, 315), (s.P[4]['debut'] - .06, 970), (g(4, 1) - .10, 890), (s.P[5]['debut'] - .08, 1019)]   # le dernier plan est joué à l'envers : le chat n'a pas bougé d'un poil
        B = (0, 760, 1400); s.ec = [(g(3, 3) - .12, e / 'p-idee-3.jpg', B), (g(3, 4) - .06, e / 'p-voix-2.jpg', (300, 760, 1400)), (g(3, 5) - .06, e / 'p-monter-2.jpg', (650, 760, 1400)), (g(3, 6) - .06, e / 'p-monter-2.jpg', (650, 760, 1400)), (g(4, 0) - .1, None, None), (g(4, 1) - .1, e / 'c-styles-0.jpg', (40, 610, 1330)), *[(g(4, 1) + .25 + .22 * n, e / f'c-styles-{n + 1}.jpg', (40, 610, 1330)) for n in range(3)], (g(4, 2) - .06, e / 'c-themes-0.jpg', (900, 880, 1180)), *[(g(4, 2) + .30 + .22 * n, e / f'c-themes-{n + 1}.jpg', (900, 880, 1180)) for n in range(3)], (g(4, 3) - .06, None, None)]
    def image(s, t, i):
        n = max(j for j, p in enumerate(s.plans) if t >= p[0]); a, k0 = s.plans[n]; d = round((t - a) * FPS); k = k0 + d * (-1 if n == 7 else 1) + (7 if n == 3 and d > 34 else 0); u = t - a; s.c.figer((305, 598, 24) if k < 610 else (765, 1000, 19) if k < 1010 else (s.c.deb, 1345, 11)); F = s.c.P(k).copy(); Q = s.c.coins(k); J, m, plus = s.c.devant(F, k, Q); q = lambda x, y: Q[0] * (1 - x) * (1 - y) + Q[1] * x * (1 - y) + Q[2] * x * y + Q[3] * (1 - x) * y
        w = Q[1][0] - Q[0][0]; x = {0: entre(u, [(0, .22), (3, .26)]), 1: .20, 2: entre(u, [(0, .17), (.9, .19)]), 3: .13, 4: .19, 5: .20, 6: .27, 7: entre(u, [(0, .02), (3.4, .16)])}[n]; h = {0: 1080, 1: entre(u, [(0, 900), (3.4, 800)]), 2: entre(u, [(0, 1080), (1.0, 900), (2.4, 860)]), 3: 1040, 4: 1040, 5: 1000, 6: 1040, 7: entre(u, [(0, 1080), (3.4, 960)])}[n]; p = q(x, .48)
        T = cadre(p[0], p[1] + .02 * h, h, t, n, .35); v = {0: 1.25, 1: 2.3, 2: 1.75, 3: .7, 4: 1.0, 5: 1.9, 6: .6, 7: 1.3}[n] + u; G = s.pig(round(30 * (v if v < 3.85 else 2.55 + abs((v - 3.85 + 1.3) % 2.6 - 1.3)))); z = [e for e in s.ec if t >= e[0]]
        if z and z[-1][1] is not None: G = ecran(z[-1][1], z[-1][2])
        Q2 = Q.copy(); Q2[2] += (Q[2] - Q[1]) * .012; Q2[3] += (Q[3] - Q[0]) * .012; Q2[0] -= (Q[3] - Q[0]) * .008; Q2[1] -= (Q[2] - Q[1]) * .008; return pose(agrandir(J, T), T, Q2, G, cache=m, plus=plus, flou=1.5)
    def plus(s, F, t): s.T.etiquette(F, t, 'lien', s.g(4, 0) + .3, s.P[4]['fin'] + .15, 260)
class VideoTele(Video):
    """la vieille télé à 37 chaînes : l'image épouse le verre bombé, la lumière de la télé prend la couleur de l'image"""
    Y = {k: 330 for k in range(9)}; COIN = np.float32([[1498, 825], [2413, 715], [2527, 1491], [1585, 1585]]); BL = (1330, 120, 2760, 2160)
    def prepare(s):
        s.f = Plan(s.D / 'v/29483.mp4'); x0, y0, x1, y1 = s.BL; M = (cv2.imread(str(s.D / 'tele-masque.png'), 0) > 0).astype(np.uint8); ct = max(cv2.findContours(M, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[:, 0].astype(np.float32); G = cv2.getPerspectiveTransform(s.COIN, np.float32([[0, 0], [1, 0], [1, 1], [0, 1]])); u, v = cv2.perspectiveTransform(ct[None], G)[0].T
        f = lambda sel, x, y: np.polyfit(x[sel], y[sel], 4); mil = lambda x: (x > .04) & (x < .96); h, b = f(mil(u) & (v < .12), u, v), f(mil(u) & (v > .88), u, v); g, d = f(mil(v) & (u < .12), v, u), f(mil(v) & (u > .88), v, u)
        X, Y = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32)); w = G[2, 0] * X + G[2, 1] * Y + G[2, 2]; U = (G[0, 0] * X + G[0, 1] * Y + G[0, 2]) / w; V = (G[1, 0] * X + G[1, 1] * Y + G[1, 2]) / w; c = np.clip; T, B, Lg, R_ = (np.polyval(q, c(z, 0, 1)) for q, z in ((h, U), (b, U), (g, V), (d, V)))
        s.U = ((U - Lg) / (R_ - Lg)).astype(np.float32); s.V = ((V - T) / (B - T)).astype(np.float32); bo = np.minimum(np.minimum(s.U, 1 - s.U) * 960, np.minimum(s.V, 1 - s.V) * 800); r = 30; ex, ey = np.maximum(r - np.minimum(s.U, 1 - s.U) * 960, 0), np.maximum(r - np.minimum(s.V, 1 - s.V) * 800, 0); s.A = c(np.minimum(bo, r - np.hypot(ex, ey)) / 5 + .5, 0, 1).astype(np.float32)[..., None]; s.A = cv2.GaussianBlur(s.A, (0, 0), 1.6)[..., None]
        dist = cv2.distanceTransform((s.A[..., 0] < .5).astype(np.uint8), cv2.DIST_L2, 5); s.tour = (np.exp(-dist / 55) * (dist > 0))[..., None].astype(np.float32); s.ombre = (.80 + .20 * c(bo / 90, 0, 1)).astype(np.float32)[..., None]
        g = s.g; s.ch = [(-1, None), (s.P[1]['debut'] - .16, ('v-duel.mp4', 0, 130, 1)), (s.P[2]['debut'] - .16, ('v-objets.mp4', 0, 338, 2)), (s.P[3]['debut'] - .16, ('v-etsi.mp4', 0, 230, 3)), (s.P[4]['debut'] - .16, ('v-sms.mp4', 7.2, 330, 4)), (s.P[5]['debut'] - .16, 'grille'), (g(6, 0) - .10, ('v-quiz.mp4', 0, 60, None)), (g(6, 1) - .08, 'styles'), (g(6, 2) - .08, 'themes'), (g(6, 3) - .08, ('v-course.mp4', 6, 300, None)), (s.P[7]['debut'] - .16, 'zap')]; s.v = {}
        s.zap = ['v-peur.mp4', 'v-carte.mp4', 'v-decoupe.mp4', 'v-emojis.mp4', 'v-descente.mp4', 'v-pixels.mp4', 'v-dessin.mp4', 'v-top.mp4']
    def film(s, f, t, y):
        if f not in s.v: s.v[f] = Plan(s.vids / f)
        return s.v[f](round(t * 30))[y:y + 600]
    def neige(s, i): r = np.random.default_rng(i); n = cv2.resize(r.integers(20, 235, (200, 240), dtype=np.uint8), (720, 600), interpolation=cv2.INTER_NEAREST); return np.repeat(np.roll(n, i * 31, 0)[..., None], 3, 2)
    def contenu(s, t, i):
        n = max(j for j, c in enumerate(s.ch) if t >= c[0]); a, c = s.ch[n]; u = t - a
        if c is None: return s.neige(i) if t < .10 else s.zapper(t - .10, i, .36)
        if u < .13: return s.neige(i)
        if c == 'zap': return s.zapper(u - .13, i, .42)
        if c == 'grille': im = cv2.imread(f'{s.E}/grille-tele.jpg') if 'gr' not in s.v else s.v['gr']; s.v['gr'] = im; y = int(min(1, u / 2.6) * (im.shape[0] - 600)); return im[y:y + 600]
        if c in ('styles', 'themes'): k = min(3, max(0, int((u - .22) / .24) + 1)); x, y, w = (40, 690, 1330) if c == 'styles' else (800, 880, 1180); I = cv2.imread(f'{s.E}/c-{c}-{k}.jpg')[y:y + round(w / 1.2), x:x + w]; return cv2.resize(I, (720, 600), interpolation=cv2.INTER_AREA)
        f, d, y, num = c; return s.numero(s.film(f, d + u, y).copy(), num, u)
    def zapper(s, u, i, pas): n = int(u / pas); return s.neige(i) if u - n * pas < .07 and n else s.film(s.zap[n % len(s.zap)], 1.2 + u, 300)
    def numero(s, I, n, u):
        if n: cv2.putText(I, str(n), (606, 556), cv2.FONT_HERSHEY_SIMPLEX, 3.4, (20, 30, 20), 22, cv2.LINE_AA); cv2.putText(I, str(n), (606, 556), cv2.FONT_HERSHEY_SIMPLEX, 3.4, (90, 255, 120), 11, cv2.LINE_AA)
        return I
    def image(s, t, i):
        x0, y0, x1, y1 = s.BL; F = s.f(i % 700).astype(np.float32); Z = F[y0:y1, x0:x1]; C = s.contenu(t, i).astype(np.float32); C = cv2.GaussianBlur(C, (0, 0), 1.0); C = C * (.93 + .07 * np.sin(np.arange(600) * 2 * np.pi / 4)[:, None, None]) + 10; C *= 1.10 - .07 * ((np.arange(600)[:, None, None] / 600 - i * .013) % 1 < .16); C = np.stack([np.roll(C[..., 0], -1, 1), C[..., 1], np.roll(C[..., 2], 1, 1)], 2)   # lignes, bande qui passe, couleurs un peu décalées
        X = cv2.remap(np.clip(C, 0, 262), s.U * 719, s.V * 599, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) * s.ombre; pt = cv2.resize(X * s.A, None, fx=.05, fy=.05, interpolation=cv2.INTER_AREA); lu = cv2.GaussianBlur(pt, (0, 0), 7); lu = cv2.resize(lu, (x1 - x0, y1 - y0)); m = C.reshape(-1, 3).mean(0); te = np.clip(m / (m.mean() + 1), .45, 1.6); g = Z.mean(2, keepdims=True); gris = np.clip(1 - (Z.max(2, keepdims=True) - Z.min(2, keepdims=True)) / (g + 20), 0, 1) * np.clip(g / 90, 0, 1)
        Z = Z * (1 - gris) + gris * (g * te * (.45 + .55 * m.mean() / 130)); near = lu / (lu.mean(2, keepdims=True) + 6); Z = Z * (1 - s.tour * .9) + s.tour * .9 * (Z.mean(2, keepdims=True) * near * np.clip(lu.mean(2, keepdims=True) / 60, .35, 1.1)); Z = Z * (1 - s.A) + X * s.A + lu * .10 * (1 - s.A); F[y0:y1, x0:x1] = np.clip(Z, 0, 255)
        n = len([1 for c in s.ch if t >= c[0]]) - 1; c = s.COIN.mean(0); h = 2160 if n == 0 else entre(t, [(0, 2160), (s.P[1]['debut'], 2130), (s.P[4]['fin'], 2010), (s.P[7]['debut'], 1990), (s.N / FPS, 2150)]); T = cadre(c[0] + entre(t, [(0, 40), (4, 6)]), c[1] - 30, h, t, 3, .9, 0, (3840, 2160)); return agrandir(F, T)
    def plus(s, F, t): s.T.etiquette(F, t, 'lien', s.g(6, 0) + .3, s.P[6]['fin'] + .15, 1560)
def etendre(F, haut, bas):
    """prolonge un fond uni (mur, table, noir) au-dessus et au-dessous du plan, pour le tenir debout sans couper l'objet"""
    def bande(r, n):
        l = r.astype(np.float32).mean(0)[None]; f = [l] + [cv2.GaussianBlur(l, (0, 0), s) for s in (12, 40, 110, 220)]; q = np.linspace(0, 1, n)[:, None, None] ** .6 * 4; k = np.minimum(q.astype(int), 3); u = q - k; A = np.concatenate(f)[:, None]; return (A[k[:, 0, 0], 0] * (1 - u[:, 0]) [:, None] + A[k[:, 0, 0] + 1, 0] * u[:, 0][:, None]) if n else l[:0]
    F = F.astype(np.float32).copy(); F[:4] = F[4]; F[-4:] = F[-5]; A, B = bande(F[4:18], haut), bande(F[-18:-4], bas); m = 90; w = (.5 - .5 * np.cos(np.linspace(0, np.pi, m)))[:, None, None].astype(np.float32)
    if haut: F[:m] = A[:1] * (1 - w) + F[:m] * w   # le raccord se fond sur quelques lignes : aucune couture
    if bas: F[-m:] = B[:1] * (1 - w[::-1]) + F[-m:] * w[::-1]
    return np.concatenate([A[::-1], F, B]).astype(np.float32)
aller = lambda k, n: n - 1 - abs((k % (2 * n - 2)) - (n - 1))   # aller et retour : un plan court dure autant qu'il faut
class Bureau:
    """le vrai ordinateur filmé dans un café (caméra à la main), la tasse devant l'écran"""
    def __init__(s, D):
        s.P = Plan(D / 'v/375460.mp4'); s.Q = np.load(D / 't-cafe.npz')['Q']; s.q = np.load(D / 't-tasse.npz')['Q']; s.n = min(len(s.Q), len(s.q), s.P.n or 999); s.m = cv2.imread(str(D / 'tasse.png'), 0).astype(np.float32) / 255; s.r = 90
        s.clair = None
    def __call__(s, k, S, T):
        k = aller(k, s.n); F = s.P(k); Q = s.Q[k].astype(np.float32); G = cv2.getPerspectiveTransform(s.q[s.r].astype(np.float32), s.q[k].astype(np.float32)); m = cv2.warpPerspective(s.m, G, (F.shape[1], F.shape[0])); return pose(agrandir(F, T(Q)), T(Q), Q, S, gain=(.82, .82, .82), noir=(20, 17, 16), cache=m, flou=.9)
class Table:
    """l'ordinateur posé sur une table (image/seconde 30) ; « nuit » : le soir, seul l'écran éclaire"""
    def __init__(s, D, nuit=False): s.P = Plan(D / 'v/29879.mp4'); s.Q = np.load(D / 't-table.npz')['Q']; s.nuit = nuit
    def __call__(s, k, S, T, haut=420):
        F = s.P(k).astype(np.float32); Q = s.Q[k].astype(np.float32).copy()
        if s.nuit: g = F.mean(2, keepdims=True); F = (g + (F - g) * .8) * np.float32((.30, .26, .27))
        F = etendre(F, haut, 0); Q[:, 1] += haut; t = T(Q); R = pose(agrandir(F, t), t, Q, S, gain=(.98, .95, .94), noir=(6, 5, 5), flou=.8)
        if s.nuit: p = np.zeros((192, 108, 3), np.float32); P = cv2.perspectiveTransform(Q[None], t)[0] / 10; cv2.fillConvexPoly(p, np.int32(P), S.reshape(-1, 3).mean(0).tolist()); lu = cv2.resize(cv2.GaussianBlur(p, (0, 0), 11), (L, H)); o = np.ones((H, L), np.uint8); cv2.fillConvexPoly(o, np.int32(P * 10), 0); o = cv2.GaussianBlur(o.astype(np.float32), (0, 0), 2)[..., None]; b = agrandir(etendre(s.P(k), haut, 0), t); R = R + o * lu / 255 * b * .42
        return R
class VideoFeu(Video):
    """l'ordinateur qui brûle après trois heures de montage, puis l'ordinateur avec Clap et le café"""
    Y = {0: 330, 1: 330, 2: 330, 3: 330, 4: 330, 5: 330}; ECR = np.float32([[591.2, 258.3], [1337.2, 262.2], [1365.5, 719.8], [570.5, 718.8]])
    def prepare(s):
        s.f = Plan(s.D / 'v/39931.mp4'); s.c = Plan(s.D / 'v/38057.mp4'); s.b = Bureau(s.D); s.t = Table(s.D); g = s.g; e = s.E; S_ = (40, 690, 1330); T_ = (800, 880, 1180)
        s.mon = [(0, 'montage-0')] + [(g(1, j) + .12, f'montage-{j + 1}') for j in range(5)]
        s.ec = [(0, e / 'i-avant.jpg', (0, 0, 2240)), (g(3, 0) - .1, e / 'c-styles-0.jpg', S_), *[(g(3, 0) + .30 + .2 * n, e / f'c-styles-{n + 1}.jpg', S_) for n in range(3)], (g(3, 1) - .1, e / 'c-themes-0.jpg', T_), *[(g(3, 1) + .30 + .2 * n, e / f'c-themes-{n + 1}.jpg', T_) for n in range(3)], *[(g(3, j) - .06, e / f'{n}.jpg', (x, 780, 1400)) for j, n, x in ((2, 'p-idee-1', 20), (3, 'p-idee-1', -170), (4, 'p-idee-3', -400), (5, 'p-voix-2', -130), (6, 'p-monter-2', 20))], (s.P[4]['debut'] - .1, e / 'p-fini.jpg', (0, 0, 2240))]
    def image(s, t, i):
        P = s.P
        if t < P[2]['debut'] - .06:
            F = s.f(i + 20).astype(np.float32); hb = 640; E = etendre(F, hb, hb); Q = s.ECR + np.float32([0, hb]); h = entre(t, [(0, 2230), (P[0]['fin'], 2080), (P[1]['debut'] + .2, 1700), (s.g(1, 4), 1560), (P[1]['fin'] + .2, 1900)]); T = cadre(968, hb + entre(t, [(0, 585), (P[1]['debut'], 575), (s.g(1, 4), 520)]), h, t, 1, .8, 0, (1920, E.shape[0])); S = cv2.imread(f"{s.E}/{[n for a, n in s.mon if t >= a][-1]}.png")
            G = agrandir(E, T); X = pose(np.zeros((H, L, 3)), T, Q, S, gain=(.86, .84, .84), noir=(0, 0, 0), flou=.9); return G + X * np.clip(1 - G / 210, 0, 1) ** 1.4 * (.94 + .06 * np.sin(i * 1.7))   # les vraies flammes restent devant l'écran
        S = [ecran(f, z) for a, f, z in s.ec if t >= a][-1]
        if P[4]['debut'] - .06 <= t < P[5]['debut'] - .06: u = t - P[4]['debut']; F = s.c(30 + i % 700); return agrandir(F, cadre(entre(u, [(0, 2560), (2.4, 2660)]), 1080, entre(u, [(0, 2160), (2.4, 1960)]), t, 5, 1.0, 0, (3840, 2160)))
        if s.g(3, 2) - .06 <= t < P[4]['debut']: u = t - s.g(3, 2); return s.t(20 + round(u * 30), S, lambda Q: cadre(*(Q.mean(0) + (-60 + 30 * u, 0)), entre(u, [(0, 1330), (4, 1180)]), t, 6, .8, 0, (1920, 1500)))
        a = P[2]['debut'] - .06; k = round((t - a) * FPS) if t < P[4]['debut'] else round((t - P[5]['debut']) * FPS) + 40; zo = entre(t, [(a, 1900), (s.g(3, 0), 1780), (s.g(3, 0) + .5, 1230), (P[4]['debut'], 1180)]) if t < P[4]['debut'] else entre(t, [(P[5]['debut'], 1700), (s.N / FPS, 1900)])
        return s.b(k, S, lambda Q: cadre(Q.mean(0)[0] + entre(zo, [(1230, 0), (1800, 60)]), Q.mean(0)[1] + entre(zo, [(1230, 20), (1900, 60)]), zo, t, 7, .35, 0, (1080, 1920)))
    def plus(s, F, t): s.T.etiquette(F, t, 'lien', s.g(5, 0) + .25, 99, 1480)
class VideoQuiz(Video):
    """le téléphone du pique-nique, qui joue un quiz de Clap calé sur la voix"""
    Y = {k: 1500 for k in range(9)}
    def prepare(s):
        c = Plan(s.D / 'v/88687.mp4'); s.F = np.median(np.stack([c(k) for k in range(60, 110, 5)]), 0).astype(np.float32); F = s.F; v = ((F[..., 1] - np.maximum(F[..., 0], F[..., 2])) > 45).astype(np.uint8); v[:, :720] = 0; v[:, 1190:] = 0; n, l, st, _ = cv2.connectedComponentsWithStats(v); v = (l == 1 + st[1:, 4].argmax()).astype(np.uint8); ct = max(cv2.findContours(v, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len); v[:] = 0; cv2.drawContours(v, [ct], -1, 1, -1); v = cv2.dilate(v, np.ones((3, 3), np.uint8)); hv = np.clip(F[..., 1] - np.maximum(F[..., 0], F[..., 2]), 0, 255) * cv2.GaussianBlur(cv2.dilate(v, np.ones((25, 25), np.uint8)).astype(np.float32), (0, 0), 3); F = F.copy(); F[..., 1] -= hv; s.M = cv2.GaussianBlur(v.astype(np.float32), (0, 0), .8); y, x = np.where(v); p = np.column_stack([x, y]); so = lambda q: p[np.argmax(p @ np.array(q))]
        bd = lambda ax, sens, a, b: (lambda q: np.polyfit(q[:, 1 - ax], q[:, ax], 1))(np.array([(lambda z: (z[ax], z[1 - ax]) if ax == 0 else (z[0], z[1]))((lambda w: (w, r) if ax == 0 else (r, w))((lambda idx: idx.max() if sens > 0 else idx.min())(np.flatnonzero(v[r] if ax == 0 else v[:, r])))) for r in range(a, b, 4)], float))
        x0, y0, x1, y1 = x.min(), y.min(), x.max(), y.max(); g = bd(0, -1, y0 + 90, y1 - 90); d = bd(0, 1, y0 + 90, y1 - 90); ba = bd(1, 1, x0 + 70, x1 - 70); ha = bd(1, -1, x0 + 40, x0 + 68); ha = np.array([ba[0], ha[0] * (x0 + 54) + ha[1] - ba[0] * (x0 + 54)])   # le haut est coupé par l'encoche : même pente que le bas
        co = lambda v_, h_: (lambda X: (X, h_[0] * X + h_[1]))((v_[0] * h_[1] + v_[1]) / (1 - v_[0] * h_[0])); s.Q = np.float32([co(g, ha), co(d, ha), co(d, ba), co(g, ba)]); print('écran du téléphone', s.Q.round(1).tolist()); m = cv2.medianBlur(np.minimum(F[..., 0], F[..., 2]).astype(np.uint8), 61).astype(np.float32); s.refl = np.clip(cv2.GaussianBlur(m, (0, 0), 14) - np.percentile(m[v > 0], 25), 0, 60) * v; s.nu = F.copy(); s.nu[v > 0] = 12
        g = s.g; s.v = {n: Plan(s.vids / f'v-{n}.mp4') for n in ('dessin', 'duel', 'course', 'vraifaux')}; s.v['quiz'] = Plan(s.D / 'quiztel.mp4')
        s.tps = [(0, .6), (s.P[1]['debut'], 1.7), (g(1, 4) + .5, 5.6), (g(2, 0) - .05, 6.0), (g(2, 1) - .05, 7.0), (g(2, 2) - .05, 8.0), (s.P[3]['debut'] - .06, 9.0), (s.P[3]['debut'] + 5.9, 14.96), (99, 14.96)]
    def image(s, t, i):
        g = s.g; T = np.zeros((2366, 1094, 3), np.uint8); f, u = 'quiz', float(np.interp(t, *zip(*s.tps)))
        for a, n, d in ((g(6, 1) - .08, 'dessin', 0.2), (g(6, 2) - .08, 'duel', .5), (g(6, 3) - .08, 'course', 5.), (g(6, 4) - .08, 'vraifaux', 1.), (s.P[7]['debut'] - .1, 'quiz', 13.5)):
            if t >= a: f, u = n, d + (t - a if n != 'quiz' else 0)
        I = s.v[f](round(u * 30)); T[210:210 + 1945] = cv2.resize(I, (1094, 1945), interpolation=cv2.INTER_LINEAR); cv2.putText(T, '12:42', (120, 122), cv2.FONT_HERSHEY_DUPLEX, 1.6, (255, 255, 255), 3, cv2.LINE_AA)
        c = s.Q.mean(0); h = entre(t, [(0, 1080), (g(1, 0), 1040), (g(2, 0), 960), (s.P[3]['debut'], 900), (s.P[4]['fin'], 1060), (s.P[5]['fin'], 1000), (s.N / FPS, 1080)]); K = cadre(c[0] + entre(t, [(0, 60), (2, 10)]), c[1] - 6, h, t, 9, 1.1, entre(t, [(0, -2.2), (6, -.6), (s.N / FPS, -1.6)])); G = agrandir(s.nu, K); lg = agrandir(np.dstack([s.refl] * 3), K); M = agrandir(s.M, K)[..., None]; X = pose(np.zeros((H, L, 3)), K, s.Q, T, gain=(.95, .95, .95), noir=(8, 7, 7), flou=.7); return G * (1 - M) + (X + lg * .35) * M
    def plus(s, F, t): s.T.etiquette(F, t, 'lien', s.g(5, 3) + .1, s.P[6]['fin'] + .2, 1660)
class VideoBougie(Video):
    """l'anniversaire de la chaîne jamais lancée"""
    Y = {0: 1490, 1: 1490, 2: 330, 3: 330, 4: 330, 5: 1490}
    def prepare(s):
        s.b = Plan(s.D / 'v/106380.mp4'); s.c = Plan(s.D / 'v/137614.mp4'); s.t = Table(s.D, True); g = s.g; e = s.E; B = (20, 780, 1400)
        s.ec = [(0, e / 'p-idee-1.jpg', B), (g(3, 3) - .06, e / 'p-idee-3.jpg', B), (g(3, 4) - .06, e / 'p-voix-2.jpg', B), (g(3, 5) - .06, e / 'p-monter-2.jpg', B), (g(3, 6) - .06, e / 'p-fini.jpg', (840, 780, 1400)), (g(4, 0) - .1, e / 'c-styles-0.jpg', (40, 690, 1330)), *[(g(4, 0) + .45 + .2 * n, e / f'c-styles-{n + 1}.jpg', (40, 690, 1330)) for n in range(3)], (g(4, 1) - .1, e / 'c-themes-0.jpg', (655, 870, 1340)), *[(g(4, 1) + .35 + .2 * n, e / f'c-themes-{n + 1}.jpg', (655, 870, 1340)) for n in range(3)]]
    def gateau(s, k, t, h, dx=0): F = etendre(s.b(k), 500, 500); return agrandir(F, cadre(2560 + dx, 1180 + 500, h, t, 2, 1.0, 0, (4096, 3160)))
    def image(s, t, i):
        P = s.P; g = s.g
        if t < P[2]['debut'] - .06: return s.gateau(60 + i, t, entre(t, [(0, 2700), (P[0]['fin'], 2500), (P[1]['fin'], 2060)])) * 1.06
        if t < P[3]['debut'] - .06: k = 132 + round((t - g(2, 3) + .06) * 30); r = s.c(max(0, k)).astype(np.float32); u = t - P[2]['debut']; return agrandir(r, cadre(entre(u, [(0, 2030), (2.2, 2160)]), 1024 + 60, entre(u, [(0, 2048), (3, 1820)]), t, 3, 1.0, 0, (r.shape[1], r.shape[0]))) * 1.12
        if t < P[5]['debut'] - .06: a = P[3]['debut'] - .06; u = t - a; S = [ecran(f, z) for q, f, z in s.ec if t >= q][-1]; n = t >= g(4, 0) - .1; return s.t(round(u * 30) % 470, S, lambda Q: cadre(*(Q.mean(0) + ((40, 10) if n else (-40 + 26 * u, 10))), 1240 if not n else 1190, t, 6, .8, entre(u, [(0, -11), (9, -15)]), (1920, 1500)))
        u = t - P[5]['debut']; k = 690 + round(u * 30); return s.gateau(k, t, entre(u, [(0, 2100), (3, 2500)])) * 1.06
    def plus(s, F, t): s.T.etiquette(F, t, 'lien', s.g(3, 2) + .1, s.P[4]['fin'] + .1, 1560); s.T.etiquette(F, t, 'lien', s.g(5, 2) + .4, 99, 260)
def principal(A):
    opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
    s = {'chat': VideoChat, 'tele': VideoTele, 'feu': VideoFeu, 'quiz': VideoQuiz, 'bougie': VideoBougie}[A[1]](A); OUT = A[7]
    if '--images' in A:
        I = [round(float(x) * FPS) for x in opt('--images', '').split(',')]; c = opt('--colonnes', 6); r = opt('--reduit', .3); W = [cv2.resize(s.trame(i), None, fx=r, fy=r, interpolation=cv2.INTER_AREA) for i in I]; W += [np.zeros_like(W[0])] * (-len(W) % c); cv2.imwrite(OUT, np.vstack([np.hstack(W[k:k + c]) for k in range(0, len(W), c)])); return
    a, z = opt('--de', 0), min(s.N, opt('--a', s.N)); f = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', OUT], stdin=subprocess.PIPE)
    for i in range(a, z): f.stdin.write(s.trame(i).tobytes())
    f.stdin.close(); print(z - a, 'images, code', f.wait())
if __name__ == '__main__': principal(sys.argv)
