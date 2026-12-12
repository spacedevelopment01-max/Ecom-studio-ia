#!/usr/bin/env python3
"""Prépare la voix pour le montage : transcription, contrôle mot à mot, blancs raccourcis, minutage.

  python3 outils/prepare.py donnees/comptes/<compte>/videos/<id> [--vitesse 1.1]

Entrées : texte.txt (le texte propre, sans indications) et voix.mp3.
Sorties : voix_finale.wav, minutage.json (chaque mot de texte.txt avec son temps), controle.txt (écarts entre le texte et ce
qui est dit), minutage_transcrit.json (les mots tels que la transcription les a écrits, pour comparer).
Les sous-titres montrent les mots exacts de texte.txt (orthographe, ponctuation) : la transcription ne sert qu'aux temps
(elle écrit parfois « remettre » pour « remèdes », « ick » pour « hic »).
remplacements.json (facultatif) : [[["trois","degrés"],["3","degrés"]], ...] pour écrire les nombres en chiffres dans les
sous-titres (les mots de gauche sont ceux de texte.txt, ponctuation comprise).
Règle : on ne coupe QUE dans les vrais silences (jamais d'après la transcription). Depuis 3.21, la vitesse n'est plus fixe :
chaque voix est mesurée et réglée sur le rythme choisi pour la chaîne (outils/rythme.py ; de base, environ 18 caractères par
seconde, jamais plus de 1,3 fois plus vite, et une voix déjà vive n'est jamais ralentie). --vitesse force la vitesse.
"""
import json, sys, subprocess, pathlib, shutil
OUT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(OUT))
import systeme
PY = systeme.python()
FF = systeme.ffmpeg()
def run(*a): subprocess.run([FF if x == 'ffmpeg' else PY if x == 'python3' else x for x in a], check=True)
def langue(d):
    # la vidéo (reglages.json dans son dossier, ex. une traduction) passe avant le compte, puis le kit
    for p in (d / 'reglages.json', d.parent.parent / 'reglages.json', OUT.parent / 'donnees' / 'reglages.json'):
        if p.exists():
            l = json.loads(p.read_text(encoding='utf-8')).get('langue')
            if l: return l
    return 'fr'

