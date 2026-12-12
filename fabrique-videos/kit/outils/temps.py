"""Le temps de chaque étape d'une vidéo, mesuré sur cet ordinateur (gratuit, rien ne sort de l'ordinateur).

Depuis 3.21 (audit « 2 secondes », point 6 : « mesurer d'abord ») : chaque outil lourd de Clap note, à la fin, combien de
temps il a pris, combien de ce temps il a passé à attendre son tour (une autre vidéo au montage, une voix gratuite), la
mémoire la plus haute utilisée, s'il a réussi, et le nombre d'appels à un juge (Claude). Les étapes :
  recherche   outils/decortiquer.py, outils/demande.py
  juge        outils/juge_accroches.py, outils/juge_clarte.py, outils/juge_debut.py (les appels au modèle sont comptés)
  voix        outils/voix.py (la voix, gratuite ou payée)
  alignement  outils/prepare.py (la voix calée mot par mot)
  ouverture   outils/rendu.py --debut (les premières secondes seules, pour comparer des débuts)
  brouillon   outils/rendu.py --brouillon
  rendu       outils/rendu.py (le montage complet)
  controle    outils/verifier.py
  ecriture    le serveur note la demande entière (nouvelle_video…) : c'est le temps de Claude, outils compris
Chaque mesure est une ligne de donnees/temps-etapes.jsonl : {date, etape, s, attente, ok, memoire_mo, appels, video,
froid, machine}. « froid » = la première fois de cette étape depuis plus de 30 minutes (modèles et moteur pas encore en
mémoire) ; « machine » = processeur seul ou carte graphique, mémoire, cœurs.

Commandes :
  python3 outils/temps.py --rapport [--depuis AAAA-MM-JJ] [--jusqu-a AAAA-MM-JJ] [--json]
      médiane et 95e centile par étape, séparés à froid / à chaud, attentes, échecs, appels au modèle par vidéo prête
  python3 outils/temps.py --comparer AAAA-MM-JJ [--json]
      avant ce jour / à partir de ce jour, sur cet ordinateur (même machine, mêmes étapes)
  python3 outils/temps.py --effacer
      efface toutes les mesures (elles ne contiennent ni texte, ni voix, ni clé)
"""
import json, os, statistics, sys, time, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from systeme import RACINE

FICHIER = RACINE / 'donnees' / 'temps-etapes.jsonl'
FROID_S = 30 * 60
APPELS = 0          # appels au juge (Claude) pendant ce programme : chaque juge l'augmente


def appel():
    """un juge vient d'appeler le modèle"""
    global APPELS
    APPELS += 1


def machine():
    """ce qu'on sait de l'ordinateur sans rien lancer : la voix gratuite l'a déjà mesuré"""
    try: v = json.loads((RACINE / 'donnees' / 'voix-libre.json').read_text(encoding='utf-8'))
    except Exception: v = {}
    return {'carte': 'graphique' if v.get('appareil') in ('cuda', 'gpu', 'carte') or v.get('carte') else 'processeur',
            'memoire_go': v.get('ram_go'), 'coeurs': v.get('coeurs') or os.cpu_count()}


def lire(f=None):
    f = pathlib.Path(f or FICHIER)
    if not f.exists(): return []
    out = []
    for l in f.read_text(encoding='utf-8').splitlines():
        try:
            m = json.loads(l)
            if isinstance(m, dict) and m.get('etape') and isinstance(m.get('s'), (int, float)): out.append(m)
        except Exception: pass
    return out


def memoire_mo():
    """la mémoire la plus haute utilisée par ce programme et ceux qu'il a lancés (inconnue sous Windows)"""
    try:
        import resource
        a = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss; b = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
        k = 1 / (1024 * 1024) if sys.platform == 'darwin' else 1 / 1024   # octets sur Mac, kilo-octets ailleurs
        return round(max(a, b) * k)
    except Exception: return None


def noter(etape, s, attente=0.0, ok=True, video=None, appels=0, f=None, maintenant=None):
    """ajoute une mesure ; ne fait jamais échouer l'outil qui l'appelle"""
    try:
        f = pathlib.Path(f or FICHIER); f.parent.mkdir(parents=True, exist_ok=True)
        t = maintenant or time.time()
        froid = not any(m['etape'] == etape and 0 <= t - m.get('t', 0) < FROID_S for m in lire(f)[-200:])
        m = {'date': time.strftime('%Y-%m-%dT%H:%M:%S', time.localtime(t)), 't': round(t, 1), 'etape': etape,
             's': round(max(0.0, float(s) - float(attente)), 1), 'attente': round(float(attente), 1), 'ok': bool(ok), 'memoire_mo': memoire_mo(),
             'appels': appels, 'video': video, 'froid': froid, 'machine': machine()}
        with open(f, 'a', encoding='utf-8') as o: o.write(json.dumps(m, ensure_ascii=False) + '\n')
        return m
    except Exception: return None


def video_des_arguments(argv):
    """l'id de la vidéo : --video <id>, sinon le nom du dossier donné en premier (…/videos/<id>)"""
    if '--video' in argv:
        i = argv.index('--video')
        if i + 1 < len(argv): return argv[i + 1]
    for a in argv[1:]:
        if not a.startswith('-'):
            p = pathlib.Path(a)
            if p.parent.name == 'videos': return p.name
            break
    return None


