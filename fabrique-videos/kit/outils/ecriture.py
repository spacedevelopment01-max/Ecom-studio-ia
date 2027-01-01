#!/usr/bin/env python3
"""Relit le texte d'une vidéo AVANT la voix : gratuit, sans IA, en une seconde. Corrige ce qu'il trouve avant de calculer
le prix de la voix (une fois la voix payée, changer un mot coûte une nouvelle voix).

  python3 outils/ecriture.py --compte <compte> --video <id>

Vérifie l'accroche (recettes/accroche.md : première phrase courte, aucune formule usée, ni date d'abord, ni chiffre inventé sur les
gens ; le texte commence par une des accroches notées 8 ou plus par le juge, outils/juge_accroches.py), la longueur pour la durée
choisie (18 caractères lus par seconde), l'ouverture des jeux, ce que demandent certains styles
(tu préfères, duel, astuce, peur, Et si), la fin (pas d'« abonne-toi », pas de fin annoncée), et que ni l'accroche ni
l'histoire ne reprennent une autre vidéo des comptes de cet ordinateur. Règles : recettes/ecriture.md.
Écrit <dossier>/ecriture.json = {ok, problemes: [{gravite, quoi}]}.
"""
import unicodedata, json, re, sys, difflib, pathlib, collections
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
import juge_accroches as JA
import calque as CQ
import relances as RL
import juge_clarte as JC
import rythme as RY
import decortiquer as DC
DATE_DECORTIQUE = '2026-12-10'   # les vidéos écrites depuis la règle « Décortiquer les 5 meilleures »
from systeme import lire_texte, langue

# 18 caractères lus par seconde : mesuré sur 8 vraies voix (eleven_v4, après prepare.py, pauses ajoutées retirées : 15 à 21)
PAR_SECONDE = 18
LONGUEUR = {'tres_courte': (270, 450), 'courte': (360, 630), 'moyenne': (810, 1350), 'longue': (1620, 2160),
            'min3': (2160, 3240), 'min4': (3240, 4320), 'min5': (4320, 5400)}   # 2.97 : jusqu'à 5 minutes
# 3.25 : les durées que le contrôle de la vidéo montée accepte (outils/verifier.py, DUREES, la même table). Avant, un texte
# accepté ici (jusqu'à 15 % de plus que la longueur visée) pouvait donner, une fois lu et avec sa fin de 1,5 à 2,5 s, une
# vidéo trop longue pour le contrôle, qui ne se corrigeait plus qu'avec une nouvelle voix. Le texte doit maintenant tenir
# dans ces bornes, fin comprise, avec une seconde de marge.
DUREES_CONTROLE = {'tres_courte': (12, 30), 'courte': (17, 40), 'moyenne': (40, 82), 'longue': (80, 185),
                   'min3': (110, 190), 'min4': (170, 250), 'min5': (230, 310)}
FIN_ET_MARGE = (1.5, 2.5 + 1.0)   # la fin après le dernier mot (outils/rendu.py), plus une seconde de marge en haut
SANS_VOIX = ('echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels', 'combat')   # rien à lire : pas de relecture avant la voix
DANGER = re.compile(r"(?i)\b(eau de javel|javel|ammoniaque|chlore|soude caustique|prise [ée]lectrique|fuite de gaz|bouteille de gaz|"
                    r"vinaigre et (du )?bicarbonate dans une bouteille ferm[ée]e|m[ée]langer? (des|deux) produits)\b")
NOM_DUREE = {'tres_courte': '15 à 25 s', 'courte': '20 à 35 s', 'moyenne': '45 à 75 s', 'longue': '1 min 30 à 2 min',
             'min3': '2 à 3 min', 'min4': '3 à 4 min', 'min5': '4 à 5 min'}
INTERDIT_DEBUT = re.compile(r"(?i)^\W*(bonjour|bonsoir|salut|hello|coucou|bienvenue|aujourd'?hui|dans cette vid[ée]o|"
                            r"le saviez-vous|saviez-vous|savais-tu|tu savais|attends? la fin|reste jusqu'à la fin|abonne|voici|voilà)")
# 3.12, recettes/accroche.md point 5 : les formules usées, partout dans les deux premières phrases
CLICHES = re.compile(r"(?i)\b(tu ne vas (jamais |pas )croire|tu vas halluciner|regarde (bien|jusqu'au bout)|reste jusqu'au bout|"
                     r"personne ne (te )?parle (de|jamais)|ce qu'on ne t'a jamais dit|incroyable mais vrai|c'est (fou|dingue)|"
                     r"l'histoire (incroyable |vraie )?de)\b")
