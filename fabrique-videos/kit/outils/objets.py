#!/usr/bin/env python3
"""Trouver, avec un mot français, un objet, un décor ou un lieu que Clap sait déjà montrer en relief (gratuit, sans Internet).

  python3 outils/objets.py --chercher "grille-pain" ["feu rouge" …] --style <style de la vidéo>
      pour chaque mot : ce qui existe, et la ligne à écrire dans plans.tsx pour ce style ; rien d'approchant : l'outil le dit
  python3 outils/objets.py --liste decors --style <style>      (ou pieces, objets…) : tous les noms d'une famille
  python3 outils/objets.py --verifier <dossier de la vidéo>    les noms de plans.tsx qui n'existent pas (le montage le fait aussi)

Plusieurs mots : dans la même commande. Un mot simple trouve mieux qu'une phrase (« phare », pas « un vieux phare dans la nuit »)."""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import difflib, json, pathlib, re, subprocess, sys, unicodedata
RACINE = pathlib.Path(__file__).resolve().parents[1]

# ——— comment chaque style montre une chose : la famille, puis la ligne à écrire (¤ = le nom ou l'émoji)
PIECE, OBJET = '<PiecePate nom="¤" x={540} y={1330} s={1} />', '<ObjetDessin e="¤" x={540} y={1000} taille={260} />'
FACONS = {
    'dessin': [('piece', PIECE), ('emoji', OBJET), ('decor', '<DecorPate nom="¤" t={0} />'), ('eau', '<¤ y={1180} autour={[[540, 420]]} />')],
    'miniserie': [('piece', '<Dessin><PiecePate nom="¤" x={540} y={1330} s={1} /></Dessin>'), ('emoji', '<Dessin><ObjetDessin e="¤" x={540} y={1000} taille={260} /></Dessin>'), ('decor', '<Scene decor="¤" />'), ('eau', '<Dessin><¤ y={1180} autour={[[540, 420]]} /></Dessin>')],
    'presentateur': [('emoji', "<Emojis liste={['¤']} />"), ('decor', '<PlanPresentateur decor="¤" />')],
    'bonhommes': [('emoji', '<PictoBh nom="¤" x={540} y={760} s={1.4} />'), ('picto', '<PictoBh nom="¤" x={540} y={760} s={1.4} />'), ('papier', '<PlanBh fond="¤" />')],
    'lepourquoi': [('corps', '<DessinQuotidien><¤ x={540} y={800} /></DessinQuotidien>'), ('emoji', '<Icone e="¤" x={540} y={760} taille={300} />'), ('piece', '<DessinQuotidien><PiecePate nom="¤" x={540} y={1330} s={0.8} /></DessinQuotidien>'), ('salle', '<PlanQuotidien titre="…" debut={0} decor="¤" />'), ('eau', '<DessinQuotidien><¤ y={1180} autour={[[540, 420]]} /></DessinQuotidien>')],
    'astuce': [('astuce', '<¤ x={540} />'), ('emoji', '<Chose e="¤" x={540} taille={300} />'), ('mur', '<PlanAstuce decor="¤" />')],
    'dessinvie': [('emoji', '<CroquisDv e="¤" x={540} y={760} taille={520} />'), ('croquis', '<¤ />'), ('piece', '<CroquisDv x={540} y={1000}><PiecePate nom="¤" /></CroquisDv>'), ('decor', '<PaysageDv nom="¤" />'), ('carnet', '<PageDv fond="¤" />')],
    'objets': [('objet', '<PlanObjet objet="¤" />'), ('parle', '<PlanObjet objet="¤" />'), ('emoji', "<EmojisObjet liste={[{e: '¤', x: 540, y: 500}]} />"), ('salle', '<PlanObjet decor="¤" objet="🍞" />')],
    'peur': [('peur', '<¤ />'), ('lieu', '<Lieu nom="¤" x={540} y={1260} />')],
    'etsi': [('etsi', '<¤ />'), ('emoji', '<ObjetEtsi e="¤" x={540} y={1100} taille={360} />'), ('lieu', '<Lieu nom="¤" x={540} y={1260} />')],
    'quiz': [('emoji', "<Quiz question=\"…\" choix={['…', '…']} bonne={0} illustration=\"¤\" />")],
    'vraifaux': [('emoji', '<VraiFaux affirmation="…" reponse={true} illustration="¤" />')],
    'top': [('emoji', '<Place rang={3} titre="…" emoji="¤" />')],
    'emojis': [('emoji', '<Devinette emojis={[\'¤\', \'…\']} reponse="…" categorie="…" />')],
    'preferes': [('emoji', "<Dilemme haut={{texte: '…', emoji: '¤'}} bas={{texte: '…', emoji: '…'}} />")],
    'duel': [('emoji', "<Duel gauche={{nom: '…', emoji: '¤'}} droite={{nom: '…', emoji: '…'}} criteres={[]} />")],
    'intrus': [('emoji', '<GrilleIntrus motif="¤" intrus="…" colonnes={5} lignes={6} ligne={3} colonne={2} categorie="…" />'), ('scene', '<Differences decor="¤" objets={[]} categorie="…" />')],
    'chiffres': [('emoji', '<Compteur a={100} objet="¤" />')],
    'carte': [('emoji', '<Carte centre={[2, 47]} vehicule="¤" />')],
    'expression': [('emoji', '<Expression expression="…" sens="…" objet="¤" />')],
    'motion': [('emoji', '<Pastille e="¤" x={540} y={800} taille={320} />'), ('icone', '<IconeTrait nom="¤" x={540} y={800} taille={320} />')],
    'sms': [('emoji', '<Conversation contact="…" avatar="¤" messages={[]} />')],
}
# les composants : dans quel fichier du moteur ils sont
MODULES = {'PiecePate': '../decors-pate', 'DecorPate': '../decors-pate', 'ObjetDessin': '../pate', 'Lieu': '../lieux', 'Dessin': '../formats/miniserie', 'Scene': '../formats/miniserie', 'Emojis': '../formats/presentateur', 'PlanPresentateur': '../formats/presentateur',
    'PictoBh': '../formats/bonhommes', 'PlanBh': '../formats/bonhommes', 'DessinQuotidien': '../formats/quotidien', 'Icone': '../formats/quotidien', 'PlanQuotidien': '../formats/quotidien', 'Chose': '../formats/astuce', 'PlanAstuce': '../formats/astuce',
    'CroquisDv': '../formats/dessinvie', 'PaysageDv': '../formats/dessinvie', 'PageDv': '../formats/dessinvie', 'PlanObjet': '../formats/objets', 'EmojisObjet': '../formats/objets', 'ObjetEtsi': '../formats/etsi',
    'Quiz': '../formats/quiz', 'VraiFaux': '../formats/quiz', 'Place': '../formats/classement', 'Devinette': '../formats/emojis', 'Dilemme': '../formats/preferes', 'Duel': '../formats/duel', 'GrilleIntrus': '../formats/intrus', 'Differences': '../formats/intrus',
    'Compteur': '../formats/chiffres', 'Carte': '../formats/carte', 'Expression': '../formats/expression', 'Pastille': '../formats/motion', 'IconeTrait': '../formats/motion', 'Conversation': '../formats/sms'}
