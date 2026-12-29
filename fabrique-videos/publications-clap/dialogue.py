"""python3 dialogue.py <voix A> <voix B> <dossier rendu> [silence] : deux voix enregistrées à part, remises l'une après l'autre (A commence).
Chaque ligne de texte.txt est une réplique ; les temps des mots suivent."""
import json, pathlib, re, sys, wave
import numpy as np
A, B, N = map(pathlib.Path, sys.argv[1:4]); trou = float(sys.argv[4]) if len(sys.argv) > 4 else .42; lettres = lambda s: len(re.sub(r'[\W_]', '', s.lower()))
def lire(V):
    L = [l.strip() for l in (V / 'texte.txt').read_text(encoding='utf-8').split('\n') if l.strip()]; J = [l.strip() for l in (V / 'texte_joue.txt').read_text(encoding='utf-8').split('\n') if l.strip()]; M = json.loads((V / 'minutage.json').read_text(encoding='utf-8'))['mots']; w = wave.open(str(V / 'voix_finale.wav')); fr = w.getframerate(); X = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()).mean(1); bornes = np.cumsum([0] + [lettres(l) for l in L]); n = 0; P = [[] for _ in L]
    for m in M: k = lettres(m['w']); P[int(np.searchsorted(bornes, n + k / 2, side='right') - 1)].append(m); n += k
    assert abs(n - bornes[-1]) <= 3 and all(P), (n, bornes[-1], [len(p) for p in P]); E = np.sqrt(np.mean(np.concatenate([X[int(p[0]['s'] * fr):int(p[-1]['e'] * fr)] for p in P]) ** 2)); R = []
    for i, p in enumerate(P):
        a = max(0, p[0]['s'] - .06, (P[i - 1][-1]['e'] + p[0]['s']) / 2 if i else 0); z = p[-1]['e'] + (min(.16, (P[i + 1][0]['s'] - p[-1]['e']) / 2) if i + 1 < len(P) else .2); Y = X[int(a * fr):int(z * fr)] * (2600 / E); q = min(len(Y) // 4, int(.012 * fr)); Y[:q] *= np.linspace(0, 1, q); Y[-q:] *= np.linspace(1, 0, q); R.append((L[i], J[i] if len(J) == len(L) else L[i], Y, [{**m, 's': m['s'] - a, 'e': m['e'] - a} for m in p]))
    return R, fr
(a, fr), (b, f2) = lire(A), lire(B); assert fr == f2; S, t, son, mots = [], 0., [], []
for i in range(max(len(a), len(b))): S += a[i:i + 1] + b[i:i + 1]
for k, (l, j, Y, M) in enumerate(S):
    mots += [{**m, 's': round(m['s'] + t, 3), 'e': round(m['e'] + t, 3)} for m in M]; son.append(Y); s = trou if k < len(S) - 1 else .1; son.append(np.zeros(int(s * fr))); t += (len(Y) + int(s * fr)) / fr
N.mkdir(parents=True, exist_ok=True); w = wave.open(str(N / 'voix_finale.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(fr); w.writeframes(np.clip(np.concatenate(son), -32000, 32000).astype(np.int16).tobytes()); w.close()
(N / 'minutage.json').write_text(json.dumps({'duree': round(t, 3), 'mots': mots}, ensure_ascii=False), encoding='utf-8'); (N / 'texte.txt').write_text('\n'.join(x[0] for x in S) + '\n', encoding='utf-8'); (N / 'texte_joue.txt').write_text('\n'.join(x[1] for x in S) + '\n', encoding='utf-8'); print(len(S), 'répliques,', round(t, 2), 's')
