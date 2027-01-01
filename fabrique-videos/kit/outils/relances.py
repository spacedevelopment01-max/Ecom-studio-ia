#!/usr/bin/env python3
"""Les relances d'une vidéo (depuis 3.17, règle du propriétaire : « la vidéo perd le spectateur vers 25 s ») : gratuit, sans IA.

  python3 outils/relances.py --compte <compte> --video <id>      les relances notées, leur instant et ce qui manque

Une relance relance l'attention : une nouvelle question, un « sauf que… », un chiffre choc, un retournement, une révélation,
un danger, ce que ça change pour le spectateur, ou, dans un jeu ou une liste, la question ou l'élément suivant. Clap la note
dans le story-board, sur la phrase qui la dit : texte[i].relance = {"type": "<un des TYPES>", "neuf": "ce que le spectateur
apprend ou se demande de neuf à cet instant"}. Son instant est celui de la phrase (texte[i].t, posé par le serveur après
le montage ; sinon lu dans phrases.txt ; avant la voix, estimé à 18 caractères par seconde).

Règles (recettes/ecriture.md, « Les relances ») :
- jamais plus de 12 s sans relance (15 s pour une vidéo de plus de 90 s), du début à la fin de la vidéo ;
- au-delà de 30 s, au moins une vraie relance au milieu (entre 30 et 70 % de la vidéo) ;
- au-delà de 90 s, un gros rebondissement (retournement, révélation ou rebondissement) chaque minute ;
- chaque relance apporte du neuf : son « neuf » dit quoi, et sa phrase a des mots que la vidéo n'avait pas encore dits.
Avant la voix (outils/ecriture.py), ce qui manque est à corriger ; après le montage (outils/verifier.py), c'est bloquant.
"""
import json, re, sys, pathlib, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from systeme import lire_texte

TYPES = ('question', 'sauf_que', 'chiffre', 'retournement', 'revelation', 'rebondissement', 'danger', 'toi', 'element')
GROS = ('retournement', 'revelation', 'rebondissement')
SANS = ('echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels', 'combat')   # sans voix, calculés : leur rythme vient des manches et des événements calculés
DATE = '2026-12-10'   # les vidéos créées avant ne sont pas bloquées (elles n'avaient pas cette règle)
PAR_SECONDE = 18
VIDES = set('''le la les un une des de du d l à au aux et ou mais donc or ni car que qui quoi dont où ce cet cette ces son sa ses
leur leurs mon ma mes ton ta tes il elle ils elles on nous vous je tu me te se lui y en ne pas plus très tout tous toute toutes
est sont était étaient a ont avait avaient été être avoir fait faire dans sur sous par pour avec sans comme quand alors puis
même aussi encore déjà jamais rien personne c qu n s j m t'''.split())

def mots_pleins(t):
    t = t.lower().replace('’', "'")
    return [w for w in re.findall(r"[a-zà-ÿœ0-9]+", t) if (len(w) >= 3 or w.isdigit()) and w not in VIDES]

def racine(w):
    w = ''.join(c for c in unicodedata.normalize('NFD', w) if unicodedata.category(c) != 'Mn')
    return w[:6]

def maximum(duree): return 15.0 if duree > 90 else 12.0

def lire_phrases(d):
    """[(debut, texte)] de phrases.txt"""
    f = pathlib.Path(d) / 'phrases.txt'
    if not f.exists(): return []
    out = []
    for l in lire_texte(f).splitlines():
        m = re.match(r'\s*([\d.]+)\s*-\s*([\d.]+)\s+(.*)', l)
        if m: out.append((float(m.group(1)), m.group(3).strip()))
    return out

def norm(t): return ' '.join(re.findall(r"[a-zà-ÿœ0-9]+", t.lower().replace('’', "'")))

MARGE = 1.0   # 3.25 : avant la voix, une seconde de marge sur le plus long passage sans relance (la vraie voix varie un peu)

def debit_avant(d):
    """3.25 : les caractères lus par seconde de la voix de cette vidéo (outils/rythme.py : 18 en « Rythmée », 16 en « Un peu
    plus posée », 14 en « Posée »). Avant, toujours 18 : avec une voix posée, un trou de 11 s estimé en faisait 14 une fois la
    voix faite, et la vidéo était bloquée au contrôle sans pouvoir être corrigée sans nouvelle voix."""
    try:
        import rythme
        return float(rythme.ecrit(rythme.de_video(d)))
    except Exception: return float(PAR_SECONDE)

def pauses_avant(d):
    """[(mots de la fin de la question, durée)] de pauses.json : ces silences s'ajoutent à la voix (outils/prepare.py)"""
    try: L = json.loads(lire_texte(pathlib.Path(d) / 'pauses.json'))
    except Exception: return []
    return [(norm(str(p.get('apres') or '')), float(p.get('duree') or 0)) for p in L if isinstance(p, dict) and p.get('apres')]

