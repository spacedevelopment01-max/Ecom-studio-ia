#!/usr/bin/env python3
"""L'identité visuelle d'une chaîne (3.17) : ses couleurs, la police de ses titres, la forme de ses étiquettes, le motif de ses
fonds, la couleur du mot dit dans ses sous-titres, l'arrondi de ses cartes et la matière de ses dessins (3.34). Tirée une fois, à la création de la chaîne, et
toujours différente des autres chaînes de cet ordinateur (couleurs et police des titres). Avant 3.17, toutes les chaînes
avaient le même rendu (les mêmes couleurs, la même mise en page) : on ne reconnaissait pas une chaîne d'une autre.

  python3 outils/identite.py --tirer <compte> [--humeur sombre|vive|chaude]   -> écrit donnees/comptes/<compte>/identite.json
  python3 outils/identite.py --voir <compte>                                   -> la montre (la tire d'abord si elle manque)

Sans --humeur, l'humeur se déduit des thématiques de la chaîne (affaires criminelles, peur, mystères : sombre ; humour, jeux :
vive ; le reste : chaude ou vive). outils/rendu.py et outils/apercu.py la passent au moteur (src/courante/identite.json) ;
une chaîne qui n'en a pas en reçoit une au premier rendu. Gratuit, sans réseau.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import hashlib, json, pathlib, random, sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
COMPTES = RACINE / 'donnees' / 'comptes'

# les fonds sont toujours assez sombres pour un texte blanc (les formats écrivent en blanc sur leurs fonds)
PALETTES = {
    'encre-or':     {'humeur': 'sombre', 'fonds': [['#0b0f1a', '#1b2438', '#c9a24a'], ['#120d0a', '#2b1d12', '#d9a441'], ['#0d1412', '#1e2e29', '#c9b15a']], 'accent': '#e8c15a', 'sur_accent': '#14100a'},
    'neon-rouge':   {'humeur': 'sombre', 'fonds': [['#12060a', '#3a0d17', '#ff3b5c'], ['#0a0a12', '#25132b', '#ff5d8f'], ['#140808', '#3d1210', '#ff6b3d']], 'accent': '#ff3b5c', 'sur_accent': '#ffffff'},
    'polaire':      {'humeur': 'sombre', 'fonds': [['#06121f', '#0f2d4a', '#5cc8ff'], ['#081018', '#16314a', '#8fe3ff'], ['#0b0f1f', '#1f2a55', '#7c8cff']], 'accent': '#5cc8ff', 'sur_accent': '#04121f'},
    'enquete':      {'humeur': 'sombre', 'fonds': [['#07130e', '#123a2a', '#3ddc97'], ['#0b1210', '#1d3329', '#a3f7c4'], ['#0f1410', '#26352a', '#d4ff5c']], 'accent': '#3ddc97', 'sur_accent': '#04140c'},
    'bonbon':       {'humeur': 'vive',   'fonds': [['#3b0a5e', '#7a1fa2', '#ff7ad9'], ['#0a2a5e', '#1f5fd1', '#55e6ff'], ['#5e0a3b', '#a81a5c', '#ffd23f']], 'accent': '#ffd23f', 'sur_accent': '#2a0a3b'},
    'violet':       {'humeur': 'vive',   'fonds': [['#1d0b2e', '#4a1a6e', '#c27cff'], ['#0f1535', '#1c2560', '#7c8cff'], ['#2a0c10', '#6b1424', '#ff5d5d']], 'accent': '#ffd23f', 'sur_accent': '#0b1020'},
    'lagon':        {'humeur': 'vive',   'fonds': [['#003847', '#007a99', '#ffe66d'], ['#04202e', '#0b4a63', '#3fd0e0'], ['#0b2e1f', '#16704a', '#b8ff5c']], 'accent': '#ffe66d', 'sur_accent': '#003847'},
    'agrume':       {'humeur': 'vive',   'fonds': [['#2b0f00', '#a33400', '#ffb000'], ['#2b0020', '#8f0a55', '#ff8fd0'], ['#00222b', '#00708f', '#ffb000']], 'accent': '#ffb000', 'sur_accent': '#2b0f00'},
    'terre-cuite':  {'humeur': 'chaude', 'fonds': [['#2a120a', '#7a3218', '#ffb38a'], ['#1f140c', '#5c3a1e', '#ffd08a'], ['#2a0f14', '#6b2433', '#ff9e9e']], 'accent': '#ffb38a', 'sur_accent': '#2a120a'},
    'menthe':       {'humeur': 'chaude', 'fonds': [['#062a26', '#0d5c52', '#7fffd4'], ['#0a2433', '#14506b', '#9fe8ff'], ['#1a2a0a', '#3d5c14', '#d4ff8a']], 'accent': '#7fffd4', 'sur_accent': '#062a26'},
    'retro':        {'humeur': 'chaude', 'fonds': [['#1d1a2e', '#3d2f5c', '#ff9f1c'], ['#2e1a1d', '#5c2f36', '#2ec4b6'], ['#1a2e2a', '#2f5c55', '#ff6b6b']], 'accent': '#ff9f1c', 'sur_accent': '#1d1a2e'},
    'cobalt-sable': {'humeur': 'chaude', 'fonds': [['#0d1b3e', '#1c3f94', '#f4d35e'], ['#2e1f08', '#7a5216', '#f4e8c1'], ['#0d3e3a', '#147a70', '#f4d35e']], 'accent': '#f4d35e', 'sur_accent': '#0d1b3e'},
}
# la police des titres (les fichiers sont dans moteur/public)
TITRES = {
    'lilita':     {'fichier': 'Lilita.woff2', 'graisse': '400', 'nom': 'Lilita One'},
    'bricolage':  {'fichier': 'polices/Bricolage-800.ttf', 'graisse': '800', 'nom': 'Bricolage Grotesque'},
    'baloo':      {'fichier': 'polices/Baloo2-800.ttf', 'graisse': '800', 'nom': 'Baloo 2'},
    'caladea':    {'fichier': 'polices/Caladea-700.ttf', 'graisse': '700', 'nom': 'Caladea'},
    'instrument': {'fichier': 'polices/Instrument-700.ttf', 'graisse': '700', 'nom': 'Instrument Sans'},
    'inter':      {'fichier': 'polices/Inter-900.woff2', 'graisse': '900', 'nom': 'Inter'},
}
TITRES_HUMEUR = {'sombre': ['caladea', 'bricolage', 'instrument', 'inter'], 'vive': ['lilita', 'baloo', 'bricolage', 'inter'],
                 'chaude': ['baloo', 'caladea', 'bricolage', 'instrument', 'lilita']}
# 3.17 : trois familles de lettres bien différentes ; une chaîne prend d'abord une famille qu'aucune autre chaîne n'a
FAMILLES = {'inter': 'droite', 'bricolage': 'droite', 'instrument': 'droite', 'lilita': 'ronde', 'baloo': 'ronde', 'caladea': 'serif'}
ETIQUETTES = ['pilule', 'carre', 'biseau']
MOTIFS = ['points', 'lignes', 'grille', 'grain', 'aucun']
# 3.34 : de quoi sont faits les dessins de la chaîne (moteur/src/argile.js). Une chaîne neuve en reçoit une que les autres chaînes de cet
# ordinateur n'ont pas ; une chaîne d'avant garde la pâte à modeler. Le client en change sur la page : son choix (`matiere` de son état) passe avant
MATIERES = ['pate', 'papier', 'vinyle', 'plat']   # plat : le dessin 2D, seulement si le client le choisit (jamais tiré au sort)
MATIERES_HUMEUR = {'sombre': ['pate', 'papier'], 'vive': ['vinyle', 'pate', 'papier'], 'chaude': ['papier', 'pate', 'vinyle']}
# la 2D ne va qu'aux styles dessinés de bout en bout ; les autres (vraies photos, vraies cartes, vrais lieux, courses calculées) gardent leurs images, sans mélange
STYLES_PLATS = ['dessin', 'miniserie', 'bonhommes', 'lepourquoi', 'dessinvie', 'presentateur', 'objets', 'quiz', 'vraifaux', 'top', 'emojis', 'preferes', 'duel', 'intrus', 'chiffres', 'expression', 'motion']
SOMBRES = {'crimes', 'peur', 'mysteres', 'batailles'}
VIVES = {'humour', 'sketchs', 'savais', 'records', 'jeuxvideo', 'internet', 'etsi', 'astuces'}


def humeur_de(categories):
    c = set(categories or [])
    if c & SOMBRES and len(c & SOMBRES) * 2 >= len(c): return 'sombre'
    if c & VIVES: return 'vive'
    return 'chaude'


def deja_prises(compte, cle1='palette', cle2='police'):
    """palettes et polices (ou autre réglage) des autres chaînes de cet ordinateur"""
    pal, pol = set(), set()
    for f in COMPTES.glob('*/identite.json'):
        if f.parent.name == compte: continue
        try: i = json.loads(f.read_text(encoding='utf-8')); pal.add(i.get(cle1)); pol.add(i.get(cle2))
        except Exception: pass
    return pal, pol


def tirer(compte, humeur=None, categories=None):
    """l'identité de la chaîne, toujours la même pour un même compte et les mêmes chaînes autour (graine = le compte)"""
    if categories is None:
        try: categories = json.loads((COMPTES / compte / 'etat.json').read_text(encoding='utf-8')).get('categories')
        except Exception: categories = []
    humeur = humeur if humeur in TITRES_HUMEUR else humeur_de(categories)
    r = random.Random(int(hashlib.sha256(('identite:' + compte).encode()).hexdigest()[:12], 16))
    pal_pris, pol_pris = deja_prises(compte)
    motifs_pris = deja_prises(compte, 'motif')[0]
    pals = [k for k, p in PALETTES.items() if p['humeur'] == humeur]
    libres = [k for k in pals if k not in pal_pris] or [k for k in PALETTES if k not in pal_pris] or pals
    palette = r.choice(libres)
    pols = [k for k in TITRES_HUMEUR[humeur] if k not in pol_pris] or [k for k in TITRES if k not in pol_pris] or TITRES_HUMEUR[humeur]
    fam_prises = {FAMILLES.get(k) for k in pol_pris}
    neuves = lambda L: [k for k in L if k not in pol_pris and FAMILLES[k] not in fam_prises]
    # une famille de lettres qu'aucune autre chaîne n'a : d'abord parmi celles de son humeur, puis parmi toutes
    # (jamais la police ronde et joueuse Lilita pour une chaîne sombre)
    police = r.choice(neuves(TITRES_HUMEUR[humeur]) or neuves([k for k in TITRES if not (humeur == 'sombre' and k == 'lilita')]) or pols)
    P = PALETTES[palette]
    i = {'version': 1, 'humeur': humeur, 'palette': palette, 'police': police, 'titre': TITRES[police],
            'fonds': P['fonds'], 'accent': P['accent'], 'sur_accent': P['sur_accent'],
            'etiquette': r.choice(ETIQUETTES), 'motif': r.choice([m for m in MOTIFS if m not in motifs_pris] or MOTIFS), 'coins': r.choice([14, 26, 40]),
            'sous_titres': {'dit': P['accent'], 'police': r.choice(['titre', 'lilita'])}}
    prises = {m or 'pate' for m in deja_prises(compte, 'matiere')[0]}
    i['matiere'] = r.choice([m for m in MATIERES_HUMEUR[humeur] if m not in prises] or MATIERES_HUMEUR[humeur])
    return i


