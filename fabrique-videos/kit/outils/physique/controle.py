#!/usr/bin/env python3
"""Le contrôle d'une vidéo physique finie (echappe, course, descente, fondhypnotique, decoupe), gratuit, en plus de outils/verifier.py :

    python3 outils/physique/controle.py <dossier_video>

- planche-secondes.jpg : une image par seconde, le temps écrit dessus (à regarder en entier avant de montrer la vidéo) ;
- le son : sonie (vise -14 LUFS) et crête vraie (doit rester sous -1 dB : pas de saturation) ;
- le calage : le son de la vidéo finie est-il décalé par rapport à voix_finale.wav ? (corrélation ; 0 ms attendu,
  chaque note ayant été posée à l'échantillon du contact) ;
- la durée de la vidéo comparée à celle du calcul (physique.json).
Sans Pillow, la planche est faite par FFmpeg (filtre « tile ») ; si ce FFmpeg ne l'a pas, seule la liste s'affiche.
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402

FF = commun.systeme.ffmpeg


def planche(video, sortie, largeur=180, colonnes=10):
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='clap-phys-'))
    ims = commun.systeme.une_image_par_seconde(video, tmp, largeur)   # le filtre fps manque au FFmpeg du moteur vidéo
    try:
        from PIL import Image, ImageDraw
        I = [Image.open(f).convert('RGB') for f in ims]; h = I[0].height; lignes = (len(I) + colonnes - 1) // colonnes
        G = Image.new('RGB', (colonnes * largeur, lignes * h), (30, 30, 30)); d = ImageDraw.Draw(G)
        for i, im in enumerate(I):
            x, y = (i % colonnes) * largeur, (i // colonnes) * h
            G.paste(im, (x, y)); d.rectangle([x + 3, y + 3, x + 50, y + 22], fill=(0, 0, 0)); d.text((x + 8, y + 6), f'{i} s', fill=(255, 210, 63))
        G.save(sortie, quality=88)
    except ImportError:
        lignes = (len(ims) + colonnes - 1) // colonnes
        subprocess.run([FF(), '-v', 'error', '-y', '-framerate', '1', '-i', str(tmp / '%03d.png'), '-vf', f"drawtext=text='%{{n}} s':x=6:y=6:fontcolor=yellow:box=1:boxcolor=black,tile={colonnes}x{lignes}", '-frames:v', '1', str(sortie)])
    for f in ims: f.unlink()
    tmp.rmdir()


def mono(fichier, sr=48000):
    try: b = commun.systeme.pcm16(['-i', fichier], sr)
    except Exception: b = b''
    return np.frombuffer(b, '<i2').astype(float) / 32768


def decalage_ms(video, wav, sr=48000):
    a = mono(video)[: 20 * sr]; b = mono(wav)[: 20 * sr]
    if not len(a) or not len(b) or np.abs(b).max() < 1e-4: return None   # un son illisible : « mesure impossible », jamais une erreur
    n = 1 << (len(a) + len(b)).bit_length()
    c = np.fft.irfft(np.fft.rfft(a, n) * np.conj(np.fft.rfft(b, n)), n)
    k = int(np.argmax(c)); k = k - n if k > n // 2 else k
    return 1000 * k / sr


def main():
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    D = pathlib.Path(sys.argv[1]); V = D / 'video.mp4'
    if not V.exists(): sys.exit('Pas de video.mp4 : fais d’abord le rendu (outils/rendu.py).')
    planche(V, D / 'planche-secondes.jpg')
    duree = commun.systeme.duree(V)
    print(f'Planche : {D / "planche-secondes.jpg"} ({duree:.1f} s)')
    I, P = musique.sonie(V), musique.crete(V)
    cf = D / 'config.json'
    vise = json.loads(cf.read_text(encoding='utf-8')).get('sonie', -14) if cf.exists() else -14
    print(f'Son : {I} LUFS (visé {vise:g}), crête {P} dBFS' + ('  ⚠️ trop fort' if P is not None and P > -1.0 else ''))
    dm = decalage_ms(V, D / 'voix_finale.wav')
    print('Calage : voix_finale.wav muette (rien à mesurer)' if dm is None else f'Calage du son : décalage {dm:+.1f} ms entre le calcul et la vidéo finie')
    pj = D / 'physique.json'
    if pj.exists():
        x = json.loads(pj.read_text(encoding='utf-8'))
        print(f"Calcul : {x.get('format')} · graine {x.get('graine')} · {x.get('duree')} s prévues, {duree:.2f} s rendues")


if __name__ == '__main__': main()
