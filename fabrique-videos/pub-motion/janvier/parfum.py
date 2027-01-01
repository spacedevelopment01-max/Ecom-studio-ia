"""« Le parfum » : une fausse publicité de parfum, toute en satin rose poudré, marbre blanc et or. Le bouchon du flacon est un clap, et dans le flacon flottent de vraies vidéos de Clap.
Usage : python parfum.py <dossier> <images a-b ou liste> [échantillons] [échelle %]"""
import json, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI)]
ARG = sys.argv[1:]; sys.argv = sys.argv[:1]
from commun import *
TPS = json.loads((ICI / 'temps.json').read_text())['parfum']; ECH = int(ARG[2]) if len(ARG) > 2 else 6; PC = int(ARG[3]) if len(ARG) > 3 else 50
COUPS, TOUR_, CHAIN, INGR, ORDI, NOTES, JANV, PROMO, FINI = (TPS[k] for k in ('coups', 'tour', 'chaines', 'ingredient', 'ordi', 'notes', 'janvier', 'promo', 'fini'))
neuf(); matieres(); mat('orvif', Base_Color=(1., .66, .34), Metallic=1., Roughness=.13); mat('framboise', Base_Color=(.62, .008, .095), Roughness=.16, Specular_IOR_Level=.5, Coat_Weight=1., Coat_Roughness=.03); mat('petale', Base_Color=(.95, .30, .36), Roughness=.42, Subsurface_Weight=.0, Specular_IOR_Level=.35); mat('blanc', Base_Color=(.90, .84, .82), Roughness=.22, Coat_Weight=.7, Coat_Roughness=.04); mat('touche', Base_Color=(.93, .66, .64), Roughness=.35)
mat('satin', Base_Color=(.96, .33, .36), Roughness=.24, Specular_IOR_Level=.9, Metallic=.28)
def verre(nom, teinte, ior):
    """voir au travers, seuls les reflets le dessinent : aucun grain à l'image"""
    m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; t.nodes.remove(t.nodes['Principled BSDF']); g = n('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .02; tr = n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (*teinte, 1); f = n('ShaderNodeFresnel'); f.inputs[0].default_value = ior; mx = n('ShaderNodeMixShader')
    t.links.new(f.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(g.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); MAT[nom] = m; return m
verre('cristal', (.985, .97, .97), 1.34); verre('jus', (1., .80, .80), 1.10)
m = mat('marbre', Base_Color=(.88, .85, .84), Roughness=.13, Coat_Weight=.6, Coat_Roughness=.03); t = m.node_tree; n = t.nodes.new; c = n('ShaderNodeTexCoord'); no = n('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.1; no.inputs['Detail'].default_value = 7.; no.inputs['Distortion'].default_value = 1.9; r_ = n('ShaderNodeValToRGB'); e = r_.color_ramp.elements; e[0].position = .44; e[0].color = (.90, .86, .85, 1); e[1].position = .56; e[1].color = (.90, .86, .85, 1)
for p, k in ((.485, (.80, .74, .73, 1)), (.50, (.52, .36, .30, 1)), (.512, (.84, .78, .77, 1))): z = e.new(p); z.color = k
t.links.new(c.outputs['Object'], no.inputs['Vector']); t.links.new(no.outputs[0], r_.inputs[0]); t.links.new(r_.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
rect = lambda l, h, r, x=0., y=0.: [(x + cx + r * math.cos(math.radians(a0 + 9 * k)), y + cy + r * math.sin(math.radians(a0 + 9 * k))) for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)) for k in range(11)]
# ------------------------------------------------ le flacon : cristal épais, jus rose, col d'or, et un clap en guise de bouchon
CORPS = JUS = COL = None
def copie(o, parent, loc, rot=(0, 0, 0)): q = lie(D.objects.new(o.name, o.data)); q.parent = parent; q.location = loc; q.rotation_euler = rot; return q
def flacon(parent=None, dedans=None, a=0, clap=True):
    global CORPS, JUS, COL
    v = vide('flacon', parent); R = (PI / 2, 0, 0)
    if CORPS is None: CORPS = dalle(2.2, 2.62, 1.04, .24, .11, 'cristal', v, (0, 0, 1.36)); CORPS.rotation_euler = R; JUS = dalle(1.88, 2.16, .74, .15, .05, 'jus', v, (0, 0, 1.24)); JUS.rotation_euler = R; COL = tour(arrondi([(0, 0), (.50, 0), (.50, .10), (.40, .14), (.40, .34), (.46, .38), (.46, .46), (0, .46)], .02), 64, 'orpoli', v, (0, 0, 2.66))
    else: copie(CORPS, v, (0, 0, 1.36), R); copie(JUS, v, (0, 0, 1.24), R); copie(COL, v, (0, 0, 2.66))
    cl = pv = tel = va = None
    if clap: cl, pv = le_clap(v, .50, 'framboise', 'orvif'); cl.location = (0, 0, 3.68); cl.rotation_euler = R
    if dedans: tel, va = telephone('t_' + dedans + str(a), dedans, 1.25, a, .88); tel.parent = v; tel.location = (0, 0, 1.28); tel.rotation_euler = R
    return v, pv, tel, va
F0, PV0, T0, V0 = flacon(None, 'mannequins', 20); CH = [flacon(None, n, 9 * k) for k, n in enumerate(('quiz', 'peur', 'carte', 'top', 'course', 'dessinvie', 'emojis', 'objets'))]
promo = vide('promo', F0, (0, 0, 1.30)); o = titre('−40 %', .72, .20, .026, 'framboise', promo, (0, .0, 0), 'jost-800-normal'); o.rotation_euler = (PI / 2, 0, 0); o = titre('JANVIER', .27, .06, .008, 'framboise', promo, (0, 0, .62), 'jost-800-normal'); o.rotation_euler = (PI / 2, 0, 0); o = titre('2027', .27, .06, .008, 'framboise', promo, (0, 0, -.60), 'jost-800-normal'); o.rotation_euler = (PI / 2, 0, 0)
socle = vide('socle'); tour(arrondi([(0, -1.4), (2.3, -1.4), (2.3, -.14), (2.18, 0), (0, 0)], .07, 6), 128, 'marbre', socle); anneau_ = tour([(2.31, -.34), (2.36, -.34), (2.36, -.24), (2.31, -.24)], 128, 'orpoli', socle, ferme=True)
table = vide('table'); dalle(30, 5.6, 1.4, .1, .06, 'marbre', table, (0, .3, -.70)); dalle(30, .05, .05, .02, .008, 'orpoli', table, (0, -2.53, -.30)).rotation_euler = (PI / 2, 0, 0)
# ------------------------------------------------ le satin : de grandes vagues qui respirent
NX, NY = 260, 150; U_, W_ = np.meshgrid(np.linspace(-24, 24, NX), np.linspace(0, 1, NY)); i = np.arange(NX * NY).reshape(NY, NX); me = D.meshes.new('satin'); me.from_pydata(np.stack([U_, W_, U_ * 0], 2).reshape(-1, 3).tolist(), [], np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], 2).reshape(-1, 4).tolist()); satin = objet('satin', lisse(me, 180), 'satin')
LG = W_ * 52 - 14; RC = 6.; Q1 = 7.; AR = np.clip((LG - Q1) / RC, 0, PI / 2); MUR = np.clip(LG - Q1 - RC * PI / 2, 0, None); YB = np.minimum(LG, Q1) + RC * np.sin(AR); ZB = RC * (1 - np.cos(AR)) + MUR; NYv, NZv = -np.sin(AR), np.cos(AR); DR = np.clip(AR / (PI / 2), 0, 1)
def vagues(t):
    plis = .62 * np.sin(1.15 * U_ + .9 * np.sin(.30 * U_ + .25 * t) + .9 * t + .05 * MUR) + .26 * np.sin(2.3 * U_ + 1.1 * np.sin(.5 * U_) - .7 * t + .10 * LG) + .10 * np.sin(4.9 * U_ + .8 * t)
    sol = .50 * np.sin(.62 * U_ + .50 * LG + 1.3 * t + .8 * np.sin(.35 * LG - .6 * t)) + .24 * np.sin(1.25 * LG - .55 * U_ - 1.7 * t + 1.1 * np.sin(.45 * U_)); d = sol * (1 - DR) + plis * (.25 + .75 * DR) * DR; P = np.stack([U_, YB + NYv * d, -1.55 + ZB + NZv * d], 2); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.update()
