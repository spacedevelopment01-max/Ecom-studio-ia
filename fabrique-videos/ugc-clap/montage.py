"""Le montage de la vidéo « filmée au téléphone ».   python3 montage.py <plan.json> <décors> <écrans> <textes> <vidéo faite par Clap> <sortie.mp4> [--de n --a n] [--images i,j,…]"""
import json, subprocess, sys
from filme import *
A = sys.argv; R = json.load(open(A[1])); DEC, ECR, TXT, VID, OUT = A[2:7]; opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
P = R['phrases']; DUREE = R['duree']; N = round(DUREE * FPS); X0, X1 = R['extrait'] or (999, 999); D = functools.lru_cache(8)(lambda n: Decor(f'{DEC}/d-{n}'))
DY = -.5; v3 = lambda x, y, z: np.array((x, y + DY, z), float); K26 = 26 / 36 * H
def entre(t, cles):
    if t <= cles[0][0]: return cles[0][1]
    for (a, u), (b, v) in zip(cles, cles[1:]):
        if t <= b: k = (t - a) / (b - a); k = k * k * (3 - 2 * k); return u + (v - u) * k
    return cles[-1][1]
def viser(pos, cible, roll=0.0):
    z = cible - pos; z = z / np.linalg.norm(z); x = np.cross(z, (0., 0., 1.)); x /= np.linalg.norm(x); return np.stack([x, np.cross(z, x), z], 1) @ tourne(0, 0, roll)
def prise(nom, pos, cible, t, g, ecr, f=K26, force=1.0, roll=0.0, bras=1.0, **o):
    d = D(nom); a, p = main(g, t, force); p = p * bras; Q = viser(pos, cible, roll) @ tourne(*a); return d.vue(pos + Q @ p, Q, f, ecr, **o)
