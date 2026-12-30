"""La miniature de « L'ordinateur sauvage » : la bête en gros plan dans les herbes, sa proie juste au-dessus, et le titre.
  python savane_miniature.py 3d <mini|ampoule> <dossier>     (dans l'atelier 3D)
  python savane_miniature.py image <sortie.png>              (l'assemblage)"""
import sys, savane_plans as SP
SP.D['mini'] = 1.0; SP.CAM['mini'] = lambda t: ((.42, -5.55, 1.05), (.04, 0, 1.72), 57, 5.35, 4.2); SP.YEUX['mini'] = lambda t: ((.62, -.10), 1, 'guet'); SP.PROIE['mini'] = lambda t: (.60, -1.15, 1.98, 1.0, .20)
if __name__ == '__main__' and sys.argv[1] == '3d':
    import savane as S
    def mini():
        p, ch, c = S.seul(104); return lambda t: S.cadrer(c, 'mini', t)
    nom, d = sys.argv[2:4]; sys.argv = ['x', nom, d, '100', '64']; S.lancer({'mini': (mini, .034, [0]), 'ampoule': (S.ampoule, .4, [2])}, detoure=True)
elif __name__ == '__main__':
    from savane_film import *
    im = Prise('mini', graine=11)(0.0, 0); im = Image.fromarray(im[..., ::-1].copy()); k = im.width / 1080; q = Image.new('RGBA', (im.width * 2, im.height * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(q); g = 2 * k; from PIL import ImageFont; P = str(pathlib.Path(os.environ['OSWALD']))
    def police_(t):
        f = ImageFont.truetype(P, int(t))
        try: f.set_variation_by_axes([700])
        except Exception: pass
        return f
    for t, y, l, c in (("L'ORDINATEUR", 335, 700, '#ffffff'), ('SAUVAGE !', 508, 900, '#ffd21e')):
        T_ = 100
        while police_(T_ + 2).getlength(t) < l * g: T_ += 2
        f = police_(T_); [d.text((540 * g, (y + e) * g), t, font=f, fill='#1b0d04', anchor='mm', stroke_width=int(13 * g), stroke_fill='#1b0d04') for e in (14, 10, 5, 0)]; d.text((540 * g, y * g), t, font=f, fill=c, anchor='mm', stroke_width=int(2.5 * g), stroke_fill=c)
    q = q.rotate(2.2, Image.BICUBIC, center=(540 * g, 430 * g)).resize(im.size, Image.LANCZOS); im = im.convert('RGBA'); im.alpha_composite(q); im.convert('RGB').save(sys.argv[2])
