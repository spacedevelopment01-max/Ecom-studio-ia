#!/usr/bin/env python3
"""Les heures de publication ajustées par Claude d'après les statistiques, avec des garde-fous que l'outil fait respecter.

  python3 outils/horaires.py --compte <c> etat                          -> les chiffres disponibles, et si un changement est permis
  python3 outils/horaires.py --compte <c> changer "19h30,12h30" --raison "phrase simple avec le chiffre"
  python3 outils/horaires.py --compte <c> verifier                      -> 14 jours après un changement : compare, et revient en arrière si c'est pire
  python3 outils/horaires.py --compte <c> revenir [--client]            -> remet les heures d'avant le dernier changement

Garde-fous : au moins 12 vidéos analysées sur au moins 14 jours ; un changement toutes les 2 semaines au plus ; chaque heure
bouge de 2 h au plus ; entre 7h00 et 23h00 ; 3 h d'écart au moins entre deux vidéos du jour ; les heures choisies à la main
par l'utilisateur ne bougent que s'il l'a permis (case de la page Programme). Seuls les jours du plan à venir sont recalés : les
vidéos déjà faites ou déjà envoyées gardent leur heure.
"""
import json, sys, time, datetime, pathlib, re, os
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
from systeme import lire_texte, ecrire_json, verrou

JOURS_ENTRE, MIN_VIDEOS, ECART_MAX, ECART_ENTRE = 14, 12, 120, 180

def minutes(h):
    m = re.match(r'\s*(\d{1,2})\s*[h:]\s*(\d{0,2})', str(h or ''))
    return int(m.group(1)) * 60 + int(m.group(2) or 0) if m else None
def texte(mn): return f"{mn // 60}h{mn % 60:02d}"
def maintenant(): return datetime.datetime.now()
def date(s):
    try: return datetime.datetime.fromisoformat(str(s).replace('Z', '+00:00')).replace(tzinfo=None)
    except Exception: return None

def charger(c):
    f = comptes.dossier(c) / 'etat.json'; return f, json.loads(lire_texte(f))
def sauver(f, e):
    ecrire_json(f, e)

def permis(e):
    a = e.get('horaires_auto') or {}
    return a['actif'] if 'actif' in a else (e.get('horaires') or {}).get('source') != 'tes heures'

def analysees(e):
    L = []
    for v in (e.get('videos') or {}).values():
        vues = (v.get('resultats') or {}).get('vues')
        try: vues = float(str(vues).replace(' ', '').replace(' ', ''))
        except Exception: continue
        d = date(v.get('publiee'))
        if v.get('analyse_auto') and d: L.append({'id': v['id'], 'vues': vues, 'publiee': d, 'heure': (v.get('publier') or {}).get('heure')})
    return sorted(L, key=lambda x: x['publiee'])

def jour_du_plan(e):
    try: return (maintenant().date() - datetime.date.fromisoformat(e['plan_debut'])).days + 1
    except Exception: return None

def recaler(e, nouvelles, avant):
    """Les idées à venir (après aujourd'hui) prennent les nouvelles heures : la première heure devient la première, la deuxième la deuxième
    (la même règle que « Tes heures à toi » dans app/serveur.mjs). Ne bougent pas : une vidéo tournée, une case retirée, et ce que le client
    a posé à une autre heure que celles de la chaîne (3.33 ; avant, sa vidéo de Noël à 15 h passait à l'heure de la chaîne)."""
    j0 = jour_du_plan(e) or 0; n = 0
    A, N = (sorted(m for m in map(minutes, L or []) if m is not None) for L in (avant, nouvelles))
    par_jour = {}
    for x in e.get('plan') or []:
        if int(x.get('jour', 0)) > j0 and not x.get('faite') and not x.get('supprimee'): par_jour.setdefault(int(x['jour']), []).append(x)
    for j, L in par_jour.items():
        # jamais deux vidéos dans la même case : une heure déjà tenue ce jour-là (une vidéo prête, une idée posée par le client) n'est pas prise
        tenues = {minutes(v['publier'].get('heure')) for v in (e.get('videos') or {}).values() if isinstance(v, dict) and isinstance(v.get('publier'), dict)
                  and not v.get('publiee') and str(v['publier'].get('jour')) == str(j)}
        tenues |= {minutes(x.get('heure')) for x in L if 'toi' in (x.get('par'), x.get('place')) and minutes(x.get('heure')) not in A}
        pris, reste = set(), []
        for x in sorted(L, key=lambda y: minutes(y.get('heure')) or 0):
            m = minutes(x.get('heure')); i = A.index(m) if m in A else None
            if i is not None and i < len(N) and i not in pris:
                pris.add(i)
                if N[i] not in tenues: x['heure'] = texte(N[i]); n += 1
            elif 'toi' not in (x.get('par'), x.get('place')): reste.append(x)
        libres = [i for i in range(len(N)) if i not in pris and N[i] not in tenues] if len(L) <= len(N) else []
        for x, i in zip(reste, libres): x['heure'] = texte(N[i]); n += 1
    return n

