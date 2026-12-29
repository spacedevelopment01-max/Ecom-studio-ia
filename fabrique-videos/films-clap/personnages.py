"""Les personnages et les pièces partagés par plusieurs films : le disque percé, la panne d'idées, la grosse flemme."""
from objets import *
def troue(r, ep, trous, m):
    """un disque percé de trous ronds"""
    o = brut(cylindre(r, ep, .0, 96), ma(m)); o.rotation_euler = (0, 0, 0)
    for x, y, q in trous: c = cylindre(q, ep * 3, .0, 40); c.location = (x, y, 0); b = o.modifiers.new('b', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; c.hide_render = True; c.hide_viewport = True
    w = o.modifiers.new('bi', 'BEVEL'); w.width = .025; w.segments = 2; w.limit_method = 'ANGLE'; w.angle_limit = R(50); [setattr(b.object, 'hide_viewport', False) for b in o.modifiers if b.type == 'BOOLEAN']; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); K = [b.object for b in o.modifiers if b.type == 'BOOLEAN']; o.modifiers.clear(); o.data = me; [bpy.data.objects.remove(k) for k in K]; lisse(o, 35); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 100; return o
def la_panne():
    """l'ampoule grillée, noircie, toute penaude"""
    p = vide(); m = matiere('grise', '#6f7686', .12, vernis=1.0, sousp=.05); t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.1; n.inputs['Detail'].default_value = 5; c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], n.inputs['Vector']); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .42; r.color_ramp.elements[0].color = (.012, .012, .016, 1); r.color_ramp.elements[1].position = .62; r.color_ramp.elements[1].color = (.24, .27, .34, 1); t.links.new(n.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    e = 3.55; v = tournee([(x * e, z * e) for x, z in ((0, 1.20), (.10, 1.19), (.26, 1.13), (.39, 1.00), (.44, .84), (.42, .68), (.33, .52), (.23, .40), (.19, .30), (.19, .26))], m, 48); doux(v); c = tournee([(x * e, z * e) for x, z in [(.0, 0), (.09, 0), (.13, .05), (.20, .08)] + [(.20 + .018 * (i % 2), .09 + .022 * i) for i in range(9)] + [(.20, .29), (.0, .30)]], 'acier', 56); attacher([v, c], p); Y = yeux(p, 0, -1.30, 2.95, .40, .46, (0, 0), .45, m, -20); return p, Y
def la_flemme():
    """un gros pouf tout mou, qui dort debout"""
    p = vide(); m = matiere('satin', '#7a4fd0', .38, sousp=.05, bosse=(260, .12)); V = tournee([(0, 0), (1.35, .02), (1.78, .30), (1.86, .80), (1.66, 1.40), (1.36, 1.95), (1.20, 2.40), (1.10, 2.85), (.86, 3.22), (.50, 3.42), (.16, 3.50), (0, 3.51)], m, 96); s = V.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; r = random.Random(4)
    for v in V.data.vertices: a = math.atan2(v.co.y, v.co.x); q = max(0, 1 - v.co.z / 3.4); d = 1 + .035 * math.sin(a * 7 + v.co.z * 2) * q + .03 * math.sin(v.co.z * 7) * q; v.co.x *= d; v.co.y *= d
    O = [V]; bo = matiere('bonnet', '#2b54d8', .4, sousp=.05, bosse=(260, .12)); b = [(1.08, 0), (1.10, .16), (1.02, .30), (.86, .62), (.62, .98), (.38, 1.32), (.18, 1.62), (.05, 1.80), (0, 1.82)]; h = tournee(b, bo, 56); 
    for v in h.data.vertices: k = max(0, v.co.z - .4); v.co.x += .42 * k * k; v.co.z -= .20 * k * k
    h.location = (0, 0, 2.92); O.append(h); w = brut(tore(1.08, .15), ma('blanc')); w.location = (0, 0, 2.96); O.append(w); O.append(rond(.24, 1.42, 0, 4.02, 'blanc', 32)); attacher(O, p); Y = yeux(p, 0, -1.02, 2.28, .36, .42, (0, .3), .82, m, -6); return p, Y
def coul(h): h = h.lstrip('#'); return (*[(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)], 1)
def marbre(nom, clair, veine, rug=.12, ech=1.1, damier=None):
    """un marbre poli, avec ses veines ; damier = la seconde couleur des dalles"""
    if nom in M: return M[nom]
    m = matiere(nom, clair, rug, vernis=.5); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; c = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = ech; n.inputs['Detail'].default_value = 6; n.inputs['Distortion'].default_value = .7; t.links.new(c.outputs['Object'], n.inputs['Vector']); r = N('ShaderNodeValToRGB'); E = r.color_ramp.elements; E[0].position = .478; E[0].color = coul(clair); E[1].position = .522; E[1].color = coul(clair); e = E.new(.50); e.color = coul(veine); t.links.new(n.outputs[0], r.inputs[0]); s = r.outputs[0]
    if damier: k = N('ShaderNodeTexChecker'); k.inputs['Scale'].default_value = 34; t.links.new(c.outputs['Object'], k.inputs['Vector']); r2 = N('ShaderNodeValToRGB'); E = r2.color_ramp.elements; E[0].position = .45; E[0].color = coul(damier); E[1].position = .55; E[1].color = coul(damier); e = E.new(.50); e.color = coul('#8b93b0'); t.links.new(n.outputs[0], r2.inputs[0]); x = N('ShaderNodeMix'); x.data_type = 'RGBA'; t.links.new(k.outputs['Fac'], x.inputs[0]); t.links.new(r.outputs[0], x.inputs[6]); t.links.new(r2.outputs[0], x.inputs[7]); s = x.outputs[2]
    t.links.new(s, b.inputs['Base Color']); M[nom] = m; return m
