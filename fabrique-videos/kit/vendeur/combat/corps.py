# Les corps des combattants : le corps libre de droits de MakeHuman (CC0), ses vrais muscles, son squelette, ses vraies mimiques.
# Mêmes points et même squelette pour tous ; seuls les volumes changent. Repère : x à sa gauche, y en haut, z devant lui, en mètres.
# python corps.py <dossier « data » de mpfb> <sortie.npz>
import sys, json, gzip, os, numpy as np, scipy.sparse as sp
D, SORTIE = sys.argv[1], sys.argv[2]
V, F, G, cubes, g = [], [], [], {}, None
for l in open(D + '/3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l[2:].strip()
    elif l.startswith('f '):
        f = [int(x.split('/')[0]) - 1 for x in l.split()[1:]]
        if g.startswith('joint-'): cubes.setdefault(g, set()).update(f)
        else: F.append(f if len(f) == 4 else f + [f[2]]); G.append(g)
V = np.array(V); F = np.array(F); G = np.array(G); nV = len(V); cubes = {k: sorted(v) for k, v in cubes.items()}
def forme(nom):
    d = np.zeros((nV, 3))
    for l in gzip.open(f'{D}/targets/{nom}.target.gz', 'rt'):
        q = l.split()
        if len(q) == 4 and q[0][0] != '#': d[int(q[0])] = [float(x) for x in q[1:]]
    return d
def somme(**k): return sum(forme(n.replace('__', '/').replace('_', '-')) * v for n, v in k.items())
def melange(l): return sum((forme(n) * v for n, v in l), np.zeros((nV, 3)))
def lr(d, noms, v): return [(f'{d}/{c}-{n}', v) for n in noms for c in 'lr']
M_ = 'macrodetails/'; P_ = M_ + 'proportions/'
CORPS = {
    'colosse': [(M_ + 'caucasian-male-young', .55), (M_ + 'african-male-young', .45), (M_ + 'universal-male-young-maxmuscle-averageweight', 1.0), (M_ + 'universal-male-young-maxmuscle-maxweight', .30), (P_ + 'male-young-maxmuscle-averageweight-idealproportions', .75),
        ('torso/torso-muscle-pectoral-incr', .55), ('torso/torso-muscle-dorsi-incr', .9), ('torso/torso-vshape-incr', .55), ('torso/torso-scale-horiz-incr', .18), ('neck/neck-scale-horiz-incr', .35), ('neck/neck-scale-depth-incr', .25), ('stomach/stomach-tone-incr', .6)] + lr('arms', ['upperarm-muscle-incr', 'upperarm-shoulder-muscle-incr', 'lowerarm-muscle-incr'], .62) + lr('legs', ['upperleg-muscle-incr', 'lowerleg-muscle-incr'], .35) + lr('hands', ['hand-scale-incr'], .30),
    'athlete': [(M_ + 'caucasian-male-young', .7), (M_ + 'asian-male-young', .3), (M_ + 'universal-male-young-maxmuscle-averageweight', .85), (M_ + 'universal-male-young-averagemuscle-averageweight', .05), (M_ + 'universal-male-young-maxmuscle-minweight', .2), (P_ + 'male-young-maxmuscle-averageweight-idealproportions', .95),
        ('torso/torso-vshape-incr', .3), ('torso/torso-muscle-dorsi-incr', .35), ('stomach/stomach-tone-incr', .6)] + lr('arms', ['upperarm-shoulder-muscle-incr'], .3),
    'guerriere': [(M_ + 'caucasian-female-young', .6), (M_ + 'african-female-young', .2), (M_ + 'asian-female-young', .2), (M_ + 'universal-female-young-maxmuscle-averageweight', .42), (M_ + 'universal-female-young-averagemuscle-averageweight', .38), (M_ + 'universal-female-young-maxmuscle-minweight', .2), (P_ + 'female-young-maxmuscle-averageweight-idealproportions', .9), ('stomach/stomach-tone-incr', .5)]}
# les visages : arcades avancées, pommettes et mâchoire taillées, joues creusées, regard enfoncé, bouche dure (les réglages libres de MakeHuman)
def dur(f, **k): return [(n, v * f) for n, v in [('head/head-square', .35), ('eyebrows/eyebrows-trans-forward', .9), ('eyebrows/eyebrows-trans-down', .55), ('eyebrows/eyebrows-angle-down', .7), ('chin/chin-bones-incr', .9), ('chin/chin-width-incr', .55), ('chin/chin-prominent-incr', .5), ('chin/chin-cleft-incr', .5), ('mouth/mouth-angles-down', .45), ('mouth/mouth-laugh-lines-in', .7), ('mouth/mouth-scale-horiz-incr', .3), ('nose/nose-hump-incr', .35), ('nose/nose-greek-incr', .25), ('head/head-age-incr', .30), ('forehead/forehead-temple-decr', .6), ('head/head-fat-decr', .6)]] + [(n, v * f) for n, v in lr('cheek', ['cheek-bones-incr'], 1.0) + lr('cheek', ['cheek-volume-decr', 'cheek-inner-decr'], .8) + lr('eyes', ['eye-push1-in', 'eye-push2-in'], .5) + lr('eyes', ['eye-eyefold-angle-down'], .5) + lr('eyes', ['eye-bag-incr'], .4)]
CORPS['colosse'] += dur(1.0) + [('nose/nose-width2-incr', .6), ('nose/nose-flaring-incr', .6), ('chin/chin-height-incr', .4)]; CORPS['athlete'] += dur(.85); CORPS['guerriere'] += dur(.40) + lr('cheek', ['cheek-bones-incr'], .5)
def existe(l): return [(n, v) for n, v in l if os.path.exists(f'{D}/targets/{n}.target.gz') or print('   absent :', n)]
# ——— le squelette : 53 os, nourris par les 163 du rig d'origine ———
RIG = json.load(open(D + '/rigs/standard/rig.default.json')); POIDS = json.load(open(D + '/rigs/standard/weights.default.json'))['weights']
def bout(U, b, c): s = RIG[b][c]; return U[cubes[s['cube_name']]].mean(0) if s['strategy'] == 'CUBE' else U[s['vertex_index']] if s['strategy'] == 'VERTEX' else U[s['vertex_indices']].mean(0)
DO = ['pouce', 'index', 'majeur', 'annulaire', 'auriculaire']; OS = [('bassin', None), ('ventre', 'bassin'), ('dos', 'ventre'), ('torse', 'dos'), ('cou', 'torse'), ('tete', 'cou'), ('machoire', 'tete')]
TETE = {'bassin': 'root', 'ventre': 'spine05', 'dos': 'spine03', 'torse': 'spine02', 'cou': 'neck01', 'tete': 'head', 'machoire': 'jaw'}; FIN = {'bassin': ('spine05', 'head'), 'ventre': ('spine03', 'head'), 'dos': ('spine02', 'head'), 'torse': ('neck01', 'head'), 'cou': ('head', 'head'), 'tete': ('head', 'tail'), 'machoire': ('jaw', 'tail')}
for c, L in (('g', 'L'), ('d', 'R')):
    for a, p, t, e in (('clav', 'torse', 'clavicle', 'upperarm01'), ('bras', f'clav.{c}', 'upperarm01', 'lowerarm01'), ('avant', f'bras.{c}', 'lowerarm01', 'wrist'), ('main', f'avant.{c}', 'wrist', 'finger3-1'), ('cuisse', 'bassin', 'upperleg01', 'lowerleg01'), ('tibia', f'cuisse.{c}', 'lowerleg01', 'foot'), ('pied', f'tibia.{c}', 'foot', 'toe2-1'), ('orteil', f'pied.{c}', 'toe2-1', None)): OS.append((f'{a}.{c}', p)); TETE[f'{a}.{c}'] = f'{t}.{L}'; FIN[f'{a}.{c}'] = (f'{e}.{L}', 'head') if e else (f'toe2-3.{L}', 'tail')
    for i, n in enumerate(DO):
        for j in (1, 2, 3): OS.append((f'{n}{j}.{c}', f'main.{c}' if j == 1 else f'{n}{j - 1}.{c}')); TETE[f'{n}{j}.{c}'] = f'finger{i + 1}-{j}.{L}'; FIN[f'{n}{j}.{c}'] = (f'finger{i + 1}-{j + 1}.{L}', 'head') if j < 3 else (f'finger{i + 1}-3.{L}', 'tail')
noms = [n for n, _ in OS]; parents = [noms.index(p) if p else -1 for _, p in OS]
def chez(b):
    s, c = (b[:-2], {'L': '.g', 'R': '.d'}[b[-1]]) if b[-2:] in ('.L', '.R') else (b, '')
    for k, v in (('root', 'bassin'), ('pelvis', 'bassin'), ('spine05', 'ventre'), ('spine04', 'ventre'), ('spine03', 'dos'), ('spine02', 'torse'), ('spine01', 'torse'), ('breast', 'torse'), ('neck', 'cou'), ('jaw', 'machoire'), ('tongue', 'machoire'), ('special04', 'machoire'), ('oris01', 'machoire'), ('oris02', 'machoire'), ('oris06', 'machoire' if c else 'tete'), ('oris07', 'machoire')):
        if s.startswith(k): return v
    if s.startswith('finger'): return f'{DO[int(s[6]) - 1]}{s[8]}{c}'
    for k, v in (('clavicle', 'clav'), ('shoulder', 'clav'), ('upperarm', 'bras'), ('lowerarm', 'avant'), ('wrist', 'main'), ('metacarpal', 'main'), ('upperleg', 'cuisse'), ('lowerleg', 'tibia'), ('foot', 'pied'), ('toe', 'orteil')):
        if s.startswith(k): return v + c
    return 'tete'
W = np.zeros((nV, len(noms)))
for b, l in POIDS.items():
    i = noms.index(chez(b))
    for v, w in l: W[v, i] += w
# ——— les morceaux gardés (la peau, les dents, la langue), affinés une fois ———
QUOI = {'body': 0, 'helper-upper-teeth': 1, 'helper-lower-teeth': 1, 'helper-tongue': 2}; q = np.array([x in QUOI for x in G]); Fk = F[q]; mat = np.array([QUOI[x] for x in G[q]]); vus = np.unique(Fk); num = -np.ones(nV, int); num[vus] = np.arange(len(vus)); Fk = num[Fk]; n0 = len(vus)
for b, j in (('helper-upper-teeth', 'tete'), ('helper-lower-teeth', 'machoire'), ('helper-tongue', 'machoire')): i = np.unique(F[G == b]); W[i] = 0; W[i, noms.index(j)] = 1
W[W.sum(1) == 0, noms.index('tete')] = 1; W /= W.sum(1, keepdims=True)
def affine(F, n):
    """Catmull-Clark : la matrice qui donne les nouveaux points à partir des anciens, et les nouvelles faces"""
    nf = len(F); ar = np.sort(np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2), 1); E, inv, cnt = np.unique(ar, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); ne = len(E); fa = np.repeat(np.arange(nf), 4); bord = cnt == 1
    Cf = sp.coo_matrix((np.full(nf * 4, .25), (fa, F.ravel())), (nf, n)).tocsr(); AF = sp.coo_matrix((np.ones(nf * 4), (inv, fa)), (ne, nf)).tocsr(); mi = sp.coo_matrix((np.full(ne * 2, .5), (np.r_[np.arange(ne), np.arange(ne)], np.r_[E[:, 0], E[:, 1]])), (ne, n)).tocsr()
    b = sp.diags((~bord).astype(float)); Ce = b @ (mi * .5 + sp.diags(.5 / np.maximum(cnt, 1)) @ AF @ Cf) + sp.diags(bord.astype(float)) @ mi
    VF = sp.coo_matrix((np.ones(nf * 4), (F.ravel(), fa)), (n, nf)).tocsr(); VE = sp.coo_matrix((np.ones(ne * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[np.arange(ne), np.arange(ne)])), (n, ne)).tocsr(); k = np.asarray(VE.sum(1)).ravel(); kf = np.maximum(np.asarray(VF.sum(1)).ravel(), 1); vb = np.asarray(VE @ bord.astype(float)).ravel() > 0
    Cv = sp.diags(1 / kf / k) @ VF @ Cf + sp.diags(2 / k / k) @ VE @ mi + sp.diags((k - 3) / k); EB = VE @ sp.diags(bord.astype(float)); Cb = sp.diags(np.full(n, .5)) + sp.diags(.5 / np.maximum(np.asarray(EB.sum(1)).ravel(), 1)) @ EB @ mi; Cv = sp.diags((~vb).astype(float)) @ Cv + sp.diags(vb.astype(float)) @ Cb
    e = inv.reshape(nf, 4) + n; c = np.arange(nf) + n + ne; return sp.vstack([Cv, Ce, Cf]).tocsr(), np.concatenate([np.stack([F[:, i], e[:, i], c, e[:, (i - 1) % 4]], 1) for i in range(4)])
