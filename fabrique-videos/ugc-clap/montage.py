"""Le montage de la vidéo « filmée au téléphone ».   python3 montage.py <plan.json> <décors> <écrans> <textes> <vidéo faite par Clap> <sortie.mp4> [--de n --a n] [--images i,j,…]"""
import json, subprocess, sys
from filme import *
A = sys.argv; R = json.load(open(A[1])); DEC, ECR, TXT, VID, OUT = A[2:7]; opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
P = R['phrases']; DUREE = R['duree']; N = round(DUREE * FPS); X0, X1 = R['extrait']; D = functools.lru_cache(8)(lambda n: Decor(f'{DEC}/d-{n}'))
DY = -.5; v3 = lambda x, y, z: np.array((x, y + DY, z), float); K26 = 26 / 36 * H
def entre(t, cles):
    if t <= cles[0][0]: return cles[0][1]
    for (a, u), (b, v) in zip(cles, cles[1:]):
        if t <= b: k = (t - a) / (b - a); k = k * k * (3 - 2 * k); return u + (v - u) * k
    return cles[-1][1]
def viser(pos, cible, roll=0.0):
    z = cible - pos; z = z / np.linalg.norm(z); x = np.cross(z, (0., 0., 1.)); x /= np.linalg.norm(x); return np.stack([x, np.cross(z, x), z], 1) @ tourne(0, 0, roll)
def prise(nom, pos, cible, t, g, ecr, f=K26, force=1.0, roll=0.0, **o):
    d = D(nom); a, p = main(g, t, force); Q = viser(pos, cible, roll) @ tourne(*a); return d.vue(pos + Q @ p, Q, f, ecr, **o)
def pres(ecran_, u, v, dist, cote, haut, t, g, im, **o):
    """le téléphone collé à l'écran : on vise le point (u, v) de l'écran, à « dist » dizaines de cm, un peu de côté et d'en haut (au zoom)"""
    d = D('pres'); c = np.array(d.j['ecrans']['ordi']); q = d.point('ordi', u, v); x = c[1] - c[0]; x /= np.linalg.norm(x); y = c[0] - c[3]; y /= np.linalg.norm(y); pos = d.C + x * cote * .5 + y * haut * .5; return prise('pres', pos, q, t, g, {'ordi': im}, f=float(K26 * np.linalg.norm(q - pos) / dist), **{'force': .75, **o})   # on zoome, sans avancer : les bords restent droits
def lettres(nom, n, t, cles): k = int(round(max(0, min(n, np.interp(t, *zip(*cles)))))); return ecran(f'{ECR}/{nom}-{k:03d}.jpg')
VCAP = {}
def video(s, zoom=1.0):
    k = int(s * 30); c = VCAP.get('c')
    if c is None or k < VCAP['k']: c = VCAP['c'] = cv2.VideoCapture(VID); VCAP['k'] = -1
    while VCAP['k'] < k: ok, VCAP['im'] = c.read(); VCAP['k'] += 1
    return VCAP['im']
def ecran_tel(im, joue=True):
    """la vidéo sur un vrai téléphone : plus haut que 9:16, donc une bande noire en haut et en bas"""
    T = np.zeros((2366, 1080, 3), np.uint8); T[190:2110] = im
    cv2.putText(T, '15:42', (110, 118), cv2.FONT_HERSHEY_DUPLEX, 1.5, (255, 255, 255), 3, cv2.LINE_AA); cv2.rectangle(T, (880, 84), (950, 118), (255, 255, 255), 3, cv2.LINE_AA); cv2.rectangle(T, (886, 90), (930, 112), (255, 255, 255), -1); cv2.ellipse(T, (540, 100), (62, 20), 0, 0, 360, (12, 12, 12), -1, cv2.LINE_AA)
    if not joue: cv2.circle(T, (540, 1150), 120, (30, 30, 30), -1, cv2.LINE_AA); cv2.fillConvexPoly(T, np.int32([[500, 1085], [500, 1215], [612, 1150]]), (255, 255, 255), cv2.LINE_AA)
    return T