def bilan(e):
    A, a = analysees(e), e.get('horaires_auto') or {}
    dernier = date((a.get('dernier') or {}).get('date'))
    raisons = []
    if not permis(e): raisons.append("l'utilisateur a choisi ses heures lui-même et n'a pas permis à Claude de les changer")
    if len(A) < MIN_VIDEOS: raisons.append(f"{len(A)} vidéos analysées sur {MIN_VIDEOS} nécessaires")
    if A and (A[-1]['publiee'] - A[0]['publiee']).days < JOURS_ENTRE: raisons.append(f"les chiffres couvrent {(A[-1]['publiee'] - A[0]['publiee']).days} jours sur {JOURS_ENTRE} nécessaires")
    if dernier and (maintenant() - dernier).days < JOURS_ENTRE: raisons.append(f"dernier changement il y a {(maintenant() - dernier).days} jours (il faut {JOURS_ENTRE} jours)")
    par_heure = {}
    for x in A: par_heure.setdefault(x['heure'] or '?', []).append(x['vues'])
    return {'permis_maintenant': not raisons, 'pourquoi_pas': raisons, 'heures_actuelles': (e.get('horaires') or {}).get('heures', []),
            'videos_analysees': len(A), 'vues_moyennes_par_heure': {h: round(sum(v) / len(v)) for h, v in par_heure.items()}}

def changer(e, liste, raison, auto=True):
    b = bilan(e)
    if auto and not b['permis_maintenant']: sys.exit('Refusé : ' + ' ; '.join(b['pourquoi_pas']))
    avant = list((e.get('horaires') or {}).get('heures') or [])
    nouv = [texte(minutes(h)) for h in liste.split(',') if minutes(h) is not None]
    if len(nouv) != len(avant) or not avant: sys.exit(f'Refusé : il faut {len(avant)} heure(s), comme aujourd’hui.')
    for x, y in zip(sorted(avant, key=minutes), sorted(nouv, key=minutes)):
        if abs(minutes(x) - minutes(y)) > ECART_MAX: sys.exit(f'Refusé : {x} → {y} bouge de plus de 2 h.')
    if any(not 7 * 60 <= minutes(h) <= 23 * 60 for h in nouv): sys.exit('Refusé : les heures restent entre 7h00 et 23h00.')
    s = sorted(minutes(h) for h in nouv)
    if any(b2 - a2 < ECART_ENTRE for a2, b2 in zip(s, s[1:])): sys.exit('Refusé : il faut 3 h d’écart au moins entre deux vidéos du jour.')
    if sorted(nouv, key=minutes) == sorted(avant, key=minutes): sys.exit('Rien à changer.')
    if not raison.strip(): sys.exit('Refusé : écris la raison en une phrase simple (--raison).')
    h = e.setdefault('horaires', {}); h['heures'] = sorted(nouv, key=minutes); h['source'] = 'tes statistiques'
    h['pourquoi'] = raison.strip()
    a = e.setdefault('horaires_auto', {})
    a['dernier'] = {'date': maintenant().isoformat(timespec='seconds'), 'avant': avant, 'apres': h['heures'], 'raison': raison.strip(), 'evalue': False}
    a.setdefault('historique', []).append(dict(a['dernier']))
    return recaler(e, h['heures'], avant)