S1, F1 = affine(Fk, n0); mat = np.tile(mat, 4); N1 = S1.shape[0]; print('points', n0, '→', N1, 'faces', len(F1))
W1 = np.asarray(S1 @ W[vus]); i4 = np.argsort(-W1, 1)[:, :4]; w4 = np.take_along_axis(W1, i4, 1); w4[w4 < .004] = 0; w4 /= w4.sum(1, keepdims=True)
def normales(P, F):
    N = np.zeros_like(P); a, b, c, d = (P[F[:, i]] for i in range(4)); g = np.cross(c - a, d - b); [np.add.at(N, F[:, i], g) for i in range(4)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def creux(P, N, F, nr=40):
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
    T = BVHTree.FromPolygons(P.tolist(), F.tolist()); i = (np.arange(nr) + .5) / nr; ph = i * nr * 2.399963; s = np.sqrt(i); L = np.stack([s * np.cos(ph), s * np.sin(ph), np.sqrt(1 - i)], 1); r = np.zeros(len(P))
    for k in range(len(P)):
        m = N[k]; t = np.cross(m, [0, 0, 1] if abs(m[2]) < .9 else [1, 0, 0]); t /= np.linalg.norm(t); b = np.cross(m, t); o = Vector(P[k] + m * .002); c = 0
        for d in L[:, :1] * t + L[:, 1:2] * b + L[:, 2:] * m:
            h = T.ray_cast(o, Vector(d), .28)[3]
            if h is not None: c += 1 - h / .28 * .7
        r[k] = 1 - c / nr
    return r
# ——— les mimiques : de vraies contractions du visage, additionnées ———
U_ = 'expression/units/caucasian/'; deux = lambda n, v: [(U_ + n.replace('*', c), v) for c in ('left', 'right')]
EX = {'colere': deux('eyebrows-*-down', 1.05) + deux('nose-*-elevation', .55) + deux('nose-*-dilatation', .6) + deux('eye-*-slit', .25) + [(U_ + 'nose-compression', .7), (U_ + 'mouth-compression', .45), (U_ + 'mouth-depression', .5)],
      'cri': deux('eyebrows-*-down', .9) + deux('nose-*-elevation', 1.) + deux('nose-*-dilatation', 1.) + deux('eye-*-opened-up', .35) + [(U_ + 'mouth-upward-retraction', .8), (U_ + 'mouth-depression-retraction', .75), (U_ + 'nose-compression', .6), (U_ + 'neck-platysma', .9), (U_ + 'mouth-parling', .3)],
      'sourire': [(U_ + 'mouth-corner-puller', .85), (U_ + 'eyebrows-left-up', .5)] + deux('eye-*-slit', .3), 'clos': deux('eye-*-closure', 1.)}
# les muscles mieux dessinés : ce qui dépasse de la forme générale est accentué (ni le visage, ni les mains, ni les pieds)
RELIEF = {'colosse': 1.05, 'athlete': .75, 'guerriere': .35}; VISAGE = {'colosse': .55, 'athlete': .5, 'guerriere': .25}; AR = np.unique(np.sort(np.concatenate([F1[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0); VO = sp.coo_matrix((np.ones(len(AR) * 2), (np.r_[AR[:, 0], AR[:, 1]], np.r_[AR[:, 1], AR[:, 0]])), (N1, N1)).tocsr(); VO = sp.diags(1 / np.maximum(np.asarray(VO.sum(1)).ravel(), 1)) @ VO
def flou(A, n):
    for _ in range(n): A = A * .4 + np.asarray(VO @ A) * .6
    return A
fins = [i for i, x in enumerate(noms) if x.split('.')[0] in ('tete', 'machoire', 'main', 'pied', 'orteil') or x[:-3] in DO]; LA = flou(np.clip(1 - W1[:, fins].sum(1) * 1.3, 0, 1)[:, None] * (mat_point := np.isin(np.arange(N1), np.unique(F1[mat == 0]))[:, None]), 6)
def dessine(P): return flou(P - flou(P, 130), 2) * LA
VI = flou(np.clip(W1[:, [noms.index('tete'), noms.index('machoire')]].sum(1) * 1.2 - .1, 0, 1)[:, None] * mat_point, 4)
def taille(P): d = flou(P - flou(P, 34), 1); return d * VI # le visage aussi, avec des détails plus fins
out = dict(noms=noms, parents=parents, F=F1, i4=i4, w4=w4, mat=mat)
for x, l in EX.items(): out['x_' + x] = np.asarray(S1 @ melange(existe(l))[vus]) * .1
for k, l in CORPS.items():
    U = V + melange(existe(l)); P = np.asarray(S1 @ U[vus]) * .1; sol = P[:, 1].min(); P[:, 1] -= sol; J = {n: bout(U, TETE[n], 'head') * .1 - [0, sol, 0] for n in noms}; B = {n: bout(U, *FIN[n]) * .1 - [0, sol, 0] for n in noms}
    for c, L in (('g', 'L'), ('d', 'R')): J[f'orteil.{c}'] = np.mean([bout(U, f'toe{i}-1.{L}', 'head') for i in (1, 2, 3, 4)], 0) * .1 - [0, sol, 0]; B[f'pied.{c}'] = J[f'orteil.{c}']
    P = P + dessine(P) * RELIEF[k] + taille(P) * VISAGE[k]; N = normales(P, F1); P0 = U[vus] * .1 - [0, sol, 0]; ao = np.clip(np.asarray(S1 @ creux(P0, normales(P0, Fk), Fk)[:, None])[:, 0], 0, 1); out[k] = P; out[k + '_n'] = N; out[k + '_ao'] = ao; out[k + '_J'] = np.array([J[n] for n in noms]); out[k + '_B'] = np.array([B[n] for n in noms])
    for c, L in (('L', 'l'), ('R', 'r')): i = np.unique(F[G == f'helper-{L}-eye']); e = U[i] * .1 - [0, sol, 0]; m = (e.min(0) + e.max(0)) / 2; out[f'{k}_y{c}'] = np.r_[m, (e[:, 1].max() - e[:, 1].min()) / 2]
    print(k, 'taille', P[:, 1].max().round(3), 'largeur', P[:, 0].max().round(3), 'œil', out[f'{k}_yL'].round(4), 'creux', ao.min().round(2), ao.mean().round(2))
np.savez(SORTIE, **out)
