"""Essai 4 · La machine ouverte : un vrai V8 en pièces séparées. python machine.py <images> [dossier]
Modèle : « Disassembled V8 Engine Block » (Objaverse / Sketchfab, licence CC-BY, auteur dans auteurs.json). Éclairage, mouvement, mécanique : ici."""
import sys; sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from voir import *
N = lambda s: [f'Object_{x}' for x in s.split()]
DUREE = 15.0; BOUM, COURSE, RECUL, REMONTE, FEU = 2.0, 5.5, 9.0, 11.25, 13.0   # les moments forts
XC, ZC = -.09, -3.32; RAYON, BIELLE = .40, 2.13; AXE = -.63
# nom : (pièces, décalage « remonté », ordre de remontage 0..1)
G = {'carter': ('89', (0, 0, 4.78), .10), 'visc': ('142', (0, 0, 4.66), .12), 'filtre': ('61', (0, 0, 5.55), .16), 'joint': ('124', (0, 0, 3.70), .08), 'paliers': ('91 93 95 97 99', (0, 0, 3.72), .04), 'bloc': ('101 102 103 104 105 4 5 122 134 138 140 144 146 148 150', (0, 0, 0), 0),
     'cames': ('78 79', (0, -6.12, 0), .20), 'chaine': ('67', (0, -.84, 0), .28), 'volant': ('69', (0, .95, 0), .30), 'culd': ('110 108 109', (0, 0, -1.62), .36), 'culg': ('120 118 119', (0, 0, -1.62), .40), 'boud': ('85 87 86', (-.35, 0, -1.25), .46), 'boug': ('81 83 82', (.35, 0, -1.25), .48),
     'tiges': ('12 59', (0, 0, -2.83), .44), 'culb': ('57 10 7 54 8 55 160 136', (0, 0, -2.72), .52), 'adm': ('115 112 113 114 116', (0, 0, -3.12), .62), 'cacd': ('65 154', (0, 0, -4.62), .74), 'cacg': ('63 152', (0, 0, -4.62), .78), 'echd': ('71 156', (-1.15, 0, .62), .86), 'echg': ('73 158', (1.15, 0, .62), .90)}
