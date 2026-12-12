#!/usr/bin/env python3
"""Les vrais chiffres des réseaux, et ce qu'ils apprennent à Clap (3.21, audit des deux premières secondes). Gratuit, sans IA.

  python3 outils/mesures.py --ranger --compte <c> --video <id> --reseau youtube|tiktok|instagram [--vues N] [--reste %]
          [--fin %] [--duree-moyenne s] [--depart s] [--courbe "0:100,1:82,2:74,…"] [--date AAAA-MM-JJ] [--estime] [--publiee AAAA-MM-JJ]
  (l'âge de la vidéo est noté : relève ses chiffres à J+3, puis à J+7 ; les bilans comparent des vidéos au même âge)
  python3 outils/mesures.py --causes --compte <c> --video <id> [--reseau …]
  python3 outils/mesures.py --juge --compte <c>
  python3 outils/mesures.py --diversite --compte <c> [--json]

--ranger : range les chiffres d'un réseau dans <dossier>/mesures.json = {reseaux: {youtube: [{date, vues, reste, fin,
  duree_moyenne, depart, courbe, rendu, experience?, paire?, groupe?}, …]}}. Un chiffre absent reste null (jamais deviné ni mis à 0) ; « rendu » est
  l'empreinte de la vidéo publiée (video.mp4) : des chiffres pris sur un autre montage ne se mélangent pas.
  Les noms suivent les réseaux : « reste » = % des gens restés au lieu de faire défiler (YouTube : « ont continué à
  regarder », TikTok : 100 − « ont fait défiler » quand il est donné), « fin » = % jusqu'au bout, « courbe » = la courbe de
  rétention, seconde par seconde, en %.
--causes : les moments où la courbe tombe le plus (la plus forte pente par seconde), et pour chacun la phrase dite et le plan
  à l'image à cet instant (phrases.txt et les débuts de plans du story-board) : là où il faut regarder, jamais une certitude.
--juge : le juge du début confronté aux vrais chiffres : sur les vidéos qui ont à la fois un jugement (debut-jugement.json) et un
  « reste », l'accord de rang (Spearman) entre la note du juge et « reste ». Moins de 5 vidéos : rien n'est conclu (c'est écrit).
--diversite : les 20 dernières vidéos de la chaîne : ce qui revient trop (style, levier et sentiment de l'accroche, ambiance de
  musique, mécanisme, catégorie) ; au-delà de 40 % pour un même choix (et au moins 4 fois), Clap le varie à la prochaine.
"""
import hashlib, json, pathlib, re, statistics, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
from systeme import lire_texte, ecrire_json

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

RESEAUX = ('youtube', 'tiktok', 'instagram')
CHAMPS = ('vues', 'reste', 'fin', 'duree_moyenne', 'depart', 'courbe')
MIN_JUGE = 5        # vidéos jugées ET mesurées avant de dire quoi que ce soit sur le juge
TROP = 0.4          # part d'un même choix sur les 20 dernières vidéos au-delà de laquelle il faut varier
DERNIERES = 20


def nombre(x):
    if x is None or x == '': return None
    try: return float(str(x).replace(',', '.').replace('%', '').strip())
    except Exception: return None


def lire_courbe(s):
    """« 0:100,1:82,2:74 » → [[0, 100], [1, 82], [2, 74]] (triée, les points illisibles laissés de côté)"""
    if not s: return None
    pts = []
    for morceau in str(s).split(','):
        if ':' not in morceau: continue
        a, b = morceau.split(':', 1)
        t, p = nombre(a), nombre(b)
        if t is not None and p is not None and 0 <= p <= 1000: pts.append([t, p])   # au-dessus de 100 : des passages revus
    return sorted(pts) or None


def empreinte(fichier):
    p = pathlib.Path(fichier)
    if not p.exists(): return None
    h = hashlib.sha1()
    with open(p, 'rb') as f:
        for bloc in iter(lambda: f.read(1 << 20), b''): h.update(bloc)
    return h.hexdigest()[:16]


def lire(d):
    f = pathlib.Path(d) / 'mesures.json'
    try: m = json.loads(lire_texte(f))
    except Exception: m = {}
    m.setdefault('reseaux', {})
    return m


