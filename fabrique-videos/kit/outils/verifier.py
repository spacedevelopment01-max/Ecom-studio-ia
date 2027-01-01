#!/usr/bin/env python3
"""Le contrôle automatique d'une vidéo finie : sans IA, gratuit, en quelques secondes.

  python3 outils/verifier.py --compte <compte> --video <id>

Vérifie la voix (tout le texte est dit), les pauses (la voix se tait pendant les comptes à rebours), la durée choisie,
l'image (début vide, écran noir, image figée), le son (long silence imprévu, saturation) et les textes de publication.
Écrit <dossier>/verification.json = {date, fichier_mtime, ok, problemes: [{gravite, quoi, moment?}]} et prépare pour le
relecteur des planches d'une image par seconde, avec le temps écrit : <dossier>/controle/planche-<n>.jpg.
gravite : « bloquant » (la vidéo ne doit pas partir), « a_corriger », « a_regarder » (peut-être voulu).
3.29 : les planches sont faites ici même à partir de video.mp4 (FFmpeg et Pillow), sans le moteur vidéo : ce contrôle n'attend
plus son tour dans l'atelier du moteur, et ce qu'il a trouvé est toujours écrit, même si une planche ou un contrôle échoue.
"""
import json, os, re, shutil, subprocess, sys, time, difflib, pathlib
try: import numpy as np
except Exception as _x:
    # 3.29 : sur un vieux processeur, numpy peut refuser de se charger ; on le dit en clair (le journal garde la dernière ligne)
    sys.exit(f'Le contrôle ne peut pas démarrer : numpy (les calculs de Clap) ne se charge pas sur cet ordinateur ({type(_x).__name__} : '
             f'{str(_x).strip().splitlines()[0][:200] if str(_x).strip() else "sans message"}). Lance outils/moteur.py --reparer.')
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import systeme, comptes, ecriture, relances
import juge_accroches as JA
import juge_debut as JD
import mots_dits as MD
import debut_mesures as DM
import profils_debut as PD
RACINE = systeme.RACINE; M = RACINE / 'moteur'
# 2.97 : jusqu'à 5 minutes. « longue » est passée à 1 min 30 à 2 min, mais une vidéo écrite avant (jusqu'à 3 min) passe encore :
# la longueur d'un nouveau texte est tenue avant la voix par ecriture.py
# 3.17 : « courte » (le format par défaut) passe à 20 à 35 s ; une vidéo faite avant garde 30 à 45 s (DUREES_AVANT_317)
DUREES = {'tres_courte': (12, 30), 'courte': (17, 40), 'moyenne': (40, 82), 'longue': (80, 185),
          'min3': (110, 190), 'min4': (170, 250), 'min5': (230, 310)}
DUREES_AVANT_317 = {'courte': (25, 52)}
DUREE_ILLUSION = (18, 55)   # 3.33 : une illusion dure ce que durent ses 5 à 7 phrases (environ 25 à 50 s), quelle que soit la durée choisie
PREMIERE_SOMBRE = ('peur',)   # 3.21 : styles dont la première image peut être sombre (on doit y voir quelque chose)
LONGUES = ('min4', 'min5')   # plus de 3 minutes, choisies par l'utilisateur : une vidéo normale sur YouTube, pas un Short
SANS_VOIX = ('echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels', 'combat')   # styles toujours sans voix (rien à lire : pas de contrôle de voix ni d'écriture)
JEUX = ('quiz', 'vraifaux', 'emojis', 'preferes', 'duel', 'intrus')
# les styles qui expliquent (recettes/accroche.md, « Deux ouvertures ») : ils disent leur sujet avec son vrai nom dès la première phrase
EXPLICATIONS = PD.styles_ouverture('explication')
NOM_DUREE = {'tres_courte': '15 à 25 s', 'courte': '20 à 35 s', 'moyenne': '45 à 75 s', 'longue': '1 min 30 à 2 min',
             'min3': '2 à 3 min', 'min4': '3 à 4 min', 'min5': '4 à 5 min'}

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
        brut = systeme.pcm16(['-ss', f'{max(0, debut - 1.5):.2f}', '-t', f'{fin - debut + 3:.2f}', '-i', src], 16000)
        a = np.frombuffer(brut, dtype=np.int16).astype(np.float32) / 32768
        try: m = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
        except Exception: m = WhisperModel('small', device='cpu', compute_type='int8')
        t = ' '.join(x.text for x in m.transcribe(a, language=systeme.langue(d), initial_prompt=' '.join(contexte))[0])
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
    verifier_mots_dits(d, A, B, T, sm, P, [w for w in comptes.lire_texte(d / 'texte.txt').replace('’', "'").split() if n(w)])

def mots_a_reecouter(A, B, sm):
    """3.18 (outils/mots_dits.py) : les mots qui comptent que la première transcription n'a pas entendus, avec leur passage
    [(index dans A, b1, b2)]. Un seul mot suffit (avant : 3 d'affilée)."""
    res = []
    for op, a1, a2, b1, b2 in sm.get_opcodes():
        if op not in ('delete', 'replace'): continue
        # large à ce stade (« le nord » transcrit « l'automne » : autant de mots de chaque côté) : c'est la réécoute sans
        # souffleur, ensuite, qui décide
        voisins = [MD.norme(w) for w in B[max(0, b1 - 2):b2 + 2]]
        for k in range(a1, a2):
            if MD.compte(A[k]) and not any(MD.proche(MD.norme(A[k]), h) for h in voisins): res.append((k, b1, b2))
    return res

def reecoute_mots(d, debut, fin, modele=[]):
    """Réécoute un passage de la voix SANS lui souffler la phrase attendue (un transcripteur à qui on donne le texte croit
    l'entendre) : les mots entendus, ou None si on ne peut pas réécouter."""
    try:
        from faster_whisper import WhisperModel
        src = d / 'v16.wav' if (d / 'v16.wav').exists() else d / 'voix.wav'
        if not src.exists(): return None
        brut = systeme.pcm16(['-ss', f'{max(0, debut - 1.2):.2f}', '-t', f'{max(0.5, fin - debut) + 2.4:.2f}', '-i', src], 16000)
        a = np.frombuffer(brut, dtype=np.int16).astype(np.float32) / 32768
        if not modele:
            try: modele.append(WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True))
            except Exception: modele.append(WhisperModel('small', device='cpu', compute_type='int8'))
        n = lambda w: re.sub(r"[^a-zàâçéèêëîïôûùüÿœ0-9]", '', w.lower())
        return [n(w) for x in modele[0].transcribe(a, language=systeme.langue(d), condition_on_previous_text=False)[0] for w in x.text.replace("'", ' ').split() if n(w)]
    except Exception: return None

def manque_a_sa_place(A, k, entendus):
    """Ce qui arrive au mot k, réécouté seul (outils/mots_dits.py) : "absent" (la voix passe de ses voisins au mot d'après),
    "remplace" (on entend un autre mot à sa place), ou None (il est dit, même mal écrit ; ou réécoute impossible)."""
    if not entendus: return None
    a0 = max(0, k - 4)
    return dict(MD.manquants(A[a0:k + 5], entendus)).get(k - a0)

def verifier_mots_dits(d, A, B, T, sm, P, Ao=()):
    sus = mots_a_reecouter(A, B, sm)
    if not sus: return
    mm = d / 'minutage.json'
    M = []
    try:
        if mm.exists():
            n = lambda w: re.sub(r"[^a-zàâçéèêëîïôûùüÿœ0-9]", '', w.lower())
            M = [x for x in json.loads(comptes.lire_texte(mm))['mots'] if n(x['w'])]
    except Exception: M = []
    for k, b1, b2 in sus[:12]:
        debut = T[b1 - 1][1] if 0 < b1 <= len(T) else (T[0][0] if T else 0)
        fin = T[b2][0] if b2 < len(T) else debut + 1
        entendus = reecoute_mots(d, debut, fin)
        genre = manque_a_sa_place(A, k, entendus)
        if not genre: continue
        quand = f" (vers {mmss(M[k]['s'])} dans la vidéo)" if len(M) == len(A) else ''
        cite = f"« {A[k]} » (« … {' '.join(A[max(0, k - 3):k + 1])} »){quand}"
        if genre == 'absent':
            P.append({'gravite': 'a_corriger', 'quoi': f"la voix ne dit pas le mot {cite}, alors que les sous-titres l'écrivent : réécouté seul, la voix passe directement au mot suivant. Refais la voix (une voix gratuite ne coûte rien ; une voix payée attend l'accord du client)"})
        else:
            on = ' '.join(entendus)
            # un nom propre (souvent étranger : « Tamam Shud ») peut sonner autrement sans être oublié : à réécouter, sans bloquer
            propre = k < len(Ao) and Ao[k][:1].isupper() and (k == 0 or not Ao[k - 1].endswith(('.', '!', '?', '…')))
            P.append({'gravite': 'a_regarder' if propre else 'a_corriger', 'quoi': f"la voix ne dit pas le mot {cite} : réécouté deux fois, on entend un autre mot à sa place (« {on} »), alors que les sous-titres écrivent ce mot. " + ("Réécoute ce nom : s'il est mal prononcé, écris-le comme il se dit dans texte_joue.txt avant de refaire la voix" if propre else "Refais la voix (une voix gratuite ne coûte rien ; une voix payée attend l'accord du client)")})

def niveaux(wav_bytes, sr=16000, pas=0.1):
    x = np.frombuffer(wav_bytes, dtype=np.int16).astype(np.float32) / 32768
    k = int(sr * pas); n = len(x) // k
    if n == 0: return x, np.array([])
    rms = np.sqrt(np.mean(x[:n * k].reshape(n, k) ** 2, axis=1) + 1e-12)
    return x, 20 * np.log10(rms)

def verifier_pauses(d, style, P):
    pi = d / 'pauses_inserees.json'
    pauses = json.loads(comptes.lire_texte(pi)) if pi.exists() else []
    if style in ('quiz', 'vraifaux', 'emojis', 'preferes', 'intrus') and not pauses:
        P.append({'gravite': 'bloquant', 'quoi': "aucune pause dans la voix pour laisser répondre (pauses.json manquant) : la réponse arrive pendant le compte à rebours"})
    if not pauses or not (d / 'voix_finale.wav').exists(): return pauses
    _, db = niveaux(systeme.pcm16(['-i', d / 'voix_finale.wav'], 16000))
    for p in pauses:
        a, b = int((p['t'] + 0.25) / 0.1), int((p['t'] + p['duree'] - 0.25) / 0.1)
        if b > a and len(db) > a and np.max(db[a:b]) > -38:
            P.append({'gravite': 'bloquant', 'quoi': 'la voix parle pendant la pause prévue pour répondre', 'moment': mmss(p['t'])})
    return pauses

# 3.17 (règle du propriétaire : « quelque chose change à l'image toutes les 1,5 à 2 s ») : une image presque figée gêne dès
# 3 s (avant : 6 s), et un passage de plus de 3,5 s sans rien de nouveau à l'image (ni nouveau plan, ni élément qui arrive,
# ni mouvement qui change vraiment l'image) est à corriger. Les sous-titres ne comptent pas (ils changent à chaque mot), ni les
# temps de réponse des jeux (le compte à rebours), ni les styles calculés qui bougent sans cesse.
FIGEE_MAX = 3.0
RYTHME_MAX = 3.5
RYTHME_VISE = (1.5, 2.0)
RYTHME_SANS = SANS_VOIX + ('fondhypnotique',)
BANDE_SOUS_TITRES = {'bas': (0.66, 0.80), 'petit': (0.76, 0.84)}   # 3.17 : les sous-titres ne descendent plus sous 79 % (82 % en petit)