MODULES_GENRE = {'eau': '../decors-pate', 'corps': '../formats/anatomie', 'astuce': '../formats/astuce', 'croquis': '../formats/dessinvie', 'peur': '../formats/peur', 'etsi': '../formats/etsi'}
CE_QUE_C_EST = {'piece': 'pièce du décor', 'decor': 'décor complet', 'eau': 'eau qui ondule, à écrire APRÈS celui qui est dedans', 'salle': 'pièce de la maison ou lieu, en fond', 'mur': 'table et mur', 'papier': 'papier', 'carnet': 'papier du carnet', 'objet': 'objet animé, il parle', 'parle': 'objet 3D, il parle', 'emoji': 'objet 3D', 'astuce': 'vrai objet, il s’anime', 'corps': 'modèle du corps en coupe',
    'croquis': 'dessin prêt', 'peur': 'lieu prêt', 'etsi': 'prêt à poser', 'lieu': 'lieu en vraie 3D', 'icone': 'signe dessiné d’un trait', 'picto': 'dessin prêt', 'scene': 'scène du jeu des différences', 'astre': 'planète'}
FAMILLES = {'pieces': 'piece', 'decors': 'decor', 'eaux': 'eau', 'salles': 'salle', 'objets': 'objet', 'lieux': 'lieu', 'papiers': 'papier', 'carnets': 'carnet', 'icones': 'icone', 'pictos': 'picto', 'scenes': 'scene', 'murs': 'mur', 'corps': 'corps', 'croquis': 'croquis', 'astuces': 'astuce', 'peur': 'peur', 'etsi': 'etsi', 'astres': 'astre'}
# les styles qui n'ont pas d'objet à chercher ici, et pourquoi
VRAIES_IMAGES = {**{s: 'ce style montre de vraies images : outils/medias.py (recettes/images-reelles.md)' for s in ('reel', 'pov', 'histoire_ecran', 'avantapres')},
    **{s: 'ce style ne montre que de vraies choses détourées : outils/autocollant.py (voir sa fiche)' for s in ('chaquepays', 'cheztoi', 'dossier', 'decryptage')},
    'mannequins': 'ce style a ses propres lieux et ses propres gestes : la liste est dans sa fiche',
    **{s: 'ce style calcule toutes ses images lui-même : rien à chercher' for s in ('echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels', 'combat', 'fondhypnotique')}}