IL_ETAIT = re.compile(r"(?i)^\W*il [ée]tait une fois\b")
MOIS = r"(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)"
DATE_DEBUT = re.compile(rf"(?i)^\W*((en|le|la|au|dans les|vers)\s+)?(\d{{1,2}}(er)?\s+)?({MOIS}\s+)?(1\d{{3}}|20\d{{2}}|ann[ée]es \d0)\b(?!\s?\d)")
VAGUE = re.compile(r"(?i)\b(myst[ée]rieu\w*|[ée]trange\w*|incroyable\w*|terrifiant\w*|fou|folle|dingue|hallucinant\w*|insolite\w*|bizarre\w*)\b")
# un chiffre, un pourcentage ou un « presque personne » sur les spectateurs : seulement s'il vient d'une vraie enquête (faits)
STAT_PUBLIC = re.compile(r"(?i)(\d+(,\d+)?\s*(%|pour ?cent)|presque personne|la plupart des gens|personne ne (trouve|r[ée]ussit|y arrive|a (tout|toutes))|"
                         r"(une?|1) (personne|fran[çc]ais\w*|gens) sur \d+)")
NOMBRE_MOT = re.compile(r"(?i)^(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|vingt|trente|cent|cents|mille|million\w*|milliard\w*)$")
APPEL = re.compile(r"(?i)\b(abonne[- ]?toi|abonnez|like|liker|partage[sz]? (la|cette)|clique|lien en bio|active la cloche)\b")
APPEL_AUTRE = re.compile(r"(?i)\b(subscribe|follow me|hit like|suscr[íi]be\w*|inscreve\w*|inscreva\w*|abonnier\w*|iscrivit\w*)\b")   # 3.33 : dans les autres langues (« like » y est un mot de tous les jours)
FIN_ANNONCEE = re.compile(r"(?i)^\W*(pour finir|en conclusion|pour conclure|voil[àa]|et c'est tout|fin de l'histoire)\b")
# Les règles propres à certaines thématiques (recettes/categories.md, « Les règles, sujet par sujet ») : ce qui se voit dans le texte.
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
# 3.17, les grandes affaires : aucun détail sexuel ; une affaire pas jugée suit la présomption d'innocence (article 9-1 du
# Code civil) : une phrase qui dit la culpabilité sans « soupçonné », « selon l'enquête »… est refusée.
SEXUEL = re.compile(r"(?i)\b(sodomi\w*|fellations?|masturb\w*|p[ée]n[ée]tr[ée]e?s?|parties intimes|organes? g[ée]nitaux|"
                    r"attouchements? (sur|de) (son|sa|ses|leurs?) (corps|sexe)|nue?s? devant (lui|eux|elle)|actes? sexuels? (sur|avec))\b")
CULPABLE = re.compile(r"(?i)\b((il|elle|ils|elles) (a|ont|avait|avaient) (tu[ée]|assassin[ée]|viol[ée]|enlev[ée]|s[ée]questr[ée]|abus[ée])\w*|"
                      r"(le|la|un|une|ce|cet|cette) (tueu(r|se)|meurtri[eè]re?|assassin|violeur|p[ée]dophile|pr[ée]dateur|criminel(le)?)|"
                      r"(est|[ée]tait|reste) (le |la )?coupable)\b")
PRUDENT = re.compile(r"(?i)\b(soup[çc]onn\w*|pr[ée]sum\w*|selon|d['’]apr[eè]s|accus\w*|mis(e)? en (cause|examen)|aurai(t|ent)|"
                     r"jamais (été )?jug\w*|pas (été )?jug\w*|condamn\w*|reconnu\w* coupable|enqu[êe]teurs? (pensent|croient|cherchent))\b")
def regles_sujet(categorie, tout, affaire=None):
    """Les problèmes de texte liés à la thématique de la vidéo (vide si elle n'en a pas). `affaire` = {"jugee": vrai ou faux,
    "decision": "…"} pour une affaire criminelle."""
    P = []
    if categorie == 'crimes':
        if SEXUEL.search(tout):
            P.append({'gravite': 'bloquant', 'quoi': f'thématique « Affaires criminelles » : aucun détail sexuel (« {SEXUEL.search(tout).group(0)} ») ; dis le fait sobrement, une fois (« des enfants ont été enlevés et abusés »), jamais comment'})
        if not isinstance(affaire, dict) or 'jugee' not in affaire:
            P.append({'gravite': 'a_corriger', 'quoi': 'thématique « Affaires criminelles » : écris dans la vidéo « affaire » = {"jugee": true ou false, "decision": "la décision de justice ou ce que l’enquête a établi"} (une affaire pas jugée suit la présomption d’innocence)'})
        elif affaire.get('jugee') is False:
            for f in phrases(tout):
                m = CULPABLE.search(f)
                if m and not PRUDENT.search(f):
                    P.append({'gravite': 'bloquant', 'quoi': f'affaire pas jugée : présomption d’innocence ; « {f[:90]} » présente quelqu’un comme coupable (« {m.group(0)} ») : écris « soupçonné de », « mis en cause », « selon l’enquête » ou « selon la presse »'})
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


