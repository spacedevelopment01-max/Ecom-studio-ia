# Un seul fichier : la liste (JSON), puis les nombres à la suite. Le moteur le lit d'un coup.
import json, numpy as np
TY = {'f4': 'f4', 'i2': 'i2', 'u2': 'u2', 'i1': 'i1', 'u1': 'u1', 'u4': 'u4'}
def ecrire(chemin, tables, infos):
    idx, blocs, o = {}, [], 0
    for k, (a, t) in tables.items(): b = np.ascontiguousarray(a, dtype='<' + t if t[1] != '1' else t).tobytes(); b += b'\0' * (-len(b) % 4); idx[k] = [t, o, int(np.size(a))]; blocs.append(b); o += len(b)
    j = json.dumps(dict(infos, tables=idx), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(chemin, 'wb').write(len(j).to_bytes(4, 'little') + j + b''.join(blocs)); return 4 + len(j) + o
