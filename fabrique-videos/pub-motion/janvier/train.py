"""« Le train » : un train de luxe turquoise, crème et or file dans la neige au lever du jour ; ses grandes vitres sont de vraies vidéos de Clap. Quatre voitures fabriquent
la vidéo, un billet d'or « −40 % » est poinçonné, le tableau des départs affiche le 31. Usage : python train.py <dossier> <images a-b ou liste> [échantillons] [échelle %]"""
import json, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI)]
ARG = sys.argv[1:]; sys.argv = sys.argv[:1]
from commun import *
TPS = json.loads((ICI / 'temps.json').read_text())['train']; ECH = int(ARG[2]) if len(ARG) > 2 else 6; PC = int(ARG[3]) if len(ARG) > 3 else 50
QUAI, BORD, ATEL, BIL, TAB, PLACE, FIN_ = (TPS[k] for k in ('quai', 'bord', 'ateliers', 'billet', 'tableau', 'place', 'fin'))
neuf(); matieres(); mat('orvif', Base_Color=(1., .70, .26), Metallic=1., Roughness=.20); MAT['orpoli'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1., .70, .26, 1)
mat('turquoise', Base_Color=(.002, .070, .088), Roughness=.18, Specular_IOR_Level=.5, Coat_Weight=1., Coat_Roughness=.03); mat('creme', Base_Color=(.86, .74, .56), Roughness=.28, Coat_Weight=.6, Coat_Roughness=.06); mat('neige', Base_Color=(.80, .84, .92), Roughness=.75, Specular_IOR_Level=.2); mat('cuir', Base_Color=(.70, .30, .16), Roughness=.42); mat('marine', Base_Color=(.010, .020, .050), Roughness=.35); mat('rouge', Base_Color=(.55, .004, .012), Roughness=.4); mat('quai', Base_Color=(.42, .44, .50), Roughness=.55)
MAT['lampe'] = lumineux('lampe', (1., .78, .46), 6.); MAT['lampe'].cycles.emission_sampling = 'NONE'; MAT['phare'] = lumineux('phare', (1., .90, .70), 22.); MAT['phare'].cycles.emission_sampling = 'NONE'
rect = lambda l, h, r, x=0., y=0.: [(x + cx + r * math.cos(math.radians(a0 + 9 * k)), y + cy + r * math.sin(math.radians(a0 + 9 * k))) for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)) for k in range(11)]
# ------------------------------------------------ une voiture (longueur 9, le côté ouvert vers −y)
LV, PAS = 8.5, 9.0; MODELE = []
def piece(*a, **k): MODELE.append((a, k))
cote_haut = decoupe([rect(LV, 3.05, .12), rect(7.3, 2.70, .26, 0, .02)[::-1]], .10, .02, 2, 40); cote_bas = decoupe([rect(LV, 1.0, .10)], .12, .03, 2, 40); cadre_v = decoupe([rect(7.44, 2.84, .32, 0, .02), rect(7.26, 2.66, .24, 0, .02)[::-1]], .07, .015, 2, 40); fond_v = decoupe([rect(LV, 3.05, .12)], .06, .01, 2, 40)
toit_P = [(1.42 * math.cos(a), .55 * math.sin(a)) for a in np.linspace(0, PI, 24)]; toit = decoupe([toit_P + [(-1.42, -.08), (1.42, -.08)]], LV, .04, 2, 40); sol_v = decoupe([rect(LV, 2.6, .05)], .10, .01, 2, 40); filet = decoupe([rect(LV - .2, .045, .02)], .03, .008, 1, 40); roue_ = None
def voiture(x, parent):
    v = vide('voiture', parent, (x, 0, 0)); R = PI / 2
    def o(me, m, loc, rot=(R, 0, 0)):
        q = objet('p', me, None, v, loc); q.rotation_euler = rot
        if not me.materials: me.materials.append(MAT[m])
        return q
    o(cote_haut, 'creme', (0, -1.32, 3.30)); o(cote_bas, 'turquoise', (0, -1.33, 1.28)); o(cadre_v, 'orpoli', (0, -1.38, 3.30)); o(fond_v, 'paroi', (0, 1.28, 3.30)); o(toit, 'turquoise', (0, 0, 4.86), (R, 0, R)); o(sol_v, 'marine', (0, 0, 1.0), (0, 0, 0)); o(filet, 'orvif', (0, -1.41, 1.70)); o(filet, 'orvif', (0, -1.41, .88)); o(filet, 'orvif', (0, -1.38, 4.78))
    for s_ in (-1, 1): b = objet('boggie', chassis, None, v, (s_ * 2.9, 0, .55)); [objet('roue', roue_me, None, v, (s_ * 2.9 + d, -1.0, .46)) for d in (-.6, .6)]
    for s_ in (-2.7, 0, 2.7): q = objet('plaf', applique, None, v, (s_, .1, 4.68))
    return v