SCULPTES = {'dessin', 'miniserie', 'bonhommes', 'lepourquoi', 'dessinvie'}   # ce qui n'existe pas s'y dessine, et prend le même volume que le reste
VIDES = {'de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'a', 'au', 'aux', 'en', 'd', 'l', 'et', 'pour', 'avec', 'sur', 'dans', 'qui', 'son', 'sa', 'ses', 'mon', 'ma', 'ce', 'cette'}
# ce qui ne change pas l'objet : « un vieux phare » se cherche à « phare » quand rien ne porte le nom entier
DECRIT = {'vieux', 'vieil', 'vieille', 'ancien', 'ancienne', 'grand', 'grande', 'petit', 'petite', 'gros', 'grosse', 'beau', 'belle', 'joli', 'jolie', 'nouveau', 'nouvelle', 'vrai', 'vraie', 'immense', 'geant', 'geante', 'enorme', 'minuscule', 'simple', 'seul', 'seule', 'casse', 'cassee', 'abandonne', 'abandonnee', 'ouvert', 'ouverte', 'ferme', 'fermee', 'bleu', 'bleue', 'vert', 'verte', 'jaune', 'blanc', 'blanche', 'noir', 'noire', 'rouge', 'dore', 'doree'}

REP = None
def repertoire():
    global REP
    if REP is None: REP = json.loads((RACINE / 'outils' / 'objets.json').read_text(encoding='utf-8'))
    return REP

def simple(s):
    """minuscules, sans accent ni ponctuation"""
    s = str(s).lower().replace('œ', 'oe').replace('æ', 'ae')
    return ' '.join(re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))).split())
def singulier(m):
    if m in ('yeux',): return 'oeil'
    if len(m) < 4: return m
    if m.endswith('eaux') or m.endswith('eux'): return m[:-1]
    if m.endswith('aux'): return m[:-3] + 'al'
    return m[:-1] if m[-1] in 'sx' else m
def cles(s): return tuple(singulier(m) for m in simple(s).split() if m not in VIDES) or tuple(simple(s).split())
def sans_adjectif(s): return ' '.join(m for m in simple(s).split() if m not in DECRIT)
def cle_emoji(e): return ''.join(c for c in e if c != '\ufe0f' and not 0x1f3fb <= ord(c) <= 0x1f3ff)

CHOSES = None
SUR, NOM, TITRE, VOISIN = 96, 98, 100, 48   # un mot choisi à la main ; le nom à écrire ; ce que c'est ; « à défaut, ceci »
DE_COTE = {'visage': 16, 'signe': 8, 'drapeau': 4, 'personne': 4}   # un mot qui mène aussi à un visage ou à un panneau : l'objet passe devant
def choses():
    """tout ce que Clap sait montrer : (famille, nom à écrire, ce que c'est, [(mots qui y mènent, leur force)], il parle ?)"""
    global CHOSES
    if CHOSES is None:
        R = repertoire(); CHOSES = []
        for g, E in R['genres'].items():
            for n, (titre, mots) in E.items(): CHOSES.append((g, n, titre, [(cles(titre), TITRE), (cles(n.replace('_', ' ')), NOM), *((cles(m), VOISIN if m[0] == '~' else SUR - 1 - min(k, 6)) for k, m in enumerate(mots))], False))
        for e, titre, mots, famille, parle in R['emojis']:
            P, rang = [(cles(titre), TITRE)], 0
            for m in mots:
                if m[0] == '+': P.append((cles(m[1:]), SUR))
                elif m[0] == '~': P.append((cles(m[1:]), VOISIN))
                else: P.append((cles(m), 84 - min(rang, 12) - DE_COTE.get(famille, 0))); rang += 1
            CHOSES.append(('emoji', e, titre, P, bool(parle)))
    return CHOSES

