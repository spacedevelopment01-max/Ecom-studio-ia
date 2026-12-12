#!/usr/bin/env python3
"""Les expériences par paires (3.21, audit des deux premières secondes) : savoir, avec de vrais chiffres, si un choix garde
plus de monde qu'un autre. Gratuit, sans IA. Clap prépare tout ; rien n'est publié par cet outil.

  python3 outils/experience.py --preparer --compte <c> --variable accroche|debut|duree|style|musique --question "…"
          [--paires 12] [--graine N]
  python3 outils/experience.py --associer --compte <c> --experience <id> --paire <n> --a <video> --b <video>
  python3 outils/experience.py --bilan --compte <c> --experience <id> [--mesure reste|fin|vues]
  python3 outils/experience.py --liste --compte <c>

Une expérience = 12 paires (par défaut) de deux vidéos de la même chaîne qui ne diffèrent que par UNE chose (la variable) :
A = la façon habituelle, B = la façon essayée. Pour chaque paire, le tirage au sort (graine écrite dans le fichier, donc
refaisable) décide laquelle part la première ; les deux partent à la même heure, à un jour d'écart, sur le même réseau.
--bilan lit les vrais chiffres de chaque vidéo (mesures.json, sinon resultats) : l'écart B − A de chaque paire complète, leur
médiane, et un intervalle à 95 % par rééchantillonnage (2 000 tirages, graine fixe). Les mots du bilan ne disent jamais
qu'un choix « cause » un résultat : « B a gardé plus de monde dans 9 paires sur 12 », « écart médian +6 points (de +2 à
+9) ». Moins de 6 paires complètes : rien n'est conclu. Un intervalle qui contient 0 : « pas de différence sûre ».
Fichier : donnees/comptes/<c>/experiences/<id>.json.
"""
import json, pathlib, random, re, statistics, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
import mesures as M
from systeme import lire_texte, ecrire_json

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

VARIABLES = {'accroche': 'la première phrase et le texte à l’écran', 'debut': 'l’image et le moment des deux premières secondes',
             'duree': 'la durée de la vidéo', 'style': 'le style (la forme) pour un même sujet', 'musique': 'l’ambiance de la musique'}
PAIRES = 12
MIN_PAIRES = 6
TIRAGES = 2000
REGLES = ['Les deux vidéos d’une paire ne diffèrent que par la variable ; tout le reste est pareil (sujet, voix, durée, style…).',
          'Les deux partent sur le même réseau, à la même heure, à un jour d’écart ; l’ordre est celui du tirage au sort.',
          'Les chiffres se relèvent au même âge pour les deux (par exemple 48 heures après la publication).',
          'Une paire dont une vidéo a été retouchée après sa publication ne compte pas.']


def dossier_exp(compte):
    return comptes.dossier(compte) / 'experiences'


def preparer(compte, variable, question, paires=PAIRES, graine=None):
    if variable not in VARIABLES: raise ValueError('variable inconnue : ' + ', '.join(VARIABLES))
    graine = int(graine) if graine is not None else int(time.time()) % 100000
    rnd = random.Random(graine)
    eid = time.strftime('%Y%m%d') + '-' + variable + '-' + str(graine)
    exp = {'id': eid, 'date': time.strftime('%Y-%m-%d'), 'variable': variable, 'ce_qui_change': VARIABLES[variable],
           'question': question, 'graine': graine, 'regles': REGLES,
           'paires': [{'n': i + 1, 'a': None, 'b': None, 'premiere': rnd.choice(['A', 'B'])} for i in range(int(paires))]}
    D = dossier_exp(compte); D.mkdir(parents=True, exist_ok=True)
    ecrire_json(D / f'{eid}.json', exp)
    return exp


def lire_exp(compte, eid):
    if not re.fullmatch(r'[a-z0-9-]+', eid or ''): raise ValueError('expérience introuvable')
    f = dossier_exp(compte) / f'{eid}.json'
    if not f.exists(): raise ValueError('expérience introuvable')
    return json.loads(lire_texte(f))


def associer(compte, eid, n, a, b):
    exp = lire_exp(compte, eid)
    d = comptes.dossier(compte)
    if a == b: raise ValueError('une paire, ce sont deux vidéos différentes')
    for vid in (a, b):
        if not (d / 'videos' / vid).is_dir(): raise ValueError(f'vidéo introuvable : {vid}')
        deja = M.etiquette(d / 'videos' / vid)
        if deja and (deja.get('experience'), deja.get('paire')) != (eid, int(n)):
            raise ValueError(f"la vidéo {vid} est déjà dans l'expérience {deja.get('experience')} (paire {deja.get('paire')}) : une vidéo ne compte que dans une seule paire")
    p = next((x for x in exp['paires'] if x['n'] == int(n)), None)
    if not p: raise ValueError('paire introuvable')
    for ancienne in (p.get('a'), p.get('b')):   # une paire refaite : l'ancienne vidéo n'en fait plus partie
        if ancienne and ancienne not in (a, b): M.etiqueter(d / 'videos' / ancienne, None)
    p['a'], p['b'] = a, b
    ecrire_json(dossier_exp(compte) / f'{eid}.json', exp)
    # chaque vidéo porte son étiquette (expérience, paire, groupe A ou B) : chaque ligne de ses chiffres la reprend,
    # celles déjà rangées comprises (audit, point 7 : « numéro d'expérience et groupe dans chaque ligne »)
    for vid, groupe in ((a, 'A'), (b, 'B')):
        M.etiqueter(d / 'videos' / vid, {'experience': eid, 'paire': int(n), 'groupe': groupe, 'variable': exp['variable']})
    return p


