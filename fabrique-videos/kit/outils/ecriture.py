#!/usr/bin/env python3
"""Relit le texte d'une vidéo AVANT la voix : gratuit, sans IA, en une seconde. Corrige ce qu'il trouve avant de calculer
le prix de la voix (une fois la voix payée, changer un mot coûte une nouvelle voix).

  python3 outils/ecriture.py --compte <compte> --video <id>

Vérifie l'accroche (première phrase courte, aucune formule interdite, 5 accroches essayées), la longueur pour la durée
choisie, l'ouverture « Tu fais N/N ? » des quiz, la fin (pas d'« abonne-toi », pas de fin annoncée), et que ni l'accroche ni
l'histoire ne reprennent une autre vidéo des comptes de cet ordinateur. Règles : recettes/ecriture.md.
Écrit <dossier>/ecriture.json = {ok, problemes: [{gravite, quoi}]}.
"""
import json, re, sys, difflib, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
from systeme import lire_texte

LONGUEUR = {'tres_courte': (450, 750), 'courte': (900, 1300), 'moyenne': (1300, 2200), 'longue': (2700, 5400)}
NOM_DUREE = {'tres_courte': '15 à 25 s', 'courte': '30 à 45 s', 'moyenne': '45 à 75 s', 'longue': '1 min 30 à 3 min'}
INTERDIT_DEBUT = re.compile(r"(?i)^\W*(bonjour|bonsoir|salut|hello|coucou|bienvenue|aujourd'?hui|dans cette vid[ée]o|"
                            r"le saviez-vous|saviez-vous|savais-tu|tu savais|attends? la fin|reste jusqu'à la fin|abonne)")
APPEL = re.compile(r"(?i)\b(abonne[- ]?toi|abonnez|like|liker|partage[sz]? (la|cette)|clique|lien en bio|active la cloche)\b")
FIN_ANNONCEE = re.compile(r"(?i)^\W*(pour finir|en conclusion|pour conclure|voil[àa]|et c'est tout|fin de l'histoire)\b")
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

def controler(compte, vid, P=None, apres_voix=False):
    P = [] if P is None else P
    base = comptes.dossier(compte); e = json.loads(lire_texte(base / 'etat.json')); v = e.get('videos', {}).get(vid, {})
    d = base / 'videos' / vid
    t = lire_texte(d / 'texte.txt') if (d / 'texte.txt').exists() else '\n'.join(x.get('phrase', '') for x in v.get('texte') or [])
    F = phrases(t)
    if not F: P.append({'gravite': 'bloquant', 'quoi': 'pas de texte à relire (texte.txt vide)'}); return P
    style, duree = v.get('style') or 'dessin', v.get('duree') or e.get('duree_videos') or 'courte'
    # 1. l'accroche
    p1 = F[0]; n = len(mots(p1))
    if INTERDIT_DEBUT.search(p1): P.append({'gravite': 'bloquant', 'quoi': f'l’accroche commence par une formule interdite : « {p1[:60]} » (recettes/ecriture.md, partie 1)'})
    if n > 14: P.append({'gravite': 'a_corriger', 'quoi': f'la première phrase fait {n} mots : 6 à 12 pour accrocher en 2 secondes'})
    if n < 3: P.append({'gravite': 'a_regarder', 'quoi': 'la première phrase est très courte : vérifie qu’elle dit déjà l’étonnant'})
    acc = d / 'accroches.txt'
    if not apres_voix and (not acc.exists() or len([l for l in lire_texte(acc).splitlines() if l.strip()]) < 3):
        P.append({'gravite': 'a_corriger', 'quoi': 'écris 5 accroches différentes dans accroches.txt et garde la meilleure'})
    # 2. la longueur pour la durée choisie (texte_joue.txt sans les indications de jeu)
    j = d / 'texte_joue.txt'
    if j.exists() and duree in LONGUEUR and not (d / 'dialogue.json').exists():
        nc = len(re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', '', lire_texte(j))).strip()); a, b = LONGUEUR[duree]
        try: silence = sum(float(p.get('duree', 0)) for p in json.loads(lire_texte(d / 'pauses.json'))) if (d / 'pauses.json').exists() else 0
        except Exception: silence = 0
        a, b = max(150, int(a - 30 * silence)), max(300, int(b - 30 * silence))   # les pauses comptent dans la durée
        if nc < a * 0.85 or nc > b * 1.15:
            P.append({'gravite': 'a_corriger', 'quoi': f'{nc} caractères à lire : pour {NOM_DUREE[duree]}, vise {a} à {b}'})
    # 3. l'ouverture des quiz
    if style in ('quiz', 'vraifaux') and not DEFI.search(' '.join(F[:2])):
        P.append({'gravite': 'a_corriger', 'quoi': 'le quiz ne s’ouvre pas sur le défi « Tu fais N sur N ? » dans la première phrase'})
    # 4. la fin (une partie de série qui n'est pas la dernière : suspense, puis « Abonne-toi pour voir la partie N »)
    se = v.get('serie') or {}
    suite = isinstance(se.get('partie'), int) and isinstance(se.get('total'), int) and se['total'] > 1 and se['partie'] < se['total']
    if suite:
        if not any(re.search(r'(?i)abonn', p) for p in F[-2:]):
            P.append({'gravite': 'a_corriger', 'quoi': f"partie {se['partie']}/{se['total']} : finis sur le suspense, puis « Abonne-toi pour voir la partie {se['partie'] + 1} » (recettes/series.md)"})
    else:
        for p in F[-2:]:
            if APPEL.search(p): P.append({'gravite': 'a_corriger', 'quoi': f'la fin demande de s’abonner ou de liker : « {p[:60]} » (on coupe sur la chute)'}); break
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
