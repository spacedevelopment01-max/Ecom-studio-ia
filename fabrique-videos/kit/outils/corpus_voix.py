#!/usr/bin/env python3
"""Le petit corpus pour comparer les voix (3.21, audit de ChatGPT, partie 6). Les mêmes phrases (voix-gratuites/corpus.json),
lues par une voix et un lecteur, mesurées toujours de la même façon : on voit tout de suite si un changement (une autre version
du modèle, un autre réglage, l'autre lecteur, une autre voix) fait mieux ou moins bien, phrase par phrase. Gratuit : tout se
lit sur cet ordinateur.

  python3 outils/corpus_voix.py --lire --voix <id> [--compte <compte>] [--lecteur cosy|qwen] [--nom <étiquette>]
        -> lit chaque phrase UNE fois (aucune reprise : c'est la prise brute qu'on mesure) ; range les sons et les mesures dans
           donnees/corpus-voix/<étiquette>/ (étiquette par défaut : <voix>-<lecteur>-<date>). La voix vient de la chaîne si
           --compte est donné, sinon des voix prêtes de Clap (voix-gratuites/<id>/).
  python3 outils/corpus_voix.py --comparer <étiquette> <étiquette> [...]
        -> le tableau phrase par phrase et les moyennes (JSON), et une page comparaison.html pour écouter les prises côte à côte

Les mesures de chaque prise : la note de la réécoute (les mots dits, les bégaiements, l'accent ; la même que celle qui fait
refaire un morceau dans les vidéos, sur 1), la vitesse (caractères par seconde), la probabilité que la transcription entende
bien la langue (l'accent), le genre reconnu (la voix ne change pas de genre en route), le blanc au début (une voix qui part
tard fait perdre la première seconde), et le temps de calcul.
"""
import html, json, pathlib, sys, time

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import systeme

CORPUS = RACINE / 'voix-gratuites' / 'corpus.json'
SORTIE = RACINE / 'donnees' / 'corpus-voix'
MESURES = ('note', 'vitesse', 'langue', 'genre_ok', 'blanc_debut', 'calcul_s')


def corpus():
    return json.loads(CORPUS.read_text(encoding='utf-8'))


def blanc_debut(w, sr, seuil=0.02):
    import numpy as np
    i = np.flatnonzero(np.abs(np.asarray(w)) > seuil)
    return round(float(i[0]) / sr, 2) if len(i) else None


def mesurer(V, texte, w, sr, code, genre, calcul):
    """les mesures d'une prise brute (telle que le lecteur la rend, avant tout rognage)"""
    debut = blanc_debut(w, sr)
    r = V.rogner(w, sr); d = len(r) / sr
    t = V.entendu(r, sr, code)
    return {'note': round(V.note_morceau(texte, t, d, V._langue_entendue), 2), 'entendu': t,
            'vitesse': round(len(V.nettoyer(texte)) / max(d, 0.1), 1), 'duree': round(d, 2),
            'langue': None if V._langue_entendue is None else round(V._langue_entendue, 3),
            'genre_ok': None if not genre or d < 1.5 else bool(V.bon_genre(genre, r, sr)),
            'blanc_debut': debut, 'calcul_s': round(calcul, 1)}


def lire(voix, compte=None, lecteur=None, nom=None):
    import voix_libre as V
    C = corpus(); code = C.get('langue', 'fr')
    if compte:
        Vd = V.dossier_voix(compte, voix); fch = V.fiche(compte, voix) or {}
        ref = V.reference_reglee(Vd, fch)
    else:
        Vd = V.CATALOGUE / voix; fch = next((x for x in V.catalogue() if x.get('id') == voix), {})
        ref = V.reference_de(Vd)
    if not ref: print(f'La voix « {voix} » n’a pas d’enregistrement de référence.'); sys.exit(2)
    rt = systeme.lire_texte(Vd / 'reference.txt').strip() if (Vd / 'reference.txt').exists() else ''
    genre = fch.get('genre') or V.genre_de_voix(fch, ref)
    lecteur = lecteur or V.lecteur_pour(code)
    if lecteur not in ('cosy', 'qwen'): print('Lecteur inconnu : cosy ou qwen.'); sys.exit(2)
    nom = nom or f"{voix}-{lecteur}-{time.strftime('%Y%m%d-%H%M')}"
    if not all(c.isalnum() or c in '-_.' for c in nom): print('Étiquette : lettres, chiffres, - _ . seulement.'); sys.exit(2)
    O = SORTIE / nom; O.mkdir(parents=True, exist_ok=True)
    systeme.tour('voix', str(O))
    S = V.Cosy() if lecteur == 'cosy' else None
    res = {'voix': voix, 'compte': compte, 'lecteur': lecteur, 'genre': genre, 'date': time.strftime('%Y-%m-%dT%H:%M:%S'),
           'modele': V.COSY_MODELE if lecteur == 'cosy' else V.modele_de('copie'), 'phrases': []}
    try:
        if S: S.preparer([(ref, rt)])
        for p in C['phrases']:
            ton = V.ton_du_texte(p['texte']) if lecteur == 'cosy' else None
            texte = V.nettoyer(p['texte'], rire=True)
            t0 = time.time()
            w, sr = S.dire(texte, ref, rt, ton) if S else V.generer_copie([texte], ref, rt, code)[0]
            m = mesurer(V, texte, w, sr, code, genre, time.time() - t0)
            V.ecrire_wav(O / f"{p['id']}.wav", w, sr)
            res['phrases'].append({'id': p['id'], 'texte': p['texte'], **m})
            print(f"{p['id']} : note {m['note']}, {m['vitesse']} car/s, genre {m['genre_ok']}", flush=True)
    finally:
        if S: S.fermer()
    res['moyennes'] = moyennes(res['phrases'])
    systeme.ecrire_json(O / 'mesures.json', res)
    print(f'Corpus lu : {O}')
    return res