def caler_mots(d, m):
    """Les sous-titres : les mots exacts de texte.txt, chacun au temps où la voix le dit (minutage_transcrit.json, écrit par
    silences.py). Un mot que la transcription a mal écrit (« Ick » pour « hic ») prend le temps du passage entendu, partagé
    selon la longueur des mots ; les mots dits en trop sont retirés ; un mot du texte jamais entendu reçoit un temps très court
    à sa place. La ponctuation seule (« : », « ! », « » ») se colle au mot d'à côté. Sans effet si le texte ne ressemble pas
    à la voix (les temps de silences.py restent alors)."""
    import re, difflib
    tr = d / 'minutage_transcrit.json'
    if not (d / 'texte.txt').exists() or not tr.exists(): return
    n = lambda w: re.sub(r'[\W_]', '', w.lower())
    T = (d / 'texte.txt').read_text(encoding='utf-8').replace('’', "'").split()
    B = [x for x in json.loads(tr.read_text(encoding='utf-8'))['mots'] if n(x['w'])]
    Ti = [i for i, w in enumerate(T) if n(w)]
    A, Bn = [n(T[i]) for i in Ti], [n(x['w']) for x in B]
    sm = difflib.SequenceMatcher(None, A, Bn, autojunk=False)
    if not A or not B or sm.ratio() < 0.6:
        print('⚠️ Sous-titres : le texte ressemble trop peu à la voix, temps des mots laissés tels quels'); return
    tps = {}
    for op, a1, a2, b1, b2 in sm.get_opcodes():
        if op == 'equal':
            for k in range(a2 - a1): tps[Ti[a1 + k]] = (B[b1 + k]['s'], B[b1 + k]['e'])
        elif op == 'replace':   # même passage écrit autrement : le temps du passage partagé selon la longueur des mots
            s, e = B[b1]['s'], B[b2 - 1]['e']; L = sum(len(A[k]) for k in range(a1, a2)) or 1; c = s
            for k in range(a1, a2):
                du = (e - s) * len(A[k]) / L; tps[Ti[k]] = (round(c, 3), round(c + du, 3)); c += du
        elif op == 'delete':
            t0 = B[b1 - 1]['e'] if b1 > 0 else (B[0]['s'] if B else 0)
            for k in range(a1, a2): tps[Ti[k]] = (t0, round(t0 + 0.05, 3))
    mots, avant, ecarts = [], '', sum(1 for op in sm.get_opcodes() if op[0] != 'equal')
    for i, w in enumerate(T):
        if i in tps: mots.append({'w': avant + w, 's': tps[i][0], 'e': tps[i][1]}); avant = ''
        elif re.fullmatch(r'[«“(\[¿¡]+', w): avant += w + ('\u00a0' if w.endswith('«') else '')   # ouvrante : sur le mot suivant
        elif not mots: avant += w + ' '
        elif re.fullmatch(r'[;:!?»]+', w): mots[-1]['w'] += '\u00a0' + w        # espace insécable devant ; : ! ? »
        elif re.fullmatch(r'[.,…)\]”]+', w): mots[-1]['w'] += w
        else: mots[-1]['w'] += ' ' + w
    if avant.strip() and mots: mots[-1]['w'] += ' ' + avant.strip()
    m['mots'] = mots
    print(f'Sous-titres calés sur texte.txt ({len(mots)} mots, {ecarts} écart(s) d’écriture avec la transcription corrigé(s))')