def ressemble(a, b): return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()

def concret(p):
    """un chiffre, un nombre écrit, ou un nom propre (une majuscule ailleurs qu'en tête de phrase)"""
    M = mots(p)
    return bool(re.search(r'\d', p)) or any(NOMBRE_MOT.match(w) for w in M) or any(w[:1].isupper() for w in M[1:])

def juge_haut(v):
    """l'accroche choisie a été notée 9 ou plus par le juge : il a déjà vu qu'elle porte un élément concret (essai « Peur »)"""
    try:
        A = v.get('accroches') or []
        return float(A[int(v.get('accroche_choisie') or 0)].get('note') or 0) >= 9
    except Exception: return False

def idee_du_client(v, A, i, note):
    """3.25 : l'accroche vient d'une idée écrite par le client (« Ton idée d'accroche », demande polir_accroche) : c'est son choix,
    elle peut ouvrir la vidéo sous 8, mais jamais à 0 (pas claire, pas vraie, ou rien ressenti : recettes/accroche.md, « L'idée du client »)"""
    return bool(v.get('idee_accroche')) and 0 <= i < len(A) and isinstance(A[i], dict) and A[i].get('client') is True and note > 0

def accroche_en_deux(d, p):
    """l'accroche déjà jugée contient elle-même cette deuxième phrase (un jeu écrit avant la 3.33, ou l'idée du client) : elle reste"""
    try: return any(isinstance(x, dict) and norm(p) in norm(x.get('texte', '')) for x in JA.lire_accroches(d)[1] or [])
    except Exception: return False

def ouverture_du_client(v, d, F):
    """3.33 : le texte s'ouvre sur l'idée d'accroche du client (la meilleure de ses 5 versions, notée au-dessus de 0). Sa forme lui
    appartient : ce qui en est dit devient une remarque. Avant, « Savais-tu que… » écrit par lui était « interdit » et bloquait sa vidéo."""
    if not v.get('idee_accroche') or not F: return False
    try:
        A, j = JA.lire_accroches(d)[1], JA.jugement_valable(d)[0]; notes = {x.get('n'): x for x in (j or {}).get('notes') or []}
        r, i = max((max(ressemble(' '.join(F[:n]), x.get('texte', '')) for n in (1, 2, 3)), k) for k, x in enumerate(A))
        return r >= 0.85 and idee_du_client(v, A, i, (notes.get(i) or {}).get('note', 0))
    except Exception: return False

def veut_abonnement(compte):
    """3.33 : les goûts du client demandent de finir sur « Abonne-toi » (ou un « like ») : c'est lui qui décide"""
    for f in (comptes.D / 'gouts.md', comptes.dossier(compte) / 'gouts.md'):
        try: L = lire_texte(f).splitlines()
        except Exception: continue
        if any(re.search(r'(?i)\babonn|\blik', l) and not re.search(r"(?i)\b(pas|jamais|sans|aucun\w*|ni|arr[êe]te\w*|[ée]vite\w*|retire\w*|enl[èe]ve\w*|plus de|stop)\b", l) for l in L): return True
    return False