# ------------------------------------------------ pétales et gouttelettes
NP = 210; g = np.random.default_rng(5); a_, b_g = np.meshgrid(np.linspace(-1, 1, 6), np.linspace(0, 1, 6)); lar = np.sin(PI * (b_g * .82 + .10)) ** .7; vb = np.stack([a_ * lar * .62, b_g * 1.5 - .75, .38 * (a_ ** 2) * lar + .30 * (b_g - .5) ** 2], 2).reshape(-1, 3); i = np.arange(36).reshape(6, 6); fb = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], 2).reshape(-1, 4); pm = D.meshes.new('petales'); pm.from_pydata(np.zeros((NP * 36, 3)).tolist(), [], (fb[None] + 36 * np.arange(NP)[:, None, None]).reshape(-1, 4).tolist()); PETALES = objet('petales', lisse(pm, 180), 'petale')
RP, AP, HP, WP, SP, TP = g.uniform(0, 1, NP) ** .7, g.uniform(0, TAU, NP), g.uniform(0, 1, NP), g.uniform(.5, 1.1, NP), g.uniform(.10, .26, NP), g.uniform(0, TAU, (NP, 3)); WT = g.uniform(1.2, 3.6, (NP, 3))
def petales(cam, t, c, r0=2.0, r1=6.5, haut=7., tourne=1.1, elan=0.):
    """un tourbillon de pétales autour du point c"""
    a = AP + tourne * WP * t; r = r0 + (r1 - r0) * RP + elan * 2.2; z = (HP * haut + .55 * t * WP) % haut - 1.0; P = np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a), c[2] + z], 1); w = TP + WT * t; cx, cy, cz, sx, sy, sz = *np.cos(w.T), *np.sin(w.T)
    M = np.stack([np.stack([cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz], 1), np.stack([cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz], 1), np.stack([-sy, sx * cy, cx * cy], 1)], 1); pm.vertices.foreach_set('co', (P[:, None] + np.einsum('nij,vj->nvi', M, vb) * (SP * np.clip((np.linalg.norm(P - np.asarray(cam), axis=1) - 2.2) / 1.4, 0, 1))[:, None, None]).astype(np.float32).ravel()); pm.update()