mat('paroi', Base_Color=(.62, .30, .20), Roughness=.45, Emission_Color=(1., .52, .30, 1), Emission_Strength=.24); MAT['paroi'].cycles.emission_sampling = 'NONE'; chassis = decoupe([rect(2.2, 1.9, .1)], .34, .03, 2, 40); chassis.materials.append(MAT['marine']); applique = decoupe([rect(1.5, .22, .08)], .05, .01, 1, 40); applique.materials.append(MAT['lampe'])
w_ = tour(arrondi([(.10, -.08), (.44, -.08), (.44, .0), (.50, .0), (.50, .06), (.38, .06), (.34, .02), (.16, .02), (.12, .10), (.10, .10)], .012), 48, 'orpoli', None, ferme=True); roue_me = w_.data; w_.hide_render = True; roue_me.transform(Matrix.Rotation(PI / 2, 4, 'X'))
train = vide('train'); VOIT = [voiture(-PAS * k, train) for k in range(1, 11)]
# ------------------------------------------------ la locomotive, son phare et son clap
loco = vide('loco', train); nez = [(0, 0), (2.9, 0), (3.5, .25), (3.75, .8), (3.60, 1.9), (3.0, 2.95), (2.1, 3.70), (1.0, 4.02), (-4.2, 4.02), (-4.2, 0)]; o = objet('nez', decoupe([arrondi(nez, .35, 8)], 2.66, .22, 5, 50), 'turquoise', loco, (0, 0, .85)); o.rotation_euler = (PI / 2, 0, 0)
o = objet('bande', decoupe([arrondi([(-4.15, 1.45), (3.66, 1.45), (3.72, 1.2), (3.74, .98), (-4.15, .98)], .05)], 2.72, .03, 2, 50), 'creme', loco, (0, 0, .85)); o.rotation_euler = (PI / 2, 0, 0)
for z in (1.52, .92): o = objet('fil', decoupe([rect(7.7, .05, .02)], 2.76, .01, 1, 40), 'orvif', loco, (-.25, 0, .85 + z)); o.rotation_euler = (PI / 2, 0, 0)
for y in (-.78, .78): c = tour(arrondi([(0, 0), (.30, 0), (.30, .16), (.24, .20), (0, .20)], .03), 48, 'orpoli', loco, (3.52, y, 2.0)); c.rotation_euler = (0, PI / 2, 0); c = tour([(0, .21), (.21, .205), (.21, .19)], 48, 'phare', loco, (3.52, y, 2.0)); c.rotation_euler = (0, PI / 2, 0)
for s_ in (-2.6, -.8, 1.0): [objet('roue', roue_me, None, loco, (s_ + d, -1.05, .46)) for d in (-.55, .55)]
pare = objet('pare', decoupe([rect(2.0, .9, .25)], .08, .02, 2, 40), 'onyx', loco, (2.66, 0, 4.16)); pare.rotation_euler = (0, .80, PI / 2); pare.rotation_euler = (PI / 2 - .72, 0, PI / 2)
emb, embras = le_clap(loco, .62, 'rouge', 'orvif'); emb.location = (3.86, 0, 2.75); emb.rotation_euler = (PI / 2, 0, PI / 2)
# ------------------------------------------------ ce qui voyage : des vidéos dans toutes les vitres, et les quatre ateliers
NOMS = ['quiz', 'peur', 'carte', 'mannequins', 'course', 'dessinvie', 'top', 'emojis', 'objets', 'motion', 'illusion', 'miniserie', 'dessin', 'descente', 'intrus', 'astuce']; TEL = []
for k in range(24): t_, va = telephone(f't{k}', NOMS[k % 16], 1.15, 13 * k % 130, .86); t_.parent = VOIT[4 + k // 4]; t_.location = ((1.5 - k % 4) * 1.74, -1.0, 3.30); t_.scale = [1.24] * 3; t_.rotation_euler = (PI / 2, 0, 0); TEL.append((t_, va))
QTEL = []
for k in range(16): t_, va = telephone(f'q{k}', NOMS[(5 * k + 3) % 16], 1.15, 11 * k % 120, .86); t_.parent = VOIT[k // 4]; t_.location = ((1.5 - k % 4) * 1.74, -1.0, 3.30); t_.scale = [1.24] * 3; t_.rotation_euler = (PI / 2, 0, 0); QTEL.append((t_, va))
AT = []
for k in range(4): a = vide(f'atelier{k}', VOIT[k]); a.location = (0, -.55, 2.0); a.scale = [1.30] * 3; AT.append(a)
CHX = [telephone(f'c{k}', n, 1.2, 30 * k, .80) for k, n in enumerate(('peur', 'quiz', 'course', 'illusion', 'dessinvie'))]
for k, (t_, va) in enumerate(CHX): t_.parent = AT[0]
# l'histoire : une plume d'or qui trace une ligne
plume = vide('plume', AT[1]); tour(arrondi([(0, .9), (.13, .9), (.17, 1.3), (.16, 2.3), (.06, 2.5), (0, 2.5)], .03), 48, 'turquoise', plume); anneau(.15, .185, 1.22, 1.32, 'orpoli', plume, b=.01); o = objet('bec', decoupe([[(0, 0), (.15, .52), (.11, .95), (-.11, .95), (-.15, .52)], rond(.035, 16, 0, .52)[::-1]], .05, .01, 2, 30), 'orpoli', plume); o.rotation_euler = (PI / 2, 0, 0)
LP = [(-2.9 + 5.8 * i / 219, 0, .34 * math.sin(i * .21) * (1 + .5 * math.sin(i * .043)) + .10 * math.sin(i * .61)) for i in range(220)]; ligne = fil(LP, .038, 'orpoli', AT[1], (0, 0, .0)); page = objet('page', decoupe([rect(6.4, 1.62, .1)], .04, .01, 2, 40), 'creme', AT[1], (0, .22, .60)); page.rotation_euler = (PI / 2, 0, 0); ligne.location = (0, .12, .55)
# la voix : un micro d'or et ses ondes
mic = vide('mic', AT[2]); tour(arrondi([(0, .50), (.36, .56), (.44, .80), (.44, 1.35), (.34, 1.62), (0, 1.72)], .06), 64, 'marine', mic)
for k in range(9): anneau(.43, .475, .62 + .11 * k, .665 + .11 * k, 'orpoli', mic, b=.008, n=96)
tour(arrondi([(0, -.9), (.55, -.9), (.55, -.82), (.08, -.74), (.07, .45), (.20, .52), (0, .52)], .02), 48, 'orpoli', mic); ONDES = []
for k in range(5): o = tour([(.985, 0), (1.0, .015), (1.015, 0), (1.0, -.015)], 128, 'orvif', AT[2], ferme=True, angle=60); o.rotation_euler = (PI / 2, 0, 0); o.location = (0, .1, 1.05); ONDES.append(o)
# les images : deux bobines d'or et la vidéo au milieu
BOB = []
for s_ in (-1, 1): v = vide('bob', AT[3]); v.location = (s_ * 1.42, .1, .98); v.rotation_euler = (PI / 2, 0, 0); objet('b', decoupe([rond(.90, 128)] + [rond(.24, 32, .55 * math.cos(TAU * k / 5), .55 * math.sin(TAU * k / 5))[::-1] for k in range(5)] + [rond(.09, 24)[::-1]], .07, .015, 2, 40), 'orpoli', v, (0, 0, .16)); tour([(.28, -.1), (.76, -.1), (.76, .1), (.28, .1)], 96, 'rouge', v, ferme=True); BOB.append(v)
GV, gva = telephone('gv', 'dessin', 1.25, 10, .92); GV.parent = AT[3]; GV.location = (0, -.1, 1.0); GV.rotation_euler = (PI / 2, 0, 0)
# ------------------------------------------------ le dehors : neige, sapins blancs, montagnes, ciel du matin
t = bpy.context.scene.world.node_tree; n = t.nodes.new; b = t.nodes['Background']; c = n('ShaderNodeTexCoord'); x = n('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Generated'], x.inputs[0]); q = n('ShaderNodeValToRGB'); t.links.new(x.outputs[2], q.inputs[0]); e = q.color_ramp.elements; e[0].position = 0.; e[0].color = (1., .50, .22, 1); e[1].position = .75; e[1].color = (.06, .20, .55, 1)
for p, k in ((.07, (1., .52, .30, 1)), (.20, (1., .42, .46, 1)), (.38, (.42, .34, .70, 1))): z = e.new(p); z.color = k
t.links.new(q.outputs[0], b.inputs[0]); b.inputs[1].default_value = .55
so = D.lights.new('soleil', 'SUN'); so.energy = 6.8; so.angle = .03; so.color = (1., .62, .34); o = lie(D.objects.new('soleil', so)); o.rotation_euler = Vector((.62, .62, -.40)).to_track_quat('-Z', 'Y').to_euler(); g = np.random.default_rng(3)
def relief(nx, ny, x0, x1, y0, y1, f, m, nom):
    X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)); Z = f(X, Y); me = D.meshes.new(nom); i = np.arange(nx * ny).reshape(ny, nx); me.from_pydata(np.stack([X, Y, Z], 2).reshape(-1, 3).tolist(), [], np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], 2).reshape(-1, 4).tolist()); return objet(nom, lisse(me, 180), m)
