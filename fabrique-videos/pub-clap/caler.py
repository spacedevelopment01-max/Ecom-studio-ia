"""Recale une nouvelle voix sur le film : chaque phrase garde sa place dans l'image, et chaque mot écrit s'affiche quand il est dit.
  python3 caler.py <dossier de la voix : voix.wav + mots.json> <reperes.json> <textes.json> <vitesse> <sortie reperes> <sortie textes>"""
import json, pathlib, re, subprocess, sys, unicodedata
import numpy as np
D, RP, TX, V, SR, ST = pathlib.Path(sys.argv[1]), *sys.argv[2:4], float(sys.argv[4]), *sys.argv[5:7]
nu = lambda m: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', m.lower().replace('œ', 'oe')).encode('ascii', 'ignore').decode())
M = []
for m in json.loads((D / 'mots.json').read_text(encoding='utf-8')):
    if M and m['w'].strip()[:1] in "'’-": M[-1] = {'w': M[-1]['w'] + m['w'].strip(), 's': M[-1]['s'], 'e': m['e']}   # « l » + « 'écrit » : un seul mot
    elif nu(m['w']): M.append(dict(m))
R, T = json.load(open(RP, encoding='utf-8')), json.load(open(TX, encoding='utf-8'))
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(D / 'voix.wav'), '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout, '<i2').astype(np.float32) / 32768
pas = 160; E = np.sqrt((x[:len(x) // pas * pas].reshape(-1, pas) ** 2).mean(1)); parle = E > max(.006, np.percentile(E, 95) * .045)
# les mots dits, dans l'ordre : l'oreille automatique peut mal écrire un mot, jamais en changer le nombre sans qu'on le voie
P = [[w for w in p[3].split() if nu(w)] for p in R['voix']]; n = sum(map(len, P)); print(len(M), 'mots entendus pour', n, 'attendus'); assert len(M) == n, [m['w'] for m in M]
i, mots = 0, []
for k, (p, r) in enumerate(zip(P, R['voix'])):
    W = M[i:i + len(p)]; av = M[i - 1]['e'] if i else 0; ap = M[i + len(p)]['s'] if i + len(p) < n else len(x) / 16000; i += len(p)
    # du premier au dernier son de la phrase : on part du milieu du mot et on s'arrête au premier vrai silence (0,1 s)
    def bord(t, sens, lim):
        i = int(t * 100); dernier = i; vide = 0
        while 0 <= i < len(E) and (i / 100 - lim) * sens < 0 and vide < 10: vide = 0 if parle[i] else vide + 1; dernier = i if parle[i] else dernier; i += sens
        return dernier / 100
    a = bord((W[0]['s'] + W[0]['e']) / 2, -1, max(0, av - .1)); z = bord((W[-1]['s'] + W[-1]['e']) / 2, 1, ap + .1) + .01
    r[0], r[1] = round(a, 3), round(z, 3); mots.append([round(max(0, w['s'] - a) / V, 2) for w in W]); fin = r[2] + (z - a) / V; suite = R['voix'][k + 1][2] if k + 1 < len(P) else 99
    print(f"{r[2]:6.2f} → {fin:5.2f}  {r[3]:32s}", '⚠️ déborde sur la suivante' if fin > suite - .03 else '')
R['vitesse'] = V; k = 0
for t in T['titres']:
    c = len(t[2].replace('*', '').replace('|', ' ').split()); L, d0 = [], R['voix'][k][2]
    while len(L) < c: L += [round(R['voix'][k][2] - d0 + o, 2) for o in mots[k]]; k += 1
    assert len(L) == c, (t[2], L); t[3] = L
    if t[2].startswith('Et il'): k += 3 + 1   # les histoires, les quiz, les courses et les 37 styles ont leurs propres plaques
json.dump(R, open(SR, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); json.dump(T, open(ST, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
