"""Ce que les cinq films de janvier partagent : les étincelles, les lettres en points, les téléphones qui jouent de vraies vidéos de Clap, le clap en or,
la caméra qui ne s'arrête jamais. Tout est modelé ici (Blender, gratuit), en 9:16."""
import pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v5'), str(ICI.parent / 'v6')]
import os; os.environ.setdefault('V', '1')
from horlo import *
import horlo; horlo.CLIPS = S / 'jan/clips'   # de vraies vidéos de Clap, image par image (tirées des extraits du site)

def emission_couleur(nom, force=1.):
    """une matière qui brille de la couleur de chaque point, sans servir de lampe (aucun grain)"""
    m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; e = t.nodes.new('ShaderNodeEmission'); a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'couleur'; e.inputs[1].default_value = force; t.links.new(a.outputs['Color'], e.inputs[0]); t.links.new(e.outputs[0], [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0].inputs[0]); m.cycles.emission_sampling = 'NONE'; MAT[nom] = m; return m
def points_texte(s, taille, n, pol='jost-800-normal', graine=1):
    """n points tirés au hasard dans les lettres, à plat (x, y)"""
    c = D.curves.new('p', 'FONT'); c.body = s; c.size = taille; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.font = D.fonts.load(str(S / f'v5/pol/{pol}.ttf'), check_existing=True); o = lie(D.objects.new('p', c)); me = D.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(o); me.calc_loop_triangles()
    v = np.array([q.co[:] for q in me.vertices]); f = np.array([t.vertices[:] for t in me.loop_triangles]); a, b, c_ = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; w = np.linalg.norm(np.cross(b - a, c_ - a), axis=1); g = np.random.default_rng(graine); i = g.choice(len(f), n, p=w / w.sum()); r1, r2 = np.sqrt(g.random(n))[:, None], g.random(n)[:, None]; P = a[i] * (1 - r1) + b[i] * r1 * (1 - r2) + c_[i] * r1 * r2; return P[:, :2]
class Etincelles:
    """une nuée de grains lumineux : on donne à chaque image la place, la taille et la couleur de chacun"""
    def __init__(s, n, m='etincelle'):
        if m not in MAT: emission_couleur(m)
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=1, radius=1.); s.vb = np.array([v.co[:] for v in b.verts], np.float32); fb = np.array([[v.index for v in f.verts] for f in b.faces]); b.free(); k = len(s.vb); s.n, s.k = n, k
        s.me = D.meshes.new('e'); s.me.vertices.add(n * k); F = (fb[None] + k * np.arange(n)[:, None, None]).reshape(-1, 3); s.me.loops.add(F.size); s.me.polygons.add(len(F)); s.me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); s.me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); s.me.update(calc_edges=True); s.at = s.me.attributes.new('couleur', 'FLOAT_COLOR', 'POINT'); s.o = objet('etincelles', s.me, m)
    def va(s, P, r, C):
        P = np.asarray(P, np.float32); q = len(P); V_ = np.zeros((s.n, s.k, 3), np.float32); V_[:q] = P[:, None] + s.vb[None] * np.broadcast_to(np.asarray(r, np.float32), (q,))[:, None, None]; V_[q:] = (0, 0, -90); s.me.vertices.foreach_set('co', V_.ravel()); K = np.ones((s.n, s.k, 4), np.float32); K[:q, :, :3] = np.asarray(C, np.float32).reshape(-1, 1, 3) if np.ndim(C) > 1 else np.asarray(C, np.float32); s.at.data.foreach_set('color', K.ravel()); s.me.update()
def sphere(n, graine=1):
    """n directions bien réparties"""
    g = np.random.default_rng(graine); i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); a = PI * (1 + 5 ** .5) * i + g.uniform(-.1, .1, n); return np.stack([np.cos(a) * np.sin(f), np.sin(a) * np.sin(f), np.cos(f)], 1)
def eclate(c, R, u, n, coul, graine=1, chute=1.6, vie=1.7, traine=5, r=.045, aplati=None):
    """une bombe : rend (places, tailles, couleurs) de ses étincelles et de leur traîne, `u` secondes après l'éclat"""
    if u <= 0 or u > vie: return None
    d = sphere(n, graine); g = np.random.default_rng(graine + 7); v = g.uniform(.82, 1.06, n)[:, None]; A = []; B = []; Z = []
    if aplati is not None: d = d * np.asarray(aplati)
    for k in range(traine):
        w = max(0., u - .045 * k); p = np.asarray(c) + d * v * R * (1 - math.exp(-3.4 * w)) - np.array((0, 0, 1)) * chute * .5 * w * w; q = (1 - k / traine) ** 1.2 * max(0., 1 - (u / vie) ** 3); s_ = g.uniform(.5, 1, n) if u > .75 * vie else 1.; A.append(p); B.append(np.full(n, r * (.45 + .55 * q)) * s_); Z.append(np.outer(np.full(n, q), coul) * (1 + 3 * math.exp(-9 * u)))
    return np.concatenate(A), np.concatenate(B), np.concatenate(Z)