def pres(ecran_, u, v, dist, cote, haut, t, g, im, nom='pres', **o):
    """le téléphone collé à l'écran : on vise le point (u, v) de l'écran, à « dist » dizaines de cm, un peu de côté et d'en haut (au zoom)"""
    d = D(nom); c = np.array(d.j['ecrans']['ordi']); q = d.point('ordi', u, v); x = c[1] - c[0]; x /= np.linalg.norm(x); y = c[0] - c[3]; y /= np.linalg.norm(y); pos = d.C + x * cote * .5 + y * haut * .5; return prise(nom, pos, q, t, g, {'ordi': im}, f=float(K26 * np.linalg.norm(q - pos) / dist), **{'force': .75, **o})   # on zoome, sans avancer : les bords restent droits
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
    if t < P[1]['debut'] - .06:   # 1 · la vidéo finie, sur le téléphone ; on recule, l'ordinateur apparaît derrière
        z = P[0]['fin']; return prise('tel', v3(entre(t, [(0, .06), (z, .20)]), entre(t, [(0, -3.24), (z, -3.36)]), entre(t, [(0, 1.87), (z, 1.93)])), v3(.12, -1.58, entre(t, [(0, .86), (z, .99)])), t, 26, {'tel': ecran_tel(video(t)), 'ordi': ecran(f'{ECR}/p-fini.jpg')}, f=30 / 36 * H * entre(t, [(0, 1.20), (z * .8, 1.0)]), flou={'ordi': 3.5}, force=.8, expo=entre(t, [(0, 1.08), (.4, 1.0)]))
    M = g(1, 2)['debut']; mots = [(P[1]['debut'], 0), (M, 9), (P[1]['fin'] - .15, 56)]
    if t < M - .05:   # 2 · on s'approche du bureau : on commence à écrire
        a = P[1]['debut']; return prise('large', v3(entre(t, [(a, 1.15), (a + 3, .66)]), entre(t, [(a, -5.5), (a + 3, -4.4)]), entre(t, [(a, 3.95), (a + 3, 3.4)])), v3(.08, .5, 1.08), t, 1, {'ordi': lettres('tape1', 56, t, mots)}, force=1.1, moire=.02, expo=entre(t, [(a, 1.10), (a + .4, 1.0)]))
    if t < P[2]['debut'] - .04:   # 3 · collé à l'écran : une seule phrase, puis le clic
        a = M; z = P[1]['fin']; im = lettres('tape1', 56, t, mots) if t < CLIC - .22 else ecran(f'{ECR}/tape1-clic.jpg'); u = entre(t, [(a, .20), (z - .1, .27), (CLIC, .19)]); w = entre(t, [(a, .47), (z - .1, .49), (CLIC, .58)]); return pres('ordi', u, w, entre(t, [(a, 1.72), (z - .1, 1.62), (CLIC, 1.42)]) - (.08 if t > CLIC else 0), .22, .12, t, 4, im, force=.6, moire=.035, net=entre(t, [(a, 2.2), (a + .22, 0)]))
    if t < P[3]['debut'] - .04:   # 4 · la carte apparaît sur le plateau
        a = P[2]['debut']; k = 1 if t < a + .6 else 2 if t < a + 1.1 else 3; return prise('cote', v3(entre(t, [(a, 1.66), (a + 2, 1.44)]), entre(t, [(a, -2.52), (a + 2, -2.24)]), 2.22), v3(entre(t, [(a, .18), (a + 1.6, -.14)]), 1.0, 1.02), t, 7, {'ordi': ecran(f'{ECR}/p-idee-{k}.jpg')}, f=K26 * entre(t, [(a + .2, 1.0), (a + 1.6, 1.22)]), moire=.025, force=1.0, expo=entre(t, [(a, 1.12), (a + .3, 1.0)]))
    if t < g(3, 1)['debut'] - .05: a = P[3]['debut']; return pres('ordi', .47, entre(t, [(a, .42), (a + 1.3, .56)]), 1.75, -.3, .05, t, 11, ecran(f'{ECR}/v-faits.jpg'), moire=.035, net=entre(t, [(a, 1.6), (a + .22, 0)]))
    if t < g(3, 2)['debut'] - .05: a = g(3, 1)['debut']; return pres('ordi', entre(t, [(a, .45), (a + 1.0, .53)]), .66, 1.42, .32, .08, t, 14, ecran(f'{ECR}/v-texte.jpg'), moire=.035)
    if t < g(3, 3)['debut'] - .05: a = g(3, 2)['debut']; k = 1 if t < a + .35 else 2 if t < a + .72 else 3; return pres('ordi', .285, .70, entre(t, [(a, 1.35), (a + 1.2, 1.15)]), .25, .1, t, 17, ecran(f'{ECR}/p-voix-{k}.jpg'), moire=.035)
    if t < P[4]['debut'] - .06: a = g(3, 3)['debut']; return pres('ordi', entre(t, [(a, .42), (a + 1.5, .64)]), .52, 1.8, -.25, .05, t, 20, ecran(f'{ECR}/v-deroule.jpg'), moire=.03)
    if t < P[5]['debut'] - .06:   # 5 · le café
        a = P[4]['debut']; return prise('tasse', v3(entre(t, [(a, 2.04), (a + 3, 1.96)]), entre(t, [(a, -3.34), (a + 3, -3.18)]), 2.0), v3(entre(t, [(a, 2.10), (a + 1.6, 2.27)]), .1, .60), t, 23, {'ordi': ecran(f'{ECR}/p-monter-{1 if t < a + 1.2 else 2}.jpg')}, f=entre(t, [(a, 31), (a + 2.4, 34)]) / 36 * H, flou={'ordi': 2.6}, force=.7)
    if t < X0: a = P[5]['debut']; m = g(5, 1)['debut']; return pres('ordi', entre(t, [(a, .30), (m - .2, .42), (m + .5, .62)]), entre(t, [(a, .50), (m - .2, .60), (m + .5, .72)]), entre(t, [(a, 1.85), (m + .5, 1.72)]), .2, .1, t, 29, ecran(f'{ECR}/v-haut.jpg'), moire=.03, net=entre(t, [(a, 1.8), (a + .22, 0)]))   # 6 · validée, prête à publier
    if t < P[6]['debut'] - .05: return ('plein', video(min(t - X0, X1 - X0)).copy())   # 7 · un extrait, avec son vrai son
    if t < P[7]['debut'] - .05:   # 8 · Clap, sur l'ordi
        a = P[6]['debut']; return prise('fin', v3(entre(t, [(a, -1.35), (a + 4.5, -.75)]), entre(t, [(a, -4.7), (a + 4.5, -3.9)]), entre(t, [(a, 3.4), (a + 4.5, 3.1)])), v3(.12, .5, 1.08), t, 31, {'ordi': ecran(f'{ECR}/p-fini.jpg')}, moire=.02, expo=entre(t, [(a, 1.1), (a + .4, 1.0)]))
    a = P[7]['debut']; im = lettres('tape2', 49, t, [(a + .35, 0), (a + 1.6, 13)]); return pres('ordi', entre(t, [(a, .20), (a + 2.5, .17)]), entre(t, [(a, .45), (a + 2.5, .47)]), entre(t, [(a, 1.75), (a + 2.6, 1.38)]), .3, .1, t, 36, im, moire=.035, net=entre(t, [(a, 2.6), (a + .25, 0)]))   # 9 · le champ attend la prochaine idée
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
    if P[1]['debut'] - .06 <= t < g(1, 2)['debut'] - .05: colle(F, 'titre', 330)
    if P[2]['debut'] - .04 <= t < P[4]['fin']: colle(F, 'accelere', 235)
    if X0 <= t < X1: colle(F, 'faite', 1640)
    if g(6, 0)['debut'] + .3 <= t < P[6]['fin'] + .15: u = min(1, (t - g(6, 0)['debut'] - .3) / .16); colle(F, 'lien', 385, .8 + .2 * (1 - (1 - u) ** 3))
Y = {0: 250, 1: 1395, 3: 1420, 5: 1420, 7: 1395}
def trame(i):
    r = image(i)
    if r[0] == 'film': F = capteur(r[1], i, r[2], r[3])
    else: F = r[1]
    F = np.ascontiguousarray(F); textes(F, i / FPS); return F
def principal():
    if '--images' in A:
        I = [round(float(x) * FPS) for x in opt('--images', '').split(',')]; c = opt('--colonnes', 6); W = [cv2.resize(trame(i), (324, 576), interpolation=cv2.INTER_AREA) for i in I]; W += [np.zeros_like(W[0])] * (-len(W) % c); cv2.imwrite(OUT, np.vstack([np.hstack(W[k:k + c]) for k in range(0, len(W), c)])); sys.exit()
    a, z = opt('--de', 0), min(N, opt('--a', N)); s = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', OUT], stdin=subprocess.PIPE)
    for i in range(a, z): s.stdin.write(trame(i).tobytes())
    s.stdin.close(); print(z - a, 'images, code', s.wait())
if __name__ == '__main__': principal()
