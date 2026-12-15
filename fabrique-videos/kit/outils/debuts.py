#!/usr/bin/env python3
"""Comparer plusieurs débuts d'une même vidéo (3.21, audit des deux premières secondes), gratuitement, sans refaire la vidéo.

Le monteur écrit chaque autre début dans <dossier>/debuts/<nom>/ : `plans.tsx` (la vidéo entière, seul le début change : l'image
0, le texte à l'écran, le moment où chaque chose arrive, le premier mouvement) et `variante.json` (ce que ce début promet) :
  {"schema_version": 1, "variant_id": "<nom>", "family": "la famille d'ouverture (recettes/accroche.md)",
   "promise": "ce que le spectateur doit attendre", "expected_observation": "ce qu'il doit dire avoir vu",
   "frame_zero": "l'image 0", "on_screen": "le texte à l'écran", "spoken": "les mots dits (les mêmes que la voix faite)",
   "first_change_ms": 600, "first_evidence_ms": 1500, "next_beat": "ce qui arrive juste après 2 s",
   "payoff": "ce que la fin donne", "duration_ms": 5000, "requires_voice": false, "status": "a_comparer"}
Un début qui demande d'autres mots (`requires_voice`: true) ne se compare pas ici : il demanderait une nouvelle voix.

  python3 outils/debuts.py --compte <c> --video <id>                    la liste des débuts écrits et leur résultat
  python3 outils/debuts.py --compte <c> --video <id> --comparer a,b     rend 5 s du début actuel (le témoin) et de chaque
        début proposé, puis un spectateur qui ne sait rien compare chaque début au témoin, deux fois, dans les deux ordres ; un
        début ne gagne que s'il est préféré les deux fois (sinon, le témoin reste : « indécis » garde ce qu'on a)
  python3 outils/debuts.py --compte <c> --video <id> --appliquer a      met le début gagnant à la place (l'ancien est gardé dans
        debuts/temoin-<date>/), puis : rendu final, juge du début (outils/juge_debut.py), contrôle (outils/verifier.py)
Le résultat est dans <dossier>/debuts/resultat.json. Rendre 5 s prend environ une demi-minute (au lieu de la vidéo entière).
"""
import json, pathlib, shutil, subprocess, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import juge_debut as JD
from systeme import ecrire_json, lire_texte, RACINE

CHAMPS = ('variant_id', 'promise', 'frame_zero', 'on_screen', 'spoken', 'first_change_ms', 'requires_voice')

def consigne_comparer(a, b, sortie, mots):
    voix = ('Les deux débuts ont la même voix ; ses mots et leur temps :\n' + '\n'.join(mots)) if mots else 'Les deux débuts n’ont pas de voix.'
    return f"""Tu es une personne qui fait défiler des vidéos courtes sur son téléphone. Tu ne sais rien de cette vidéo. Tu ne cherches rien, tu ne lis aucun autre fichier que les deux images citées, et tu n'écris rien d'autre que ton rapport.
Deux débuts possibles de la MÊME vidéo : {a} (le début « 1 ») et {b} (le début « 2 ») ; sur chaque image, les vraies images à 0 ; 0,5 ; 1 ; 1,5 ; 1,97 ; 3 ; 4 et 5 secondes (le temps en jaune).
{voix}
Regarde chacun comme sur ton téléphone. Pour chacun : ce que tu as compris (une phrase), à quelle image tu as compris de quoi ça parle (un nombre, ou null), et si tu serais resté. Puis choisis celui avec lequel tu serais resté le plus volontiers, en comprenant le plus vite de quoi ça parle ; s'ils se valent, ou si tu hésites, réponds « indecis ». Ne donne ni score de viralité ni prévision de vues.
Écris ton rapport, et seulement lui, dans {sortie} :
{{"1": {{"compris": "…", "compris_a": 1.0, "reste": 1}}, "2": {{"compris": "…", "compris_a": 0.5, "reste": 1}}, "choix": "1" | "2" | "indecis", "pourquoi": "une phrase simple"}}
Puis arrête-toi."""

def variantes(d):
    R = d / 'debuts'
    out = {}
    for x in sorted(R.glob('*/variante.json')) if R.exists() else []:
        try: j = json.loads(lire_texte(x))
        except Exception: j = {}
        out[x.parent.name] = j
    return out

def rendre(d, plans, sortie):
    r = subprocess.run([sys.executable, str(RACINE / 'outils' / 'rendu.py'), str(d), '--debut', '5', '--sortie', str(sortie)] + (['--plans', str(plans)] if plans else []),
                       capture_output=True, text=True, encoding='utf-8')
    if r.returncode or not sortie.exists(): raise RuntimeError((r.stderr or r.stdout or 'rendu impossible')[-300:])