def pauses(d, m):
    """pauses.json = [{"apres": "les derniers mots avant la pause", "duree": 3}] : insère un vrai silence dans voix_finale.wav
    (le temps de répondre à un quiz, un suspense…) et décale les mots qui suivent. Les pauses se placent dans l'ordre du texte."""
    import re, wave
    pp = d / 'pauses.json'
    (d / 'pauses_inserees.json').unlink(missing_ok=True)
    if not pp.exists(): return
    norm = lambda w: re.sub(r"[^\w']", '', w.lower())
    W = [norm(x['w']) for x in m['mots']]
    ins, depuis = [], 0
    for p in json.loads(pp.read_text(encoding='utf-8')):
        cible = [norm(w) for w in str(p.get('apres', '')).split() if norm(w)]
        trouve = next((i + len(cible) - 1 for i in range(depuis, len(W) - len(cible) + 1) if cible and W[i:i + len(cible)] == cible), None)
        if trouve is None: print(f"⚠️ Pause introuvable : « {p.get('apres')} » (vérifie les mots exacts dans minutage.json)"); continue
        depuis = trouve + 1
        fin = m['mots'][trouve]['e']; suite = m['mots'][trouve + 1]['s'] if trouve + 1 < len(m['mots']) else fin + 0.2
        ins.append([fin, suite, float(p.get('duree', 3)), trouve])
    if not ins: return
    f = d / 'voix_finale.wav'
    with wave.open(str(f)) as w: prm = w.getparams(); data = w.readframes(w.getnframes())
    taille = prm.sampwidth * prm.nchannels
    # la transcription place parfois la fin d'un mot trop tôt (« Mel… bourne ») : on coupe au point le plus silencieux
    # entre la fin annoncée du mot et le début du suivant (un peu au-delà), jamais au milieu d'une syllabe
    import array
    ech = array.array('h', data[:len(data) - len(data) % 2]) if prm.sampwidth == 2 else array.array('h')
    if prm.nchannels > 1: ech = ech[::prm.nchannels]
    pas = max(1, int(prm.framerate * 0.01))
    def calme(a, b):
        # le plus long passage silencieux de la fenêtre, coupé en son milieu (un « trou » de 50 ms dans un mot ne compte pas)
        if not ech: return (a + b) / 2
        i0, i1 = max(0, int(a * prm.framerate)), min(len(ech) - pas, int(b * prm.framerate))
        en = [sum(abs(v) for v in ech[i:i + pas]) / pas for i in range(i0, max(i0 + 1, i1), pas)]
        if not en: return (a + b) / 2
        seuil = max(30, 0.08 * max(en)); runs, debut = [], None
        for k, e in enumerate(en + [seuil + 1]):
            if e < seuil and debut is None: debut = k
            elif e >= seuil and debut is not None: runs.append((k - debut, debut, k)); debut = None
        if not runs: k = min(range(len(en)), key=en.__getitem__); return (i0 + k * pas) / prm.framerate
        _, k0, k1 = max(runs)
        return (i0 + (k0 + k1) // 2 * pas) / prm.framerate
    ins = [(round(calme(fin - 0.05, max(suite, fin + 0.15) + 0.35), 3), du, i) for fin, suite, du, i in ins]
    for t, du, _ in sorted(ins, reverse=True):
        k = int(t * prm.framerate) * taille; data = data[:k] + b'\0' * (int(du * prm.framerate) * taille) + data[k:]
    with wave.open(str(f), 'wb') as w: w.setparams(prm); w.writeframes(data)
    # chaque mot APRÈS le dernier mot de la pause est décalé, d'après sa place dans le texte et non d'après son temps : la
    # transcription place parfois le début du mot suivant juste avant le point de coupe, et il restait alors en arrière
    for k, x in enumerate(m['mots']):
        dec = sum(du for t, du, i in ins if k > i)
        x['s'] = round(x['s'] + dec, 3); x['e'] = round(x['e'] + dec, 3)
    m['duree'] = round(m['duree'] + sum(du for _, du, _ in ins), 3)
    for t, du, _ in ins: print(f'Pause de {du:g} s ajoutée à {t:.2f} s')
    # temps dans la voix FINALE : chaque pause décale celles qui viennent après elle
    finales, dec = [], 0.0
    for t, du, _ in sorted(ins): finales.append({'t': round(t + dec, 3), 'duree': du}); dec += du
    (d / 'pauses_inserees.json').write_text(json.dumps(finales), encoding='utf-8')

def duree_wav(f):
    try:
        import wave
        with wave.open(str(f)) as w: return w.getnframes() / w.getframerate()
    except Exception: return None

def vitesse(d, args):
    """3.21 : le rythme de la voix (outils/rythme.py). Les blancs entre les phrases sont ramenés à ceux du rythme choisi, la
    voix est mesurée (caractères par seconde de parole), puis accélérée ou ralentie juste ce qu'il faut pour atteindre le débit
    visé. La vitesse trouvée est gardée dans vitesse_voix.json : une voix retouchée sans changer de longueur (« Rejouer la
    phrase ») repasse à la même vitesse, pour que la suite reste calée à l'image. Écrit voix_court.wav et minutage.json."""
    import rythme
    nom = rythme.de_video(d); P = rythme.RYTHMES[nom]
    sil = lambda k: run('python3', str(OUT / 'silences.py'), str(d / 'texte.txt'), str(d / 'mots.json'), str(d / 'voix.wav'), str(d),
                        str(k), str(P['smin']), str(P['garde']))
    sil(1.0)
    m = json.loads((d / 'minutage.json').read_text(encoding='utf-8')); W = [x for x in m.get('mots', []) if x['e'] > x['s']]
    parole = (W[-1]['e'] - W[0]['s']) if W else 0
    nc = rythme.caracteres((d / 'texte.txt').read_text(encoding='utf-8')) if (d / 'texte.txt').exists() else 0
    brut = round(nc / parole, 2) if parole > 1 else None
    long_voix = duree_wav(d / 'voix.wav'); vf = d / 'vitesse_voix.json'
    try: avant = json.loads(vf.read_text(encoding='utf-8')) if vf.exists() else None
    except Exception: avant = None
    if '--vitesse' in args:
        K, source = round(min(rythme.KMAX, max(0.85, float(args[args.index('--vitesse') + 1]))), 3), 'demandee'
    elif avant and avant.get('rythme') == nom and long_voix and abs((avant.get('longueur_voix') or 0) - long_voix) < 0.3:
        K, source = float(avant['K']), 'gardee'
    else:
        K, source = rythme.facteur(brut, nom), 'mesuree'
    if abs(K - 1) > 0.001: sil(K)
    R = {'rythme': nom, 'K': K, 'source': source, 'debit_brut': brut, 'debit_final': round(brut * K, 2) if brut else None,
         'garde': P['garde'], 'longueur_voix': round(long_voix, 3) if long_voix else None}
    vf.write_text(json.dumps(R, ensure_ascii=False), encoding='utf-8')
    print(f"Rythme « {P['nom']} » : la voix parlait à {brut} caractères par seconde, vitesse {K} ({source}), débit final {R['debit_final']}")
    return K, R

def main():
    d = pathlib.Path(sys.argv[1]); args = sys.argv[2:]
    run('ffmpeg', '-v', 'error', '-y', '-i', str(d / 'voix.mp3'), '-ar', '44100', '-ac', '1', str(d / 'voix.wav'))
    run('ffmpeg', '-v', 'error', '-y', '-i', str(d / 'voix.mp3'), '-ar', '16000', '-ac', '1', str(d / 'v16.wav'))
    run('python3', str(OUT / 'mots.py'), str(d / 'v16.wav'), str(d / 'mots.json'), langue(d))
    rapport = subprocess.run([PY, str(OUT / 'controle.py'), str(d / 'texte.txt'), str(d / 'mots.json')], capture_output=True, text=True).stdout
    (d / 'controle.txt').write_text(rapport, encoding='utf-8'); print(rapport)
    K, R = vitesse(d, args)
    run('ffmpeg', '-v', 'error', '-y', '-i', str(d / 'voix_court.wav'), '-af', f'atempo={K}', str(d / 'voix_finale.wav'))
    m = json.loads((d / 'minutage.json').read_text(encoding='utf-8'))
    m['vitesse'] = R
    caler_mots(d, m)
    rp = d / 'remplacements.json'
    if rp.exists():
        R = json.loads(rp.read_text(encoding='utf-8')); B = m['mots']; M = []; i = 0
        while i < len(B):
            for a, b in R:
                if not a: continue   # un remplacement vide ne remplace rien (sinon la boucle ne finissait jamais)
                if [x['w'] for x in B[i:i + len(a)]] == a:
                    s0, e0 = B[i]['s'], B[i + len(a) - 1]['e']
                    for k, w in enumerate(b): M.append({'w': w, 's': round(s0 + (e0 - s0) * k / len(b), 3), 'e': round(s0 + (e0 - s0) * (k + 1) / len(b), 3)})
                    i += len(a); break
            else: M.append(B[i]); i += 1
        m['mots'] = M
    m['mots'] = [{'w': x['w'], 's': x['s'], 'e': x['e']} for x in m['mots'] if x['w'].strip('«»')]
    pauses(d, m)
    (d / 'minutage.json').write_text(json.dumps(m, ensure_ascii=False), encoding='utf-8')
    print('Durée de la voix :', m['duree'], 's')
    lignes, l, s = [], '', None
    for x in m['mots']:
        if s is None: s = x['s']
        l += x['w'] + ' '
        if x['w'][-1] in '.?…:!,»': lignes.append(f"{s:6.2f}-{x['e']:6.2f} {l}"); l, s = '', None
    (d / 'phrases.txt').write_text('\n'.join(lignes), encoding='utf-8'); print('\n'.join(lignes))

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    temps.mesurer('alignement', main)