def note(q, phrases, entier=False):
    """de 0 à 100 : à quel point ces mots mènent à la chose ; 60 et plus = c'est elle, ou tout comme.
    `entier` : un mot composé (« grille-pain ») ne se coupe pas : une grille n'en est pas un"""
    haut = 0
    for p, b in phrases:
        if not p: continue
        if p == q: s = b
        elif b == VOISIN: s = 0
        elif q[0] == 'drapeau' == p[0] and len(q) == 2 and len(p) == 2 and p[1][:4] == q[1][:4]: s = 90   # « drapeau italien » → Italie
        elif set(q) <= set(p): s = (89 if b >= SUR and p[0] == q[0] else 74 if b >= NOM else 57) - 3 * (len(p) - len(q))   # « bouteille » → bouteille de champagne
        elif len(q) > 1 and entier: s = 0
        elif len(q) > 1 and p[0] == q[0]: s = (62 if set(p) <= set(q) and b >= SUR - 7 else 52) - 4 * abs(len(q) - len(p))   # « coffre en bois » → coffre
        elif len(q) > 1 and set(p) & set(q): s = 34 * len(set(p) & set(q)) / len(q)
        elif len(q) == 1 and len(q[0]) >= 4 and any(m.startswith(q[0]) or len(m) >= 5 and q[0].startswith(m) for m in p): s = 50 if b >= NOM else 42
        else: s = 0
        haut = max(haut, s)
    return haut

def famille_de(e):
    """la même personne en homme, en femme ou sans genre : une seule réponse, les autres citées à côté"""
    return re.sub('\u200d[\u2640\u2642]\ufe0f?', '', e.replace('\U0001f468', '\U0001f9d1').replace('\U0001f469', '\U0001f9d1'))
def chercher(mot, genres=None, combien=6):
    """les choses qui répondent à ce mot, de la plus proche à la plus lointaine : [(note, famille, nom, titre, autres noms)]"""
    q = cles(mot)
    if not q: return []
    def ici(g, parle): return next((x for x in (['parle'] if parle else []) + [g] if genres is None or x in genres), None)
    def noter(q, moins=0): return [(s - moins, ici(g, parle), n, t) for g, n, t, P, parle in choses() if ici(g, parle) for s in [note(q, P, len(q) > 1 and '-' in str(mot))] if s - moins >= 30]
    L, court = noter(q), sans_adjectif(mot)
    if court and court != simple(mot) and not any(s >= 60 for s, *_ in L): L = [x for x in L if x[0] >= 50] + noter(cles(court), 6)
    if not any(s >= 45 for s, *_ in L):   # rien : une faute de frappe, ou un mot voisin
        tous = {}
        for g, n, t, P, parle in choses():
            if ici(g, parle):
                for p, b in P:
                    if b >= SUR - 7: tous.setdefault(' '.join(p), []).append((44, ici(g, parle), n, t))
        cherche = ' '.join(q); proches = [p for p in difflib.get_close_matches(cherche, list(tous), 6, 0.84) if p[:1] == cherche[:1]]
        for p in proches[:3]: L += tous[p]
    rang, vus, S = {g: i for i, g in enumerate(genres or [])}, {}, []
    for s, g, n, t in sorted(L, key=lambda x: (-round(x[0]), rang.get(x[1], 0))):
        cle = (g, famille_de(n)) if est_emoji(n) else (g, simple(t))
        if n in (x for k in vus.values() for x in [k[2], *k[4]]): continue
        if cle in vus: vus[cle][4].append(n); continue
        vus[cle] = (s, g, n, t, []); S.append(vus[cle])
    return S[:combien]

