"""Nettoie le grain de chaque lumière (le débruiteur livré avec Blender, appelé directement), et range chaque vue du bureau en un seul fichier.
  python plaques.py <dossier> <n°> …"""
import ctypes as C, json, pathlib, sys, numpy as np, OpenEXR
def bib():
    import importlib.util; l = pathlib.Path(importlib.util.find_spec('bpy').origin).parent / 'lib'
    for n in ('libtbb.so.12', 'libOpenImageDenoise_core.so.2.5.0'):
        try: C.CDLL(str(l / n), mode=C.RTLD_GLOBAL)
        except OSError: pass
    o = C.CDLL(str(l / 'libOpenImageDenoise.so.2')); P = C.c_void_p
    for f, r, a in (('oidnNewDevice', P, [C.c_int]), ('oidnCommitDevice', None, [P]), ('oidnNewFilter', P, [P, C.c_char_p]), ('oidnSetSharedFilterImage', None, [P, C.c_char_p, P, C.c_int] + [C.c_size_t] * 5), ('oidnSetFilterBool', None, [P, C.c_char_p, C.c_bool]), ('oidnCommitFilter', None, [P]), ('oidnExecuteFilter', None, [P]), ('oidnReleaseFilter', None, [P]), ('oidnGetDeviceError', C.c_int, [P, C.POINTER(C.c_char_p)])): g = getattr(o, f); g.restype, g.argtypes = r, a
    return o
O = bib(); DEV = O.oidnNewDevice(1); O.oidnCommitDevice(DEV)
def debruiter(c, al, no):
    """c, al, no : images (hauteur, largeur, 3) en float32"""
    h, w = c.shape[:2]; s = np.empty_like(c); f = O.oidnNewFilter(DEV, b'RT')
    for n, a in ((b'color', c), (b'albedo', al), (b'normal', no), (b'output', s)): O.oidnSetSharedFilterImage(f, n, a.ctypes.data_as(C.c_void_p), 3, w, h, 0, 0, 0)
    O.oidnSetFilterBool(f, b'hdr', True); O.oidnCommitFilter(f); O.oidnExecuteFilter(f); O.oidnReleaseFilter(f); m = C.c_char_p(); e = O.oidnGetDeviceError(DEV, C.byref(m)); assert e == 0, m.value; return s
def plaque(D, k):
    c = lambda a: np.ascontiguousarray(a, np.float32)
    with OpenEXR.File(str(D / f'{k:02d}.exr')) as e: P = {n: v.pixels for p in e.parts for n, v in p.channels.items()}
    al = c(P['ViewLayer.Denoising Albedo']); no = c(np.stack([P[f'ViewLayer.Denoising Normal.{x}'] for x in 'XYZ'], 2)); G = [n for n in P if n.startswith('ViewLayer.Combined_')]; G.sort(key=lambda n: (not n.endswith('salle'), n))
    L = np.stack([debruiter(c(P[n]), al, no)[..., ::-1] for n in G]).astype(np.float16)   # la salle, puis les six carreaux ; en bleu, vert, rouge
    with OpenEXR.File(str(D / f'{k:02d}-z.exr')) as e: z = next(v.pixels for p in e.parts for n, v in p.channels.items() if n.endswith('Depth.Z') and 'Denois' not in n)
    np.save(D / f'{k:02d}.npy', L); np.save(D / f'{k:02d}-z.npy', np.minimum(z, 200).astype(np.float32)); print('plaque', k, L.shape, float(L[0].mean()), float(L[1:].mean()), 'profondeur', float(z.min()), float(np.median(z)))
if __name__ == '__main__':
    for k in sys.argv[2:]: plaque(pathlib.Path(sys.argv[1]), int(k))
