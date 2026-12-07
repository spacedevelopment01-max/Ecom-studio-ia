"""Fabrique l'icône de Clap à toutes les tailles (app/images/) : un dessin détaillé pour les grandes tailles,
un dessin simplifié et net pour les petites (barre des tâches, onglets), pour qu'elle ne soit jamais pixelisée.
   python3 vendeur/icone.py           (Pillow requis ; outil du vendeur, jamais dans les paquets)"""
import io, struct, pathlib
from PIL import Image, ImageDraw, ImageFilter

ICI = pathlib.Path(__file__).resolve().parent.parent / 'app' / 'images'
NAV, BLANC, JAUNE = (20, 24, 56, 255), (255, 255, 255, 255), (255, 207, 51, 255)

def fond(W, rayon):
    g = Image.new('RGBA', (W, W)); d = ImageDraw.Draw(g)
    for y in range(W):
        t = y / W; d.line([(0, y), (W, y)], fill=(255, int(214 - 50 * t), int(70 - 40 * t), 255))
    m = Image.new('L', (W, W), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, W - 1, W - 1), int(W * rayon), fill=255)
    out = Image.new('RGBA', (W, W), (0, 0, 0, 0)); out.paste(g, (0, 0), m); return out

def bande(W, box, n_rayures, rayon, epaisseur):
    """Une bande bleu nuit avec des rayures blanches obliques, découpée aux coins arrondis."""
    x0, y0, x1, y1 = box; b = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
    d.rounded_rectangle(box, rayon, fill=NAV)
    pas = (x1 - x0) / n_rayures; h = y1 - y0
    for k in range(-1, n_rayures + 2):
        x = x0 + k * pas
        d.polygon([(x, y1), (x + pas * epaisseur, y1), (x + pas * epaisseur + h, y0), (x + h, y0)], fill=BLANC)
    m = Image.new('L', (W, W), 0); ImageDraw.Draw(m).rounded_rectangle(box, rayon, fill=255)
    out = Image.new('RGBA', (W, W), (0, 0, 0, 0)); out.paste(b, (0, 0), m); return out

def dessin(taille):
    """Dessine l'icône pour une taille donnée, à 8 fois sa taille, puis la réduit."""
    simple = taille <= 48
    W = max(taille * 8, 1024 if taille > 256 else taille * 8); u = W / 100
    img = fond(W, 0.22)
    if simple:   # petites tailles : formes plus grosses, 3 rayures épaisses, pas d'ombre ni de charnière
        corps = (int(14 * u), int(42 * u), int(86 * u), int(86 * u)); fixe = (corps[0], int(30 * u), corps[2], int(43 * u))
        clap = (corps[0], int(15 * u), corps[2], int(28 * u)); n, ep, r = 3, 0.5, int(3 * u); angle = 12
    else:
        corps = (int(17.6 * u), int(42 * u), int(82.4 * u), int(83 * u)); fixe = (corps[0], int(34 * u), corps[2], int(44 * u))
        clap = (corps[0], int(21.5 * u), corps[2], int(31.3 * u)); n, ep, r = 6, 0.5, int(2.4 * u); angle = 14
        ombre = Image.new('RGBA', (W, W), (0, 0, 0, 0))
        ImageDraw.Draw(ombre).rounded_rectangle((corps[0] + int(1.4 * u), corps[1] + int(2.2 * u), corps[2] + int(1.4 * u), corps[3] + int(2.2 * u)), int(6 * u), fill=(120, 60, 0, 90))
        img = Image.alpha_composite(img, ombre.filter(ImageFilter.GaussianBlur(int(2.2 * u))))
    d = ImageDraw.Draw(img); d.rounded_rectangle(corps, int((4 if simple else 6) * u), fill=NAV)
    img = Image.alpha_composite(img, bande(W, fixe, n, r, ep))
    haut = bande(W, clap, n, r, ep).rotate(angle, resample=Image.BICUBIC, center=(fixe[0] + int(2 * u), fixe[1]))
    img = Image.alpha_composite(img, haut); d = ImageDraw.Draw(img)
    if not simple:
        rr = int(3.3 * u); cx, cy = fixe[0] + int(2.6 * u), fixe[1] + int(1 * u)
        d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=BLANC, outline=NAV, width=max(1, int(1 * u)))
    cx, cy = (corps[0] + corps[2]) / 2 + 1.5 * u, (corps[1] + corps[3]) / 2 + (0.5 if simple else 0) * u
    t = (14 if simple else 15) * u
    d.polygon([(cx - t * 0.75, cy - t), (cx - t * 0.75, cy + t), (cx + t * 1.05, cy)], fill=JAUNE)
    return img.resize((taille, taille), Image.LANCZOS)

def dib(im):
    """une image BMP 32 bits (bleu, vert, rouge, transparence), lignes de bas en haut, suivie du masque (vide : la transparence suffit)"""
    w, h = im.size
    tete = struct.pack('<IiiHHIIiiII', 40, w, h * 2, 1, 32, 0, 0, 0, 0, 0, 0)
    px = im.tobytes('raw', 'BGRA')
    lignes = b''.join(px[y * w * 4:(y + 1) * w * 4] for y in range(h - 1, -1, -1))
    masque = b'\0' * (((w + 31) // 32) * 4 * h)
    return tete + lignes + masque

def ico(images, chemin):
    """Un .ico qui contient chaque taille dessinée pour elle (pas une seule image réduite par Windows)."""
    # au format classique de Windows (image BMP 32 bits avec transparence) pour toutes les tailles sauf 256 (PNG, comme le fait
    # Windows lui-même) : le compilateur de Windows qui construit Clap.exe, et certains endroits de Windows, refusent ou
    # agrandissent mal les petites tailles enregistrées en PNG
    datas = []
    for im in images:
        if im.width >= 256: b = io.BytesIO(); im.save(b, 'PNG'); datas.append(b.getvalue()); continue
        datas.append(dib(im.convert('RGBA')))
    entete = struct.pack('<HHH', 0, 1, len(images)); off = 6 + 16 * len(images); dirs = b''
    for im, data in zip(images, datas):
        w = im.width if im.width < 256 else 0
        dirs += struct.pack('<BBBBHHII', w, w, 0, 0, 1, 32, len(data), off); off += len(data)
    pathlib.Path(chemin).write_bytes(entete + dirs + b''.join(datas))

if __name__ == '__main__':
    ICI.mkdir(parents=True, exist_ok=True)
    tailles = [16, 20, 24, 32, 40, 48, 64, 96, 128, 180, 192, 256, 512, 1024]
    faits = {t: dessin(t) for t in tailles}
    for t in tailles:
        faits[t].save(ICI / (f'clap-{t}.png' if t != 1024 else 'clap.png'))
    ico([faits[t] for t in (16, 20, 24, 32, 40, 48, 64, 96, 128, 256)], ICI / 'clap.ico')
    faits[1024].save(ICI / 'clap.icns', sizes=[(16, 16), (32, 32), (64, 64), (128, 128), (256, 256), (512, 512), (1024, 1024)])
    print('Icônes prêtes dans', ICI)
