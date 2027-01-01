# Un vrai lieu photographié tout autour (Poly Haven, domaine public CC0) → ce que le moteur lit : la photo, la matière du sol vue de près, et la lumière du lieu.
# python lieux.py <nom> <photo 16k.jpg> <lumiere 1k.hdr> <dossier de sortie> [haut=1.6] [soleil=0] [tourne=0] [cote=3.0]
import sys, json, numpy as np, cv2
nom, photo, hdr, dos = sys.argv[1:5]; O = dict(a.split('=') for a in sys.argv[5:]); haut = float(O.get('haut', 1.6)); cote = float(O.get('cote', 3.0)); LA = int(O.get('large', 6144))
INV = lambda s: (lambda l: np.where(l < .55, l, .55 + (l - .55) / np.maximum(.055, 1 - (l - .55) / .47)))(s ** 2.2)
G = cv2.imread(photo)[:, :, ::-1]; H0, W0 = G.shape[:2]; print(nom, W0, H0)
# ce qui n'a rien à faire là : des projecteurs, une cabane (efface=x0,y0,x1,y1/… en part de l'image, remplacé par le ciel juste au-dessus), ou des bouts de paille clairs par terre (propre=1)
if 'efface' in O:
    G = G.copy()
    for z in O['efface'].split('/'):
        x0, y0, x1, y1 = [int(round(float(v) * (W0 if i % 2 == 0 else H0))) for i, v in enumerate(z.split(','))]; m = H0 // 90; b0 = cv2.GaussianBlur(G[y0 - 2 * m:y0, x0:x1].astype(np.float32), (0, 0), m / 4); hb, bb = b0[m // 2].copy(), b0[-m // 2].copy(); t = (np.arange(y1 - y0) + m / 2)[:, None, None] / (1.0 * m); f = bb[None] + (bb - hb)[None] * np.minimum(t, 2.5) * .8; f += np.random.default_rng(1).normal(0, 1.2, f.shape); mx0 = np.clip(np.minimum(np.arange(x1 - x0), np.arange(x1 - x0)[::-1]) / (m / 3.), 0, 1)[None, :, None]; G[y0:y1, x0:x1] = np.clip(G[y0:y1, x0:x1] * (1 - mx0) + f * mx0, 0, 255).astype(np.uint8)
if 'propre' in O:
    G = G.copy(); y0 = int(H0 * .515); P = G[y0:]; q = cv2.resize(P, (W0 // 4, P.shape[0] // 4), interpolation=cv2.INTER_AREA); md = cv2.medianBlur(q, 31); md = cv2.resize(md, (W0, P.shape[0]), interpolation=cv2.INTER_CUBIC).astype(np.float32); gm, gp = md.mean(2), P.astype(np.float32).max(2); m = (gp > gm * 1.55 + 14).astype(np.uint8); m = cv2.dilate(m, np.ones((9, 9), np.uint8)); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2)[:, :, None]; dec = np.roll(P, (173, 911), (0, 1)).astype(np.float32); dec = np.minimum(dec, md * 1.5 + 12); G[y0:] = np.clip(P * (1 - m) + dec * m, 0, 255).astype(np.uint8)
L = cv2.imread(hdr, cv2.IMREAD_UNCHANGED)[:, :, ::-1].astype(np.float64); h, w = L.shape[:2]
# tourner le lieu : ce qui est à `tourne` degrés passe derrière les combattants (direction +z = milieu de l'image)
dg = float(O.get('tourne', 0)); G = np.roll(G, int(round(-dg / 360 * W0)), 1); L = np.roll(L, int(round(-dg / 360 * w)), 1)
# --- la même échelle de lumière que la photo ---
g = INV(cv2.resize(G, (w, h), interpolation=cv2.INTER_AREA) / 255.); m = (g.max(2) < .5) & (g.max(2) > .02); k = np.median(g[m] / np.maximum(L[m], 1e-6), 0); print('echelle', k.round(3)); L = L * k.mean()
# --- le soleil : le point le plus clair, retiré du ciel et rendu à part ---
th = (np.arange(h) + .5) / h * np.pi; ph = (np.arange(w) + .5) / w * 2 * np.pi - np.pi; D = np.stack([np.sin(th)[:, None] * np.sin(ph), np.cos(th)[:, None] * np.ones(w), np.sin(th)[:, None] * np.cos(ph)], 2); sa = np.sin(th)[:, None] * np.ones(w) * (np.pi / h) * (2 * np.pi / w)
lum = L @ [.2126, .7152, .0722]; fl = cv2.GaussianBlur(np.where(D[:, :, 1] > .02, lum, 0), (0, 0), w / 360); i = np.unravel_index(fl.argmax(), fl.shape); s = D[i]; cone = (D @ s) > np.cos(np.radians(9)); med = np.median(lum[((D @ s) < np.cos(np.radians(12))) & ((D @ s) > np.cos(np.radians(25))) & (D[:, :, 1] > 0)])
exc = np.maximum(0, lum - 4 * med) * cone; E = (L * (exc / np.maximum(lum, 1e-6))[:, :, None] * sa[:, :, None]).sum((0, 1)); R = L * (1 - exc / np.maximum(lum, 1e-6))[:, :, None]; c = (exc * sa)[:, :, None] * D; v = c.sum((0, 1)); s = v / np.linalg.norm(v) if np.linalg.norm(v) > 0 else s
if 'vers' in O: a, b = map(float, O['vers'].split(',')); a, b = np.radians(a), np.radians(b); s = np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)])
ciel = (R * np.maximum(0, D[:, :, 1:2]) * sa[:, :, None]).sum((0, 1)); print('soleil', s.round(2), 'E', E.round(2), 'ciel', ciel.round(2))
if 'soleil' in O: # la part de soleil voulue par rapport au ciel (les photos écrêtent souvent le soleil)
    t = E / E.mean() if E.mean() > .05 * ciel.mean() else np.array([1, .9, .78]); t = np.array([float(x) for x in O['teinte'].split(',')]) if 'teinte' in O else t; E = t * ciel.mean() * float(O['soleil'])