def instants(texte, d, apres):
    """l'instant de début de chaque phrase du story-board : texte[i].t, sinon phrases.txt, sinon l'estimation (au débit de la
    voix de la vidéo, avec les pauses de pauses.json)"""
    P = lire_phrases(d) if apres else []
    par_s = PAR_SECONDE if apres or d is None else debit_avant(d)
    silences = [] if apres or d is None else pauses_avant(d)
    cumul, out, j = 0.0, [], 0
    for x in texte:
        ph = str(x.get('phrase') or '')
        t = x.get('t') if apres and isinstance(x.get('t'), (int, float)) else None
        if t is None and P:
            debut = norm(ph).split()[:3]
            for k in range(j, len(P)):
                # une ligne de phrases.txt peut ne tenir que deux mots (« Joseph DeAngelo, ») : on lit la suite avec
                suite = ' '.join(norm(P[m][1]) for m in range(k, min(k + 3, len(P)))).split()
                if debut and suite[:len(debut)] == debut: t, j = P[k][0], k + 1; break
        out.append(t if t is not None else cumul)
        cumul += len(ph) / par_s
        n = norm(ph)
        for k, (q, du) in enumerate(silences):
            if q and q in n: cumul += du; silences[k] = ('', 0)
    return out, cumul

def controler(v, d, duree=None, apres=False):
    """[{gravite, quoi, moment?}] ; apres = après le montage (bloquant), sinon avant la voix (à corriger)"""
    style = v.get('style') or 'dessin'
    if style in SANS or v.get('sans_voix'): return []
    texte = [x for x in v.get('texte') or [] if isinstance(x, dict)]
    if not texte: return []
    neuve = str(v.get('cree') or '') >= DATE or any('relance' in x for x in texte)
    g = ('bloquant' if apres else 'a_corriger') if neuve else 'a_regarder'
    P = []
    def faute(q, moment=None):
        p = {'gravite': g, 'quoi': 'relances : ' + q}
        if moment is not None: p['moment'] = f'{moment:.0f} s'
        P.append(p)
    T, estime = instants(texte, d, apres)
    duree = float(duree) if duree else estime
    R = [(T[i], i, x['relance']) for i, x in enumerate(texte) if isinstance(x.get('relance'), dict)]
    if not R and duree > 14:
        faute(f'aucune relance notée dans le story-board (texte[i].relance = {{"type", "neuf"}}) : il en faut une au moins toutes les {maximum(duree):.0f} s')
        return P
    dit = set()
    for i, x in enumerate(texte):
        r = x.get('relance') if isinstance(x.get('relance'), dict) else None
        ph = str(x.get('phrase') or '')
        if r is not None:
            if r.get('type') not in TYPES: faute(f'« {ph[:40]} » : type de relance inconnu ({r.get("type")}) ; un de : {", ".join(TYPES)}', T[i])
            neuf = str(r.get('neuf') or '').strip()
            if len(neuf.split()) < 3: faute(f'« {ph[:40]} » : dis dans « neuf » ce que le spectateur apprend ou se demande de neuf à cet instant', T[i])
            # la phrase de la relance (et la suivante, qui la finit souvent) doit dire au moins deux choses pas encore dites
            suite = ph + ' ' + (str(texte[i + 1].get('phrase') or '') if i + 1 < len(texte) else '')
            nouveaux = {racine(w) for w in mots_pleins(suite)} - dit
            if len(nouveaux) < 2: faute(f'« {ph[:50]} » n’apporte rien de neuf : elle redit ce que la vidéo a déjà dit', T[i])
        dit |= {racine(w) for w in mots_pleins(ph)}
    vus = []   # deux « neuf » aux mêmes mots pleins (trois quarts en commun ou plus) disent la même chose
    for t, i, r in R:
        n = {racine(w) for w in mots_pleins(str(r.get('neuf') or ''))}
        if n and any(len(n & m) / len(n | m) >= 0.75 for m in vus): faute('deux relances disent le même « neuf » : la seconde n’apporte rien', t)
        if n: vus.append(n)
    M = maximum(duree) - (0 if apres else MARGE)
    points = [0.0] + sorted(t for t, _, _ in R) + [duree]
    for a, b in zip(points, points[1:]):
        if b - a > M + 0.25: faute(f'{b - a:.0f} s sans relance, de {a:.0f} à {b:.0f} s (au plus {M:.0f} s{"" if apres else " avant la voix, pour qu’elle en ait au plus " + format(maximum(duree), ".0f") + " une fois lue"}) : une nouvelle question, un « sauf que… », un chiffre choc', a)
    if duree > 30 and not any(0.3 * duree <= t <= 0.7 * duree for t, _, _ in R):
        faute(f'au-delà de 30 s, il faut une vraie relance au milieu (entre {0.3 * duree:.0f} et {0.7 * duree:.0f} s)')
    if duree > 90:
        G = [0.0] + sorted(t for t, _, r in R if r.get('type') in GROS) + [duree]
        for a, b in zip(G, G[1:]):
            if b - a > 65: faute(f'plus d’une minute sans gros rebondissement (retournement, révélation), de {a:.0f} à {b:.0f} s', a)
    return P

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    import comptes
    c, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    base = comptes.dossier(c); v = json.loads(lire_texte(base / 'etat.json')).get('videos', {}).get(vid, {})
    d = base / 'videos' / vid; apres = (d / 'phrases.txt').exists()
    T, estime = instants([x for x in v.get('texte') or [] if isinstance(x, dict)], d, apres)
    for t, x in zip(T, [x for x in v.get('texte') or [] if isinstance(x, dict)]):
        if isinstance(x.get('relance'), dict): print(f"  {t:5.1f} s  {x['relance'].get('type')} : {x['relance'].get('neuf')}")
    P = controler(v, d, None, apres)
    print('✅ Relances en place' if not P else '⚠️ Relances à revoir')
    for p in P: print(f"  [{p['gravite']}] {p.get('moment', '')} {p['quoi']}")

if __name__ == '__main__':
    main()
