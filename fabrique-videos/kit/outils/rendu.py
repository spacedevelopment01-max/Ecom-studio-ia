#!/usr/bin/env python3
"""Rend la vidéo d'un dossier (Mac, Windows, Linux) :
  python3 outils/rendu.py donnees/comptes/<compte>/videos/<id> [--brouillon]
  --brouillon (3.33) : seulement les images, sans le son, en quelques dizaines de secondes -> controle.jpg, controle-2.jpg…
  (une image par seconde, le temps écrit dessus) et la liste des textes coupés, cachés ou recouverts, avec leur moment.
  python3 outils/rendu.py <dossier> --sans-musique   -> video-tiktok.mp4 : la vidéo finie, sans la musique (voix et bruitages
  gardés), pour y ajouter dans TikTok le son conseillé. Rapide : seul le son est refait, l'image est reprise de video.mp4.
  python3 outils/rendu.py <dossier> --images 3,12.5,20   -> seulement ces images (en secondes), dans <dossier>/images/ :
  de quoi revoir un moment précis après une correction.
  python3 outils/rendu.py <dossier> --debut 5 [--plans <dossier>/debuts/<nom>/plans.tsx] [--sortie <fichier.mp4>]
  -> seulement les 5 premières secondes (images 0 à 149), en demi-taille, avec le son : de quoi juger et comparer des
  débuts (outils/debuts.py) sans refaire toute la vidéo. --plans prend une autre version des plans (un autre début).
Le dossier contient plans.tsx, config.json, minutage.json, voix_finale.wav.
Résultat : video.mp4 (son à -14 LUFS), controle.jpg (planche pour vérifier) et couverture.jpg (image de couverture,
prise au temps "couverture" de config.json, 1 s par défaut).
La mascotte et les dessins propres au compte (donnees/comptes/<compte>/style/*.tsx) sont copiés dans
moteur/src/courante/style/ : plans.tsx les importe avec  import {Mascotte} from './style/mascotte'.
Musique : config.json "musique": {"fichier": "musiques/mystere.wav"} (musiques du kit, moteur/public/musiques/)
ou {"fichier": "perso/<nom>"} (musiques déposées par l'utilisateur dans donnees/musiques/).
"""
import json, os, re, shutil, subprocess, sys, pathlib, tempfile, time, urllib.parse
RACINE = pathlib.Path(__file__).resolve().parent.parent
M = RACINE / 'moteur'
sys.path.insert(0, str(RACINE / 'outils'))
import objets, systeme
FIN_MIN, FIN_VISEE, FIN_MAX = 1.5, 1.8, 2.5

def fin_juste(D, cfg):
    """3.25 (« toutes les vidéos ne passent plus ») : la dernière image reste 1,5 à 2,5 s après le dernier mot dit
    (outils/verifier.py, verifier_fin). La durée était écrite à la main et ratait souvent de quelques dixièmes : chaque fois,
    un tour de correction. Clap la règle maintenant lui-même avant le rendu (et la garde dans config.json) ; le dernier plan
    tient jusqu'à la fin (moteur/src/Film.tsx). Une fin plus longue n'est raccourcie que si aucun plan ne commence après la
    voix (un carton de fin à lire reste)."""
    try:
        mi = json.loads((D / 'minutage.json').read_text(encoding='utf-8'))
        mots = [m for m in mi.get('mots') or [] if isinstance(m, dict) and str(m.get('w', '')).strip()]
        duree = float(cfg.get('duree') or 0)
    except Exception: return cfg
    if not mots or not duree or not (D / 'voix_finale.wav').exists(): return cfg
    dernier = float(mots[-1].get('e') or 0)
    reste, nouvelle = duree - dernier, None
    if reste < FIN_MIN - 0.04: nouvelle = dernier + FIN_VISEE
    elif reste > FIN_MAX + 0.04:
        try:
            import bruitages
            debuts = [a for a, _ in bruitages.bornes_plans(D)]
        except Exception: debuts = None
        if debuts is not None and not any(a > dernier + 0.5 for a in debuts): nouvelle = dernier + FIN_VISEE + 0.2
    if nouvelle is None: return cfg
    nouvelle = round(nouvelle, 2)
    print(f'Fin réglée : la dernière image reste {nouvelle - dernier:.1f} s après le dernier mot (durée {duree:g} s → {nouvelle:g} s).')
    cfg = {**cfg, 'duree': nouvelle}
    if isinstance(cfg.get('couverture'), (int, float)) and cfg['couverture'] > nouvelle - 0.2: cfg['couverture'] = max(0.0, round(nouvelle - 0.5, 2))
    try:
        brut = json.loads((D / 'config.json').read_text(encoding='utf-8'))
        brut['duree'] = cfg['duree']
        if 'couverture' in cfg: brut['couverture'] = cfg['couverture']
        (D / 'config.json').write_text(json.dumps(brut, ensure_ascii=False, indent=1), encoding='utf-8')
    except Exception as x: print(f'⚠️ config.json non mis à jour ({x}) : le rendu prend quand même la bonne durée.')
    return cfg

