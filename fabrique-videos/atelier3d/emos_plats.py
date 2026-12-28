"""Les émojis à plat de Clap (la 2D choisie par le client) : les mêmes objets que les émojis en 3D, dessinés à plat par la même maison.
Source : Fluent Emoji « Flat » de Microsoft, licence MIT, dans le paquet npm @iconify-json/fluent-emoji-flat (icons.json, chars.json).
  python3 -I emos_plats.py <dossier du paquet>   →  kit/moteur/public/objets/plat/<code>.svg et la liste SANS_PLAT de kit/moteur/src/emo-liste.ts"""
import json, pathlib, re, sys
K = pathlib.Path(__file__).resolve().parent.parent / 'kit' / 'moteur'; P = pathlib.Path(sys.argv[1]); D = K / 'public/objets/plat'; D.mkdir(exist_ok=True)
I = json.loads((P / 'icons.json').read_text(encoding='utf-8')); C = json.loads((P / 'chars.json').read_text(encoding='utf-8')); A = I.get('aliases', {})
code = lambda k: '-'.join(x.zfill(4) for x in k.lower().split('-') if x != 'fe0f')
corps = lambda n: (I['icons'].get(n) or I['icons'][A[n]['parent']])['body']
T = {code(k): corps(v) for k, v in C.items()}
T['1f449'] = '<g transform="matrix(-1 0 0 1 32 0)">' + T['1f448'] + '</g>'   # la main qui montre à droite manque : celle de gauche, retournée
sans = []
for f in sorted((K / 'public/objets/emo').glob('*.webp')):
    n = f.stem
    if n not in T: sans.append(n); continue
    # la taille est écrite dedans : sans elle, une toile ne sait pas quoi peindre
    s = re.sub(r'\bid="([^"]+)"', r'id="p\1"', T[n]); s = re.sub(r'url\(#([^)]+)\)', r'url(#p\1)', s); s = re.sub(r'href="#([^"]+)"', r'href="#p\1"', s)
    (D / f'{n}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="512" height="512" viewBox="0 0 32 32">{s}</svg>', encoding='utf-8')
L = K / 'src/emo-liste.ts'; s = L.read_text(encoding='utf-8'); s = re.sub(r'\n?// Écrit par atelier3d/emos_plats\.py.*\Z', '', s, flags=re.S).rstrip('\n')
s += "\n// Écrit par atelier3d/emos_plats.py : ceux qui n'ont pas de version à plat (les drapeaux, les couples, les familles) gardent leur image, même en 2D.\nexport const SANS_PLAT = new Set('" + ' '.join(sans) + "'.split(' '));\n"
L.write_text(s, encoding='utf-8'); print(len(list(D.glob('*.svg'))), 'à plat,', len(sans), 'sans')
