#!/usr/bin/env python3
"""L'atelier de la voix : le client choisit en cliquant (genre, âge, timbre, grain, ton, énergie, débit, tics, accent) et
Clap en tire une consigne détaillée et une phrase d'essai jouée comme au théâtre, puis crée la voix gratuite (gratuit, sur
l'ordinateur, avec outils/voix_libre.py --creer : le genre est vérifié à chaque essai). Les mots viennent de
voix-gratuites/atelier.json.

  python3 outils/voix_atelier.py --apercu '<choix json>' [--variante 0]   -> la consigne et la phrase (sans rien créer)
  python3 outils/voix_atelier.py <compte> '<choix json>' [--nombre 1|2|3] [--nom "<nom>"]
        -> crée 1 à 3 voix (des variantes du même choix) ; une ligne JSON par voix : {"ok": true, id, nom, description,
           extrait, moteur, gratuite} ou {"erreur": "…"}

choix = {"genre": "homme", "age": "age", "timbre": "grave", "texture": "rauque", "ton": "savant", "energie": "vive",
         "debit": "irregulier", "tics": ["rires", "chuchote"], "accent": "standard", "detail": "texte libre (facultatif)"}
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, pathlib, random, re, subprocess, sys, unicodedata
RACINE = pathlib.Path(__file__).resolve().parent.parent
A = json.loads((RACINE / 'voix-gratuites' / 'atelier.json').read_text(encoding='utf-8'))
DEFAUT = {'genre': 'homme', 'age': 'adulte', 'timbre': 'medium', 'texture': 'claire', 'ton': 'conteur', 'energie': 'normale',
          'debit': 'normal', 'tics': [], 'accent': 'standard', 'detail': ''}


def maj(t): return t[:1].upper() + t[1:]


def mot(liste, cle, genre, col=2):
    """le texte de l'option `cle` (colonne col), au masculin ou au féminin quand il y a « masculin | féminin »"""
    for o in A[liste]:
        if o[0] == cle:
            t = o[col] if len(o) > col else o[1]
            if ' | ' in t: t = t.split(' | ')[1 if genre == 'femme' else 0]
            return t
    return ''


def propre(choix):
    """le choix nettoyé : seulement des options connues (sinon la valeur par défaut), au plus 3 tics"""
    c = dict(DEFAUT)
    for k in ('genre', 'age', 'timbre', 'texture', 'ton', 'energie', 'debit', 'accent'):
        v = (choix or {}).get(k)
        if any(o[0] == v for o in A[k]): c[k] = v
    t = (choix or {}).get('tics') or []
    c['tics'] = [x for x in t if any(o[0] == x for o in A['tics'])][:3]
    c['detail'] = re.sub(r'\s+', ' ', str((choix or {}).get('detail') or '')).strip()[:160]
    return c


def consigne(choix, variante=0):
    """(description pour le modèle, phrase d'essai, nom proposé, genre, résumé court pour la page)"""
    c = propre(choix); g = c['genre']
    desc = (f"{mot('genre', c['genre'], g)}, {mot('age', c['age'], g)}, {mot('timbre', c['timbre'], g)}, {mot('texture', c['texture'], g)}. "
            f"Personnalité : {mot('ton', c['ton'], g)}. {maj(mot('energie', c['energie'], g))}, {mot('debit', c['debit'], g)}.")
    if c['tics']: desc += ' ' + maj(' ; '.join(mot('tics', x, g) for x in c['tics'])) + '.'
    desc += " Voix très expressive et vivante, avec du relief et des variations, jamais monotone ni récitée."
    if variante == 2: desc += " Encore plus de caractère, une interprétation appuyée et théâtrale."
    if c['detail']: desc += ' ' + c['detail'].rstrip('.') + '.'
    desc += f" {maj(mot('accent', c['accent'], g))}."
    P = A['phrases'][c['ton']]
    phrase = P[variante % len(P)]
    debut, fin = '', ''
    for t in c['tics']:
        a, b = A['tics_phrase'].get(t, ['', ''])
        if a and not debut: debut = a
        if b and not fin: fin = b
    if 'pauses' in c['tics']: phrase = phrase.replace(', ', '… ', 1)
    phrase = (debut + phrase[0].lower() + phrase[1:] if debut and not debut.endswith(('… ', '! ')) else debut + phrase) + fin
    nom = mot('ton', c['ton'], g, col=3)
    age = mot('age', c['age'], g, 1).lower()
    if g == 'femme': age = {'mûr': 'mûre', 'âgé': 'âgée'}.get(age, age)
    resume = (f"{mot('genre', c['genre'], g, 1)}, {age}, voix {dict(grave='grave', medium='moyenne', aigu='aiguë')[c['timbre']]} et "
              f"{mot('texture', c['texture'], g, 1).lower()} · {mot('ton', c['ton'], g, 1).lower()}")
    if c['tics']: resume += ', ' + ', '.join(mot('tics', x, g, 1).lower() for x in c['tics'])
    return desc, phrase, nom, g, resume