AGE = 7   # les deux vidéos d'une paire se comparent au même âge : J+7 (audit : relevé à J+3, consolidé à J+7)

def chiffre(compte, vid, mesure, age=AGE):
    d = comptes.dossier(compte)
    m = M.lire(d / 'videos' / vid)
    if any(isinstance(l.get('age_jours'), int) for L in (m.get('reseaux') or {}).values() for l in L):
        _, mes = M.a_age(m, age)   # une vidéo mesurée à un autre âge seulement : la paire reste incomplète
        return M.nombre((mes or {}).get(mesure))
    _, mes = M.derniere(m)
    x = M.nombre((mes or {}).get(mesure))
    if x is None:
        try: x = M.nombre(((json.loads(lire_texte(d / 'etat.json')).get('videos') or {}).get(vid, {}).get('resultats') or {}).get(mesure))
        except Exception: x = None
    return x


def intervalle(ecarts, graine=1):
    """l'intervalle à 95 % de la médiane des écarts, par rééchantillonnage"""
    rnd = random.Random(graine)
    meds = sorted(statistics.median(rnd.choices(ecarts, k=len(ecarts))) for _ in range(TIRAGES))
    return round(meds[int(0.025 * TIRAGES)], 1), round(meds[int(0.975 * TIRAGES) - 1], 1)


def bilan(compte, eid, mesure='reste'):
    exp = lire_exp(compte, eid)
    lignes = []
    for p in exp['paires']:
        if not p.get('a') or not p.get('b'): continue
        xa, xb = chiffre(compte, p['a'], mesure), chiffre(compte, p['b'], mesure)
        if xa is not None and xb is not None: lignes.append({'n': p['n'], 'a': xa, 'b': xb, 'ecart': round(xb - xa, 1)})
    r = {'mesure': mesure, 'paires_completes': len(lignes), 'paires': lignes}
    unite = ' points' if mesure in ('reste', 'fin') else ''
    if len(lignes) < MIN_PAIRES:
        r['conclusion'] = f'{len(lignes)} paire(s) complète(s) : il en faut {MIN_PAIRES} au moins pour dire quelque chose.'
    else:
        ec = [l['ecart'] for l in lignes]
        med = round(statistics.median(ec), 1); bas, haut = intervalle(ec, exp.get('graine', 1))
        gagne = sum(1 for x in ec if x > 0)
        r.update({'ecart_median': med, 'intervalle_95': [bas, haut], 'b_devant': gagne})
        signe = lambda x: ('+' if x > 0 else '') + str(x)
        phrase = f'B a gardé plus de monde dans {gagne} paire(s) sur {len(ec)} ; écart médian {signe(med)}{unite} (de {signe(bas)} à {signe(haut)}).'
        if bas <= 0 <= haut: phrase += ' Pas de différence sûre : on garde la façon habituelle.'
        elif bas > 0: phrase += ' La façon essayée (B) est associée à de meilleurs chiffres sur cette chaîne.'
        else: phrase += ' La façon essayée (B) est associée à de moins bons chiffres sur cette chaîne.'
        r['conclusion'] = phrase
    exp['bilan'] = {**r, 'date': time.strftime('%Y-%m-%d')}
    ecrire_json(dossier_exp(compte) / f'{eid}.json', exp)
    return r


def main():
    a = sys.argv[1:]
    def opt(k, defaut=None): return a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else defaut
    compte = opt('--compte')
    if not compte: print(__doc__); sys.exit(1)
    try:
        if '--preparer' in a:
            e = preparer(compte, opt('--variable', ''), opt('--question', ''), int(opt('--paires', PAIRES)), opt('--graine'))
            print(f"Expérience {e['id']} préparée : {len(e['paires'])} paires, ordre tiré au sort (graine {e['graine']}).")
        elif '--associer' in a:
            print(json.dumps(associer(compte, opt('--experience'), opt('--paire'), opt('--a'), opt('--b')), ensure_ascii=False))
        elif '--bilan' in a:
            print(bilan(compte, opt('--experience'), opt('--mesure', 'reste'))['conclusion'])
        elif '--liste' in a:
            D = dossier_exp(compte)
            for f in sorted(D.glob('*.json')) if D.exists() else []:
                e = json.loads(lire_texte(f))
                print(f"{e['id']} · {e['variable']} · {sum(1 for p in e['paires'] if p.get('a') and p.get('b'))}/{len(e['paires'])} paires · {(e.get('bilan') or {}).get('conclusion', 'pas encore de bilan')}")
        else: print(__doc__); sys.exit(1)
    except ValueError as x:
        print(x); sys.exit(2)


if __name__ == '__main__':
    main()