def chemin(compte): return COMPTES / compte / 'identite.json'


def lire_ou_tirer(compte):
    f = chemin(compte)
    if f.exists():
        try: return json.loads(f.read_text(encoding='utf-8'))
        except Exception: pass
    i = tirer(compte)
    if f.parent.is_dir(): f.write_text(json.dumps(i, ensure_ascii=False, indent=1), encoding='utf-8')
    return i


def pour_dossier(dossier):
    """l'identité d'une chaîne d'après son dossier (donnees/comptes/<compte>) : celle qu'elle a, sinon une tirée et gardée ;
    {} pour un dossier qui n'est pas une chaîne (le moteur garde alors son rendu de base)"""
    d = pathlib.Path(dossier)
    f = d / 'identite.json'
    try: e = json.loads((d / 'etat.json').read_text(encoding='utf-8'))
    except Exception: e = {}
    if f.exists():
        try: i = json.loads(f.read_text(encoding='utf-8'))
        except Exception: return {}
    else:
        if not (d / 'etat.json').exists(): return {}
        i = tirer(d.name, categories=e.get('categories') or [])
        try: f.write_text(json.dumps(i, ensure_ascii=False, indent=1), encoding='utf-8')
        except Exception: pass
    # la matière que le client a choisie sur la page passe avant celle que son identité a reçue ; une matière que Clap n'a plus devient de la pâte
    m = e['matiere'] if e.get('matiere') in MATIERES else i.get('matiere')
    return {**i, 'matiere': m if m in MATIERES else 'pate'} if m else i


