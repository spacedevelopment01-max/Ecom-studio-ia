#!/usr/bin/env python3
"""Une conversation SMS « à lire », sans voix (gratuit) : prépare le minutage que la voix aurait donné.

  python3 outils/sans_voix.py <dossier_video>              -> d'après <dossier>/messages.json
  python3 outils/sans_voix.py <dossier_video> --duree 32   -> durée imposée (en secondes)

messages.json = [{"de": "moi" | "lui", "texte": "…", "ecrit": true?}, …], dans l'ordre. "ecrit": true laisse 1,2 s d'attente
avant ce message (pour ceux qui comptent : la révélation, la chute) ; <Conversation> affiche « écrit… » avant chaque message de « lui ».
Sorties :
  - messages_temps.json = [{de, texte, t}] (t = seconde d'apparition), à recopier tel quel
    dans <Conversation messages={…}> de plans.tsx ;
  - voix_finale.wav (silence de la bonne durée), minutage.json (aucun mot), phrases.txt et controle.txt, pour que le rendu et le
    contrôle marchent comme pour une vidéo parlée.
Rythme : chaque bulle reste le temps d'être lue (0,25 s par mot + 0,6 s), 1,2 s de trois points avant un message « ecrit »,
la dernière bulle (la chute) reste au moins 2,5 s, puis 1 s de fin. Le plan <Conversation> commence à 0 et dure toute la vidéo.
"""
import json, sys, pathlib, subprocess, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import systeme

def main():
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    d = pathlib.Path(a[0]); force = float(a[a.index('--duree') + 1]) if '--duree' in a else None
    M = json.loads(systeme.lire_texte(d / 'messages.json')) if (d / 'messages.json').exists() else []
    t, sortie, lignes = 0.15, [], []
    for i, m in enumerate(M):
        mots = len(re.findall(r'\w+', str(m.get('texte', '')))) or 1
        if m.get('ecrit'): t += 1.2
        x = {'de': m.get('de', 'lui'), 'texte': m.get('texte', ''), 't': round(t, 2)}
        lire = 0.6 + 0.25 * mots
        if i == len(M) - 1: lire = max(2.5, lire)
        lignes.append(f"{t:6.2f}-{t + lire:6.2f} {m.get('texte', '')}")
        t += lire; sortie.append(x)
    duree = round(force or (t + 1.0), 2)
    if not M and not force: sys.exit('Il faut messages.json, ou --duree.')
    (d / 'messages_temps.json').write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding='utf-8')
    subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', str(duree), str(d / 'voix_finale.wav')], check=True)
    (d / 'minutage.json').write_text(json.dumps({'duree': duree, 'mots': []}), encoding='utf-8')
    (d / 'phrases.txt').write_text('\n'.join(lignes) + '\n', encoding='utf-8')
    (d / 'controle.txt').write_text('Vidéo à lire, sans voix : rien à comparer.\n', encoding='utf-8')
    print(f'Sans voix : {len(M)} messages, {duree} s. Temps des bulles dans messages_temps.json.')

if __name__ == '__main__': main()