def accroche(compte, v, d, F, style, apres_voix):
    """3.12 : l'accroche des 3 premières secondes (recettes/accroche.md). Avant la voix, le texte doit commencer par une accroche
    jugée 8 ou plus par le juge (outils/juge_accroches.py) ; après, ce ne sont plus que des remarques."""
    P = []
    p1, deux = F[0], ' '.join(F[:2]); forme = 'a_regarder' if ouverture_du_client(v, d, F) else 'a_corriger'
    if DATE_DEBUT.search(p1): P.append({'gravite': forme, 'quoi': f'l’accroche commence par une date ou une époque (« {p1[:40]} ») : le plus étonnant d’abord, la date ensuite, à l’écran'})
    if IL_ETAIT.search(p1) and v.get('categorie') != 'contes': P.append({'gravite': forme, 'quoi': '« Il était une fois » est une mise en place : commence par la pépite'})
    m = CLICHES.search(deux)
    if m: P.append({'gravite': forme, 'quoi': f'formule usée au début (« {m.group(0)} ») : le spectateur l’a entendue mille fois (recettes/accroche.md, point 5)'})
    if VAGUE.search(p1) and not concret(p1):
        P.append({'gravite': forme, 'quoi': f'l’accroche dit « {VAGUE.search(p1).group(0)} » sans rien de concret (un nom, un chiffre, un lieu, un objet) : le fait doit faire le travail, pas l’adjectif'})
    elif not concret(p1) and style not in ('preferes', 'sms', 'miniserie') and not juge_haut(v):
        P.append({'gravite': 'a_regarder', 'quoi': 'l’accroche n’a ni chiffre ni nom : vérifie qu’elle porte un élément concret'})
    s = STAT_PUBLIC.search(re.sub(r"(?i)\d+(,\d+)?\s*(%|pour ?cent) de chances?", '', deux))   # la vraie chance au hasard d'un jeu est permise (verifier.py la recalcule)
    if s:
        faits = json.dumps(v.get('faits') or [], ensure_ascii=False).lower()
        nombre = re.search(r'\d+(,\d+)?', s.group(0))
        source = re.search(r'sondage|enqu[êe]te|[ée]tude|survey|poll', faits) and (not nombre or nombre.group(0) in faits)
        if not source: P.append({'gravite': 'bloquant', 'quoi': f'« {s.group(0)} » au début : un chiffre ou un « presque personne » sur les gens n’est permis qu’avec une vraie enquête publiée, rangée dans faits avec sa source (recettes/accroche.md, point 2)'})
    if apres_voix: return P
    pep, A, err = JA.lire_accroches(d)
    if err: return P + [{'gravite': 'bloquant', 'quoi': err}]
    P += [{'gravite': 'a_corriger', 'quoi': 'accroches : ' + q} for q in JA.problemes_liste(pep, A, style, JA.lire_fin(d) if str(v.get('cree') or '') >= '2026-12-12' else None)]   # 3.20 : la fin s'écrit avant l'accroche
    j, err = JA.jugement_valable(d)
    if err: return P + [{'gravite': 'bloquant', 'quoi': err}]
    notes = {x.get('n'): x for x in j.get('notes') or []}
    # une accroche peut avoir « … » au milieu (« Mon nom veut dire grenouille… et pourtant, je suis une fleur ! ») : le texte
    # la reprend sur une, deux ou trois phrases découpées
    r, i = max((max(ressemble(' '.join(F[:n]), x.get('texte', '')) for n in (1, 2, 3)), k) for k, x in enumerate(A))
    note = (notes.get(i) or {}).get('note', 0)
    if r < 0.85: P.append({'gravite': 'bloquant', 'quoi': f'la première phrase du texte (« {p1[:60]} ») n’est aucune des accroches jugées : elle doit reprendre mot pour mot une accroche notée {JA.NOTE_MIN} ou plus'})
    elif note < JA.NOTE_MIN and not idee_du_client(v, A, i, note): P.append({'gravite': 'bloquant', 'quoi': f'l’accroche du texte est notée {note}/10 par le juge : seules celles notées {JA.NOTE_MIN} ou plus peuvent servir ({(notes.get(i) or {}).get("defaut", "")})'})
    # 3.17 (essai « napoleon-assiette ») : un verrou peut tenir en deux phrases (« Une usine de quoi ? C'est le numéro un… »)
    elif len(F) > 1 and A[i].get('verrou') and max(ressemble(F[1], A[i]['verrou']), ressemble(' '.join(F[1:3]), A[i]['verrou'])) < 0.6:
        P.append({'gravite': 'a_regarder', 'quoi': 'la deuxième phrase n’est pas le verrou de l’accroche choisie : vérifie qu’elle donne une deuxième raison de rester'})
    for k, x in enumerate(v.get('accroches') or []):
        t = str((x or {}).get('texte') or '')
        if not t: continue
        r2, i2 = max((ressemble(t, y.get('texte', '')), n) for n, y in enumerate(A))
        n2 = (notes.get(i2) or {}).get('note', 0)
        if r2 < 0.85 or (n2 < JA.NOTE_MIN and not idee_du_client(v, A, i2, n2)):
            P.append({'gravite': 'a_corriger', 'quoi': f'l’accroche montrée n° {k + 1} (« {t[:50]} ») n’est pas une accroche notée {JA.NOTE_MIN} ou plus par le juge'})
    return P

