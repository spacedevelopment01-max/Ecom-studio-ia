#!/usr/bin/env python3
"""Les mots que la voix n'a pas dits (3.18, démo des monarques : « Il faut 3 ou 4 générations pour remonter vers le nord »,
lu « … vers le… » puis la phrase suivante, sans « nord », alors que les sous-titres l'écrivaient).

Avant, un mot manquant passait : la voix gratuite notait chaque morceau sur la ressemblance de tout le morceau (un mot sur
onze qui manque, c'est encore 95 %), et le contrôleur ne bloquait qu'à partir de 3 mots manquants d'affilée.

Ici : on pose la phrase attendue sur ce qui est entendu. Un mot qui compte (4 lettres ou plus, pas un petit mot, pas un
nombre ni son unité) manque s'il reste sans rien en face (« absent »), ou si le mot entendu à sa place ne sonne pas du tout
comme lui (« remplace » : « nord » transcrit « automne »). Un mot entendu autrement (un nom de marque mal écrit, « 7000 »
pour « sept mille », « km » pour « kilomètres », « Chupa Chups » entendu « choupachou », « veut d'être » pour « vedette »)
sonne comme quelque chose d'entendu : il a bien été dit.

Essais du 11 décembre 2026 : sur les 30 vidéos avec voix de cet ordinateur, 3 alertes, toutes vraies (« nord » et « seul »
lu « sol » dans les monarques, et le nom persan « Tamam Shud », à réécouter seulement) ; 24 mots retirés exprès d'autant de
voix : 19 trouvés (sur les 5 autres, 2 étaient encore dans le son, et 3 laissaient un bout de son pris pour un autre mot).
"""
import difflib, itertools, re, unicodedata

PETITS = set('dans pour avec sans plus moins tout tous toute toutes cette elle elles nous vous leur leurs mais donc comme '
             'quand quoi quel quelle sont etait etre avoir fait faire alors aussi encore meme tres juste puis cest cetait voila '
             'vers chez entre'.split())
CHIFFRES = set('un une deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt vingts trente '
               'quarante cinquante soixante cent cents mille million millions milliard milliards kilometres km metres '
               'centimetres grammes kilogrammes kilos litres pourcent pourcents euros dollars'.split())
# les nombres écrits en lettres, d'un seul tenant : « trente-trois » perd son trait d'union à la comparaison (« trentetrois »)
# et la transcription écrit « 33 ». Vu le 27 décembre 2026 sur une vraie vidéo : « la voix ne dit pas le mot « trentetrois » »
# alors qu'on l'entendait très bien. Dans les langues que Clap sait écrire (français, anglais, espagnol, allemand, italien, portugais).
_CARDINAUX = '''zero un une deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt vingts trente quarante
 cinquante soixante septante octante nonante cent cents mille million millions milliard milliards
 one two three four five seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty
 forty fifty sixty seventy eighty ninety hundred hundreds thousand thousands billion billions
 uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieci veinte veinti treinta cuarenta cincuenta sesenta
 setenta ochenta noventa cien ciento cientos quinientos novecientos setecientos mil millon millones
 ein eins eine zwei drei vier funf sechs sieben acht neun zehn elf zwolf sech sieb zwanzig dreissig dreiig vierzig funfzig sechzig siebzig
 achtzig neunzig hundert tausend millionen
 due tre quattro cinque sei sette otto nove undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti vent
 trenta trent quaranta quarant cinquanta cinquant sessanta sessant settanta settant ottanta ottant novanta novant cento mila milione milioni
 dois quatro sete oito dez doze treze quatorze dezesseis dezasseis dezessete dezassete dezoito dezenove dezanove vinte trinta quarenta
 cinquenta sessenta oitenta cem centos duzentos trezentos quinhentos milhao milhoes'''.split()
_ORDINAUX = r'''(?:deux|trois|quatr|cinqu|six|sept|huit|neuv|dix|onz|douz|treiz|quatorz|quinz|seiz|vingt|trent|quarant|cinquant|soixant|cent|mill)iemes?
|premiere?|(?:four|fif|six|seven|eigh|nin|ten|eleven|twelf|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twentie|thirtie|fortie|fiftie|hundred)th
|first|second|third'''.replace('\n', '')
_N = '|'.join(sorted(_CARDINAUX, key=len, reverse=True))
# et les siècles (« XIXe » entendu « 19e »)
_ROMAIN = r'(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})(?:e|er|eme|ieme)?'
NOMBRE_EN_LETTRES = re.compile(rf'(?:(?:{_N})(?:et|und|and)?)*(?:{_N}|{_ORDINAUX})|{_ROMAIN}')


def norme(w):
    w = unicodedata.normalize('NFKD', str(w).lower().replace('œ', 'oe').replace('æ', 'ae'))
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in w if not unicodedata.combining(c)))


def compte(w):
    """un mot dont l'absence change le sens"""
    w = norme(w)
    return len(w) >= 4 and not w.isdigit() and w not in PETITS and w not in CHIFFRES and not NOMBRE_EN_LETTRES.fullmatch(w)


