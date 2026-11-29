#!/usr/bin/env python3
"""Le contrôle automatique d'une vidéo finie : sans IA, gratuit, en quelques secondes.

  python3 outils/verifier.py --compte <compte> --video <id>

Vérifie la voix (tout le texte est dit), les pauses (la voix se tait pendant les comptes à rebours), la durée choisie,
l'image (début vide, écran noir, image figée), le son (long silence imprévu, saturation) et les textes de publication.
Écrit <dossier>/verification.json = {date, fichier_mtime, ok, problemes: [{gravite, quoi, moment?}]} et prépare pour le
relecteur des planches d'une image par seconde, avec le temps écrit : <dossier>/controle/planche-<n>.jpg.
gravite : « bloquant » (la vidéo ne doit pas partir), « a_corriger », « a_regarder » (peut-être voulu).
"""
import json, os, re, shutil, subprocess, sys, time, difflib, pathlib
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import systeme, comptes, ecriture
RACINE = systeme.RACINE; M = RACINE / 'moteur'
DUREES = {'tres_courte': (12, 30), 'courte': (25, 52), 'moyenne': (40, 82), 'longue': (80, 185)}
NOM_DUREE = {'tres_courte': '15 à 25 s', 'courte': '30 à 45 s', 'moyenne': '45 à 75 s', 'longue': '1 min 30 à 3 min'}

def ff(*a, sortie=True):
    r = subprocess.run([systeme.ffmpeg(), '-v', 'error', *map(str, a)], capture_output=True, check=True)
    return r.stdout
def mmss(t): t = max(0, t); return f'{int(t // 60)}:{int(t % 60):02d}' if t >= 60 else f'{t:.1f} s'.replace('.', ',')

def reecoute(d, nombre, contexte, debut, fin):
    """Le petit transcripteur se trompe parfois sur un nombre (« 184 » pour « 194 ») : on réécoute ce passage seul, en lui
    donnant la phrase attendue. Vrai si le nombre est bien entendu cette fois (le passage est dans voix.mp3, avant montage)."""
    try:
        from faster_whisper import WhisperModel
        src = d / 'v16.wav' if (d / 'v16.wav').exists() else d / 'voix.wav'
        if not src.exists() or fin <= debut: return False
        brut = ff('-ss', f'{max(0, debut - 1.5):.2f}', '-t', f'{fin - debut + 3:.2f}', '-i', src, '-ac', '1', '-ar', '16000', '-f', 's16le', '-')
        a = np.frombuffer(brut, dtype=np.int16).astype(np.float32) / 32768
        m = WhisperModel('small', device='cpu', compute_type='int8')
        t = ' '.join(x.text for x in m.transcribe(a, language='fr', initial_prompt=' '.join(contexte))[0])
        return nombre in re.sub(r'[  .]', '', t)
    except Exception: return False

def verifier_voix(d, P):
    if not (d / 'mots.json').exists() or not (d / 'texte.txt').exists(): return
    n = lambda w: re.sub(r"[^a-zàâçéèêëîïôûùüÿœ0-9]", '', w.lower())
    A = [n(w) for w in comptes.lire_texte(d / 'texte.txt').replace('’', "'").split() if n(w)]
    B, T, colle = [], [], ''
    for x in json.loads(comptes.lire_texte(d / 'mots.json')):  # « c' » + « est » = « cest », comme dans le texte
        w = x['w'].replace('’', "'")
        if w.endswith("'"): colle += w; continue
        if n(colle + w): B.append(n(colle + w)); T.append((x.get('s', 0), x.get('e', 0)))
        colle = ''
    sm = difflib.SequenceMatcher(None, A, B, autojunk=False)
    for op, a1, a2, b1, b2 in sm.get_opcodes():
        if op in ('delete', 'replace') and a2 - a1 >= 3 and (op == 'delete' or (a2 - a1) - (b2 - b1) >= 2):
            P.append({'gravite': 'bloquant', 'quoi': f"la voix ne dit pas : « {' '.join(A[a1:a2])} »"})
        if op == 'insert' and b2 - b1 >= 4:
            P.append({'gravite': 'a_corriger', 'quoi': f"la voix dit en trop (répétition ?) : « {' '.join(B[b1:b2])} »"})
    # un nombre du texte (année, chiffre) doit être entendu tel quel : la voix avale parfois la fin (« 1968 » dit « 1960 »)
    for op, a1, a2, b1, b2 in sm.get_opcodes():
        if op != 'replace': continue
        for x in A[a1:a2]:
            if re.fullmatch(r'\d{2,}', x) and x not in B[b1:b2] and not reecoute(d, x, A[max(0, a1 - 8):a2 + 8], T[b1][0] if b1 < len(T) else 0, T[b2 - 1][1] if b2 - 1 < len(T) else 0):
                P.append({'gravite': 'a_corriger', 'quoi': f"le nombre « {x} » n'est pas entendu tel quel (on entend « {' '.join(B[b1:b2])} ») : réécoute ce passage ; s'il est faux, écris ce nombre en chiffres dans texte_joue.txt avant de refaire la voix"})
    if sm.ratio() < 0.7: P.append({'gravite': 'a_corriger', 'quoi': f'la voix ressemble peu au texte ({round(sm.ratio() * 100)} %) : réécouter'})