# 3.15 : un texte écrit comme on parle (« On change de pays. On change de pays. On change de pays. » : on dirait un robot).
JEUX = ('quiz', 'vraifaux', 'emojis', 'intrus', 'preferes')   # un jeu peut avoir un refrain voulu (« Vrai ou faux ? »)
# 3.24 (règle du propriétaire) : « De chaque pays » a sa construction fixée par sa recette (un pays après l'autre, ce qu'on y
# trouve, aucun récit) : ni Shorts décortiqués, ni calque ; le sujet garde sa preuve dans la carte de la demande
SANS_CALQUE = ('chaquepays',)
LISTES = ('chaquepays', 'top', 'chiffres', 'cheztoi')         # dans une liste, l'élément suivant est la relance : la caméra fait la transition
LIAISON = re.compile(r"(?i)^\W*(et\s+)?(on\s+change\s+de\s+pays|on\s+(file|part|s[’']envole|passe|continue|traverse|repart|met\s+le\s+cap)\b|"
                     r"direction\b|cap\s+sur\b|passons\b|place\s+[àa]\b|au\s+tour\s+de\b|et\s+maintenant\b|maintenant,?\s+direction\b|"
                     r"pays\s+suivant|prochaine?\s+(escale|[ée]tape|destination|arr[eê]t)|suivant\s*!?$)")
TELEGRAPHE = re.compile(r"^[^:]{2,60}:\s*(en\s+)?\d{2,4}\s*\.?$")   # « En Suisse, Bâle : 1978. »
# 3.18 (règle du propriétaire : « pourquoi juste "Les médecins :" ? je préférais "les médecins disent que" ; j'ai demandé que ce soit
# expliqué correctement, pas juste avec un mot posé comme ça ») : un mot ou deux posés devant deux points, sans verbe (« Les médecins :
# c'est le sang trop chaud », « Strasbourg, été 1518 : … », « Du coup, demi-tour : musique interdite ») est une étiquette, pas une phrase
# qu'on dit à quelqu'un. Restent permises les formules qu'on dit vraiment à voix haute (« Moralité : … », « Le pire : … »).
# un de ces mots dans ce qui précède les deux points : une formule qu'on dit vraiment (« Le détail fou : », « Une piste sérieuse : »,
# « Le piège : », « Étape deux : »)
ETIQUETTE_LIBRE = set('moralite resultat verdict bilan bref attention spoiler imagine detail preuve pire mieux fou dingue drole '
                      'probleme souci truc secret reponse suite raison astuce verite chute question hic pompon piege piste regle '
                      'hypothese idee etape manche partie niveau un deux trois quatre cinq six sept huit neuf dix'.split())
VERBE_ETIQUETTE = re.compile(r"(?i)\b(ai|as|avons|avez|est|sont|[ée]tait|[ée]taient|voici|voil[aà]|c[’']est|a|ont|avait|fait|dit|disent|disait|"
                             r"explique|expliquent|sais|savais|regarde|[ée]coute|retiens|devine|pense|pensent|crois|croient|trouve|"
                             r"trouvent|annonce|annoncent|r[ée]pond|r[ée]pondent|d[ée]cide|d[ée]cident)\b")

def etiquette(p):
    """vrai si la phrase commence par un mot ou deux posés devant deux points, sans verbe"""
    if ':' not in p: return False
    av = p.split(':', 1)[0].strip()
    m = [w for w in mots(av)]
    if not m or len(m) > 4 or VERBE_ETIQUETTE.search(av): return False
    cle = unicodedata.normalize('NFKD', ' '.join(m).lower().replace('’', ' ').replace("'", ' '))
    cle = ''.join(c for c in cle if not unicodedata.combining(c))
    return not (set(cle.split()) & ETIQUETTE_LIBRE or re.search(r'\d', cle) and len(m) <= 2)

HISTOIRE = re.compile(r"(?i)\b(1[0-9]{3}|20[0-9]{2})\b|\bdepuis\b|\bsi[eè]cles?\b|\bhivers\b|\bans\s+d[’']histoire\b|"
                      r"\b(invent[ée]e?s?|cr[ée]{2}e?s?|n[ée]e?s?)\s+(en|par|au|à|il\s+y\s+a)\b|\bil\s+y\s+a\s+\d|\bautrefois\b|\bjadis\b|\bl[ée]gende\b")

