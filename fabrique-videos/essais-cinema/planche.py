# python planche.py sortie.jpg largeur_de_vignette colonnes image…
import sys; from PIL import Image
o, w, c, *F = sys.argv[1:]; w, c = int(w), int(c); I = [Image.open(f).convert('RGB') for f in F]; h = round(w * I[0].height / I[0].width); P = Image.new('RGB', (w * min(c, len(I)), h * -(-len(I) // c)))
for k, i in enumerate(I): P.paste(i.resize((w, h), Image.LANCZOS), (k % c * w, k // c * h))
P.save(o, quality=90)