def bruitages_justes(D, cfg):
    """3.25 : un bruitage retiré de la banque (il ne correspondait pas à ce qu'on entend) bloquait la vidéo au contrôle
    (outils/verifier.py) : la banque est revue d'une version à l'autre, et une vidéo écrite avant gardait l'ancien son.
    Clap le remplace maintenant lui-même avant le rendu, par un vrai son de la même chose : avec bruitages.json, toute la pose
    est refaite (outils/bruitages.py --placer, mêmes moments) ; sans lui (son posé à la main), par un son gardé de la même
    catégorie que la vidéo n'a pas encore. Une catégorie qui n'a plus aucun son sûr perd ce bruitage (pas de son faux)."""
    sons = [x for x in cfg.get('sons') or [] if isinstance(x, list) and len(x) >= 2]
    try:
        import bruitages
        C = bruitages.catalogue()
    except Exception: return cfg
    ok = {x['fichier'] for x in C}
    retires = [x for x in sons if str(x[1]).startswith('bruitages/') and str(x[1]) not in ok]
    if not retires: return cfg
    if (D / 'bruitages.json').exists():
        try:
            bruitages.placer(D, D.parent.parent.name)
            neuf = json.loads((D / 'config.json').read_text(encoding='utf-8'))
            print(f'Bruitages reposés : {len(retires)} son(s) retiré(s) de la banque remplacé(s) par des sons gardés.')
            return {**cfg, 'sons': neuf.get('sons') or []}
        except SystemExit: pass
        except Exception as x: print(f'⚠️ pose des bruitages impossible ({x}) : remplacement son par son.')
    pris = {str(x[1]) for x in sons}
    nouveaux, vers = [], {}   # un même son retiré, posé plusieurs fois (trois coups à la porte), garde un même remplaçant
    for x in sons:
        n = str(x[1])
        if x not in retires: nouveaux.append(x); continue
        cat = n.split('/')[1] if n.count('/') >= 2 else ''
        if n not in vers:
            L = [c for c in C if c.get('categorie') == cat and c['fichier'] not in pris]
            vers[n] = L[0] if L else None
            if L: pris.add(L[0]['fichier'])
        c = vers[n]
        if not c: print(f'Bruitage retiré de la banque et sans remplaçant sûr ({n}) : enlevé.'); continue
        y = list(x); y[1] = c['fichier']
        # même force ressentie que l'ancien son (le volume écrit est « réglage × égalisation du fichier »)
        du = float(y[3]) if len(y) > 3 and y[3] else None
        try: base = float(x[2]) / bruitages.egal_joue(n, du) if len(x) > 2 and x[2] is not None else 0.3
        except Exception: base = 0.3
        try: y[2] = round(min(bruitages.vol_permis(c['fichier'], du), base * bruitages.egal_joue(c['fichier'], du)), 3)
        except Exception: pass
        while len(y) < 3: y.append(None)
        print(f'Bruitage remplacé : {n} → {c["fichier"]}')
        nouveaux.append(y)
    cfg = {**cfg, 'sons': nouveaux}
    try:
        brut = json.loads((D / 'config.json').read_text(encoding='utf-8')); brut['sons'] = nouveaux
        (D / 'config.json').write_text(json.dumps(brut, ensure_ascii=False, indent=1), encoding='utf-8')
    except Exception as x: print(f'⚠️ config.json non mis à jour ({x}) : le rendu prend quand même les bons sons.')
    return cfg

CALCULES = ('echappe', 'course', 'descente', 'decoupe', 'pixels', 'combat')

def calcul_juste(D, cfg):
    """3.25 : une vidéo calculée (outils/physique/) dure exactement ce que dure son calcul (physique.json) ; une durée écrite à
    la main qui s'en écarte coupait l'issue ou laissait un vide, et bloquait la vidéo au contrôle (outils/verifier.py). Clap
    reprend maintenant la durée du calcul lui-même avant le rendu."""
    try:
        e = json.loads((D.parent.parent / 'etat.json').read_text(encoding='utf-8'))
        style = ((e.get('videos') or {}).get(D.name) or {}).get('style')
        ph = json.loads((D / 'physique.json').read_text(encoding='utf-8'))
        voulu = round(float(ph['duree']), 2)
    except Exception: return cfg
    if style not in CALCULES or abs(voulu - float(cfg.get('duree') or 0)) <= 0.2: return cfg
    print(f'Durée reprise du calcul : {cfg.get("duree")} s → {voulu:g} s.')
    cfg = {**cfg, 'duree': voulu}
    if isinstance(cfg.get('couverture'), (int, float)) and cfg['couverture'] > voulu - 0.2: cfg['couverture'] = max(0.0, round(voulu - 0.5, 2))
    try:
        brut = json.loads((D / 'config.json').read_text(encoding='utf-8')); brut['duree'] = voulu
        if 'couverture' in cfg: brut['couverture'] = cfg['couverture']
        (D / 'config.json').write_text(json.dumps(brut, ensure_ascii=False, indent=1), encoding='utf-8')
    except Exception as x: print(f'⚠️ config.json non mis à jour ({x}) : le rendu prend quand même la bonne durée.')
    return cfg

def run(*a, **k): subprocess.run([str(x) for x in a], check=True, **k)
duree = systeme.duree

