# python ranger_corps.py <corps.npz> <sortie corps.bin>
import sys, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from paquet import ecrire
S = np.load(sys.argv[1], allow_pickle=True); noms = [str(x) for x in S['noms']]; F = S['F']; T = {}
T['tri'] = (np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]), 'u2'); T['mat'] = (np.tile(S['mat'], 2), 'u1'); T['os'] = (S['i4'], 'u1'); w = np.round(S['w4'] * 255); w[:, 0] += 255 - w.sum(1); T['poids'] = (w, 'u1'); J = {}
for k in ('colosse', 'athlete', 'guerriere'): T[k] = (np.round(S[k] * 16000), 'i2'); T[k + '_n'] = (np.round(S[k + '_n'] * 32000), 'i2'); T[k + '_ao'] = (np.round(S[k + '_ao'] * 255), 'u1'); J[k] = dict(J=S[k + '_J'].round(5).tolist(), B=S[k + '_B'].round(5).tolist(), yeux=[S[k + '_yL'].round(5).tolist(), S[k + '_yR'].round(5).tolist()])
for x in ('colere', 'cri', 'sourire', 'clos'): d = S['x_' + x]; i = np.where(np.linalg.norm(d, axis=1) > 1e-4)[0]; T['x_' + x + '_i'] = (i, 'u2'); T['x_' + x] = (np.round(d[i] * 300000), 'i2')
print(ecrire(sys.argv[2], T, dict(noms=noms, parents=S['parents'].tolist(), corps=J)) // 1024, 'Ko')
