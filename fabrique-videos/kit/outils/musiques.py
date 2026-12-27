#!/usr/bin/env python3
"""Fabrique les musiques de fond du kit (créées par le code : libres de droits, gratuites).

  python3 outils/musiques.py moteur/public/musiques [durée_en_secondes]

Chaque musique est une boucle de 8 mesures répétée, avec un fondu à la fin. Le Film baisse déjà le volume (0,12 à 0,18).
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import numpy as np, wave, sys, os, pathlib, json
R = 44100
rng = np.random.default_rng(11)
def note(n): return 440 * 2 ** ((n - 69) / 12)
def t_(d): return np.arange(int(R * d)) / R
def pizz(f, d, amort=0.985, clair=0.5):
    N = max(2, int(R / f)); buf = rng.uniform(-1, 1, N); out = np.zeros(int(R * d))
    for i in range(len(out)):
        out[i] = buf[i % N]; buf[i % N] = amort * (clair * buf[i % N] + (1 - clair) * buf[(i + 1) % N])
    return out * np.exp(-np.arange(len(out)) / R * 9)
def piano(f, d, dec=3.0):
    t = t_(d); x = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * dec * k ** 0.6) for k, a in [(1, 1), (2, .45), (3, .22), (4, .1), (5, .05)])
    return x * np.minimum(1, t / 0.004)
def cloche(f, d):
    t = t_(d); x = np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6) + .25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 9)
    return x * np.exp(-t * 2.2) * np.minimum(1, t / 0.002)
def passe_bas(x, a):
    # filtre doux (une pôle), vectorisé par blocs pour rester rapide
    from itertools import accumulate
    y = np.empty_like(x); s = 0.0
    for i in range(0, len(x), 4096):
        b = x[i:i + 4096]; out = np.empty_like(b)
        for j, v in enumerate(b): s += a * (v - s); out[j] = s
        y[i:i + 4096] = out
    return y
def nappe(fs, d, a=0.02):
    t = t_(d); x = sum(sum(np.sin(2 * np.pi * f * (1 + dt) * t + p) for dt, p in [(-.003, 0), (0, 1), (.003, 2)]) for f in fs) / max(1, len(fs))
    env = np.minimum(1, t / (d * .35)) * np.minimum(1, (d - t) / (d * .35)); return x * env
def cuivre(f, d):
    t = t_(d); ph = (f * t) % 1; scie = 2 * ph - 1
    env = np.minimum(1, t / 0.06) * np.exp(-t * 1.2)
    return passe_bas(scie * env, 0.12)
def tambour(d=0.5, f0=70):
    t = t_(d); return np.sin(2 * np.pi * f0 * t * (1 + 1.5 * np.exp(-t * 30))) * np.exp(-t * 7) + .25 * rng.standard_normal(len(t)) * np.exp(-t * 40)
def charley(d=0.06):
    t = t_(d); n = rng.standard_normal(len(t)); return (n - np.convolve(n, np.ones(8) / 8, 'same')) * np.exp(-t * 60)
def tic(d=0.03):
    t = t_(d); return np.sin(2 * np.pi * 3200 * t) * np.exp(-t * 200)
def basse(f, d):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 2.5) * np.minimum(1, t / 0.01)

def poser(m, i, s, v):
    i = int(i); s = s[:max(0, len(m) - i)]; m[i:i + len(s)] += s * v

def morceau(bpm, mesures, fonction):
    noire = 60 / bpm; L = int(R * noire * 4); m = np.zeros(L * mesures + R * 4)
    for b in range(mesures): fonction(m, b, b * L, noire)
    return m[:L * mesures + int(R * 1.5)], L * mesures

# ——— les morceaux ———
def mystere(m, b, o, q):  # la mineur, 84 bpm : basse en ostinato, cloches, nappe sombre
    acc = [(45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62]), (40, [56, 59, 64])][b % 4]
    for k in range(8): poser(m, o + k * q / 2 * R, pizz(note(acc[0] + (12 if k % 2 else 0)), .4, .99, .45), .55)
    poser(m, o, nappe([note(n) for n in acc[1]], q * 4), .18)
    mel = [[76, None, 72, None, 71, None, 72, 69], [77, None, 76, None, 72, None, None, None], [74, None, 71, None, 67, 71, 74, None], [76, None, None, None, 68, None, 71, None]][b % 4]
    if b % 8 >= 4: mel = [None if n is None else n + (0 if i % 3 else 12) for i, n in enumerate(mel)]
    for k, n in enumerate(mel):
        if n: poser(m, o + k * q / 2 * R, cloche(note(n), 1.6), .32)
def joyeuse(m, b, o, q):  # do majeur, 126 bpm : guitare grattée, sifflet, claquements
    acc = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]][b % 4]
    for k in range(8):
        if k in (0, 3, 4, 6):
            for j, n in enumerate(acc): poser(m, o + (k * q / 2 + j * .012) * R, pizz(note(n), .35, .985, .6), .32)
        poser(m, o + k * q / 2 * R, charley(), .12 if k % 2 else .07)
    poser(m, o, basse(note(acc[0] - 12), q * 1.5), .5); poser(m, o + 2 * q * R, basse(note(acc[0] - 5), q * 1.5), .45)
    mel = [[72, 74, 76, None, 79, None, 76, None], [77, 76, 72, None, 69, None, None, None], [69, 72, 74, None, 77, None, 74, 72], [74, None, 71, None, 67, None, None, None]][b % 4]
    for k, n in enumerate(mel):
        if n:
            t = t_(q * .9); f = note(n + 12) * (1 + .006 * np.sin(2 * np.pi * 5.5 * t))
            poser(m, o + k * q / 2 * R, np.sin(2 * np.pi * np.cumsum(f) / R) * np.minimum(1, t / .02) * np.exp(-t * 3), .16 if b % 8 < 4 else .2)
def epique(m, b, o, q):  # ré mineur, 96 bpm : tambours, cordes graves, cuivres
    acc = [(38, [50, 53, 57]), (34, [50, 53, 58]), (36, [48, 52, 55]), (33, [49, 52, 57])][b % 4]
    poser(m, o, nappe([note(n) for n in acc[1]] + [note(acc[0])], q * 4), .3)
    for k, v in [(0, .8), (1.5, .5), (2, .7), (3, .45), (3.5, .45)]: poser(m, o + k * q * R, tambour(), v)
    if b % 8 >= 2:
        mel = [[62, None, 65, 69], [70, None, 69, 65], [67, None, 64, 67], [69, None, None, None]][b % 4]
        for k, n in enumerate(mel):
            if n: poser(m, o + k * q * R, cuivre(note(n), q * 1.8), .38)
def nostalgie(m, b, o, q):  # fa majeur, 72 bpm : piano en arpèges, nappe douce
    acc = [[53, 60, 65, 69], [50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64]][b % 4]
    for k, n in enumerate([acc[0], acc[1], acc[2], acc[3], acc[2], acc[1], acc[2], acc[3]]): poser(m, o + k * q / 2 * R, piano(note(n), 2.5, 2.2), .28)
    poser(m, o, nappe([note(n + 12) for n in acc[1:]], q * 4), .08)
    if b % 8 >= 4:
        mel = [[81, None, 79, 77], [77, None, 74, None], [74, 77, 79, None], [76, None, None, None]][b % 4]
        for k, n in enumerate(mel):
            if n: poser(m, o + k * q * R, piano(note(n), 2.5, 1.6), .26)
def suspense(m, b, o, q):  # mi mineur, 112 bpm : pulsation grave, tic-tac, montée
    racine = [40, 40, 41, 40, 40, 40, 43, 42][b % 8]
    for k in range(16):
        t = t_(q / 4 * .9); x = np.sign(np.sin(2 * np.pi * note(racine) * t)) * np.exp(-t * 18)
        poser(m, o + k * q / 4 * R, passe_bas(x, .08), .35 if k % 4 == 0 else .22)
    for k in range(4): poser(m, o + k * q * R, tic(), .18)
    poser(m, o, nappe([note(racine + 24), note(racine + 31)], q * 4), .1 + .02 * (b % 8))
    if b % 4 == 3: poser(m, o + 3.5 * q * R, tambour(.6, 55), .5)

MORCEAUX = {
    'mystere': (84, mystere, 'Mystère, enquête', 'Histoires étranges, énigmes, « personne ne sait pourquoi »'),
    'joyeuse': (126, joyeuse, 'Joyeuse, légère', 'Anecdotes drôles, « Pourquoi… » du quotidien'),
    'epique': (96, epique, 'Épique, grandiose', 'Batailles, exploits, records, rois et empires'),
    'nostalgie': (72, nostalgie, 'Nostalgique, douce', 'Souvenirs, enfance, années passées, fins émouvantes'),
    'suspense': (112, suspense, 'Suspense, tension', 'Compte à rebours, catastrophes évitées, « Et si… »'),
}
def ecrire(chemin, x):
    x = x / (np.max(np.abs(x)) or 1) * 0.89
    w = wave.open(str(chemin), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()

if __name__ == '__main__':
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    dos = pathlib.Path(sys.argv[1]); dos.mkdir(parents=True, exist_ok=True); duree = float(sys.argv[2]) if len(sys.argv) > 2 else 120
    liste = [{'fichier': 'sons/marche.wav', 'nom': 'Marche comique', 'pour': 'Gags, absurde, personnages ridicules'}]
    for nom, (bpm, f, titre, pour) in MORCEAUX.items():
        boucle, L = morceau(bpm, 8, f); total = int(R * duree); out = np.zeros(total + len(boucle))
        j = 0
        while j < total: out[j:j + len(boucle)] += boucle; j += L
        out = out[:total]; fondu = int(R * 3); out[-fondu:] *= np.linspace(1, 0, fondu)
        ecrire(dos / f'{nom}.wav', out); liste.append({'fichier': f'musiques/{nom}.wav', 'nom': titre, 'pour': pour}); print('ok', nom)
    (dos / 'liste.json').write_text(json.dumps(liste, ensure_ascii=False, indent=1), encoding='utf-8')
