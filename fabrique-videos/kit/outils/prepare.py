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
    (d / 'minutage.json').write_text(json.dumps(m, ensure_ascii=False), encoding='utf-8')
    print('Durée de la voix :', m['duree'], 's')
    lignes, l, s = [], '', None
    for x in m['mots']:
        if s is None: s = x['s']
        l += x['w'] + ' '
        if x['w'][-1] in '.?…:!,»': lignes.append(f"{s:6.2f}-{x['e']:6.2f} {l}"); l, s = '', None
    (d / 'phrases.txt').write_text('\n'.join(lignes), encoding='utf-8'); print('\n'.join(lignes))

if __name__ == '__main__': main()