# --- la lumière d'ambiance : harmoniques (diffus) et ciel de plus en plus flou (reflets) ---
B = [np.ones((h, w)), D[:, :, 1], D[:, :, 2], D[:, :, 0], D[:, :, 0] * D[:, :, 1], D[:, :, 1] * D[:, :, 2], 3 * D[:, :, 2] ** 2 - 1, D[:, :, 0] * D[:, :, 2], D[:, :, 0] ** 2 - D[:, :, 1] ** 2]; cte = [.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274]; A = [np.pi] + [2.094395] * 3 + [.785398] * 5
SH = [((R * (b * t * sa)[:, :, None]).sum((0, 1)) * t * a / np.pi).tolist() for b, t, a in zip(B, cte, A)]
niv = []; tailles = [(256, 128), (128, 64), (64, 32), (48, 24), (32, 16), (24, 12), (16, 8)]; rug = np.linspace(0, 1, 7); R2 = R + 0; R2[cone] = np.minimum(R2[cone], 30 * med + 1)
petit = cv2.resize(R2.astype(np.float32), (256, 128), interpolation=cv2.INTER_AREA).astype(np.float64); th2 = (np.arange(128) + .5) / 128 * np.pi; ph2 = (np.arange(256) + .5) / 256 * 2 * np.pi - np.pi; D2 = np.stack([np.sin(th2)[:, None] * np.sin(ph2), np.cos(th2)[:, None] * np.ones(256), np.sin(th2)[:, None] * np.cos(ph2)], 2).reshape(-1, 3); s2 = (np.sin(th2)[:, None] * np.ones(256)).ravel()
for (a, b), r in zip(tailles, rug):
    if r == 0: niv.append(petit); continue
    t, p = (np.arange(b) + .5) / b * np.pi, (np.arange(a) + .5) / a * 2 * np.pi - np.pi; d = np.stack([np.sin(t)[:, None] * np.sin(p), np.cos(t)[:, None] * np.ones(a), np.sin(t)[:, None] * np.cos(p)], 2).reshape(-1, 3); q = max(r, .12) ** 2; d = d.astype(np.float32); res = []; f32 = petit.reshape(-1, 3).astype(np.float32); DT = D2.T.astype(np.float32); ss = s2.astype(np.float32)
    for i0 in range(0, len(d), 512): co = d[i0:i0 + 512] @ DT; nh2 = (1 + co) / 2; W = (q * q / (nh2 * (q * q - 1) + 1) ** 2) * np.maximum(co, 0) * ss; res.append((W @ f32) / W.sum(1, keepdims=True))
    niv.append(np.concatenate(res).reshape(b, a, 3).astype(np.float64))
