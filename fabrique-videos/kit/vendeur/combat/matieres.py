# De vraies matières photographiées (Poly Haven, domaine public CC0) → moteur/public/combat/matieres.webp, et la Terre vue de l'espace (NASA, domaine public) → terre.webp
# python matieres.py <dossier des photos> <dossier de sortie>   ; photos : <nom>-c.jpg (couleur), -n.jpg (pente), -r.jpg (rugosité), -h.jpg (hauteur), 1024 × 1024
# Chaque carreau de 512 : en haut pente en x, pente en y, clarté (128 = la moyenne) ; en bas rugosité (128 = la moyenne), hauteur.
import sys, numpy as np, cv2
CARREAUX = ['rock_08', 'rock_boulder_cracked', 'rock_face_03', 'cracked_concrete', 'sandstone_cracks', 'rust_coarse_01', 'rusty_metal_04', 'green_metal_rust']
S, D = sys.argv[1:3]; T = 512; out = np.zeros((2 * T, T * (len(CARREAUX) + 1), 3), np.uint8)
def lire(n): return cv2.resize(cv2.imread(f'{S}/{n}.jpg')[:, :, ::-1].astype(np.float32) / 255, (T, T), interpolation=cv2.INTER_AREA)
def flou(a, s): k = int(s * 3); p = np.pad(a, k, mode='wrap'); return cv2.GaussianBlur(p, (0, 0), s)[k:-k, k:-k]
for i, n in enumerate(CARREAUX):
    c, N, r, h = lire(n + '-c'), lire(n + '-n') * 2 - 1, lire(n + '-r')[:, :, 1], lire(n + '-h')[:, :, 1]
    nz = np.maximum(.2, N[:, :, 2]); gx, gy = -N[:, :, 0] / nz, N[:, :, 1] / nz; gx -= gx.mean(); gy -= gy.mean(); e = np.percentile(np.hypot(gx, gy), 97); gx /= e; gy /= e
    l = (c ** 2.2) @ np.array([.2126, .7152, .0722], np.float32); l = l / flou(l, 90); creux = h - flou(h, 7); creux /= np.abs(creux).max() + 1e-6; l = l * (1 + .5 * np.minimum(0, creux) * 1.6); l /= l.mean(); r = r / r.mean()
    enc = lambda v, k: np.clip(128 + v * k, 0, 255); x = i * T
    out[:T, x:x + T] = np.stack([enc(gx, 64), enc(gy, 64), np.clip(l * 128, 0, 255)], 2); h = (h - h.min()) / (np.ptp(h) + 1e-6); out[T:, x:x + T] = np.stack([np.clip(r * 128, 0, 255), h * 255, h * 255], 2); print(n, 'pente', round(float(e), 2), 'clarté', l.std().round(2), 'rugosité', r.std().round(2))
# une étoffe : un sergé de 48 fils, aux fils un peu inégaux
y, x = np.mgrid[0:T, 0:T].astype(np.float32) / T; r = np.random.default_rng(3); nf = 48; fx, fy = x * nf, y * nf; var = lambda: np.repeat(r.uniform(.75, 1.25, nf), T // nf + 1)[:T].astype(np.float32); dessus = ((np.floor(fx) + np.floor(fy)) % 4 < 2); h = np.where(dessus, np.sqrt(np.maximum(0, 1 - (2 * (fx % 1) - 1) ** 2 * .9)) * var()[None], np.sqrt(np.maximum(0, 1 - (2 * (fy % 1) - 1) ** 2 * .9)) * var()[:, None] * .85); h = flou(h.astype(np.float32), 1.1); gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)), (np.roll(h, -1, 0) - np.roll(h, 1, 0)); e = np.percentile(np.hypot(gx, gy), 97); l = .55 + .6 * h / h.max(); l /= l.mean(); xx = T * len(CARREAUX)
out[:T, xx:] = np.stack([np.clip(128 + gx / e * 64, 0, 255), np.clip(128 + gy / e * 64, 0, 255), np.clip(l * 128, 0, 255)], 2); out[T:, xx:] = 128
cv2.imwrite(f'{D}/matieres.webp', out[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 88])
t = cv2.imread(f'{S}/terre.jpg'); H, W = t.shape[:2]; g = t.max(2) > 22; ys, xs = np.where(g); x0, x1, y0, y1 = np.percentile(xs, .02), np.percentile(xs, 99.98), np.percentile(ys, .02), np.percentile(ys, 99.98); print('disque', x0, x1, y0, y1, W, H)
R = (y1 - y0) / 2; cy = (y0 + y1) / 2; cx = (x0 + x1) / 2; M = np.float32([[1024 / (2 * R), 0, 512 - cx * 1024 / (2 * R)], [0, 1024 / (2 * R), 512 - cy * 1024 / (2 * R)]]); cv2.imwrite(f'{D}/terre.webp', cv2.warpAffine(t, M, (1024, 1024), flags=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 86])