def revenir(e, raison):
    a = e.get('horaires_auto') or {}; d = a.get('dernier')
    if not d or not d.get('avant') or d.get('annule'): sys.exit('Aucun changement à défaire.')
    h = e.setdefault('horaires', {}); h['heures'] = d['avant']; h['pourquoi'] = raison
    d['annule'] = {'date': maintenant().isoformat(timespec='seconds'), 'raison': raison}; d['evalue'] = True
    a.setdefault('historique', []).append({'date': d['annule']['date'], 'avant': d['apres'], 'apres': d['avant'], 'raison': raison})
    return recaler(e, h['heures'], d.get('apres'))

def verifier(e):
    a = e.get('horaires_auto') or {}; d = a.get('dernier'); t = date((d or {}).get('date'))
    if not d or d.get('evalue') or not t: return 'Aucun changement à évaluer.'
    # 3.33 : le client a choisi d'autres heures depuis : elles priment, il n'y a plus rien à évaluer ni à défaire
    if sorted(map(minutes, (e.get('horaires') or {}).get('heures') or [])) != sorted(map(minutes, d.get('apres') or [])):
        d['evalue'] = True; d['remplace'] = True; return 'Les heures ont changé depuis (choix du client) : rien à évaluer.'
    if (maintenant() - t).days < JOURS_ENTRE: return f'Trop tôt : changement fait il y a {(maintenant() - t).days} jours.'
    A = analysees(e)
    avant = [x['vues'] for x in A if t - datetime.timedelta(days=JOURS_ENTRE) <= x['publiee'] < t]
    apres = [x['vues'] for x in A if x['publiee'] >= t]
    if len(avant) < 5 or len(apres) < 5: return f'Pas encore assez de vidéos analysées ({len(avant)} avant, {len(apres)} après ; 5 de chaque).'
    m1, m2 = sum(avant) / len(avant), sum(apres) / len(apres)
    d['evalue'] = True; d['resultat'] = {'vues_avant': round(m1), 'vues_apres': round(m2)}
    if m2 < 0.9 * m1:
        revenir(e, f"Les nouvelles heures ont fait {round(100 * (1 - m2 / m1))} % de vues en moins : Clap est revenu aux anciennes.")
        return f'Moins bien ({round(m2)} vues contre {round(m1)}) : retour aux anciennes heures.'
    return f'Gardées : {round(m2)} vues en moyenne contre {round(m1)} avant.'

def main():
    a = sys.argv[1:]
    if '--compte' not in a or len(a) < 3: print(__doc__); sys.exit(1)
    c = a[a.index('--compte') + 1]; reste = [x for i, x in enumerate(a) if x != '--compte' and (i == 0 or a[i - 1] != '--compte')]
    # lu, changé et écrit sous le verrou d'etat.json (comme le serveur et etat.py) : jamais une écriture du serveur effacée
    with verrou(comptes.dossier(c) / 'etat.json'): _main(a, c, reste)

def _main(a, c, reste):
    f, e = charger(c); cmd = reste[0]
    if cmd == 'etat': print(json.dumps(bilan(e), ensure_ascii=False, indent=1)); return
    if cmd == 'changer':
        raison = a[a.index('--raison') + 1] if '--raison' in a else ''
        n = changer(e, reste[1], raison); sauver(f, e); print(f"Heures changées : {', '.join(e['horaires']['heures'])} ({n} vidéos du plan recalées)"); return
    if cmd == 'verifier': r = verifier(e); sauver(f, e); print(r); return
    if cmd == 'revenir':
        n = revenir(e, 'Tu es revenu aux heures d’avant.' if '--client' in a else 'Retour aux heures d’avant.'); sauver(f, e); print(f'Heures remises : {", ".join(e["horaires"]["heures"])} ({n} vidéos du plan recalées)'); return
    print(__doc__); sys.exit(1)

if __name__ == '__main__': main()