def age_jours(publiee, date):
    """l'âge de la vidéo le jour de la mesure, en jours (None si la date de publication est inconnue)"""
    import datetime
    try: return (datetime.date.fromisoformat(str(date)[:10]) - datetime.date.fromisoformat(str(publiee)[:10])).days
    except Exception: return None


def a_age(m, jours, reseau=None, marge=1):
    """la mesure prise à J+jours (à un jour près ; la plus proche), d'un réseau, sinon YouTube d'abord : un bilan compare des
    vidéos au même âge (audit : relevé à J+3, consolidé à J+7)"""
    for r in ([reseau] if reseau else RESEAUX):
        L = [l for l in (m.get('reseaux') or {}).get(r) or [] if isinstance(l.get('age_jours'), int) and abs(l['age_jours'] - jours) <= marge]
        if L: return r, min(L, key=lambda l: abs(l['age_jours'] - jours))
    return None, None


def ranger(d, reseau, valeurs, date=None, estime=False, publiee=None):
    """un chiffre absent reste null, 0 reste 0, au-dessus de 100 reste tel quel (relectures), et un chiffre lu à l'œil sur une
    courbe est marqué « estime » : quatre situations distinctes (audit, point 8)"""
    if reseau not in RESEAUX: raise ValueError(f'réseau inconnu : {reseau} (youtube, tiktok ou instagram)')
    m = lire(d)
    ligne = {'date': date or time.strftime('%Y-%m-%d'), **{k: valeurs.get(k) for k in CHAMPS}, 'rendu': empreinte(pathlib.Path(d) / 'video.mp4')}
    if estime: ligne['estime'] = True
    ligne['age_jours'] = age_jours(publiee, ligne['date'])
    ligne.update(etiquette(d) or {})
    m['reseaux'].setdefault(reseau, []).append(ligne)
    ecrire_json(pathlib.Path(d) / 'mesures.json', m)
    return ligne


ETIQUETTE = ('experience', 'paire', 'groupe', 'variable')

def etiquette(d):
    """l'expérience par paires dont la vidéo fait partie ({experience, paire, groupe A|B, variable}), ou None"""
    try: e = json.loads(lire_texte(pathlib.Path(d) / 'experience.json'))
    except Exception: return None
    return {k: e.get(k) for k in ETIQUETTE} if e.get('experience') else None


def etiqueter(d, e):
    """pose (ou retire, e = None) l'étiquette d'expérience de la vidéo, et la recopie dans chaque ligne de ses chiffres
    déjà rangée : on sait toujours de quelle expérience et de quel groupe vient un chiffre"""
    d = pathlib.Path(d); f = d / 'experience.json'
    if e: ecrire_json(f, {k: e.get(k) for k in ETIQUETTE})
    elif f.exists(): f.unlink()
    if not (d / 'mesures.json').exists(): return
    m = lire(d)
    for L in m['reseaux'].values():
        for l in L:
            for k in ETIQUETTE: l.pop(k, None)
            if e: l.update({k: e.get(k) for k in ETIQUETTE})
    ecrire_json(d / 'mesures.json', m)


def derniere(m, reseau=None):
    """la mesure la plus récente (d'un réseau, sinon de n'importe lequel, YouTube d'abord)"""
    for r in ([reseau] if reseau else RESEAUX):
        L = (m.get('reseaux') or {}).get(r) or []
        if L: return r, L[-1]
    return None, None


# ---------- les causes de départ ----------

def lire_phrases(d):
    """phrases.txt : « 0.93-  3.06 neuf randonneurs… » → [(debut, fin, phrase)]"""
    L = []
    try: txt = lire_texte(pathlib.Path(d) / 'phrases.txt')
    except Exception: return L
    for ligne in txt.splitlines():
        x = re.match(r'\s*([\d.]+)\s*-\s*([\d.]+)\s+(.*)', ligne)
        if x: L.append((float(x.group(1)), float(x.group(2)), x.group(3).strip()))
    return L


def chutes(courbe, n=3):
    """les n plus fortes pertes par seconde : [(t_debut, t_fin, points perdus par seconde)]"""
    if not courbe or len(courbe) < 2: return []
    pentes = []
    for (t0, p0), (t1, p1) in zip(courbe, courbe[1:]):
        if t1 > t0 and p0 > p1: pentes.append((t0, t1, round((p0 - p1) / (t1 - t0), 1)))
    return sorted(pentes, key=lambda x: -x[2])[:n]


