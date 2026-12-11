#!/usr/bin/env python3
"""Fait juger les accroches d'une vidéo par un autre Claude, qui ne les a pas écrites (recettes/accroche.md, point 9).
Gratuit (il passe par l'abonnement Claude de l'utilisateur, comme tout le travail de Clap) ; une à trois minutes.

  python3 outils/juge_accroches.py --compte <compte> --video <id>

Lit <dossier>/accroches.json = {pepite, accroches: [{texte, ecran, image, verrou, levier, mecanisme, ton}]} (10 au moins,
5 leviers au moins ; 6 et 3 pour une vidéo sans voix), le fait juger, recalcule chaque note à partir des 10 critères
(0 si la clarté ou la vérité ne valent pas 1), et écrit <dossier>/accroches-jugement.json = {signature, date, notes:
[{n, texte, levier, note, criteres, defaut, mieux}], meilleures, resume}. Le jugement ne vaut que pour la liste jugée :
changer une accroche demande un nouveau jugement (outils/ecriture.py le vérifie).
"""
import hashlib, json, os, pathlib, re, shutil, subprocess, sys, time, urllib.error, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
from systeme import lire_texte, ecrire_json, RACINE

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

LEVIERS = ('curiosite', 'orgueil', 'toi', 'renversement', 'impossible', 'enjeu', 'fin_dabord', 'frisson', 'rire', 'camp',
           'vertige', 'satisfaction')
SANS_VOIX = ('echappe', 'course', 'illusion', 'decoupe', 'pixels')
NOTE_MIN = 8
CHAMPS = ('texte', 'ecran', 'image', 'verrou', 'levier')

# 3.17 : un jeu (quiz, vrai ou faux, émojis, intrus) a sa forme imposée (le défi « N/N ? ») et deux leviers naturels
# (l'orgueil, le « toi ») : 3 leviers suffisent ; forcer les autres (le camp, le renversement) dévoilait des réponses
JEUX = ('quiz', 'vraifaux', 'emojis', 'intrus')
def minimum(style): return (6, 3) if style in SANS_VOIX else ((10, 3) if style in JEUX else (10, 5))

def lire_accroches(d):
    """(pépite, liste des accroches) de accroches.json, ou une explication de ce qui ne va pas."""
    f = d / 'accroches.json'
    if not f.exists(): return None, None, 'accroches.json manque : écris tes accroches (recettes/accroche.md, point 4)'
    try: j = json.loads(lire_texte(f))
    except Exception as e: return None, None, f'accroches.json n’est pas un JSON valable ({e})'
    A = j.get('accroches') if isinstance(j, dict) else None
    if not isinstance(A, list) or not A: return None, None, 'accroches.json doit être {"pepite": …, "accroches": [ … ]}'
    return (j.get('pepite') or ''), A, None

def problemes_liste(pepite, A, style):
    """Ce qui manque à la liste avant même de la juger."""
    P = []
    n, nl = minimum(style)
    if not str(pepite).strip(): P.append('la pépite manque (« pepite » : la chose vraie et précise qui fait dire « non ?! »)')
    if len(A) < n: P.append(f'{len(A)} accroches : il en faut {n} au moins')
    for i, x in enumerate(A):
        manque = [k for k in CHAMPS if not str((x or {}).get(k) or '').strip()]
        if manque: P.append(f'accroche {i + 1} : il manque {", ".join(manque)}')
        elif x['levier'] not in LEVIERS: P.append(f'accroche {i + 1} : levier « {x["levier"]} » inconnu ({", ".join(LEVIERS)})')
    lv = {str((x or {}).get('levier')) for x in A if (x or {}).get('levier') in LEVIERS}
    if len(lv) < nl: P.append(f'{len(lv)} leviers différents : il en faut {nl} au moins')
    return P