g = lambda k, j=0: P[k]['groupes'][j]; CLIC = P[1]['fin'] + .16
def image(i):
    t = i / FPS
    if t < P[1]['debut'] - .04:   # 1 · on s'approche du bureau, la phrase s'écrit
        im = lettres('tape1', 56, t, [(0, 4), (P[1]['debut'], 47)]); return prise('large', v3(entre(t, [(0, 1.25), (3.4, .62)]), entre(t, [(0, -5.75), (3.4, -4.35)]), entre(t, [(0, 4.05), (3.4, 3.35)])), v3(.08, .5, entre(t, [(0, 1.0), (3.4, 1.12)])), t, 1, {'ordi': im}, force=1.25, moire=.02, expo=entre(t, [(0, 1.10), (.5, 1.0)]))
    if t < P[2]['debut'] - .04:   # 2 · collé à l'écran : une seule phrase, puis le clic
        a = P[1]['debut']; im = lettres('tape1', 56, t, [(a - .04, 47), (a + .32, 56)]) if t < CLIC - .22 else ecran(f'{ECR}/tape1-clic.jpg'); u = entre(t, [(a, .27), (a + 1.1, .20), (CLIC - .2, .17)]); w = entre(t, [(a, .46), (a + 1.1, .49), (CLIC, .58)]); return pres('ordi', u, w, entre(t, [(a, 1.86), (CLIC - .3, 1.74), (CLIC, 1.5)]) - (.08 if t > CLIC else 0), .22, .12, t, 4, im, force=.6, moire=.035, net=entre(t, [(a, 3.4), (a + .30, .4), (a + .42, 1.1), (a + .55, 0)]))
    if t < P[3]['debut'] - .04:   # 3 · la carte apparaît sur le plateau
        a = P[2]['debut']; k = 1 if t < a + .75 else 2 if t < a + 1.35 else 3; return prise('cote', v3(entre(t, [(a, 1.66), (a + 2, 1.44)]), entre(t, [(a, -2.52), (a + 2, -2.24)]), 2.22), v3(entre(t, [(a, .18), (a + 1.6, -.14)]), 1.0, 1.02), t, 7, {'ordi': ecran(f'{ECR}/p-idee-{k}.jpg')}, f=K26 * entre(t, [(a + .2, 1.0), (a + 1.6, 1.22)]), moire=.025, force=1.0, expo=entre(t, [(a, 1.12), (a + .3, 1.0)]))
    if t < g(3, 1)['debut'] - .05: a = P[3]['debut']; return pres('ordi', .47, entre(t, [(a, .42), (a + 1.3, .56)]), 1.75, -.3, .05, t, 11, ecran(f'{ECR}/v-faits.jpg'), moire=.035, net=entre(t, [(a, 1.6), (a + .22, 0)]))
    if t < g(3, 2)['debut'] - .05: a = g(3, 1)['debut']; return pres('ordi', entre(t, [(a, .45), (a + 1.0, .53)]), .66, 1.42, .32, .08, t, 14, ecran(f'{ECR}/v-texte.jpg'), moire=.035)
    if t < g(3, 3)['debut'] - .05: a = g(3, 2)['debut']; k = 1 if t < a + .35 else 2 if t < a + .72 else 3; return pres('ordi', .285, .70, entre(t, [(a, 1.35), (a + 1.2, 1.15)]), .25, .1, t, 17, ecran(f'{ECR}/p-voix-{k}.jpg'), moire=.035)
    if t < P[4]['debut'] - .06: a = g(3, 3)['debut']; return pres('ordi', entre(t, [(a, .42), (a + 1.5, .64)]), .52, 1.8, -.25, .05, t, 20, ecran(f'{ECR}/v-deroule.jpg'), moire=.03)
    if t < P[5]['debut'] - .06:   # 5 · le café
        a = P[4]['debut']; return prise('tasse', v3(entre(t, [(a, 2.04), (a + 3, 1.96)]), entre(t, [(a, -3.34), (a + 3, -3.18)]), 2.0), v3(entre(t, [(a, 2.10), (a + 1.6, 2.27)]), .1, .60), t, 23, {'ordi': ecran(f'{ECR}/p-monter-{1 if t < a + 1.4 else 2}.jpg')}, f=entre(t, [(a, 31), (a + 2.4, 34)]) / 36 * H, flou={'ordi': 2.6}, force=.7)
    if t < X0 + 1.42:   # 6 · le téléphone : « c'est ça »
        a = P[5]['debut']; w = video(max(0, t - X0)); q = v3(.12, -1.58, entre(t, [(a, .98), (X0 + 1.42, .84)])); return prise('tel', v3(entre(t, [(a, .19), (X0 + 1.42, .08)]), entre(t, [(a, -3.36), (X0 + 1.42, -3.22)]), entre(t, [(a, 1.93), (X0 + 1.42, 1.86)])), q, t, 26, {'tel': ecran_tel(w, t >= X0), 'ordi': ecran(f'{ECR}/p-fini.jpg')}, f=30 / 36 * H * entre(t, [(a, 1.0), (X0 - .1, 1.12), (X0 + 1.0, 1.52)]), flou={'ordi': 3.5}, moire=0, force=.8)
    if t < P[6]['debut'] - .03: return ('plein', video(t - X0).copy())
    if t < P[7]['debut'] - .05:   # 7 · on zoome sur la grenouille, par à-coups
        a = P[6]['debut']; e = 1.55 if t < g(6, 1)['debut'] - .03 else 2.15; e += .05 * (t - a); im = video(GRENOUILLE).copy(); M = cv2.getRotationMatrix2D((540, 850), -4 if e > 2 else 3, e); M[:, 2] += (0, 130 if e < 2 else 20); return ('plein', cv2.warpAffine(im, M, (L, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT))
    if t < P[8]['debut'] - .05:   # 8 · Clap, sur l'ordi
        a = P[7]['debut']; return prise('fin', v3(entre(t, [(a, -1.35), (a + 4.5, -.75)]), entre(t, [(a, -4.7), (a + 4.5, -3.9)]), entre(t, [(a, 3.4), (a + 4.5, 3.1)])), v3(.12, .5, 1.08), t, 31, {'ordi': ecran(f'{ECR}/p-fini.jpg')}, moire=.02, expo=entre(t, [(a, 1.1), (a + .4, 1.0)]))
    a = P[8]['debut']; z = P[8]['fin']; q = g(8, 2)['debut']; im = lettres('tape2', 49, t, [(a + .5, 0), (z + .05, 49)]); c = max(0, t - z - .16); s = math.exp(-c * 5) * min(1, c * 14)   # 9 · la question suivante… et le chat
    u = entre(t, [(a, .20), (z, .27)]); return pres('ordi', u + s * .30 * math.sin(c * 21) + (.10 * min(1, c * 2.2) if c else 0), .46 - s * .22 * math.cos(c * 17), entre(t, [(a, 1.75), (z, 1.42)]), .3, .1, t, 36, im, moire=.035 if c < .02 else 0, roll=s * 9 * math.sin(c * 15), net=entre(t, [(a, 2.6), (a + .28, 0)]) + (9 * s if c else 0))
GRENOUILLE = opt('--grenouille', 2.78)
_prise = prise
def prise(*a, expo=1.0, net=0.0, **k): return ('film', _prise(*a, **k), expo, net)
CAL = functools.lru_cache(80)(lambda n: cv2.imread(f'{TXT}/{n}.png', cv2.IMREAD_UNCHANGED).astype(np.float32))
def colle(F, n, y, e=1.0, x=0):
    T = CAL(n); q = np.flatnonzero(T[..., 3].any(1)); T = T[q[0]:q[-1] + 1]
    if abs(e - 1) > .004: h, w = T.shape[:2]; T = cv2.warpAffine(T, np.float32([[e, 0, w / 2 * (1 - e)], [0, e, h / 2 * (1 - e)]]), (w, h), flags=cv2.INTER_LINEAR)
    y = int(y - T.shape[0] / 2); a = T[..., 3:] / 255; F[y:y + T.shape[0]] = np.clip(F[y:y + T.shape[0]] * (1 - a) + T[..., :3] * a + .5, 0, 255).astype(np.uint8)
def textes(F, t):
    for k, p in enumerate(P):
        G = p['groupes']; suite = P[k + 1]['debut'] if k + 1 < len(P) else 99
        for j, q in enumerate(G):
            z = G[j + 1]['debut'] - .03 if j + 1 < len(G) else min(p['fin'] + .22, suite - .03, X0 if k == 5 else 99)
            if q['debut'] - (.03 if k + j else 1) <= t < z: u = min(1, (t - q['debut'] + .05) / .13) if k + j else 1; colle(F, f'{k}-{j}', Y.get(k, 1330), .86 + .14 * (1 - (1 - u) ** 3))
    if t < P[1]['debut'] - .04: colle(F, 'titre', 330)
    if P[2]['debut'] <= t < P[4]['fin']: colle(F, 'accelere', 235)
    if X0 + 1.42 <= t < X1: colle(F, 'faite', 1640)
    if t >= P[8]['fin'] + .55: u = min(1, (t - P[8]['fin'] - .55) / .14); colle(F, 'chat', 1395, .8 + .2 * (1 - (1 - u) ** 3))
    if g(7, 0)['debut'] + .3 <= t < P[7]['fin'] + .15: u = min(1, (t - g(7, 0)['debut'] - .3) / .16); colle(F, 'lien', 385, .8 + .2 * (1 - (1 - u) ** 3))
Y = {1: 1530, 3: 1420, 5: 250, 6: 1500, 8: 1395}
def trame(i):
    r = image(i)
    if r[0] == 'film': F = capteur(r[1], i, r[2], r[3])
    else: F = r[1]
    F = np.ascontiguousarray(F); textes(F, i / FPS); return F
if __name__ == '__main__':
    if '--images' in A:
        I = [round(float(x) * FPS) for x in opt('--images', '').split(',')]; c = opt('--colonnes', 6); W = [cv2.resize(trame(i), (324, 576), interpolation=cv2.INTER_AREA) for i in I]; W += [np.zeros_like(W[0])] * (-len(W) % c); cv2.imwrite(OUT, np.vstack([np.hstack(W[k:k + c]) for k in range(0, len(W), c)])); sys.exit()
    a, z = opt('--de', 0), min(N, opt('--a', N)); s = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', OUT], stdin=subprocess.PIPE)
    for i in range(a, z): s.stdin.write(trame(i).tobytes())
    s.stdin.close(); print(z - a, 'images, code', s.wait())
