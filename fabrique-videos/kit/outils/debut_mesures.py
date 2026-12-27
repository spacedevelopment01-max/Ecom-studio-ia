#!/usr/bin/env python3
"""Les mesures du début d'une vidéo montée (3.21, audit des deux premières secondes) : gratuites, sans IA, en quelques secondes.

  python3 outils/debut_mesures.py --compte <compte> --video <id>

- « le mot qui donne le sens » (mot porteur) : le vrai nom du sujet (le `mot_cle` de la vidéo s'il est écrit, sinon le sujet de
  sa preuve, sinon le nom propre ou le mot fort du titre) et le moment où la voix le dit pour la première fois ; s'il est dans le
  texte à l'écran voulu par l'accroche, il est aussi « écrit » dès 0 s (d'après ce qui était voulu : le relecteur vérifie à
  l'image). Sur l'eau du Titanic : « Titanic » dit à 2,5 s, mais écrit dès 0 s.
- les changements à l'image dans les 5 premières secondes (la bande des sous-titres masquée) : le premier, et combien avant 2 s ;
- le départ de la voix.
Le spectateur aveugle de outils/juge_debut.py ne les voit jamais ; le relecteur, oui. outils/verifier.py s'en sert aussi.
"""
import json, pathlib, re, sys, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import systeme
from systeme import lire_texte

VIDE = set('''le la les l un une des du de d au aux et ou si tu te ton ta tes toi je j me mon ma mes il elle on nous vous ils elles
ce c cet cette ces ca ça qui que qu quoi dont est sont etait a as ai avoir etre pour par sur sous dans en avec sans plus moins tres
pas ne n y se s sa son ses leur leurs lui eux quand comment pourquoi combien quel quelle quels quelles tout tous toute toutes
fait faire va vont peut peux veut c'est voici voila apres avant entre chez vers depuis jamais toujours rien chose choses
vraiment presque deja encore aussi meme mais donc car alors ici la-bas'''.split())

def plat(s):
    s = unicodedata.normalize('NFD', str(s or '').lower().replace('’', "'"))
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')

def mots_de(texte):
    """les mots d'un texte, sans accent, sans élision (« l'eau » → « eau »)"""
    return [m for m in re.split(r"[^a-z0-9]+", re.sub(r"\b[a-z]'", ' ', plat(texte))) if m]

def racine(m):
    m = plat(m)
    return m[:-1] if len(m) > 4 and m[-1] in 'sx' else m

def pareil(a, b):
    """même mot, au pluriel ou accordé près (« glacée » et « glace » ne sont pas pareils : 6 lettres communes au moins)"""
    a, b = racine(a), racine(b)
    if a == b: return True
    n = min(len(a), len(b))
    return n >= 6 and a[:6] == b[:6] and abs(len(a) - len(b)) <= 2

def noms_propres(texte):
    """les mots à majuscule qui ne commencent pas une phrase (« Titanic », « Dyatlov »)"""
    out = []
    for i, m in enumerate(re.finditer(r"[A-Za-zÀ-ÖØ-öø-ÿ][\wÀ-ÖØ-öø-ÿ-]*", str(texte or '').replace('’', "'"))):
        w = m.group(0); avant = str(texte)[:m.start()].rstrip()
        if w[:1].isupper() and len(w) >= 3 and avant and avant[-1] not in '.!?:' and plat(w) not in VIDE: out.append(w)
    return out

def candidats(v):
    """les mots qui disent le sujet, du plus sûr au moins sûr, avec leur source"""
    C = []
    def ajouter(ws, source):
        for w in ws:
            p = plat(w)
            if len(p) >= 3 and p not in VIDE and not any(pareil(p, c[0]) for c in C): C.append((p, source))
    if v.get('mot_cle'): ajouter(mots_de(v['mot_cle']), 'mot_cle')
    sujet = (v.get('preuve') or {}).get('sujet') if isinstance(v.get('preuve'), dict) else None
    titre = str(v.get('titre') or '')
    ajouter(noms_propres(titre), 'titre')
    if sujet: ajouter(noms_propres(' x ' + sujet) or mots_de(sujet), 'sujet')
    ajouter(sorted(mots_de(titre), key=len, reverse=True)[:3], 'titre')
    return C

def lire_mots(d):
    for nom in ('minutage.json', 'mots.json'):
        try: j = json.loads(lire_texte(d / nom))
        except Exception: continue
        M = j.get('mots') if isinstance(j, dict) else j
        if M: return [m for m in M if isinstance(m, dict) and str(m.get('w', '')).strip()]
    return []

# les titres posés en haut de l'écran dès la première image : la brique, et le réglage qui porte les mots
TITRES_FIXES = {'TitreSujetSat': 'texte|lignes', 'VoyageSat': 'titre', 'ChezToi': 'titre', 'TitreDossier': 'titre', 'PlanQuotidien': 'titre', 'TitreQuotidien': 'texte',
                'PageDv': 'titre', 'TitreDv': 'texte'}