def niveaux(wav_bytes, sr=16000, pas=0.1):
    x = np.frombuffer(wav_bytes, dtype=np.int16).astype(np.float32) / 32768
    k = int(sr * pas); n = len(x) // k
    if n == 0: return x, np.array([])
    rms = np.sqrt(np.mean(x[:n * k].reshape(n, k) ** 2, axis=1) + 1e-12)
    return x, 20 * np.log10(rms)

def verifier_pauses(d, style, P):
    pi = d / 'pauses_inserees.json'
    pauses = json.loads(comptes.lire_texte(pi)) if pi.exists() else []
    if style in ('quiz', 'vraifaux') and not pauses:
        P.append({'gravite': 'bloquant', 'quoi': "aucune pause dans la voix pour laisser répondre (pauses.json manquant) : la réponse arrive pendant le compte à rebours"})
    if not pauses or not (d / 'voix_finale.wav').exists(): return pauses
    _, db = niveaux(ff('-i', d / 'voix_finale.wav', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'))
    for p in pauses:
        a, b = int((p['t'] + 0.25) / 0.1), int((p['t'] + p['duree'] - 0.25) / 0.1)
        if b > a and len(db) > a and np.max(db[a:b]) > -38:
            P.append({'gravite': 'bloquant', 'quoi': 'la voix parle pendant la pause prévue pour répondre', 'moment': mmss(p['t'])})
    return pauses

def verifier_image(V, P):
    W, H, R = 36, 64, 4
    brut = ff('-i', V, '-vf', f'scale={W}:{H},format=gray', '-r', R, '-f', 'rawvideo', '-pix_fmt', 'gray', '-')
    F = np.frombuffer(brut, dtype=np.uint8).reshape(-1, H, W).astype(np.float32)
    if not len(F): P.append({'gravite': 'bloquant', 'quoi': 'la vidéo ne contient aucune image lisible'}); return
    if F[0].mean() < 12 or F[0].std() < 4: P.append({'gravite': 'bloquant', 'quoi': 'la première image est noire ou vide : il faut accrocher dès la première seconde', 'moment': '0 s'})
    noir = F.reshape(len(F), -1).mean(axis=1) < 8
    i = 0
    while i < len(noir):
        if noir[i]:
            j = i
            while j < len(noir) and noir[j]: j += 1
            if (j - i) / R >= 0.5: P.append({'gravite': 'a_corriger', 'quoi': f'écran noir pendant {mmss((j - i) / R)}', 'moment': mmss(i / R)})
            i = j
        else: i += 1
    diff = np.abs(np.diff(F, axis=0)).reshape(len(F) - 1, -1).mean(axis=1) if len(F) > 1 else np.array([])
    i = 0
    while i < len(diff):
        if diff[i] < 0.6:
            j = i
            while j < len(diff) and diff[j] < 0.6: j += 1
            if (j - i) / R >= 6: P.append({'gravite': 'a_regarder', 'quoi': f'image presque figée pendant {mmss((j - i) / R)} (rien ne bouge)', 'moment': mmss(i / R)})
            i = j
        else: i += 1

def verifier_son(V, pauses, P):
    x, db = niveaux(ff('-i', V, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'))
    if not len(db): P.append({'gravite': 'bloquant', 'quoi': 'la vidéo n’a pas de son'}); return
    if np.median(db) < -45: P.append({'gravite': 'bloquant', 'quoi': 'le son est presque muet'})
    dans_pause = lambda t: any(p['t'] - 0.3 <= t <= p['t'] + p['duree'] + 0.3 for p in pauses)
    calme = db < -50; i = 0
    while i < len(calme):
        if calme[i]:
            j = i
            while j < len(calme) and calme[j]: j += 1
            if (j - i) * 0.1 >= 2.5 and not dans_pause(i * 0.1 + 0.5): P.append({'gravite': 'a_corriger', 'quoi': f'silence complet de {mmss((j - i) * 0.1)}', 'moment': mmss(i * 0.1)})
            i = j
        else: i += 1
    if np.sum(np.abs(x) > 0.995) > 200: P.append({'gravite': 'a_regarder', 'quoi': 'le son sature par moments (trop fort)'})

def verifier_textes(v, P):
    pub = v.get('publication')
    if not pub: return
    tout = ' '.join(str(pub.get(k, '')) for k in ('titre', 'description', 'tiktok', 'commentaire'))
    if re.search(r'(?i)\b(todo|lorem|à compléter|a completer|xxx)\b|\[\s*à', tout): P.append({'gravite': 'bloquant', 'quoi': 'un texte de publication contient un passage à compléter'})
    if len(str(pub.get('titre', ''))) > 100: P.append({'gravite': 'a_corriger', 'quoi': f"le titre fait {len(pub['titre'])} caractères (100 au plus sur YouTube)"})
    for k in ('tiktok', 'description'):
        if len(re.findall(r'#\w+', str(pub.get(k, '')))) > 5: P.append({'gravite': 'a_corriger', 'quoi': f'plus de 5 hashtags dans « {k} »'})
    if not pub.get('titre'): P.append({'gravite': 'a_corriger', 'quoi': 'pas de titre de publication'})

def planches(V, d, duree):
    C = d / 'controle'
    if C.exists(): shutil.rmtree(C)
    C.mkdir()
    ff('-y', '-i', V, '-vf', 'scale=240:-2', '-r', 1, C / '%03d.png')
    images = sorted(C.glob('*.png')); P = M / 'public' / 'courante' / 'planche'; sorties = []
    nav = [f'--browser-executable={os.environ["NAVIGATEUR"]}'] if os.environ.get('NAVIGATEUR') else []
    for k in range(0, len(images), 12):
        if P.exists(): shutil.rmtree(P)
        P.mkdir(parents=True)
        lot = images[k:k + 12]
        for i, f in enumerate(lot): shutil.copy(f, P / f'{i:02d}.png')
        out = C / f'planche-{k // 12 + 1}.jpg'
        subprocess.run([systeme.npx(), 'remotion', 'still', 'src/index.ts', 'Planche', str(out), f'--props={json.dumps({"debut": k, "nombre": len(lot)})}', *nav, '--image-format=jpeg', '--log=error'], cwd=M, check=True)
        sorties.append(str(out.relative_to(d.parent.parent)).replace('\\', '/'))
    for f in images: f.unlink()
    return sorties

def verifier_serie(v, d, P):
    """Une partie de série : « PARTIE k/N » à l'écran, le numéro dans le titre, et une fin qui renvoie à la suite."""
    se = v.get('serie') or {}
    try: k, n = int(se.get('partie')), int(se.get('total'))
    except (TypeError, ValueError): return
    if n < 2: return
    try: cfg = json.loads(comptes.lire_texte(d / 'config.json'))
    except Exception: cfg = {}
    cs = cfg.get('serie') or {}
    if (cs.get('partie'), cs.get('total')) != (k, n):
        P.append({'gravite': 'a_corriger', 'quoi': f'« PARTIE {k}/{n} » n’est pas à l’écran : mets "serie": {{"partie": {k}, "total": {n}}} dans config.json, puis refais le rendu'})
    titre = str((v.get('publication') or {}).get('titre', ''))
    if v.get('publication') and not re.search(rf'(?i)\b{k}\s*/\s*{n}\b|partie\s+{k}\b', titre):
        P.append({'gravite': 'a_corriger', 'quoi': f'le titre de publication ne dit pas « partie {k}/{n} »'})
    fin = comptes.lire_texte(d / 'texte.txt')[-260:] if (d / 'texte.txt').exists() else ''
    if k < n and not re.search(r'(?i)abonn', fin):
        P.append({'gravite': 'a_corriger', 'quoi': f'la fin ne renvoie pas à la suite : la partie {k} doit finir sur le suspense puis « Abonne-toi pour voir la partie {k + 1} » (ou une phrase de ce genre)'})
    if k == n and re.search(r'(?i)abonne[- ]toi pour voir la partie', fin):
        P.append({'gravite': 'a_regarder', 'quoi': 'la dernière partie annonce encore une suite : elle doit finir sur la vraie chute'})

def main():
    a = sys.argv[1:]
    c, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    base = comptes.dossier(c); e = json.loads(comptes.lire_texte(base / 'etat.json')); v = e['videos'][vid]
    d = base / 'videos' / vid; V = base / v['video']['fichier']
    P = []; style = v.get('style') or 'dessin'
    duree = systeme.duree(V)
    voulu = v.get('duree') or e.get('duree_videos')
    if voulu in DUREES and not (DUREES[voulu][0] <= duree <= DUREES[voulu][1]):
        P.append({'gravite': 'a_corriger', 'quoi': f'la vidéo dure {mmss(duree)} alors que la durée choisie est {NOM_DUREE[voulu]}'})
    if duree > 180: P.append({'gravite': 'bloquant', 'quoi': f'la vidéo dure {mmss(duree)} : plus de 3 min, refusée en Shorts et en Reels'})
    if v.get('sans_voix'): P.append({'gravite': 'a_regarder', 'quoi': 'vidéo à lire, sans voix : voix non contrôlée (normal) ; vérifie sur les planches que chaque bulle reste assez longtemps pour être lue'})
    elif not (d / 'mots.json').exists(): P.append({'gravite': 'a_corriger', 'quoi': 'la voix n’a pas été préparée (mots.json manquant) : lance outils/prepare.py'})
    else: verifier_voix(d, P)
    try:
        mj = json.loads(comptes.lire_texte(d / 'mots.json')) if (d / 'mots.json').exists() else []
        if mj and mj[0]['s'] > 0.5: P.append({'gravite': 'a_corriger', 'quoi': f"la voix commence à {mmss(mj[0]['s'])} : elle doit partir dès la première image", 'moment': '0 s'})
    except Exception: pass
    # l'écriture (accroche, fin, doublons) : à ce stade la voix est payée, donc ce sont des remarques pour le relecteur
    try:
        for p in ecriture.controler(c, vid, apres_voix=True):
            P.append({'gravite': 'a_regarder', 'quoi': 'écriture : ' + p['quoi']})
    except SystemExit: pass
    pauses = verifier_pauses(d, style, P)
    verifier_image(V, P)
    verifier_son(V, pauses, P)
    verifier_textes(v, P)
    verifier_serie(v, d, P)
    if style in ('quiz', 'vraifaux') and (d / 'plans.tsx').exists() and 'IntroQuiz' not in comptes.lire_texte(d / 'plans.tsx'):
        P.append({'gravite': 'a_corriger', 'quoi': "pas d'ouverture « Tu fais N/N ? » (IntroQuiz) au début du quiz"})
    pl = planches(V, d, duree)
    r = {'date': time.strftime('%Y-%m-%d %H:%M'), 'fichier_mtime': os.stat(V).st_mtime, 'duree': round(duree, 1),
         'ok': not any(p['gravite'] in ('bloquant', 'a_corriger') for p in P), 'problemes': P, 'planches': pl}
    (d / 'verification.json').write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')
    print(('✅ Aucun problème trouvé' if r['ok'] else '⚠️ Problèmes trouvés') + f' — {mmss(duree)}, {len(pl)} planche(s)')
    for p in P: print(f"  [{p['gravite']}] {p.get('moment', '')} {p['quoi']}")

if __name__ == '__main__': main()