def mesurer(etape, main):
    """lance main() et note son temps, même s'il échoue ; le résultat de main() est rendu tel quel"""
    import systeme
    debut = time.time(); ok = True
    try:
        r = main()
        if isinstance(r, int) and r: ok = False
        return r
    except SystemExit as e:
        ok = e.code in (None, 0); raise
    except BaseException:
        ok = False; raise
    finally:
        nom = etape(sys.argv) if callable(etape) else etape
        if nom: noter(nom, time.time() - debut, getattr(systeme, 'ATTENTE', 0.0), ok, video_des_arguments(sys.argv), APPELS)


def centile(v, p):
    """centile par interpolation linéaire (p de 0 à 100)"""
    v = sorted(v)
    if not v: return None
    if len(v) == 1: return v[0]
    k = (len(v) - 1) * p / 100; i = int(k); j = min(i + 1, len(v) - 1)
    return v[i] + (v[j] - v[i]) * (k - i)


def resume(ms):
    s = [m['s'] for m in ms if m.get('ok')]
    return {'n': len(ms), 'reussies': len(s), 'echecs': len(ms) - len(s),
            'mediane': round(statistics.median(s), 1) if s else None, 'p95': round(centile(s, 95), 1) if s else None,
            'attente_mediane': round(statistics.median([m.get('attente', 0) for m in ms]), 1) if ms else None,
            'memoire_max_mo': max([m['memoire_mo'] for m in ms if m.get('memoire_mo')] or [None], key=lambda x: x or 0)}


def rapport(ms):
    """par étape : tout, à froid, à chaud ; et les appels au modèle par vidéo"""
    etapes = {}
    for m in ms: etapes.setdefault(m['etape'], []).append(m)
    out = {'etapes': {}, 'machines': sorted({json.dumps(m.get('machine') or {}, sort_keys=True) for m in ms})}
    for e, l in sorted(etapes.items()):
        out['etapes'][e] = {'tout': resume(l), 'froid': resume([m for m in l if m.get('froid')]),
                            'chaud': resume([m for m in l if not m.get('froid')])}
    par_video = {}
    for m in ms:
        if m.get('video'): par_video.setdefault(m['video'], 0); par_video[m['video']] += m.get('appels') or 0
    out['appels_par_video'] = {'videos': len(par_video), 'mediane': statistics.median(par_video.values()) if par_video else None}
    out['machines'] = [json.loads(x) for x in out['machines']]
    return out


def filtrer(ms, depuis=None, jusqu_a=None):
    return [m for m in ms if (not depuis or m['date'][:10] >= depuis) and (not jusqu_a or m['date'][:10] < jusqu_a)]


def comparer(ms, jour):
    """avant / après un jour, sur la même machine (la dernière vue), étape par étape"""
    mach = json.dumps((ms[-1].get('machine') if ms else {}) or {}, sort_keys=True)
    ms = [m for m in ms if json.dumps(m.get('machine') or {}, sort_keys=True) == mach]
    av, ap = rapport(filtrer(ms, jusqu_a=jour)), rapport(filtrer(ms, depuis=jour))
    out = {}
    for e in sorted(set(av['etapes']) | set(ap['etapes'])):
        a = av['etapes'].get(e, {}).get('tout', {}); b = ap['etapes'].get(e, {}).get('tout', {})
        out[e] = {'avant': {k: a.get(k) for k in ('n', 'mediane', 'p95', 'echecs')},
                  'apres': {k: b.get(k) for k in ('n', 'mediane', 'p95', 'echecs')}}
    return out


NOMS = {'recherche': 'Recherche', 'juge': 'Juges', 'voix': 'Voix', 'alignement': 'Alignement de la voix',
        'ouverture': 'Montage du début seul', 'brouillon': 'Brouillon', 'rendu': 'Montage complet', 'controle': 'Contrôle'}


def duree(s):
    if s is None: return '—'
    return f'{s:.0f} s' if s < 90 else f'{s / 60:.1f} min'


def main():
    a = sys.argv
    if '--effacer' in a:
        FICHIER.unlink(missing_ok=True); print('Mesures effacées.'); return
    val = lambda k: a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else None
    ms = filtrer(lire(), val('--depuis'), val('--jusqu-a'))
    if '--comparer' in a:
        r = comparer(ms, val('--comparer'))
        if '--json' in a: print(json.dumps(r, ensure_ascii=False, indent=1)); return
        for e, x in r.items():
            print(f"{NOMS.get(e.split(':')[0], e)} ({e}) : avant {duree(x['avant']['mediane'])} (95 % sous {duree(x['avant']['p95'])}, {x['avant']['n']} mesures)"
                  f" → après {duree(x['apres']['mediane'])} (95 % sous {duree(x['apres']['p95'])}, {x['apres']['n']} mesures)")
        return
    if '--rapport' in a or len(a) == 1:
        r = rapport(ms)
        if '--json' in a: print(json.dumps(r, ensure_ascii=False, indent=1)); return
        if not ms: print('Aucune mesure encore : elles se prennent toutes seules à chaque vidéo.'); return
        for e, x in r['etapes'].items():
            t = x['tout']
            print(f"{NOMS.get(e.split(':')[0], e)} ({e}) : médiane {duree(t['mediane'])}, 95 % sous {duree(t['p95'])}, "
                  f"{t['n']} mesures, {t['echecs']} échec(s), attente médiane {duree(t['attente_mediane'])}"
                  f"{', mémoire max ' + str(t['memoire_max_mo']) + ' Mo' if t['memoire_max_mo'] else ''} ; "
                  f"à froid {duree(x['froid']['mediane'])}, à chaud {duree(x['chaud']['mediane'])}")
        print(f"Appels au juge par vidéo (médiane) : {r['appels_par_video']['mediane']} sur {r['appels_par_video']['videos']} vidéo(s)")
        return
    print(__doc__)


if __name__ == '__main__': main()
