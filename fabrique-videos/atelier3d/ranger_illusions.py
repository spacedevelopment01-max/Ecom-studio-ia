#!/usr/bin/env python3
"""Range les modèles de menagerie.py et de modeleur.py dans le kit : outils/illusions/modeles/<nom>.npz (petits nombres entiers,
compressés). Le kit n'a besoin que de numpy pour les lire.  ATELIER=<atelier> python3 …/atelier3d/ranger_illusions.py [nom …]"""
import glob, os, sys, numpy as np
A = os.environ.get('ATELIER', '.'); S = os.path.join(A, 'menagerie', 'npz') + '/'; K = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit', 'outils', 'illusions', 'modeles')
SANS = {'araignee', 'brochet', 'chariot', 'limule', 'pentaceratops', 'ecureuil_volant', 'biplan2', 'train', 'triplan'}   # trop peu lisibles, ou en double


def ranger(nom):
    z = np.load(S + nom + '.npz'); P = np.round(z['poses'] * 30000).astype('i2'); D = np.concatenate([P[:1], np.diff(P.astype('i4'), axis=0).astype('i2')]); m = z['mat'].astype('u1'); F = z['faces']
    v = P[0].astype(float); a = np.linalg.norm(np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]), axis=1); F, m = F[a > 0], m[a > 0]
    np.savez_compressed(os.path.join(K, nom + '.npz'), poses=D, faces=F.astype('u2'), mat=m); return os.path.getsize(os.path.join(K, nom + '.npz')), len(P), len(F), [str(x) for x in z['mats']]


if __name__ == '__main__':
    os.makedirs(K, exist_ok=True); N = sys.argv[1:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(S + '*.npz')); t = 0
    for n in N:
        if n in SANS: continue
        o, p, f, mats = ranger(n); t += o; print(f'{n:14} {o // 1024:4} Ko {p:3} poses {f:5} faces', mats[:6] if len(mats) > 1 else '')
    print('total', t // 1024, 'Ko')
