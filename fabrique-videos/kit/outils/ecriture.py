#!/usr/bin/env python3
"""Relit le texte d'une vidéo AVANT la voix : gratuit, sans IA, en une seconde. Corrige ce qu'il trouve avant de calculer
le prix de la voix (une fois la voix payée, changer un mot coûte une nouvelle voix).

  python3 outils/ecriture.py --compte <compte> --video <id>

Vérifie l'accroche (première phrase courte, aucune formule interdite, 5 accroches essayées), la longueur pour la durée
choisie (18 caractères lus par seconde), l'ouverture « Tu fais N/N ? » des quiz et des émojis, ce que demandent certains styles
(tu préfères, duel, astuce, peur, Et si), la fin (pas d'« abonne-toi », pas de fin annoncée), et que ni l'accroche ni
l'histoire ne reprennent une autre vidéo des comptes de cet ordinateur. Règles : recettes/ecriture.md.
Écrit <dossier>/ecriture.json = {ok, problemes: [{gravite, quoi}]}.
"""
import json, re, sys, difflib, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
from systeme import lire_texte

# 18 caractères lus par seconde : mesuré sur 8 vraies voix (eleven_v4, après prepare.py, pauses ajoutées retirées : 15 à 21)
PAR_SECONDE = 18
LONGUEUR = {'tres_courte': (270, 450), 'courte': (540, 810), 'moyenne': (810, 1350), 'longue': (1620, 2160),
            'min3': (2160, 3240), 'min4': (3240, 4320), 'min5': (4320, 5400)}   # 2.97 : jusqu'à 5 minutes
SANS_VOIX = ('echappe', 'course', 'illusion', 'decoupe')   # rien à lire : pas de relecture avant la voix
DANGER = re.compile(r"(?i)\b(eau de javel|javel|ammoniaque|chlore|soude caustique|prise [ée]lectrique|fuite de gaz|bouteille de gaz|"
                    r"vinaigre et (du )?bicarbonate dans une bouteille ferm[ée]e|m[ée]langer? (des|deux) produits)\b")
NOM_DUREE = {'tres_courte': '15 à 25 s', 'courte': '30 à 45 s', 'moyenne': '45 à 75 s', 'longue': '1 min 30 à 2 min',
             'min3': '2 à 3 min', 'min4': '3 à 4 min', 'min5': '4 à 5 min'}
INTERDIT_DEBUT = re.compile(r"(?i)^\W*(bonjour|bonsoir|salut|hello|coucou|bienvenue|aujourd'?hui|dans cette vid[ée]o|"
                            r"le saviez-vous|saviez-vous|savais-tu|tu savais|attends? la fin|reste jusqu'à la fin|abonne)")
APPEL = re.compile(r"(?i)\b(abonne[- ]?toi|abonnez|like|liker|partage[sz]? (la|cette)|clique|lien en bio|active la cloche)\b")
FIN_ANNONCEE = re.compile(r"(?i)^\W*(pour finir|en conclusion|pour conclure|voil[àa]|et c'est tout|fin de l'histoire)\b")
# Les règles propres à certaines thématiques (recettes/categories.md, « Règles par catégorie ») : ce qui se voit dans le texte.
# Une phrase qui conseille (santé, argent, psychologie) ou qui glorifie la violence est « bloquante » avant la voix.
CONSEIL_SANTE = re.compile(r"(?i)\b(consulte[sz]?|prends? (un|des|ce) (m[ée]dicament|compl[ée]ment)|soigne[sz]?[- ]toi|gu[ée]ri[rs]|"
                           r"diagnostic|tu (es|souffres) (peut-[êe]tre )?(d[ée]pressi\w*|malade|atteinte?)|tu devrais (manger|arr[êe]ter|prendre|faire un r[ée]gime)|"
                           r"rem[èe]de (miracle|naturel)|traitement contre)\b")
CONSEIL_ARGENT = re.compile(r"(?i)\b(investis|investissez|(tu dois|il faut|tu devrais) investir|place[sz]? ton argent|ach[èe]te[sz]? (des|ces|cette) (actions?|cryptos?|bitcoins?)|"
                            r"rendement garanti|tu vas gagner|deviens? riche|gagner? de l'argent (facilement|vite|sans effort)|argent facile)\b")
GLOIRE = re.compile(r"(?i)\b(massacr[ée]s? (avec joie|pour rire)|bain de sang|gloire (de|à) la guerre|la guerre c'est (beau|cool|g[ée]nial)|"
                    r"[ée]ventr[ée]|d[ée]capit[ée]s? (en direct|un par un)|sang (giclait|partout)|corps d[ée]chiquet[ée]s?)\b")