GOU, va_g, gg = poussiere(900, .030, 'orvif', 3); DG = sphere(900, 4); VG = gg.uniform(.25, 1.0, 900)[:, None]; UG = gg.uniform(0, 1, 900)
def jet(c, L, t, R=5.2, sens=(0, -.55, .35)):
    """le nuage d'or qui jaillit à chaque coup de clap"""
    L = [x for x in L if x <= t]
    if not L: va_g(np.full((900, 3), -90.)); return
    u = t - L[-1]; d = DG * np.array((1., 1., .62)) + np.asarray(sens); va_g(np.asarray(c) + d * VG * R * (1 - math.exp(-3.0 * u)) - np.array((0, 0, 1)) * (.55 * u * u) + .10 * np.sin(5 * t + 40 * UG[:, None] + np.array((0, 2, 4))), np.full(900, max(.02, 1 - .35 * u)))
# ------------------------------------------------ l'ordinateur blanc et rose ; trois petits flacons : l'idée, la voix, les images
ordi = vide('ordi'); dalle(4.6, 3.0, .16, .22, .05, 'blanc', ordi, (0, 0, .10)); [dalle(.27, .24, .05, .05, .012, 'touche', ordi, (-1.82 + .33 * i, .95 - .31 * k, .19)) for k in range(4) for i in range(12)]; dalle(1.5, .85, .02, .08, .006, 'touche', ordi, (0, -.92, .185)); ecr = vide('ecr', ordi, (0, 1.50, .20)); dalle(4.6, 3.05, .11, .22, .035, 'blanc', ecr, (0, 1.52, -.04)); dalle(4.44, 2.88, .05, .16, .01, 'onyx', ecr, (0, 1.52, .0)); EC = []
for k, c_ in enumerate(('motion', 'dessin', 'illusion')): mm, va = film(f'ec{k}', c_, 1.25, 20 * k); mm.cycles.emission_sampling = 'NONE'; ecran(1.34, 2.62, .09, mm, ecr, ((k - 1) * 1.43, 1.52, .029)); EC.append(va)
FN = [flacon(None, 'astuce' if k == 2 else None, 30, False) for k in range(3)]; DED = []
for k in range(3): tour(arrondi([(0, 3.10), (.52, 3.10), (.52, 3.95), (.40, 4.05), (0, 4.05)], .07), 64, 'framboise', FN[k][0])
am = vide('ampoule', FN[0][0], (0, 0, 1.30)); tour(arrondi([(0, -.92), (.20, -.90), (.27, -.80), (.27, -.42), (.33, -.30), (.62, .12), (.68, .42), (.56, .74), (.30, .93), (0, .98)], .07, 6), 64, 'orvif', am); DED.append(am)
for k in range(3): anneau_ = tour([(.26, -.78 + .12 * k), (.31, -.75 + .12 * k), (.26, -.72 + .12 * k)], 48, 'orpoli', am, ferme=True)
mi = vide('micro', FN[1][0], (0, 0, 1.30)); tour(arrondi([(0, -.10), (.36, -.06), (.44, .18), (.44, .62), (.34, .88), (0, .96)], .06), 64, 'orvif', mi); tour(arrondi([(0, -.95), (.46, -.95), (.46, -.88), (.07, -.80), (.07, -.10), (0, -.10)], .02), 48, 'orpoli', mi); [tour([(.43, .02 + .10 * k), (.475, .045 + .10 * k), (.43, .07 + .10 * k)], 64, 'framboise', mi, ferme=True) for k in range(7)]; DED.append(mi); DED.append(FN[2][2]); VN = FN[2][3]
PLUIE = [telephone(f'p{k}', n, 1.15, 11 * k, .74) for k, n in enumerate(('quiz', 'peur', 'carte', 'top', 'course', 'dessinvie', 'emojis', 'objets', 'motion', 'illusion', 'miniserie', 'dessin', 'descente', 'intrus'))]
# ------------------------------------------------ la lumière : de grandes boîtes douces, un ciel de poudre
t = bpy.context.scene.world.node_tree; n = t.nodes.new; b = t.nodes['Background']; c = n('ShaderNodeTexCoord'); x = n('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Generated'], x.inputs[0]); q = n('ShaderNodeValToRGB'); t.links.new(x.outputs[2], q.inputs[0]); e = q.color_ramp.elements; e[0].position = 0.; e[0].color = (1., .66, .60, 1); e[1].position = .7; e[1].color = (1., .90, .86, 1); t.links.new(q.outputs[0], b.inputs[0]); b.inputs[1].default_value = .42
LUM = vide('lum'); boite((-6, -5, 7), (0, 0, 1.5), 4, 6, 1500, (1, .90, .86), parent=LUM); boite((7, -3, 4), (0, 0, 1.6), 2, 6, 700, (1, .80, .78), parent=LUM); boite((2, 7, 9), (0, 0, 2), 7, 3, 900, (1, .88, .82), parent=LUM)
pose = camera(32); HB = (0, 0, 4.2)
K1 = route([(-.1, (.6, -7.6, 2.2), (0, 0, 3.35), 32, .03), (COUPS[1], (-.8, -6.7, 3.0), (0, 0, 3.25), 32, -.04), (TOUR_, (-3.0, -6.2, 2.2), (0, 0, 3.15), 32, -.05)])
def orbite(t, t0, a0, w, r, z, zc, f, dz=0., c=(0, 0)): a = a0 + w * (t - t0); return (c[0] + r * math.sin(a), c[1] - r * math.cos(a), z + dz * (t - t0)), (c[0], c[1], zc), f
def force(o, oui): o['vu'] = -1; montre_si(o, oui)
def anim(t):
    vagues(t); ph = sum(t >= x for x in (CHAIN, INGR, ORDI, NOTES[0] - .18, JANV)); hero = ph in (0, 1, 5); notes = ph == 4; lap = ph == 3
    montre_si(F0, ph in (0, 1, 2, 5)); montre_si(socle, ph in (0, 1, 2, 5)); montre_si(table, ph in (3, 4)); montre_si(ordi, lap); [montre_si(f[0], ph == 1) for f in CH]; [montre_si(f[0], notes) for f in FN]
    coups = [x for x in COUPS if x <= t]; u = t - coups[-1] if coups else 9; em = max(.0, .62 * (1 - doux((u + 0) / .01))) if coups else 0; proch = min([x - t for x in COUPS if x > t] or [9]); PV0.rotation_euler = (0, 0, .62 * doux((.42 - proch) / .30) * (proch > .0) * (1 if proch < .42 else 0) * (1 - doux((.06 - proch) / .06) if proch < .06 else 1) if t >= COUPS[0] else .62 * (1 - doux((t - COUPS[0] + .07) / .07))); S_ = 1 + .05 * math.exp(-9 * u) * math.cos(38 * u); F0.scale = (2 - S_, 2 - S_, S_)
    pr = ph == 5 and PROMO - .1 <= t < FINI; force(promo, pr); force(T0, ph in (0, 1, 2, 5) and not pr); force(PV0.parent, hero); V0(t); T0.rotation_euler = (PI / 2, 0, .42 * math.sin(1.9 * t)); T0.location.z = 1.28 + .05 * math.sin(3 * t); k = ress((t - PROMO + .1) / .8, 1.5, 6); promo.scale = [max(.01, k)] * 3; promo.rotation_euler = (0, 0, TAU * (1 - min(1.03, k)) * .5 + .16 * math.sin(2.2 * t))
    F0.rotation_euler = (0, 0, .10 * math.sin(1.3 * t))
    if ph == 1:
        for k, (v, _, tel, va) in enumerate(CH):
            s_ = -1 if k % 2 else 1; r_ = k // 2; w = ress((t - CHAIN + .12 - .07 * k) / .8, 1.3, 6); v.location = (s_ * (2.45 + .35 * r_ * (1 if r_ < 3 else -2.6)), .6 + 1.7 * r_, -5.5 + 5.0 * w + 1.35 * r_ + .07 * math.sin(3 * t + k)); v.rotation_euler = (0, .05 * math.sin(2 * t + k), -s_ * .30 + .12 * math.sin(1.7 * t + k)); va(t + .3 * k); tel.rotation_euler = (PI / 2, 0, .2 * math.sin(2 * t + k))
    for k, (v, va) in enumerate(PLUIE):
        montre_si(v, ph == 2)
        if ph == 2:
            w = ((t - INGR) * .62 + k / 14 * 1.35 + .10) % 1.35; z = 11.5 - 9.4 * w ** 1.15 if w < 1 else 2.1; q = max(.0, 1 - w); r_ = .05 + 2.9 * q ** .9; a = k * 2.4 + 3.6 * w; v.location = (r_ * math.sin(a), -r_ * math.cos(a), max(z, 3.0)); v.scale = [max(.01, min(1, (q * 3.2)) if w < 1 else .01)] * 3; v.rotation_euler = (PI / 2 + .35 * math.sin(2 * t + k), .35 * math.sin(3 * t + 2 * k), -.55 + .42 * (t - INGR) + .45 * math.sin(2 * t + k)); va(t + .23 * k)
    if lap:
        u_ = t - ORDI; o_ = ress((u_ + .25) / .9, 1.2, 5); ecr.rotation_euler = (math.radians(178 - 98 * min(1.05, o_)), 0, 0); [va(t + .5 * k) for k, va in enumerate(EC)]
    if notes:
        for k, (v, *_) in enumerate(FN): w = (t - NOTES[k]) / .18; z = 7 * max(0, -w) ** 1.1 if w < 0 else 0; q = math.exp(-9 * max(0, t - NOTES[k])) * math.cos(34 * max(0, t - NOTES[k])) if w > 0 else 0; v.location = ((k - 1) * 3.6, 0, z); v.scale = (1 + .07 * q, 1 + .07 * q, 1 - .10 * q); v.rotation_euler = (0, 0, .25 * math.sin(1.4 * t + k)); DED[k].rotation_euler = (0, 0, 1.3 * t) if k < 2 else (PI / 2, 0, .5 * math.sin(2 * t))
        VN(t)
    if notes: L = [x for x in NOTES if x <= t]; jet(((len(L) - 2) * 3.6, 0, .4) if L else (0, 0, -90), L, t, 3.0, (0, -.1, .6))
    elif lap: jet((0, .8, 1.6), [ORDI + .15], t, 5.0, (0, -.8, .45))
    elif ph == 2: jet((0, 0, 3.0), [INGR + .55 * k for k in range(8)], t, 2.6, (0, 0, .9))
    else: jet(HB, COUPS, t)
    if t < TOUR_: c, d, f, r = K1(t)
    elif ph == 0: (c, d, f), r = orbite(t, TOUR_, -.45, .62, 6.9, 2.2, 3.15, 32, .25), .05 * math.sin(1.7 * t)
    elif ph == 1: u_ = t - CHAIN; c, d, f, r = (1.3 - 1.2 * u_, -7.4 - 1.5 * u_, 3.0 + 1.1 * u_), (0, 1.5, 3.7 + .2 * u_), 28, .05 - .05 * u_
    elif ph == 2: u_ = t - INGR; z_ = math.exp(-.75 * u_); a = -.55 + .42 * u_; c, d, f, r = (6.4 * math.sin(a) * (1 - .25 * z_), -6.4 * math.cos(a) * (1 - .25 * z_), 2.6 + 4.6 * z_), (0, 0, 3.9 + .8 * z_), 29, .08 * math.sin(1.5 * u_)
    elif lap: u_ = t - ORDI; c, d, f, r = (-2.4 + 1.9 * u_, -7.9 + 1.1 * u_, 3.9 - .6 * u_), (0, .9, 2.45), 29, -.05 + .05 * u_
    elif notes: s_ = sum(doux((t - x + .16) / .30) for x in NOTES[1:]); u_ = t - NOTES[0]; c, d, f, r = ((s_ - 1) * 3.6 + .8 * math.sin(1.9 * u_ + .5), -6.9 + .25 * math.cos(2 * u_), 2.5 - .18 * u_), ((s_ - 1) * 3.6, 0, 2.85), 33, .03 * math.sin(2.3 * u_)
    elif t < PROMO - .02: (c, d, f), r = orbite(t, JANV, .75, -.9, 7.4, 1.3, 3.3, 31, .5), .04
    elif t < FINI: (c, d, f), r = orbite(t, PROMO, -.34, .26, 5.9, 2.2, 2.85, 32, -.12), -.03 * math.cos(1.5 * (t - PROMO))
    else: (c, d, f), r = orbite(t, FINI, .36, -.25, 8.0, 2.2, 2.55, 31, .08), .02 * math.sin(t)
    if hero or ph == 2: petales(c, t, (0, 0, 0), 2.1, 6.5, 8., 1.15, sum(math.exp(-1.6 * (t - x)) for x in COUPS if x <= t) * .55)
    elif lap: petales(c, t, (0, 1.2, 0), 2.9, 7.5, 7., 1.3, .6)
    else: petales(c, t, ((t - NOTES[0]) * 2.6 - 3.6, 1.5, 0), 2.6, 8, 7., 1.1)
    LUM.location = (d[0] if notes else 0, 0, 0); satin.location = (0, 0, 0)
    ch = max([0.] + [math.exp(-9 * (t - q)) for q in [*COUPS, CHAIN, INGR, ORDI, *NOTES] if t >= q]); pose(Vector(c) + Vector((.04 * ch * math.sin(70 * t), 0, .04 * ch * math.cos(63 * t))), d, r, f - 1.2 * ch)
s = reglage(ECH, PC, True, .28); s.cycles.max_bounces = 4; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 0; s.view_settings.look = 'AgX - Punchy'
if __name__ == '__main__': im = ARG[1]; calcule(anim, range(int(im.split('-')[0]), int(im.split('-')[1]) + 1) if '-' in im else [int(x) for x in im.split(',')], ARG[0])