def humain(F, style, fr=True):
    P = []
    c = collections.Counter(norm(p) for p in F if len(norm(p).split()) >= 2)
    for p, n in c.items():
        if n >= 3:
            P.append({'gravite': 'a_regarder' if style in JEUX else 'bloquant',
                      'quoi': f'« {p} » revient {n} fois : on dirait un robot. Écris comme on parle, jamais deux fois la même phrase'})
    if fr and style in RACONTES + ('miniserie',):   # une histoire racontée ou des personnages qui se parlent ; pas une liste ni un jeu
        E = [p for p in F if etiquette(p)]
        if E: P.append({'gravite': 'a_corriger', 'quoi': f'« {E[0][:50]} » : un mot posé devant deux points n’est pas une phrase qu’on dit à quelqu’un. Explique-le en entier, comme on parle (« Les médecins : c’est… » → « Les médecins disent que c’est… » ; « Strasbourg, été 1518 : » → « À Strasbourg, en plein été 1518, »)'})
    if style in LISTES:
        L = [p for p in F if LIAISON.search(p)]
        if L: P.append({'gravite': 'a_corriger', 'quoi': f'phrase de liaison « {L[0][:40]} » : dans ce style, on passe à la suite sans l’annoncer (la caméra fait la transition) ; retire-la'})
        T = [p for p in F if TELEGRAPHE.search(p.strip())]
        if T: P.append({'gravite': 'a_corriger', 'quoi': f'phrase en style télégraphique « {T[0][:40]} » : fais une phrase simple, qui se dit à voix haute'})
    if style == 'chaquepays':   # on cite ce qu'il y a dans chaque pays, on ne raconte pas (règle du propriétaire)
        D = [p for p in F if HISTOIRE.search(p)]
        if D: P.append({'gravite': 'a_corriger', 'quoi': f'« {D[0][:50]} » raconte : dans De chaque pays, on cite juste la chose du pays, sans date, sans « depuis », sans origine ni anecdote'})
    return P

# 3.17 (règle du propriétaire, essai « poignee-portiere » : « c'est une vraie dictée, donc c'est plat ») : une histoire se
# raconte comme une vraie personne la raconterait à un ami, avec un langage familier. Au moins une phrase sur deux porte
# une marque de l'oral (le spectateur tutoyé, une question, une exclamation, « et là », « sauf que », « on »…), et un
# récit de 6 phrases ou plus a au moins une phrase très courte qui claque (« Rien. », « Treize. »).
RACONTES = ('dessin', 'histoire_ecran', 'reel', 'peur', 'dossier', 'bonhommes', 'dessinvie', 'presentateur', 'pov', 'etsi', 'objets', 'lepourquoi', 'motion', 'decryptage', 'mannequins')
ORAL = re.compile(r"(?i)[?!…]|\b(tu|toi|ton|ta|tes|t[’']|on|et\s+l[àa]|sauf\s+que|du\s+coup|en\s+fait|bref|imagine|franchement|"
                  r"attends?|[ée]coute|bon|alors|genre|carr[ée]ment|dingue|fou|incroyable|eh\s+bien|voil[àa]|ouais|hein|"
                  r"le\s+type|un\s+type|le\s+mec|un\s+mec|truc|vraiment|m[êe]me\s+pas|pile|non)\b")
DATE_RACONTE = '2026-12-10'