# 2.98, « Affaires criminelles » : le crime se dit en une phrase sobre, jamais comment ; jamais un criminel en héros
MORBIDE = re.compile(r"(?i)\b(d[ée]membr\w*|d[ée]coup[ée]e?s? en morceaux|mutil[ée]\w*|[ée]gorg[ée]\w*|tortur[ée]e?s? pendant|"
                     r"poignard[ée]e?s? \d+ fois|cadavres? (d[ée]compos|en morceaux)|bain de sang|sang (giclait|partout)|"
                     r"(le|un) (g[ée]nie|h[ée]ros|ma[îi]tre) du crime|(le|les) (pire|plus grand)s? (tueur|meurtrier|criminel)s?)\b")
def regles_sujet(categorie, tout):
    """Les problèmes de texte liés à la thématique de la vidéo (vide si elle n'en a pas)."""
    P = []
    if categorie in ('corps', 'psycho', 'couple', 'compagnie', 'cuisine', 'plantes', 'mode') and CONSEIL_SANTE.search(tout):
        m = CONSEIL_SANTE.search(tout).group(0)
        P.append({'gravite': 'bloquant', 'quoi': f'thématique « {categorie} » : jamais de conseil de santé, médical ou psychologique, ni de diagnostic (« {m} ») ; garde la curiosité, enlève le conseil'})
    if categorie == 'argent' and CONSEIL_ARGENT.search(tout):
        m = CONSEIL_ARGENT.search(tout).group(0)
        P.append({'gravite': 'bloquant', 'quoi': f'thématique « argent » : jamais de conseil pour investir ni de promesse de gain (« {m} ») ; raconte des faits et des histoires'})
    if categorie == 'crimes' and MORBIDE.search(tout):
        m = MORBIDE.search(tout).group(0)
        P.append({'gravite': 'bloquant', 'quoi': f'thématique « Affaires criminelles » : jamais de détail morbide ni de criminel présenté en héros (« {m} ») ; dis le crime en une phrase sobre, raconte l’enquête'})
    if categorie in ('batailles', 'histoire', 'moyenage', 'antiquite') and GLOIRE.search(tout):
        m = GLOIRE.search(tout).group(0)
        P.append({'gravite': 'bloquant', 'quoi': f'raconte sans glorifier la violence et sans rien de sanglant (« {m} ») : les ruses, les retournements, les conséquences'})
    return P

NOMBRES = r"(\d+|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)"
DEFI = re.compile(rf"(?i)\b{NOMBRES}\s*(sur|/)\s*{NOMBRES}\b")

def phrases(t):
    t = re.sub(r'\[[^\]]*\]', ' ', t)
    return [p.strip() for p in re.split(r'(?<=[.!?…])\s+|\n+', t) if re.search(r'\w', p)]
def mots(p): return re.findall(r"[\wÀ-ÿœ'’-]+", p)
def norm(p): return ' '.join(w.lower().replace('’', "'") for w in mots(p))

def autres_textes(base_compte, vid):
    """Les textes des autres vidéos de tous les comptes de cet ordinateur : (compte, id, texte)."""
    for f in (comptes.D / 'comptes').glob('*/videos/*/texte.txt'):
        c, v = f.parent.parent.parent.name, f.parent.name
        if c == base_compte and v == vid: continue
        try: yield c, v, lire_texte(f)
        except Exception: pass

def nb_sources(f):
    """Le nombre de sources écrites dans « faits » (une liste, ou un texte où elles sont séparées par ; , « et » ou des retours)."""
    if isinstance(f, list): return len([x for x in f if str(x).strip()])
    return len([x for x in re.split(r'[;\n•|]|,\s|\s\+\s|\set\s', str(f or '')) if re.search(r'\w{3}', x)])

def sms_lue(compte, d):
    """une conversation SMS lue : une voix par personnage (au moins deux, toutes différentes), du même genre que lui"""
    P = []
    try: D = json.loads(lire_texte(d / 'dialogue.json'))
    except Exception: return [{'gravite': 'bloquant', 'quoi': 'conversation lue sans dialogue.json : une réplique par message, avec son personnage et sa voix (CLAUDE.md, « Les conversations SMS »)'}]
    try: Pe = {x['nom']: x for x in json.loads(lire_texte(d / 'personnages.json'))}
    except Exception: Pe = {}
    if not Pe: P.append({'gravite': 'bloquant', 'quoi': 'personnages.json manque : chaque personnage, son genre, son âge, son caractère et sa voix'})
    voix_de = {}
    for x in D:
        n = x.get('personnage')
        if not n: P.append({'gravite': 'bloquant', 'quoi': f'une réplique sans personnage dans dialogue.json (« {str(x.get("texte", ""))[:40]} »)'}); break
        if voix_de.setdefault(n, x.get('voix')) != x.get('voix'): P.append({'gravite': 'bloquant', 'quoi': f'« {n} » change de voix en cours de conversation'})
    if len(set(voix_de)) < 2: P.append({'gravite': 'bloquant', 'quoi': 'une conversation lue a au moins deux personnages, chacun avec sa voix'})
    if len(set(voix_de.values())) < len(voix_de): P.append({'gravite': 'bloquant', 'quoi': 'deux personnages ont la même voix : une voix différente par personnage'})
    for n, vx in voix_de.items():
        g = (Pe.get(n) or {}).get('genre')
        try: gv = json.loads(lire_texte(comptes.dossier(compte) / 'voix' / str(vx) / 'voix.json')).get('genre')
        except Exception: gv = None
        if g and gv and g != gv: P.append({'gravite': 'bloquant', 'quoi': f'« {n} » est {"un homme" if g == "homme" else "une femme"}, mais sa voix est une voix {"d’homme" if gv == "homme" else "de femme"}'})
    return P


