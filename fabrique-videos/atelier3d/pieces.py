"""les pièces des jeux, qui s'étirent à toutes les tailles : python pieces.py <nom> …
Toutes sont vues d'un peu dessous (on voit leur tranche du bas), éclairées d'en haut à gauche, posées sur un mur. 1 unité = 100 points."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
O = SP / 'sorties'; O.mkdir(parents=True, exist_ok=True); PENTE = 14.0; COS = math.cos(R(PENTE))

def scene(l, h, marges=(70, 60, 110, 130), ech=72, pente=PENTE, amb=0.42):
    """l x h : la face, en points ; marges : gauche, haut, droite, bas (la place de l'ombre)"""
    g, t, d, b = marges; W, H = l + g + d, h + t + b; neuf(W, H, ech); ciel('#ffffff', amb); aire(-8, -13, 13, 1150, 4.2); aire(9, -13, -1, 120, 8, '#e4eaff')
    cx, cz = (d - g) / 200, (t - b) / 200; o = bpy.data.objects; c = camera(cx, -30 * math.cos(R(pente)), cz / math.cos(R(pente)) - 30 * math.sin(R(pente)), (cx, 0, cz / math.cos(R(pente))), ortho=max(W, H) / 100)
    c.data.sensor_fit = 'AUTO'; attrape_ombre(plan(60, 60, 0, 0, 0, 90)); return W, H
def mat(rug=0.34, vernis=0.4, nom='p'): return matiere(nom, '#d8d8d8', rug, vernis)
def plaque_murale(l, h, r, ep, biseau=0.10, m=None, y0=0.0):
    """l, h, r en unités ; ep : de combien la pièce sort du mur ; y0 : où est le mur"""
    o = dalle(l, h / COS, r, max(0.005, (ep - 2 * biseau) / 2), biseau); o.data.materials.append(m or mat()); o.location = (0, y0 - ep / 2, 0); return o

def touche():
    for nom, ep in (('haut', 0.95), ('mi', 0.50), ('bas', 0.14)):
        scene(460, 170); t = plaque_murale(4.6, 1.7, 0.46, ep, min(0.12, ep * 0.45)); f = face(4.6, 1.7 / COS, -ep); deux(O / f'touche-{nom}', [[t]], {'face': f, 'coins': [150, 120, 190, 190]})
def panneau():
    scene(560, 460, (80, 70, 130, 150)); t = plaque_murale(5.6, 4.6, 0.56, 0.62, 0.12, mat(0.5, 0.15)); deux(O / 'panneau', [[t]], {'face': face(5.6, 4.6 / COS, -0.62), 'coins': [170, 160, 230, 240]})
def enseigne():
    scene(560, 460, (80, 70, 130, 150)); c = plaque_murale(5.6, 4.6, 0.62, 0.70, 0.14); f = plaque_murale(5.06, 4.06, 0.40, 0.12, 0.05, mat(0.55, 0.05), -0.66); deux(O / 'enseigne', [[c], [f]], {'face': face(5.6, 4.6 / COS, -0.70), 'dedans': face(5.06, 4.06 / COS, -0.78), 'coins': [170, 160, 230, 240]})
def vitrine():
    """un cadre épais et, derrière, un creux profond : l'image ou l'objet se pose au fond ; l'ombre du cadre tombe dessus"""
    scene(560, 460, (80, 70, 130, 150)); H = 4.6 / COS; h2 = 4.04 / COS; m = mat()
    c = plaque([(0, 0, 5.6, H, 0.62), (0, 0, 5.04, h2, 0.40)], 0.27, 0.10); c.data.materials.append(m); c.location.y = -0.37
    f = dalle(5.34, 4.34 / COS, 0.52, 0.01, 0.01); f.location.y = -0.05; f.data.materials.append(mat(0.8, 0)); deux(O / 'vitrine', [[c], [f]], {'face': face(5.6, H, -0.74), 'dedans': face(5.04, h2, -0.74), 'coins': [170, 160, 230, 240]})
def pastille():
    scene(100, 100, (30, 26, 44, 50), 96); t = plaque_murale(1.0, 1.0, 0.5, 0.26, 0.09); deux(O / 'pastille', [[t]], {'face': face(1.0, 1.0 / COS, -0.26)})
def tuile():
    scene(300, 300, (50, 44, 84, 100)); t = plaque_murale(3.0, 3.0, 0.40, 0.62, 0.12, mat(0.42, 0.25)); deux(O / 'tuile', [[t]], {'face': face(3.0, 3.0 / COS, -0.62), 'coins': [110, 104, 144, 160]})
def rail():
    """un rail creusé dans une barre : les jauges, les comptes"""
    scene(520, 110, (50, 40, 80, 90)); h = 1.1 / COS; m = mat(); c = plaque([(0, 0, 5.2, h, 0.55), (0, 0, 4.92, h - 0.28, 0.41)], 0.14, 0.07); c.data.materials.append(m); c.location.y = -0.21
    f = dalle(5.06, h - 0.14, 0.48, 0.01, 0.01); f.location.y = -0.03; f.data.materials.append(mat(0.8, 0)); deux(O / 'rail', [[c], [f]], {'face': face(5.2, h, -0.42), 'dedans': face(4.92, h - 0.28, -0.42), 'coins': [130, 90, 160, 140]})
def lampe():
    scene(120, 120, (24, 20, 40, 44), 96); m = matiere('bague', '#c9c9c9', 0.28, 0, 0.9); b = plaque_murale(1.2, 1.2, 0.6, 0.20, 0.07, m); d = boule(0.46); d.scale = (1, 0.62, 1 / COS); d.location = (0, -0.16, 0); d.data.materials.append(matiere('verre', '#d8d8d8', 0.12, 0.8)); deux(O / 'lampe', [[d], [b]], {'face': face(1.2, 1.2 / COS, -0.2)})
def chrono():
    scene(320, 320, (50, 110, 90, 100), 96); m = mat(0.25, 0.6); A = []
    b = tore(1.42, 0.20); b.rotation_euler = (R(90), 0, 0); b.location.y = -0.42; b.scale = (1, 1, 1.5); b.data.materials.append(m); A.append(b)
    dos = cylindre(1.5, 0.5, 0.12); poser(dos, 0, -0.27, 0, 90, m=m); A.append(dos); cad = cylindre(1.36, 0.08, 0.02); poser(cad, 0, -0.55, 0, 90, m=mat(0.6, 0.1))
    T = []
    for a, r, h, d in ((0, 0.22, 0.34, 1.86), (0, 0.34, 0.22, 2.06), (38, 0.16, 0.30, 1.82), (38, 0.24, 0.16, 2.0), (-38, 0.16, 0.30, 1.82), (-38, 0.24, 0.16, 2.0)):
        c = cylindre(r, h, 0.05, 64); poser(c, math.sin(R(a)) * d, -0.34, math.cos(R(a)) * d, 0, a, 0, m=m); T.append(c)
    deux(O / 'chrono', [A, [cad], T], {'face': face(3.2, 3.2, -0.6), 'cadran': face(2.72, 2.72, -0.59)})

def arcade():
    """le gros bouton rond d'une borne de jeu, dans sa bague de métal : relevé, à mi-course, enfoncé"""
    for nom, d in (('haut', 0.0), ('mi', 0.30), ('bas', 0.58)):
        scene(360, 360, (60, 60, 110, 120), 84); ba = tourner([(1.46, 0.0), (1.80, 0.0), (1.80, 0.30), (1.74, 0.44), (1.64, 0.50), (1.54, 0.46), (1.49, 0.36), (1.47, 0.0)]); ba.rotation_euler = (R(90), 0, 0); ba.data.materials.append(matiere('bague', '#d0d0d0', 0.24, 0.2, 0.85))
        P = [(0, 1.30), (0.35, 1.29), (0.70, 1.25), (0.98, 1.17), (1.20, 1.04), (1.34, 0.86), (1.41, 0.64), (1.42, 0.40), (1.42, 0.0)][::-1]; do = tourner([(r, h) for r, h in P]); do.rotation_euler = (R(90), 0, 0); do.location.y = d; do.data.materials.append(mat(0.22, 0.6))
        for q in do.data.polygons: q.use_smooth = True
        deux(O / f'arcade-{nom}', [[do], [ba]], {'face': face(3.6, 3.6, -0.3), 'dome': [*vue((0, -1.15 + d, 0)), *vue((1.42, -0.5 + d, 0))]})

# --- les pièces posées sur un sol, vues d'un peu dessus ---
def sol_scene(W, H, haut, pente=16.0, ech=72, amb=0.42):
    """haut : à quelle hauteur de l'image (en points depuis le bas) est le sol sous l'objet"""
    neuf(W, H, ech); ciel('#ffffff', amb); aire(-8, -11, 14, 1150, 4.2); aire(9, -13, 4, 120, 8, '#e4eaff'); z = (H / 2 - haut) / 100 / math.cos(R(pente))
    c = camera(0, -30 * math.cos(R(pente)), z + 30 * math.sin(R(pente)), (0, 0, z), ortho=max(W, H) / 100); c.data.sensor_fit = 'AUTO'; attrape_ombre(plan(80, 80, 0, 0, 0)); return W, H
def buzzer():
    """le gros bouton de plateau : un dôme sur son socle, relevé puis enfoncé"""
    for nom, z in (('haut', 0.0), ('mi', -0.26), ('bas', -0.52)):
        sol_scene(620, 520, 170, 34, 84); m = mat(0.3, 0.5); ba = tourner([(0, 0), (2.36, 0), (2.44, 0.10), (2.40, 0.62), (2.26, 0.80), (2.02, 0.84), (1.96, 0.78), (1.94, 0.40), (0, 0.40)]); ba.data.materials.append(matiere('socle', '#cfcfcf', 0.45, 0.2))
        P = [(0, 2.02), (0.4, 2.0), (0.8, 1.93), (1.16, 1.80), (1.46, 1.60), (1.68, 1.34), (1.80, 1.06), (1.84, 0.84), (1.84, 0.3)]; d = tourner(P[::-1]); d.location.z = z; d.data.materials.append(m)
        for q in d.data.polygons: q.use_smooth = True
        deux(O / f'buzzer-{nom}', [[d], [ba]], {'dome': [*vue((0, 0, 1.5 + z)), *vue((1.84, 0, 0.84 + z))]})
def socle():
    sol_scene(640, 300, 90, 13, 84); a = cylindre(2.3, 0.62, 0.09); poser(a, 0, 0, 0.31, m=mat(0.4, 0.3)); b = cylindre(1.95, 0.26, 0.07); poser(b, 0, 0, 0.75, m=mat(0.4, 0.3)); deux(O / 'socle', [[a], [b]], {'dessus': vue((0, 0, 0.88)), 'large': [vue((-1.95, 0, 0.88))[0], vue((1.95, 0, 0.88))[0]], 'pied': vue((0, 0, 0))})
def colonne():
    """une haute colonne ronde (elle monte et descend comme un piston) : son dessus clair, son bord, son grand devant lisse où s'écrit un nom"""
    sol_scene(620, 640, 70, 7, 84); a = cylindre(2.42, 5.2, 0.09); poser(a, 0, 0, 2.2, m=mat(0.42, 0.25)); b = tore(2.36, 0.13); b.location = (0, 0, 4.80); b.data.materials.append(mat(0.3, 0.5)); d = cylindre(2.1, 0.10, 0.04); poser(d, 0, 0, 4.86, m=mat(0.4, 0.3))
    deux(O / 'colonne', [[a], [b, d]], {'dessus': vue((0, 0, 4.92)), 'large': [vue((-2.42, 0, 4.8))[0], vue((2.42, 0, 4.8))[0]], 'pied': vue((0, -2.42, 3.2))})
def tube():
    """un tube plein, brillant : ce qui remplit une jauge"""
    scene(520, 90, (40, 40, 50, 60), 84); h = 0.8 / COS; b = cylindre(0.40, 4.2, 0.0, 96); poser(b, 0, -0.10, 0, 0, 90, 0, m=mat(0.22, 0.7)); b.scale = (1, 1, 1); L = [b]
    for sg in (-1, 1): q = boule(0.40, 64); q.location = (sg * 2.1, -0.10, 0); q.data.materials.append(mat(0.22, 0.7)); L.append(q)
    deux(O / 'tube', [L], {'face': face(5.0, h, -0.3), 'coins': [120, 60, 140, 70]})
def bloc():
    """un gros cube posé, dont on voit le dessus : les marches, les socles carrés, les barres"""
    sol_scene(860, 560, 120, 16, 72); b = boite(4.2, 2.6, 3.4, 0.10); poser(b, 0, 0, 1.7, m=mat(0.45, 0.2)); deux(O / 'bloc', [[b]], {'face': [vue((-2.1, -1.3, 3.4))[0], vue((-2.1, -1.3, 3.4))[1], round(vue((2.1, -1.3, 0))[0] - vue((-2.1, -1.3, 0))[0], 1), round(vue((0, -1.3, 0))[1] - vue((0, -1.3, 3.4))[1], 1)], 'dessus': round(vue((0, -1.3, 3.4))[1] - vue((0, 1.3, 3.4))[1], 1), 'coins': [250, 170, 310, 150]})
def metre():
    """le boîtier d'un mètre ruban, posé debout : le ruban sort en bas, à gauche"""
    scene(270, 250, (50, 40, 80, 80), 84); b = plaque_murale(2.5, 2.3, 0.66, 1.0, 0.20, mat(0.46, 0.2)); b.location.z = 0.05; g = plaque_murale(2.62, 0.34, 0.12, 1.06, 0.06, mat(0.5, 0.1)); g.location.z = -0.80
    r = cylindre(0.70, 0.30, 0.05); poser(r, 0.0, -0.93, 0.26, 90, m=mat(0.3, 0.5)); q = tore(0.70, 0.05); poser(q, 0.0, -1.06, 0.26, 90, m=matiere('bague', '#d8d8d8', 0.25, 0, 0.9)); l = boite(0.34, 0.5, 0.42, 0.06); poser(l, -1.28, -0.55, -0.98, m=matiere('fer', '#d8d8d8', 0.3, 0, 0.9))
    deux(O / 'metre', [[b], [r], [g, l, q]], {'face': face(2.5, 2.3 / COS, -1.0)})
def loupe():
    """une grande loupe, vue de face : son verre est vide (le moteur y montre ce qu'elle grossit)"""
    scene(740, 740, (60, 50, 110, 130), 84, 0); x, z = -0.67, 0.67; q = math.cos(R(45))
    a = tore(2.74, 0.23); poser(a, x, -0.62, z, 90, e=(1, 1, 1.15), m=mat(0.3, 0.6)); b = tore(2.50, 0.07); poser(b, x, -0.80, z, 90, m=matiere('bague', '#d8d8d8', 0.22, 0, 0.9))
    c = cylindre(0.24, 0.7, 0.05); poser(c, x + 3.24 * q, -0.62, z - 3.24 * q, 0, -45, 0, m=matiere('col', '#d8d8d8', 0.22, 0, 0.9)); m = cylindre(0.38, 2.1, 0.16); poser(m, x + 4.5 * q, -0.62, z - 4.5 * q, 0, -45, 0, m=mat(0.34, 0.5))
    deux(O / 'loupe', [[a, m], [b, c]], {'face': face(7.4, 7.4, -0.6), 'dedans': face(5.02, 5.02, -0.6, x, z)})
def feuille():
    """une feuille de papier posée sur la table : deux coins se relèvent un peu ; elle s'étire à la taille du texte"""
    scene(900, 520, (90, 70, 130, 150), 96, 0, 0.55); n, q = 240, 140; L, H = 9.0, 5.2; V, F = [], []
    lisse = lambda v: (lambda w: w * w * (3 - 2 * w))(max(0.0, min(1.0, v)))
    for j in range(q + 1):
        for i in range(n + 1):
            x, z = -L / 2 + L * i / n, -H / 2 + H * j / q; d = ((L / 2 - x) + (z + H / 2)) / 1.9; e = ((x + L / 2) + (H / 2 - z)) / 1.5; b = 0.03 * math.sin(x * 3.1) * lisse((abs(z) - 1.9) / 0.7)
            V.append((x - 0.10 * lisse(1 - d), -0.05 - 0.62 * lisse(1 - d) ** 1.4 - 0.30 * lisse(1 - e) ** 1.4 - abs(b), z + 0.10 * lisse(1 - d)))
    for j in range(q):
        for i in range(n): k = j * (n + 1) + i; F.append((k, k + 1, k + n + 2, k + n + 1))
    me = bpy.data.meshes.new('feuille'); me.from_pydata(V, [], F); o = bpy.data.objects.new('feuille', me); bpy.context.scene.collection.objects.link(o); lisse_ = [setattr(p, 'use_smooth', True) for p in me.polygons]
    o.data.materials.append(matiere('papier', '#d8d8d8', 0.92, 0, bosse=(140, 0.05))); deux(O / 'feuille', [[o]], {'face': face(9.0, 5.2, -0.05), 'coins': [230, 190, 330, 350]})
def epingle():
    """l'épingle d'une carte : une boule sur sa tige, plantée de biais, avec son ombre"""
    neuf(460, 340, 96); ciel('#ffffff', 0.42); aire(-8, -9, 15, 1150, 3.4); aire(9, -9, 6, 120, 8, '#e4eaff'); c = camera(0.9, -14, 26, (0.9, 0.95, 0), ortho=4.6); c.data.sensor_fit = 'AUTO'; attrape_ombre(plan(60, 60, 0, 0, 0))
    t = cylindre(0.045, 1.9, 0, 32); poser(t, 0.0, 0.30, 0.90, -18, 0, 0, m=matiere('acier', '#cfcfcf', 0.2, 0, 1)); b = boule(0.52); b.location = (0, 0.62, 1.95); b.data.materials.append(mat(0.2, 0.7)); deux(O / 'epingle', [[b], [t]], {'pointe': vue((0, 0, 0)), 'boule': vue((0, 0.62, 1.95))})

if __name__ == '__main__':
    for q in sys.argv[1:]:
        try: globals()[q]()
        except Exception as e: print('RATE', q, repr(e)[:300], flush=True)