def comparer_une(compte, vid, d, temoin, autre, nom):
    """deux passages indépendants, dans les deux ordres : (gagnant, détail) avec gagnant = nom, 'temoin' ou 'indecis'"""
    mots = JD.mots_du_debut(d)
    votes = []
    for ordre in (('temoin', nom), (nom, 'temoin')):
        T = JD.dossier_aveugle()
        try:
            imgs = []
            for k, qui in enumerate(ordre, 1):
                imgs.append(JD.planche(temoin if qui == 'temoin' else autre, d, JD.TEMPS, nom=f'debut-{k}.jpg', dossier=T))
            if not all(imgs): raise RuntimeError('images du début introuvables')
            sortie = T / 'rapport.json'
            # 3.29 : les fichiers par leur nom seul (le juge travaille dans ce dossier), et un rapport illisible redemandé une fois
            j, err = JD.demander(compte, vid, consigne_comparer(JD.ici(imgs[0]), JD.ici(imgs[1]), JD.ici(sortie), mots), T, sortie, ('choix',))
            if not j: raise RuntimeError(err or 'pas de rapport')
            c = str(j.get('choix') or 'indecis')
            votes.append({'ordre': list(ordre), 'choix': ordre[int(c) - 1] if c in ('1', '2') else 'indecis', 'pourquoi': str(j.get('pourquoi') or ''),
                          'detail': {ordre[0]: j.get('1'), ordre[1]: j.get('2')}})
        finally: shutil.rmtree(T, ignore_errors=True)
    choix = {v['choix'] for v in votes}
    gagnant = nom if choix == {nom} else 'temoin' if choix == {'temoin'} else 'indecis'
    return gagnant, votes

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    compte, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    _, v, d, V = JD.infos(compte, vid)
    R = d / 'debuts'; F = R / 'resultat.json'
    try: res = json.loads(lire_texte(F))
    except Exception: res = {}
    Vs = variantes(d)
    if '--appliquer' in a:
        nom = a[a.index('--appliquer') + 1]
        if nom not in Vs or not (R / nom / 'plans.tsx').exists(): sys.exit(f'Début « {nom} » introuvable.')
        if (res.get(nom) or {}).get('gagnant') != nom and '--quand-meme' not in a:
            sys.exit(f'Le début « {nom} » n’a pas gagné la comparaison : le début actuel reste (--quand-meme pour le mettre malgré tout).')
        G = R / f'temoin-{time.strftime("%Y%m%d-%H%M%S")}'; G.mkdir(parents=True)
        shutil.copy2(d / 'plans.tsx', G / 'plans.tsx')
        shutil.copy2(R / nom / 'plans.tsx', d / 'plans.tsx')
        Vs[nom]['status'] = 'applique'; ecrire_json(R / nom / 'variante.json', Vs[nom], ensure_ascii=False, indent=1)
        print(f'✅ Le début « {nom} » est en place (l’ancien est gardé dans {G.relative_to(d)}). Fais le rendu final, puis outils/juge_debut.py et outils/verifier.py.')
        return
    if '--comparer' not in a:
        if not Vs: print('Aucun autre début écrit (debuts/<nom>/plans.tsx et variante.json).'); return
        for n, j in Vs.items(): print(f"  {n} : {j.get('family', '')} — {j.get('promise', '')} → {(res.get(n) or {}).get('gagnant', 'pas encore comparé')}")
        return
    noms = [x for x in a[a.index('--comparer') + 1].split(',') if x]
    for n in noms:
        if n not in Vs: sys.exit(f'Début « {n} » introuvable (debuts/{n}/variante.json).')
        manque = [c for c in CHAMPS if c not in Vs[n]]
        if manque: sys.exit(f'variante.json de « {n} » incomplet : {", ".join(manque)}.')
        if Vs[n].get('requires_voice'): sys.exit(f'Le début « {n} » demande d’autres mots : il ne se compare pas sans nouvelle voix.')
        if not (R / n / 'plans.tsx').exists(): sys.exit(f'debuts/{n}/plans.tsx manque.')
    temoin = R / 'temoin.mp4'
    print('Je rends les 5 premières secondes du début actuel…', flush=True)
    rendre(d, None, temoin)
    for n in noms:
        print(f'Je rends le début « {n} »…', flush=True)
        autre = R / n / 'debut.mp4'; rendre(d, R / n / 'plans.tsx', autre)
        print(f'Un spectateur qui ne sait rien compare « {n} » au début actuel, dans les deux ordres…', flush=True)
        g, votes = comparer_une(compte, vid, d, temoin, autre, n)
        res[n] = {'gagnant': g, 'votes': votes, 'date': time.strftime('%Y-%m-%d %H:%M')}
        Vs[n]['status'] = 'gagnant' if g == n else 'perdant' if g == 'temoin' else 'indecis'
        ecrire_json(R / n / 'variante.json', Vs[n], ensure_ascii=False, indent=1)
        ecrire_json(F, res, ensure_ascii=False, indent=1)
        print(f"  « {n} » : " + ('préféré les deux fois ✅' if g == n else 'le début actuel est préféré' if g == 'temoin' else 'indécis : le début actuel reste')
              + ' — ' + ' / '.join(x['pourquoi'] for x in votes))
    gagnants = [n for n in noms if res[n]['gagnant'] == n]
    print(f"➡️  Début à mettre : « {gagnants[0]} » (outils/debuts.py --appliquer {gagnants[0]})" if gagnants else '➡️  Le début actuel reste.')

if __name__ == '__main__': main()