def causes(d, v, reseau=None):
    r, mes = derniere(lire(d), reseau)
    if not mes: return {'reseau': None, 'chutes': [], 'note': 'aucune mesure rangée pour cette vidéo'}
    phrases = lire_phrases(d)
    plans = [(nombre(x.get('t')), x.get('image') or x.get('phrase')) for x in (v.get('texte') or []) if isinstance(x, dict) and nombre(x.get('t')) is not None]
    sortie = []
    for t0, t1, pente in chutes(mes.get('courbe')):
        tm = (t0 + t1) / 2   # le milieu de la chute : ce qu'on entendait et voyait pendant que les gens partaient
        dite = next((p for a, b, p in phrases if a <= tm + 0.01 and tm < b), None) or next((p for a, b, p in phrases if a >= tm), None)
        plan = None
        for t, img in plans:
            if t <= tm + 0.01: plan = img
        sortie.append({'de': t0, 'a': t1, 'perte_par_seconde': pente, 'phrase': dite, 'plan': plan})
    dep = nombre(mes.get('depart'))
    note = ''
    if not sortie and dep is not None:
        dite = next((p for a, b, p in phrases if a <= dep < b), None)
        sortie.append({'de': dep, 'a': dep, 'perte_par_seconde': None, 'phrase': dite, 'plan': None})
        note = 'seule la seconde du plus gros départ est connue (pas de courbe)'
    return {'reseau': r, 'rendu_mesure': mes.get('rendu'), 'rendu_actuel': empreinte(pathlib.Path(d) / 'video.mp4'), 'chutes': sortie, 'note': note}


# ---------- le juge confronté aux vrais chiffres ----------