def raconte(F, v, style, apres_voix):
    if style not in RACONTES or len(F) < 4: return []
    neuve = str(v.get('cree') or '') >= DATE_RACONTE
    g = 'a_regarder' if apres_voix or not neuve else 'a_corriger'
    P, orales = [], [p for p in F if ORAL.search(p) or len(mots(p)) <= 3]
    if len(orales) < len(F) / 2:
        plates = [p for p in F if p not in orales]
        P.append({'gravite': g, 'quoi': f'on dirait une dictée : {len(F) - len(orales)} phrases sur {len(F)} énumèrent des faits sans rien de parlé (ex. « {plates[0][:60]} »). Raconte comme une vraie personne à un ami : tutoie le spectateur, pose-lui des questions, réagis (« Dingue, non ? »), « et là », « sauf que », « on », des phrases courtes qui claquent (recettes/ecriture.md, « Raconter comme une vraie personne »)'})
    if len(F) >= 6 and not any(len(mots(p)) <= 4 for p in F):
        P.append({'gravite': g, 'quoi': 'toutes les phrases ont la même longueur : glisse au moins une phrase très courte qui claque (« Rien. », « Trois jours. Trois. »), comme quand on raconte'})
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
    # 3.33 : dans une autre langue, les règles qui cherchent des mots français (le tutoiement, « ou », « N sur N », « abonne-toi »…) ne valent
    # rien : elles demandaient de « corriger » un texte juste. Une traduction garde l'accroche, le calque et la clarté déjà jugés de l'original
    fr, traduite = langue(d) == 'fr', bool(v.get('traduction_de'))
    # 1. l'accroche
    p1 = F[0]; n = len(mots(p1)); la_sienne = ouverture_du_client(v, d, F)
    if INTERDIT_DEBUT.search(p1): P.append({'gravite': 'a_regarder' if la_sienne else 'bloquant', 'quoi': f'l’accroche commence par une formule interdite : « {p1[:60]} » (recettes/accroche.md, point 5)'})
    if n > 14: P.append({'gravite': 'a_regarder' if la_sienne else 'a_corriger', 'quoi': f'la première phrase fait {n} mots : 6 à 12 pour accrocher en 2 secondes'})
    if n < 3: P.append({'gravite': 'a_regarder', 'quoi': 'la première phrase est très courte : vérifie qu’elle dit déjà l’étonnant'})
    if not traduite: P.extend(accroche(compte, v, d, F, style, apres_voix))
    # 1 bis. 3.17, recettes/calque.md : la construction de la vidéo qui a déjà marché sur ce sujet, décortiquée et reprise
    # partout où la nôtre serait plus lente, plus prévisible ou plus sage. Exigé pour un sujet choisi par Clap (avec sa
    # preuve) ; conseillé pour un sujet imposé ; une partie de série après la première reprend le calque de la première.
    se0 = v.get('serie') or {}
    if not apres_voix and not traduite and style not in SANS_CALQUE and not (isinstance(se0.get('partie'), int) and se0['partie'] > 1):
        C = CQ.verifier(d)
        # 3.17 « Décortiquer les 5 meilleures » (règle du propriétaire) : les 5 Shorts les plus vus de l'histoire, regardés et notés
        decortique = str(v.get('cree') or '') >= DATE_DECORTIQUE and v.get('style') not in SANS_VOIX
        dc = panne = None
        if decortique:
            try: dc = (json.loads(lire_texte(d / 'calque.json')).get('preuve') or {}).get('decortique')
            except Exception: dc = None
            dc = dc or v.get('decortique')   # noté dans la vidéo quand il n'y a pas de calque (la roue de secours)
            panne = DC.panne(compte, dc)
        # la roue de secours : YouTube en panne et rien dans la carte, l'histoire s'écrit quand même (jamais bloquée)
        if not (d / 'calque.json').exists() and (not v.get('preuve') or panne): C = [dict(x, gravite='a_regarder') for x in C]
        P.extend(C)
        if panne:
            P.append({'gravite': 'a_regarder', 'quoi': f'aucun Short décortiqué ({panne}) : l’histoire est écrite quand même ; dis-le au client dans le mot de fin'})
        elif decortique:
            ok, err = DC.valable(compte, dc)
            if not ok: P.append({'gravite': 'a_corriger', 'quoi': err})
    # 1 ter. 3.17 : les relances notées dans le story-board (outils/relances.py), estimées au débit de la voix de la vidéo
    # (3.25 : son rythme et ses pauses, avec une seconde de marge)
    if not apres_voix: P.extend(RL.controler(v, d, None, apres=False))
    # 2. la longueur pour la durée choisie (texte_joue.txt sans les indications de jeu)
    j = d / 'texte_joue.txt'
    if j.exists() and duree in LONGUEUR and not (d / 'dialogue.json').exists():
        nc = len(re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', '', lire_texte(j))).strip()); a, b = LONGUEUR[duree]
        try: silence = sum(float(p.get('duree', 0)) for p in json.loads(lire_texte(d / 'pauses.json'))) if (d / 'pauses.json').exists() else 0
        except Exception: silence = 0
        # 3.21 : le rythme de la voix choisi pour la chaîne (outils/rythme.py) : une voix plus posée lit moins de caractères
        # par seconde, le texte est donc plus court pour la même durée
        par_s = RY.ecrit(RY.de_video(d)); a, b = int(a * par_s / PAR_SECONDE), int(b * par_s / PAR_SECONDE)
        a, b = max(100, int(a - par_s * silence)), max(200, int(b - par_s * silence))   # les pauses comptent dans la durée
        lo, hi = DUREES_CONTROLE[duree]
        mini = max(a * 0.85, (lo - FIN_ET_MARGE[0]) * par_s - par_s * silence)
        maxi = min(b * 1.15, (hi - FIN_ET_MARGE[1]) * par_s - par_s * silence)
        if nc < mini or nc > maxi:
            P.append({'gravite': 'a_corriger', 'quoi': f'{nc} caractères à lire : pour {NOM_DUREE[duree]}, vise {a} à {b}'
                      + (f' (au plus {int(maxi)}, sinon la vidéo montée dépasserait {hi} s)' if nc > maxi else '')})
    # 3. l'ouverture des jeux. 3.33 : le défi « N/N ? » est écrit en grand à l'image 0 (outils/verifier.py le vérifie) ; la voix ne dit
    # qu'une phrase puis la question 1. Avant, elle devait redire le défi, et la première question attendait
    if fr and style in JA.JEUX and len(F) > 1 and DEFI.search(F[1]) and not accroche_en_deux(d, F[1]):
        P.append({'gravite': 'a_corriger', 'quoi': f'« {F[1][:50]} » est déjà écrit en grand à l’écran : retire-le de la voix, la question 1 vient tout de suite après la première phrase (recettes/jeux.md)'})
    # 3 bis. ce que demande chaque style (recettes/styles/<style>.md)
    tout = ' '.join(F)
    if style == 'preferes':
        if fr and not re.search(r'(?i)\bou\b', ' '.join(F[:2])):
            P.append({'gravite': 'a_corriger', 'quoi': 'le premier dilemme (« … ou … ? ») doit être dit dès la première phrase'})
        if re.search(r'\d+\s*(%|pour ?cent)', t):
            P.append({'gravite': 'bloquant', 'quoi': 'un pourcentage de votes : personne ne sait ce que les gens choisissent, retire-le'})
    if style == 'sms' and not v.get('sans_voix'): P += sms_lue(compte, d)
    if style == 'duel' and nb_sources(v.get('faits')) < 2:
        P.append({'gravite': 'a_corriger', 'quoi': 'un duel affiche des chiffres : écris au moins deux sources dans « faits » (recettes/styles/duel.md)'})
    if fr and style == 'astuce':
        if not re.search(r"(?i)\bpourquoi\b|\bparce que?\b|\bgr[aâ]ce [àa]\b|\bc[’']est\b.*\bqui\b", tout):
            P.append({'gravite': 'a_regarder', 'quoi': 'astuce : dis pourquoi elle marche (c’est ce qui la rend crédible)'})
        if DANGER.search(tout):
            P.append({'gravite': 'a_corriger', 'quoi': 'astuce : sujet à risque (produit ménager, électricité, gaz) : vérifie qu’elle est sans danger, sinon change d’astuce'})
    if style == 'peur':
        if re.search(r'(?i)\b(fant[ôo]mes?|esprits?|maudite?s?|mal[ée]dictions?|hant[ée]e?s?)\b', tout) and not re.search(r"(?i)l[ée]gende|r[ée]cits|on raconte|selon|para[iî]t-il", tout):
            P.append({'gravite': 'a_corriger', 'quoi': 'peur : un fait surnaturel est raconté comme vrai ; écris « d’après la légende » ou « d’après les récits »'})
    P.extend(regles_sujet(v.get('categorie'), tout, v.get('affaire')))
    P.extend(humain(F, style, fr))
    if fr: P.extend(raconte(F, v, style, apres_voix))
    # 3.17 « Clair d'abord » (« j'ai rien compris à l'histoire ») : un spectateur qui ne la connaît pas la comprend du premier coup
    if not apres_voix and not traduite and len(F) >= 4 and JC.exigee(v, style):
        jc, err = JC.jugement_valable(d, t)
        if err: P.append({'gravite': 'a_corriger', 'quoi': err})
        else:
            P.extend({'gravite': 'a_corriger', 'quoi': 'clarté : ' + q} for q in (jc.get('problemes') or [])[:8])
            # 3.25 : plus de « la vidéo continue au bout de 3 épreuves » (le contrôleur retrouvait ensuite le même passage, qui
            # ne se corrige qu'avec une nouvelle voix) ; une épreuve acceptée ainsi par une version d'avant se refait
            if jc.get('reste'): P.append({'gravite': 'a_corriger', 'quoi': 'clarté : ' + '; '.join(jc['reste'][:4]) + ' → ' + JC.SIMPLIFIER})
            if jc.get('arret'): P.append({'gravite': 'bloquant', 'quoi': f'clarté : {JC.ARRET} épreuves sans que l’histoire soit comprise : la vidéo s’arrête avant la voix (outils/etat.py erreur, rien n’est payé)'})
    if fr and style == 'etsi' and not re.search(r'(?i)^\W*et si\b', p1):
        P.append({'gravite': 'a_regarder', 'quoi': 'Et si… : la première phrase pose la question (« Et si… ? »)'})
    # 4. la fin (une partie de série qui n'est pas la dernière : suspense, puis « Abonne-toi pour voir la partie N »)
    se = v.get('serie') or {}
    suite = isinstance(se.get('partie'), int) and isinstance(se.get('total'), int) and se['total'] > 1 and se['partie'] < se['total']
    if suite and style == 'miniserie': pass   # la mini-série coupe net : « Abonne-toi » est écrit sur sa carte « À suivre… », jamais dit
    elif suite:
        if fr and not any(re.search(r'(?i)abonn', p) for p in F[-2:]):
            P.append({'gravite': 'a_corriger', 'quoi': f"partie {se['partie']}/{se['total']} : finis sur le suspense, puis « Abonne-toi pour voir la partie {se['partie'] + 1} » (recettes/series.md)"})
    else:
        for p in F[-2:]:
            if (APPEL if fr else APPEL_AUTRE).search(p): P.append({'gravite': 'a_regarder' if veut_abonnement(compte) else 'a_corriger', 'quoi': f'la fin demande de s’abonner ou de liker : « {p[:60]} » (on coupe sur la chute)'}); break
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