CY = 120.; sin_ = lambda X, k, p=0: np.sin(TAU * k * X / CY + p)   # le paysage se répète tous les 120 m : il défile sans fin
SOLS = [relief(241, 60, -CY, CY, 2.6, 62, lambda X, Y: -.10 + (.5 * sin_(X, 3) + .35 * sin_(X, 7, 1) * np.cos(Y * .2)) * np.clip((Y - 4) / 12, 0, 1) + np.clip((Y - 14) / 30, 0, 2) ** 1.5 * 4.2, 'neige', 'pre'), relief(241, 30, -CY, CY, -40, 2.6, lambda X, Y: -.06 + .5 * np.clip((-Y - 5) / 14, 0, 1.6) * (1 + sin_(X, 4) * .5) - 1.2 * np.clip((-Y - 16) / 16, 0, 1), 'neige', 'avant')]
MONT = relief(260, 30, -230, 230, 70, 150, lambda X, Y: (26 + 15 * np.abs(np.sin(X * .031 + 1)) + 12 * np.abs(np.sin(X * .083 + Y * .05)) + 5 * np.abs(np.sin(X * .21 + 2 + Y * .11))) * np.clip((Y - 66) / 50, 0, 1) - 3, 'neige', 'montagnes')
sap = []; b_m = bmesh.new()
for k in range(5): r_ = 1.25 - .22 * k; bmesh.ops.create_cone(b_m, cap_ends=True, segments=18, radius1=r_, radius2=r_ * .22, depth=1.15, matrix=Matrix.Translation((0, 0, .9 + .72 * k)))
sap_me = D.meshes.new('sapin'); b_m.to_mesh(sap_me); b_m.free(); sap_me.materials.append(MAT['neige']); mat('verglas', Base_Color=(.30, .46, .50), Roughness=.6); sap_me.materials.append(MAT['verglas'])
for i, f_ in enumerate(sap_me.polygons): f_.material_index = 1 if f_.normal.z < -.5 else 0
SAP = []
for k in range(90): x0, y0, s_ = g.uniform(-CY / 2, CY / 2), g.uniform(7, 40), g.uniform(.9, 2.0); o = objet('sapin', sap_me, None, None, (x0, y0, .1 + max(0, (y0 - 14) / 30) ** 1.5 * 4.2)); o.scale = (s_, s_, s_ * g.uniform(1.1, 1.6)); SAP.append((o, x0))
rail = decoupe([[(-150, -.05), (150, -.05), (150, .05), (-150, .05)]], .10, .015); [objet('rail', rail, 'chrome' if 0 else 'acier', None, (0, y, .0)) for y in (-1.02, 1.02)]
NEI, va_n, gn = poussiere(1500, .030, 'neige', 8); PN = gn.uniform((-16, -13, 0), (16, 12, 11), (1500, 3)); VN = gn.uniform(.6, 1.3, 1500)
# ------------------------------------------------ le quai : dalle claire, horloge, lampadaires, et une valise toute seule
quai = vide('quai'); o = dalle(60, 7.0, .9, .05, .04, 'quai', quai, (0, -5.3, .35)); dalle(60, .22, .03, .02, .01, 'orvif', quai, (0, -2.1, .815))
for x0 in (-13, -4.6, 5.4, 14): tour(arrondi([(0, 0), (.22, 0), (.20, .30), (.07, .42), (.06, 4.0), (0, 4.0)], .03), 32, 'marine', quai, (x0, -2.9, .8)); s_ = tour(arrondi([(0, -.28), (.26, -.18), (.30, .05), (.16, .28), (0, .32)], .08), 32, 'lampe', quai, (x0, -2.9, 5.1))
val = vide('valise', quai, (.55, -4.0, .8)); o = dalle(1.15, .82, .42, .12, .04, 'cuir', val, (0, 0, .50)); o.rotation_euler = (PI / 2, 0, 0)
for x0 in (-.36, .36): o = dalle(.10, .86, .46, .02, .015, 'orvif', val, (x0, 0, .50)); o.rotation_euler = (PI / 2, 0, 0)
o = objet('poignee', decoupe([rect(.44, .24, .10), rect(.32, .13, .06)[::-1]], .07, .02, 2, 40), 'orpoli', val, (0, 0, .98)); o.rotation_euler = (PI / 2, 0, 0)
hor = vide('horloge', quai, (-1.55, -3.1, 4.5)); tour(arrondi([(0, -.14), (.82, -.14), (.92, -.10), (.92, .10), (.82, .15), (.76, .08), (0, .08)], .03), 96, 'orpoli', hor).rotation_euler = (PI / 2, 0, 0); o = tour([(0, .10), (.755, .10), (.755, .05)], 96, 'creme', hor); o.rotation_euler = (PI / 2, 0, 0); [setattr(dalle(.05, .16, .03, .01, .005, 'marine', hor, (.63 * math.sin(TAU * k / 12), -.11, .63 * math.cos(TAU * k / 12))), 'rotation_euler', (PI / 2, TAU * k / 12, 0)) for k in range(12)]; AIG = []
for l, e_ in ((.62, .05), (.42, .075)): v = vide('aig', hor, (0, -.125, 0)); dalle(e_, l, .02, .015, .005, 'marine', v, (0, 0, l / 2 - .06)).rotation_euler = (PI / 2, 0, 0); AIG.append(v)
fil([(0, 0, .9), (0, 0, 2.6)], .05, 'marine', hor)
# ------------------------------------------------ le billet d'or et le tableau des départs
billet = vide('billet'); BL, BH = 4.4, 2.05; enc = [(BL / 2, -BH / 2), (BL / 2, -.26)] + [(BL / 2 - .26 * math.cos(a), .26 * math.sin(a)) for a in np.linspace(-PI / 2, PI / 2, 12)] + [(BL / 2, .26), (BL / 2, BH / 2), (-BL / 2, BH / 2), (-BL / 2, .26)] + [(-BL / 2 + .26 * math.cos(a), .26 * math.sin(a)) for a in np.linspace(PI / 2, -PI / 2, 12)] + [(-BL / 2, -.26), (-BL / 2, -BH / 2)]
plein = objet('plein', decoupe([enc], .07, .018, 2, 40), 'orvif', billet); troue = objet('troue', decoupe([enc, rond(.17, 32, 1.62, .62)[::-1]], .07, .018, 2, 40), 'orvif', billet); objet('filet', decoupe([rect(BL - .5, BH - .34, .1), rect(BL - .58, BH - .42, .08)[::-1]], .03, .006), 'rouge', billet, (0, 0, .04)); titre('−40 %', 1.22, .07, .015, 'rouge', billet, (0, -.05, .07), 'polices/Bricolage-800.ttf'); titre('JANVIER 2027', .24, .03, .005, 'marine', billet, (0, .70, .05)); conf = tour(arrondi([(0, -.035), (.17, -.035), (.17, .035), (0, .035)], .01), 32, 'orvif')
tab = vide('tableau'); o = dalle(6.2, 4.5, .35, .15, .05, 'marine', tab); objet('cadre', decoupe([rect(6.3, 4.6, .18), rect(5.95, 4.25, .12)[::-1]], .42, .03), 'orpoli', tab); VOLETS = []
for li, (mot, y) in enumerate((('DÉPART', 1.25), ('31', -.08), ('JANVIER', -1.45))):
    t_ = (.72, 1.35, .72)[li]; l_ = t_ * (.98, .86, .94)[li]; x0 = -l_ * (len(mot) - 1) / 2
    for i, ch in enumerate(mot): v = vide('volet', tab, (x0 + i * l_ * 1.06 - .03 * (len(mot) - 1) * l_, y, .22)); dalle(l_ * .96, t_ * 1.16, .05, .05, .01, 'onyx', v); o = titre(ch, t_ * 1.02, .02, .004, 'creme' if li != 1 else 'orvif', v, (0, -.02 * t_, .035), 'oswald-700'); VOLETS.append((v, li, i))
