# python ranger.py <dossier des rendus> <moteur> [lieu…] : chaque lieu devient une photo (webp) et sa profondeur (webp sans perte, 12 bits), et lieux.json
import sys, json, os, glob, numpy as np
from PIL import Image
D, M = sys.argv[1:3]; P = M + '/public/mannequins'; os.makedirs(P, exist_ok=True); J = M + '/src/mannequin/lieux.json'; L = json.load(open(J)) if os.path.exists(J) else {}
noms = sys.argv[3:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(D + '/*.json')); tot = 0
for n in noms:
    if not os.path.exists(f'{D}/{n}.npy'): continue
    im = Image.open(f'{D}/{n}.png').convert('RGB'); im.save(f'{P}/{n}.webp', quality=92, method=6); z = np.load(f'{D}/{n}.npy'); q = np.clip(np.round(4095 * 0.5 / np.maximum(z, 0.5)), 1, 4095).astype(np.uint16)
    a = np.zeros((*q.shape, 3), np.uint8); a[..., 0] = q >> 4; a[..., 1] = (q & 15) << 4; Image.fromarray(a).save(f'{P}/{n}-p.webp', lossless=True, quality=100, method=6)
    L[n] = json.load(open(f'{D}/{n}.json')); p = [os.path.getsize(f'{P}/{n}{s}.webp') for s in ('', '-p')]; tot += sum(p); print(n, im.size, [x // 1000 for x in p], 'ko')
json.dump(L, open(J, 'w'), ensure_ascii=False, separators=(',', ':')); print(len(L), 'lieux', tot // 1000, 'ko')
