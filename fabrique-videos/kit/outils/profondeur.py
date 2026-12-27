"""3.34 : la profondeur des photos (gratuit, sur l'ordinateur). Le sujet d'une photo se détache de son décor : au montage, le décor reste un
peu en arrière, le sujet avance, et un titre peut passer derrière lui. Lancé tout seul par outils/rendu.py avant un montage.
  python3 outils/profondeur.py <dossier_video> <dossier des images données au moteur (…/public/courante)>
Pour les 5 premières photos des plans <Media src="medias/…"> : écrit à côté de la photo <nom>-sujet.webp et <nom>-fond.webp, et
<…/public/courante>/profondeur.json (où est le sujet). Une photo dont le sujet ne se détache pas nettement reste comme avant. Ce qui est déjà
découpé est gardé dans <dossier_video>/profondeur/ : un nouveau montage ne le refait pas."""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import hashlib, json, pathlib, re, shutil, sys
import numpy as np
from PIL import Image, ImageFilter
RACINE = pathlib.Path(__file__).resolve().parent.parent; sys.path.insert(0, str(RACINE / 'outils'))
PHOTOS, VERSION_FICHE, GRAND = 5, 'p1', (1296, 2304)   # la photo est peinte 1,2 fois plus grande que l'écran (formats/media.tsx)
COLONNES, RANGS = 27, 48


def photos(plans):
    """les photos des plans <Media src="medias/x.jpg"…>, dans l'ordre, une fois chacune ; pas celles que le plan garde floues ou fixes"""
    vues = []
    for b in re.findall(r'<Media\b[^>]*>', plans):
        m = re.search(r'\bsrc=\{?["\'](medias/[^"\']+\.(?:jpe?g|png|webp))["\']', b, re.I)
        if m and not re.search(r'\bflou=|\bmouvement=["\']fixe', b) and m.group(1) not in vues: vues.append(m.group(1))
    return vues


