#!/usr/bin/env python3
"""Prépare la voix pour le montage : transcription, contrôle mot à mot, blancs raccourcis, minutage.

  python3 outils/prepare.py donnees/comptes/<compte>/videos/<id> [--vitesse 1.1]

Entrées : texte.txt (le texte propre, sans indications) et voix.mp3.
Sorties : voix_finale.wav, minutage.json (chaque mot avec son temps), controle.txt (écarts entre le texte et ce qui est dit).
remplacements.json (facultatif) : [[["trois","degrés"],["3","degrés"]], ...] pour écrire les nombres en chiffres dans les sous-titres.
Règle : on ne coupe QUE dans les vrais silences (jamais d'après la transcription), et on accélère au plus de 1,12.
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
        ins.append([fin, suite, float(p.get('duree', 3))])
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
    ins = [(round(calme(fin - 0.05, max(suite, fin + 0.15) + 0.35), 3), du) for fin, suite, du in ins]
    for t, du in sorted(ins, reverse=True):
        k = int(t * prm.framerate) * taille; data = data[:k] + b'\0' * (int(du * prm.framerate) * taille) + data[k:]
    with wave.open(str(f), 'wb') as w: w.setparams(prm); w.writeframes(data)
    for x in m['mots']:
        dec = sum(du for t, du in ins if x['s'] >= t)
        x['s'] = round(x['s'] + dec, 3); x['e'] = round(x['e'] + dec, 3)
    m['duree'] = round(m['duree'] + sum(du for _, du in ins), 3)
    for t, du in ins: print(f'Pause de {du:g} s ajoutée à {t:.2f} s')
    # temps dans la voix FINALE : chaque pause décale celles qui viennent après elle
    finales, dec = [], 0.0
    for t, du in sorted(ins): finales.append({'t': round(t + dec, 3), 'duree': du}); dec += du
    (d / 'pauses_inserees.json').write_text(json.dumps(finales), encoding='utf-8')

def main():
    d = pathlib.Path(sys.argv[1]); args = sys.argv[2:]
    K = float(args[args.index('--vitesse') + 1]) if '--vitesse' in args else 1.1
    K = min(K, 1.12)
    run('ffmpeg', '-v', 'error', '-y', '-i', str(d / 'voix.mp3'), '-ar', '44100', '-ac', '1', str(d / 'voix.wav'))
    run('ffmpeg', '-v', 'error', '-y', '-i', str(d / 'voix.mp3'), '-ar', '16000', '-ac', '1', str(d / 'v16.wav'))
    run('python3', str(OUT / 'mots.py'), str(d / 'v16.wav'), str(d / 'mots.json'), langue(d))
    rapport = subprocess.run([PY, str(OUT / 'controle.py'), str(d / 'texte.txt'), str(d / 'mots.json')], capture_output=True, text=True).stdout
    (d / 'controle.txt').write_text(rapport, encoding='utf-8'); print(rapport)
    run('python3', str(OUT / 'silences.py'), str(d / 'texte.txt'), str(d / 'mots.json'), str(d / 'voix.wav'), str(d), str(K), '0.5', '0.36')
    run('ffmpeg', '-v', 'error', '-y', '-i', str(d / 'voix_court.wav'), '-af', f'atempo={K}', str(d / 'voix_finale.wav'))
    m = json.loads((d / 'minutage.json').read_text(encoding='utf-8'))
    rp = d / 'remplacements.json'
    if rp.exists():
        R = json.loads(rp.read_text(encoding='utf-8')); B = m['mots']; M = []; i = 0
        while i < len(B):
            for a, b in R:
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

if __name__ == '__main__': main()
