#!/usr/bin/env python3
"""Les images du story-board, une fois la vidéo montée : pour chaque plan, l'image de la vraie vidéo au milieu de ce plan.
  python3 outils/apercus_plans.py <dossier de la vidéo> <plans.json>
<plans.json> : la liste des phrases dites sous chaque plan, dans l'ordre (["phrase 1", "phrase 2", …]).
Le moment de chaque plan vient de minutage.json (chaque mot du texte avec son temps) : les mots des phrases sont suivis un à
un. Si le minutage manque ou ne colle pas aux phrases, les plans sont répartis à parts égales sur la durée de la vidéo.
Écrit <dossier>/plans/plan-01.jpg… et affiche sur la sortie : {"t": [début de chaque plan, en secondes], "images": [noms]}.
Gratuit : aucune IA, seulement FFmpeg.
"""
import json, re, subprocess, sys, pathlib, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import systeme


def mots(t):
    t = unicodedata.normalize('NFKD', str(t or '').lower())
    t = ''.join(c for c in t if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9]+", t)


def debuts(phrases, minutage, d):
    """le début de chaque plan, en suivant les mots du minutage ; None si les mots ne collent pas"""
    # chaque morceau de mot (« c'est » = « c » + « est ») garde le temps de son mot : on compte comme dans les phrases
    M = [(m, x.get('s')) for x in (minutage or {}).get('mots', []) for m in mots(x.get('w')) if isinstance(x.get('s'), (int, float))]
    if not M: return None
    T, k = [], 0
    for p in phrases:
        P = mots(p)
        if not P: T.append(T[-1] if T else 0.0); continue
        # le début de la phrase, cherché un peu plus loin (la voix a pu ajouter ou sauter un mot), par son premier mot ou,
        # s'il s'écrit autrement dans le minutage (« vingt » / « 20 »), par le deuxième
        ok = lambda j: M[j][0] == P[0] or (len(P) > 1 and j + 1 < len(M) and M[j + 1][0] == P[1])
        trouve = next((j for j in range(k, min(k + 12, len(M))) if ok(j)), None)
        if trouve is None: return None
        T.append(float(M[trouve][1])); k = trouve + max(1, len(P) - 2)
    return T if all(b >= a for a, b in zip(T, T[1:])) and T[-1] < d else None


def main():
    D = pathlib.Path(sys.argv[1]); phrases = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding='utf-8'))
    V = D / 'video.mp4'
    if not V.exists() or not phrases: print(json.dumps({'t': [], 'images': []})); return
    d = systeme.duree(V)
    try: minutage = json.loads((D / 'minutage.json').read_text(encoding='utf-8'))
    except Exception: minutage = None
    n = len(phrases)
    T = debuts(phrases, minutage, d) or [d * i / n for i in range(n)]
    fins = T[1:] + [d]
    S = D / 'plans'; S.mkdir(exist_ok=True)
    images = []
    for i, (a, b) in enumerate(zip(T, fins)):
        moment = min(max(a + (b - a) * 0.5, 0.0), max(d - 0.1, 0.0))
        nom = f'plan-{i + 1:02d}.jpg'
        try:
            subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-ss', f'{moment:.2f}', '-i', str(V), '-frames:v', '1', '-vf', 'scale=360:-2', '-q:v', '3', str(S / nom)],
                           check=True, timeout=60)
            images.append(nom)
        except Exception:
            images.append(None)
    print(json.dumps({'t': [round(x, 1) for x in T], 'images': images}))


if __name__ == '__main__':
    main()