def rangs(x):
    ordre = sorted(range(len(x)), key=lambda i: x[i])
    r = [0.0] * len(x); i = 0
    while i < len(x):
        j = i
        while j + 1 < len(x) and x[ordre[j + 1]] == x[ordre[i]]: j += 1
        for k in range(i, j + 1): r[ordre[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def spearman(a, b):
    if len(a) < 3: return None
    ra, rb = rangs(a), rangs(b)
    try: return round(statistics.correlation(ra, rb), 2)
    except Exception: return None


def juge_et_chiffres(compte):
    d = comptes.dossier(compte)
    e = json.loads(lire_texte(d / 'etat.json'))
    lignes = []
    for vid, v in (e.get('videos') or {}).items():
        try: jd = json.loads(lire_texte(d / 'videos' / vid / 'debut-jugement.json'))
        except Exception: jd = {}
        note = nombre(jd.get('note'))
        if note is None: continue
        _, mes = derniere(lire(d / 'videos' / vid))
        reste = nombre((mes or {}).get('reste'))
        if reste is None: reste = nombre((v.get('resultats') or {}).get('reste'))
        if reste is not None: lignes.append((vid, note, reste))
    rho = spearman([l[1] for l in lignes], [l[2] for l in lignes]) if len(lignes) >= MIN_JUGE else None
    if len(lignes) < MIN_JUGE: avis = f'{len(lignes)} vidéo(s) jugée(s) et mesurée(s) : il en faut {MIN_JUGE} pour dire si le juge voit juste.'
    elif rho is None: avis = 'les chiffres ne permettent pas de calcul (tous égaux).'
    elif rho >= 0.5: avis = f'le juge voit plutôt juste (accord de rang {rho}) : ses notes suivent ce que les gens font.'
    elif rho >= 0.2: avis = f'le juge voit juste en partie (accord de rang {rho}) : à surveiller.'
    else: avis = f'le juge ne suit pas les vrais chiffres (accord de rang {rho}) : ses consignes sont à revoir avec ces vidéos.'
    return {'videos': [{'id': a, 'note_juge': b, 'reste': c} for a, b, c in lignes], 'accord_rang': rho, 'avis': avis}


# ---------- la diversité des dernières vidéos ----------

def date_de(v):
    return str(v.get('publiee') or v.get('cree') or v.get('date') or '')


def diversite(compte):
    d = comptes.dossier(compte)
    e = json.loads(lire_texte(d / 'etat.json'))
    vids = sorted(((date_de(v), vid, v) for vid, v in (e.get('videos') or {}).items() if v.get('texte')), reverse=True)[:DERNIERES]
    def acc(v):
        a = v.get('accroches') or []; i = v.get('accroche_choisie')
        return a[i] if isinstance(i, int) and 0 <= i < len(a) and isinstance(a[i], dict) else {}
    def ambiance(vid):
        try: return ((json.loads(lire_texte(d / 'videos' / vid / 'config.json')).get('musique') or {}).get('ambiance'))
        except Exception: return None
    axes = {'style': lambda vid, v: v.get('style'), 'categorie': lambda vid, v: v.get('categorie'),
            'levier': lambda vid, v: acc(v).get('levier'), 'sentiment': lambda vid, v: acc(v).get('sentiment'),
            'mecanisme': lambda vid, v: acc(v).get('mecanisme'), 'musique': lambda vid, v: ambiance(vid)}
    sortie = {'videos': len(vids), 'axes': {}, 'a_varier': []}
    for nom, f in axes.items():
        vals = [x for x in (f(vid, v) for _, vid, v in vids) if x]
        compte_ = {}
        for x in vals: compte_[x] = compte_.get(x, 0) + 1
        sortie['axes'][nom] = dict(sorted(compte_.items(), key=lambda kv: -kv[1]))
        for x, n in compte_.items():
            if n >= 4 and vals and n / len(vals) > TROP:
                sortie['a_varier'].append({'axe': nom, 'choix': x, 'fois': n, 'sur': len(vals)})
    return sortie


def main():
    a = sys.argv[1:]
    def opt(k, defaut=None): return a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else defaut
    compte = opt('--compte')
    if not compte or not any(k in a for k in ('--ranger', '--causes', '--juge', '--diversite')): print(__doc__); sys.exit(1)
    d = comptes.dossier(compte)
    if '--ranger' in a or '--causes' in a:
        vid = opt('--video')
        if not vid or not (d / 'videos' / vid).is_dir(): print('Vidéo introuvable.'); sys.exit(2)
        D = d / 'videos' / vid
    if '--ranger' in a:
        valeurs = {'vues': nombre(opt('--vues')), 'reste': nombre(opt('--reste')), 'fin': nombre(opt('--fin')),
                   'duree_moyenne': nombre(opt('--duree-moyenne')), 'depart': nombre(opt('--depart')), 'courbe': lire_courbe(opt('--courbe'))}
        try: pub = ((json.loads(lire_texte(d / 'etat.json')).get('videos') or {}).get(vid) or {}).get('publiee')
        except Exception: pub = None
        try: l = ranger(D, opt('--reseau', ''), valeurs, opt('--date'), estime='--estime' in a, publiee=opt('--publiee') or pub)
        except ValueError as x: print(x); sys.exit(2)
        print(json.dumps(l, ensure_ascii=False))
        return
    if '--causes' in a:
        e = json.loads(lire_texte(d / 'etat.json'))
        r = causes(D, (e.get('videos') or {}).get(vid) or {}, opt('--reseau'))
        if r.get('rendu_mesure') and r.get('rendu_actuel') and r['rendu_mesure'] != r['rendu_actuel']:
            r['note'] = (r.get('note') + ' ; ' if r.get('note') else '') + 'attention : ces chiffres viennent d’un autre montage que la vidéo actuelle'
        print(json.dumps(r, ensure_ascii=False, indent=1))
        return
    if '--juge' in a:
        print(json.dumps(juge_et_chiffres(compte), ensure_ascii=False, indent=1))
        return
    r = diversite(compte)
    if '--json' in a: print(json.dumps(r, ensure_ascii=False, indent=1)); return
    print(f"Les {r['videos']} dernières vidéos :")
    for nom, c in r['axes'].items(): print(f'  {nom} : ' + (', '.join(f'{k} ×{n}' for k, n in c.items()) or '—'))
    for x in r['a_varier']: print(f"  ⚠️ {x['axe']} « {x['choix']} » revient {x['fois']} fois sur {x['sur']} : à varier.")
    if not r['a_varier']: print('  Rien ne revient trop.')


if __name__ == '__main__':
    main()
