"""Mesure ce qui fait partir les gens dans une vidéo finie (voir REGLES-DE-MONTAGE.md) : début trop lent, blancs, image qui ne change pas.
  python3 controle_retention.py <vidéo> [--zone x,y,l,h]      (zone en parts de l'image, de 0 à 1 : par exemple l'écran d'un ordinateur filmé)
Gratuit, sans IA. Il mesure des instants ; il ne dit pas si l'idée est bonne."""
import json, subprocess, sys
import numpy as np
SR, IPS, L, H = 16000, 10, 64, 64
def sortie(*a): return subprocess.run(a, capture_output=True, check=True).stdout
def blancs(son, seuil_db=-22.0, pas=.05):
    """(premier son fort, [(début, durée)] des moments où il ne se passe presque rien à l'oreille) ; le niveau de référence est celui des passages forts de la vidéo"""
    n = int(SR * pas); e = np.sqrt((son[:len(son) // n * n].reshape(-1, n) ** 2).mean(1) + 1e-12)
    if not len(e) or e.max() < 1e-4: return None, []
    ref = np.percentile(e, 90); bas = 20 * np.log10(e / ref) < seuil_db; forts = np.flatnonzero(~bas); R, i = [], 0
    while i < len(bas):
        if not bas[i]: i += 1; continue
        j = i
        while j < len(bas) and bas[j]: j += 1
        if (j - i) * pas > .5 and i > 0 and j < len(bas): R.append((round(i * pas, 2), round((j - i) * pas, 2)))
        i = j
    return (round(forts[0] * pas, 2) if len(forts) else None), R
def tenues(im, seuil=9.0):
    """[(début, durée)] des passages où l'image reste presque la même que celle du début du passage"""
    R, d = [], 0
    for i in range(1, len(im)):
        if np.abs(im[i].astype(np.int16) - im[d]).mean() > seuil: R.append((round(d / IPS, 1), round((i - d) / IPS, 1))); d = i
    R.append((round(d / IPS, 1), round((len(im) - d) / IPS, 1))); return R
def mesurer(f, zone=None):
    z = f'crop=iw*{zone[2]}:ih*{zone[3]}:iw*{zone[0]}:ih*{zone[1]},' if zone else ''; b = sortie('ffmpeg', '-v', 'error', '-i', f, '-vf', f'{z}fps={IPS},scale={L}:{H}:flags=area,format=rgb24', '-f', 'rawvideo', '-'); im = np.frombuffer(b, np.uint8).reshape(-1, H, L, 3)
    pistes = json.loads(sortie('ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'json', f))['streams']; son = np.frombuffer(sortie('ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'), np.float32) if any(p['codec_type'] == 'audio' for p in pistes) else np.zeros(0, np.float32)
    premier, B = blancs(son); T = tenues(im); P = []
    if im[0].std() < 12: P.append('la première image est presque vide')
    if premier is None or premier > .5: P.append('aucun son' if premier is None else f'le son ne part qu\'à {premier} s')
    P += [f'blanc de {d} s à {t} s' for t, d in B]; P += [f'image presque la même pendant {d} s à partir de {t} s' for t, d in T if d > 3.0]
    return dict(duree=round(len(im) / IPS, 1), premier_son=premier, changements=len(T) - 1, tenue_moyenne=round(len(im) / IPS / len(T), 2), a_revoir=P)
if __name__ == '__main__':
    a = sys.argv[1:]; z = [float(x) for x in a[a.index('--zone') + 1].split(',')] if '--zone' in a else None
    if not a: print(__doc__); sys.exit(1)
    r = mesurer(a[0], z); print(f"{r['duree']} s ; premier son à {r['premier_son']} s ; l'image change {r['changements']} fois (toutes les {r['tenue_moyenne']} s en moyenne)"); print('\n'.join('- ' + p for p in r['a_revoir']) or 'rien à revoir')