def importer(jsx, genre=None, nom=None):
    """ce que ce morceau importe : [(fichier du moteur, composant)]"""
    L = [(MODULES_GENRE.get(genre) if c == nom else MODULES.get(c), c) for c in dict.fromkeys(re.findall(r'<([A-Z]\w*)', jsx))]
    return [x for x in L if x[0]]
def lignes_import(L):
    """les lignes d'import, une par fichier"""
    D = {}
    for f, c in L: D.setdefault(f, dict())[c] = 1
    return [f"import {{{', '.join(v)}}} from '{f}';" for f, v in D.items()]

def ecrire(facon, nom): return facon.replace('¤', nom)

def repondre(mot, style=None):
    """la réponse pour un mot, en lignes de texte"""
    F = FACONS.get(style) or [('emoji', None), ('piece', None), ('decor', None), ('objet', None), ('corps', None), ('astuce', None), ('croquis', None), ('peur', None), ('lieu', None), ('astre', None)]
    genres = [g for g, _ in F]; facon = dict(F); trouves = chercher(mot, genres)
    surs = [x for x in trouves if x[0] >= 60]
    if surs: surs = [x for x in trouves if x[0] >= max(60, trouves[0][0] - 34)]
    L, imports = [f'« {mot} »' + ('' if surs else ' : rien de ce nom.' + (' Au plus près :' if any(x[0] >= 40 for x in trouves) else ''))], []
    for s, g, n, titre, autres in surs or [x for x in trouves if x[0] >= 40][:4]:
        f, aussi = facon.get(g), f' ; aussi {" ".join(autres[:6])}' if autres else ''
        if f:
            jsx = ecrire(f, n); L.append(f'  {jsx}   ← {titre} ({CE_QUE_C_EST[g]}{aussi})')
            imports += [i for i in importer(jsx, g, n) if i not in imports]
        else: L.append(f'  {n}   ← {titre} ({CE_QUE_C_EST[g]}' + (', il parle' if g == 'emoji' and parle_t(n) else '') + aussi + ')')
    if not surs:
        L.append('  Sinon, ' + ('dessine-le toi-même en quelques formes simples : il prend le même volume que le reste.' if style in SCULPTES else 'montre-le autrement (une chose proche, une vraie image), jamais un nom inventé : il laisserait un trou.'))
    return L, imports
def parle_t(e): return any(x[0] == e and x[4] for x in repertoire()['emojis'])

# ——— les noms qui n'existent pas (3.34)
# les composants nés avec les objets en relief : un nom inconnu y laisse un trou. Cherchés dans plans.tsx avant le montage, qui s'arrête
TROUS = {'PiecePate': ('nom', ['piece']), 'DecorPate': ('nom', ['decor']), 'Lieu': ('nom', ['lieu']), 'PaysageDv': ('nom', ['decor'])}
# ce que dit le moteur (moteur/src/absents.ts) → la famille où chercher le nom le plus proche
FAMILLE_DE = {'PiecePate': ['piece'], 'DecorPate': ['decor'], 'Lieu': ['lieu'], 'PictoBh': ['picto', 'emoji'], 'PlanBh': ['papier'], 'PageDv': ['carnet'], 'IconeTrait': ['icone'], 'Pictos': ['icone'],
    'Scene': ['decor'], 'PlanPresentateur': ['decor'], 'Differences': ['scene']}

def existe(nom, familles):
    R = repertoire()
    if 'emoji' in familles and cle_emoji(nom) in emojis(): return True
    return any(nom in R['genres'].get(g, {}) or nom in R.get('autres', {}).get(g, []) for g in familles)
EMO = None
def emojis():
    global EMO
    if EMO is None: EMO = {cle_emoji(x[0]) for x in repertoire()['emojis']}
    return EMO
def est_emoji(s): return any(0x1f000 <= ord(c) <= 0x1faff or 0x2600 <= ord(c) <= 0x27bf or 0x2b00 <= ord(c) <= 0x2bff or ord(c) in (0x231a, 0x231b, 0x23f0, 0x23f3) for c in s)
def proches(nom, familles, n=3): return [(x[2], x[3]) for x in chercher(re.sub(r'[_-]+', ' ', str(nom)), familles, n) if x[0] >= 40]
def dit(P): return ', '.join(f'« {n} »' + (f' ({t})' if simple(t) != simple(n.replace('_', ' ')) else '') for n, t in P)

