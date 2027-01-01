"""« Le coffre » : une porte blindée géante dont les verrous rentrent sur la musique. Derrière, un couloir d'or ; quatre tiroirs s'ouvrent, les vidéos en sortent, un lingot
« −40 % » tombe, et la porte se referme. Usage : python coffre.py <dossier> <images a-b ou liste> [échantillons] [échelle %]"""
import json, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI)]
ARG = sys.argv[1:]; sys.argv = sys.argv[:1]
from commun import *
TPS = json.loads((ICI / 'temps.json').read_text())['coffre']; ECH = int(ARG[2]) if len(ARG) > 2 else 6; PC = int(ARG[3]) if len(ARG) > 3 else 50
VERR, OUV, ENT, TIR, CLAP_, LING, FERM, FIN_ = (TPS[k] for k in ('verrous', 'ouvre', 'entre', 'tiroirs', 'clap', 'lingot', 'ferme', 'fin'))
neuf(); matieres(); mat('orvif', Base_Color=(1., .76, .30), Metallic=1., Roughness=.26); mat('blinde', Base_Color=(.34, .40, .46), Metallic=1., Roughness=.30, Anisotropic=.6); mat('bleuacier', Base_Color=(.055, .10, .15), Metallic=1., Roughness=.28); mat('chromepoli', Base_Color=(.74, .78, .82), Metallic=1., Roughness=.07); mat('lingot', Base_Color=(1., .74, .26), Metallic=1., Roughness=.20); mat('laquerouge', Base_Color=(.20, .0015, .010), Roughness=.24, Specular_IOR_Level=.5, Coat_Weight=1., Coat_Roughness=.03)
MAT['orpoli'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1., .74, .30, 1); mat('rouge', Base_Color=(.50, .004, .010), Roughness=.50, Specular_IOR_Level=.25); mat('sol', Base_Color=(.012, .016, .022), Roughness=.10, Specular_IOR_Level=.7); MAT['chaud'] = lumineux('chaud', (1., .74, .38), 9.); MAT['chaud'].cycles.emission_sampling = 'NONE'; MAT['voyant'] = lumineux('voyant', (1., .05, .03), 14.); MAT['voyant'].cycles.emission_sampling = 'NONE'
C_ = Vector((0, 0, 4.0)); R0 = 3.05   # le centre de la porte et son rayon
# ------------------------------------------------ le mur blindé et l'encadrement (le mur est à y = 0, on regarde vers +y)
mur = vide('mur'); mur.location = C_; mur.rotation_euler = (PI / 2, 0, 0)
L_, H_ = 13., 20.; objet('plaque', decoupe([[(-L_, -H_), (L_, -H_), (L_, H_), (-L_, H_)], rond(R0 + .62, 160)[::-1]], .5, .04, 2, 40), 'bleuacier', mur, (0, 0, -.25))
for a, b, z0, z1, m in ((R0 + .05, R0 + .95, -.9, .22, 'blinde'), (R0 + .30, R0 + .46, .2, .30, 'orpoli'), (R0 + .74, R0 + .82, .2, .27, 'chromepoli')): anneau(a, b, z0, z1, m, mur, b=.05)
vis = decoupe([[(.13 * math.cos(TAU * k / 6), .13 * math.sin(TAU * k / 6)) for k in range(6)]], .16, .03, 2, 30)
for k in range(32): a = TAU * (k + .5) / 32; o = objet('vis', vis, 'chromepoli', mur, ((R0 + .60) * math.cos(a), (R0 + .60) * math.sin(a), .28)); o.rotation_euler = (0, 0, al(k) * 2)
for sx in (-1, 1):
    for z in (-5.2, 5.2): dalle(5.4, 2.6, .22, .2, .05, 'blinde', mur, (sx * 3.0, z, .05))
# ------------------------------------------------ la porte
gond = vide('gond'); gond.location = (-R0 - .35, -.10, C_.z); porte = vide('porte', gond, (R0 + .35, 0, 0)); porte.rotation_euler = (PI / 2, 0, 0)
tour(arrondi([(0, -1.5), (2.55, -1.5), (2.62, -.9), (2.86, -.85), (2.9, -.35), (R0, -.3), (R0, .16), (2.78, .24), (2.62, .12), (2.2, .12), (2.12, .26), (1.72, .30), (1.66, .18), (0, .18)], .04), 192, 'blinde', porte)
anneau(2.20, 2.62, .08, .17, 'bleuacier', porte, b=.02); anneau(1.60, 1.70, .2, .34, 'orpoli', porte, b=.02); anneau(2.66, 2.76, .2, .28, 'orpoli', porte, b=.02)
for k in range(24): a = TAU * k / 24; objet('vis', vis, 'chromepoli', porte, (2.41 * math.cos(a), 2.41 * math.sin(a), .20))
for k in range(3):   # les charnières massives
    z = (-1.9, 0, 1.9)[k]; tour(arrondi([(0, -.42), (.34, -.42), (.34, .42), (0, .42)], .06), 48, 'chromepoli', gond, (0, -.20, z)); o = dalle(1.7, .5, .22, .08, .04, 'blinde', gond, (.85, -.34, z)); o.rotation_euler = (PI / 2, 0, 0)