def proche(a, b):
    a, b = norme(a), norme(b)
    return a == b or (len(a) >= 4 and len(b) >= 3 and difflib.SequenceMatcher(None, a, b).ratio() >= 0.75)


def _colles(A, j, entendus):
    """deux mots attendus entendus collés en un seul (« mont Mouchet » → « montmouché »)"""
    if j < 0 or j + 1 >= len(A): return False
    g = norme(A[j]) + norme(A[j + 1])
    r = lambda u, v: difflib.SequenceMatcher(None, u, v).ratio()
    # le mot entendu doit ressembler aux deux ensemble plus qu'à l'un des deux seul (« tout seul » n'est pas « tout le »)
    return any(len(norme(x)) >= 0.75 * len(g) and r(g, norme(x)) >= 0.7
               and r(g, norme(x)) >= 0.1 + max(r(norme(A[j]), norme(x)), r(norme(A[j + 1]), norme(x))) for x in entendus)


def son(w):
    """le mot tel qu'il sonne, à peu près (« arribeaux » sonne comme « Haribo », « koffie » comme « coffee »)"""
    w = norme(w)
    for a, b in (('eaux', 'o'), ('eau', 'o'), ('aux', 'o'), ('au', 'o'), ('ph', 'f'), ('qu', 'k'), ('ck', 'k'), ('ch', 'c'),
                 ('oo', 'u'), ('ee', 'i'), ('ai', 'e'), ('ei', 'e'), ('ou', 'u'), ('h', ''), ('y', 'i'), ('w', 'v'), ('z', 's'),
                 ('x', 'ks'), ('ç', 's')):
        w = w.replace(a, b)
    w = re.sub(r'c(?=[eiy])', 's', w).replace('c', 'k')
    w = re.sub(r'(.)\1+', r'\1', w)
    w = re.sub(r'e?[stdxp]?$', '', w) if len(w) > 3 else w
    return re.sub(r'e$', '', w) if len(w) > 3 else w


def entendu_autrement(x, autour):
    """vrai si un mot attendu `x` sonne comme l'un des mots entendus autour (seul, ou 2 ou 3 entendus d'affilée : « veut
    d'être » pour « vedette »)"""
    s = son(x)
    groupes = [''.join(autour[i:i + n]) for n in (1, 2, 3) for i in range(len(autour) - n + 1)]
    # un groupe bien plus long que le mot ressemble toujours un peu à n'importe quoi : seulement des groupes de sa taille
    return any(difflib.SequenceMatcher(None, s, son(g)).ratio() >= 0.6 for g in groupes if g and len(son(g)) <= 1.5 * len(s) + 1)


def absents(attendus, entendus):
    """les index des mots qui comptent, dans `attendus`, que la voix n'a pas dits (voir plus haut)"""
    return [i for i, _ in manquants(attendus, entendus)]


def manquants(attendus, entendus):
    """[(index, genre)] : genre = "absent" (rien à sa place) ou "remplace" (un autre mot entendu à sa place)"""
    A, E = [norme(x) for x in attendus], [norme(x) for x in entendus]
    A_i = [i for i, x in enumerate(A) if x]; E = [x for x in E if x]
    a = [A[i] for i in A_i]
    if not a: return []
    sim = lambda x, y: difflib.SequenceMatcher(None, x, y).ratio()
    res = []
    for op, a1, a2, b1, b2 in difflib.SequenceMatcher(None, a, E, autojunk=False).get_opcodes():
        if op == 'replace':
            # un mot dit à la place d'un autre (« nord » entendu « automne » : autant de mots de chaque côté) : un mot qui
            # compte et qui ne sonne comme rien de ce qu'on entend autour n'a pas été dit
            autour = E[max(0, b1 - 2):b2 + 2]
            for j in range(a1, a2):
                if compte(a[j]) and not entendu_autrement(a[j], autour) and not (_colles(a, j - 1, autour) or _colles(a, j, autour)):
                    res.append((A_i[j], 'remplace'))
        if op == 'delete': seuls = list(range(a1, a2))
        elif op == 'replace' and (a2 - a1) > (b2 - b1) and a2 - a1 <= 8:
            att, ent, trop = list(range(a1, a2)), E[b1:b2], (a2 - a1) - (b2 - b1)
            best, seuls = -1, []
            for retires in itertools.combinations(att, trop):
                restants = [j for j in att if j not in retires]
                sc = sum(sim(a[j], e) for j, e in zip(restants, ent))
                if sc > best: best, seuls = sc, list(retires)
        else: continue
        autour = E[max(0, b1 - 2):b2 + 2]
        for j in seuls:
            if not compte(a[j]) or any(proche(a[j], x) for x in autour): continue
            if _colles(a, j - 1, autour) or _colles(a, j, autour): continue
            res = [x for x in res if x[0] != A_i[j]] + [(A_i[j], 'absent')]
    return sorted(res)