def assemble(L):
    L = [x for x in L if x is not None]
    if not L: return np.full((1, 3), -90.), np.array([.001]), np.zeros((1, 3))
    return np.concatenate([x[0] for x in L]), np.concatenate([np.broadcast_to(x[1], (len(x[0]),)) for x in L]), np.concatenate([np.broadcast_to(x[2], (len(x[0]), 3)) for x in L])
def telephone(nom, clip, force=1., a=0, e=1., cadre='orpoli', parent=None, dos='onyx'):
    """un téléphone à bord d'or dont l'écran joue une vraie vidéo de Clap ; haut vers +y, écran vers +z"""
    v = vide('tel', parent); dalle(1.10 * e, 2.16 * e, .11 * e, .17 * e, .028 * e, cadre, v); dalle(1.045 * e, 2.105 * e, .06 * e, .15 * e, .012 * e, dos, v, (0, 0, .034 * e)); m, va = film(nom, clip, force, a); m.cycles.emission_sampling = 'NONE'; ecran(1.0 * e, 2.06 * e, .135 * e, m, v, (0, 0, .0685 * e)); return v, va
def route(K):
    """la caméra : des clés (t, place, cible, focale, roulis) reliées sans jamais s'arrêter"""
    T_ = np.array([k[0] for k in K], float); Y = np.array([[*k[1], *k[2], k[3], k[4] if len(k) > 4 else 0.] for k in K], float); M = np.zeros_like(Y); n = len(K)
    for i in range(n): a, b = max(0, i - 1), min(n - 1, i + 1); M[i] = (Y[b] - Y[a]) / max(1e-6, T_[b] - T_[a])
    def va(t):
        i = int(np.clip(np.searchsorted(T_, t, 'right') - 1, 0, n - 2)); h = T_[i + 1] - T_[i]; u = np.clip((t - T_[i]) / h, 0, 1.15); y = (2 * u ** 3 - 3 * u ** 2 + 1) * Y[i] + (u ** 3 - 2 * u ** 2 + u) * h * M[i] + (-2 * u ** 3 + 3 * u ** 2) * Y[i + 1] + (u ** 3 - u ** 2) * h * M[i + 1]; return tuple(y[:3]), tuple(y[3:6]), y[6], y[7]
    return va
def titre(s, t, ep, b, m, parent=None, loc=(0, 0, 0), pol='polices/Bricolage-800.ttf', serre=.97):
    c = D.curves.new('t', 'FONT'); c.body = s; c.size = t; c.extrude = ep / 2; c.bevel_depth = b; c.bevel_resolution = 3; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.space_character = serre; c.font = D.fonts.load(str(ICI.parent / pol) if '/' in pol else str(S / f'v5/pol/{pol}.ttf'), check_existing=True); o = lie(D.objects.new('t', c)); me = D.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(o); return objet('titre', lisse(me, 30), m, parent, loc)
def montre_si(o, oui):
    """cache ou montre un objet et tout ce qu'il porte"""
    if o.get('vu') == int(oui): return
    o['vu'] = int(oui)
    for q in [o, *o.children_recursive]: q.hide_render = not oui; q.hide_viewport = False
def le_clap(parent=None, e=1., laque='laque', or_='orpoli'):
    """le clap de cinéma, laque et or : l'ardoise, la barre fixe et la barre qui claque (rend le tout et la barre, charnière à gauche)"""
    v = vide('clap', parent); L_, H_, B_ = 3.2 * e, 2.2 * e, .36 * e; dalle(L_, H_, .22 * e, .16 * e, .035 * e, laque, v); q = lambda l, h, r: [(cx + r * math.cos(math.radians(a0 + 9 * k)), cy + r * math.sin(math.radians(a0 + 9 * k))) for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)) for k in range(11)]
    objet('cadre', decoupe([q(L_ - .12 * e, H_ - .12 * e, .12 * e), q(L_ - .22 * e, H_ - .22 * e, .08 * e)[::-1]], .05 * e, .012 * e, 2, 50), or_, v, (0, 0, .125 * e)); tri = [(-.34 * e, -.46 * e), (.50 * e, 0), (-.34 * e, .46 * e)]; objet('lecture', decoupe([tri], .12 * e, .03 * e, 3, 30), or_, v, (0, 0, .15 * e))
    def barre(p, sens):
        dalle(L_, B_, .22 * e, .06 * e, .02 * e, laque, p); w = .30 * e; h = B_ - .09 * e; bi = .24 * e * sens
        for k in range(5): a = -L_ / 2 + .22 * e + k * .60 * e + (0 if sens > 0 else .24 * e); objet('bande', decoupe([[(a, -h / 2), (a + w, -h / 2), (a + w + bi, h / 2), (a + bi, h / 2)]], .06 * e, .012 * e, 2, 50), or_, p, (0, 0, .125 * e))
    f = vide('fixe', v, (0, H_ / 2 + B_ / 2 + .02 * e, 0)); barre(f, 1); pv = vide('pivot', v, (-L_ / 2 + .12 * e, H_ / 2 + B_ + .04 * e, 0)); b = vide('bras', pv, (L_ / 2 - .12 * e, B_ / 2, 0)); barre(b, -1); return v, pv