# 3.33 : ce que le moteur a vu des textes pendant le rendu (moteur/src/regard.tsx) : {image: [défauts]}, une image toutes les
# demi-secondes. Un texte coupé, caché par les sous-titres ou recouvert ne se voyait qu'à l'œil, sur des images de 240 pixels.
VUS, PAS_VU = {}, 15
def rendre(*a, **k):
    """« run » pour le moteur vidéo : les lignes où il dit ce qu'il a vu des textes sont gardées (VUS), les autres s'affichent
    comme avant ; un rendu qui échoue s'arrête de la même façon"""
    p = subprocess.Popen([str(x) for x in a], stderr=subprocess.PIPE, text=True, encoding='utf-8', errors='replace', **k)
    absents = []   # 3.33 : un fichier cité dans plans.tsx et absent du dossier : le moteur le répétait dix fois en anglais
    garde = ''   # le moteur annonce d'abord l'onglet qui parle (« [Tab 1, …] »), sur une ligne à part : elle attend la suivante
    for l in p.stderr:
        m = re.search(r'\[clap-textes\] (\{.*\})', l)
        if m:
            garde = ''
            try: x = json.loads(m.group(1)); VUS[int(x['f'])] = [d for d in x['d'] if isinstance(d, dict) and d.get('t')]
            except Exception: pass
            continue
        if objets.entendre(l): garde = ''; continue   # 3.34 : un nom que Clap ne connaît pas (une pièce du décor, un lieu, un papier…)
        m = re.search(r'/public/courante/([^\]\s]+)\] Failed to load resource.*\b404\b', l)
        if m:
            garde = ''; f = urllib.parse.unquote(m.group(1).split('?')[0])
            if f not in absents: absents.append(f)
            continue
        if garde: sys.stderr.write(garde); garde = ''
        if re.match(r'(\x1b\[[\d;]*m|\s)*\[?\s*Tab \d+[^\]]*\]?(\x1b\[[\d;]*m|\s)*$', l): garde = l
        else: sys.stderr.write(l)
        sys.stderr.flush()
    if garde: sys.stderr.write(garde)
    code, un = p.wait(), len(absents) == 1
    if absents:
        mot = (('Fichier absent' if un else f'{len(absents)} fichiers absents') + ' du dossier de la vidéo, mais ' + ('demandé' if un else 'demandés') + ' par plans.tsx : ' + ', '.join(absents)
               + '. ' + ('Ajoute-le, ou corrige son nom' if un else 'Ajoute-les, ou corrige leurs noms') + ', puis relance.')
        if code: sys.exit(mot)
        print('⚠️ ' + mot)
    if code: raise subprocess.CalledProcessError(code, p.args)

def temps_dit(t): return re.sub(',0$', '', f'{t:.1f}'.replace('.', ','))
def retirer(L):
    for f in L:
        try: f.unlink()
        except OSError: pass   # déjà parti, ou ouvert dans un autre programme (Windows) : jamais une panne pour ça

def textes_a_revoir(pas=PAS_VU):
    """les défauts qui durent (au moins deux images regardées de suite, une seconde pour un texte au bord : une entrée, une sortie
    ou un zoom rapide ne compte pas), dans l'ordre de la vidéo : [{de, a, t, quoi}], en secondes et en phrases simples. Un nombre
    qui défile est le même texte."""
    suites = {}
    for f in sorted(VUS):
        for d in VUS[f]:
            cle = (d.get('q'), re.sub(r'\d[\d\s.,]*', '0', str(d['t'])), d.get('cote'))
            L = suites.setdefault(cle, [])
            if L and f - L[-1]['a'] <= pas:
                L[-1]['a'] = f
                if (d.get('px') or 0) > L[-1]['px']: L[-1].update(px=d['px'], t=d['t'])
            else: L.append({'de': f, 'a': f, 'px': d.get('px') or 0, 't': d['t'], 'q': d.get('q'), 'cote': d.get('cote'), 'par': d.get('par'), 'y': d.get('y')})
    R = []
    for x in (x for L in suites.values() for x in L if x['a'] - x['de'] >= (30 if x['q'] in ('bord', 'application') else 1)):
        if x['q'] == 'bord':
            quoi = f"sort de l'écran {x['cote']} ({x['px'] - 20} pixels dehors) : rapproche-le du centre, ou écris-le plus petit" if x['px'] > 20 and x['cote'] in ('à gauche', 'à droite') \
                else f"touche le bord de l'écran {x['cote']} : laisse-lui au moins 40 pixels" if x['cote'] in ('à gauche', 'à droite') else f"sort de l'écran {x['cote']}"
        elif x['q'] == 'application':   # 3.33 : TikTok, Shorts et Reels écrivent par-dessus la vidéo
            quoi = {'en haut': "est caché par les onglets des applications (« Pour toi ») : descends-le sous y = 190", 'en bas': "est caché par la légende des applications : remonte-le au-dessus de y = 1510"}.get(
                x['cote'], "passe sous les boutons des applications (J'aime, commentaires) : arrête-le avant x = 950, ou remonte-le au-dessus de y = 900")
        elif x['q'] == 'sous-titres': quoi = "est caché par les sous-titres : remonte-le au-dessus de y = 1330"
        elif x['q'] == 'texte': quoi = f"et « {x['par']} » sont écrits l'un sur l'autre : écarte-les, ou fais partir le premier avant"
        else: quoi = f"est recouvert en partie par {x['par'] if str(x.get('par') or '').startswith("l'image ") else 'un dessin posé dessus'} : écarte-les"
        R.append({'de': round(x['de'] / 30, 1), 'a': round(x['a'] / 30, 1), 't': x['t'], 'q': x['q'], 'quoi': quoi})
    R.sort(key=lambda x: (x['de'], x['t'])); return R

def dire_textes(R):
    if not R: return
    print(f"⚠️ {len(R)} texte{'s' if len(R) > 1 else ''} à revoir (mesuré pendant le rendu) :")
    for x in R[:20]: print(f"- de {temps_dit(x['de'])} à {temps_dit(x['a'])} s : « {x['t']} » {x['quoi']}.")
    if len(R) > 20: print(f'- et {len(R) - 20} autres du même genre.')