def _valeur(t, i):
    """la valeur écrite à partir de t[i] : "…" ou {…} (les accolades et crochets comptés), sinon jusqu'au bout de la ligne"""
    if t[i:i + 1] in '"\'`': return t[i:t.find(t[i], i + 1) + 1]
    fond = 0
    for j in range(i, len(t)):
        if t[j] in '{[(': fond += 1
        elif t[j] in '}])': fond -= 1
        if (fond == 0 and t[j] in '}])') or (fond == 0 and t[j] in ';,\n' and j > i): return t[i:j + 1]
    return t[i:]

def titre_fixe(d):
    """les mots du titre que la vidéo montre dès 0 s (styles cartes, dossier, le pourquoi, dessin qui prend vie), sinon ''"""
    try: t = lire_texte(d / 'plans.tsx')
    except Exception: return ''
    pose = False
    for m in re.finditer(r'<(' + '|'.join(TITRES_FIXES) + r')\b', t):
        pose = True
        a = re.compile(r'\b(?:' + TITRES_FIXES[m[1]] + r')=').search(t, m.end(), m.end() + 1500)
        if not a: continue
        v = _valeur(t, a.end())
        for nom in re.findall(r'\b[A-Za-z_]\w*\b', re.sub(r'(["\'`]).*?\1', '', v)):   # titre={T} : les mots sont dans « const T = … »
            c = re.search(r'(?:\bconst\s+|,\s*)' + nom + r'\b(?:\s*:[^=;\n]+)?\s*=(?![=>])\s*', t)
            if c: v += ' ' + _valeur(t, c.end())
        dits = ' '.join(x[1] for x in re.findall(r'(["\'`])(.*?)\1', v, re.S) if not re.fullmatch(r'#[0-9a-fA-F]{3,8}', x[1]))
        if dits.strip(): return dits.replace('\\n', ' ')
    return t if pose else ''

def mot_porteur(d, v, ecran=''):
    C = candidats(v)
    if not C: return None
    M = lire_mots(d)
    fixe = set(mots_de(titre_fixe(d)))
    dits = []
    for c, source in C:
        t = next((float(m.get('s') or 0) for m in M for w in mots_de(m['w']) if pareil(w, c)), None)
        ecrit = 0.0 if (ecran and any(pareil(w, c) for w in mots_de(ecran))) or any(pareil(w, c) for w in fixe) else None
        dits.append({'mot': c, 'source': source, 'dit_a': t, 'ecrit_a': ecrit})
    # le premier candidat sûr (mot_cle, nom propre) décide ; sinon le premier qui est dit ou écrit
    sur = [x for x in dits if x['source'] in ('mot_cle', 'titre', 'sujet')]
    x = next((x for x in sur if x['dit_a'] is not None or x['ecrit_a'] is not None), sur[0] if sur else dits[0])
    tt = [t for t in (x['dit_a'], x['ecrit_a']) if t is not None]
    return {'mot': x['mot'], 't': x['dit_a'] if x['dit_a'] is not None else (x['ecrit_a'] if x['ecrit_a'] is not None else None),
            'dit_a': x['dit_a'], 'ecrit_a': x['ecrit_a'], 'compris_a': min(tt) if tt else None, 'source': x['source'],
            'autres': [y['mot'] for y in dits if y is not x][:4]}

def changements_debut(V, mode='bas', jusqua=5.0):
    """les changements à l'image dans les premières secondes (même mesure que le rythme du contrôleur, plus fine : 20 images/s)"""
    import numpy as np
    import verifier
    W, H, R = 72, 128, 20
    brut = systeme.images_grises(['-t', f'{jusqua:.2f}', '-i', V], W, H, R)
    F = np.frombuffer(brut, dtype=np.uint8).reshape(-1, H, W).astype(np.float32) if brut else []
    if len(F) < 3: return None
    if mode in verifier.BANDE_SOUS_TITRES:
        a, b = verifier.BANDE_SOUS_TITRES[mode]; F[:, int(H * a):int(H * b), :] = 0
    t = [round(x, 2) for x in verifier.changements(F, R)]
    return {'temps': t, 'premier': t[0] if t else None, 'avant_2s': len([x for x in t if x < 2.0]), 'avant_1s': len([x for x in t if x < 1.0]),
            'contraste_0': round(float(F[0].std()), 1)}

def accroche_ecran(v):
    A = v.get('accroches') or []; i = v.get('accroche_choisie')
    return str(A[i].get('ecran') or '') if isinstance(i, int) and 0 <= i < len(A) and isinstance(A[i], dict) else ''

def mesurer(d, v, V):
    import verifier
    try: cfg = json.loads(lire_texte(d / 'config.json'))
    except Exception: cfg = {}
    mode = 'petit' if cfg.get('sousTitresTaille') == 'petit' else cfg.get('sousTitres', 'bas')
    out = {'mot_porteur': mot_porteur(d, v, accroche_ecran(v)), 'voix_part_a': verifier.depart_voix(d)}
    try: out['image'] = changements_debut(V, mode)
    except Exception as x: out['image'] = {'erreur': str(x)[:100]}
    return out

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    import juge_debut as JD
    _, v, d, V = JD.infos(a[a.index('--compte') + 1], a[a.index('--video') + 1])
    m = mesurer(d, v, V)
    print(json.dumps(m, ensure_ascii=False, indent=1))

if __name__ == '__main__': main()