def absents(code):
    """les noms écrits dans plans.tsx et que Clap n'a pas : [{quoi, nom, proches}]. Seulement ceux qui laisseraient un trou dans l'image, et
    seulement pour les composants du moteur que la vidéo importe ; un nom calculé, lui, se voit pendant le brouillon (entendre, plus bas)"""
    code = re.sub(r'/\*.*?\*/|(?<![:\'"`])//[^\n]*', '', code, flags=re.S); L = []
    for c, (prop, familles) in TROUS.items():
        m = next((m for t in re.findall(r'import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*[\'"]\.\./[^\'"]+[\'"]', code) for m in [re.search(r'(?:^|[,\s])' + c + r'(?:\s+as\s+(\w+))?\s*(?:,|$)', t)] if m), None)
        if not m: continue
        for b in re.finditer(r'<' + (m.group(1) or c) + r'\b((?:[^<>"\'{}]|"[^"]*"|\'[^\']*\'|\{(?:[^{}]|\{[^{}]*\})*\})*)', code):
            v = re.search(r'(?<![\w-])' + prop + r'=(?:"([^"]*)"|\'([^\']*)\'|\{\s*(?:"([^"]*)"|\'([^\']*)\')\s*\})', b.group(1))
            nom = next((x for x in v.groups() if x is not None), None) if v else None
            if nom is None or existe(nom, familles) or any(x['quoi'] == c and x['nom'] == nom for x in L): continue
            L.append({'quoi': c, 'nom': nom, 'proches': proches(nom, familles)})
    return L

def lieux_absents(code, medias):
    """les lieux vus du ciel que plans.tsx demande (<CarteDuCiel lieu="…">) et que outils/lieu.py n'a pas encore préparés, et les pays d'un
    voyage (<VoyageSat>) dont outils/carte.py n'a pas fait la carte, et ce que outils/poser.py doit encore préparer (<ChezToi>) : une phrase chacun"""
    code = re.sub(r'/\*.*?\*/|(?<![:\'"`])//[^\n]*', '', code, flags=re.S)
    noms = dict.fromkeys(m.group(1) for m in re.finditer(r'<CarteDuCiel\b[^>]*?\blieu=\{?["\']([^"\']+)["\']', code))
    L = [f'le lieu « {n} » n’est pas prêt : python3 outils/lieu.py <dossier> "<nom du lieu, ville>" --nom {n}' for n in noms if not medias or not (pathlib.Path(medias) / 'carte' / f'{n}.json').is_file()]
    if '<VoyageSat' in code:
        import carte; L += carte.cartes_absentes(code, medias)
    if '<ChezToi' in code:
        import poser; L += poser.pas_prete(code, medias)
    return L

# ——— ce que le moteur a cherché sans le trouver pendant un rendu (moteur/src/absents.ts) : une ligne « [clap-absents] {…} » par nom
VUS = {}
def entendre(ligne):
    """une ligne écrite par le moteur : vrai si elle parle d'un nom absent (gardée ici, redite en français par dire)"""
    m = re.search(r'\[clap-absents\] (\{.*\})', ligne)
    if not m: return False
    try: x = json.loads(m.group(1)); cle, t = (str(x['q']), str(x['n'])), float(x.get('t') or 0)
    except Exception: return True
    if cle not in VUS or t < VUS[cle]['t']: VUS[cle] = {'quoi': cle[0], 'nom': cle[1], 't': t, 'mis': x.get('m'), 'parmi': [str(n) for n in x.get('l') or []]}
    return True

def phrase(x):
    """un nom absent, en une phrase : ce qui manque, ce qu'on voit à la place, et quoi prendre"""
    q, nom, P = x['quoi'], x['nom'], x.get('proches')
    if q == 'univers.objets': return f"config.json, « univers.objets » : {nom} n'a pas d'objet en relief, il n'apparaît nulle part. Prends-en un autre (outils/objets.py --chercher)"
    if q == 'émoji':
        if est_emoji(nom): return f"l'émoji {nom} n'a pas d'objet en relief : il reste à plat. Prends-en un autre (outils/objets.py --chercher)"
        P = proches(nom, ['emoji']); return f"« {nom} » n'est pas un émoji : il s'affiche tel quel" + (f'. Prends {dit(P)}' if P else '')
    if P is None:
        P = proches(nom, FAMILLE_DE[q]) if q in FAMILLE_DE else []
        if not P and x.get('parmi'): P = [(n, n) for n in difflib.get_close_matches(nom, x['parmi'], 3, 0.6) or x['parmi'][:24]]
    return f"{q} : « {nom} » n'existe pas, " + (f"« {x['mis']} » est montré à la place" if x.get('mis') else "l'image garde un trou") + (f'. Prends {dit(P)}' if P else '')

