#!/usr/bin/env python3
"""3.17 : refaire le programme d'une chaîne d'avant la règle « seulement des sujets qui ont déjà cartonné ». Gratuit.

  python3 outils/programme.py --a-refaire --compte <compte> [--json]
        -> les entrées du programme pas encore fabriquées (à remplacer), et ce qui est gardé
  python3 outils/programme.py --refaire --compte <compte> --fichier <f.json>
        -> remplace ces entrées par des sujets prouvés ; <f.json> = [{"index", "titre", "format", "categorie", "style",
           "preuve": {"sujet", "liens", "pourquoi", "angle"}, "serie"?}], une par entrée à remplacer (le fichier est effacé
           une fois écrit, comme avec etat.py)

Ce qui ne bouge jamais : le nom, l'identité visuelle, les vidéos (publiées ou non) et leurs chiffres, les idées, et dans le
programme les entrées passées, celles dont la vidéo est faite ou lancée (une demande nouvelle_video les porte, quel que soit
son sort) et celles que le client a supprimées. Chaque entrée remplacée garde son jour et son heure. L'ancien programme
reste en entier dans « plan_avant_3_17 ». L'outil refuse tant que la carte de la demande n'est pas faite, qu'un sujet n'y a
pas de vraie preuve de succès, ou que la carte n'a pas tenu compte des résultats de vidéos déjà notées.
"""
import datetime, json, pathlib, subprocess, sys
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import comptes
import demande as DM
from systeme import lire_texte

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

PHRASE = 'Ton programme a été refait avec des sujets qui ont déjà cartonné.'
PHRASE_SANS_PROGRAMME = 'J’ai fait la carte de ce qui cartonne déjà sur tes sujets : tes prochaines vidéos en viendront.'
MIN_PROUVES = 3


def aujourdhui(): return datetime.date.today()

def lire_etat(dossier): return json.loads(lire_texte(pathlib.Path(dossier) / 'etat.json'))

def jour_du_jour(e):
    """le numéro du jour d'aujourd'hui dans le programme (jour 1 = plan_debut), None sans programme daté"""
    try: return (aujourdhui() - datetime.date.fromisoformat(str(e['plan_debut']))).days + 1
    except Exception: return None

def lancees(e):
    """les entrées du programme qu'une demande nouvelle_video porte (sauf annulée) : elles sont en fabrication ou l'ont été"""
    return {int(d['plan']) for d in e.get('demandes') or [] if d.get('type') == 'nouvelle_video'
            and isinstance(d.get('plan'), int) and d.get('statut') != 'annulee'}

def a_refaire(e):
    """[(index, entrée)] : les vidéos du programme pas encore fabriquées, d'aujourd'hui ou plus tard"""
    j0, L = jour_du_jour(e), lancees(e)
    if j0 is None: return []
    out = []
    for i, x in enumerate(e.get('plan') or []):
        # 3.33 : ce que le client a posé (ou déplacé) lui-même dans son programme n'est jamais remplacé
        if not isinstance(x, dict) or x.get('faite') or x.get('supprimee') or 'toi' in (x.get('par'), x.get('place')) or i in L: continue
        try: j = int(x.get('jour'))
        except Exception: continue
        if j >= j0: out.append((i, x))
    return out

def resume(dossier):
    e = lire_etat(dossier); R = a_refaire(e); P = e.get('plan') or []
    carte = DM.lire_carte(dossier)
    return {'a_refaire': [{'index': i, 'jour': x.get('jour'), 'heure': x.get('heure'), 'titre': x.get('titre'),
                           'style': x.get('style'), 'categorie': x.get('categorie'), 'serie': x.get('serie')} for i, x in R],
            'gardees': len(P) - len(R), 'plan_debut': e.get('plan_debut'), 'jour_du_jour': jour_du_jour(e),
            'carte': {'faite': bool(carte['sujets']), 'prouves': sum(1 for s in carte['sujets'] if DM.a_une_preuve(s)),
                      'resultats': carte.get('resultats')},
            'videos_notees': sum(1 for v in (e.get('videos') or {}).values() if isinstance(v, dict) and v.get('resultats'))}