# ------------------------------------------------ la place libre : un fauteuil de cuir clair, une lampe, un téléphone
salon = vide('salon'); salon.location = (0, 400, 0); mat('moquette', Base_Color=(.012, .09, .10), Roughness=.9); mat('cuirclair', Base_Color=(.78, .62, .44), Roughness=.36); o = dalle(12, 9, .1, .05, .01, 'moquette', salon, (0, 0, -.05)); o = dalle(12, 6, .1, .05, .01, 'turquoise', salon, (0, 2.6, 3.)); o.rotation_euler = (PI / 2, 0, 0)
for z in (1.1, 4.3): o = dalle(12, .06, .05, .02, .01, 'orvif', salon, (0, 2.50, z)); o.rotation_euler = (PI / 2, 0, 0)
fen = vide('fen', salon, (0, 2.45, 2.75)); fen.rotation_euler = (PI / 2, 0, 0); objet('f', decoupe([rect(4.6, 2.5, .3), rect(4.3, 2.2, .2)[::-1]], .16, .03), 'orpoli', fen); GF, gfv = film('gf', 'mannequins', .9, 30); mc = lumineux('aube', (1., .55, .42), 1.3); mc.cycles.emission_sampling = 'NONE'; ecran(4.4, 2.3, .2, mc, fen, (0, 0, .02)); SS = []
for k in range(10): o = objet('sf', sap_me, None, fen, (0, -1.15 + .1 * (k % 3), .06)); o.scale = (.24, .24, .03); o.rotation_euler = (-PI / 2, 0, 0); o.scale = (.22, .03, .25 + .05 * (k % 4)); SS.append(o)
fau = vide('fauteuil', salon, (0, .9, 0)); coussin = lambda l, h, e, loc, rot=(0, 0, 0): setattr(dalle(l, h, e, .22, .12, 'cuirclair', fau, loc), 'rotation_euler', rot); coussin(2.1, 1.7, .55, (0, -.1, .75)); coussin(2.1, 2.1, .5, (0, .75, 1.65), (PI / 2 - .16, 0, 0)); [coussin(.46, 1.8, .95, (s_ * 1.18, -.1, .95)) for s_ in (-1, 1)]; [tour(arrondi([(0, 0), (.07, 0), (.05, .5), (0, .5)], .01), 20, 'orpoli', fau, (x0, y0, 0)) for x0 in (-1, 1) for y0 in (-.8, .6)]
PT, ptv = telephone('pt', 'quiz', 1.35, 20, 1.0); PT.parent = salon; PT.location = (0, .72, 2.05); PT.rotation_euler = (PI / 2 - .22, 0, 0)
for s_ in (-1, 1): l_ = vide('lampe', salon, (s_ * 1.50, 1.75, 0)); tour(arrondi([(0, 0), (.42, 0), (.40, .06), (.06, .12), (.05, 2.5), (0, 2.5)], .02), 40, 'orpoli', l_); tour([(.30, 3.15), (.62, 2.45), (.60, 2.45), (.28, 3.15)], 48, 'lampe', l_, ferme=True)
boite((0, 394, 6), (0, 401, 1.6), 5, 3, 420, (1, .90, .76)); boite((-5, 397, 3), (0, 401, 1.6), 2, 3, 160, (1, .74, .52)); boite((5, 397, 3), (0, 401, 1.6), 2, 3, 160, (.7, .82, 1.))
ATB = vide('atb'); FL = [boite((0, -6, 5), (0, 0, 3), 7, 3, 260, (1, .88, .72), parent=ATB)]   # une grande boîte douce qui suit la caméra le long du train
pose = camera(32); X0 = lambda k: -PAS * (k + 1)   # le milieu de la voiture k
VIT = 26.   # la vitesse du paysage
VC = route([(BORD - .1, (13.5, -6.5, 2.0), (3.2, 0, 2.3), 30, .06), (BORD + 1.0, (8.6, -5.6, 5.6), (1.0, 0, 2.6), 28, -.05), (ATEL[0] - .15, (-5.5, -8.4, 3.6), (-8.6, 0, 3.1), 30, .03), *[(ATEL[k] + q, (X0(k) + d, -6.5 + .5 * (q > .5), 2.8 + .25 * (-1) ** k + .15 * (q > .5)), (X0(k) + d * .3, 0, 3.05), 30, .025 * (-1) ** k) for k in range(4) for q, d in ((.12, .55), (.86, -.45))], (BIL + .05, (X0(3) - 2.0, -9.5, 3.2), (X0(3) - 2.05, 0, 3.6), 32, -.02), (TAB - .1, (X0(3) - 2.05, -8.9, 3.3), (X0(3) - 2.05, 0, 3.6), 32, .0), (TAB + .1, (X0(3) - 2.4, -9.0, 3.6), (X0(3) - 2.2, 0, 3.7), 32, .02), (PLACE, (X0(3) - 2.0, -8.6, 3.4), (X0(3) - 2.2, 0, 3.7), 32, -.01)])
def anim(t):
    a = t < BORD; qb = t < QUAI; s_ = t >= PLACE; tb = TAB <= t < PLACE
    # le train entre en gare, freine, puis repart
    x = (62 - 31 * min(t, QUAI + .0) * (1.0 if 1 else 0)) if qb else 0; xt = 0 if not a else ((21 + 8.6 * t - .75 * t * t) if qb else 27.5 + 22 * sort((t - QUAI + .05) / 1.7, 2) * .55 + 0); train.location = (xt, 0, 0 if not a else 0)
    dehors = not a and not s_; dx = (VIT * (t - BORD)) if dehors else 0
    montre_si(quai, a); 
    for o in SOLS: o.location = (-(dx % CY), 0, 0)
    for o, x0 in SAP: o.location.x = (x0 - dx + CY / 2) % CY - CY / 2 - (30 if dehors else 0)
    SOLS[1].hide_render = a; MONT.location = (-dx * .06, 0, 0)
    for v in (*VOIT, loco): v.rotation_euler = (.006 * math.sin(11 * t + v.location.x), 0, 0); v.location.z = .012 * math.sin(17 * t + v.location.x)
    for o in bpy.context.scene.objects:
        if o.name.startswith('roue'): o.rotation_euler = (0, (xt if a else VIT * t) / .46, 0)
    vent = 9. if a else VIT * .8; P = PN.copy(); P[:, 0] = (PN[:, 0] - vent * VN * t + 16) % 32 - 16; P[:, 2] = (PN[:, 2] - 1.3 * VN * t) % 11; cx = 0 if a else VC(t)[0][0]; va_n(P + np.array((cx, 0, 0))); montre_si(NEI, not s_)
    for k, (v, va) in enumerate(TEL):
        if a or t > ATEL[3]: va(t + .31 * k)
    for k, (v, va) in enumerate(QTEL):
        montre_si(v, a)
        if a: va(t + .27 * k)
    AIG[0].rotation_euler = (0, TAU * (t * .5 + .9), 0); AIG[1].rotation_euler = (0, TAU * (.97 + t * .04), 0)
    for k, a_ in enumerate(AT): montre_si(a_, not a and not s_ and t > ATEL[0] - 1.6)
    u = [t - q for q in ATEL]
    if not a and not s_:
        for k, (v, va) in enumerate(CHX):   # un manège de thèmes : celui du milieu avance quand on le choisit
            an = TAU * (k / 5) - 1.9 * min(u[0], .2) * 3 - 5.0 * sort((u[0] + .5) / .9) ; c_ = math.cos(an); ch = ress((u[0] - .15) / .5, 1.5, 6) if k == 1 and u[0] > .15 else 0; v.location = (1.55 * math.sin(an), -.15 - .55 * c_ - .55 * ch, 1.0 + .05 * math.sin(3 * t + k)); v.rotation_euler = (PI / 2, 0, .45 * math.sin(an)); v.scale = [(.86 + .16 * c_) * (1 + .22 * ch)] * 3; va(t + .4 * k)
        p = k01((u[1] + .55) / 1.25); i = int(p * 219); ligne.data.bevel_factor_end = max(.004, p); q = LP[i]; plume.location = (q[0], .02, .55 + q[2]); plume.rotation_euler = (.10, .55 + .10 * math.sin(14 * t), .2)
        mic.rotation_euler = (0, 0, 2.2 * t); mic.scale = [1 + .07 * math.exp(-7 * (max(0, u[2]) % .39))] * 3
        for k, o in enumerate(ONDES): w = ((t * 1.25 + k / 5) % 1); o.scale = [.5 + 2.3 * w] * 2 + [max(.05, 1.6 * (1 - w))]
        for k, v in enumerate(BOB): v.rotation_euler = (PI / 2, 0, -5.5 * t)
        gva(t); GV.scale = [1 + .14 * (math.exp(-6 * u[3]) if u[3] > 0 else 0)] * 3
    em = max([0.] + [math.exp(-7 * (t - c)) for c in (BORD + .4,) if t >= c]); embras.rotation_euler = (0, 0, .6 * (1 - doux((t - BORD) / .4)) if t > BORD else .6)
    bi = BIL - .30 < t < TAB + .05; montre_si(billet, bi); montre_si(conf, BIL + .75 < t < TAB); montre_si(tab, tb); ATB.location = ((0 if a else VC(t)[0][0]), 0, 0)
    if bi:
        u_ = t - BIL; pc = u_ > .75; plein.hide_render = pc; troue.hide_render = not pc; k = ress((u_ + .28) / .9, 1.2, 5); X = X0(3) - 2.0; co = math.exp(-8 * (u_ - .75)) * math.sin(34 * (u_ - .75)) if pc else 0; billet.location = (X + 7 * (1 - min(1, k)), -5.6, 3.25 + .08 * math.sin(3 * t) - .10 * co); billet.rotation_euler = (PI / 2 - .10 + .06 * math.sin(2.3 * t), .07 * math.sin(1.7 * t) + .05 * co, TAU * (1 - min(1.02, k)) + .16 * math.sin(1.9 * u_)); billet.scale = [.50] * 3
        if pc: w = u_ - .75; conf.location = (X + .81 + .8 * w, -5.9 - 1.6 * w, 3.56 + 1.2 * w - 4.6 * w * w); conf.scale = [.5] * 3; conf.rotation_euler = (9 * w, 7 * w, 0)
    if tb:
        u_ = t - TAB; tab.location = (X0(3) - 2.2, -4.2, 3.4); tab.rotation_euler = (PI / 2, 0, .10 * math.sin(1.4 * u_)); tab.scale = [.43] * 3
        for v, li, i in VOLETS: z = k01((u_ - .05 - (.0, .55, .95)[li] - .045 * i) / .34); v.rotation_euler = (TAU * 2 * (1 - sort(z, 2)), 0, 0)
    for k, o in enumerate(SS): o.location.x = ((k * .53 - 2.6 * t) % 5.0) - 2.5; o.hide_render = abs(o.location.x) > 2.05
    PT.location.z = 2.10 + .05 * math.sin(2.6 * t); PT.rotation_euler = (PI / 2 - .20, 0, .22 * math.sin(1.5 * (t - PLACE)) - .1); PT.scale = [1.12 * ress((t - PLACE + .1) / .7, 1.4, 6) if s_ else 1] * 3
    if s_: ptv(t - PLACE + .8)
    if qb: u_ = t; c, d, f, r = (-.3 + .5 * u_, -4.9 + .45 * u_, 2.3 + .12 * u_), (1.1 - .25 * u_, 0, 3.15), 27, .05 - .03 * u_
    elif a: u_ = t - QUAI; c, d, f, r = (2.5 - 1.15 * u_, -9.6 + 1.25 * u_, 1.75 + .25 * u_), (-.15, -2.2, 3.05), 31, -.04 + .04 * u_
    elif s_: u_ = t - PLACE; c, d, f, r = (1.1 * math.cos(.8 * u_), 400 - 6.3 + .55 * u_, 2.5 - .10 * u_), (0, 400.8, 2.35), 33, .03 * math.sin(1.3 * u_)
    else: c, d, f, r = VC(t)
    ch = max([0.] + [math.exp(-9 * (t - q)) for q in [QUAI, BORD, *ATEL, BIL + .75, TAB + .6, PLACE] if t >= q]); tr = .018 if not s_ else .004; pose(Vector(c) + Vector((.035 * ch * math.sin(70 * t) + tr * math.sin(31 * t), 0, .035 * ch * math.cos(63 * t) + tr * math.cos(37 * t))), d, r, f - 1.1 * ch)
s = reglage(ECH, PC, True, .12); s.cycles.max_bounces = 4; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 0; s.view_settings.look = 'AgX - Punchy'
if __name__ == '__main__': im = ARG[1]; calcule(anim, range(int(im.split('-')[0]), int(im.split('-')[1]) + 1) if '-' in im else [int(x) for x in im.split(',')], ARG[0])