def slug(t):
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')[:24] or 'voix'


def raison(pr, der):
    """la raison d'un échec, en clair : le message de voix_libre.py s'il en a écrit un (il s'arrête toujours sur une phrase
    pour le client), sinon la dernière ligne de l'erreur technique (avant 2.94, elle était jetée et le client lisait seulement
    « Je n'ai pas réussi à créer cette voix »)"""
    if der and not der.startswith(('{', 'Je télécharge')) and 'j’attends mon tour' not in der: return der[:300]
    err = [l.strip() for l in (pr.stderr or '').strip().split('\n') if l.strip()]
    if err:
        t = err[-1]
        if re.search(r'not enough memory|DefaultCPUAllocator|out of memory|MemoryError|Unable to allocate|bad_alloc', t, re.I):
            return 'Ton ordinateur n’a plus assez de mémoire libre pour créer une voix. Ferme les autres programmes ouverts, puis relance.'
        if re.search(r'ConnectionError|HTTPError|Timeout|getaddrinfo|Max retries|SSLError|ProxyError', t, re.I):
            return 'Le créateur de voix (environ 4,3 Go, une seule fois) n’a pas pu se télécharger : vérifie internet, puis relance.'
        if re.search(r'No space left|errno 28|disk', t, re.I):
            return 'Il n’y a plus assez de place sur le disque pour créer la voix : libère quelques Go, puis relance.'
        return 'Erreur technique : ' + t[:240]
    if pr.returncode and pr.returncode < 0 or pr.returncode in (3221225477, -1073741819, 137, -9):
        return 'Le calcul de la voix s’est arrêté brutalement (souvent : mémoire de l’ordinateur pleine). Ferme les autres programmes, puis relance.'
    return f'La voix ne s’est pas créée (code {pr.returncode}).'


def main():
    a = sys.argv[1:]
    arg = lambda n, d=None: a[a.index(n) + 1] if n in a and a.index(n) + 1 < len(a) else d
    if not a: print(__doc__); sys.exit(1)
    if a[0] == '--apercu':
        d, p, nom, g, r = consigne(json.loads(a[1]), int(arg('--variante', 0)))
        print(json.dumps({'description': d, 'phrase': p, 'nom': nom, 'genre': g, 'resume': r}, ensure_ascii=False, indent=1)); return
    compte, choix = a[0], json.loads(a[1])
    n = max(1, min(3, int(arg('--nombre', 1)))); nom_client = (arg('--nom') or '').strip()[:40]
    for k in range(n):
        d, p, nom, g, r = consigne(choix, k)
        nom = (nom_client or nom) + (f' {k + 1}' if n > 1 else '')
        vid = f"q-{slug(nom)}-{random.randrange(16 ** 4):04x}"
        pr = subprocess.run([sys.executable, str(RACINE / 'outils' / 'voix_libre.py'), '--creer', compte, '--id', vid, '--nom', nom,
                             '--genre', g, '--description', d, '--phrase', p], capture_output=True, text=True, encoding='utf-8',
                            errors='replace', cwd=RACINE)
        der = (pr.stdout.strip().split('\n') or [''])[-1]
        try: x = json.loads(der)
        except Exception: x = None
        if pr.returncode == 0 and x and x.get('id'):
            print(json.dumps({'ok': True, **x, 'description': r, 'genre': g}, ensure_ascii=False), flush=True)
        else:
            print(json.dumps({'erreur': raison(pr, der), 'detail': (pr.stderr or '').strip()[-1500:]}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