def controler(compte, vid, P=None, apres_voix=False):
    P = [] if P is None else P
    base = comptes.dossier(compte); e = json.loads(lire_texte(base / 'etat.json')); v = e.get('videos', {}).get(vid, {})
    d = base / 'videos' / vid
    t = lire_texte(d / 'texte.txt') if (d / 'texte.txt').exists() else '\n'.join(x.get('phrase', '') for x in v.get('texte') or [])
    F = phrases(t)
    style, duree = v.get('style') or 'dessin', v.get('duree') or e.get('duree_videos') or 'courte'
    if style in SANS_VOIX: return P   # echappe, course, illusion, decoupe : aucune voix, la recette du style dit quoi vérifier
    if not F: P.append({'gravite': 'bloquant', 'quoi': 'pas de texte à relire (texte.txt vide)'}); return P
    # 1. l'accroche
    p1 = F[0]; n = len(mots(p1))
    if INTERDIT_DEBUT.search(p1): P.append({'gravite': 'bloquant', 'quoi': f'l’accroche commence par une formule interdite : « {p1[:60]} » (recettes/ecriture.md, partie 1)'})
    if n > 14: P.append({'gravite': 'a_corriger', 'quoi': f'la première phrase fait {n} mots : 6 à 12 pour accrocher en 2 secondes'})
    if n < 3: P.append({'gravite': 'a_regarder', 'quoi': 'la première phrase est très courte : vérifie qu’elle dit déjà l’étonnant'})
    acc = d / 'accroches.txt'
    if not apres_voix and (not acc.exists() or len([l for l in lire_texte(acc).splitlines() if l.strip()]) < 3):
        P.append({'gravite': 'a_corriger', 'quoi': 'écris 5 accroches différentes dans accroches.txt et garde la meilleure'})
    # 2. la longueur pour la durée choisie (texte_joue.txt sans les indications de jeu)
    j = d / 'texte_joue.txt'
    if j.exists() and duree in LONGUEUR and not (d / 'dialogue.json').exists():
        nc = len(re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', '', lire_texte(j))).strip()); a, b = LONGUEUR[duree]
        try: silence = sum(float(p.get('duree', 0)) for p in json.loads(lire_texte(d / 'pauses.json'))) if (d / 'pauses.json').exists() else 0
        except Exception: silence = 0
        a, b = max(100, int(a - PAR_SECONDE * silence)), max(200, int(b - PAR_SECONDE * silence))   # les pauses comptent dans la durée
        if nc < a * 0.85 or nc > b * 1.15:
            P.append({'gravite': 'a_corriger', 'quoi': f'{nc} caractères à lire : pour {NOM_DUREE[duree]}, vise {a} à {b}'})
    # 3. l'ouverture des quiz (et des devinettes en émojis)
    if style in ('quiz', 'vraifaux', 'emojis') and not DEFI.search(' '.join(F[:2])):
        P.append({'gravite': 'a_corriger', 'quoi': 'le quiz ne s’ouvre pas sur le défi « Tu fais N sur N ? » dans la première phrase'})
    # 3 bis. ce que demande chaque style (recettes/styles/<style>.md)
    tout = ' '.join(F)
    if style == 'preferes':
        if not re.search(r'(?i)\bou\b', ' '.join(F[:2])):
            P.append({'gravite': 'a_corriger', 'quoi': 'le premier dilemme (« … ou … ? ») doit être dit dès la première phrase'})
        if re.search(r'\d+\s*(%|pour ?cent)', t):
            P.append({'gravite': 'bloquant', 'quoi': 'un pourcentage de votes : personne ne sait ce que les gens choisissent, retire-le'})
    if style == 'sms' and not v.get('sans_voix'): P += sms_lue(compte, d)
    if style == 'duel' and nb_sources(v.get('faits')) < 2:
        P.append({'gravite': 'a_corriger', 'quoi': 'un duel affiche des chiffres : écris au moins deux sources dans « faits » (recettes/styles/duel.md)'})
    if style == 'astuce':
        if not re.search(r"(?i)\bpourquoi\b|\bparce que?\b|\bgr[aâ]ce [àa]\b|\bc[’']est\b.*\bqui\b", tout):
            P.append({'gravite': 'a_regarder', 'quoi': 'astuce : dis pourquoi elle marche (c’est ce qui la rend crédible)'})
        if DANGER.search(tout):
            P.append({'gravite': 'a_corriger', 'quoi': 'astuce : sujet à risque (produit ménager, électricité, gaz) : vérifie qu’elle est sans danger, sinon change d’astuce'})
    if style == 'peur':
        if re.search(r'(?i)\b(fant[ôo]mes?|esprits?|maudite?s?|mal[ée]dictions?|hant[ée]e?s?)\b', tout) and not re.search(r"(?i)l[ée]gende|r[ée]cits|on raconte|selon|para[iî]t-il", tout):
            P.append({'gravite': 'a_corriger', 'quoi': 'peur : un fait surnaturel est raconté comme vrai ; écris « d’après la légende » ou « d’après les récits »'})
        if re.match(r'(?i)^\W*(en|le|la|au)?\s*(\d{1,2}(er)?\s+)?((janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+)?\d{4}\b', p1):
            P.append({'gravite': 'a_corriger', 'quoi': 'peur : l’accroche commence par une date ; mets le plus inquiétant d’abord'})
    P.extend(regles_sujet(v.get('categorie'), tout))
    if style == 'etsi' and not re.search(r'(?i)^\W*et si\b', p1):
        P.append({'gravite': 'a_regarder', 'quoi': 'Et si… : la première phrase pose la question (« Et si… ? »)'})
    # 4. la fin (une partie de série qui n'est pas la dernière : suspense, puis « Abonne-toi pour voir la partie N »)
    se = v.get('serie') or {}
    suite = isinstance(se.get('partie'), int) and isinstance(se.get('total'), int) and se['total'] > 1 and se['partie'] < se['total']
    if suite and style == 'miniserie': pass   # la mini-série coupe net : « Abonne-toi » est écrit sur sa carte « À suivre… », jamais dit
    elif suite:
        if not any(re.search(r'(?i)abonn', p) for p in F[-2:]):
            P.append({'gravite': 'a_corriger', 'quoi': f"partie {se['partie']}/{se['total']} : finis sur le suspense, puis « Abonne-toi pour voir la partie {se['partie'] + 1} » (recettes/series.md)"})
    else:
        for p in F[-2:]:
            if APPEL.search(p): P.append({'gravite': 'a_corriger', 'quoi': f'la fin demande de s’abonner ou de liker : « {p[:60]} » (on coupe sur la chute)'}); break
    for p in F[-2:]:
        if FIN_ANNONCEE.search(p): P.append({'gravite': 'a_regarder', 'quoi': f'la fin s’annonce (« {p[:30]} ») : le spectateur part dès qu’il la sent'}); break
    # 5. une autre vidéo de cet ordinateur : même accroche ou même histoire
    n1, M = norm(p1), set(norm(t).split())
    meme_serie = {i for i, x in e.get('videos', {}).items() if se.get('id') and (x.get('serie') or {}).get('id') == se.get('id')}
    for c, ov, ot in autres_textes(compte, vid):
        if c == compte and ov in meme_serie: continue   # les parties d'une même série se ressemblent forcément un peu
        of = phrases(ot)
        if of and difflib.SequenceMatcher(None, n1, norm(of[0])).ratio() > 0.7:
            P.append({'gravite': 'a_corriger', 'quoi': f'l’accroche ressemble à celle de « {ov} » (compte {c}) : trouve-en une autre'})
        O = set(norm(ot).split())
        if len(M) > 20 and len(O) > 20 and len(M & O) / len(M | O) > 0.45:
            P.append({'gravite': 'a_corriger', 'quoi': f'cette histoire ressemble beaucoup à « {ov} » (compte {c}) : les plateformes n’aiment pas les doublons'})
    return P

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    c, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    P = controler(c, vid)
    r = {'ok': not any(p['gravite'] in ('bloquant', 'a_corriger') for p in P), 'problemes': P}
    (comptes.dossier(c) / 'videos' / vid / 'ecriture.json').write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')
    sans = json.loads(lire_texte(comptes.dossier(c) / 'etat.json')).get('videos', {}).get(vid, {}).get('sans_voix')
    print(('✅ Le texte est prêt' + ('' if sans else ' pour la voix')) if r['ok'] else ('⚠️ À corriger' + ('' if sans else ' avant la voix')))
    for p in P: print(f"  [{p['gravite']}] {p['quoi']}")

if __name__ == '__main__': main()
