#!/usr/bin/env python3
"""« Rejouer la phrase » (3.21, audit de ChatGPT, partie 2 P1) : la voix gratuite relit seulement la première phrase d'une vidéo
(le premier morceau lu, celui de l'accroche) et la recolle à la place de l'ancienne, sans que la couture s'entende et sans
décaler la suite : les images et les sous-titres restent calés. Gratuit, jamais avec une voix ElevenLabs (ce serait payant).

  python3 outils/rejouer_phrase.py <dossier de la vidéo>               -> une nouvelle prise de la première phrase, recollée
  python3 outils/rejouer_phrase.py <dossier de la vidéo> --restaurer   -> la voix d'avant revient (voix-avant-rejeu.mp3)
  python3 outils/rejouer_phrase.py <dossier de la vidéo> --possible    -> {possible, raison} en JSON (pour la page)

Comment la couture ne s'entend pas :
- la voix gratuite lit morceau par morceau et pose entre deux morceaux un vrai silence (des zéros, 0,15 à 0,45 s) : on coupe
  au milieu de ce silence-là, jamais dans un mot ni dans une respiration ;
- la nouvelle prise est ramenée à la même force que l'ancienne (même énergie moyenne sur la parole) ;
- elle est lue par le même lecteur que toute la voix (Qwen ou CosyVoice : l'autre n'a pas tout à fait le même grain) ;
- elle est ramenée vers la durée de l'ancienne (au plus 8 % plus vite ou plus lente), finit avant la coupe ; plus courte,
  le temps en trop se met juste avant elle (0,15 s au plus), jamais dans le blanc qui la suit (sinon une autre prise est
  essayée, 3 au plus) : la deuxième phrase commence au même instant, donc tout ce qui suit reste à sa place ;
- après prepare.py, le début de chaque phrase qui suit est comparé à avant : plus de 0,1 s d'écart, et la voix d'avant
  revient toute seule (la vidéo n'est jamais abîmée).
Le résultat (prise gardée, écart de force, décalage mesuré) est écrit dans rejeu.json. La voix d'avant est gardée une fois pour
toutes dans voix-avant-rejeu.mp3 (« Remettre la voix d'avant » en salle de montage). Le montage se refait ensuite (le serveur
lance rendu.py), et le contrôleur relit la vidéo, qui a changé.
"""
import json, pathlib, re, shutil, subprocess, sys, time

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import systeme

SAUVE = 'voix-avant-rejeu.mp3'
ECART_MAXI = 0.10        # décalage permis de la suite, en secondes, après prepare.py
ETIREMENT_MAXI = 0.08    # au plus 8 % plus vite ou plus lent, inaudible sur une phrase
PRISES = 3