def vus():
    """les noms absents de ce rendu, dans l'ordre de la vidéo : [{t, trou, quoi}] ; `trou` : rien n'est dessiné, et la vidéo est de ces styles-là"""
    return [{'t': x['t'], 'trou': x['quoi'] in TROUS, 'quoi': phrase(x)} for x in sorted(VUS.values(), key=lambda x: (x['t'], x['quoi'], x['nom']))]
def dire(L, temps=True):
    if not L: return
    print(f"⚠️ {len(L)} nom{'s' if len(L) > 1 else ''} que Clap ne connaît pas :")
    for x in L[:20]: print('- ' + (f"à {x['t']:.1f} s : ".replace('.', ',', 1) if temps else '') + x['quoi'] + '.')

def lancer(args, **k):
    """lance le moteur vidéo : ses lignes sur les noms absents sont gardées pour dire(), les autres s'affichent comme avant ; rend son code"""
    p = subprocess.Popen([str(x) for x in args], stderr=subprocess.PIPE, text=True, encoding='utf-8', errors='replace', **k)
    garde = ''   # « [Tab 1, …] » annonce l'onglet qui parle, sur une ligne à part : elle attend la suivante
    for l in p.stderr:
        if entendre(l): garde = ''; continue
        if garde: sys.stderr.write(garde); garde = ''
        if re.match(r'(\x1b\[[\d;]*m|\s)*\[?\s*Tab \d+[^\]]*\]?(\x1b\[[\d;]*m|\s)*$', l): garde = l
        else: sys.stderr.write(l)
        sys.stderr.flush()
    if garde: sys.stderr.write(garde)
    return p.wait()

def main():
    A = sys.argv[1:]
    style = A[A.index('--style') + 1] if '--style' in A and A.index('--style') + 1 < len(A) else None
    if style and style not in FACONS:
        if style in VRAIES_IMAGES: print(f'Style {style} : {VRAIES_IMAGES[style]}.'); return
        sys.exit(f'Style inconnu : {style}. Styles : ' + ', '.join(FACONS))
    def suite(o):
        i = A.index(o) + 1; L = []
        while i < len(A) and not A[i].startswith('--'): L.append(A[i]); i += 1
        return L
    if '--verifier' in A:
        D = pathlib.Path((suite('--verifier') or ['.'])[0]); f = D / 'plans.tsx' if D.is_dir() else D
        if not f.is_file(): sys.exit(f'Pas de plans.tsx dans {D}.')
        code = f.read_text(encoding='utf-8'); L = ['- ' + phrase(x) + '.' for x in absents(code)] + (['- ' + x for x in lieux_absents(code, D / 'medias')] if D.is_dir() else [])
        print('\n'.join(L) if L else 'Tous les noms de plans.tsx existent.'); sys.exit(1 if L else 0)
    if '--liste' in A:
        g = (suite('--liste') or [''])[0]; G = FAMILLES.get(g.lower(), g)
        if G not in repertoire()['genres']: sys.exit('Familles : ' + ', '.join(FAMILLES))
        E = repertoire()['genres'][G]; print(f'{len(E)} : ' + ', '.join(f'{n} ({t})' if simple(t) != simple(n.replace("_", " ")) else n for n, (t, _) in E.items())); return
    if '--chercher' not in A or not suite('--chercher'): print(__doc__); sys.exit(1)
    imports = []
    for m in suite('--chercher')[:20]:
        L, I = repondre(m, style); print('\n'.join(L)); imports += [i for i in I if i not in imports]
    if imports: print('Imports : ' + ' '.join(lignes_import(imports)))
    if style is None: print('Avec --style <style de la vidéo>, je donne la ligne à écrire.')

if __name__ == '__main__': main()