def remplir(rgb, garde):
    """les zones où `garde` vaut 0 prennent la couleur de ce qui les entoure (de proche en proche, du plus grand au plus fin)"""
    etages, a, g = [], rgb.astype(np.float32) * garde[..., None], garde.astype(np.float32)
    while min(g.shape) > 2:
        etages.append((a, g)); t = (max(1, g.shape[1] // 2), max(1, g.shape[0] // 2))
        a = np.stack([np.asarray(Image.fromarray(a[..., i]).resize(t, Image.BOX)) for i in range(3)], -1); g = np.asarray(Image.fromarray(g).resize(t, Image.BOX))
    c = a / np.maximum(g, 1e-4)[..., None]
    for a, g in reversed(etages):
        grand = np.stack([np.asarray(Image.fromarray(c[..., i]).resize((g.shape[1], g.shape[0]), Image.BICUBIC)) for i in range(3)], -1); p = np.clip(g, 0, 1)[..., None]
        c = np.where(p > 1e-4, a / np.maximum(p, 1e-4), 0) * p + grand * (1 - p)
    return c


def nettete(p):
    """pourquoi un sujet ne se détache pas assez bien (None : il se détache)"""
    plein = p > 0.5; part = float(plein.mean())
    if part < 0.035: return 'sujet trop petit'
    if part > 0.74: return 'le sujet remplit toute la photo'
    if float(((p > 0.2) & (p < 0.8)).mean()) > 0.2 * part: return 'contour incertain'
    from autocollant import composantes
    petit = np.asarray(Image.fromarray(plein.astype(np.uint8) * 255).resize((90, 160), Image.BOX)) > 110; lab, n = composantes(petit)
    if not n: return 'sujet trop petit'
    t = np.sort(np.bincount(lab.ravel(), minlength=n + 1)[1:])[::-1]
    if t[:3].sum() < 0.9 * t.sum() or t[0] < 0.45 * t.sum(): return 'sujet en plusieurs morceaux'
    bords = np.concatenate([plein[0], plein[:, 0], plein[:, -1]])
    return 'le sujet sort de la photo' if bords.mean() > 0.55 else None


def separer(f, sortie, nom):
    """découpe la photo f ; écrit <nom>-fond.webp et <nom>-sujet.webp dans sortie ; rend sa fiche, ou {'non': raison}"""
    from autocollant import masque
    im = Image.open(f).convert('RGB'); w, h = im.size; l = min(w, round(h * 9 / 16)); H = min(h, round(l * 16 / 9))   # ce que l'écran en montre : le milieu
    im = im.crop(((w - l) // 2, (h - H) // 2, (w - l) // 2 + l, (h - H) // 2 + H))
    if im.width < 420: return {'non': 'photo trop petite'}
    if im.width > GRAND[0]: im = im.resize(GRAND, Image.LANCZOS)
    p = masque(im, leger=True); non = nettete(p)
    if non: return {'non': non}
    rgb, L, H = np.asarray(im).astype(np.float32), im.width, im.height
    a = np.clip((p - 0.22) / 0.62, 0, 1); a = a * a * (3 - 2 * a)
    net = remplir(rgb, (a > 0.94).astype(np.float32)); q = np.clip((a - 0.5) / 0.45, 0, 1)[..., None]; couleur = rgb * q + net * (1 - q)   # le bord garde la couleur du sujet, jamais celle du décor
    ys, xs = np.where(a > 0.04); x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    s = Image.fromarray(np.dstack([couleur, a * 255]).clip(0, 255).round().astype(np.uint8)[y0:y1, x0:x1]); s.save(sortie / f'{nom}-sujet.webp', quality=90, method=4)
    # le décor : sans le sujet, et un peu plus flou au loin qu'à ses pieds
    t = max(3, round(L * 0.012)) | 1; gros = Image.fromarray(((a > 0.02) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(t)).filter(ImageFilter.GaussianBlur(t / 3))
    vide = 1 - np.asarray(gros).astype(np.float32) / 255; fond = remplir(rgb, np.where(vide > 0.98, 1, 0).astype(np.float32)); fond = rgb * vide[..., None] + fond * (1 - vide[..., None])
    d = Image.fromarray(fond.clip(0, 255).astype(np.uint8)); loin = np.asarray(d.filter(ImageFilter.GaussianBlur(L * 0.0042))).astype(np.float32)
    k = np.clip((y1 / H - np.arange(H) / H) / 0.42, 0, 1)[:, None, None]; Image.fromarray((fond * (1 - k) + loin * k).clip(0, 255).astype(np.uint8)).save(sortie / f'{nom}-fond.webp', quality=88, method=4)
    m = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((COLONNES, RANGS), Image.BOX)) > 100
    return {'b': [round(x0 / L, 5), round(y0 / H, 5), round((x1 - x0) / L, 5), round((y1 - y0) / H, 5)], 'm': ''.join('1' if v else '0' for v in m.ravel())}


def preparer(D, P):
    D, P = pathlib.Path(D), pathlib.Path(P); C = D / 'profondeur'; fiches = {}
    for src in photos((D / 'plans.tsx').read_text(encoding='utf-8'))[:PHOTOS]:
        f = D / src
        if not f.is_file(): continue
        cle = hashlib.sha1(f.read_bytes() + VERSION_FICHE.encode()).hexdigest()[:16]; g = C / f'{cle}.json'; nom = f.stem; ou = P / pathlib.PurePosixPath(src).parent
        try: fiche = json.loads(g.read_text(encoding='utf-8'))
        except Exception: fiche = None
        if not fiche or ('non' not in fiche and not all((C / f'{cle}-{q}.webp').is_file() for q in ('sujet', 'fond'))):
            C.mkdir(exist_ok=True); fiche = separer(f, C, cle); g.write_text(json.dumps(fiche), encoding='utf-8')
        if 'non' in fiche: print(f'Profondeur : {f.name} reste entière ({fiche["non"]}).'); continue
        for q in ('sujet', 'fond'): shutil.copy(C / f'{cle}-{q}.webp', ou / f'{nom}-{q}.webp')
        fiches[src] = fiche; print(f'Profondeur : {f.name}, le sujet se détache.')
        (P / 'profondeur.json').write_text(json.dumps(fiches), encoding='utf-8')
    return fiches


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    preparer(sys.argv[1], sys.argv[2])
