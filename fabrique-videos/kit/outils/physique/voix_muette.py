#!/usr/bin/env python3
"""Une voix muette au minutage écrit à la main : pour essayer le montage d'une vidéo racontée (fondhypnotique, ou tout
autre style) AVANT de payer la voix. Gratuit. La vraie voix (outils/voix.py puis outils/prepare.py) remplace tout.

    python3 outils/physique/voix_muette.py <dossier_video> [--vitesse 15]

Lit texte.txt et donne à chaque mot un temps de parole plausible (--vitesse : caractères lus par seconde, 15 par défaut,
proche d'une voix de conteur ; un temps de plus après chaque virgule et chaque fin de phrase).
Écrit voix_finale.wav (silence de la bonne durée), mots.json, minutage.json, phrases.txt et controle.txt, au même
format que outils/prepare.py, pour que le rendu marche tel quel.
"""
import json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun, musique  # noqa: E402


def main():
    a = commun.arguments(sys.argv[1:], {'vitesse': '15'})
    if not a['_']: print(__doc__); sys.exit(1)
    D = pathlib.Path(a['_'][0]); v = float(a['vitesse'])
    texte = commun.systeme.lire_texte(D / 'texte.txt')
    mots, t, phrases, ligne, debut = [], 0.05, [], [], None
    for w in texte.split():
        if mots and re.fullmatch(r'[:;?!.,…»]+', w):
            # la ponctuation seule (« : », « ? ») se colle au mot d'avant
            mots[-1]['w'] += '\u00a0' + w
            if ligne: ligne[-1] += '\u00a0' + w
        else:
            d = max(0.16, (len(re.sub(r'\W', '', w)) + 1) / v)
            mots.append({'w': w, 's': round(t, 3), 'e': round(t + d, 3)})
            if debut is None: debut = t
            ligne.append(w)
            t += d
        if re.search(r'[.!?…]$', w): t += 0.42
        elif re.search(r'[,;:]$', w): t += 0.18
        if re.search(r'[.!?…,:]$', w) and ligne:
            phrases.append(f'{debut:6.2f}-{mots[-1]["e"]:6.2f} ' + ' '.join(ligne) + ' '); ligne, debut = [], None
    if ligne: phrases.append(f'{debut:6.2f}-{mots[-1]["e"]:6.2f} ' + ' '.join(ligne) + ' ')
    duree = round(t + 0.4, 3)
    musique.silence(D / 'voix_finale.wav', duree)
    commun.ecrire_json(D / 'mots.json', mots)
    commun.ecrire_json(D / 'minutage.json', {'duree': duree, 'mots': mots})
    (D / 'phrases.txt').write_text('\n'.join(phrases), encoding='utf-8')
    (D / 'controle.txt').write_text('Voix muette (essai de montage) : aucune voix à comparer.\n', encoding='utf-8')
    print('\n'.join(phrases)); print(f'Durée : {duree} s')


if __name__ == '__main__': main()
