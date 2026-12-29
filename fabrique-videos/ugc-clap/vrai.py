"""Les vidéos « comme filmées par un pote » : de vraies personnes, filmées chez elles (banque libre de droits), recadrées
debout et tenues à la main, avec de vrais téléphones et de vrais ordinateurs qui montrent Clap.
  python3 -B vrai.py <nom> <plan.json> <plans filmés> <coins> <écrans de Clap> <vidéos de Clap> <sortie.mp4> [--images s,s,…] [--de n --a n]"""
import functools, json, pathlib, subprocess, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from reel import cadre, entre, doux, ecran, COINS, L, H, FPS
POLICE = '/usr/share/fonts/opentype/inter/InterDisplay-{}.otf'
RNG = np.random.default_rng(7); BRUIT = [cv2.GaussianBlur(RNG.normal(0, 1, (H // 2, L // 2, 3)).astype(np.float32), (0, 0), .6) for _ in range(6)]
FLUX = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); X_, Y_ = np.meshgrid(np.arange(L, dtype=np.float32), np.arange(H, dtype=np.float32))
flou = lambda F, s: cv2.GaussianBlur(F, (0, 0), s) if s > .3 else F
def grandflou(F, s, r=6): return cv2.resize(cv2.GaussianBlur(cv2.resize(F, (L // r, H // r), interpolation=cv2.INTER_AREA), (0, 0), s / r), (L, H), interpolation=cv2.INTER_CUBIC)
def poser(F, T): s = np.hypot(T[0, 0], T[1, 0]); return cv2.warpAffine(F, T[:2], (L, H), flags=cv2.INTER_CUBIC if s > .7 else cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
plus_fort = lambda F: cv2.max(cv2.max(F[..., 0], F[..., 1]), F[..., 2])
class Film:
    """un plan filmé à 24 images par seconde, relu à 30 : l'image entre deux images est recalculée, le mouvement reste naturel"""
    def __init__(s, D, nom): f = [D / f'{nom}-{q}.mp4' for q in (2160, 1080)]; s.f = next(x for x in f if x.exists()); s.c = cv2.VideoCapture(str(s.f)); s.fps = s.c.get(cv2.CAP_PROP_FPS); s.n = int(s.c.get(cv2.CAP_PROP_FRAME_COUNT)); s.t = (int(s.c.get(3)), int(s.c.get(4))); s.m = {}; s.k = -1
    def lire(s, k):
        k = int(min(max(0, k), s.n - 1))
        if k in s.m: return s.m[k]
        if k <= s.k or k > s.k + 40: s.c.set(cv2.CAP_PROP_POS_FRAMES, k); s.k = k - 1
        while s.k < k: ok, im = s.c.read(); s.k += 1
        if not ok: return s.m[max(s.m)]
        s.m[k] = im; [s.m.pop(j) for j in sorted(s.m, key=lambda j: abs(j - k))[4:]]; return im
    def petit(s, t, T):
        """un fond flou : quatre fois plus petit, il n'a pas besoin de plus"""
        p = max(0, t * s.fps); k = int(p); T = np.diag((.25, .25, 1)) @ T; A, B = (cv2.warpAffine(s.lire(j), T[:2], (L // 4, H // 4), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) for j in (k, k + 1)); return cv2.addWeighted(A, 1 - p + k, B, p - k, 0)
    def __call__(s, t, T):
        p = max(0, t * s.fps); k = int(p); u = p - k; A = poser(s.lire(k), T)
        if u < .1 or k + 1 >= s.n: return A.astype(np.float32)
        B = poser(s.lire(k + 1), T)
        if u > .9: return B.astype(np.float32)
        g = [cv2.resize(cv2.cvtColor(I, cv2.COLOR_BGR2GRAY), (L // 3, H // 3), interpolation=cv2.INTER_AREA) for I in (A, B)]; f = cv2.resize(cv2.GaussianBlur(FLUX.calc(*g, None), (0, 0), 2), (L, H)) * 3
        a = cv2.remap(A, X_ - u * f[..., 0], Y_ - u * f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); b = cv2.remap(B, X_ + (1 - u) * f[..., 0], Y_ + (1 - u) * f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        e = cv2.resize(cv2.absdiff(a, b), (L // 3, H // 3), interpolation=cv2.INTER_AREA); d = cv2.GaussianBlur(np.clip((plus_fort(e) - 18) / 30, 0, 1), (0, 0), 1.2); m = cv2.addWeighted(a, 1 - u, b, u, 0)
        if d.max() < .02: return m
        return cv2.blendLinear(m, a if u < .5 else b, *(lambda q: (1 - q, q))(np.clip(cv2.resize(d, (L, H)), 0, 1)))   # là où les deux ne s'accordent pas, on garde la plus proche
def main_levee(t, g, force):
    """la main d'un pote qui filme : une dérive lente, et le petit tremblement"""
    q = lambda *f: sum(a * np.sin(2 * np.pi * v * t + g * 1.9 + p) for v, a, p in f); return force * q((.17, 9, 0), (.43, 5.5, 1.3), (.9, 2.4, 4.1), (2.3, .9, .7), (5.1, .35, 2.)), force * q((.21, 8, 2.2), (.37, 6, .4), (1.1, 2.6, 3.), (2.7, 1., 5.), (5.7, .4, 1.)), force * np.deg2rad(q((.19, .42, 1.), (.52, .22, 3.), (1.3, .07, 0)))
def vue(film, u, cles, g=0, force=1.0):
    """le cadre debout : cles = [(instant, x, y, hauteur gardée)…] en parts de l'image filmée"""
    W, K = film.t; x, y, h = (entre(u, [(c[0], c[j]) for c in cles]) for j in (1, 2, 3)); h = h * K; dx, dy, r = main_levee(u, g, force); s = H / h; w = h * L / H / 2; m = (abs(dx) + 40 * abs(r) * 24) / s
    r += np.deg2rad(entre(u, [(c[0], c[4] if len(c) > 4 else 0) for c in cles])); b = h / 2 * np.cos(r) + abs(np.sin(r)) * w; a = w * np.cos(r) + abs(np.sin(r)) * h / 2
    if 2 * b > K: s *= 2 * b / K; a *= K / (2 * b); b = K / 2
    cx = min(max(x * W + dx / s, a), W - a); cy = min(max(y * K + dy / s, b), K - b); c, n = np.cos(r) * s, np.sin(r) * s; return np.array([[c, -n, L / 2 - c * cx + n * cy], [n, c, H / 2 - n * cx - c * cy], [0, 0, 1.]])
def teinte(F, expo=1.0, chaud=0.0, sat=1.12, contraste=1.10):
    """la couleur d'un téléphone : plus franche et plus contrastée que celle d'une caméra de cinéma"""
    g = np.float32((.114, .587, .299)); M = (np.eye(3, dtype=np.float32) * sat + (1 - sat) * g[None]) * (np.float32((1 - chaud, 1, 1 + chaud)) * expo)[None]; x = np.clip(cv2.transform(F, M), 0, 255)
    return x + (contraste - 1) * 4.4 / 65025 * cv2.multiply(cv2.multiply(x, 255 - x), x - 107.1)
def capteur(F, i, net=.62, grain=2.4):
    """la netteté un peu poussée et le bruit d'un capteur de téléphone"""
    F = F.astype(np.float32); F = cv2.addWeighted(F, 1 + net, cv2.GaussianBlur(F, (0, 0), 1.5), -net, 0); n = cv2.resize(np.roll(BRUIT[i % 6], (i * 37) % 211, 1), (L, H), interpolation=cv2.INTER_LINEAR); return np.clip(F + n * (grain * (1.35 - cv2.cvtColor(F, cv2.COLOR_BGR2GRAY) / 255))[..., None], 0, 255)
def point(u, sigma=9, a=.05, z=.42): return sigma * (1 - doux((u - a) / (z - a)))   # la mise au point qui se cherche au début d'un plan
def dans(F, T, Q, S, gain, noir=(7, 6, 6), net=.8, rond=0, cache=None):
    """pose l'image S dans l'écran Q (coins mesurés dans le plan, déjà recadré par T)"""
    P = cv2.perspectiveTransform(np.float32(Q)[None], T)[0]; w = int(min(S.shape[1], max(64, np.hypot(*(P[1] - P[0]))))); h = round(S.shape[0] * w / S.shape[1]); S = cv2.resize(S, (w, h), interpolation=cv2.INTER_AREA) if w < S.shape[1] else S; h, w = S.shape[:2]; M = np.full((h, w), 255, np.uint8)
    if rond: M[:] = 0; r = int(rond * w); cv2.rectangle(M, (r, 0), (w - r, h), 255, -1); cv2.rectangle(M, (0, r), (w, h - r), 255, -1); [cv2.circle(M, (x, y), r, 255, -1, cv2.LINE_AA) for x in (r, w - r - 1) for y in (r, h - r - 1)]
    G = cv2.getPerspectiveTransform(COINS(w, h), P.astype(np.float32)); x = cv2.warpPerspective(S, G, (L, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); a = cv2.warpPerspective(cv2.copyMakeBorder(M, 2, 2, 2, 2, cv2.BORDER_CONSTANT), G @ np.array([[1, 0, -2], [0, 1, -2], [0, 0, 1.]]), (L, H)).astype(np.float32) / 255
    x = flou(x, net) * np.float32(gain) + np.float32(noir); a = cv2.GaussianBlur(a, (0, 0), .8)[..., None]
    if cache is not None: a = a * (1 - cache[..., None])
    return F * (1 - a) + x * a
class Ecran:
    """un vrai appareil filmé avec un écran vert ou bleu (coins suivis par coins.py)"""
    def __init__(s, D, C, nom, coul='vert'): s.f = Film(D, nom); s.Q = np.load(C / f'{nom}.npz')['Q']; s.coul = coul
    def coins(s, t): p = min(max(0, t * s.f.fps), len(s.Q) - 1.001); k = int(p); return s.Q[k] * (1 - p + k) + s.Q[k + 1] * (p - k)
    def pose(s, t, T, S, gain=(.96, .92, .90), rond=0, net=.8, vert=True):
        F = s.f(t, T); b, g, r = F[..., 0], F[..., 1], F[..., 2]; k = (g - np.maximum(b, r)) if s.coul == 'vert' else (b - np.maximum(g, r)); m = float(np.percentile(k[::7, ::7], 99)); m = max(m, 60); a = np.clip((k - .10 * m) / (.55 * m), 0, 1); Q = s.coins(t).copy(); c = Q.mean(0); Q = c + (Q - c) * 1.004
        P = cv2.perspectiveTransform(np.float32(Q)[None], T)[0]; Z = np.zeros((H, L), np.uint8); cv2.fillConvexPoly(Z, np.int32(np.round((P.mean(0) + (P - P.mean(0)) * 1.03) * 16)), 255, cv2.LINE_AA, 4); zone = cv2.GaussianBlur(Z, (0, 0), 3).astype(np.float32) / 255; a = a * zone   # la clé ne sert qu'autour de l'écran
        N = F.copy(); lim = np.maximum(b, r) if s.coul == 'vert' else np.maximum(g, r); c_ = 1 if s.coul == 'vert' else 0; larg = cv2.GaussianBlur(cv2.dilate(Z, np.ones((61, 61), np.uint8)), (0, 0), 20).astype(np.float32) / 255; N[..., c_] = np.where(larg > .02, F[..., c_] * (1 - larg) + np.minimum(F[..., c_], lim * 1.04 + 2) * larg, F[..., c_])
        X = dans(N, T, Q, S, gain, net=net, rond=0); a = cv2.GaussianBlur(a, (0, 0), .7)[..., None]; return N * (1 - a) + X * a, F
class Textes:
    """les textes tapés dans l'appli : le titre sur fond blanc, et les sous-titres avec le mot dit en jaune"""
    def __init__(s, R, y=1330, corps=76): s.P = R['phrases']; s.y = y; s.c = corps; s.po = ImageFont.truetype(POLICE.format('ExtraBold'), corps); s.ti = {}
    def lignes(s, mots, po, large):
        R, av = [[]], 0
        for m in mots:
            w = po.getlength(m + ' ')
            if R[-1] and av + w > large: R.append([]); av = 0
            R[-1].append(m); av += w
        return R
    @functools.lru_cache(400)
    def img(s, k, j, n):
        q = s.P[k]['groupes'][j]; M = q['texte'].replace('*', '').split(); L_ = s.lignes(tuple(M), s.po, 880); h = int(s.c * 1.16); I = Image.new('RGBA', (L, h * len(L_) + 60)); d = ImageDraw.Draw(I); i = 0
        for l, ms in enumerate(L_):
            x = (L - s.po.getlength(' '.join(ms))) / 2
            for m in ms: d.text((x, 26 + l * h), m, font=s.po, fill=(255, 226, 40) if i == n else (255, 255, 255), stroke_width=9, stroke_fill=(12, 12, 14)); x += s.po.getlength(m + ' '); i += 1
        return s.prep(I)
    def prep(s, I): A = np.asarray(I).astype(np.float32); om = cv2.GaussianBlur(A[..., 3], (0, 0), 7) * .45; a = np.maximum(A[..., 3], om) / 255; c = A[..., 2::-1] * (A[..., 3:] / 255) / np.maximum(a, 1e-4)[..., None]; return c, a[..., None]
    def colle(s, F, T, y, e=1.0):
        c, a = T
        if abs(e - 1) > .004: h, w = a.shape[:2]; M = np.float32([[e, 0, w / 2 * (1 - e)], [0, e, h / 2 * (1 - e)]]); c, a = cv2.warpAffine(c, M, (w, h)), cv2.warpAffine(a, M, (w, h))[..., None]
        y = int(y - a.shape[0] / 2); F[y:y + a.shape[0]] = F[y:y + a.shape[0]] * (1 - a) + c * a
    def __call__(s, F, t, y=None):
        for k, p in enumerate(s.P):
            G = p['groupes']; suite = s.P[k + 1]['debut'] if k + 1 < len(s.P) else 99
            for j, q in enumerate(G):
                z = G[j + 1]['debut'] - .03 if j + 1 < len(G) else min(p['fin'] + .25, suite - .03)
                if q['debut'] - (.03 if k + j else 1) <= t < z:
                    n = max([0] + [i for i, m in enumerate(q['mots']) if t >= m - .03]); u = min(1, (t - q['debut'] + .05) / .1) if k + j else 1; s.colle(F, s.img(k, j, n), (y or {}).get((k, j), (y or {}).get(k, s.y)), .88 + .12 * (1 - (1 - u) ** 3))
    @functools.lru_cache(20)
    def titre_(s, texte, corps):
        po = ImageFont.truetype(POLICE.format('Bold'), corps); e = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 109) if any(ord(c) > 0x2700 for c in texte) else None; Ls = texte.split('|'); h = int(corps * 1.52); I = Image.new('RGBA', (L, h * len(Ls) + 40)); d = ImageDraw.Draw(I); W = []
        for l in Ls: mots = ''.join(c for c in l if ord(c) < 0x2700).rstrip(); em = [c for c in l if ord(c) > 0x2700 and ord(c) != 0xfe0f]; W.append((mots, em, po.getlength(mots) + len(em) * corps * 1.22))
        for n, (m, em, w) in enumerate(W): d.rounded_rectangle(((L - w) / 2 - 30, 20 + n * h, (L + w) / 2 + 30, 20 + (n + 1) * h + (6 if n + 1 < len(W) else 0)), 24, fill=(255, 255, 255, 255))
        for n, (m, em, w) in enumerate(W):
            x = (L - w) / 2; d.text((x, 20 + n * h + h / 2), m, font=po, fill=(16, 16, 18), anchor='lm'); x += po.getlength(m) + corps * .14
            for c in em: q = Image.new('RGBA', (136, 128)); ImageDraw.Draw(q).text((0, 0), c, font=e, embedded_color=True); q = q.resize((int(corps * 1.12), int(corps * 1.05)), Image.LANCZOS); I.alpha_composite(q, (int(x), int(20 + n * h + (h - q.height) / 2))); x += corps * 1.22
        return s.prep(I)
    def titre(s, F, t, texte, a, z, y=330, corps=54):
        if a <= t < z: u = min(1, (t - a) / .14) if a > 0 else 1; s.colle(F, s.titre_(texte, corps), y, .85 + .15 * (1 - (1 - u) ** 3))
def telephone(video, heure='21:47'):
    """ce qu'affiche le téléphone : la vidéo de Clap en grand, l'heure en haut"""
    T = np.zeros((2366, 1094, 3), np.uint8); T[210:2155] = cv2.resize(video, (1094, 1945), interpolation=cv2.INTER_LINEAR); cv2.putText(T, heure, (110, 118), cv2.FONT_HERSHEY_DUPLEX, 1.55, (255, 255, 255), 3, cv2.LINE_AA); cv2.rectangle(T, (380, 2322), (714, 2330), (235, 235, 235), -1); return T
class Tel:
    """le téléphone tenu par celui qui filme, posé devant le vrai plan flou : une vraie main filmée sur fond vert"""
    def __init__(s, D, C): s.e = Ecran(D, C, '42636', 'bleu')
    def __call__(s, t, u, fond, S, g=3, ech=1.30, cx=575, bas=60, lum=(.93, .97, 1.02)):
        dx, dy, r = main_levee(u, g, .75); Q = s.e.coins(t); c = Q.mean(0); X = cx + dx; T = np.array([[ech, 0, X - ech * (c[0] * .75 + 740 * .25)], [0, ech, H + bas + dy - ech * 1080], [0, 0, 1.]]); N, F = s.e.pose(t, T, S, gain=(.98, .95, .94), net=.7)
        b, g_, r_ = F[..., 0], F[..., 1], F[..., 2]; k = g_ - np.maximum(b, r_); a = 1 - np.clip((k - 8) / 40, 0, 1); a = cv2.erode(a, np.ones((3, 3), np.uint8)); hors = np.zeros((H, L), np.float32); y0 = int(max(0, H + bas + dy - ech * 1080)); x0 = int(max(0, T[0, 2])); x1 = int(min(L, T[0, 2] + ech * 1920)); hors[y0 + 2:, x0 + 1:x1 - 1] = 1; a = cv2.GaussianBlur(a * hors, (0, 0), .9)[..., None]
        N[..., 1] = np.minimum(N[..., 1], np.maximum(N[..., 0], N[..., 2]) * 1.02 + 2) * (a[..., 0] > 0); P = cv2.perspectiveTransform(np.float32(Q)[None], T)[0]; Z = np.zeros((H, L), np.uint8); cv2.fillConvexPoly(Z, np.int32(P), 1)
        om = cv2.GaussianBlur(cv2.resize(a[..., 0], (L // 8, H // 8)), (0, 0), 6); om = cv2.resize(om, (L, H))[..., None]; N = np.where(Z[..., None] > 0, N, N * np.float32(lum)); return fond * (1 - .22 * om) * (1 - a) + N * a
class Video:
    Y = {}; LOOK = {}; HEURE = '21:47'
    def __init__(s, A): s.R = json.load(open(A[2])); s.P = s.R['phrases']; s.D, s.C, s.E, s.V = map(pathlib.Path, A[3:7]); s.N = round(s.R['duree'] * FPS); s.T = Textes(s.R); s.f = {}; s.plans = []; s.prepare(); s.plans.sort(key=lambda p: p[0])
    def g(s, k, j=0): return s.P[k]['groupes'][j]['debut']
    def film(s, n): s.f[n] = s.f.get(n) or Film(s.D, n); return s.f[n]
    def clap(s, n, t):
        """une image d'une vidéo faite par Clap"""
        if n not in s.f: s.f[n] = cv2.VideoCapture(str(s.V / f'{n}.mp4')); s.f[n + '?'] = -1
        k = round(t * 30)
        if k != s.f[n + '?'] + 1: s.f[n].set(cv2.CAP_PROP_POS_FRAMES, k)
        s.f[n + '?'] = k; ok, I = s.f[n].read(); return I
    def filme(s, n, de, cles, g=0, force=1.0, vit=1.0, maf=0, **k):
        """un plan : le film n, à partir de la seconde « de », avec son cadre ; maf : la mise au point se cherche au début"""
        def p(u, i): f = s.film(n); F = teinte(f(de + u * vit, vue(f, u, cles, g, force)), **{**s.LOOK, **k}); return grandflou(F, point(u, maf)) if maf and point(u, maf) > 1.5 else F
        return p
    def montre(s, video, dv, fond, de, ou=(.70, .60), g=6):
        def p(u, i): f = s.film(fond); F = f.petit(de + u, vue(f, u, [(0, *ou, .96), (3, *ou, .92)], g, 1.2)); F = cv2.resize(cv2.GaussianBlur(teinte(F, **s.LOOK), (0, 0), entre(u, [(0, 9), (.45, 17)]) / 4), (L, H), interpolation=cv2.INTER_CUBIC); return s.tel(1.7 + u * .8, u, F, telephone(s.clap(video, dv + u), s.HEURE))
        return p
    def bureau(s, de, cles, g=7, vit=1.0, nuit=False, **k):
        """l'ordinateur sur la table avec les vrais écrans de Clap ; vit=0 : personne n'y touche ; nuit : seul l'écran éclaire"""
        def p(u, i):
            T = vue(s.ordi.f, u, cles, g, .9); S = [q for q in s.ec if s.t >= q[0]][-1]; t = de + u * vit; F = s.ordi.pose(t, T, ecran(S[1], S[2]))[0]
            if not nuit: return teinte(F, **{**dict(expo=1.04, chaud=.035, sat=1.08, contraste=1.08), **k})
            Z = np.zeros((H, L), np.uint8); cv2.fillConvexPoly(Z, np.int32(cv2.perspectiveTransform(np.float32(s.ordi.coins(t))[None], T)[0]), 255, cv2.LINE_AA); z = cv2.GaussianBlur(Z, (0, 0), .8).astype(np.float32)[..., None] / 255
            l = cv2.resize(cv2.GaussianBlur(cv2.resize(Z, (L // 12, H // 12), interpolation=cv2.INTER_AREA), (0, 0), 17), (L, H)).astype(np.float32)[..., None] / 255; return np.clip(F * z + teinte(F, sat=.8) * np.float32((1.16, .98, .82)) * (.20 + .95 * l) * (1 - z), 0, 255)
        return p
    def ecrans(s, theme, style, suite):
        """ce qu'affiche l'ordinateur : on coche des thèmes à l'instant « theme », des styles à l'instant « style », puis la suite [(instant, écran, zone)…]"""
        e = s.E; S_ = (40, 690, 1330); T_ = (800, 880, 1180); K = lambda q, a, z: [(a + .10 + .20 * (n - 1), e / f'c-{q}-{n}.jpg', z) for n in (1, 2, 3)]
        s.ec = sorted([*([(0, e / 'c-themes-0.jpg', T_), *K('themes', theme, T_), (style - .5, e / 'c-styles-0.jpg', S_), *K('styles', style, S_)] if theme is not None else []), *[(a, e / f'{n}.jpg', z) for a, n, z in suite]], key=lambda q: q[0])
    def trame(s, i):
        t = s.t = i / FPS; a, p = [q for q in s.plans if t >= q[0] - 1e-6][-1]; F = capteur(np.ascontiguousarray(p(t - a, i)), i); s.T(F, t, s.Y); s.plus(F, t); return np.clip(F + .5, 0, 255).astype(np.uint8)
    def plus(s, F, t): pass
class Fan(Video):
    """elle rigole devant sa chaîne préférée ; elle ne sait pas que c'est la mienne"""
    LOOK = dict(sat=1.03, chaud=-.012); Y = {2: 470, (3, 2): 470, (3, 3): 470, 4: 1530, 5: 1530, 6: 540}
    def prepare(s):
        P, g = s.P, s.g; s.tel = Tel(s.D, s.C); s.ordi = Ecran(s.D, s.C, '52076'); f = s.filme; d = P[0]['groupes']; pan = d[3]['debut'] - .30
        s.plans = [(0, f('39788', 8.9, [(0, .665, .5, 1.0, 1), (pan, .665, .5, 1.0, 0), (pan + .75, .12, .46, 1.0, -3), (pan + 3, .13, .46, .94, -2)], 1, 1.3)),
            (P[1]['debut'] - .05, f('39791', 3.0, [(0, .5, .42, .90), (3, .5, .41, .80, 1.5)], 2, 1.2)), (P[2]['debut'] - .05, s.montre('v-objets', 3.2, '39788', 9.0)), (P[2]['groupes'][2]['debut'] - .04, f('39778', 1.0, [(0, .60, .5, 1.0, 0), (2.5, .61, .47, .88, -1.5)], 4, 1.3)),
            (P[3]['debut'] - .05, f('39788', 11.4, [(0, .665, .5, 1.0), (3, .665, .5, .90)], 5, 1.3)), (g(3, 3) - .06, s.bureau(1.0, [(0, .50, .54, .94), (3, .495, .54, .88)])),
            (g(4, 1) - .10, s.bureau(3.0, [(0, .48, .55, .74), (3, .485, .55, .68)], 8)), (g(4, 4) - .05, s.bureau(4.6, [(0, .475, .56, .93), (4.5, .475, .55, .86)], 9)),
            (P[6]['debut'] - .06, s.montre('v-duel', 1.0, '39778', 3.0, (.62, .55), 10)), (P[7]['debut'] - .06, f('39788', 6.6, [(0, .665, .5, 1.0, 0), (3, .665, .49, .84, 1)], 11, 1.3))]
        A = (0, 760, 1400); B = (650, 760, 1400); s.ecrans(g(4, 1), g(4, 3), [(g(4, 4) - .05, 'p-cherche-1', A), (g(5, 0) - .04, 'p-idee-3', A), (g(5, 1) - .04, 'p-idee-4', A), (g(5, 2) - .04, 'p-voix-2', (300, 760, 1400)), (g(5, 3) - .04, 'p-monter-1', B), (g(5, 4) - .04, 'p-monter-2', B)])
    def plus(s, F, t): s.T.titre(F, t, 'elle est fan d’une chaîne…|elle sait pas que c’est LA MIENNE 😭', 0, s.P[1]['debut'] - .05, 300); s.T.titre(F, t, 'clapshorts.fr', s.g(6, 0) + .35, s.P[6]['fin'] + .1, 330, 66)
class Soeur(Video):
    """ma sœur veut lancer sa chaîne depuis six mois"""
    HEURE = '11:26'; LOOK = dict(expo=1.12, sat=1.06, contraste=1.18, chaud=-.01); Y = {3: 1530, (3, 4): 1330, (3, 5): 1330, (4, 2): 470, (4, 3): 470, 5: 540}
    def prepare(s):
        P, g = s.P, s.g; s.tel = Tel(s.D, s.C); f = s.filme; s.ordi = Ecran(s.D, s.C, '52078'); s.ecrans(g(3, 1), g(3, 3), [])
        s.plans = [(0, f('49926', 1.0, [(0, .50, .5, 1.0, 1), (3, .50, .47, .82, 0)], 21, 1.5)), (P[1]['debut'] - .05, f('49931', .3, [(0, .47, .5, 1.0, 0), (4, .50, .5, .92, 1)], 22, 1.4)), (g(1, 3) - .05, f('49926', 5.4, [(0, .52, .5, .95, -1), (3, .54, .5, .84, 0)], 23, 1.4)), (g(1, 5) - .05, f('49926', 13.0, [(0, .53, .46, .92, 0), (.7, .50, .46, .88, 0), (1.4, .43, .45, .82, 1)], 24, 1.4)),
            (P[2]['debut'] - .05, f('49927', .3, [(0, .17, .5, 1.0, 0), (3, .24, .52, .96, 1)], 25, 1.5)), (P[3]['debut'] - .05, s.bureau(.3, [(0, .48, .45, .62), (4, .485, .45, .56)], 26)), (g(3, 4) - .06, f('49925', 5.6, [(0, .36, .5, 1.0, 0), (3, .37, .48, .84, 1)], 27, 1.4)),
            (P[4]['debut'] - .06, f('49933', 1.0, [(0, .38, .5, 1.0, 0), (2, .38, .46, .84, -1)], 28, 1.7)), (g(4, 2) - .05, s.montre('v-lepourquoi', 1.0, '49932', 2.0, (.36, .52), 29)), (P[5]['debut'] - .05, s.montre('v-lepourquoi', 4.5, '49932', 4.6, (.36, .52), 30)),
            (P[6]['debut'] - .06, f('49932', 3.2, [(0, .34, .5, 1.0, 0), (1.2, .34, .5, .94, 1)], 31, 1.6)), (g(6, 2) - .05, f('49920', 14.0, [(0, .54, .5, 1.0, 0), (3, .54, .48, .92, -1)], 32, 1.4))]
    def plus(s, F, t): s.T.titre(F, t, 'ma sœur lance sa chaîne…|depuis 6 MOIS 😩', 0, s.P[1]['debut'] - .05, 250); s.T.titre(F, t, 'clapshorts.fr', s.g(5, 0) + .1, s.P[5]['fin'] + .1, 330, 66)
class Dort(Video):
    """il dort encore, et sa vidéo du jour est déjà finie"""
    HEURE = '7:48'; LOOK = dict(expo=1.0, sat=1.04, contraste=1.10, chaud=-.01); Y = {(0, 2): 1530, (0, 3): 1530, 1: 1530, (2, 4): 470, (4, 0): 540}
    def prepare(s):
        P, g = s.P, s.g; s.tel = Tel(s.D, s.C); f = s.filme; s.ordi = Ecran(s.D, s.C, '52076'); A = (0, 760, 1400); B = (650, 760, 1400); C = (840, 760, 1400)
        s.ecrans(None, None, [(-1, 'p-fini', C), (g(1, 0) - .04, 'p-cherche-1', A), (g(1, 2) - .04, 'p-idee-3', A), (g(1, 4) - .04, 'p-idee-4', A), (g(1, 5) - .04, 'p-voix-2', (300, 760, 1400)), (g(1, 6) - .04, 'p-monter-2', B), (P[1]['fin'] - .45, 'p-fini', C)])
        s.plans = [(0, f('50752', 7.0, [(0, .53, .44, .86, 0), (3, .55, .42, .70, 1)], 41, 1.6)), (g(0, 2) - .05, s.bureau(.9, [(0, .50, .50, .92), (3, .50, .49, .80)], 42, vit=0, nuit=True)), (P[1]['debut'] - .05, s.bureau(.9, [(0, .49, .49, .84), (6, .49, .47, .70)], 43, vit=0, nuit=True)),
            (P[2]['debut'] - .05, f('50758', 2.0, [(0, .70, .5, .96, 0), (3, .70, .46, .84, 1)], 44, 1.4, expo=1.12)), (g(2, 2) - .05, f('50770', 1.6, [(0, .56, .5, 1.0, 0), (3, .56, .46, .86, 1)], 45, 1.4)), (g(2, 3) - .05, f('50771', 1.0, [(0, .60, .5, 1.0, 0), (1.5, .61, .46, .66, 0)], 46, 1.4)), (g(2, 4) - .05, s.montre('v-dessin', 1.0, '50771', 3.0, (.60, .50), 47)),
            (P[3]['debut'] - .05, f('50813', 5.0, [(0, .47, .5, 1.0, 0), (3, .46, .46, .82, 1)], 48, 1.5)), (P[4]['debut'] - .05, s.montre('v-peur', 1.0, '50813', 7.0, (.42, .50), 49)), (g(4, 1) - .05, f('50764', 3.6, [(0, .56, .5, 1.0, 0), (4, .58, .46, .74, 1)], 50, 1.5)), (P[5]['debut'] - .05, f('50931', .1, [(0, .60, .5, 1.0, 0), (3, .60, .47, .84, -1)], 51, 1.5, vit=.4))]
    def plus(s, F, t): s.T.titre(F, t, 'Il dort encore…|et sa vidéo est DÉJÀ finie 🤯', 0, s.P[0]['fin'] + .05, 280); s.T.titre(F, t, 'clapshorts.fr', s.P[4]['debut'] + .3, s.P[4]['fin'] + .1, 330, 66)
class Coloc(Video):
    """mon coloc refait la même phrase depuis trois heures"""
    HEURE = '19:42'; LOOK = dict(expo=1.18, sat=1.02, contraste=1.10, chaud=.02); Y = {(3, 0): 1530, (3, 1): 1530, (3, 2): 1530, (3, 5): 1530, (3, 6): 1530, (3, 7): 1530, (3, 8): 470, (3, 9): 470, 4: 540}
    def prepare(s):
        P, g = s.P, s.g; s.tel = Tel(s.D, s.C); f = s.filme; s.ordi = Ecran(s.D, s.C, '52076'); A = (0, 760, 1400); B = (650, 760, 1400); s.ecrans(g(3, 1) - .1, g(3, 2) - .05, [(g(3, 5) - .05, 'p-idee-4', A), (g(3, 6) - .05, 'p-voix-2', (300, 760, 1400)), (g(3, 7) - .05, 'p-monter-2', B)])
        s.plans = [(0, f('41270', 7.0, [(0, .60, .5, 1.0, 0), (1.2, .565, .49, .92, 0), (3, .52, .46, .76, 1)], 61, 1.6)), (P[1]['debut'] - .05, f('41290', .3, [(0, .47, .5, 1.0, 0), (2, .46, .48, .92, 1)], 62, 1.5)), (g(1, 1) - .04, f('41272', 1.0, [(0, .40, .5, 1.0, 0), (2, .41, .47, .86, 0)], 63, 1.5)), (g(1, 2) - .04, f('41290', 2.4, [(0, .39, .5, .96, 0), (2, .35, .48, .88, -1)], 64, 1.5)), (g(1, 3) - .04, f('41272', 5.0, [(0, .43, .5, 1.0, 0), (2, .44, .47, .84, 1)], 65, 1.5)),
            (P[2]['debut'] - .05, f('41273', 4.6, [(0, .20, .42, .72, 0), (.7, .22, .42, .72, 0), (1.3, .66, .5, .96, 0), (4, .67, .48, .84, 1)], 66, 1.6)), (g(2, 2) - .05, f('41275', 3.0, [(0, .68, .5, 1.0, 0), (3, .66, .47, .88, -1)], 67, 1.4)),
            (P[3]['debut'] - .05, s.bureau(.9, [(0, .50, .54, .94), (.5, .495, .54, .80), (4, .49, .54, .74)], 68, vit=0)), (g(3, 3) - .05, f('52077', 10.2, [(0, .5, .5, 1.0, 0), (3, .5, .5, .94, 0)], 69, .8, expo=1.02, chaud=.02, sat=1.08)), (g(3, 5) - .05, s.bureau(.9, [(0, .485, .52, .93), (4, .485, .51, .80)], 70, vit=0)), (g(3, 8) - .05, s.montre('v-dossier', 1.0, '41270', 9.0, (.51, .5), 71)),
            (P[4]['debut'] - .05, s.montre('v-pov', 1.0, '41270', 11.0, (.46, .5), 72)), (P[5]['debut'] - .05, f('41270', 12.4, [(0, .42, .5, 1.0, 0), (1.6, .38, .47, .82, 0), (2.6, .34, .46, .74, 1)], 73, 1.6))]
    def plus(s, F, t): s.T.titre(F, t, 'mon coloc tourne UNE vidéo|depuis 3 heures 💀', 0, s.P[1]['debut'] - .05, 1080); s.T.titre(F, t, 'clapshorts.fr', s.P[4]['debut'] + .3, s.P[4]['fin'] + .1, 330, 66)
class Desert(Video):
    """trois jours sans réseau, et la chaîne publie quand même (images filmées par le couple lui-même)"""
    HEURE = '16:20'; LOOK = dict(expo=1.0, sat=1.0, contraste=1.04, chaud=0); Y = {(1, 2): 470, (1, 3): 470, (1, 4): 470, 2: 1530, 3: 1530, 5: 540}
    def prepare(s):
        P, g = s.P, s.g; s.tel = Tel(s.D, s.C); f = s.filme; s.ordi = Ecran(s.D, s.C, '52076'); A = (0, 760, 1400); B = (650, 760, 1400); C = (840, 760, 1400); k = dict(force=.35)
        s.ecrans(None, None, [(-1, 'p-cherche-1', A), (g(3, 0) - .04, 'p-idee-3', A), (g(3, 1) - .04, 'p-monter-2', B), (g(3, 2) - .04, 'i-verifie', C), (g(3, 3) - .04, 'i-publie', C)])
        N = dict(vit=0)
        s.plans = [(0, f('49680', 6.2, [(0, .47, .5, 1.0), (.2, .50, .5, 1.0), (.6, .60, .5, 1.0), (1.0, .50, .5, 1.0), (1.5, .44, .5, 1.0)], 81, **k)), (g(0, 1) - .05, f('49691', 4.9, [(0, .57, .5, 1.0), (.7, .65, .5, 1.0)], 80, **k)), (g(0, 2) - .05, f('49687', .3, [(0, .46, .5, 1.0), (2, .5, .5, 1.0)], 82, **k)), (g(0, 3) - .05, f('49690', 4.5, [(0, .55, .5, 1.0), (.5, .54, .5, 1.0), (.9, .60, .5, 1.0), (1.8, .62, .5, 1.0)], 83, **k)),
            (P[1]['debut'] - .05, f('49688', 18.4, [(0, .36, .5, 1.0), (.8, .35, .5, 1.0), (1.4, .34, .5, 1.0), (2, .42, .5, 1.0)], 84, **k)), (g(1, 2) - .05, s.montre('v-etsi', 1.0, '52077', 12.6, (.5, .5), 85)), (P[2]['debut'] - .05, s.bureau(.9, [(0, .50, .52, 1.0), (3, .50, .51, .94)], 86, **N)), (g(2, 3) - .05, s.bureau(1.6, [(0, .465, .49, .60), (2, .465, .485, .56)], 87, **N)),
            (P[3]['debut'] - .05, s.bureau(.9, [(0, .49, .49, .86), (2, .49, .48, .82)], 92, **N)), (g(3, 1) - .05, s.bureau(1.4, [(0, .458, .50, .60), (2, .458, .50, .57)], 93, **N)), (g(3, 2) - .05, s.bureau(.9, [(0, .50, .49, .84), (2, .50, .48, .80)], 94, **N)), (g(3, 3) - .05, s.bureau(1.5, [(0, .555, .50, .62), (2, .56, .50, .58)], 95, **N)),
            (P[4]['debut'] - .05, f('49686', 3.5, [(0, .62, .5, 1.0), (.5, .62, .5, 1.0), (1.5, .70, .5, 1.0), (2.5, .72, .5, 1.0)], 88, **k)), (g(4, 2) - .05, f('49660', .4, [(0, .32, .5, 1.0), (3, .42, .5, 1.0)], 89, **k)), (P[5]['debut'] - .05, s.montre('v-carte', 1.0, '49658', 3.0, (.5, .5), 90)), (P[6]['debut'] - .05, f('49656', 4.4, [(0, .48, .5, 1.0), (3, .52, .5, 1.0)], 91, **k))]
    def plus(s, F, t): s.T.titre(F, t, '3 jours sans réseau 🏜️|et ta chaîne publie QUAND MÊME', 0, s.P[0]['fin'] + .05, 280); s.T.titre(F, t, 'clapshorts.fr', s.P[5]['debut'] + .1, s.P[5]['fin'] + .1, 330, 66); s.T.titre(F, t, 'publication automatique|avec Clap Pilote', s.g(3, 3) - .02, s.P[3]['fin'] + .1, 300, 50)
VIDEOS = {'fan': Fan, 'soeur': Soeur, 'dort': Dort, 'coloc': Coloc, 'desert': Desert}
def principal(A):
    opt = lambda n, d=None: A[A.index(n) + 1] if n in A else d; v = VIDEOS[A[1]](A); so = A[7]
    if '--images' in A:
        O = [cv2.resize(v.trame(round(float(x) * FPS)), (L * 2 // 5, H * 2 // 5), interpolation=cv2.INTER_AREA) for x in opt('--images').split(',')]; c = int(opt('--colonnes', 6)); O += [np.zeros_like(O[0])] * (-len(O) % c); cv2.imwrite(so, np.vstack([np.hstack(O[i:i + c]) for i in range(0, len(O), c)]), [1, 88]); return
    a, z = int(opt('--de', 0)), int(opt('--a', v.N)); p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-crf', '15', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', so], stdin=subprocess.PIPE)
    for i in range(a, min(z, v.N)): p.stdin.write(v.trame(i).tobytes())
    p.stdin.close(); p.wait(); print('fini', a, z)
if __name__ == '__main__': principal(sys.argv)