def moyennes(L):
    m = {}
    for k in MESURES:
        x = [p[k] for p in L if isinstance(p.get(k), (int, float)) and not isinstance(p.get(k), bool)]
        if k == 'genre_ok':
            b = [p[k] for p in L if isinstance(p.get(k), bool)]
            m[k] = f"{sum(b)}/{len(b)}" if b else None
        else:
            m[k] = round(sum(x) / len(x), 2) if x else None
    m['sous_088'] = sum(1 for p in L if isinstance(p.get('note'), (int, float)) and p['note'] < 0.88)
    return m


def comparer(noms):
    E = []
    for n in noms:
        f = SORTIE / n / 'mesures.json'
        if not f.exists(): print(f'Étiquette inconnue : {n}'); sys.exit(2)
        E.append((n, json.loads(f.read_text(encoding='utf-8'))))
    ids = [p['id'] for p in corpus()['phrases']]
    tableau = {'phrases': [], 'moyennes': {n: e.get('moyennes') or moyennes(e['phrases']) for n, e in E}}
    for i in ids:
        tableau['phrases'].append({'id': i, **{n: {k: (next((p for p in e['phrases'] if p['id'] == i), {}) or {}).get(k) for k in MESURES}
                                              for n, e in E}})
    # la page d'écoute : une ligne par phrase, une colonne par étiquette, chaque prise avec sa note
    textes = {p['id']: p['texte'] for p in corpus()['phrases']}
    lignes = []
    for i in ids:
        cases = []
        for n, e in E:
            p = next((x for x in e['phrases'] if x['id'] == i), None)
            if not p: cases.append('<td>—</td>'); continue
            cases.append(f'<td><audio controls preload="none" src="{html.escape(n)}/{html.escape(i)}.wav"></audio>'
                         f'<div>note {p["note"]} · {p["vitesse"]} car/s · départ {p["blanc_debut"]} s</div></td>')
        lignes.append(f'<tr><th>{html.escape(textes.get(i, i))}</th>{"".join(cases)}</tr>')
    tete = ''.join(f'<th>{html.escape(n)}<div>{html.escape(json.dumps(tableau["moyennes"][n], ensure_ascii=False))}</div></th>' for n, _ in E)
    page = ('<!doctype html><meta charset="utf-8"><title>Comparer les voix</title><style>body{font:15px system-ui;margin:16px;'
            'background:#fff;color:#222}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px;vertical-align:top;'
            'text-align:left}th div,td div{font-size:12px;color:#666;font-weight:normal;margin-top:4px}</style>'
            f'<h1>Comparer les voix</h1><table><tr><th>Phrase</th>{tete}</tr>{"".join(lignes)}</table>')
    (SORTIE / 'comparaison.html').write_text(page, encoding='utf-8')
    print(json.dumps(tableau, ensure_ascii=False, indent=1))
    return tableau


def arg(a, nom, defaut=None):
    return a[a.index(nom) + 1] if nom in a and a.index(nom) + 1 < len(a) else defaut


def main():
    a = sys.argv[1:]
    if '--lire' in a and arg(a, '--voix'):
        lire(arg(a, '--voix'), arg(a, '--compte'), arg(a, '--lecteur'), arg(a, '--nom')); return
    if '--comparer' in a:
        noms = a[a.index('--comparer') + 1:]
        if noms: comparer(noms); return
    print(__doc__); sys.exit(1)


if __name__ == '__main__':
    main()
