"""python3 monter.py <nom> <dossier de Clap> <dossier des voix> <médias> : prépare la vidéo dans <Clap>/donnees/comptes/clap/videos/<nom>"""
import json, pathlib, re, shutil, sys
ICI = pathlib.Path(__file__).resolve().parent; NOM, C, VOIX, MED = sys.argv[1], *[pathlib.Path(x) for x in sys.argv[2:5]]
FICHE = json.loads((ICI / 'fiches.json').read_text(encoding='utf-8'))[NOM]; CPT = C / 'donnees/comptes/clap'; D = CPT / 'videos' / NOM; D.mkdir(parents=True, exist_ok=True)
V = VOIX / FICHE['voix']; lettres = lambda s: re.sub(r'[\W_]', '', s.lower())
texte = (V / 'texte.txt').read_text(encoding='utf-8').strip(); M = json.loads((V / 'minutage.json').read_text(encoding='utf-8')); mots = M['mots']
# chaque mot de la voix connaît sa place, en lettres, dans le texte : d'où le début et la fin de chaque phrase
lignes = [l for l in texte.split('\n') if l.strip()]; pos, n = [], 0
for m in mots: k = len(lettres(m['w'])); pos.append((n, n + k)); n += k
bornes, a = [], 0
for l in lignes: k = len(lettres(l)); bornes.append((a, a + k)); a += k
assert abs(a - n) <= 3, f'la voix ({n} lettres) et le texte ({a}) ne disent pas la même chose'
dans = lambda i: [m for m, (x, y) in zip(mots, pos) if y > x and bornes[i][0] <= (x + y) / 2 < bornes[i][1]]
debut = lambda i: dans(i)[0]['s']; fin = lambda i: dans(i)[-1]['e']
def mot(i, w, rang=1):
    L = [m for m in dans(i) if lettres(w) in lettres(m['w'])]
    if len(L) < rang: sys.exit(f'phrase {i} : « {w} » introuvable dans ' + ' '.join(m['w'] for m in dans(i)))
    return L[rang - 1]['s']
s = (ICI / 'plans' / f'{NOM}.tsx').read_text(encoding='utf-8'); base = [0.0]
def valeur(t):
    f, i, w, r = re.match(r"([TFR])\((\d+)(?:,\s*'([^']+)')?(?:,\s*(\d+))?\)", t).groups(); i = int(i); v = fin(i) if f == 'F' else mot(i, w, int(r or 1)) if w else debut(i) if i < len(lignes) else M['duree']; return f, v
def remplace(l):
    d = re.match(r"\t\[(\d[\d.]*|T\([^)]*\)|F\([^)]*\))\s*([+-]\s*[\d.]+)?\s*,", l)
    if d: x = d[1]; base[0] = (float(x) if x[0].isdigit() else valeur(x)[1]) + float((d[2] or '0').replace(' ', ''))
    def un(m):
        f, v = valeur(m[1]); v -= base[0] if f == 'R' else 0; v += float((m[2] or '0').replace(' ', '')); return f'{v:.2f}'
    return re.sub(r"\b([TFR]\(\d+(?:,\s*'[^']+')?(?:,\s*\d+)?\))(\s*[+-]\s*\d*\.?\d+(?![\w)]*\s*\*))?", un, l)
s = '\n'.join(remplace(l) for l in s.split('\n')); (D / 'plans.tsx').write_text(s, encoding='utf-8')
(CPT / 'style').mkdir(exist_ok=True); shutil.copy(ICI / 'commun.tsx', CPT / 'style/commun.tsx'); shutil.copy(ICI / 'identite.json', CPT / 'identite.json')
for f in ('voix_finale.wav', 'minutage.json', 'texte.txt', 'texte_joue.txt'): shutil.copy(V / f, D / f)
(D / 'medias').mkdir(exist_ok=True)
for f in set(re.findall(r'medias/([\w.-]+)', s)): shutil.copy(MED / f, D / 'medias' / f)
def temps(x): return x if not isinstance(x, str) else round(float(remplace(f' {x}')), 2)
cfg = {**FICHE['config'], 'duree': round(M['duree'] + FICHE.get('fin', 1.7), 2), 'sons': [[temps(q[0]), *q[1:]] for q in FICHE.get('sons', [])]}
(D / 'config.json').write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding='utf-8')
print(NOM, 'prêt :', len(lignes), 'phrases,', cfg['duree'], 's')
