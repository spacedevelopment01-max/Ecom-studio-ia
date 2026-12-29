"""Film 8, « La météo » : des îles dans le ciel, un jour après l'autre, puis une pluie de vidéos."""
import os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-meteo'), [.45, .22, .25, .25, .32, .35, .40], 1.7, [(4, "L'idée", .28), (6, 'Une', .22)])
D = T.coupes([('titre', 0), ('lundi', T(1) - .12), ('mercredi', T(2) - .12), ('dimanche', T(3) - .12), ('clap', T(4) - .14), ('arc', T(4, "L'idée") - .16), ('paie', T(5) - .14), ('pluie', T(6) - .14)]); G = T.G
VUS = [T(4, m) - G['arc'] - .04 for m in ("L'idée", 'texte', 'voix', 'montage')]; TOMBE = T(6, 'Une') - G['pluie'] - .45
def u(t, n): return t / D[n]
REGARD = 60
def titre(t): k = sortie(u(t, 'titre'), 2); return (-2.0 + 1.8 * k, -11.6 + 1.7 * k, 1.6 + .6 * k), (0, 0, 2.95), 38, 11.6 - 1.7 * k, 4
def ile(n, x0, x1, z, vz, d0=11.8, d1=10.4): return lambda t: (lambda k: ((x0 + (x1 - x0) * k, -(d0 + (d1 - d0) * k), z), (0, 0, vz), 38, d0 + (d1 - d0) * k, 5))(sortie(u(t, n), 1.6))
lundi, mercredi, dimanche = ile('lundi', -3.8, -1.7, 4.4, 2.35), ile('mercredi', 3.6, 1.6, 4.2, 2.35), ile('dimanche', -3.2, -1.1, 4.0, 2.2)
def clap(t): k = sortie(u(t, 'clap'), 2); return (0, -12.0 + 2.4 * k, 1.5 + .5 * k), (0, 0, 2.45 - .25 * k), 42, 11.8 - 2.4 * k, 4
def arc(t): k = lisse(u(t, 'arc')); return (-1.5 + 2.9 * k, -13.2 + .7 * k, 2.6), (0, 0, 3.0), 40, 12.4 - .7 * k, 6
def paie(t): k = lisse(u(t, 'paie')); return (1.6 - 1.1 * k, -11.2 + .6 * k, 2.1), (0, 0, 2.75), 42, 11 - .6 * k, 4
def pluie(t): k = lisse(u(t, 'pluie')); return (-1.4 + 2.0 * k, -11.9 + .6 * k, 3.6 - .5 * k), (0, 0, 2.75), 38, 11.7 - .6 * k, 6
CAM = {n: globals()[n] for n in D}
def images(n):
    N = int(round(D[n] * 30)) + 6
    if n == 'arc': return sorted(set(range(0, N + 10, 10)) | {max(0, int(x * 30) + q) for x in VUS for q in (0, 3, 6)})
    if n == 'clap': return sorted(set(range(0, 18, 3)) | set(range(18, N + 8, 8)))
    if n == 'pluie': o = int(TOMBE * 30); return sorted({0, o // 2} | set(range(max(0, o), N + 3, 3)))
    return range(0, N + 10, 10)