def problemes(dossier, e, nouvelles):
    """ce qui empêche de remplacer : [phrases]"""
    P = []
    carte = DM.lire_carte(dossier)
    prouves = [s for s in carte['sujets'] if DM.a_une_preuve(s)]
    if len(prouves) < MIN_PROUVES:
        P.append(f'la carte de la demande a {len(prouves)} sujet(s) prouvé(s) : fais d’abord la grande recherche de la mise en route '
                 f'(recettes/demande.md), il en faut au moins {MIN_PROUVES}')
    notees = sum(1 for v in (e.get('videos') or {}).values() if isinstance(v, dict) and v.get('resultats'))
    if notees and not carte.get('resultats'):
        P.append(f'{notees} vidéo(s) de la chaîne ont des résultats : lance python outils/demande.py --compte <compte> --resultats '
                 'pour que la carte en tienne compte, puis recommence')
    R = dict(a_refaire(e))
    if not isinstance(nouvelles, list): return P + ['le fichier doit être une liste d’entrées']
    vus, couples = set(), set()
    for n in nouvelles:
        if not isinstance(n, dict) or not isinstance(n.get('index'), int):
            P.append('chaque entrée a son « index » (celui donné par --a-refaire)'); continue
        i = n['index']
        if i not in R: P.append(f'l’entrée {i} n’est pas à refaire (passée, faite, lancée ou supprimée : elle reste telle quelle)'); continue
        if i in vus: P.append(f'l’entrée {i} est donnée deux fois'); continue
        vus.add(i)
        if not str(n.get('titre') or '').strip() or not str(n.get('style') or '').strip():
            P.append(f'l’entrée {i} n’a pas de titre ou de style'); continue
        p = n.get('preuve')
        if not isinstance(p, dict) or not str(p.get('sujet') or '').strip():
            P.append(f'« {n["titre"]} » n’a pas de preuve (champ « preuve » avec le sujet de la carte)'); continue
        if not str(p.get('angle') or '').strip():
            P.append(f'« {n["titre"]} » n’a pas d’angle dans sa preuve (le travail de Clap, c’est l’angle)'); continue
        if not DM.prouve(dossier, p['sujet']):
            P.append(f'« {p["sujet"]} » n’est pas dans la carte avec une vraie preuve de succès'); continue
        c = (DM.cle_sujet(p['sujet']), DM.cle_sujet(p['angle']))
        if c in couples: P.append(f'« {p["sujet"]} » revient deux fois sous le même angle'); continue
        couples.add(c)
    manque = sorted(set(R) - vus)
    if manque: P.append(f'les entrées {", ".join(map(str, manque))} ne sont pas remplacées : toutes les vidéos pas encore fabriquées le sont')
    # jamais le même sujet deux fois de suite dans la grille refaite
    par_i = {n['index']: n for n in nouvelles if isinstance(n, dict) and isinstance(n.get('index'), int)}
    def sujet(i, x):
        n = par_i.get(i)
        if n: return DM.cle_sujet((n.get('preuve') or {}).get('sujet'))
        return DM.cle_sujet((x.get('preuve') or {}).get('sujet') or x.get('titre'))
    G = sorted(((int(x.get('jour') or 0), str(x.get('heure') or ''), i, x) for i, x in enumerate(e.get('plan') or [])
                if isinstance(x, dict) and not x.get('supprimee')), key=lambda t: (t[0], comptes_minutes(t[1])))
    for (_, _, i1, x1), (_, _, i2, x2) in zip(G, G[1:]):
        if (i1 in par_i or i2 in par_i) and sujet(i1, x1) and sujet(i1, x1) == sujet(i2, x2):
            P.append(f'le même sujet revient deux fois de suite (entrées {i1} et {i2}) : espace-les'); break
    return P

def comptes_minutes(h):
    import re
    m = re.match(r'(\d{1,2})\D*(\d{0,2})', str(h or ''))
    return int(m.group(1)) * 60 + int(m.group(2) or 0) if m else 0

def nouveau_plan(e, nouvelles):
    plan = json.loads(json.dumps(e.get('plan') or []))
    for n in nouvelles:
        i, x = n['index'], plan[n['index']]
        y = {'jour': x.get('jour'), 'heure': x.get('heure'), 'titre': n['titre'].strip(), 'format': n.get('format') or x.get('format'),
             'categorie': n.get('categorie'), 'style': n['style'], 'preuve': n['preuve'], 'refaite': '3.17'}
        if n.get('serie'): y['serie'] = n['serie']
        plan[i] = y
    return plan

def ecrire_etat(compte, dossier, chemin, valeur):
    f = pathlib.Path(dossier) / f'programme-{chemin}.tmp.json'
    f.write_text(json.dumps(valeur, ensure_ascii=False), encoding='utf-8')
    r = subprocess.run([sys.executable, str(RACINE / 'outils' / 'etat.py'), 'ecrire', chemin, '--fichier', str(f), '--compte', compte],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    f.unlink(missing_ok=True)
    if r.returncode or 'ok' not in r.stdout.split():
        raise SystemExit((r.stdout + r.stderr).strip() or f'Rien n’est écrit : {chemin} refusé.')

def refaire(compte, nouvelles):
    dossier = comptes.dossier(compte)
    e = lire_etat(dossier)
    P = problemes(dossier, e, nouvelles)
    if P: raise SystemExit('Rien n’est écrit : ' + ' ; '.join(P) + '.')
    if nouvelles:
        if 'plan_avant_3_17' not in e: ecrire_etat(compte, dossier, 'plan_avant_3_17', e.get('plan') or [])
        ecrire_etat(compte, dossier, 'plan', nouveau_plan(e, nouvelles))
    phrase = PHRASE if nouvelles else PHRASE_SANS_PROGRAMME
    total = len(e.get('plan') or [])
    ecrire_etat(compte, dossier, 'programme_refait', {**(e.get('programme_refait') or {}), 'statut': 'fait', 'date': aujourdhui().isoformat(),
                                                      'remplacees': len(nouvelles), 'gardees': total - len(nouvelles), 'phrase': phrase})
    return phrase

def main(argv=None):
    a = list(sys.argv[1:] if argv is None else argv)
    def valeur(nom):
        return a[a.index(nom) + 1] if nom in a and a.index(nom) + 1 < len(a) else None
    compte = valeur('--compte')
    if not compte: print(__doc__); return 1
    if '--a-refaire' in a:
        r = resume(comptes.dossier(compte))
        if '--json' in a: print(json.dumps(r, ensure_ascii=False, indent=1)); return 0
        print(f"{len(r['a_refaire'])} vidéo(s) du programme à refaire, {r['gardees']} gardée(s) ; carte : {r['carte']['prouves']} sujet(s) prouvé(s)")
        for x in r['a_refaire']: print(f"  [{x['index']}] jour {x['jour']} {x['heure']} : {x['titre']} ({x['style']})")
        return 0
    if '--refaire' in a:
        f = valeur('--fichier')
        if not f: print('Il faut --fichier <f.json>'); return 1
        nouvelles = json.loads(pathlib.Path(f).read_text(encoding='utf-8-sig') or '[]')
        print(refaire(compte, nouvelles))
        pathlib.Path(f).unlink(missing_ok=True)
        return 0
    print(__doc__); return 1

if __name__ == '__main__':
    sys.exit(main())