def brouillon_rapide(D, rem, nav, rythme, trois_d):
    """3.33 : le brouillon refaisait toute la vidéo en demi-taille, son compris (presque aussi long que le montage) pour 12 images
    regardées. Il ne calcule plus qu'une image toutes les demi-secondes (toutes les 1,5 s en 3D, plus lente) : les planches d'une
    image par seconde, et les textes qui se cachent ou sortent de l'écran."""
    from PIL import Image
    import verifier
    pas = 45 if trois_d else PAS_VU
    retirer(list(D.glob('controle-[0-9]*.jpg')) + [D / 'brouillon.mp4'])
    I = pathlib.Path(tempfile.mkdtemp(prefix='clap-brouillon-'))
    try:
        rendre(*rem, 'render', 'src/index.ts', 'Video', I / 'images', '--sequence', f'--every-nth-frame={pas}', '--image-format=jpeg', '--jpeg-quality=85', '--scale=0.25', *nav, *rythme, '--log=error', cwd=M)
        L = sorted((I / 'images').glob('*.jpeg'))
        if not L: raise RuntimeError('le moteur vidéo n’a rendu aucune image')
        cases = [(temps_dit(k * pas / 30), f) for k, f in enumerate(L) if trois_d or k * pas % 30 == 0]
        police, noms = verifier.police_planche(), []
        for k in range(0, len(cases), 12):
            nom = D / ('controle.jpg' if not k else f'controle-{k // 12 + 1}.jpg'); lot = []
            for t, f in cases[k:k + 12]:
                with Image.open(f) as im: lot.append((t, im.convert('RGB')))
            verifier.planche_de(lot, police).save(nom, format='JPEG', quality=88); noms.append(nom)
    finally: shutil.rmtree(I, ignore_errors=True)
    print(f"Brouillon : regarde {'cette planche' if len(noms) == 1 else f'ces {len(noms)} planches'} ({'une image toutes les 1,5 s' if trois_d else 'une image par seconde'}) : " + ', '.join(str(n) for n in noms))
    dire_textes(textes_a_revoir(pas)); objets.dire(objets.vus())

# 3.29 : ce qui doit encore se lire à la toute fin du montage, après la ligne « Vidéo : … » (c'est la fin de la sortie que lit
# celui qui écrit le mot de fin pour le client). Avant, « Effet sur la voix impossible » passait au milieu du journal : le client
# entendait une voix sans l'effet qu'il avait choisi, sans que personne le lui dise.
A_REDIRE = []