def changements(F, R, grand=0.12, pop=0.012):
    """Les moments où quelque chose de nouveau arrive à l'image : un plan qui change, un élément qui apparaît, ou un mouvement
    qui a changé plus de 12 % de l'image depuis le dernier changement. Mesuré sur les démonstrations du site : un dessin animé
    bien rythmé change toutes les 0,7 s en moyenne ; un plan réel de 4 s sur le même paysage n'a aucun changement."""
    a, t = 0, []
    for j in range(2, len(F)):
        if (np.abs(F[j] - F[a]) > 25).mean() > grand or (np.abs(F[j] - F[j - 2]) > 40).mean() > pop:
            if not t or j / R - t[-1] >= 0.4: t.append(j / R)
            a = j
    return t

def trous_rythme(t, duree, pauses=()):
    """Les passages sans changement [(début, longueur)], hors temps de réponse des jeux (pauses)."""
    bornes = [0.0] + list(t) + [duree]
    out = []
    for a, b in zip(bornes, bornes[1:]):
        libre = b - a
        for p in pauses:
            x, y = max(a, p['t']), min(b, p['t'] + p['duree'] + 0.5)
            if y > x: libre -= (y - x)
        if libre > RYTHME_MAX: out.append((a, b - a))
    return out

def verifier_rythme(V, style, cfg, pauses, P):
    if style in RYTHME_SANS: return
    mode = 'petit' if cfg.get('sousTitresTaille') == 'petit' else cfg.get('sousTitres', 'bas')
    if mode == 'centre': return   # la phrase en grand au centre est l'image elle-même
    W, H, R = 72, 128, 10
    F = np.frombuffer(systeme.images_grises(['-i', V], W, H, R), dtype=np.uint8).reshape(-1, H, W).astype(np.float32)
    if len(F) < 3: return
    if mode in BANDE_SOUS_TITRES:
        a, b = BANDE_SOUS_TITRES[mode]; F[:, int(H * a):int(H * b), :] = 0
    t = changements(F, R)
    trous = trous_rythme(t, len(F) / R, pauses)
    for debut, n in trous[:4]:
        P.append({'gravite': 'a_corriger', 'moment': mmss(debut), 'quoi': f'rien de nouveau à l’image pendant {mmss(n)} : il faut un changement '
                  f'toutes les {RYTHME_VISE[0]:.1f} à {RYTHME_VISE[1]:.0f} s (un autre plan, un élément qui arrive, un zoom marqué, un détail montré de près)'.replace('.', ',')})
    if len(trous) > 4: P.append({'gravite': 'a_corriger', 'quoi': f'et {len(trous) - 4} autres passages de plus de {mmss(RYTHME_MAX)} sans rien de nouveau à l’image'})
    moy = (len(F) / R) / max(1, len(t))
    if not trous and moy > 2.5:
        P.append({'gravite': 'a_regarder', 'quoi': f'image peu rythmée : un changement toutes les {mmss(moy)} en moyenne (visé : 1,5 à 2 s)'})

AUCUNE_IMAGE = 'la vidéo ne contient aucune image lisible'

def verifier_image(V, P, sombre=False, figee=FIGEE_MAX, pauses=(), premiere_sombre=False):
    """sombre : un fond noir voulu (style illusion) ; une image n'est alors « vide » que si rien ne s'y voit.
    premiere_sombre (3.21, audit point 8 : « un premier écran volontairement sombre est examiné selon le format ») : une vidéo
    qui fait peur peut s'ouvrir dans le noir, pourvu qu'on y voie quelque chose ; une vidéo illisible bloque toujours."""
    W, H, R = 36, 64, 4
    brut = systeme.images_grises(['-i', V], W, H, R)
    F = np.frombuffer(brut, dtype=np.uint8).reshape(-1, H, W).astype(np.float32)
    if not len(F): P.append({'gravite': 'bloquant', 'quoi': AUCUNE_IMAGE}); return
    if (F[0].std() < 4 if (sombre or premiere_sombre) else F[0].mean() < 12 or F[0].std() < 4): P.append({'gravite': 'bloquant', 'quoi': 'la première image est noire ou vide : il faut accrocher dès la première seconde', 'moment': '0 s'})
    noir = F.reshape(len(F), -1).mean(axis=1) < 8
    if sombre: noir &= F.reshape(len(F), -1).std(axis=1) < 4
    i = 0
    while i < len(noir):
        if noir[i]:
            j = i
            while j < len(noir) and noir[j]: j += 1
            if (j - i) / R >= 0.5: P.append({'gravite': 'a_corriger', 'quoi': f'écran noir pendant {mmss((j - i) / R)}', 'moment': mmss(i / R)})
            i = j
        else: i += 1
    # essai « Le dessin qui prend vie » : une image presque noire (un passage de page, une nuit sans lumière) fait défiler
    if not sombre:
        M = F.reshape(len(F), -1)
        presque = (M.mean(axis=1) < 24) & (M.max(axis=1) < 90) & ~noir
        i = 0
        while i < len(presque):
            if presque[i]:
                j = i
                while j < len(presque) and presque[j]: j += 1
                if (j - i) / R >= 1: P.append({'gravite': 'a_regarder', 'quoi': f'image presque noire pendant {mmss((j - i) / R)} : on ne voit plus rien sur un téléphone', 'moment': mmss(i / R)})
                i = j
            else: i += 1
    if not sombre: verifier_ecran_vide(V, P)
    diff = np.abs(np.diff(F, axis=0)).reshape(len(F) - 1, -1).mean(axis=1) if len(F) > 1 else np.array([])
    i = 0
    while i < len(diff):
        if diff[i] < 0.6:
            j = i
            while j < len(diff) and diff[j] < 0.6: j += 1
            libre = (j - i) / R - sum(max(0, min(j / R, p['t'] + p['duree'] + 0.5) - max(i / R, p['t'])) for p in pauses)   # le temps de répondre ne compte pas
            if libre >= figee: P.append({'gravite': 'a_corriger' if figee < 6 else 'a_regarder', 'quoi': f'image presque figée pendant {mmss((j - i) / R)} (rien ne bouge)', 'moment': mmss(i / R)})
            i = j
        else: i += 1

VIDE_MIN = 0.2   # secondes d'écran uni qui se voient (et font défiler) au milieu d'une vidéo

def ecrans_vides(ecarts, R, duree_fin=0.5):
    """[(debut, duree)] des moments où l'écran est uni (papier sans dessin, fond tout bleu…) pendant VIDE_MIN ou plus.
    ecarts = l'écart des gris de chaque image (36 × 64). Uni = presque rien ne s'y voit (écart sous 5, et sous le tiers de
    l'écart habituel de la vidéo). La première image a son propre contrôle, et la dernière demi-seconde peut finir en fondu."""
    e = np.asarray(ecarts, dtype=np.float32)
    if len(e) < 3: return []
    uni = (e < 5) & (e < np.median(e) * 0.35)
    fin = len(e) - int(duree_fin * R)
    res, i = [], 1
    while i < fin:
        if uni[i]:
            j = i
            while j < len(e) and uni[j]: j += 1
            if (j - i) / R >= VIDE_MIN - 1e-6: res.append((i / R, (j - i) / R))
            i = j
        else: i += 1
    return res

def verifier_ecran_vide(V, P):
    """3.18 (vidéo du croissant) : un passage de page laissait l'écran tout uni 0,3 s, quatre fois, et rien ne le voyait (le
    contrôle regardait 4 images par seconde, et seulement le noir). Ici 15 images par seconde, toutes couleurs."""
    R = 15
    try: brut = systeme.images_grises(['-i', V], 36, 64, R)
    except Exception: return
    F = np.frombuffer(brut, dtype=np.uint8).reshape(-1, 64, 36).astype(np.float32)
    for t, d in ecrans_vides(F.reshape(len(F), -1).std(axis=1), R):
        P.append({'gravite': 'a_corriger', 'quoi': f'écran vide pendant {d:.1f} s (la page est toute unie, sans dessin ni texte) : un passage de plan ne doit jamais montrer une page vide', 'moment': mmss(t)})