# rangé en RVBE dans une seule petite image
def rgbe(x): m = np.maximum(x.max(2), 1e-9); e = np.ceil(np.log2(m)); f = 255.999 / 2 ** e; return np.dstack([np.clip(x * f[:, :, None], 0, 255), e + 128]).astype(np.uint8)
plat = np.concatenate([rgbe(np.maximum(n, 0)).reshape(-1, 4) for n in niv]).tobytes(); open(f'{dos}/{nom}.lum', 'wb').write(plat)
# --- la matière du sol, prise dans la photo même : une vue de dessus, loin du trépied, du côté opposé au soleil ---
N = 1024; az = np.arctan2(-s[0], -s[2]) + np.radians(float(O.get('cap', 0))); cen = np.array([np.sin(az), np.cos(az)]) * float(O.get('loin', 2.7)); u = (np.arange(N) + .5) / N * cote - cote / 2; X, Zz = np.meshgrid(u + cen[0], u + cen[1]); l = np.sqrt(X ** 2 + Zz ** 2); mx = ((np.arctan2(X, Zz) / (2 * np.pi) + .5) * W0 - .5).astype(np.float32); my = ((.5 - np.arctan2(-haut, l) / np.pi) * H0 - .5).astype(np.float32); T = INV(cv2.remap(G, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP) / 255.)
T = T / np.maximum(cv2.GaussianBlur(T, (0, 0), N / 5), 1e-3) * T.mean((0, 1)); mo = T.mean((0, 1))
e = (np.arange(N) + .5) / N; pm = np.clip((np.minimum(e, 1 - e) - .04) / .20, 0, 1); pm = pm * pm * (3 - 2 * pm); w1 = np.minimum(pm[:, None], pm[None]); w1 = w1[:, :, None]; w2 = 1 - w1; T2 = np.roll(T, (N // 2, N // 2), (0, 1)); T = mo + (w1 * (T - mo) + w2 * (T2 - mo)) / np.sqrt(w1 ** 2 + w2 ** 2); T = np.maximum(T, .002)
lt = np.log(T @ [.2126, .7152, .0722]); ht = np.fft.ifft2(np.fft.fft2(lt) * (1 - np.exp(-((np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None] ** 2) * (N / 6) ** 2)))).real; ht = cv2.GaussianBlur(np.pad(ht, 8, mode='wrap').astype(np.float32), (0, 0), 1.0)[8:-8, 8:-8]; ht = np.clip(.5 + ht / (ht.std() * 5), 0, 1)
# l'éclairement moyen du sol, pour que la matière éclairée retombe sur les couleurs de la photo
sol_ciel = np.array(SH[0]) + np.array(SH[1]) - np.array(SH[8]) - np.array(SH[6]); E = E / np.pi; sy = max(.06, s[1])
# un sol clair renvoie environ 28 % de la lumière : on en déduit la force du soleil (les photos la donnent mal), avec toujours une part de ciel
but = mo.mean() / float(O.get('clarte', .28)); c0 = sol_ciel.mean(); force = max(0.0, but - c0) if E.mean() * sy > .15 * c0 else 0.0; force = min(force, c0 * float(O.get('rapport', 5))); ec = E / max(E.mean(), 1e-6); ec = np.clip(ec, .55, 1.6); E = ec * force / sy; E = np.minimum(E, 6 * c0 / sy + 9)
part = E * sy; tot = sol_ciel + part; alb = T / mo * .30; teinte = mo / .30 / tot; pa = float((part / tot).mean())
sr = np.clip(alb / 1.0, 0, 1) ** (1 / 2.2); cv2.imwrite(f'{dos}/{nom}-sol.webp', np.dstack([sr[:, :, ::-1] * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84]); cv2.imwrite(f'{dos}/{nom}-relief.webp', (cv2.resize(ht.astype(np.float32), (N, N)) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
v0, v1 = float(O.get('v0', .03)), float(O.get('v1', .82)); P = cv2.resize(G, (LA, LA // 2), interpolation=cv2.INTER_AREA); a, b = int(v0 * LA / 2) // 32 * 32, int(v1 * LA / 2) // 32 * 32; cv2.imwrite(f'{dos}/{nom}.webp', P[a:b, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, int(O.get('q', 80))])
J = dict(soleil=s.round(4).tolist(), E=E.round(4).tolist(), sh=np.array(SH).round(5).tolist(), v=[a * 2 / LA, b * 2 / LA], haut=haut, cote=cote, teinte=teinte.round(4).tolist(), part=round(pa, 3), sol=mo.round(4).tolist()); json.dump(J, open(f'{dos}/{nom}.json', 'w')); import os; print({x: os.path.getsize(f'{dos}/{nom}{x}') // 1024 for x in ('.webp', '-sol.webp', '-relief.webp', '.lum')}, 'part du soleil', round(pa, 2), 'teinte', teinte.round(2))