# les verrous : douze barres qui traversent la porte et rentrent une à une
barres = []
for k in range(12):
    a = TAU * (k + .5) / 12; p = vide('pv', porte); p.rotation_euler = (0, 0, a); b = vide('b', p); c = tour(arrondi([(0, 0), (.13, 0), (.13, 1.5), (.09, 1.56), (0, 1.56)], .03), 32, 'chromepoli', b); c.rotation_euler = (0, PI / 2, 0); c.location = (1.85, 0, .42); dalle(.5, .46, .30, .06, .03, 'bleuacier', p, (2.05, 0, .36)); dalle(.34, .46, .34, .06, .03, 'blinde', mur, ((R0 + .42) * math.cos(a), (R0 + .42) * math.sin(a), .40)).rotation_euler = (0, 0, a); barres.append(b)
# le volant à cinq branches et le cadran à chiffres
volant = vide('volant', porte, (0, 0, .86)); o = tour(arrondi([(1.14, -.09), (1.32, -.09), (1.32, .09), (1.14, .09)], .085, 8), 128, 'orvif', volant, ferme=True, angle=60)
for k in range(5):
    a = TAU * k / 5; c = tour(arrondi([(0, 0), (.075, 0), (.060, 1.0), (.085, 1.5), (0, 1.5)], .02), 24, 'chromepoli', volant); c.rotation_euler = (0, PI / 2, a); g = tour(arrondi([(0, -.16), (.13, -.13), (.16, .0), (.13, .14), (0, .17)], .05), 32, 'orpoli', volant, (1.56 * math.cos(a), 1.56 * math.sin(a), 0)); g.rotation_euler = (0, PI / 2, a)
tour(arrondi([(0, -.7), (.42, -.7), (.42, .12), (.30, .20), (0, .22)], .04), 64, 'chromepoli', volant)
cad = vide('cadran', porte, (0, 0, 1.10)); tour(arrondi([(0, 0), (.62, 0), (.62, .10), (.50, .16), (.30, .16), (.26, .34), (0, .36)], .025), 96, 'laque', cad)
for k in range(50): a = TAU * k / 50; l = .10 if k % 5 == 0 else .05; dalle(l, .012, .02, .004, .002, 'ivoire', cad, ((.585 - l / 2) * math.cos(a), (.585 - l / 2) * math.sin(a), .125)).rotation_euler = (0, .0, a)
# ------------------------------------------------ le couloir d'or derrière la porte
FOND = 37.6; LC = 3.3; DY = 7.6
me = D.meshes.new('sol'); me.from_pydata([(-LC - 1, .6, 0), (LC + 1, .6, 0), (LC + 1, FOND + 1, 0), (-LC - 1, FOND + 1, 0)], [], [(0, 1, 2, 3)]); objet('sol', me, 'sol')
face = decoupe([[(x, y) for x, y in ((-.72, -.42), (.72, -.42), (.72, .42), (-.72, .42))]], .16, .035, 2, 30); bouton = tour(arrondi([(0, 0), (.05, 0), (.05, .08), (.10, .10), (.10, .16), (0, .18)], .02), 24, 'orpoli'); bouton.hide_render = True
casiers = []
for cote in (-1, 1):
    for i in range(24):
        for j in range(8):
            y, z = 1.55 + 1.5 * i, .55 + .90 * j; o = objet('casier', face, None, None, (cote * LC, y, z)); o.rotation_euler = (PI / 2, 0, -cote * PI / 2); b = D.objects.new('bouton', bouton.data); lie(b); b.parent = o; b.location = (0, 0, .08); casiers.append((cote, i, j, o))
face.materials.clear(); face.materials.append(MAT['orvif'])
for cote in (-1, 1):
    me = D.meshes.new('paroi'); me.from_pydata([(cote * (LC + .12), .6, 0), (cote * (LC + .12), FOND, 0), (cote * (LC + .12), FOND, 8), (cote * (LC + .12), .6, 8)], [], [(0, 1, 2, 3)]); objet('paroi', me, 'laque')
    for z in (.06, 7.72): o = objet('bande', decoupe([[(-.03, .6), (.03, .6), (.03, FOND), (-.03, FOND)]], .03, .005), 'chaud', None, (cote * (LC - .14), 0, z))