def voix_au_niveau(D, sortie):
    """la voix de la vidéo, toujours au même niveau (-26 LUFS) avant le mixage, quelle que soit la voix (gratuite ou
    ElevenLabs) : les bruitages et la musique sont réglés par rapport à ce niveau (moteur/src/Film.tsx). D'abord les phrases à une
    force voisine (3.33, outils/egaliser.py), puis un seul gain pour toute la voix (deux passes) : ses nuances restent. Le mixage
    est ensuite remonté d'un bloc à -14 LUFS (niveau_final)."""
    ff = systeme.ffmpeg(); src = D / 'voix_finale.wav'
    # 3.29 : l'effet sur la voix choisi par le client (radio léger, moyen ou marqué : outils/effet_voix.py), sur une copie
    import effet_voix
    effet = effet_voix.niveau_de(D)
    if effet:
        copie = pathlib.Path(tempfile.mkdtemp()) / 'voix-effet.wav'
        try: effet_voix.fichier(src, copie, effet, ff); src = copie; print(f'Effet sur la voix : {effet_voix.NOMS[effet]}.')
        except Exception as x:
            print(f'⚠️ Effet sur la voix impossible ({x}) : la voix reste sans effet.')
            A_REDIRE.append(f'⚠️ Effet sur la voix impossible ({str(x).strip()[:200] or type(x).__name__}) : la voix de cette vidéo est restée sans l’effet '
                            f'« {effet_voix.NOMS[effet]} » que l’utilisateur a choisi. Dis-le-lui dans le mot de fin (le plus souvent, la mémoire de l’ordinateur manque : '
                            'fermer les autres programmes, puis remonter la vidéo).')
    # 3.33 : une phrase restée 8 dB sous les autres se perdait (vraie vidéo « papier-bulle »)
    tmp = pathlib.Path(tempfile.mkdtemp())
    try:
        import egaliser
        e = egaliser.fichier(src, tmp / 'voix-egale.wav', json.loads((D / 'minutage.json').read_text(encoding='utf-8')).get('mots'))
        if e: print(f'Voix : les phrases remises à une force voisine ({e[0]:.0f} dB d’écart, {e[1]:.0f} maintenant).')
    except Exception as x: e = None; print(f'La force des phrases n’a pas pu être réglée ({type(x).__name__}) : la voix reste telle quelle.')
    de, src = src, tmp / 'voix-egale.wav' if e else src
    r = subprocess.run([ff, '-hide_banner', '-i', str(src), '-af', 'loudnorm=I=-26:TP=-8:LRA=20:print_format=json', '-f', 'null', '-'], capture_output=True, text=True)
    try:
        m = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
        if float(m['input_i']) < -69: raise ValueError('un silence')   # la voix muette d'un essai (outils/physique/voix_muette.py) : rien à régler
        f = (f"loudnorm=I=-26:TP=-8:LRA=20:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
             f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
        subprocess.run([ff, '-v', 'error', '-y', '-i', str(src), '-af', f, '-ar', '44100', str(sortie)], check=True)
    except Exception:
        shutil.copy(src, sortie)
    shutil.rmtree(tmp, ignore_errors=True)
    if de.name == 'voix-effet.wav': shutil.rmtree(de.parent, ignore_errors=True)


def niveau_final(ffmpeg, entree, cible=-14.0):
    """le réglage de volume final, mesuré en deux passes : UN SEUL gain pour toute la vidéo (-14 LUFS, crêtes à -1,5 dB).
    Le réglage en une passe compressait les écarts : les passages calmes (la musique seule, entre deux phrases) étaient remontés
    presque au niveau de la voix."""
    # cible : -14 LUFS, sauf un format qui demande moins fort dans son config.json (« sonie » : la découpe, -22)
    r = subprocess.run([ffmpeg, '-hide_banner', '-i', str(entree), '-vn', '-af', f'loudnorm=I={cible}:TP=-1.5:LRA=20:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True)
    try:
        m = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
        if 'inf' in f"{m['input_i']}{m['input_tp']}{m['target_offset']}": return 'volume=1'   # 3.34 : une vidéo sans aucun son n'a pas de niveau à régler, et FFmpeg refusait
        return (f"loudnorm=I={cible}:TP=-1.5:LRA=20:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
                f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    except Exception:
        return f'loudnorm=I={cible}:TP=-1.5:LRA=20'


def musique_du_client(nom):
    """3.33 : le fichier d'une musique du client (« perso/<nom> »). Retirée de sa liste, elle est rangée dans « retirees » :
    une vidéo qui l'a déjà la garde quand on la remonte. None : elle n'est plus nulle part."""
    ici, nom = RACINE / 'donnees' / 'musiques', pathlib.PurePath(str(nom).replace('\\', '/')).name
    for f in (ici / nom, ici / 'retirees' / nom):
        if nom and f.is_file(): return f
    return None

def profondeur(D, P):
    """3.34 : le sujet des photos se détache de leur décor (outils/profondeur.py). Dans un programme à part : s'il manque de mémoire, si le modèle ne
    se télécharge pas ou s'il est trop long, la vidéo se monte quand même, avec ses photos entières."""
    f = P / 'profondeur.json'; f.unlink(missing_ok=True); rate = RACINE / 'donnees' / 'modeles' / 'detourage-leger.rate'
    try:
        import profondeur as prof
        if not prof.photos((D / 'plans.tsx').read_text(encoding='utf-8')): return {}
        if rate.exists() and time.time() - rate.stat().st_mtime < 86400: return {}
        r = subprocess.run([sys.executable, str(RACINE / 'outils' / 'profondeur.py'), str(D), str(P)], timeout=600)
        if r.returncode: raise OSError(f'code {r.returncode}')
        rate.unlink(missing_ok=True)
    except BaseException as x:
        if isinstance(x, KeyboardInterrupt): raise
        print(f'Les photos restent entières cette fois ({str(x)[:120]}).')
        try: rate.parent.mkdir(parents=True, exist_ok=True); rate.write_text(str(x)[:300], encoding='utf-8')
        except OSError: pass
    try: return json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}
    except Exception: return {}

def preparer_moteur(D):
    C = M / 'src' / 'courante'; P = M / 'public' / 'courante'; P.mkdir(parents=True, exist_ok=True)
    shutil.copy(D / 'plans.tsx', C / 'plans.tsx'); shutil.copy(D / 'minutage.json', C / 'minutage.json')
    voix_au_niveau(D, P / 'voix.wav')
    if (P / 'medias').exists(): shutil.rmtree(P / 'medias')
    if (D / 'medias').is_dir(): shutil.copytree(D / 'medias', P / 'medias')
    style = D.parent.parent / 'style'
    if (C / 'style').exists(): shutil.rmtree(C / 'style')
    (C / 'style').mkdir()
    if style.is_dir():
        for f in style.glob('*.tsx'):
            if not f.name.startswith('apercu'): shutil.copy(f, C / 'style' / f.name)
    # le personnage-présentateur de la chaîne (atelier du personnage), ou celui de Clap par défaut
    perso = D.parent.parent / 'personnage.json'
    try: pc = json.loads(perso.read_text(encoding='utf-8')).get('config') if perso.exists() else None
    except Exception: pc = None
    (C / 'personnage.json').write_text(json.dumps(pc or json.loads((M / 'src' / 'personnage' / 'defaut.json').read_text(encoding='utf-8')), ensure_ascii=False), encoding='utf-8')
    # 3.17 : l'identité visuelle de la chaîne (couleurs, police des titres, étiquettes, sous-titres), tirée si elle manque
    import identite; identite.vers_moteur(D.parent.parent, M / 'src', identite.univers_video(D)['style'])
    cfg = json.loads((D / 'config.json').read_text(encoding='utf-8'))
    cfg = bruitages_justes(D, cfg)
    cfg = calcul_juste(D, cfg)
    cfg = fin_juste(D, cfg)
    mus = cfg.get('musique')
    if mus and str(mus.get('fichier', '')).startswith('perso/') and not musique_du_client(mus['fichier'][6:]):
        # 3.33 : une musique du client retirée ou déplacée arrêtait le montage : une musique composée la remplace
        print(f"⚠️ Ta musique « {mus['fichier'][6:]} » n'est plus là : j'en compose une autre.")
        mus = cfg['musique'] = {'fichier': 'composee', 'ambiance': mus.get('ambiance') or 'detente', 'volume': float(mus.get('volume') or 0.15)}
    if mus and mus.get('fichier') == 'composee':
        # la musique composée pour cette vidéo (outils/musique.py) : refaite seulement si la durée, l'ambiance ou les silences
        # ont changé, avec la même graine (la même musique, à la bonne longueur)
        try:
            import musique
            duree = float(cfg.get('duree') or 0) or None
            if not musique.a_jour(D, mus, duree or 0): print(musique.pour_video(D, mus.get('ambiance'), mus.get('fort'), duree, None, True))
            shutil.copy(D / 'musique.mp3', P / 'musique.mp3')
            mus = cfg['musique'] = {'fichier': 'courante/musique.mp3', 'volume': float(mus.get('volume') or 0.15)}
        except BaseException as x:   # jamais de vidéo bloquée pour la musique : une musique toute faite du même ton
            secours = {'mystere': 'mystere', 'peur': 'suspense', 'suspense': 'suspense', 'epique': 'epique', 'aventure': 'epique', 'histoire': 'epique',
                       'energique': 'epique', 'joyeuse': 'joyeuse', 'jeu': 'joyeuse', 'detente': 'joyeuse', 'science': 'mystere', 'comique': 'joyeuse',
                       'reveuse': 'nostalgie', 'douce': 'nostalgie', 'nostalgie': 'nostalgie', 'triste': 'nostalgie'}.get(mus.get('ambiance'), 'joyeuse')
            print(f'⚠️ Musique composée impossible ({x}) : je prends la musique toute faite « {secours} ».')
            mus = cfg['musique'] = {'fichier': f'musiques/{secours}.wav', 'volume': float(mus.get('volume') or 0.15)}
    if mus and str(mus.get('fichier', '')).startswith('perso/'):
        src = musique_du_client(mus['fichier'][6:])
        dst = P / ('musique' + src.suffix.lower()); shutil.copy(src, dst); mus['fichier'] = 'courante/' + dst.name
    # les bruitages de la banque : chacun a son réglage de niveau (gain, pour qu'ils aient tous le même volume ressenti) ;
    # un son retiré de la banque n'est pas joué
    try: G = {x['fichier']: float(x.get('gain', 1)) for x in json.loads((M / 'public' / 'bruitages' / 'catalogue.json').read_text(encoding='utf-8'))}
    except Exception: G = {}
    sons = []
    import bruitages
    plans = bruitages.bornes_plans(D)
    for x in cfg.get('sons') or []:
        if not isinstance(x, list) or len(x) < 2: continue
        n = str(x[1])
        if n.startswith('bruitages/'):
            if G and n not in G: print(f'⚠️ Bruitage retiré de la banque, non joué : {n}'); continue
            v = float(x[2]) if len(x) > 2 and x[2] is not None else 0.3
            d = float(x[3]) if len(x) > 3 and x[3] is not None else None
            # chaque son s'arrête avec l'image qui le produit (la pluie ne tombe pas jusqu'à la fin de la vidéo, un son long ne
            # déborde pas sur le plan suivant) : à la fin de son plan, ou des n plans écrits en 5e position par outils/bruitages.py
            f = bruitages.fin_du_plan(float(x[0]), plans, int(x[4]) if len(x) > 4 and isinstance(x[4], (int, float)) else 1)
            if f is not None:
                d = max(0.3, min(d if d is not None else (30.0 if bruitages.est_ambiance(n) else 6.0), f + 0.3 - float(x[0])))
            x = [x[0], n, round(v * G.get(n, 1), 4)] + ([round(d, 2)] if d is not None else [])
        sons.append(x)
    cfg['sons'] = sons
    # le son réglé par le client (salle de montage : « Musique » et « Bruitages », 1 = normal) : celui de la vidéo, sinon celui
    # de toute la chaîne (reglages.json du compte), sinon normal
    try: rg = json.loads((D.parent.parent / 'reglages.json').read_text(encoding='utf-8')).get('niveaux') or {}
    except Exception: rg = {}
    nv = {**{'musique': 1, 'bruitages': 1}, **rg, **(cfg.get('niveaux') or {})}
    cfg['niveaux'] = {k: max(0.0, min(1.5, float(nv[k]))) if isinstance(nv[k], (int, float)) else 1 for k in ('musique', 'bruitages')}
    # 3.18 : le grain fin de toute l'image (moteur/src/Film.tsx), jamais sur une illusion d'optique (ses motifs fins restent purs)
    try: cfg['grain'] = 'formats/illusion' not in (D / 'plans.tsx').read_text(encoding='utf-8')
    except Exception: cfg['grain'] = True
    # 3.34 : le monde visuel du sujet (son décor, ses particules, son passage) et le caractère du style. Un `sujet` écrit dans config.json
    # par Claude (sujet libre : le plus proche de la liste) passe avant.
    import identite
    for cle, val in identite.univers_video(D).items(): cfg[cle] = cfg.get(cle) or val
    cfg['profondeur'] = profondeur(D, P)
    (C / 'config.json').write_text(json.dumps(cfg, ensure_ascii=False), encoding='utf-8')
    return cfg

# 3.18 (« améliore au maximum la qualité visuelle ») : le rendu final. Les images passent du navigateur à l'encodeur en JPEG
# presque sans perte (95 au lieu de 80 : plus de halo autour des lettres ni de taches dans les dégradés), les couleurs sont
# marquées comme celles d'une vidéo HD (BT.709 : les téléphones les montrent telles qu'on les a dessinées, sans rouge ni vert
# décalés) et l'encodeur prend plus de soin à qualité égale (preset « slow » : des détails plus fins pour le même poids). Les
# réseaux recompressent la vidéo : plus elle arrive propre, plus elle reste belle après.
FINITION = ['--crf=17', '--jpeg-quality=95', '--color-space=bt709', '--x264-preset=slow']

def avant_le_tour(D):
    """3.34 : ce qui empêcherait le montage se dit avant d'attendre son tour, pas après : derrière une voix gratuite, Clap attendait dix minutes
    pour apprendre qu'un nom était faux. Rend les plans à monter (ceux de la vidéo, ou ceux de --plans)."""
    if not D.is_dir(): sys.exit(f'Dossier introuvable : {D}')
    plans = D / 'plans.tsx'
    if '--plans' in sys.argv:   # 3.21 : un autre début à essayer (outils/debuts.py), rangé dans le dossier de la vidéo
        plans = pathlib.Path(sys.argv[sys.argv.index('--plans') + 1]).resolve()
        if D not in plans.parents or plans.suffix != '.tsx' or not plans.exists(): sys.exit(f'Plans refusés : {plans} (ils doivent être dans le dossier de la vidéo).')
    if not plans.exists():
        if '--sans-musique' in sys.argv: return plans   # la version sans musique repart de la vidéo déjà montée
        sys.exit(f'Il manque plans.tsx dans {D.name} : écris les plans, puis relance le rendu.')
    # une pièce du décor ou un lieu qui n'existe pas laisserait un trou dans l'image : dit tout de suite, avec les plus proches
    texte = plans.read_text(encoding='utf-8'); inconnus = objets.absents(texte)
    if inconnus: sys.exit('plans.tsx demande ce que Clap n’a pas :\n' + '\n'.join('- ' + objets.phrase(x) + '.' for x in inconnus)
        + '\nCorrige ces noms (python3 outils/objets.py --chercher "<mot>" --style <style> trouve le bon), puis relance le rendu.')
    lieux = objets.lieux_absents(texte, D / 'medias')
    if lieux: sys.exit('Avant le rendu, il manque des images de la Terre :\n' + '\n'.join('- ' + x for x in lieux) + '\nPuis relance le rendu.')
    return plans

def main():
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    D = pathlib.Path(sys.argv[1]).resolve(); brouillon = '--brouillon' in sys.argv
    plans = avant_le_tour(D)
    systeme.tour_moteur(D, lourd=True)   # un montage à la fois dans l'atelier du moteur, et jamais pendant une voix gratuite (3.04)
    if '--sans-musique' in sys.argv:   # formats calculés : la musique est dans voix_finale.wav, on la retirerait mal ici
        if (D / 'son_tiktok.wav').exists(): run(sys.executable, RACINE / 'outils' / 'physique' / 'tiktok.py', D); return
        if (D / 'plans.tsx').exists() and 'formats/illusion' in (D / 'plans.tsx').read_text(encoding='utf-8'):
            run(sys.executable, RACINE / 'outils' / 'illusions' / 'sans_musique.py', D); return
    cfg = preparer_moteur(D)
    rem = systeme.remotion(); ffmpeg = systeme.ffmpeg()
    if '--plans' in sys.argv: shutil.copy(plans, M / 'src' / 'courante' / 'plans.tsx')
    # 3.31 : seules les erreurs des dessins de la vidéo arrêtent le rendu (voir systeme.verifier_dessins)
    if not systeme.verifier_dessins(M): sys.exit('Les dessins de la vidéo (src/courante/) ont des erreurs : corrige-les (voir ci-dessus), puis relance le rendu.')
    nav = [f'--browser-executable={os.environ["NAVIGATEUR"]}'] if os.environ.get('NAVIGATEUR') else []
    # une vidéo en 3D (la nouveauté « 3d ») : rendu logiciel, qui marche sur tous les ordinateurs, même sans carte graphique.
    # 3.34 : plus aucun style livré à tous n'en a besoin (leurs décors sont photographiés dans l'atelier, le reste se peint point par point)
    pt = (D / 'plans.tsx').read_text(encoding='utf-8')
    # 3.29 : entre guillemets simples ou doubles (avant, seuls les simples comptaient : un import écrit avec des doubles était
    # rendu sans le rendu logiciel, et la 3D sortait noire ou plantait sur un ordinateur sans carte graphique)
    trois_d = bool(re.search(r"""modules/3d['"]""", pt))
    rythme = [f'--concurrency={systeme.concurrence(3)}', '--gl=swangle'] if trois_d else [f'--concurrency={systeme.concurrence(4)}']
    if '--sans-musique' in sys.argv:
        V = D / 'video.mp4'
        if not V.exists(): sys.exit('Fais d’abord le rendu final (video.mp4).')
        C = M / 'src' / 'courante' / 'config.json'; c2 = dict(cfg); c2['musique'] = None
        C.write_text(json.dumps(c2, ensure_ascii=False), encoding='utf-8')
        son = D / 'son-sans-musique.aac'
        rendre(*rem, 'render', 'src/index.ts', 'Video', son, '--codec=aac', *nav, '--log=error', cwd=M)
        out = D / 'video-tiktok.mp4'
        run(ffmpeg, '-v', 'error', '-y', '-i', V, '-i', son, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', niveau_final(ffmpeg, son),
            '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out)
        son.unlink(missing_ok=True)
        print(f'Version sans musique : {out}'); return
    if '--images' in sys.argv:
        temps = [float(x) for x in sys.argv[sys.argv.index('--images') + 1].split(',') if x.strip()]
        paquet = pathlib.Path(tempfile.mkdtemp(prefix='clap-images-'))
        run(*rem, 'bundle', 'src/index.ts', f'--out-dir={paquet}', '--log=error', cwd=M)
        (D / 'images').mkdir(exist_ok=True)
        for t in temps:
            out = D / 'images' / f'image-{t:05.1f}.jpg'
            rendre(*rem, 'still', paquet, 'Video', out, f'--frame={round(t * 30)}', *nav, *rythme[1:], '--image-format=jpeg', '--scale=0.5', '--log=error', cwd=M)
            print(out)
        shutil.rmtree(paquet, ignore_errors=True); objets.dire(objets.vus()); return
    if '--debut' in sys.argv:
        # 3.21 : la fenêtre se calcule comme le demande l'audit (dernière image incluse = ceil(D × 30) − 1, jamais au-delà du film)
        D_ = float(sys.argv[sys.argv.index('--debut') + 1])
        derniere = systeme.fenetre_images(D_, 30, max(1, round(float(cfg.get('duree') or D_) * 30)))
        n = derniere + 1
        out = pathlib.Path(sys.argv[sys.argv.index('--sortie') + 1]).resolve() if '--sortie' in sys.argv else D / 'debut.mp4'
        rendre(*rem, 'render', 'src/index.ts', 'Video', out, f'--frames=0-{n - 1}', *nav, *rythme, '--scale=0.5', '--log=error', cwd=M)
        print(f'Début : {out} ({n / 30:.1f} s)'); objets.dire(objets.vus()); return
    if brouillon: brouillon_rapide(D, rem, nav, rythme, trois_d); return
    brut = D / 'brut.mp4'; V = D / 'video.mp4'
    rendre(*rem, 'render', 'src/index.ts', 'Video', brut, *nav, *rythme, *FINITION, '--log=error', cwd=M)
    # 2.94 : la vidéo d'avant n'est remplacée que par une vidéo complète (un disque plein en route la gardait abîmée)
    neuve = D / 'video.nouvelle.mp4'
    try: run(ffmpeg, '-v', 'error', '-y', '-i', brut, '-c:v', 'copy', '-af', niveau_final(ffmpeg, brut, float(cfg.get('sonie', -14.0))), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', neuve)
    except BaseException: neuve.unlink(missing_ok=True); raise
    systeme.remplacer(neuve, V)
    brut.unlink()
    # 3.33 : les textes à revoir de cette vidéo-là (outils/verifier.py les donne au relecteur) ; les planches du brouillon ont servi
    textes, inconnus = textes_a_revoir(), objets.vus()
    try: (D / 'textes.json').write_text(json.dumps({'octets': V.stat().st_size, 'textes': textes, **({'absents': inconnus} if inconnus else {})}, ensure_ascii=False, indent=1), encoding='utf-8')
    except OSError: pass
    retirer(D.glob('controle-[0-9]*.jpg'))
    d = duree(V); I = M / 'public' / 'courante' / 'planche'
    if I.exists(): shutil.rmtree(I)
    I.mkdir(parents=True)
    for k in range(12):
        run(ffmpeg, '-v', 'error', '-y', '-ss', f'{d * k / 12:.2f}', '-i', V, '-frames:v', '1', '-vf', 'scale=240:-2', I / f'{k:02d}.png')
    # la planche 6 x 2 est assemblée par le moteur vidéo (le FFmpeg fourni avec lui n'a pas l'effet « mosaïque »)
    run(*rem, 'still', 'src/index.ts', 'Planche', D / 'controle.jpg', *nav, '--image-format=jpeg', '--log=error', cwd=M)
    # 3.17 (essai « mary-celeste ») : la couverture est l'image de la vidéo SANS les sous-titres (un bout de phrase collé
    # dessus ne donne pas envie de cliquer) ; si ce rendu échoue, on garde l'image prise dans la vidéo
    tc = float(cfg.get('couverture', 1.0))
    try: run(*rem, 'still', 'src/index.ts', 'Video', D / 'couverture.jpg', f'--frame={min(round(tc * 30), max(0, round(d * 30) - 1))}', '--props={"couverture":true}', *nav, *rythme[1:], '--image-format=jpeg', '--jpeg-quality=92', '--log=error', cwd=M)   # 3.29 : *rythme[1:] = le rendu logiciel d'une vidéo en 3D, pour la couverture aussi
    except Exception: run(ffmpeg, '-v', 'error', '-y', '-ss', str(tc), '-i', V, '-frames:v', '1', '-q:v', '2', D / 'couverture.jpg')
    print(f'Vidéo : {V} ({d:.1f} s) — planche (la seule, pour toute la vidéo) : {D / "controle.jpg"} — couverture : {D / "couverture.jpg"}')
    dire_textes(textes); objets.dire(inconnus)

def main_et_rappels():
    """le montage, puis ce qui doit se lire en dernier (A_REDIRE) ; rien de plus quand le montage échoue"""
    r = main()
    for mot in A_REDIRE: print(mot)
    return r

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    temps.mesurer(lambda a: None if '--images' in a or '--sans-musique' in a else ('ouverture' if '--debut' in a else 'brouillon' if '--brouillon' in a else 'rendu'), main_et_rappels)