def matieres():
    def fonte(nom, c, rug, gr, metal=1., bosse=.25):
        m = mat(nom, c, rug, metal); t = m.node_tree; n = t.nodes.new; b = t.nodes['Principled BSDF']; x = n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = gr; x.inputs['Detail'].default_value = 6; tc = n('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], x.inputs[0]); u = n('ShaderNodeBump'); u.inputs['Strength'].default_value = bosse; u.inputs['Distance'].default_value = .01; t.links.new(x.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
        y = n('ShaderNodeTexNoise'); y.inputs['Scale'].default_value = 1.3; y.inputs['Detail'].default_value = 8; y.inputs['Roughness'].default_value = .65; t.links.new(tc.outputs['Object'], y.inputs[0]); r = n('ShaderNodeMapRange'); r.inputs[1].default_value = .35; r.inputs[2].default_value = .7; r.inputs[3].default_value = rug * .88; r.inputs[4].default_value = min(1, rug * 1.16); t.links.new(y.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Roughness']); return m
    M = {'fonte': fonte('fonte', '#8d9096', .42, 60), 'acier': fonte('acier', '#c3c6cc', .17, 20, bosse=.04), 'sombre': fonte('sombre', '#1b1c20', .36, 90, .85, .5), 'noir': fonte('noir', '#0b0b0d', .30, 130, .2, .7), 'alu': fonte('alu', '#b9bcc2', .28, 30, bosse=.08), 'rouge': mat('rouge', '#a10d0a', .28, .35, Coat_Weight=.8, Coat_Roughness=.08), 'cuivre': fonte('cuivre', '#c9753c', .24, 30, bosse=.05), 'joint': mat('joint', '#17181b', .6)}
    # l'échappement : acier bleui par la chaleur, puis porté au rouge
    m = fonte('echap', '#9a8f86', .25, 25, bosse=.05); t = m.node_tree; n = t.nodes.new; b = t.nodes['Principled BSDF']; tc = n('ShaderNodeTexCoord'); x = n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = .9; t.links.new(tc.outputs['Object'], x.inputs[0]); r = n('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .32; e[0].color = (*lin('#a8763e'), 1); e[1].position = .68; e[1].color = (*lin('#3d5a8c'), 1); q = e.new(.5); q.color = (*lin('#7a4a78'), 1); t.links.new(x.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color']); b.inputs['Emission Color'].default_value = (1., .055, .006, 1); M['echap'] = m
    return M
def prepare(ech=20):
    neuf(ech); s = bpy.context.scene; R = {o.name: o for o in charge('v8')}; M = matieres(); P = {}
    for g, (L, dep, ordre) in G.items():
        p = lie(D.objects.new(g, None)); P[g] = (p, Vector(dep), ordre)
        for n in N(L):
            o = R[n]; w = o.matrix_world.copy(); o.parent = p; o.matrix_parent_inverse = Matrix(); o.matrix_world = w; o.matrix_basis = w
    def peins(L, m):
        for n in N(L): R[n].data.materials.clear(); R[n].data.materials.append(M[m]); R[n].data.shade_smooth(); R[n].data.set_sharp_from_angle(angle=math.radians(38))
    peins('101 102 103 104 105 110 120', 'fonte'); peins('89 115 112 114 116 113 69', 'sombre'); peins('63 65', 'rouge'); peins('61 124 109 119 108 118', 'noir'); peins('4 5 122 134 138 140 144 146 148 150 142 152 154 156 158 91 93 95 97 99 12 59 8 55 7 54 160 136 81 85 83 87', 'acier'); peins('10 57', 'cuivre'); peins('82 86 78 79 67', 'acier'); peins('71 73', 'echap')
    # l'attelage : un piston et une bielle du modèle, redressés, puis posés huit fois et entraînés par le vilebrequin
    def sommets(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); w = np.array(o.matrix_world); return a.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3]
    def redresse(nom, origine, direction, m):
        o = R[nom]; X = sommets(o) - np.array(origine); d = np.array((direction[0], 0., direction[1]), float); d /= np.linalg.norm(d); e = np.array((d[2], 0, -d[0])); me = o.data.copy(); me.vertices.foreach_set('co', np.stack([X @ e, X[:, 1], X @ d], -1).astype(np.float32).ravel()); me.materials.clear(); me.materials.append(M[m]); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); me.update(); return me
    Xp = sommets(R['Object_30']); w = (Xp[:, 0] + Xp[:, 2]) / 2 ** .5; u = (Xp[:, 0] - Xp[:, 2]) / 2 ** .5; u0 = (u.min() + u.max()) / 2; w0 = w.min() + .30; pis = redresse('Object_30', ((u0 + w0) / 2 ** .5, (Xp[:, 1].min() + Xp[:, 1].max()) / 2, (w0 - u0) / 2 ** .5), (1, 1), 'alu')
    bie = redresse('Object_32', (XC, 1.98, ZC - RAYON), (1.48, 1.53), 'acier')
    vil = lie(D.objects.new('vil', None)); equipe = lie(D.objects.new('equipe', None)); vil.parent = equipe; P['equipe'] = (equipe, Vector((0, 0, AXE - ZC)), .02); vil.location = (XC, 0, ZC)
    for n in N('75 76'):
        o = R[n]; w = o.matrix_world.copy(); o.parent = vil; o.matrix_basis = Matrix.Translation((-XC, 0, -ZC)) @ w; o.data.materials.clear(); o.data.materials.append(M['acier'])
    an = [(0, 0, 0)]; a = np.linspace(PI, TAU, 24); ring = [(r * math.cos(q), y, r * math.sin(q)) for q in a for r, y in ((.205, -.09), (.29, -.09), (.29, .09), (.205, .09))]; F = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(23) for j in range(4)]; chape = objet('chape', ring, F, M['acier'], lisse=40)
    C = []
    for cote, L in ((1, (-2.2, -.83, .5, 1.84)), (-1, (-2.16, -.79, .52, 1.86))):
        for k, y in enumerate(L):
            p = lie(D.objects.new('piston', pis), equipe); b = lie(D.objects.new('bielle', bie), equipe); c = lie(D.objects.new('ch', chape.data), b); p.rotation_mode = b.rotation_mode = 'XYZ'; C.append((p, b, cote, y + (.10 if cote > 0 else -.02), PI / 2 if k in (1, 2) else -PI / 2))
    chape.hide_render = True
    for n in R.values():
        if n.type == 'MESH' and n.name.replace('Object_', '') in '42 34 30 44 26 20 48 14 36 40 46 50 32 22 28 16 38 52 24 18 130 132 126 128 106'.split(): n.hide_render = True
    # le plateau : sol noir mouillé, grandes boîtes à lumière
    sol = photo('asphalt_02', 9, '2k', .8, sombre=.10, mouille=.0); t = sol.node_tree; n = t.nodes.new; bs = t.nodes['Principled BSDF']; x = n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = .10; x.inputs['Detail'].default_value = 4; tc = n('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], x.inputs[0]); r = n('ShaderNodeMapRange'); r.inputs[1].default_value = .42; r.inputs[2].default_value = .58; r.inputs[3].default_value = .05; r.inputs[4].default_value = .42; t.links.new(x.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], bs.inputs['Roughness'])
    objet('sol', [(-90, -90, 0), (90, -90, 0), (90, 90, 0), (-90, 90, 0)], [(0, 1, 2, 3)], sol, loc=(0, 0, -3.62))
    w = s.world.node_tree; n = w.nodes.new; tc = n('ShaderNodeTexCoord'); gr = n('ShaderNodeVectorMath'); gr.operation = 'DOT_PRODUCT'; gr.inputs[1].default_value = Vector((-.15, .93, .22)).normalized(); w.links.new(tc.outputs['Generated'], gr.inputs[0]); rp = n('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = .30; e[0].color = (.0016, .0024, .0045, 1); e[1].position = 1.; e[1].color = (.030, .047, .075, 1); q = e.new(.80); q.color = (.0065, .0105, .019, 1); w.links.new(gr.outputs['Value'], rp.inputs[0]); w.links.new(rp.outputs[0], w.nodes['Background'].inputs[0])
    LU = dict(haut=lampe('AREA', 2600, '#dfe9ff', (0, 0, 15), (0, 0, 0), 3, cote=16), gauche=lampe('AREA', 2100, '#7fb2ff', (-13, 5, 6), (0, 0, 2), 1.6, cote=16), droite=lampe('AREA', 1700, '#ffb27a', (13, -7, 5), (0, 0, 2), 1.4, cote=15), dos=lampe('AREA', 3200, '#bcd4ff', (-5, 17, 9), (0, 0, 2), 9, cote=3), face=lampe('AREA', 1500, '#eef3ff', (-9, -15, 9), (0, 0, 2), 6, cote=10), bas=lampe('AREA', 500, '#9fc3ff', (9, -12, -2.5), (0, 0, 1), 1.2, cote=9))
    feux = []
    for j in range(8): l = lampe('POINT', 0, '#ff7a22', (0, 0, 0), taille=.35); feux.append(l)
    braise = [lampe('POINT', 0, '#ff4a12', (q * 4.1, y, .2), taille=.5) for q in (-1, 1) for y in (-1.6, 1.6)]
    return dict(s=s, P=P, vil=vil, C=C, LU=LU, feux=feux, echap=M['echap'], braise=braise, equipe=equipe)
ORDRE = [0, 7, 3, 2, 5, 4, 6, 1]   # qui explose, à son tour
def ouvert(t, ordre):
    """0 = monté, 1 = éclaté : ça part d'un coup, puis ça flotte au ralenti ; ça se referme pièce par pièce"""
    a = sort((t - BOUM) / .55, 4) * .80 + .20 * doux((t - BOUM - .2) / 5); d = REMONTE + ordre * 1.25; return a * (1 - entre((t - d) / .30, 2.4)) if t > d else a
def tours(t):
    """l'angle du vilebrequin : il tourne vite, puis au ralenti quand tout s'ouvre, puis repart"""
    return TAU * cle(t, [(0, 0), (1.9, 7.5), (2.6, 8.9), (5.5, 10.6), (9, 15.4), (11.2, 16.6), (13, 17.6), (15, 27)])
def piece(cote, an):
    """où sont le piston et la bielle pour un angle du maneton (dans le repère du vilebrequin)"""
    bx, bz = RAYON * math.cos(an), RAYON * math.sin(an); d = (cote * .70711, .70711); q = bx * d[0] + bz * d[1]; r2 = RAYON ** 2 - q * q; h = q + math.sqrt(BIELLE ** 2 - r2); px, pz = d[0] * h, d[1] * h; return bx, bz, px, pz, math.atan2(px - bx, pz - bz)
def eclats_de(t):
    """la force de la flamme au-dessus de chaque piston (0..1)"""
    a = tours(t); R = []
    for j in range(8): ph = (a / TAU * 2 - ORDRE[j] / 2) % 4 / 4; R.append(math.exp(-ph * 9) if COURSE - 1.2 < t < REMONTE or t < 0 else 0)
    return R
CAM = {'oeil': [(0, (12.6, -11.0, -1.2)), (1.0, (11.2, -10.6, -1.9)), (1.9, (9.4, -10.4, -2.2)), (2.3, (8.6, -11.4, 1.6)), (3.5, (5.6, -8.4, 12.2)), (5.2, (5.2, -7.4, 6.0)), (6.2, (4.9, -6.6, 3.6)), (7.6, (.3, -7.9, 3.4)), (8.9, (-5.6, -6.8, 4.6)), (10.0, (-12.6, -22.6, 7.2)), (11.3, (-6.0, -26.5, 6.2)), (12.9, (8.6, -13.2, -1.9)), (13.1, (8.8, -13.0, -2.0)), (15, (8.3, -6.2, -1.5))],
       'vers': [(0, (.3, 0, -.1)), (1.9, (.1, 0, .1)), (2.3, (0, 0, 4.2)), (3.5, (0, 0, 9.6)), (5.2, (0, .2, 5.0)), (6.2, (.2, .1, 3.5)), (7.6, (0, 0, 3.6)), (8.9, (0, .1, 3.8)), (10.0, (0, 0, 7.0)), (11.3, (0, 0, 5.9)), (12.9, (0, 0, -.1)), (13.1, (0, 0, -.1)), (15, (0, -.6, .2))],
       'foc': [(0, 30), (1.9, 30), (2.3, 26), (3.5, 27), (5.2, 30), (7.6, 30), (10, 30), (11.3, 31), (13, 32), (15, 32)]}
def leve(t): return 6.6 * doux((t - BOUM) / .9) * (1 - doux((t - REMONTE - .1) / 1.5))   # le moteur monte pour s'ouvrir
def vue(t):
    sec = .05 * math.exp(-max(0, t - BOUM) * 3) * (t > BOUM) + .035 * (t < BOUM) + .06 * math.exp(-max(0, t - FEU) * 2.5) * (t > FEU) + .03 * (t > FEU); h = tremble(t, .05) + sec * np.array([math.sin(t * 97), math.sin(t * 83 + 1), math.sin(t * 71 + 2)]); return np.array(cle(t, CAM['oeil'])) + h, np.array(cle(t, CAM['vers'])) + h * .5, cle(t, CAM['foc']), .02 * math.sin(t * .9)
def anime(K):
    def f(t):
        g = leve(t); vib = (.018 if t < BOUM else .022 if t > FEU else 0); tr = Vector((math.sin(t * 131) * vib, 0, math.sin(t * 157 + 1) * vib))
        for nom, (p, dep, ordre) in K['P'].items():
            e = ouvert(t, ordre); v = dep * (1 - e); flot = .10 * e * math.sin(t * 1.1 + ordre * 17); p.location = v + Vector((0, 0, g + flot)) + tr
        a = tours(t); K['vil'].rotation_euler = (0, a, 0); E_ = eclats_de(t)
        for j, (p, b, cote, y, ph) in enumerate(K['C']):
            bx, bz, px, pz, inc = piece(cote, ph - a); p.location = (XC + px, y, ZC + pz); p.rotation_euler = (0, cote * PI / 4, 0); b.location = (XC + bx, y, ZC + bz); b.rotation_euler = (0, inc, 0); l = K['feux'][j]; o = K['equipe'].location; l.location = (o.x + XC + px + cote * .7, y, o.z + ZC + pz + .7); l.data.energy = 420 * E_[j]; l.hide_render = E_[j] < .02
        ch = (.9 if t < BOUM else .9 * math.exp(-(t - BOUM) * 1.2)) + (2.2 * doux((t - FEU) / .5) if t > FEU else 0); K['echap'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = ch * 1.5
        for l in K['braise']: l.data.energy = 80 * ch
        k = 1 + .9 * math.exp(-max(0, t - BOUM) * 5) * (t > BOUM); K['LU']['dos'].data.energy = 3200 * k; o, v, fo, ro = vue(t); filme(o, v, fo, ro, net=float(np.linalg.norm(np.array(v) - o)) * (.93 if 5 < t < 9.3 else 1.), ouv=.42 if 5 < t < 9.3 else .9)
    return f
if __name__ == '__main__':
    K = prepare(int(os.environ.get('ECH', 20))); calcule(anime(K), liste(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else E / 'machine')