for i in range(12): o = dalle(2 * LC + .2, .26, .30, .03, .02, 'orpoli', None, (0, 2.3 + 3. * i, 7.9)); dalle(2.4, .10, .05, .02, .01, 'chaud', None, (0, 2.3 + 3. * i, 7.72))
me = D.meshes.new('plafond'); me.from_pydata([(-LC - 1, .6, 8.05), (LC + 1, .6, 8.05), (LC + 1, FOND, 8.05), (-LC - 1, FOND, 8.05)], [], [(0, 1, 2, 3)]); objet('plafond', me, 'laque')
me = D.meshes.new('bout'); me.from_pydata([(-LC - 1, FOND, 0), (LC + 1, FOND, 0), (LC + 1, FOND, 8.1), (-LC - 1, FOND, 8.1)], [], [(0, 1, 2, 3)]); objet('bout', me, 'laque')
for k in range(9): anneau(3.1 - .34 * k, 3.1 - .34 * k + .09, 0, .12, 'chaud' if k % 2 == 0 else 'orvif', (q_ := vide('rosace', None, (0, FOND - .1, 4.0))), b=.02); q_.rotation_euler = (PI / 2, 0, 0)   # au fond, une rosace de lumière
# ------------------------------------------------ les quatre grands tiroirs, les vidéos qui en sortent, et la haie de téléphones
NOMS = ['peur', 'quiz', 'motion', 'dessinvie', 'carte', 'course', 'emojis', 'mannequins', 'top', 'objets', 'illusion', 'dessin']; TEL = []
TYS = [7.6 + DY, 10.2 + DY, 12.8 + DY, 15.4 + DY]; GRANDS = []
for k, y in enumerate(TYS):
    cote = (-1) ** (k + 1); v = vide(f'tiroir{k}'); v.location = (cote * (LC - .05), y, 2.35); v.rotation_euler = (PI / 2, 0, -cote * PI / 2); dalle(2.30, 1.75, .24, .10, .05, 'orpoli', v, (0, 0, .12)); dalle(1.9, 1.35, .06, .06, .02, 'laque', v, (0, 0, .26)); dalle(2.1, .10, 2.2, .03, .02, 'orvif', v, (0, -.72, -1.1)); [dalle(.08, 1.3, 2.2, .03, .02, 'orvif', v, (s_ * 1.02, -.10, -1.1)) for s_ in (-1, 1)]
    c = tour(arrondi([(.16, -.03), (.24, -.03), (.24, .03), (.16, .03)], .02), 48, 'chromepoli', v, (0, 0, .36), True); t, va = telephone(f't{k}', NOMS[k], 1.0, 20 * k); GRANDS.append((cote, v, t, va))
