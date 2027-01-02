"""« Les géants » : un homme, un T-rex, une baleine bleue, un paquebot, à leurs vraies tailles, sur une même plage mouillée. La caméra ne fait que reculer. python geants.py <images> <dossier>"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from commun import *
DUREE = 15.0; T_REX, T_BALEINE, T_NAVIRE, T_FIN = 2.2, 5.1, 8.6, 12.6
from scipy.interpolate import PchipInterpolator as Courbe
LOIN = Courbe([0, 1.3, 2.6, 3.4, 4.6, 5.6, 6.4, 7.9, 9.0, 11.0, 12.6, 15.0], np.log([3.6, 4.5, 11, 19.5, 26, 36, 43, 50, 92, 205, 262, 300]))
def suit(T, V):
    c = [Courbe(T, v) for v in np.array(V, float).T]; return lambda d: np.array([q(d) for q in c])
K_D = np.log([3.6, 4.5, 17.5, 20.5, 50, 57, 96, 205, 262, 300]); CAP = Courbe(K_D, np.radians([6, 5, -4, -6, -3, 0, 14, 47, 61, 67])); HAUT = Courbe(K_D, np.radians([3, 3, 3, 3.5, 2.5, 3, 8, 19, 24, 26]))
VERS = suit(K_D, [(0, 0, 1.18), (0, 0, 1.22), (-2.7, 2.5, 3.6), (-3.3, 2.8, 4.2), (-1.0, 14, 14.5), (-.6, 15, 15), (-4, 28, 21), (-36, 58, 14), (-54, 78, 7), (-60, 84, 3)])
FOC = Courbe(K_D, [30, 29, 21, 21, 21, 21, 21, 21.5, 22, 22])
NAV = (30., 46., math.radians(-38))   # où est la proue, et vers où part la coque
def vue(t):
    u = float(LOIN(t)); d = math.exp(u); a, h = float(CAP(u)), float(HAUT(u)); v = VERS(u); o = v + d * np.array([math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h)]); o[2] = max(o[2], .55 + .02 * d) if d > 8 else o[2]; q = tremble(t, .010 * min(d, 60) ** .8); return o + q, v + q * .7, float(FOC(u)), .01 * math.sin(t * .6)
def ondule(P, t):
    """la baleine nage : la vague part de la tête, grandit vers la queue ; les nageoires battent à peine"""
    y = P[:, 1] / 30; a = 1.9 * np.clip(y - .22, 0, 1) ** 1.7; ph = y * 4.4 - t * 1.75; dz = a * 1.25 * np.sin(ph); Q = P.copy(); Q[:, 2] += dz; n = np.clip((np.abs(P[:, 0]) - 1.9) / 5, 0, 1) * np.exp(-((y - .36) / .14) ** 2); Q[:, 2] += n * 1.6 * math.sin(t * 1.3 - 1); return Q
def respire(P, t):
    """le T-rex est vivant : la tête cherche, la queue balance, le ventre respire"""
    y = P[:, 1]; w = np.clip((3.6 - y) / 2.6, 0, 1); w = w * w * (3 - 2 * w); a = w * (.20 * math.sin(t * 1.15 - .6) + .05 * math.sin(t * 3.1)); c, s = np.cos(a), np.sin(a); Q = P.copy(); X, Y = P[:, 0], y - 3.6; Q[:, 0] = X * c - Y * s; Q[:, 1] = X * s + Y * c + 3.6; Q[:, 2] += w * .16 * math.sin(t * 1.6) * np.clip((3.6 - y) / 3.6, 0, 1)
    k = np.clip((y - 6.2) / 5.8, 0, 1) ** 1.6; Q[:, 0] += k * .9 * np.sin(t * 1.3 - y * .35); v = np.exp(-((y - 4.4) / 1.3) ** 2) * np.clip((P[:, 2] - 1.4) / .8, 0, 1); Q[:, 0] += .03 * v * P[:, 0] * math.sin(t * 2.3); return Q
def noeuds(m): t = m.node_tree; return t, t.nodes.new, t.links.new, t.nodes['Principled BSDF']
def bruit(t, n, lk, co, ech, det=5, rug=.6, etire=(1, 1, 1)):
    mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = etire; lk(co, mp.inputs[0]); x = n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = ech; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = rug; lk(mp.outputs[0], x.inputs[0]); return x.outputs[0]
def passe(n, lk, v, a, b, c=0., d=1.):
    r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = a, b, c, d; lk(v, r.inputs[0]); return r.outputs[0]
def calc(n, lk, op, a, b=0.):
    x = n('ShaderNodeMath'); x.operation = op
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)): x.inputs[i].default_value = v
        else: lk(v, x.inputs[i])
    return x.outputs[0]
def plage():
    """sable noir mouillé : des flaques en miroir, des rides, à toutes les échelles"""
    m = D.materials.new('plage'); m.use_nodes = True; t, n, lk, b = noeuds(m); co = n('ShaderNodeTexCoord').outputs['Object']; g = bruit(t, n, lk, co, .028, 4, .55, (1, .45, 1)); mo = bruit(t, n, lk, co, .35, 5, .6, (1, .5, 1)); fi = bruit(t, n, lk, co, 9, 6, .7); s = calc(n, lk, 'ADD', calc(n, lk, 'MULTIPLY', g, .62), calc(n, lk, 'MULTIPLY', mo, .38)); sec = passe(n, lk, s, .485, .535)
    cr = n('ShaderNodeMix'); cr.data_type = 'RGBA'; lk(sec, cr.inputs[0]); cr.inputs[6].default_value = (.010, .012, .014, 1); cr.inputs[7].default_value = (.050, .043, .036, 1); lk(cr.outputs[2], b.inputs['Base Color']); lk(passe(n, lk, sec, 0, 1, .045, .34), b.inputs['Roughness']); b.inputs['IOR'].default_value = 1.33
    bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .7; bu.inputs['Distance'].default_value = .05; wa = n('ShaderNodeTexWave'); wa.inputs['Scale'].default_value = 1.1; wa.inputs['Distortion'].default_value = 9; wa.inputs['Detail'].default_value = 3; wa.bands_direction = 'Y'; lk(co, wa.inputs[0]); lk(calc(n, lk, 'MULTIPLY', sec, calc(n, lk, 'ADD', calc(n, lk, 'MULTIPLY', fi, .6), calc(n, lk, 'MULTIPLY', wa.outputs[1], .35))), bu.inputs['Height']); lk(bu.outputs[0], b.inputs['Normal'])
    o = objet('plage', [(-4000, -1500, 0), (4000, -1500, 0), (4000, 6000, 0), (-4000, 6000, 0)], [(0, 1, 2, 3)], m); return o
def peau_baleine():
    """bleu ardoise marbré de taches claires, ventre plus pâle, longs sillons sous la gorge ; le dessin suit la peau quand elle nage"""
    m = D.materials.new('baleine'); m.use_nodes = True; t, n, lk, b = noeuds(m); at = n('ShaderNodeAttribute'); at.attribute_name = 'repos'; co = at.outputs['Vector']; a = bruit(t, n, lk, co, .95, 7, .72); c = bruit(t, n, lk, co, .17, 3, .5); s = calc(n, lk, 'ADD', calc(n, lk, 'MULTIPLY', a, .72), calc(n, lk, 'MULTIPLY', c, .28))
    r = n('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .40; e[0].color = (.060, .098, .135, 1); e[1].position = .60; e[1].color = (.30, .40, .47, 1); x = e.new(.49); x.color = (.110, .170, .220, 1); lk(s, r.inputs[0])
    d = n('ShaderNodeSeparateXYZ'); lk(co, d.inputs[0]); X, Y, Z = d.outputs; ven = passe(n, lk, Z, -.2, -1.9); mx = n('ShaderNodeMix'); mx.data_type = 'RGBA'; lk(calc(n, lk, 'MULTIPLY', ven, .55), mx.inputs[0]); lk(r.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.40, .47, .50, 1); lk(mx.outputs[2], b.inputs['Base Color'])
    an = calc(n, lk, 'ARCTAN2', X, calc(n, lk, 'MULTIPLY', Z, -1)); si = calc(n, lk, 'SINE', calc(n, lk, 'MULTIPLY', an, 38.)); gorge = calc(n, lk, 'MULTIPLY', passe(n, lk, Z, .1, -.7), calc(n, lk, 'MULTIPLY', passe(n, lk, Y, 1., 2.5), passe(n, lk, Y, 17., 13.)))
    bp = n('ShaderNodeBump'); bp.inputs['Strength'].default_value = .9; bp.inputs['Distance'].default_value = .09; lk(calc(n, lk, 'ADD', calc(n, lk, 'MULTIPLY', si, calc(n, lk, 'MULTIPLY', gorge, .5)), calc(n, lk, 'MULTIPLY', a, .5)), bp.inputs['Height']); lk(bp.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = .42; b.inputs['Coat Weight'].default_value = .22; b.inputs['Coat Roughness'].default_value = .22; return m
def habille_navire(o):
    """tôles rivetées, coulures, hublots allumés ; le pont est peint (pas de bois)"""
    C = dict(hull=('#0d0f12', .32), antifouling=('#5e1512', .5), superstructure=('#d6d2c8', .42), sheer_line=('#c99a3a', .35), wood_deck=('#8f8b84', .6), deck_thing_idk=('#b9b4aa', .5), buff=('#c9803a', .42), mast=('#b98a4e', .5), bridge_roof=('#c9c5bc', .5), boiler_casing=('#c9c5bc', .5))
    for i, m in enumerate(o.data.materials):
        k = next((q for q in C if m.name.startswith(q)), None)
        if m.name.startswith('glass'): o.data.materials[i] = feu('hublot', '#ffb864', 5.5); continue
        if not k: continue
        q = mat('n_' + k, *C[k]); t, n, lk, b = noeuds(q); co = n('ShaderNodeTexCoord').outputs['Object']; c0 = b.inputs['Base Color'].default_value[:]; x = n('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; co2 = bruit(t, n, lk, co, .5, 6, .65, (1, 1, .10)); x.inputs[0].default_value = .8; x.inputs[6].default_value = c0; cr = n('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .35; e[0].color = (.38, .32, .28, 1); e[1].position = .62; e[1].color = (1.1, 1.1, 1.1, 1); lk(co2, cr.inputs[0]); lk(cr.outputs[0], x.inputs[7]); lk(x.outputs[2], b.inputs['Base Color'])
        if k in ('hull', 'antifouling'):
            mp = n('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (PI / 2, 0, 0); lk(co, mp.inputs[0]); br = n('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.; br.inputs['Brick Width'].default_value = 9.; br.inputs['Row Height'].default_value = 1.8; br.inputs['Mortar Size'].default_value = .07; br.inputs['Mortar Smooth'].default_value = .6; lk(mp.outputs[0], br.inputs[0]); bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .10; lk(br.outputs['Fac'], bu.inputs['Height']); lk(bu.outputs[0], b.inputs['Normal'])
        o.data.materials[i] = q
def embrume(m, L):
    """dans les flaques aussi, le paquebot est caché par le brouillard tant qu'il n'est pas révélé"""
    t = m.node_tree; n = t.nodes.new; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; a = o.inputs[0].links[0].from_socket; v = n('ShaderNodeValue'); lp = n('ShaderNodeLightPath'); mu = n('ShaderNodeMath'); mu.operation = 'MULTIPLY'; t.links.new(v.outputs[0], mu.inputs[0]); t.links.new(lp.outputs['Is Glossy Ray'], mu.inputs[1]); e = n('ShaderNodeEmission'); e.inputs[0].default_value = (*BRUME, 1); x = n('ShaderNodeMixShader'); t.links.new(mu.outputs[0], x.inputs[0]); t.links.new(a, x.inputs[1]); t.links.new(e.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); L.append(v)
BRUME = (.17, .18, .19)
def prepare(ech=8):
    neuf(ech); s = bpy.context.scene
    with D.libraries.load(str(E / 'geants.blend')) as (a, b): b.objects = a.objects
    O = {}
    for o in b.objects: lie(o); O.setdefault(o.name.split('.')[0], o)
    plage(); hom = [o for o in b.objects if o.name.split('.')[0] not in ('navire', 'rex', 'baleine')]; p = D.objects.new('homme', None); lie(p); 
    for o in hom: o.parent = p
    p.rotation_euler[2] = math.radians(14); n = O['navire']; habille_navire(n); n.location = (NAV[0], NAV[1], -1.0); n.rotation_euler[2] = NAV[2]
    r = O['rex']; r.location = (-2.35, 2.5, -.03); r.rotation_euler[2] = math.radians(48); w = O['baleine']; w.data.materials.clear(); w.data.materials.append(peau_baleine()); w.data.shade_smooth()
    for q in r.data.materials:
        if 'Skin' in q.name: b_ = q.node_tree.nodes['Principled BSDF']; b_.inputs['Roughness'].default_value = .42
    lan = lampe('POINT', 14, '#ffae52', (0, 0, 0), taille=.03); lan.parent = p; lan.location = (.31, .09, .56); fo_, _ = ciel('kloppenheim_07_puresky', .55, float(os.environ.get('RC', 200)), teinte='#9fb4cc'); tw = s.world.node_tree; mc = tw.nodes.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.inputs[7].default_value = tuple(x / .55 for x in BRUME) + (1,); tw.links.new(fo_.inputs[0].links[0].from_socket, mc.inputs[6]); tw.links.new(mc.outputs[2], fo_.inputs[0]); LV = []; [embrume(q, LV) for q in n.data.materials]; sol = lampe('SUN', 5.2, '#ffa766', (190, -52, 44), (0, 0, 0), angle=2.); contre = lampe('SUN', 1.6, '#8fb4e8', (-150, 170, 90), (0, 0, 0), angle=8); contre.data.specular_factor = .10
    g = lambda o: (lambda v: (o.data.vertices.foreach_get('co', v), v.reshape(-1, 3).astype(np.float64))[1])(np.empty(len(o.data.vertices) * 3, np.float32)); return dict(s=s, rex=r, bal=w, nav=n, PR=g(r), PB=g(w), homme=p, sol=sol, LV=LV, mc=mc)
def baleine_la(t): u = t - T_BALEINE; return np.array([12.2 - 1.05 * u, 24 - .35 * u, 20.5 + .5 * math.sin(t * .8)]), math.radians(76 + 2.5 * math.sin(t * .5)), math.radians(6 * math.sin(t * .7)), math.radians(-4)
def anime(K):
    def f(t):
        q = 1 - doux((t - 8.) / 2.2); K['mc'].inputs[0].default_value = q
        for v in K['LV']: v.outputs[0].default_value = q
        bouge(K['rex'], respire(K['PR'], t)); bouge(K['bal'], ondule(K['PB'], t)); o, a, r, q = baleine_la(t); w = K['bal']; w.location = o; w.rotation_euler = (q, r, a); o, v, fo, ro = vue(t); filme(o, v, fo, ro, float(np.linalg.norm(o - v)), 2.0 if LOIN(t) < math.log(12) else 16)
    return f
if __name__ == '__main__':
    K = prepare(int(os.environ.get('ECH', 8))); anime(K)(0.); calcule(anime(K), liste(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else E / 'geants')