def depart_voix(d):
    """3.12 : la seconde où la voix part vraiment dans voix_finale.wav (le premier vingtième de seconde au-dessus de 10 % du plus
    fort des 3 premières secondes) ; None si on ne peut pas le mesurer. Mesuré sur les vidéos de Clap : 0,04 à 0,06 s d'habitude."""
    f = d / 'voix_finale.wav'
    if not f.exists(): return None
    try:
        import wave
        with wave.open(str(f)) as w:
            sr, n = w.getframerate(), w.getnchannels()
            a = np.frombuffer(w.readframes(sr * 3), dtype=np.int16).astype(np.float32)
        if n > 1: a = a[:len(a) // n * n].reshape(-1, n).mean(axis=1)
        pas = max(1, int(sr * 0.02)); r = np.array([np.sqrt((a[i:i + pas] ** 2).mean()) for i in range(0, len(a) - pas, pas)])
        if not len(r) or r.max() < 50: return None
        return float(np.argmax(r > r.max() * 0.1) * 0.02)
    except Exception: return None

def verifier_debut(V, d, v, style, P):
    """3.12, recettes/accroche.md : les 3 premières secondes. La voix part tout de suite ; l'image 0 est déjà là (jamais un fondu
    depuis le noir) ; l'accroche a été jugée."""
    if style not in SANS_VOIX and not v.get('sans_voix'):
        t = depart_voix(d)
        if t is not None and t > 0.35:
            P.append({'gravite': 'a_corriger', 'quoi': f'la voix part à {mmss(t)} : elle doit partir dès la première image (retire le silence au début de voix_finale.wav, puis refais le rendu)', 'moment': '0 s'})
    try:
        brut = systeme.images_grises(['-t', '2', '-i', V], 36, 64, 8)
        F = np.frombuffer(brut, dtype=np.uint8).reshape(-1, 64, 36).astype(np.float32)
        if len(F) > 4 and style != 'illusion':
            s0, s1 = float(F[0].std()), float(max(f.std() for f in F[1:12]))
            if s1 > 8 and s0 < 0.6 * s1:
                P.append({'gravite': 'a_corriger', 'quoi': 'l’image 0 apparaît en fondu ou presque vide : à la première image, le sujet doit déjà être là (aucune entrée depuis le noir ou depuis rien)', 'moment': '0 s'})
    except Exception: pass
    if not (d / 'accroches.json').exists(): return   # une vidéo écrite avant 3.12 : rien à juger
    # 3.20 : le vrai début, vu par un spectateur neuf (outils/juge_debut.py), pour les vidéos créées depuis 3.20
    if str(v.get('cree') or '') >= DATE_320:
        jd, err = JD.jugement(d, V)
        if err: P.append({'gravite': 'a_corriger', 'quoi': 'début : ' + err, 'moment': '0 s'})
        elif not JD.valide(jd):
            # 3.21 : la note seule ne décide plus (elle varie d'un passage à l'autre) : il faut que le spectateur reste, comprenne
            # le sujet et attende ce que la vidéo va donner, sans contradiction
            pourquoi = (f"un spectateur neuf ne s'arrêterait pas ({jd.get('note')}/10, « {str(jd.get('ressenti', ''))[:80]} »)" if JD.nombre(jd.get('arret')) < JD.ENVIE_MIN or 'compris' not in jd
                        else f"{jd.get('note')}/10, sujet compris {jd.get('compris')}, attente {jd.get('attente_coherente')}"
                             + (f", contradiction : {jd['contradiction']}" if jd.get('contradiction') else '')
                             + (f", flou à 2 s : {jd['flou_2s']}" if jd.get('flou_2s') else ''))
            P.append({'gravite': 'a_regarder' if int(jd.get('tours') or 0) >= JD.TOURS_MAX else 'a_corriger', 'moment': '0 s',
                      'quoi': f"début : {pourquoi} : {jd.get('defaut', '')} "
                              f"À changer : {jd.get('a_changer', '')}. {jd.get('mieux', '')} Change ce qui ne coûte rien (image 0, texte à l'écran, moment), refais le rendu, puis outils/juge_debut.py"})
    # 3.21 : une explication dit (ou écrit) son sujet avec son vrai nom avant 2 s (recettes/accroche.md, « Deux ouvertures »)
    if str(v.get('cree') or '') >= DATE_321 and style in EXPLICATIONS and not v.get('sans_voix'):
        try: mp = DM.mot_porteur(d, v, DM.accroche_ecran(v))
        except Exception: mp = None
        if mp and (mp['compris_a'] is None or mp['compris_a'] > 2.0):
            P.append({'gravite': 'a_corriger', 'moment': '0 s', 'quoi': f"début : le vrai nom du sujet (« {mp['mot']} ») "
                      + (f"n'arrive qu'à {mmss(mp['compris_a'])}" if mp['compris_a'] is not None else "n'est ni dit ni écrit")
                      + " : une explication le dit ou l'écrit avant 2 s (dans la première phrase, ou dans le texte à l'écran) ; "
                        "si le sujet a un autre nom, écris-le dans « mot_cle » de la vidéo"})
    # 3.21 : le premier changement à l'image pendant l'accroche (profil du style). Un conseil seulement : seules des mesures
    # sur de vraies publications justifient d'en faire une règle (outils/experience.py)
    pr = PD.profil(style)
    if str(v.get('cree') or '') >= DATE_321 and pr.get('premier_changement') and not pr.get('immobile') and style not in RYTHME_SANS:
        try:
            cfg = lire_json(d / 'config.json', {}) or {}
            ch = DM.changements_debut(V, 'petit' if cfg.get('sousTitresTaille') == 'petit' else cfg.get('sousTitres', 'bas'), 3.0)
        except Exception: ch = None
        if ch and (ch['premier'] is None or ch['premier'] > pr['premier_changement']):
            P.append({'gravite': 'a_regarder', 'moment': '0 s', 'quoi': 'début : ' + (f"rien ne change à l'image avant {mmss(ch['premier'])}" if ch['premier'] is not None else "rien ne change à l'image pendant les 3 premières secondes")
                      + f" (pour ce style, un premier changement avant {mmss(pr['premier_changement'])} : {pr['debut'].lower()})"})
    j, err = JA.jugement_valable(d)
    if err:
        # après la voix, l'accroche ne se change plus sans payer : un simple conseil ; sans voix, elle se refait gratuitement
        P.append({'gravite': 'a_corriger' if style in SANS_VOIX else 'a_regarder', 'quoi': 'accroche : ' + err})
    elif style in SANS_VOIX and not j.get('meilleures'):
        P.append({'gravite': 'a_corriger', 'quoi': f'accroche : aucune accroche notée {JA.NOTE_MIN} ou plus par le juge'})

def son_coupe(d):
    """3.33 : le client a coupé la musique et les bruitages (salle de montage, « Le son » : la vidéo, sinon la chaîne). Sans voix, la
    vidéo est alors muette, et c'est voulu (il pose son propre son dans TikTok) : avant, elle était « presque muette », donc bloquée."""
    L = [(lire_json(f, {}) or {}).get('niveaux') for f in (d.parent.parent / 'reglages.json', d / 'config.json')]; nv = {'musique': 1, 'bruitages': 1}
    for n in L: nv.update({k: x for k, x in (n if isinstance(n, dict) else {}).items() if k in nv and isinstance(x, (int, float))})
    return not any(x > 0 for x in nv.values())

def verifier_son(V, pauses, P, muette=False):
    x, db = niveaux(systeme.pcm16(['-i', V], 16000))
    if not len(db): P.append({'gravite': 'bloquant', 'quoi': 'la vidéo n’a pas de son'}); return
    if muette: P.append({'gravite': 'a_regarder', 'quoi': 'le client a coupé la musique et les bruitages de cette vidéo sans voix : elle est muette, c’est son choix'}); return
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

def verifier_textes(v, P, duree_video=None):
    # 3.29 : chaque problème relevé ici porte « textes » : le serveur sait alors qu'il se corrige sans refaire le rendu
    n = len(P)
    try: _verifier_textes(v, P, duree_video)
    finally:
        for p in P[n:]: p['textes'] = True

def textes_de(v):
    """les textes de publication de la vidéo, toujours un objet. 3.29 : « publication » rangé comme une phrase ou une liste arrêtait
    le contrôle des textes sur une erreur (« contrôle impossible »), sans la marque « textes » : la correction refaisait le rendu
    alors que seuls les textes étaient à réécrire. Ce qui n'est pas un objet vaut des textes absents."""
    pub = v.get('publication')
    return pub if isinstance(pub, dict) else {}

def _verifier_textes(v, P, duree_video=None):
    pub = textes_de(v)
    # 3.29 : une vidéo sans textes de publication passait le contrôle, puis restait « validée » sans aucun bouton pour la publier
    if not pub:
        # 3.29 : ce manque n'est « à corriger » qu'une fois la vidéo montée (« video » écrit dans l'état : c'est là que passe le
        # contrôleur). Celui qui fabrique la vidéo lance ce contrôle AVANT d'écrire « video », puis écrit les textes : il lisait
        # « Problèmes trouvés » à chaque nouvelle vidéo, et refaisait un contrôle pour rien. Avant « video », c'est un rappel.
        if v.get('video'): P.append({'gravite': 'a_corriger', 'quoi': 'les textes de publication manquent (le titre, la description, le texte TikTok, le commentaire épinglé) : écris-les dans « publication », sans toucher à la vidéo'})
        else: P.append({'gravite': 'a_regarder', 'quoi': 'les textes de publication ne sont pas encore écrits (le titre, la description, le texte TikTok, le commentaire épinglé) : écris-les dans « publication » juste après « video » ; une vidéo montée ne passe pas le contrôle sans eux'})
        return
    tout = ' '.join(str(pub.get(k, '')) for k in ('titre', 'description', 'tiktok', 'commentaire'))
    # 3.33 : « todo » est un mot courant en espagnol et en portugais (« todo el mundo ») : seul « TODO : » ou « [todo » est un oubli
    if re.search(r'(?i)\b(lorem|à compléter|a completer|xxx)\b|\[\s*(à|todo)|\btodo\s?:', tout): P.append({'gravite': 'bloquant', 'quoi': 'un texte de publication contient un passage à compléter'})
    if len(str(pub.get('titre', ''))) > 100: P.append({'gravite': 'a_corriger', 'quoi': f"le titre fait {len(pub['titre'])} caractères (100 au plus sur YouTube)"})
    for k in ('tiktok', 'description'):
        if len(re.findall(r'#\w+', str(pub.get(k, '')))) > 5: P.append({'gravite': 'a_corriger', 'quoi': f'plus de 5 hashtags dans « {k} »'})
    if not pub.get('titre'): P.append({'gravite': 'a_corriger', 'quoi': 'pas de titre de publication'})
    # 3.21 (audit, point 8) : une vidéo de plus de 3 minutes n'est jamais présentée comme un Short ; et aucun texte ne promet
    # d'être payé par TikTok (le programme de récompenses a d'autres conditions que Clap ne peut pas garantir)
    if (v.get('duree') in LONGUES or (duree_video or 0) > 180) and re.search(r'(?i)#\s*shorts?\b|\byoutube\s+shorts?\b', tout):
        P.append({'gravite': 'bloquant', 'quoi': 'la vidéo dure plus de 3 min : ce n’est pas un Short, retire « #shorts » des textes de publication'})
    if re.search(r'(?i)(programme|fonds)\s+(de\s+)?(récompenses|recompenses|créateurs|createurs)|creator\s+rewards', tout):
        P.append({'gravite': 'a_corriger', 'quoi': 'un texte de publication parle du programme de récompenses de TikTok : Clap ne promet jamais qu’une vidéo y est admise'})

# 3.29 : les planches du relecteur sont assemblées ici même, comme juge_debut.planche() : FFmpeg prend chaque image dans la
# vidéo finie, Pillow les range et écrit le temps. Avant, chaque planche lançait le moteur vidéo (son paquet refait toutes les
# 12 s de vidéo, après avoir attendu son tour dans l'atelier) : sur un ordinateur lent, le contrôle dépassait sa limite, et la
# moindre panne du moteur faisait perdre tout ce qu'il avait trouvé. Même planche que moteur/src/Planche.tsx : 1440 × 854,
# 12 images de 240 × 427 (6 × 2), le temps en jaune sur fond noir en haut à gauche de chaque image.
PLANCHE_COLONNES, PLANCHE_LIGNES, CASE_L, CASE_H = 6, 2, 240, 427
PAR_PLANCHE = PLANCHE_COLONNES * PLANCHE_LIGNES
POLICES_PLANCHE = ('Bricolage-800.ttf', 'Instrument-700.ttf', 'Baloo2-800.ttf')   # fournies avec Clap (moteur/public/polices)
IMAGE_MAX_S = 180   # une image qui ne vient pas en 3 minutes ne viendra pas : on passe à la suivante
LOT_MAX_S = 900     # les 12 images d'une planche en un seul lancement : 15 minutes au plus, puis image par image

def police_planche(taille=22):
    """la police du temps écrit sur les planches : une police de Clap, jamais une police de l'ordinateur ; None s'il n'y en a
    aucune (le temps est alors écrit avec la petite police de Pillow, agrandie)"""
    from PIL import ImageFont
    for n in POLICES_PLANCHE:
        try: return ImageFont.truetype(str(M / 'public' / 'polices' / n), taille)
        except Exception: pass
    try: return ImageFont.load_default(taille)   # Pillow 10.1 et plus : sa propre police, à la bonne taille
    except Exception: return None

def etiquette(P, x, y, texte, police, couleur=(255, 210, 63)):
    """le texte en jaune sur un fond noir arrondi, posé en (x, y) sur l'image P ; rend sa largeur"""
    from PIL import Image, ImageDraw
    D = ImageDraw.Draw(P, 'RGBA')
    if police is not None:
        a, b, c, e = D.textbbox((0, 0), texte, font=police)
        l, h = c + 16, 30
        try: D.rounded_rectangle([x, y, x + l, y + h], radius=8, fill=(0, 0, 0, 191))
        except AttributeError: D.rectangle([x, y, x + l, y + h], fill=(0, 0, 0, 191))
        D.text((x + 8, y + h // 2), texte, fill=couleur, font=police, anchor='lm')
        return l
    # aucune police à la bonne taille : la petite police de Pillow, agrandie deux fois (elle reste lisible)
    from PIL import ImageFont
    f = ImageFont.load_default()
    m = Image.new('L', (8 * len(texte) + 8, 16), 0); ImageDraw.Draw(m).text((2, 2), texte, fill=255, font=f)
    m = m.crop(m.getbbox() or (0, 0, 1, 1)); m = m.resize((m.width * 2, m.height * 2), Image.NEAREST)
    l, h = m.width + 16, 30
    D.rectangle([x, y, x + l, y + h], fill=(0, 0, 0, 191))
    P.paste(couleur, (x + 8, y + (h - m.height) // 2), m)
    return l

def image_a(V, t, sortie):
    """l'image de la vidéo à t secondes, réduite à la largeur d'une case, écrite dans « sortie ». Rend '' si elle y est, sinon
    la raison (la dernière ligne de FFmpeg)."""
    try: sortie.unlink()
    except OSError: pass
    try:
        r = subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', str(V), '-frames:v', '1', '-vf', f'scale={CASE_L}:-2', str(sortie)],
                           capture_output=True, timeout=IMAGE_MAX_S)
        err = (r.stderr or b'').decode('utf-8', errors='replace').strip().splitlines()
    except subprocess.TimeoutExpired: return f'FFmpeg n’a pas répondu en {IMAGE_MAX_S // 60} minutes'
    except OSError as x: return f'FFmpeg ne se lance pas ({raison(x)})'
    try:
        if sortie.stat().st_size > 0: return ''
    except OSError: pass
    return (err[-1][:200] if err else 'FFmpeg n’a rendu aucune image')

def images_du_lot(V, temps, fichiers):
    """Les images d'une planche en un seul lancement de FFmpeg : la vidéo n'est décodée qu'une fois pour les 12 (mesuré : trois
    fois plus vite qu'un lancement par image, et les mêmes images au point près). « trim » prend la première image à partir de
    chaque temps, comme « -ss ». Ce qui manque ensuite est repris image par image (image_a) : rien ne dépend de ce lancement."""
    args = []
    for t, f in zip(temps, fichiers):
        try: f.unlink()
        except OSError: pass
        depuis = max(0.0, t - temps[0])   # compté depuis la première image du lot (« -ss » remet le temps à zéro)
        args += ['-map', '0:v:0', '-vf', f'trim=start={depuis:.2f},scale={CASE_L}:-2', '-frames:v', '1', str(f)]
    try: subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-ss', f'{temps[0]:.2f}', '-i', str(V), *args], capture_output=True, timeout=LOT_MAX_S)
    except (subprocess.TimeoutExpired, OSError): pass

def planche_de(cases, police):
    """une planche : les images de « cases » ([(seconde, image ou None)], 12 au plus) rangées en 6 × 2, chacune avec son temps"""
    from PIL import Image, ImageOps
    P = Image.new('RGB', (PLANCHE_COLONNES * CASE_L, PLANCHE_LIGNES * CASE_H), (0, 0, 0))
    for i, (k, im) in enumerate(cases):
        x, y = (i % PLANCHE_COLONNES) * CASE_L, (i // PLANCHE_COLONNES) * CASE_H
        if im is not None: P.paste(ImageOps.fit(im, (CASE_L, CASE_H)), (x, y))
        else:   # une image que FFmpeg n'a pas donnée : sa case reste, avec son temps, pour que les suivantes gardent le leur
            P.paste((40, 40, 40), (x, y, x + CASE_L, y + CASE_H))
            etiquette(P, x + 6, y + CASE_H // 2 - 15, 'image non lue', police, couleur=(255, 255, 255))
        etiquette(P, x + 6, y + 6, f'{k} s', police)
    return P

def planches(V, d, duree, P=None):
    """controle/planche-<n>.jpg : une image par seconde (celle de 0 s, 1 s, 2 s…), 12 par planche, le temps écrit sur chacune.
    Rend leurs chemins (depuis le dossier du compte). Sans le moteur vidéo. Une image que FFmpeg ne donne pas garde sa case (les
    autres gardent leur temps) et est signalée dans P ; si la première image ne vient pas, ou si une planche ne s'écrit pas :
    une erreur, que main() signale sans rien perdre du reste."""
    import math
    from PIL import Image
    C = d / 'controle'; C.mkdir(parents=True, exist_ok=True)
    n = max(1, math.ceil(duree - 0.05))
    police = police_planche()
    tmp = [C / f'image-{os.getpid()}-{i:02d}.png' for i in range(PAR_PLANCHE)]
    sorties, manquent = [], []

    def ouvrir(f):
        try:
            if f.stat().st_size > 0:
                with Image.open(f) as x: return x.convert('RGB')
        except Exception: pass
        return None
    try:
        for k0 in range(0, n, PAR_PLANCHE):
            secondes = list(range(k0, min(n, k0 + PAR_PLANCHE)))
            # l'image numéro k est vraiment celle de k secondes (jamais au-delà de la dernière image de la vidéo)
            temps = [min(k, max(0.0, duree - 0.1)) for k in secondes]
            images_du_lot(V, temps, tmp)
            cases = []
            for i, k in enumerate(secondes):
                im = ouvrir(tmp[i]); err = ''
                for essai in range(0 if im is not None else 2):   # image par image ; un antivirus qui tient le fichier un instant : un second essai
                    err = image_a(V, temps[i], tmp[i])
                    if not err:
                        im = ouvrir(tmp[i])
                        if im is not None: break
                        err = 'image illisible'
                    if 'n’a pas répondu' in err or 'ne se lance pas' in err: break   # inutile d'insister
                # sans la première image, FFmpeg ou la vidéo sont en cause : on s'arrête tout de suite, avec la raison
                if im is None and k == 0: raise RuntimeError(err or 'aucune image lisible dans la vidéo')
                cases.append((k, im))
            if k0 + PAR_PLANCHE >= n:   # la dernière planche : rien après la dernière image que la vidéo donne
                while cases and cases[-1][1] is None: cases.pop()
            manquent += [k for k, im in cases if im is None]
            if not cases: continue
            nom = f'planche-{k0 // PAR_PLANCHE + 1}'
            out, brouillon = C / f'{nom}.jpg', C / f'{nom}.{os.getpid()}.tmp'
            planche_de(cases, police).save(brouillon, format='JPEG', quality=88)
            systeme.remplacer(brouillon, out)
            sorties.append(str(out.relative_to(d.parent.parent)).replace('\\', '/'))
    finally:
        for f in tmp + list(C.glob('planche-*.tmp')):
            try: f.unlink()
            except OSError: pass
    # les planches d'un montage d'avant, plus long (le relecteur regarde toutes les planche-*.jpg), et les images laissées par
    # un contrôle arrêté en route
    gardees = {pathlib.PurePosixPath(x).name for x in sorties}
    for f in list(C.glob('planche-*.jpg')) + list(C.glob('[0-9][0-9][0-9].png')) + list(C.glob('image-*.png')):
        if f.name in gardees: continue
        for essai in range(10):
            try: f.unlink(); break
            except FileNotFoundError: break
            except OSError:
                if essai == 9: raise RuntimeError(f'une ancienne planche ne s’efface pas ({f.name}) : elle est sans doute ouverte dans un autre programme')
                time.sleep(0.3)
    if manquent and P is not None:
        P.append({'gravite': 'a_regarder', 'moment': mmss(manquent[0]), 'quoi': f"planches : {len(manquent)} image(s) de la vidéo n’ont pas pu être lues (à "
                  + ', '.join(f'{k} s' for k in manquent[:6]) + (' …' if len(manquent) > 6 else '') + ') : leur case est grise sur les planches, regarde ces moments dans la vidéo elle-même'})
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
    titre = str(textes_de(v).get('titre', ''))
    if textes_de(v) and not re.search(rf'(?i)\b{k}\s*/\s*{n}\b|partie\s+{k}\b', titre):
        P.append({'gravite': 'a_corriger', 'quoi': f'le titre de publication ne dit pas « partie {k}/{n} »'})
    fin = comptes.lire_texte(d / 'texte.txt')[-260:] if (d / 'texte.txt').exists() else ''
    if k < n and not re.search(r'(?i)abonn', fin):
        P.append({'gravite': 'a_corriger', 'quoi': f'la fin ne renvoie pas à la suite : la partie {k} doit finir sur le suspense puis « Abonne-toi pour voir la partie {k + 1} » (ou une phrase de ce genre)'})
    if k == n and re.search(r'(?i)abonne[- ]toi pour voir la partie', fin):
        P.append({'gravite': 'a_regarder', 'quoi': 'la dernière partie annonce encore une suite : elle doit finir sur la vraie chute'})

def textes_visibles(plans):
    """Les textes écrits dans plans.tsx (chaînes entre guillemets qui sont des phrases), sans les commentaires ni le code
    (« 50% » d'une position, « i % 4 » d'un calcul)."""
    code = re.sub(r'//[^\n]*|/\*[\s\S]*?\*/', ' ', plans)
    L = [x for g in re.findall(r"'([^'\n]*)'|\"([^\"\n]*)\"|`([^`]*)`", code) for x in g]
    return [x for x in L if len(re.findall(r'[A-Za-zÀ-ÿ]{3,}', x)) >= 2 and not re.search(r'translate|calc\(|rgba?\(|gradient|\$\{', x)]

def lire_json(f, defaut=None):
    try: return json.loads(comptes.lire_texte(f))
    except Exception: return defaut

# Les thématiques d'œuvres protégées (recettes/categories.md) : des dessins faits par Clap et des mots uniquement, jamais
# d'image réelle (ni affiche, ni capture, ni pochette, ni couverture). Les images réelles d'une vidéo sont dans son dossier
# medias/ (outils/medias.py) et appelées depuis plans.tsx.
OEUVRES_PROTEGEES = ('cinema', 'musique', 'jeuxvideo', 'livres')
def verifier_sujet(v, d, P):
    """Ce que la thématique de la vidéo interdit à l'image (le texte est relu par outils/ecriture.py)."""
    cat = v.get('categorie')
    if cat not in OEUVRES_PROTEGEES: return
    plans = comptes.lire_texte(d / 'plans.tsx') if (d / 'plans.tsx').exists() else ''
    medias = sorted(x.name for x in (d / 'medias').iterdir() if x.is_file()) if (d / 'medias').is_dir() else []
    appel = re.search(r"""['"`]medias/[^'"`]+""", plans) or re.search(r'<Media\b', plans)
    if medias or appel:
        quoi = medias[0] if medias else appel.group(0).strip('\'"`')
        P.append({'gravite': 'bloquant', 'quoi': f'thématique « {cat} » (œuvres protégées) : la vidéo utilise une image réelle ({quoi}) ; seulement des dessins faits par Clap, des émojis et des mots, jamais une image tirée d’une œuvre'})

# les bruitages : chacun doit répondre à ce qu'on voit, rarement, et sous la voix (volume maximal conseillé par catégorie,
# après la mise à niveau de la banque : chaque son y a le même volume ressenti)
AMBIANCES = ('vent', 'eau', 'orage', 'feu', 'nature', 'vehicule', 'applaudissements', 'horloge', 'tension', 'coeur', 'animaux')
DISCRETS = ('interface', 'clic', 'bip', 'bulle', 'clochette', 'papier', 'clavier', 'passage', 'glitch')
FORTS = ('explosion', 'orage', 'tir', 'combat', 'feu-artifice')
def volume_max(cat): return 0.3 if cat in DISCRETS else 0.35 if cat in AMBIANCES else 0.5 if cat in FORTS else 0.45
def verifier_bruitages(d, style, P):
    cfg = lire_json(d / 'config.json', {}) or {}
    sons = [s for s in cfg.get('sons') or [] if isinstance(s, list) and len(s) >= 2]
    if not sons: return
    catal = lire_json(M / 'public' / 'bruitages' / 'catalogue.json', []) or []
    cat_ok = {x['fichier'] for x in catal}
    # 3.18 : outils/bruitages.py ramène chaque son à la même force ressentie, mesurée sur la partie jouée ; le plafond vaut pour
    # le réglage de son type, avant ce facteur
    sys.path.insert(0, str(RACINE / 'outils')); import bruitages as BR
    duree = float(cfg.get('duree') or 30)
    ponctuels = []
    for s in sons:
        t, n = float(s[0]), str(s[1]); v = float(s[2]) if len(s) > 2 and s[2] is not None else (0.3 if n.startswith('bruitages/') else 0.45)
        if n.startswith('bruitages/'):
            cat = n.split('/')[1]
            if n not in cat_ok: P.append({'gravite': 'bloquant', 'quoi': f'bruitage retiré de la banque (il ne correspondait pas à sa catégorie) : {n} ; choisis-en un autre avec outils/bruitages.py', 'moment': mmss(t)}); continue
            # (1 % de marge : le volume est écrit arrondi à 3 chiffres)
            if v / BR.egal_joue(n, float(s[3]) if len(s) > 3 and s[3] else None) > volume_max(cat) * 1.01:
                # 3.29 : sous Windows, avant 3.29, la mesure d'un son échouait sans rien dire (outils/bruitages.py, lire_mono) : la pose
                # et ce contrôle prenaient tous deux le réglage du catalogue. Un son posé ainsi, qui passait le contrôle, n'est pas
                # renvoyé au montage par la mesure réparée : il est signalé au relecteur. Partout ailleurs, rien ne change ; et une
                # pose faite depuis la 3.29 avec de vraies mesures (config.json : « sons_mesure ») n'a aucune tolérance, même sous Windows
                try: cata = max(0.25, min(8.0, float(next((x.get('egal') for x in catal if x.get('fichier') == n), None) or 1)))
                except (TypeError, ValueError): cata = 1.0
                if systeme.WIN and cfg.get('sons_mesure') != 'reelle' and v / cata <= volume_max(cat) * 1.01:
                    P.append({'gravite': 'a_regarder', 'quoi': f'bruitage peut-être un peu fort ({n}, volume {v:g}) : il a été posé avant la version 3.29 de Clap, qui mesurait mal sa force sous Windows ; écoute ce moment, et repose les bruitages (outils/bruitages.py --placer) seulement s’il couvre la voix', 'moment': mmss(t)})
                else: P.append({'gravite': 'a_corriger', 'quoi': f'bruitage trop fort ({n}, volume {v:g}) : {volume_max(cat):g} au plus pour un son « {cat} », il doit rester sous la voix', 'moment': mmss(t)})
            if cat in AMBIANCES and len(s) > 3 and s[3] and float(s[3]) > 3: continue
        elif v > 0.45: P.append({'gravite': 'a_corriger', 'quoi': f'bruitage « {n} » trop fort (volume {v:g}, 0,45 au plus)', 'moment': mmss(t)})
        ponctuels.append((t, n))
    ponctuels.sort()
    jeu = style in JEUX
    plafond = max(3, int(duree / (2 if jeu else 2.5)))
    if len(ponctuels) > plafond:
        P.append({'gravite': 'a_corriger', 'quoi': f'{len(ponctuels)} bruitages pour {mmss(duree)} : c’est trop, au plus {plafond} ; garde seulement ceux qui répondent à une action qu’on voit (une porte, un choc, une bonne réponse), jamais pour décorer une phrase ou l’apparition d’un texte'})
    for (t0, n0), (t1, n1) in zip(ponctuels, ponctuels[1:]):
        if t1 - t0 < 0.3 and n0 != n1:
            P.append({'gravite': 'a_corriger', 'quoi': f'deux bruitages à {t1 - t0:.1f} s d’écart ({n0}, {n1}) : on les entend comme du bruit ; garde le seul qui correspond à ce qu’on voit', 'moment': mmss(t1)})
    nb_passage = sum(1 for _, n in ponctuels if '/passage/' in n)
    if nb_passage > 3: P.append({'gravite': 'a_corriger', 'quoi': f'{nb_passage} « passages » (whoosh) : seulement aux vrais changements de lieu ou de scène, 3 au plus'})

# 3.12 (recettes/accroche.md) : sous le défi « N/N ? » des jeux, ce qui pique : la vraie chance d'avoir tout bon au hasard
# (`chances`, recalculée ici à partir des questions de la vidéo) ou une phrase vraie (`pique`)
CHANCE = re.compile(r"(?i)\d+(,\d+)?\s*(%|pour ?cent) de chances?|1 chance sur [\d\s\u202f]+")
GENRES_DEVINETTE = {'pays', 'ville', 'villes', 'film', 'films', 'métier', 'metier', 'plat', 'plats', 'animal', 'animaux', 'objet',
                    'lieu', 'fête', 'fete', 'chanson', 'expression', 'sport', 'marque', 'personnage', 'dessin', 'anime', 'série', 'serie',
                    'jeux', 'livre', 'fruit', 'fruits', 'légume', 'legume', 'monument', 'île', 'ile'}
INTRO_JEU = {'quiz': 'IntroQuiz', 'vraifaux': 'IntroQuiz', 'emojis': 'IntroEmojis', 'intrus': 'IntroIntrus'}


def chance_au_hasard(L):
    """la même phrase que chanceAuHasard (moteur/src/formats/base.tsx)"""
    n = 1
    for x in L: n *= x
    p = 100 / n
    if p >= 1: return f'{round(p)} %'
    if p >= 0.1: return f'{p:.1f} %'.replace('.', ',')
    if p >= 0.01: return f'{p:.2f} %'.replace('.', ',')
    return '1 chance sur ' + f'{n:,}'.replace(',', ' ')


def chances_des_questions(plans):
    """le nombre de réponses possibles de chaque question, dans l'ordre de la vidéo (None si on ne peut pas le savoir)"""
    L = []
    for m in re.finditer(r'<(Quiz|VraiFaux|GrilleIntrus|Differences)\b([^>]*?)/?>', plans, re.S):
        nom, attr = m.group(1), m.group(2)
        if nom == 'VraiFaux': L.append(2)
        elif nom == 'Quiz':
            c = re.search(r'choix=\{\[(.*?)\]\}', attr, re.S)
            if not c: return None
            L.append(len(re.findall(r"'(?:[^'\\]|\\.)*'" + '|' + r'"(?:[^"\\]|\\.)*"', c.group(1))))
        elif nom == 'GrilleIntrus':
            co, li = re.search(r'colonnes=\{(\d+)\}', attr), re.search(r'lignes=\{(\d+)\}', attr)
            if not (co and li): return None
            L.append(int(co.group(1)) * int(li.group(1)))
        else: return None
    return L


# 3.17 : la première question d'un jeu est à l'écran avant 1,5 s, avec le défi « N/N ? » écrit en haut (`defi`)
QUESTION_JEU = re.compile(r'<(Quiz|VraiFaux|Devinette|GrilleIntrus|Differences)\b')
DEBUT_PLAN = re.compile(r'\[\s*(\d+(?:\.\d+)?)\s*,\s*\d+(?:\.\d+)?\s*,\s*\(\)\s*=>')
PREMIERE_QUESTION_MAX = 1.5

def premiere_question(plans):
    """(début du plan de la première question, son texte) d'après plans.tsx ; (None, None) si on ne peut pas le lire"""
    q = QUESTION_JEU.search(plans or '')
    if not q: return None, None
    debuts = [m for m in DEBUT_PLAN.finditer(plans) if m.start() < q.start()]
    if not debuts: return None, None
    fin = plans.find('\n', q.start())
    return float(debuts[-1].group(1)), plans[q.start():fin if fin > 0 else None]

# 3.17 (règle du propriétaire) : 6 à 8 s par question dans un jeu, de la question posée à la réponse donnée (la recherche d'une
# grille de différences peut aller jusqu'à 10 s). Les vidéos faites avant 3.17 gardent leur rythme (refaire coûterait une voix).
DATE_317 = '2026-12-10'
DATE_320 = '2026-12-12'   # 3.20 : le vrai début jugé sur la vidéo montée, la fin sèche
DATE_321 = '2026-12-12'   # 3.21 : le juge aveugle, le vrai nom du sujet avant 2 s dans une explication
QUESTION_VISEE = (6, 8)
PLAN_TUPLE = re.compile(r'\[\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*\(\)\s*=>')

def durees_questions(plans):
    """[(début, durée, format)] de chaque plan de question d'un jeu, d'après plans.tsx"""
    m = list(PLAN_TUPLE.finditer(plans or ''))
    out = []
    for i, x in enumerate(m):
        bout = plans[x.end():m[i + 1].start() if i + 1 < len(m) else None]
        q = QUESTION_JEU.search(bout)
        if q: out.append((float(x.group(1)), float(x.group(2)) - float(x.group(1)), q.group(1)))
    return out

def verifier_tempo_jeu(style, plans, v, P):
    if style not in INTRO_JEU or not plans or str(v.get('cree') or '') < DATE_317: return
    for debut, n, fmt in durees_questions(plans):
        haut = 10.5 if fmt == 'Differences' else QUESTION_VISEE[1] + 1
        if n > haut:
            P.append({'gravite': 'a_corriger', 'moment': mmss(debut), 'quoi': f'une question dure {mmss(n)} : {QUESTION_VISEE[0]} à {QUESTION_VISEE[1]} s visées '
                      '(question courte, compte à rebours de 3 s, réponse en une phrase, explication de quelques mots à l’écran)'})
        elif n < QUESTION_VISEE[0] - 1:
            P.append({'gravite': 'a_regarder', 'moment': mmss(debut), 'quoi': f'une question ne dure que {mmss(n)} : le spectateur a-t-il le temps de lire et de répondre ?'})

def verifier_premiere_question(style, plans, P):
    if style not in INTRO_JEU or not plans: return
    t, q = premiere_question(plans)
    if t is None: return
    if t > PREMIERE_QUESTION_MAX:
        P.append({'gravite': 'a_corriger', 'quoi': f'la première question arrive à {mmss(t)} : elle doit être à l’écran avant {mmss(PREMIERE_QUESTION_MAX)} ; l’ouverture « Tu fais N/N ? » ne dure que le temps de dire le défi (la chance au hasard reste écrite, la voix ne la dit pas)', 'moment': mmss(t)})
    if 'defi=' not in q:
        P.append({'gravite': 'a_corriger', 'quoi': 'la première question n’a pas le défi écrit en haut : ajoute-lui defi={{total: N, chances: …}} (ou pique: …), le même que l’ouverture'})
        return
    # le défi du haut dit la même chose que l'ouverture (même nombre, même chance)
    m = re.search(rf'<{INTRO_JEU[style]}\b([^>]*?)/?>', plans, re.S)
    if m:
        norm = lambda x: re.sub(r'\s+', '', x or '')
        for nom, a, b in (('le même nombre', r'total=\{(\d+)\}', r'total:\s*(\d+)'), ('la même chance', r'chances=\{\s*(\[[\d,\s]*\]|\d+)\s*\}', r'chances:\s*(\[[\d,\s]*\]|\d+)')):
            x, y = re.search(a, m.group(1)), re.search(b, q)
            if x and y and norm(x.group(1)) != norm(y.group(1)):
                P.append({'gravite': 'bloquant', 'quoi': f'le défi écrit en haut de la première question n’a pas {nom} que l’ouverture ({y.group(1)} au lieu de {x.group(1)})'})

def verifier_pique(style, plans, texte, P):
    intro = INTRO_JEU.get(style)
    if not intro or not plans: return
    m = re.search(rf'<{intro}\b([^>]*?)/?>', plans, re.S)
    if not m: return
    attr = m.group(1)
    if 'chances=' not in attr and 'pique=' not in attr:
        P.append({'gravite': 'a_corriger', 'quoi': f'le défi « N/N ? » ne pique pas : donne à {intro} la vraie chance au hasard (chances=) ou une phrase vraie qui pique (pique=), voir recettes/jeux.md'})
    c = re.search(r'chances=\{\s*(\[[\d,\s]*\]|\d+)\s*\}', attr)
    if c:
        L, t = chances_des_questions(plans), re.search(r'total=\{(\d+)\}', attr)
        dit = json.loads(c.group(1)) if c.group(1).startswith('[') else [int(c.group(1))] * (int(t.group(1)) if t else 0)
        if L is None:
            P.append({'gravite': 'a_corriger', 'quoi': 'la chance au hasard ne peut pas être vérifiée ici (jeu des différences, ou choix illisibles) : mets plutôt une phrase vraie (pique=)'})
        elif sorted(dit) != sorted(L):
            P.append({'gravite': 'bloquant', 'quoi': f'la chance au hasard est fausse : les questions ont {L} réponses possibles, {intro} dit {dit}'})
        else:
            vrai = chance_au_hasard(L)
            for x in CHANCE.finditer(texte):
                if x.group(0).replace('\u202f', ' ').split(' de chance')[0].strip() not in (vrai, vrai.replace(' %', ' pour cent')) and not vrai.startswith('1 chance sur'):
                    P.append({'gravite': 'bloquant', 'quoi': f'la voix dit « {x.group(0)} », la vraie chance au hasard est {vrai}'})
    elif re.search(r'chances=', attr):
        P.append({'gravite': 'a_corriger', 'quoi': 'chances= doit être un nombre ou une liste de nombres'})


def verifier_style(c, v, d, style, P):
    """Ce que chaque style demande en plus (recettes/styles/<style>.md)."""
    cfg = lire_json(d / 'config.json', {}) or {}
    plans = comptes.lire_texte(d / 'plans.tsx') if (d / 'plans.tsx').exists() else ''
    texte = comptes.lire_texte(d / 'texte.txt') if (d / 'texte.txt').exists() else ''
    st = cfg.get('sousTitres', 'bas')
    # les formats qui dessinent leurs sous-titres (ou n'en ont pas) : sinon ils s'affichent deux fois
    if style in ('astuce', 'peur', 'preferes', 'fondhypnotique', 'presentateur', 'intrus', 'objets', 'dessinvie', 'miniserie', 'mannequins') + SANS_VOIX and st != 'aucun':
        P.append({'gravite': 'a_corriger', 'quoi': f'style {style} : mets "sousTitres": "aucun" dans config.json (le format dessine les siens, ou n’en a pas), puis refais le rendu'})
    if style in ('etsi', 'duel', 'corps3d') and cfg.get('sousTitresTaille') != 'petit':
        P.append({'gravite': 'a_regarder', 'quoi': f'style {style} : "sousTitresTaille": "petit" conseillé dans config.json (le centre de l’écran est déjà occupé)'})
    attendu = {'bonhommes': 'PlanBh', 'astuce': 'PlanAstuce', 'etsi': 'PlanEtsi', 'peur': 'PlanPeur', 'emojis': 'Devinette',
               'preferes': 'Dilemme', 'duel': 'Duel', 'echappe': 'Echappe', 'course': 'Course', 'descente': 'Descente', 'decoupe': 'Decoupe', 'pixels': 'Pixels', 'presentateur': 'PlanPresentateur',
               'intrus': '(?:GrilleIntrus|Differences)', 'objets': 'PlanObjet', 'dessinvie': 'PageDv', 'miniserie': 'Generique', 'lepourquoi': 'PlanQuotidien', 'motion': 'PlanMotion', 'decryptage': 'PlanDecryptage', 'mannequins': 'PlanMannequins', 'combat': 'Combat'}.get(style)
    # le présentateur ne sert qu'à son style
    if style != 'presentateur' and plans and re.search(r'<(PlanPresentateur|Personnage)\b|personnage/dessin', plans):
        P.append({'gravite': 'bloquant', 'quoi': f'le présentateur est dans une vidéo du style « {style} » : il ne sert qu’au style « Le présentateur » ; retire-le (la mascotte de la chaîne reste possible)'})
    if attendu and plans and not re.search(rf'<{attendu}\b', plans):
        P.append({'gravite': 'a_regarder', 'quoi': f'style {style} sans <{attendu.replace("(?:", "").replace(")", "").replace("|", "> ni <")}> dans plans.tsx : la vidéo n’a pas le format de ce style'})
    # le décryptage (3.29) : un vrai visage seulement en photo sous licence libre (outils/medias.py --commons), auteur et licence
    # recopiés dans la source écrite en bas de l'image (le `credit` du plan)
    if style == 'decryptage' and plans:
        meta = lire_json(d / 'medias.json', []) or []
        if isinstance(meta, dict): meta = meta.get('medias') or []
        def _sans(t):
            import unicodedata
            t = ''.join(c for c in unicodedata.normalize('NFKD', t or '') if not unicodedata.combining(c))
            return ' ' + re.sub(r'[^a-z0-9]+', ' ', t.lower()).strip() + ' '
        for m in re.finditer(r'<FichePersonne\b([^>]*)>', plans):
            ph = re.search(r'\bphoto="([^"]+)"', m.group(1))
            if not ph: continue
            f = ph.group(1) if ph.group(1).startswith('medias/') else 'medias/' + ph.group(1)
            e = next((x for x in meta if isinstance(x, dict) and x.get('fichier') == f), None)
            if not e or not e.get('licence') or not e.get('auteur'):
                P.append({'gravite': 'bloquant', 'quoi': f'{f} : un vrai visage seulement en photo sous licence libre prise avec outils/medias.py --commons (auteur et licence dans medias.json) ; prends-en une, ou retire la fiche'})
                continue
            if e['licence'] not in plans or e['auteur'] not in plans:
                P.append({'gravite': 'a_corriger', 'quoi': f'{f} : la source en bas de l’image doit dire l’auteur et la licence de la photo (« Photo : {e["auteur"]}, {e["licence"]}, Wikimedia Commons »)'})
            # 3.29 (essai : « Michel Rocard Premier ministre » a rendu la photo d'une plaque de rue) : la photo d'une personne
            # porte son nom dans le titre de son fichier sur Commons, sinon ce n'est peut-être pas elle
            nom = re.search(r'\bnom="([^"]+)"', m.group(1))
            mots = [w for w in _sans(nom.group(1) if nom else '').split() if len(w) >= 3]
            if e.get('titre') and mots and f' {mots[-1]} ' not in _sans(e['titre']):
                P.append({'gravite': 'bloquant', 'quoi': f'{f} : le titre de cette photo sur Wikimédia (« {e["titre"]} ») ne nomme pas {nom.group(1)} : ce n’est peut-être pas cette personne ; cherche avec son seul nom et regarde la photo'})
    # les styles cartes (3.08) : chaque logo, monument ou animal est un autocollant détouré (outils/autocollant.py), jamais
    # une photo carrée posée telle quelle
    if style in ('chaquepays', 'cheztoi', 'dossier') and (d / 'medias' / 'logos').is_dir():
        try:
            from PIL import Image
            for f in sorted((d / 'medias' / 'logos').glob('*')):
                if f.suffix.lower() != '.png':
                    P.append({'gravite': 'a_corriger', 'quoi': f'{f.name} : les autocollants sont des PNG détourés (outils/autocollant.py), pas des {f.suffix}'})
                    continue
                with Image.open(f) as im:
                    a = im.convert('RGBA').getchannel('A')
                    w, h = a.size
                    coins = [a.getpixel((0, 0)), a.getpixel((w - 1, 0)), a.getpixel((0, h - 1)), a.getpixel((w - 1, h - 1))]
                if min(coins) > 20:
                    P.append({'gravite': 'a_corriger', 'quoi': f'{f.name} n’est pas détouré (ses coins sont pleins) : passe-le dans outils/autocollant.py'})
        except ImportError:
            pass
    if style == 'peur' and re.search(r"(?i)d[’']apr[eè]s (la l[ée]gende|les r[ée]cits)", texte) and 'mention=' not in plans:
        P.append({'gravite': 'a_regarder', 'quoi': 'la voix dit « d’après la légende » : mets aussi la mention à l’écran (<PlanPeur mention="D’après la légende">)'})
    # « Devine avec des émojis » : l'ouverture « Tu fais N/N ? » avec le vrai nombre, et la réponse jamais écrite avant l'heure
    if style == 'emojis' and plans:
        m, n = re.search(r'<IntroEmojis[^>]*total=\{(\d+)\}', plans), len(re.findall(r'<Devinette\b', plans))
        if 'IntroEmojis' not in plans: P.append({'gravite': 'a_corriger', 'quoi': "pas d'ouverture « Tu fais N/N ? » (IntroEmojis) au début des devinettes"})
        elif m and int(m.group(1)) != n: P.append({'gravite': 'a_corriger', 'quoi': f"l'ouverture annonce {m.group(1)} devinettes, la vidéo en a {n}"})
        indices = ' '.join(x[1] for x in re.findall(r"(?:consigne|categorie)\s*=\s*\{?\s*(['\"])(.*?)\1", plans)).lower()
        for r in [x[1] for x in re.findall(r"reponse\s*[:=]\s*\{?\s*(['\"])(.*?)\1", plans)]:
            # les mots qui disent le genre de la devinette ne trahissent rien (« Devine le pays ! » pour « Pays-Bas » : essai « Émojis »)
            w = next((w for w in re.findall(r'\w{4,}', r.lower()) if w not in GENRES_DEVINETTE and re.search(rf'\b{re.escape(w)}\b', indices)), None)
            if w: P.append({'gravite': 'bloquant', 'quoi': f'le mot « {w} » de la réponse « {r} » est écrit pendant la devinette (catégorie ou consigne)'})
    # « Trouve l'intrus » : l'ouverture annonce le vrai nombre de manches
    if style == 'intrus' and plans:
        m, n = re.search(r'<IntroIntrus[^>]*total=\{(\d+)\}', plans), len(re.findall(r'<(?:GrilleIntrus|Differences)\b', plans))
        if 'IntroIntrus' not in plans: P.append({'gravite': 'a_corriger', 'quoi': "pas d'ouverture « Tu fais N/N ? » (IntroIntrus) au début des manches"})
        elif m and int(m.group(1)) != n: P.append({'gravite': 'a_corriger', 'quoi': f"l'ouverture annonce {m.group(1)} manches, la vidéo en a {n}"})
    verifier_pique(style, plans, texte, P)
    verifier_premiere_question(style, plans, P)
    verifier_tempo_jeu(style, plans, v, P)
    # aucun pourcentage inventé dans les jeux (jamais de votes ; ailleurs, seulement d'une vraie source citée) ; la vraie chance
    # au hasard (« 0,4 % de chances », calculée et contrôlée par verifier_pique) est permise
    if style in JEUX:
        pc = [x for x in textes_visibles(plans) + [texte] if re.search(r'\d+\s*(%|pour ?cent)', CHANCE.sub('', x))]
        if pc: P.append({'gravite': 'a_corriger' if style == 'preferes' else 'a_regarder', 'quoi': 'un pourcentage est écrit ou dit : jamais de pourcentage de votes ; ailleurs, seulement s’il vient d’une vraie source citée' + (f' (« {pc[0][:60]} »)' if pc[0] is not texte else '')})
    # les formats calculés par l'ordinateur (outils/physique/) : les données du calcul, la durée, le registre de la chaîne
    if style in ('echappe', 'course', 'descente', 'fondhypnotique', 'decoupe', 'pixels', 'combat'):
        nom = {'echappe': 'echappe', 'course': 'course', 'descente': 'descente', 'fondhypnotique': 'fond', 'decoupe': 'decoupe', 'pixels': 'pixels', 'combat': 'combat'}[style]
        ph, md = lire_json(d / 'physique.json'), lire_json(d / 'medias' / f'{nom}.json')
        if md is None or (style != 'fondhypnotique' and ph is None):
            P.append({'gravite': 'bloquant', 'quoi': f'le calcul manque (medias/{nom}.json ou physique.json) : relance outils/physique/{nom}.py, sinon l’écran est vide'})
        else:
            if style != 'fondhypnotique' and abs(float(ph.get('duree', 0)) - float(cfg.get('duree', 0))) > 0.2:
                P.append({'gravite': 'a_corriger', 'quoi': f"la durée de config.json ({cfg.get('duree')} s) n’est pas celle du calcul ({ph.get('duree')} s) : l’issue serait coupée ou suivie d’un vide"})
            mi = lire_json(d / 'minutage.json', {}) or {}
            if style == 'fondhypnotique' and float(md.get('duree', 0)) + 0.2 < float(mi.get('duree', 0)):
                P.append({'gravite': 'a_corriger', 'quoi': f"le fond hypnotique dure {md.get('duree')} s, la voix {mi.get('duree')} s : relance outils/physique/fond.py après prepare.py"})
            g = (ph or md).get('graine')
            deja = (lire_json(comptes.dossier(c) / 'physique-faites.json', {}) or {}).get(style, [])
            if g is not None and not any(int(x.get('graine', -1)) == int(g) for x in deja):
                P.append({'gravite': 'a_regarder', 'quoi': f'la graine {g} n’est pas dans le registre de la chaîne (physique-faites.json) : lance le calcul avec --compte, sinon la même vidéo pourrait revenir'})
        if style == 'fondhypnotique' and plans and not ('<FondHypnotique' in plans and '<SousTitresHaut' in plans):
            P.append({'gravite': 'a_corriger', 'quoi': 'fond hypnotique : plans.tsx doit contenir <FondHypnotique /> (en premier) et <SousTitresHaut /> (en dernier)'})
    # la course : le vainqueur ne se dit pas avant la fin (titre, texte TikTok, couverture)
    if style in ('course', 'descente'):
        ph = lire_json(d / 'physique.json', {}) or {}; gagnant = str(ph.get('vainqueur') or '')
        pub = textes_de(v)
        cite = lambda nom, t: bool(re.search(rf'(?i)\b{re.escape(nom)}\b', t))
        autres = [str(x) for x in ph.get('coureurs') or [] if str(x) != gagnant]                       # « Rouge, Bleu, Vert ou Jaune ? » : tous cités, rien n'est gâché
        if gagnant and any(cite(gagnant, t) and not (autres and all(cite(x, t) for x in autres)) for t in (str(pub.get(k, '')) for k in ('titre', 'tiktok'))):
            P.append({'gravite': 'a_corriger', 'quoi': f'l’issue de la course (« {gagnant} ») est écrite dans le titre ou le texte TikTok : ça gâche le suspense'})
        if ph.get('fin') and float(cfg.get('couverture', 0)) >= float(ph['fin']):
            P.append({'gravite': 'a_corriger', 'quoi': 'la couverture est prise après l’arrivée : elle montrerait qui a gagné'})
    # la découpe : le nombre final de morceaux ne se dit pas avant la fin (titre, texte TikTok), sinon plus rien à deviner
    if style == 'decoupe':
        ph = lire_json(d / 'physique.json', {}) or {}; n = ph.get('cubes')
        pub = textes_de(v)
        if n and any(re.search(rf'\b{n}\b|\b{n // 1000}[  .]{n % 1000:03d}\b', str(pub.get(k, ''))) for k in ('titre', 'tiktok')):
            P.append({'gravite': 'a_corriger', 'quoi': f'le nombre final de morceaux ({n}) est écrit dans le titre ou le texte TikTok : il n’y a plus rien à deviner'})
    # le combat : celui qui gagne ne se dit pas avant la fin (titre, texte TikTok), et les deux noms restent ceux de choses, jamais de gens
    if style == 'combat':
        ph = lire_json(d / 'physique.json', {}) or {}; noms = [str(x) for x in ph.get('noms') or []]; pub = textes_de(v); nu = lambda s: re.sub(r"(?i)^(le |la |les |l['’])", '', s.strip()).lower()
        if len(noms) == 2 and ph.get('gagnant') in ('un', 'deux'):
            gagne, perd = (noms if ph['gagnant'] == 'un' else noms[::-1]); dit = lambda t: nu(gagne) in t.lower() and re.search(r'(?i)\b(gagne|l.emporte|a gagné|vainqueur|détruit|écrase|bat)\b', t)
            if any(dit(t) or (nu(gagne) in t.lower()) != (nu(perd) in t.lower()) for t in (str(pub.get(k, '')) for k in ('titre', 'tiktok')) if t):
                P.append({'gravite': 'a_corriger', 'quoi': f'le titre ou le texte TikTok laisse deviner qui gagne (« {gagne} ») : cite les deux combattants et pose la question'})
        if ph.get('fin_combat') and float(cfg.get('couverture', 0)) >= float(ph['fin_combat']):
            P.append({'gravite': 'a_corriger', 'quoi': 'la couverture est prise après la chute : elle montrerait qui a gagné'})
    # devine l'image en pixels : la réponse ne se dit pas avant la fin (titre, texte TikTok), et la couverture est prise avant elle
    if style == 'pixels':
        ph = lire_json(d / 'physique.json', {}) or {}
        mots = [m for m in re.findall(r"[\wÀ-ÿ'’-]{4,}", f"{ph.get('reponse') or ''} {ph.get('chute') or ''}") if m.lower() not in ('voici', 'cest', 'c’est')]
        pub = textes_de(v)
        if any(re.search(rf'(?i)\b{re.escape(m)}', str(pub.get(k, ''))) for m in mots for k in ('titre', 'tiktok')):
            P.append({'gravite': 'a_corriger', 'quoi': f"la réponse (« {ph.get('chute') or ph.get('reponse')} ») est écrite dans le titre ou le texte TikTok : il n’y a plus rien à deviner"})
        if ph.get('revele') and float(cfg.get('couverture', 0)) >= float(ph['revele']) - 1.5:
            P.append({'gravite': 'a_corriger', 'quoi': 'la couverture est prise quand la photo est déjà nette : elle donnerait la réponse'})
        # un mème connu (outils/memes.py) : seulement sur une chaîne « piquant » ou « très décalé », et jamais deux fois sur la chaîne
        if ph.get('meme'):
            ton = (lire_json(comptes.dossier(c) / 'etat.json', {}) or {}).get('ton_chaine') or 'tout_public'
            if ton == 'tout_public':
                P.append({'gravite': 'a_corriger', 'quoi': f"un mème (« {ph['meme']} ») sur une chaîne « tout public » : prends plutôt une vraie photo libre et drôle (outils/medias.py)"})
            vids = comptes.dossier(c) / 'videos'
            autres = [f.parent.name for f in vids.glob('*/physique.json') if f.parent.name != d.name
                      and (lire_json(f, {}) or {}).get('meme') == ph['meme']] if vids.exists() else []
            if autres:
                P.append({'gravite': 'a_corriger', 'quoi': f"le mème « {ph['meme']} » est déjà sorti sur cette chaîne ({autres[0]}) : prends-en un autre (outils/memes.py --liste --compte …)"})
    # l'illusion : la règle d'or, le cadre, les textes, aucun bruit de pas (outils/illusions/controle_illusion.py)
    if style == 'illusion':
        sys.path.insert(0, str(RACINE / 'outils' / 'illusions'))
        try:
            import controle_illusion
            for x in controle_illusion.verifier_donnees(d)['erreurs']: P.append({'gravite': 'bloquant', 'quoi': 'illusion : ' + x})
        except Exception as x:
            P.append({'gravite': 'bloquant', 'quoi': f"illusion : contrôle impossible ({x}) ; lance outils/illusions/controle_illusion.py"})

def fin_tenue(v, d, style, duree):
    """3.25 (« toutes les vidéos ne passent plus ») : après le dernier mot, la dernière image reste voulue 1,5 à 2,5 s, le temps
    que la chute fasse son effet (verifier_fin le demande) : ce temps ne compte ni comme une image figée ni comme un trou de
    rythme, comme le temps de réponse d'un jeu. Sans lui, la fin réglée par rendu.py faisait « rien de nouveau pendant 4 s »."""
    if style in SANS_VOIX or v.get('sans_voix'): return []
    mi = lire_json(d / 'minutage.json', {}) or {}
    mots = [m for m in mi.get('mots') or [] if isinstance(m, dict) and str(m.get('w', '')).strip()]
    if not mots: return []
    fin = float(mots[-1].get('e') or 0)
    return [{'t': fin, 'duree': max(0.0, min(2.6, duree - fin))}] if 0 < fin < duree else []

def verifier_fin(v, d, style, duree, P):
    """3.17 (essai « poignee-portiere », le juge : « la question finale n'a aucun temps pour faire son effet ») : la dernière
    phrase dite reste à l'image au moins 1,5 s avant la fin, le temps qu'elle fasse son effet"""
    if style in SANS_VOIX or v.get('sans_voix'): return
    mi = lire_json(d / 'minutage.json', {}) or {}
    mots = [m for m in mi.get('mots') or [] if isinstance(m, dict) and str(m.get('w', '')).strip()]
    if not mots: return
    reste = duree - float(mots[-1].get('e') or 0)
    # 3.20 (Jenny Hoyos, MrBeast : jamais une seconde morte à la fin ; couper une dernière seconde a fait passer une vidéo de
    # 83 % à 88 % de gens restés) : après le dernier mot, 1,5 s pour que la chute fasse son effet, et pas plus de 2,5 s
    if reste > 2.55 and str(v.get('cree') or '') >= DATE_320:
        P.append({'gravite': 'a_corriger', 'quoi': f'la vidéo continue {reste:.1f} s après le dernier mot : coupe-la entre 1,5 et 2,5 s après lui (« duree » de config.json et le dernier plan) ; une fin qui traîne fait partir les gens avant la fin, et la plateforme le compte', 'moment': mmss(duree)})
    if reste < 1.45:
        P.append({'gravite': 'a_corriger', 'quoi': f'la dernière phrase finit {reste:.1f} s avant la fin : laisse la dernière image au moins 1,5 s après le dernier mot (« duree » de config.json et le dernier plan), le temps que la chute fasse son effet', 'moment': mmss(duree)})

def verifier_lisible(V, d, P):
    """3.33 : les textes que le moteur a vus, pendant le montage de cette vidéo-là, sortir de l'écran, passer sous les sous-titres
    ou se faire recouvrir (textes.json). Un conseil pour le relecteur, qui juge sur les planches : jamais un blocage."""
    x = lire_json(d / 'textes.json', {})
    if not isinstance(x, dict) or x.get('octets') != os.stat(V).st_size: return   # le montage a changé depuis : ces remarques ne valent plus
    L = [t for t in x.get('textes') or [] if isinstance(t, dict) and t.get('t') and t.get('quoi')]
    for t in L[:12]: P.append({'gravite': 'a_regarder', 'moment': mmss(float(t.get('de') or 0)), 'quoi': f"texte à regarder sur les planches : « {t['t']} » {t['quoi']}"})
    # 3.34 : ce que plans.tsx a demandé et que Clap n'a pas. Un trou dans l'image se corrige ; autre chose à la place se regarde
    for a in [a for a in x.get('absents') or [] if isinstance(a, dict) and a.get('quoi')][:12]:
        P.append({'gravite': 'a_corriger' if a.get('trou') else 'a_regarder', 'moment': mmss(float(a.get('t') or 0)), 'quoi': f"{a['quoi']}. {'Corrige ce nom dans plans.tsx, puis refais le rendu' if a.get('trou') else 'Regarde ce plan sur les planches'}"})

def lecteur_sain():
    """3.33 : l'outil qui lit les vidéos sait-il lire un petit son livré avec Clap ? Sinon c'est lui qui est abîmé, pas la vidéo"""
    T = [f for f in (M / 'public' / 'sons' / 'pop.wav', M / 'instruments' / 'exemples' / 'mystere.mp3') if f.exists()]
    try: return not T or any(systeme.duree(f) > 0 for f in T)
    except Exception: return False

def raison(x):
    """la raison d'une erreur, en français simple (elle est lue par celui qui corrige la vidéo, parfois par le client)"""
    nom = lambda: pathlib.PurePath(str(getattr(x, 'filename', '') or '')).name or 'sans nom'
    if isinstance(x, FileNotFoundError): return f'fichier ou programme introuvable : {nom()}'
    if isinstance(x, PermissionError): return f'accès refusé au fichier {nom()} (il est peut-être ouvert dans un autre programme)'
    if isinstance(x, json.JSONDecodeError): return f'un fichier JSON est mal écrit (ligne {x.lineno})'
    if isinstance(x, subprocess.TimeoutExpired): return 'un outil n’a pas répondu à temps'
    if isinstance(x, KeyError): return f'il manque la valeur « {x.args[0] if x.args else "?"} »'
    if isinstance(x, (TypeError, ValueError, IndexError, AttributeError)): return f'une valeur n’a pas la forme attendue ({str(x).strip()[:160] or type(x).__name__})'
    if isinstance(x, MemoryError): return 'l’ordinateur n’a plus assez de mémoire'
    return str(x).strip()[:200] or type(x).__name__

def essayer(P, quoi, f, *a, defaut=None, **k):
    """3.29 : lance un contrôle sans jamais perdre les autres. Un fichier mal écrit (une durée vide dans physique.json, un son
    sans temps dans config.json) arrêtait tout le contrôle, et la vidéo attendait sans dire pourquoi. Le contrôle qui n'a pas
    pu se faire est maintenant un problème « à corriger », avec sa raison : la vidéo ne passe jamais sans lui."""
    try: return f(*a, **k)
    except Exception as x:
        P.append({'gravite': 'a_corriger', 'quoi': f"contrôle impossible ({quoi}) : {raison(x)}. Si un fichier de la vidéo est cité, corrige-le ; "
                  "si c’est un outil de Clap qui manque, lance outils/moteur.py --reparer ; puis relance outils/verifier.py"})
        return defaut

def ecrire_resultat(d, V, duree, P, pl):
    """verification.json, écrit d'un seul geste (le serveur le lit au même moment), et le résumé à l'écran"""
    r = {'date': time.strftime('%Y-%m-%d %H:%M'), 'fichier_mtime': os.stat(V).st_mtime, 'duree': round(duree, 1),
         'ok': not any(p['gravite'] in ('bloquant', 'a_corriger') for p in P), 'problemes': P, 'planches': pl}
    systeme.ecrire_json(d / 'verification.json', r, indent=1)
    print(('✅ Aucun problème trouvé' if r['ok'] else '⚠️ Problèmes trouvés') + f' — {mmss(duree)}, {len(pl)} planche(s)')
    for p in P: print(f"  [{p['gravite']}] {p.get('moment', '')} {p['quoi']}")

def main():
    a = sys.argv[1:]
    c, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    base = comptes.dossier(c); e = json.loads(comptes.lire_texte(base / 'etat.json'))
    if vid not in (e.get('videos') or {}): sys.exit(f'La vidéo « {vid} » n’existe pas dans la chaîne « {c} ».')
    v = e['videos'][vid]; d = base / 'videos' / vid
    # 2.94 : la consigne de montage demande ce contrôle AVANT d'écrire « video » dans l'état : on prend alors videos/<id>/video.mp4
    # (avant, une KeyError faisait improviser Claude à chaque montage)
    V = base / v['video']['fichier'] if (v.get('video') or {}).get('fichier') else d / 'video.mp4'
    if not V.exists(): sys.exit(f'La vidéo n’est pas encore rendue ({V.name} introuvable) : fais d’abord le rendu final.')
    # 3.29 : plus de tour à attendre dans l'atelier du moteur : les planches ne passent plus par lui (voir planches). Le contrôle
    # peut donc tourner pendant un montage : en priorité basse, pour ne ralentir ni lui, ni la page
    systeme.priorite_basse()
    P = []; style = v.get('style') or 'dessin'
    try: duree = systeme.duree(V)
    except Exception as x:
        # 3.29 : sans l'outil qui lit la vidéo, rien ne se contrôle : le résultat est écrit quand même, avec la raison
        P.append({'gravite': 'a_corriger', 'quoi': f"contrôle impossible (la durée de la vidéo) : {raison(x)}. La vidéo elle-même n’est pas en cause, "
                  "ne refais pas le rendu pour ça : lance outils/moteur.py --reparer, puis relance outils/verifier.py"})
        return ecrire_resultat(d, V, 0.0, P, [])
    if duree <= 0 and not lecteur_sain():
        # 3.33 : l'outil se lance mais ne lit plus rien (abîmé, bloqué par l'antivirus) : la vidéo était accusée, et refaite pour rien
        P.append({'gravite': 'a_corriger', 'quoi': "contrôle impossible (la durée de la vidéo) : l’outil qui lit les vidéos ne marche plus sur cet ordinateur. La vidéo elle-même "
                  "n’est pas en cause, ne refais pas le rendu pour ça : lance outils/moteur.py --reparer, puis relance outils/verifier.py"})
        return ecrire_resultat(d, V, 0.0, P, [])
    voulu = v.get('duree') or e.get('duree_videos')
    if style in ('decoupe', 'pixels', 'course', 'descente', 'echappe', 'combat'): voulu = (lire_json(d / 'physique.json', {}) or {}).get('palier') or voulu   # une vidéo calculée : le palier du calcul (au plus « moyenne »)
    bornes = DUREES_AVANT_317.get(voulu) if str(v.get('cree') or '') < DATE_317 and voulu in DUREES_AVANT_317 else DUREES.get(voulu)
    if style == 'illusion':
        bornes = None
        if not DUREE_ILLUSION[0] <= duree <= DUREE_ILLUSION[1]:
            P.append({'gravite': 'a_corriger', 'quoi': f'l’illusion dure {mmss(duree)} : 5 à 7 phrases, entre 25 et 50 s (outils/illusions/fabriquer.py)'})
    if bornes and not (bornes[0] <= duree <= bornes[1]):
        P.append({'gravite': 'a_corriger', 'quoi': f'la vidéo dure {mmss(duree)} alors que la durée choisie est {NOM_DUREE[voulu]}'})
    if duree > 310: P.append({'gravite': 'bloquant', 'quoi': f'la vidéo dure {mmss(duree)} : plus de 5 min, la durée la plus longue de Clap'})
    elif duree > 190 and voulu not in LONGUES:
        P.append({'gravite': 'bloquant', 'quoi': f'la vidéo dure {mmss(duree)} : plus de 3 min alors que la chaîne fait des Shorts (refusée en Shorts)'})
    if style == 'illusion': P.append({'gravite': 'a_regarder', 'quoi': "illusion d'optique, sans voix ni sous-titres (normal) : vérifie sur les planches que le sujet se reconnaît, que rien n'est coupé et que chaque phrase du défi reste assez longtemps pour être lue"})
    elif style in SANS_VOIX: P.append({'gravite': 'a_regarder', 'quoi': 'vidéo sans voix, calculée par le moteur physique (normal) : vérifie sur les planches que rien ne sort de l’écran et que l’accroche, la règle et l’issue se lisent'})
    elif v.get('sans_voix') and style == 'sms': P.append({'gravite': 'a_regarder', 'quoi': 'vidéo à lire, sans voix : voix non contrôlée (normal) ; vérifie sur les planches que chaque bulle reste assez longtemps pour être lue'})
    elif v.get('sans_voix'): P.append({'gravite': 'a_regarder', 'quoi': 'vidéo sans voix : voix non contrôlée ; vérifie sur les planches que chaque texte reste assez longtemps pour être lu'})
    elif not (d / 'mots.json').exists(): P.append({'gravite': 'a_corriger', 'quoi': 'la voix n’a pas été préparée (mots.json manquant) : lance outils/prepare.py'})
    else: essayer(P, 'la voix', verifier_voix, d, P)
    try:
        mj = json.loads(comptes.lire_texte(d / 'mots.json')) if (d / 'mots.json').exists() else []
        if mj and mj[0]['s'] > 0.5: P.append({'gravite': 'a_corriger', 'quoi': f"la voix commence à {mmss(mj[0]['s'])} : elle doit partir dès la première image", 'moment': '0 s'})
    except Exception: pass
    # l'écriture (accroche, fin, doublons) : à ce stade la voix est payée, donc ce sont des remarques pour le relecteur
    try:
        for p in ([] if style in SANS_VOIX else ecriture.controler(c, vid, apres_voix=True)):
            P.append({'gravite': 'a_regarder', 'quoi': 'écriture : ' + p['quoi']})
    except SystemExit: pass
    except Exception as x: P.append({'gravite': 'a_regarder', 'quoi': f'écriture : relecture automatique impossible ({x})'})
    pauses = essayer(P, 'les pauses', verifier_pauses, d, style, P, defaut=[]) or []
    calmes = pauses + (essayer(P, 'la fin', fin_tenue, v, d, style, duree, defaut=[]) or [])
    # une vidéo à lire (SMS) ou calculée garde son temps de lecture : image figée seulement au-delà de 6 s
    essayer(P, 'l’image', verifier_image, V, P, sombre=(style == 'illusion'), premiere_sombre=(style in PREMIERE_SOMBRE), figee=6 if (style in RYTHME_SANS or v.get('sans_voix')) else FIGEE_MAX, pauses=calmes)
    if not v.get('sans_voix'): essayer(P, 'le rythme de l’image', verifier_rythme, V, style, lire_json(d / 'config.json', {}) or {}, calmes, P)
    essayer(P, 'le début', verifier_debut, V, d, v, style, P)
    essayer(P, 'les textes à l’écran', verifier_lisible, V, d, P)
    # 3.33 : le temps voulu après le dernier mot (1,5 à 2,5 s) n'est pas un trou : quand le client coupe la musique, il est silencieux
    essayer(P, 'le son', verifier_son, V, calmes, P, muette=bool(v.get('sans_voix')) and style not in SANS_VOIX and son_coupe(d))
    essayer(P, 'les textes de publication', verifier_textes, v, P, duree)
    essayer(P, 'la série', verifier_serie, v, d, P)
    if style in ('quiz', 'vraifaux') and (d / 'plans.tsx').exists() and 'IntroQuiz' not in comptes.lire_texte(d / 'plans.tsx'):
        P.append({'gravite': 'a_corriger', 'quoi': "pas d'ouverture « Tu fais N/N ? » (IntroQuiz) au début du quiz"})
    essayer(P, 'le style', verifier_style, c, v, d, style, P)
    essayer(P, 'les bruitages', verifier_bruitages, d, style, P)
    essayer(P, 'le sujet', verifier_sujet, v, d, P)
    P.extend(essayer(P, 'les relances', relances.controler, v, d, duree, apres=True, defaut=[]) or [])   # 3.17 : jamais plus de 12 s sans relance (outils/relances.py)
    essayer(P, 'la fin', verifier_fin, v, d, style, duree, P)
    # 3.29 : les planches viennent en dernier et ne font plus rien perdre : si elles échouent, tout ce qui précède est écrit
    # quand même, avec ce problème en plus (le relecteur ne valide jamais une vidéo qu'il n'a pas pu regarder)
    try: pl = planches(V, d, duree, P)
    except Exception as x:
        pl = []
        for f in (d / 'controle').glob('planche-*.jpg'):   # jamais les planches d'un ancien montage à la place de celles-ci
            try: f.unlink()
            except OSError: pass
        detail = raison(x) if not isinstance(x, RuntimeError) else str(x).strip()[:200]
        if duree <= 0 and any(p.get('quoi') == AUCUNE_IMAGE for p in P):
            # 3.29 : ici c'est la vidéo qui est abîmée, pas un outil : ni sa durée ni une seule de ses images ne se lisent (deux
            # outils différents le disent). Avant, la phrase d'en dessous disait « la vidéo n'est pas en cause, ne refais pas le
            # rendu » ; le serveur la prend pour une panne d'outil (il réessaie, répare le moteur, puis abandonne) alors qu'il
            # suffit de refaire le rendu. Cette phrase-ci ne commence donc PAS comme elle : elle part en correction normale.
            P.append({'gravite': 'a_corriger', 'quoi': f"la vidéo ne se lit pas : son fichier ({V.name}) est abîmé ou incomplet ({detail}), aucune image de contrôle n’a pu être préparée. "
                      "Refais le rendu final (outils/rendu.py), puis relance outils/verifier.py"})
        else:
            P.append({'gravite': 'a_corriger', 'quoi': f"planches : les images de contrôle n’ont pas pu être préparées ({detail}) : "
                      "la vidéo elle-même n’est pas en cause, ne refais pas le rendu pour ça ; relance outils/verifier.py, et si ça recommence, outils/moteur.py --reparer"})
    ecrire_resultat(d, V, duree, P, pl)

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    temps.mesurer('controle', main)