def lire_mp3(f, sr):
    import io, numpy as np, soundfile as sf
    b = subprocess.run([systeme.ffmpeg(), '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(sr), '-f', 'wav', '-'],
                       capture_output=True, check=True, timeout=300).stdout
    w, _ = sf.read(io.BytesIO(b), dtype='float32')
    return np.asarray(w, dtype='float32')


def silences(w, sr, seuil=1e-4, mini=0.12):
    """les passages de vrai silence (des zéros posés entre deux morceaux) : [(début, fin)] en échantillons"""
    import numpy as np
    q = np.abs(w) < seuil
    bords = np.flatnonzero(np.diff(np.concatenate(([0], q.astype('int8'), [0]))))
    return [(int(a), int(b)) for a, b in zip(bords[::2], bords[1::2]) if (b - a) / sr >= mini]


def energie(w, sr):
    """la force de la parole : énergie moyenne des tranches de 20 ms qui ne sont pas du silence"""
    import numpy as np
    pas = max(1, int(sr * 0.02)); n = len(w) // pas
    if n < 1: return 0.0
    e = np.sqrt(np.mean(np.square(w[:n * pas].reshape(n, pas)), axis=1))
    e = e[e > 0.01]
    return float(np.sqrt(np.mean(np.square(e)))) if len(e) else 0.0


def etirer(w, sr, r):
    """la même parole r fois plus vite (r > 1 : plus courte), avec FFmpeg (atempo garde la hauteur de la voix)"""
    import io, numpy as np, soundfile as sf
    b = io.BytesIO(); sf.write(b, w, sr, format='WAV'); b.seek(0)
    o = subprocess.run([systeme.ffmpeg(), '-v', 'error', '-f', 'wav', '-i', '-', '-filter:a', f'atempo={r:.5f}', '-f', 'wav', '-'],
                       input=b.read(), capture_output=True, check=True, timeout=120).stdout
    x, _ = sf.read(io.BytesIO(o), dtype='float32')
    return np.asarray(x, dtype='float32')


def mots_phrases(d):
    """le nombre de mots de chaque ligne de phrases.txt"""
    try: L = systeme.lire_texte(d / 'phrases.txt').splitlines()
    except Exception: return []
    return [len(m.group(1).split()) for m in (re.match(r'\s*[\d.]+\s*-\s*[\d.]+\s(.*)', x) for x in L) if m]


def premiere_ligne_apres(mots, texte):
    """l'index de la première ligne de phrases.txt qui suit la phrase rejouée (ses mots, sans les indications entre crochets)"""
    n = len(re.sub(r'\[[^\]]*\]', ' ', texte).split()); c = 0
    for i, m in enumerate(mots):
        c += m
        if c >= n: return i + 1 if i + 1 < len(mots) else None
    return None


def debuts_phrases(d):
    """le début de chaque ligne de phrases.txt (écrit par prepare.py), en secondes"""
    try: L = systeme.lire_texte(d / 'phrases.txt').splitlines()
    except Exception: return []
    return [float(m.group(1)) for m in (re.match(r'\s*([\d.]+)\s*-', x) for x in L) if m]


def possible(d):
    d = pathlib.Path(d)
    if (d / 'dialogue.json').exists(): return False, 'Une conversation à plusieurs voix ne se rejoue pas phrase par phrase.'
    if not (d / 'voix.mp3').exists(): return False, 'Cette vidéo n’a pas encore de voix.'
    if not (d / 'texte_joue.txt').exists(): return False, 'Cette vidéo n’a pas de texte lu.'
    try: info = json.loads(systeme.lire_texte(d / 'voix_libre.json'))
    except Exception: return False, 'Seule une voix gratuite se rejoue (avec une voix ElevenLabs, ce serait payant).'
    if info.get('moteur') != 'qwen' or info.get('lecteur') == 'secours':
        return False, 'Seule une voix gratuite en français, anglais ou dans les langues de la voix qui joue le texte se rejoue.'
    return True, None


def restaurer(d):
    d = pathlib.Path(d).resolve()
    s = d / SAUVE
    if not s.exists(): print('Il n’y a pas de voix d’avant à remettre.'); sys.exit(3)
    shutil.copyfile(s, d / 'voix.mp3')
    import voix_libre; voix_libre.Prises(d).remise()   # 3.33 : la phrase d'avant, pour une correction plus tard
    subprocess.run([systeme.python(), str(RACINE / 'outils' / 'prepare.py'), str(d)], check=True, cwd=str(RACINE), timeout=1800)
    r = {}
    try: r = json.loads(systeme.lire_texte(d / 'rejeu.json'))
    except Exception: pass
    r.update(restauree=time.strftime('%Y-%m-%dT%H:%M:%S'))
    systeme.ecrire_json(d / 'rejeu.json', r)
    print('La voix d’avant est revenue.')


def rejouer(d):
    import numpy as np
    import voix_libre as V
    d = pathlib.Path(d).resolve(); compte = d.parent.parent.name
    ok, raison = possible(d)
    if not ok: print(raison); sys.exit(2)
    info = json.loads(systeme.lire_texte(d / 'voix_libre.json'))
    vid = info.get('voix')
    if not vid:
        for p in (d / 'reglages.json', d.parent.parent / 'reglages.json'):
            try: vid = vid or (json.loads(systeme.lire_texte(p)).get('voix') or {}).get('id')
            except Exception: pass
    code = V.langue_de(d); V.langue_qwen(code)
    if code in V.SECOURS: print('Cette langue se lit avec la voix de secours : sa première phrase ne se rejoue pas.'); sys.exit(2)
    lignes = [(vid, t, p, ton) for t, p, ton in V.morceaux_joues(systeme.lire_texte(d / 'texte_joue.txt')) if t]
    if len(lignes) < 2: print('La vidéo n’a qu’une phrase : refais plutôt toute sa voix.'); sys.exit(2)
    ton_video = V.ton_de_la_video(d)
    premiere = (vid, lignes[0][1], lignes[0][2], lignes[0][3] or ton_video)
    if not V.preparer_voix(compte, vid):
        print(f'La voix « {vid} » n’est pas une voix gratuite de cette chaîne.'); sys.exit(2)
    # le même lecteur que celui qui a lu toute la voix : un autre (Qwen et CosyVoice) n'a pas tout à fait le même grain, et la
    # couture s'entendrait. Lue chez Modal, c'est CosyVoice : le même modèle, lu ici (une seule phrase, l'ordinateur suffit)
    lecteur = {'modal': 'cosy'}.get(info.get('lecteur'), info.get('lecteur')) or V.lecteur_pour(code)
    if lecteur == 'cosy' and not V.cosy_prete():
        print('La voix qui joue le texte n’est plus installée sur cet ordinateur : la première phrase ne se rejoue pas.'); sys.exit(2)
    if lecteur == 'qwen': V.verifier_pret()
    fch = V.fiche(compte, vid) or {}; Vd = V.dossier_voix(compte, vid); ref = V.reference_reglee(Vd, fch)
    refs = {vid: (ref, systeme.lire_texte(Vd / 'reference.txt').strip() if ref and (Vd / 'reference.txt').exists() else '')}
    systeme.tour('voix', str(d))

    # 1. la première prise pour connaître la fréquence du lecteur, puis l'ancienne voix lue à cette fréquence
    def une_prise():   # jamais l'autre lecteur en secours : la couture s'entendrait
        # une graine neuve : sans elle, la voix qui joue le texte refait exactement la même prise (essai du 12 décembre 2026)
        import random
        # 3.29 : à la même vitesse que le reste de la voix (voix_libre.json), sinon la première phrase traînerait
        parts, notes, _, sr, _, _ = V.lire_morceaux(lecteur, [premiere], refs, {vid: fch}, code, graine=random.randrange(1, 2**30),
                                                    vitesses=info.get('vitesses') if lecteur == 'cosy' else None)
        return parts[0], sr, notes[0], lecteur
    prises = [une_prise()]
    sr = prises[0][1]
    ancien = lire_mp3(d / 'voix.mp3', sr)

    # 2. la fin de la première phrase dans l'ancienne voix : le premier vrai silence qui suit une parole qui dit bien ses mots
    fin_parole = coupe = None
    for a, b in silences(ancien, sr)[:6]:
        if a / sr < 0.5: continue
        t = V.entendu(ancien[:a], sr, code)
        # 3.33 : « ils collent » entendu « il colle » est bien la même phrase
        if t is not None and max(V.note_morceau(premiere[1], t), V.note_morceau(premiere[1], t, code=code)) >= 0.75:
            fin_parole, coupe = a, (a + b) // 2; break
    if coupe is None:
        print('Je n’ai pas retrouvé la fin de la première phrase dans la voix : elle reste telle quelle.'); sys.exit(4)
    vieille = ancien[:fin_parole]
    # la parole de l'ancienne prise, sans le silence de fin qu'elle garde (rogner laisse 60 ms)
    def parole(w):
        i = np.flatnonzero(np.abs(w) > 0.01)
        return w[: i[-1] + 1 + int(sr * 0.06)] if len(i) else w
    vieille = parole(vieille); L = len(vieille)

    # 3. une prise qui tient à la place de l'ancienne : ramenée vers sa durée (au plus 8 % plus vite ou plus lente), elle finit
    #    au moins 0,12 s avant la coupe. Plus courte, le reste du temps se met AVANT elle (0,15 s au plus : la voix part encore
    #    avant 0,35 s) et presque rien après : un blanc de plus de 0,6 s entre deux phrases serait raccourci par prepare.py, et
    #    la suite reculerait à l'image (essai du 12 décembre 2026 : 0,29 s de décalage avec 0,3 s de blanc en plus)
    fin_maxi, avant_maxi, apres_maxi = coupe - int(sr * 0.12), int(sr * 0.15), int(sr * 0.04)
    def ajuste(p):   # (vitesse à appliquer, longueur obtenue, silence à mettre avant) ou None si la prise ne tient pas
        n = len(parole(p[0])); r = min(max(n / L, 1 - ETIREMENT_MAXI), 1 + ETIREMENT_MAXI); m = int(round(n / r))
        manque = max(0, L - m); avant = min(manque, avant_maxi)
        return (r, m, avant) if m <= fin_maxi and manque - avant <= apres_maxi else None
    while not any(ajuste(p) for p in prises) and len(prises) < PRISES:
        prises.append(une_prise())
    bonnes = [p for p in prises if ajuste(p)]
    if not bonnes:
        print('Les nouvelles prises ne tiennent pas à la place de l’ancienne (trop longues ou trop courtes) : je garde la voix telle quelle.'); sys.exit(5)
    p = max(bonnes, key=lambda p: (p[2] >= 0.88, p[2]))
    w, _, note, lec = p; r, m, avant_s = ajuste(p)
    neuve = parole(np.asarray(w, dtype='float32'))
    if abs(r - 1) > 0.003: neuve = etirer(neuve, sr, r)
    neuve = neuve[:m]
    # 4. même force que l'ancienne, fondu de 15 ms aux deux bouts, puis du silence jusqu'à la coupe et la suite telle quelle
    e0, e1 = energie(vieille, sr), energie(neuve, sr)
    gain = e0 / e1 if e1 > 0 else 1.0
    neuve = V.fondu(neuve * gain, sr)
    tout = np.concatenate([np.zeros(avant_s, dtype='float32'), neuve, np.zeros(coupe - avant_s - len(neuve), dtype='float32'), ancien[coupe:]])
    pic = float(np.max(np.abs(tout))) or 1.0
    if pic > 0.99: tout = tout * (0.99 / pic)

    # 5. on range l'ancienne voix (une fois pour toutes), on écrit la nouvelle, puis prepare.py ; si la suite a bougé, retour
    avant = debuts_phrases(d); avant_mots = mots_phrases(d)
    if not (d / SAUVE).exists(): shutil.copyfile(d / 'voix.mp3', d / SAUVE)
    garde = d / 'voix-rejeu-precedente.mp3'; shutil.copyfile(d / 'voix.mp3', garde)
    V.ecrire_wav(d / 'voix_rejeu.wav', tout, sr); V.vers_mp3(d / 'voix_rejeu.wav', d / 'voix.mp3'); (d / 'voix_rejeu.wav').unlink()
    subprocess.run([systeme.python(), str(RACINE / 'outils' / 'prepare.py'), str(d)], check=True, cwd=str(RACINE), timeout=1800)
    apres = debuts_phrases(d)
    # la première ligne de phrases.txt après la phrase rejouée, comptée en mots (les temps de phrases.txt sont ceux de la
    # voix finale, accélérée et resserrée par prepare.py : on ne peut pas les comparer à la coupe)
    k = premiere_ligne_apres(avant_mots, premiere[1])
    decalage = max((abs(a - b) for a, b in zip(avant[k:], apres[k:])), default=0.0) if k is not None and len(avant) == len(apres) else None
    res = {'date': time.strftime('%Y-%m-%dT%H:%M:%S'), 'phrase': premiere[1], 'lecteur': lec, 'note': round(note, 2),
           'prises': len(prises), 'etirement': round(r, 3), 'avance_s': round(avant_s / sr, 3), 'force_corrigee_db': round(20 * np.log10(max(e0, 1e-9) / max(e1, 1e-9)), 1),
           'coupe_s': round(coupe / sr, 3), 'decalage_s': None if decalage is None else round(decalage, 3)}
    if k is not None and len(avant) == len(apres) and len(avant) > k:   # la phrase qui a le plus bougé, pour comprendre un refus
        j = max(range(k, len(avant)), key=lambda i: abs(avant[i] - apres[i]))
        res['plus_bougee'] = {'index': j, 'avant': avant[j], 'apres': apres[j]}
    res['phrases'] = {'avant': len(avant), 'apres': len(apres), 'premiere_apres_coupe': k}
    if decalage is None or decalage > ECART_MAXI:
        try: shutil.copyfile(d / 'phrases.txt', d / 'phrases-refus.txt')
        except Exception: pass
        shutil.copyfile(garde, d / 'voix.mp3'); garde.unlink()
        subprocess.run([systeme.python(), str(RACINE / 'outils' / 'prepare.py'), str(d)], check=True, cwd=str(RACINE), timeout=1800)
        res['refusee'] = 'la suite aurait bougé à l’image' if decalage is not None else 'les phrases ne se retrouvent plus pareil'
        systeme.ecrire_json(d / 'rejeu.json', res)
        print('La nouvelle prise décalait la suite de la vidéo : je garde la voix telle quelle.'); sys.exit(6)
    garde.unlink()
    V.Prises(d).rejouee(tout[:max(fin_parole, avant_s + len(neuve))], sr, note)   # 3.33 : corriger un autre mot plus tard garde cette prise
    systeme.ecrire_json(d / 'rejeu.json', res)
    print(f"Première phrase rejouée ({lec}, prise {len(prises)}, note {res['note']}, durée x{res['etirement']}, "
          f"suite décalée de {res['decalage_s']} s).")
    return res


def main():
    a = sys.argv[1:]
    if not a or a[0].startswith('--'): print(__doc__); sys.exit(1)
    if '--possible' in a:
        ok, raison = possible(a[0]); print(json.dumps({'possible': ok, 'raison': raison, 'avant': (pathlib.Path(a[0]) / SAUVE).exists()}, ensure_ascii=False)); return
    systeme.veiller_serveur()
    if '--restaurer' in a: restaurer(a[0]); return
    rejouer(a[0])


if __name__ == '__main__':
    main()