def signature(pepite, A):
    """L'empreinte de la liste jugée : la moindre retouche d'une accroche demande un nouveau jugement."""
    s = json.dumps({'p': pepite, 'a': [{k: (x or {}).get(k) for k in CHAMPS} for x in A]}, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(s.encode('utf-8')).hexdigest()[:24]

def phrases(t):
    t = re.sub(r'\[[^\]]*\]', ' ', t)
    return [p.strip() for p in re.split(r'(?<=[.!?…])\s+|\n+', t) if re.search(r'\w', p)]

def deja_utilisees(compte, vid, n=80):
    """Les premières phrases des autres vidéos de cet ordinateur (toutes les chaînes), les plus récentes d'abord."""
    L = []
    for f in (comptes.D / 'comptes').glob('*/videos/*/texte.txt'):
        c, v = f.parent.parent.parent.name, f.parent.name
        if c == compte and v == vid: continue
        try: F = phrases(lire_texte(f))
        except Exception: continue
        if F: L.append((f.stat().st_mtime, F[0]))
    return [p for _, p in sorted(L, reverse=True)[:n]]

def consigne(compte, vid, v, e, d):
    dv = f'donnees/comptes/{compte}/videos/{vid}'
    fiche = {k: v.get(k) for k in ('titre', 'style', 'categorie', 'duree', 'faits') if v.get(k) is not None}
    autres = deja_utilisees(compte, vid)
    return f"""Tu es le JUGE DES ACCROCHES de Clap. Tu n'as pas écrit ces accroches : un autre les a écrites pour une vidéo de la chaîne « {compte} ». Ton seul rôle : les noter honnêtement et avec exigence, pour que seules les meilleures soient montrées au client. Tu ne modifies aucun fichier, sauf ton rapport. Tu ne lances aucun outil payant (jamais outils/voix.py).
À lire :
- la recette « recettes/accroche.md » (outil « recette ») : les points 1, 2, 5, la fiche du style « {v.get('style') or 'dessin'} » (point 7), le sujet « {v.get('categorie') or 'aucun'} » (point 8) et surtout tes 10 critères (point 9) ;
- la recette du style, « recettes/styles/{v.get('style') or 'dessin'}.md » (outil « recette », si elle existe) : ce qu'elle interdit (à l'image comme dans les mots) l'est aussi pour toi ; jamais un défaut reproché ni une piste « mieux » qui demande ce que cette recette interdit ;
- {dv}/accroches.json : la pépite et les accroches à noter (la première a le numéro 0) ;
- donnees/gouts.md et donnees/comptes/{compte}/gouts.md s'ils existent : les goûts de l'utilisateur sont des règles ;
- la fiche de la vidéo : {json.dumps(fiche, ensure_ascii=False)} ; le ton de la chaîne : {e.get('ton_chaine') or 'tout_public'} ; ses sujets : {json.dumps(e.get('categories') or [], ensure_ascii=False)}.
Les premières phrases déjà utilisées sur cet ordinateur (critère 8 : une accroche qui ressemble à l'une d'elles par ses mots ou par sa forme n'est pas neuve) :
{json.dumps(autres, ensure_ascii=False)}
Si l'outil « recette » ne répond pas ou t'est refusé : `python3 outils/recette.py <nom>` donne la même recette ; ne note jamais sans avoir lu la recette du style.
Dans un jeu (quiz, vrai ou faux, émojis, intrus), l'ouverture « Tu fais N sur N » est imposée par la recette du style : elle ne compte jamais contre la nouveauté (critère 8) ; juge ce qui la suit et ce qui l'entoure.
Critère 7 (vraie) : un anachronisme (un pays, un nom, un mot ou un objet qui n'existait pas encore à l'époque racontée) est une erreur de fait. Chaque chiffre, nom ou fait de l'accroche, de son texte à l'écran et de son verrou doit être dans « faits » ; s'il n'y est pas, cherche-le sur le web (deux sources sérieuses) ; introuvable ou douteux = 0. Un pourcentage, un « presque personne » ou un « la plupart des gens » sur les spectateurs sans vraie enquête publiée = 0.
Note chaque accroche, critère par critère (0, 0,5 ou 1), comme un spectateur pressé qui ne connaît ni la chaîne ni le sujet. Critère 1 (claire) : demande-toi d'abord si la plupart des gens ont déjà vu ou vécu ce dont elle parle ; une question sur un problème que seuls les connaisseurs connaissent (« ton X fait Y ? » alors que presque personne n'a vu X faire Y) vaut 0, même si chaque mot est simple : seul le fait dit en clair passe. Sois exigeant : 8, c'est une accroche qui t'arrêterait toi-même de faire défiler.
Écris ton rapport, et seulement lui, dans {dv}/accroches-jugement.json :
{{"notes": [{{"n": 0, "criteres": [1, 1, 0.5, 1, 1, 1, 1, 1, 0.5, 1], "defaut": "ce qui l'empêche d'avoir 10, en une phrase simple", "mieux": "une piste pour la rendre meilleure (jamais une phrase toute faite)"}}, …une entrée par accroche…], "resume": "une phrase : ce qui manque le plus à cette série d'accroches"}}
Puis arrête-toi."""

def juger_par_clap(compte, vid, texte):
    """La consigne part au serveur de Clap, qui lance le juge comme tout autre travail ; rend None si c'est fait, sinon l'erreur."""
    jeton, port = os.environ.get('CLAP_JETON', ''), os.environ.get('CLAP_PORT', '4317')
    corps = json.dumps({'compte': compte, 'video': vid, 'consigne': texte}).encode('utf-8')
    req = urllib.request.Request(f'http://127.0.0.1:{port}/api/juge-accroches', data=corps, method='POST',
                                 headers={'x-clap-jeton': jeton, 'content-type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=3600) as r: j = json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        try: j = json.loads(e.read().decode('utf-8'))
        except Exception: j = {'erreur': f'erreur {e.code}'}
    except Exception as e: return f'le serveur de Clap ne répond pas ({e})'
    return j.get('erreur')

def juger_a_la_main(texte):
    """Copie personnelle du vendeur, sans serveur : le juge est lancé directement."""
    c = shutil.which('claude') or shutil.which('claude.cmd')
    if not c: return 'Claude introuvable pour juger'
    r = subprocess.run([c, '-p', '--permission-mode', 'acceptEdits'], input=texte, text=True, encoding='utf-8',
                       cwd=str(RACINE), capture_output=True, timeout=3600)
    return None if r.returncode == 0 else (r.stderr or r.stdout or 'le juge s’est arrêté')[-300:]

def compter(criteres):
    """La note sur 10, recalculée ici (jamais la somme écrite par le juge) : 0 si la clarté (1) ou la vérité (7) ne valent pas 1."""
    try: c = [min(1.0, max(0.0, float(x))) for x in criteres][:10]
    except Exception: return 0.0
    if len(c) < 10: return 0.0
    return 0.0 if c[0] < 1 or c[6] < 1 else round(sum(c), 1)

def jugement_valable(d):
    """Le jugement de accroches.json tel qu'il est aujourd'hui : (jugement, None) ou (None, la raison)."""
    pepite, A, err = lire_accroches(d)
    if err: return None, err
    f = d / 'accroches-jugement.json'
    if not f.exists(): return None, 'les accroches n’ont pas été jugées : lance outils/juge_accroches.py'
    try: j = json.loads(lire_texte(f))
    except Exception: return None, 'accroches-jugement.json illisible : refais juger les accroches'
    if j.get('signature') != signature(pepite, A): return None, 'les accroches ont changé depuis leur jugement : refais-les juger (outils/juge_accroches.py)'
    return j, None

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    compte, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    base = comptes.dossier(compte); e = json.loads(lire_texte(base / 'etat.json'))
    v = (e.get('videos') or {}).get(vid)
    if v is None: sys.exit(f'La vidéo « {vid} » n’existe pas dans la chaîne « {compte} ».')
    d = base / 'videos' / vid
    pepite, A, err = lire_accroches(d)
    if err: sys.exit('⚠️ ' + err)
    P = problemes_liste(pepite, A, v.get('style'))
    if P: sys.exit('⚠️ Avant de juger :\n' + '\n'.join('  - ' + p for p in P))
    f = d / 'accroches-jugement.json'
    try: f.unlink()
    except FileNotFoundError: pass
    texte, debut = consigne(compte, vid, v, e, d), time.time()
    print(f'Le juge relit {len(A)} accroches…', flush=True)
    err = juger_par_clap(compte, vid, texte) if os.environ.get('CLAP_JETON') else juger_a_la_main(texte)
    try: j = json.loads(lire_texte(f)) if f.exists() and f.stat().st_mtime >= debut - 1 else None
    except Exception: j = None
    if not j or not isinstance(j.get('notes'), list):
        sys.exit(f'⚠️ Le juge n’a pas rendu son rapport{" (" + err + ")" if err else ""}. Relance-le une fois ; s’il échoue encore, dis-le dans le mot de fin.')
    par_n = {int(x.get('n')): x for x in j['notes'] if isinstance(x, dict) and str(x.get('n', '')).lstrip('-').isdigit()}
    notes = []
    for i, x in enumerate(A):
        r = par_n.get(i, {})
        notes.append({'n': i, 'texte': x['texte'], 'levier': x['levier'], 'note': compter(r.get('criteres') or []),
                      'criteres': r.get('criteres') or [], 'defaut': str(r.get('defaut') or ''), 'mieux': str(r.get('mieux') or '')})
    meilleures = [x['n'] for x in sorted(notes, key=lambda x: -x['note']) if x['note'] >= NOTE_MIN]
    sortie = {'signature': signature(pepite, A), 'date': time.strftime('%Y-%m-%d %H:%M'), 'notes': notes, 'meilleures': meilleures,
              'resume': str(j.get('resume') or '')}
    ecrire_json(f, sortie, ensure_ascii=False, indent=1)
    for x in sorted(notes, key=lambda x: -x['note']):
        print(f"  {x['note']:>4}/10  [{x['n']}] ({x['levier']}) {x['texte'][:80]}" + (f"\n           → {x['defaut']} {x['mieux']}" if x['note'] < 10 else ''))
    leviers = {notes[i]['levier'] for i in meilleures}
    if len(meilleures) >= 3 and len(leviers) >= 3:
        print(f'✅ {len(meilleures)} accroches notées {NOTE_MIN} ou plus, de {len(leviers)} leviers : montre les 3 meilleures de leviers différents.')
    else:
        print(f'⚠️ {len(meilleures)} accroche(s) notée(s) {NOTE_MIN} ou plus ({len(leviers)} levier(s)) : il en faut 3 de leviers différents. '
              'Écris-en de nouvelles avec les remarques du juge, ajoute-les à accroches.json et refais juger.')
        if sortie['resume']: print('  Le juge : ' + sortie['resume'])

if __name__ == '__main__': main()
