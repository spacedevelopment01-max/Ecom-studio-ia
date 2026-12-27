"""range les objets 3D (Fluent Emoji de Microsoft, licence MIT, agrandis par grandir.py) dans le moteur : python3 emos.py <dossier des images>"""
import pathlib, shutil, sys
E = pathlib.Path(sys.argv[1]); K = pathlib.Path(__file__).resolve().parent.parent / 'kit' / 'moteur'; S = K / 'public' / 'objets' / 'emo'; S.mkdir(parents=True, exist_ok=True)
# ce qu'aucune vidéo ne montre en objet : les pastilles de bulletin, les lettres encadrées, les flèches de téléphone
SANS = {'1f194', '1f195', '1f196', '1f197', '1f199', '1f19a', '1f170', '1f171', '1f17e', '1f17f', '1f18e', '1f191', '1f192', '1f193', '1f198', '2139', '24c2', '3297', '3299', '3030', '303d', '00a9', '00ae', '2122', '1f4f4', '1f4f3', '1f6be', '1f6ae', '1f6af'}
L = []
for f in sorted(E.glob('*.webp')):
    # le nom que cherche le moteur (fichierEmo, relief.tsx) : chaque code sur quatre chiffres au moins ; les drapeaux des nations du Royaume-Uni finissent par e007f
    n = '-'.join(c.rjust(4, '0') for c in f.stem.replace('_', '-').split('-') if c != 'fe0f')
    if n.startswith('1f3f4-e0067') and not n.endswith('e007f'): n += '-e007f'
    if n in L: continue
    if n in SANS or n.startswith('1f20') or n.startswith('1f21') or n.startswith('1f22') or n.startswith('1f23') or n.startswith('1f25'): continue
    shutil.copyfile(f, S / f'{n}.webp'); L.append(n)
for f in S.glob('*.webp'):
    if f.stem not in L: f.unlink()
(K / 'src' / 'emo-liste.ts').write_text("// Écrit par atelier3d/emos.py : les objets 3D livrés avec Clap (Fluent Emoji de Microsoft, licence MIT : public/objets/emo/LICENCE.txt).\nexport const EMOS = new Set('" + ' '.join(L) + "'.split(' '));\n")
print(len(L), 'objets,', sum(f.stat().st_size for f in S.glob('*.webp')) // 1024, 'Ko')