HAIE = []
for k in range(16): t, va = telephone(f'h{k}', NOMS[(4 + k) % 12], 1.0, 17 * k % 120); HAIE.append((t, va))
# ------------------------------------------------ le clap et le lingot
clap, bras = le_clap(None, 1.05, 'laquerouge', 'orvif'); soc = vide('soc'); tour(arrondi([(0, 0), (1.5, 0), (1.5, .18), (1.2, .26), (1.05, 1.0), (1.3, 1.1), (1.3, 1.3), (0, 1.3)], .05), 96, 'chromepoli', soc); anneau(1.06, 1.14, .50, .62, 'orpoli', soc)
ling = vide('lingot'); me = D.meshes.new('l'); a_, b_, h_ = 2.35, 1.10, 1.05; q = .80; me.from_pydata([(-a_, -b_, 0), (a_, -b_, 0), (a_, b_, 0), (-a_, b_, 0), (-a_ * .9, -b_ * q, h_), (a_ * .9, -b_ * q, h_), (a_ * .9, b_ * q, h_), (-a_ * .9, b_ * q, h_)], [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); b = bmesh.new(); b.from_mesh(me); bmesh.ops.bevel(b, geom=list(b.edges) + list(b.verts), offset=.07, segments=3, profile=.5, affect='EDGES'); b.to_mesh(me); b.free(); objet('l', lisse(me, 40), 'lingot', ling)
titre('−40 %', 1.36, .16, .022, 'rouge', ling, (0, -.02, h_ + .04)); poudre, va_p, g_ = poussiere(420, .018, 'orpoli', 4); DIR = g_.normal(0, 1, (420, 3)); DIR[:, 2] = np.abs(DIR[:, 2]) * .9
# ------------------------------------------------ lumières : froides dehors, chaudes dedans
for loc, vers, l, h, w, c in (((-6, -9, 11), (0, 0, 4), 3.0, 9, 1500, (.62, .80, 1.)), ((7.5, -7, 6), (0, 0, 4), 1.6, 10, 1150, (.80, .90, 1.)), ((0, -10, 13), (0, 0, 5), 9, 2.2, 1000, (.72, .86, 1.)), ((-3, -8, -.5), (0, 0, 3), 7, 1.0, 320, (1., .62, .30))): boite(loc, vers, l, h, w, c)
LUM = [boite((0, y, 7.5), (0, y, 0), 4.5, 3.2, w, (1, .90, .74)) for y, w in ((3.5, 900), (9.5, 900), (15.5, 900), (21.5, 900), (29.5, 1000))]; FACE = boite((0, 14.5 + DY, 5.2), (0, 23 + DY, 2.4), 4.5, 3., 420, (1, .93, .84)); contre = boite((0, 27 + DY, 5.5), (0, 0, 3.6), 5, 5, 700, (1, .76, .42))
t_ = bpy.context.scene.world.node_tree.nodes['Background']; t_.inputs[0].default_value = (.020, .030, .045, 1)
pose = camera(36); E = ENT
VA = route([(-.35, (1.5, -7.2, 3.1), (.05, 0, 4.1), 34, .05), (VERR + .9, (-.9, -6.3, 3.6), (0, 0, 4.0), 34, -.03), (OUV, (.5, -8.6, 3.4), (0, 0, 4.1), 33, .02), (OUV + .85, (1.1, -6.6, 3.4), (0, 4, 3.9), 30, .0), (E + .55, (.5, 1.0, 3.3), (0, 12, 3.6), 26, -.05), (5.5, (-.9, 4.0, 2.5), (.5, 13, 3.9), 27, .10), (7.1, (.5, 7.2, 4.4), (-.4, 17, 3.6), 28, -.10), (TIR[0], (.55, 2.8 + DY, 2.9), (-1.0, 9.0 + DY, 3.9), 28, .05), (TIR[1], (-.60, 5.4 + DY, 3.2), (1.0, 11.6 + DY, 3.9), 28, -.05), (TIR[2], (.60, 8.0 + DY, 2.9), (-1.0, 14.2 + DY, 3.9), 28, .05), (TIR[3], (-.55, 10.6 + DY, 3.2), (1.0, 16.9 + DY, 3.9), 27, -.05), (CLAP_, (.3, 15.6 + DY, 2.6), (0, 25. + DY, 4.1), 29, .02), (LING - .35, (-.6, 16.8 + DY, 3.4), (0, 24 + DY, 3.0), 30, .0), (LING + .25, (.35, 16.6 + DY, 4.0), (0, 22.5 + DY, 1.7), 30, -.03), (FERM - .25, (-.5, 15.4 + DY, 4.4), (0, 22.5 + DY, 1.8), 30, .03)])
VB = route([(FERM - .05, (2.4, -6.4, 3.2), (0, 0, 4.1), 31, -.04), (FERM + 1.3, (-.7, -8.2, 3.4), (0, 0, 4.2), 32, .03), (FIN_ + .3, (.4, -9.3, 3.5), (0, 0, 4.35), 33, .0)])
def anim(t):
    fer = t >= FERM   # le retour dehors, devant la porte qui se referme
    for k, b in enumerate(barres):
        a = VERR + .09 * k; x = ress((t - a) / .30, 2., 7) if not fer else 1 - ress((t - FERM - 2.0 - .05 * k) / .30, 2., 7); b.location = (-.86 * min(1.05, max(0, x)), 0, 0)
    tv = t - VERR + .55; volant.rotation_euler = (0, 0, -TAU * .9 * sort(tv / 1.5, 2) if not fer else -TAU * .9 * (1 - doux((t - FERM - .9) / 1.6))); cad.rotation_euler = (0, 0, sum((-1) ** k * 2.1 * doux((t + .3 - .42 * k) / .36) for k in range(5)))
    o = (1.95 * doux((t - OUV) / 1.35) + .02 * math.sin(9 * max(0, t - OUV))) if not fer else 1.15 * (1 - sort((t - FERM) / 2.0, 2)) + .10; gond.rotation_euler = (0, 0, -o)
    for k, (cote, v, tel, va) in enumerate(GRANDS):
        a = TIR[k]; x = ress((t - a + .10) / .55, 1.5, 6); v.location.x = cote * (LC - .05 - 1.5 * x); u = t - a - .10; h = ress(u / .8, 1.3, 5) if u > 0 else 0; montre_si(tel, u > 0 and not fer); tel.location = (cote * (LC - 1.15 - 1.25 * h), TYS[k] - .45 * h, 1.6 + 1.75 * h); tel.scale = [max(.001, 1.22 * sort(u / .28))] * 3; tel.rotation_euler = (PI / 2 - .04, .06 * math.sin(2 * t + k), -cote * (.62 - .22 * h) + TAU * (1 - h) * .5 * cote + .08 * math.sin(2.4 * t + k))
        if u > 0: va(u + .5)
    for k, (tel, va) in enumerate(HAIE):
        cote = (-1) ** k; y = 3.4 + 1.75 * k if k < 12 else 20.6 + DY + 1.3 * (k - 12); z = ((3.5, 5.0, 2.5, 4.3)[k % 4] if k < 6 else 5.3 + .45 * (k % 3) if k < 12 else 2.5 + 1.0 * ((k - 12) // 2)) + .14 * math.sin(2 * t + k); tel.location = (cote * ((1.55 if k < 5 else 1.95 if k < 12 else 2.1) + .16 * math.sin(1.3 * t + k)), y, z); tel.rotation_euler = (PI / 2 + (.10 if k < 12 else 0), 0, -cote * .34 + .16 * math.sin(1.9 * t + k)); tel.scale = [1.25] * 3; ok = OUV < t < FERM; montre_si(tel, ok)
        if ok: va(t + .4 * k)
    for cote, i, j, o_ in casiers: p = max(0., math.sin(5.1 * t - .55 * i + 1.7 * j + cote) - .86) * 2.2 if t > OUV else 0; o_.location.x = cote * (LC - .55 * p)   # une vague de casiers qui respirent
    vu = TIR[3] - .3 < t < LING + .1; montre_si(soc, vu); montre_si(clap, vu)
    if vu: u = t - CLAP_; soc.location = (0, 23.5 + DY, 0); clap.location = (0, 23.3 + DY, 2.85 + .08 * math.sin(3 * t)); clap.rotation_euler = (PI / 2 - .05, 0, .5 * math.sin(1.6 * u) - .25); bras.rotation_euler = (0, 0, .62 * (doux((u + .42) / .34) * (u < 0)) + (.10 * math.exp(-8 * u) * abs(math.sin(30 * u)) if u >= 0 else 0)); k_ = math.exp(-7 * u) if u >= 0 else 0; clap.scale = [1 + .10 * k_] * 3
    li = LING - .32 < t < FERM; montre_si(ling, li); montre_si(poudre, LING <= t < FERM)
    if li:
        u = t - LING; z = 0. if u >= 0 else 9. * (1 - (1 + u / .32) ** 2); r_ = .32 * math.exp(-5.5 * u) * abs(math.sin(11 * u)) if u > 0 else 0; ling.location = (0, 22.0 + DY, z + r_ + .02); ling.rotation_euler = (.86 * sort((u + .32) / .5) + .03 * math.sin(20 * max(u, 0)) * math.exp(-5 * max(u, 0)), .0, -.10 + .10 * math.sin(1.7 * u)); ling.scale = [1.] * 3
        if u >= 0: d = DIR / np.linalg.norm(DIR, axis=1)[:, None]; v_ = np.linalg.norm(DIR, axis=1)[:, None] * 2.4; P = np.array((0, 22. + DY, .3)) + d * v_ * (1 - math.exp(-2.2 * u)) * 1.4 + np.array((0, 0, 2.6 * u)) - np.array((0, 0, 3.6)) * u * u * .5; va_p(P, max(.01, 1 - u / 2.6))
    a, b_, f, r = (VB if fer else VA)(t); ch = max([0.] + [math.exp(-9 * (t - c)) for c in [VERR, OUV, *TIR, CLAP_, LING, LING, FERM + 2.0] if t >= c]); k_ = 2.2 if LING <= t < LING + .5 else 1.; pose(Vector(a) + Vector((.03 * k_ * ch * math.sin(70 * t), 0, .035 * k_ * ch * math.cos(63 * t))), b_, r, f - 1.1 * ch)
s = reglage(ECH, PC, True, .25); s.cycles.max_bounces = 4; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 0; s.view_settings.look = 'AgX - Punchy'
if __name__ == '__main__': im = ARG[1]; calcule(anim, range(int(im.split('-')[0]), int(im.split('-')[1]) + 1) if '-' in im else [int(x) for x in im.split(',')], ARG[0])
