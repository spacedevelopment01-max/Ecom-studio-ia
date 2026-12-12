#!/usr/bin/env python3
"""La stabilité du juge du début (3.21, audit des deux premières secondes) : la même vidéo jugée plusieurs fois, sans rien changer
à la vidéo, pour savoir si sa note veut dire quelque chose. Gratuit (l'abonnement Claude), quelques minutes par passage.

  python3 outils/juge_stabilite.py --compte <compte> --video <id> [--fois 5] [--ancien | --nouveau | --les-deux] [--paralleles 2] [--nom <clé>]
  (--nom range le résultat du nouveau juge sous une autre clé, pour comparer deux versions de ses consignes)

Écrit <dossier>/controle/stabilite.json = {date, fois, ancien: {notes, moyenne, ecart, min, max, part_8, passages}, nouveau: {…,
valides, compris_moyen, reste}} et l'affiche. Une note qui varie de plus d'un point d'un passage à l'autre ne doit jamais décider
seule : c'est pourquoi le juge de 3.21 valide sur « reste + compris + attente + note ».
Le jugement de la vidéo (debut-jugement.json) et ses montages gardés ne sont pas touchés.
"""
import json, pathlib, statistics, sys, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import juge_debut as JD
from systeme import ecrire_json, lire_texte

def resume(L, nouveau):
    notes = [x['note'] for x in L if x]
    if not notes: return {'notes': [], 'erreurs': len(L)}
    r = {'notes': notes, 'moyenne': round(statistics.mean(notes), 2), 'ecart': round(statistics.pstdev(notes), 2), 'min': min(notes), 'max': max(notes),
         'part_8': round(sum(n >= JD.NOTE_MIN for n in notes) / len(notes), 2), 'erreurs': len(L) - len(notes),
         'passages': [{k: x.get(k) for k in ('note', 'arret', 'compris', 'compris_muet', 'attente_coherente', 'premiere_preuve', 'valide', 'contradiction', 'ressenti', 'defaut', 'a_changer', 'flou_2s')
                       if k in x} | ({'vu_muet': (x.get('spectateurs') or {}).get('muet', {}).get('vu'), 'vu_son': (x.get('spectateurs') or {}).get('son', {}).get('vu')} if nouveau else {})
                      for x in L if x]}
    if nouveau:
        ok = [x for x in L if x]
        r.update({'valides': round(sum(bool(x.get('valide')) for x in ok) / len(ok), 2), 'compris_moyen': round(statistics.mean(JD.nombre(x.get('compris')) for x in ok), 2),
                  'reste': round(sum(JD.nombre(x.get('arret')) >= JD.ENVIE_MIN for x in ok) / len(ok), 2), 'envie_moyenne': round(sum(JD.nombre(x.get('arret')) for x in ok) / len(ok), 2)})
    return r

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    compte, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    fois = int(a[a.index('--fois') + 1]) if '--fois' in a else 5
    par = int(a[a.index('--paralleles') + 1]) if '--paralleles' in a else 2
    quoi = ['ancien'] if '--ancien' in a else ['nouveau'] if '--nouveau' in a else ['ancien', 'nouveau']
    base, v, d, V = JD.infos(compte, vid)
    f = d / 'controle' / 'stabilite.json'
    try: S = json.loads(lire_texte(f))
    except Exception: S = {}
    S.update({'date': time.strftime('%Y-%m-%d %H:%M'), 'fois': fois, 'empreinte': JD.empreinte(V)})
    nom = a[a.index('--nom') + 1] if '--nom' in a else None
    for q in quoi:
        cle = nom if (nom and q == 'nouveau') else q
        def un(i):
            t0 = time.time()
            j, err = (JD.juger_ancien(compte, vid, d, v, V) if q == 'ancien' else JD.juger_aveugle(compte, vid, d, v, V, dire=lambda *_: None))
            print(f'  {vid} · {q} {i + 1}/{fois} : ' + (f"{j['note']}/10" + (f", compris {j.get('compris')}, valide {j.get('valide')}" if q == 'nouveau' else '') if j else f'échec ({err})')
                  + f' ({int(time.time() - t0)} s)', flush=True)
            return j
        # l'ancien juge lit sa planche dans controle/ sous un seul nom : ses passages se font l'un après l'autre
        with ThreadPoolExecutor(1 if q == 'ancien' else par) as ex: L = list(ex.map(un, range(fois)))
        S[cle] = resume(L, q == 'nouveau')
        ecrire_json(f, S, ensure_ascii=False, indent=1)
    for q in quoi:
        q = nom if (nom and q == 'nouveau') else q
        r = S.get(q) or {}
        if r.get('notes'):
            print(f"{vid} · {q} : notes {r['notes']} — moyenne {r['moyenne']}, écart {r['ecart']}, de {r['min']} à {r['max']}, {int(r['part_8'] * 100)} % à 8 ou plus"
                  + (f", validé {int(r['valides'] * 100)} %, compris {r['compris_moyen']}, reste {int(r['reste'] * 100)} %" if 'valides' in r else ''))

if __name__ == '__main__': main()
