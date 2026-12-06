#!/usr/bin/env python3
"""Le vendeur refait les voix prêtes de Clap (voix-gratuites/) avec le créateur de voix de Qwen, gratuitement, sur son ordinateur.
Les 20 voix actuelles ont été faites par VoxCPM2 (2.81) et gardées en 2.90 : Qwen les imite. Ne les refaire que sur demande du propriétaire.

  python3 vendeur/voix_catalogue.py <dossier de sortie> [id …] [--essais 4]

Pour chaque voix du catalogue : sa consigne (`creation`, avec le genre dit en premier) et sa phrase d'essai (`reference.txt`),
plusieurs essais ; chaque essai est réécouté (tous les mots, bon genre) et le meilleur est gardé. Tout est écrit dans le
dossier de sortie (<id>/reference.flac, reference.txt, extrait.mp3, et les essais), jamais directement dans voix-gratuites/ :
le propriétaire écoute d'abord, puis on copie les voix validées.
"""
import json, pathlib, shutil, subprocess, sys, time
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import voix_libre as V, systeme

def main():
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    sortie = pathlib.Path(a[0]); essais = int(a[a.index('--essais') + 1]) if '--essais' in a else 4
    ids = [x for x in a[1:] if x.startswith('q-')]
    for x in V.catalogue():
        if ids and x['id'] not in ids: continue
        S = V.CATALOGUE / x['id']; O = sortie / x['id']; O.mkdir(parents=True, exist_ok=True)
        phrase = (S / 'reference.txt').read_text(encoding='utf-8').strip(); g = x.get('genre')
        meilleur = None; t0 = time.time()
        for k in range(essais):
            w, sr = V.generer_design(phrase, V.consigne(x['creation'], g)); w = V.rogner(w, sr)
            note = V.ressemblance(phrase, V.entendu(w, sr, 'fr')); genre_ok = V.bon_genre(g, w, sr); h = V.hauteur(w, sr)
            V.ecrire_wav(O / f'essai-{k + 1}.wav', w, sr)
            print(json.dumps({'id': x['id'], 'essai': k + 1, 'note': round(note, 2), 'genre_ok': genre_ok, 'hauteur': round(h or 0), 'duree': round(len(w) / sr, 1)}), flush=True)
            score = note - (0 if genre_ok else 1)
            if meilleur is None or score > meilleur[0]: meilleur = (score, k + 1, w, sr)
            if note >= 0.95 and genre_ok: break
        _, k, w, sr = meilleur
        V.ecrire_wav(O / 'reference.wav', w, sr)
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(O / 'reference.wav'), str(O / 'reference.flac')], check=True)
        V.vers_mp3(O / 'reference.wav', O / 'extrait.mp3', '160k'); (O / 'reference.wav').unlink()
        (O / 'reference.txt').write_text(phrase, encoding='utf-8')
        print(json.dumps({'id': x['id'], 'garde': k, 'note': round(meilleur[0], 2), 'calcul_s': round(time.time() - t0)}), flush=True)

if __name__ == '__main__':
    main()
