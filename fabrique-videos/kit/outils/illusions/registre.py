#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : le registre d'une chaîne (donnees/comptes/<compte>/illusions-faites.json).

- Jamais deux fois la même combinaison famille + sujet + graine sur une chaîne.
- Le tirage « au hasard » choisit une combinaison jamais faite, en évitant la même famille ET le même sujet que la
  vidéo d'avant, et en préférant les familles et les sujets les moins vus (sur les 30 dernières vidéos pour les familles,
  sur toute la chaîne pour les sujets).
- Deux chaînes différentes ne tirent pas la même suite : le hasard part du nom du compte.

    python3 outils/illusions/registre.py <dossier du compte>          # ce qui a déjà été fait
"""
import datetime, hashlib, json, pathlib, random, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import familles as FA

FICHIER = 'illusions-faites.json'
POIDS_FAMILLE = {'tourne': 2.5, 'anneau': 3.0, 'silhouette': 2.0, 'bascule': 1.6, 'sphere': 1.0, 'necker': 0.35}


def charger(compte):
    f = pathlib.Path(compte) / FICHIER
    if not f.exists(): return []
    try: return json.loads(f.read_text(encoding='utf-8'))
    except json.JSONDecodeError: sys.exit(f'Registre illisible : {f}')


def deja_fait(reg, famille, sujet, graine):
    return any(e['famille'] == famille and e['sujet'] == sujet and int(e['graine']) == int(graine) for e in reg)


def _hasard(compte, reg):
    h = int(hashlib.sha256(str(pathlib.Path(compte).resolve().name).encode()).hexdigest()[:12], 16)
    return random.Random(h * 1000003 + len(reg))


def tirer(compte, reg, famille=None, sujet=None, graine=None, matiere=None):
    """-> (famille, sujet, graine) jamais faite sur cette chaîne. Les choix imposés sont respectés (s'ils sont compatibles)."""
    r = _hasard(compte, reg); dernier = reg[-1] if reg else None
    if sujet and not famille:
        possibles = [f for f in FA.FAMILLES if sujet in FA.sujets_de(f) or sujet.startswith('mot:') and f in ('tourne', 'bascule')]
        if not possibles: sys.exit(f'Aucune famille ne va avec le sujet « {sujet} ».')
    else:
        possibles = [famille] if famille else list(FA.FAMILLES)
    va = lambda f, s: not matiere or matiere in FA.matieres_de(f, s)     # la matière demandée va-t-elle à ce sujet ?
    if matiere and not famille: possibles = [f for f in possibles if any(va(f, s) for s in ([sujet] if sujet else FA.sujets_de(f)))] or possibles
    if not famille:
        recents = reg[-30:]
        cand = [f for f in possibles if not dernier or f != dernier['famille']] or possibles
        # chaque famille vise sa part (son poids) ; celle qui a été trop vue ces 30 derniers jours recule
        total = sum(POIDS_FAMILLE[f] for f in FA.FAMILLES)
        poids = [POIDS_FAMILLE[f] / (1 + max(0.0, sum(e['famille'] == f for e in recents) - 30 * POIDS_FAMILLE[f] / total)) ** 2 for f in cand]
        famille = r.choices(cand, poids)[0]
    if famille not in FA.FAMILLES: sys.exit(f'Famille inconnue : {famille} (au choix : {", ".join(FA.FAMILLES)})')
    if not sujet:
        cand = [s for s in FA.sujets_de(famille) if s not in FA.SJ.FAIBLES and s not in FA.SJ.FAIBLES_ICI.get(famille, ()) and va(famille, s)] or FA.sujets_de(famille)
        sans_dernier = [s for s in cand if not dernier or s != dernier['sujet']]
        cand = sans_dernier or cand
        recents_s = {e['sujet'] for e in reg[-20:]}                  # pas le même sujet deux fois en 20 vidéos, si possible
        cand = [s for s in cand if s not in recents_s] or cand
        vus = {}
        for e in reg: vus[e['sujet']] = vus.get(e['sujet'], 0) + 1
        poids = [1.0 / (1 + vus.get(s, 0)) ** 2 for s in cand]
        sujet = r.choices(cand, poids)[0]
    elif not sujet.startswith('mot:') and sujet not in FA.sujets_de(famille):
        sys.exit(f'Le sujet « {sujet} » ne va pas avec la famille « {famille} ». Possibles : {", ".join(FA.sujets_de(famille))}')
    if graine is None:
        graine = r.randint(1, 999_999)
        while deja_fait(reg, famille, sujet, graine): graine = r.randint(1, 999_999)
    elif deja_fait(reg, famille, sujet, graine):
        sys.exit(f'Déjà fait sur cette chaîne : {famille} + {sujet} + graine {graine}. Change la graine (ou laisse Clap la tirer).')
    return famille, sujet, int(graine)


def ajouter(compte, entree):
    reg = [e for e in charger(compte) if pathlib.Path(e.get('dossier', '')).resolve() != pathlib.Path(entree.get('dossier', '/')).resolve()]
    entree = dict(entree); entree.setdefault('date', datetime.date.today().isoformat()); entree['n'] = len(reg) + 1
    reg.append(entree)
    f = pathlib.Path(compte) / FICHIER; f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(reg, ensure_ascii=False, indent=1), encoding='utf-8')
    return entree


if __name__ == '__main__':
    for e in charger(sys.argv[1]): print(f"{e['n']:>4}  {e.get('date', '')}  {e['famille']:<10} {e['sujet']:<14} graine {e['graine']:<7} {e.get('dossier', '')}")