def univers_video(dossier):
    """Le style et le sujet d'une vidéo (son dossier : <compte>/videos/<id>), lus dans l'état du compte : le moteur lui donne le monde
    visuel de son sujet (moteur/src/univers.tsx). Rien de connu (un dessin de la chaîne, un essai) : deux textes vides, un décor neutre."""
    d = pathlib.Path(dossier).resolve()
    try: v = json.loads((d.parent.parent / 'etat.json').read_text(encoding='utf-8'))['videos'][d.name]
    except Exception: return {'style': '', 'sujet': ''}
    return {'style': str(v.get('style') or 'dessin'), 'sujet': str(v.get('categorie') or '')}

def vers_moteur(dossier, moteur_src, style=''):
    """écrit src/courante/identite.json pour le rendu (vide : le rendu de base) ; `style` = celui de la vidéo : une chaîne en 2D garde son relief
    dans un style qui n'est pas dessiné de bout en bout"""
    i = pour_dossier(dossier) if dossier else {}
    if i.get('matiere') == 'plat' and style and style not in STYLES_PLATS: i = {**i, 'matiere': 'pate'}
    (pathlib.Path(moteur_src) / 'courante' / 'identite.json').write_text(json.dumps(i, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) >= 2 and a[0] == '--tirer':
        h = a[a.index('--humeur') + 1] if '--humeur' in a else None
        i = tirer(a[1], h); chemin(a[1]).parent.mkdir(parents=True, exist_ok=True)
        chemin(a[1]).write_text(json.dumps(i, ensure_ascii=False, indent=1), encoding='utf-8')
        print(json.dumps(i, ensure_ascii=False))
    elif len(a) >= 2 and a[0] == '--voir':
        print(json.dumps(lire_ou_tirer(a[1]), ensure_ascii=False, indent=1))
    else:
        print(__doc__); sys.exit(1)
