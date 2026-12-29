"""Film 6 : ce qui s'affiche sur les téléphones. Pas de 3D ici."""
import pathlib
from PIL import Image, ImageDraw, ImageFont
POLICES = pathlib.Path(__file__).resolve().parent.parent / 'kit/moteur/public/polices'
def police(t, p='Inter-900'): return ImageFont.truetype(str(sorted(POLICES.glob(p + '*'))[0]), t)
def carnet(an):
    """l'écran du téléphone : la résolution écrite à la main"""
    im = Image.new('RGB', (540, 1096), '#fdfaf0'); d = ImageDraw.Draw(im); [d.line([(0, y), (540, y)], fill='#d5def0', width=3) for y in range(214, 1096, 92)]; d.rectangle([0, 0, 540, 150], fill='#e0262f'); d.text((270, 80), f'RÉSOLUTIONS {an}', font=police(58, 'Oswald'), fill='#ffffff', anchor='mm'); f = police(116, 'CaveatBrush')
    for i, l in enumerate(('Cette année,', 'promis,', 'je poste !')): d.text((36, 215 + i * 200), l, font=f, fill='#1a2a66')
    d.line([(40, 772), (170, 784), (400, 764)], fill='#e0262f', width=11, joint='curve'); d.ellipse([190, 850, 350, 1010], outline='#1fa35a', width=16); d.line([(228, 934), (262, 966), (318, 892)], fill='#1fa35a', width=18, joint='curve'); return im
def chaine():
    """la chaîne à l'arrêt : zéro vidéo"""
    im = Image.new('RGB', (540, 1096), '#0d1a38'); d = ImageDraw.Draw(im); d.ellipse([170, 110, 370, 310], fill='#35508f'); d.ellipse([228, 150, 312, 234], fill='#a9bfec'); d.pieslice([195, 240, 345, 380], 180, 360, fill='#a9bfec'); d.text((270, 372), 'MA CHAÎNE', font=police(60, 'Oswald'), fill='#ffffff', anchor='mm'); d.text((270, 560), '0', font=police(270), fill='#8fd6ff', anchor='mm'); d.text((270, 712), 'VIDÉO', font=police(84, 'Oswald'), fill='#8fd6ff', anchor='mm')
    for i in range(6): x, y = 36 + (i % 3) * 160, 800 + (i // 3) * 150; d.rounded_rectangle([x, y, x + 148, y + 138], 16, outline='#34508f', width=6)
    return im
