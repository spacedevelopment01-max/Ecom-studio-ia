#!/usr/bin/env python3
"""Le rythme de la voix (3.21) : chaque voix est mesurée puis réglée sur le débit choisi par le client.

Débit = caractères de texte.txt (espaces compris) par seconde de parole, du premier au dernier mot, pauses ajoutées non
comptées. Le propriétaire a validé à l'écoute, le 12 décembre 2026, environ 19 caractères par seconde de parole, soit 18
par seconde de voix (« on est bien la ») :
c'est le rythme de base. Le client peut choisir plus posé (Coulisses › Mes vidéos, `rythme_voix` dans l'état du compte).

- Le blanc entre deux phrases est ramené à `garde` (seulement dans les vrais silences plus longs que `smin`).
- La voix est accélérée ou ralentie (FFmpeg atempo, la hauteur ne change pas) pour atteindre le débit visé, sans jamais
  dépasser KMAX, et sans jamais descendre sous `kmin` : une voix très vive n'est ralentie que de 7 % au plus au rythme de
  base (la pétillante validée l'était). Depuis 3.29, CosyVoice sur l'ordinateur lit déjà au débit visé (voix_libre.py,
  vitesse_de_lecture) : il ne reste ici qu'un petit écart à corriger, et la voix ne sonne plus « comme à la radio ».
- Les pauses des jeux (pauses.json) s'ajoutent après : le rythme n'y touche pas.

  python3 outils/rythme.py --liste    -> les rythmes en JSON
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, pathlib, sys

BASE = 'vif'
# debit : visé sur la parole (du premier au dernier mot) ; ecrit : le même, compté sur toute la durée de la voix (blancs
# compris), qui sert à écrire un texte de la bonne longueur (outils/ecriture.py). Réglé le 12 décembre 2026 pour retrouver
# exactement les deux voix validées à l'écoute (le conteur 34,7 s et la pétillante 33,6 s pour le même texte du corpus).
RYTHMES = {
    'vif':  {'nom': 'Rythmée', 'debit': 19.0, 'ecrit': 18.0, 'garde': 0.22, 'smin': 0.35, 'kmin': 0.93},
    'pose': {'nom': 'Un peu plus posée', 'debit': 17.0, 'ecrit': 16.0, 'garde': 0.30, 'smin': 0.40, 'kmin': 0.88},
    'lent': {'nom': 'Posée', 'debit': 15.0, 'ecrit': 14.0, 'garde': 0.40, 'smin': 0.50, 'kmin': 0.85},
}
KMAX = 1.3


def nom(x):
    return x if x in RYTHMES else BASE


def du_compte(dossier_compte):
    """le rythme choisi pour la chaîne (`rythme_voix` de son état), le rythme de base sinon"""
    try:
        e = json.loads((pathlib.Path(dossier_compte) / 'etat.json').read_text(encoding='utf-8'))
        return nom(e.get('rythme_voix'))
    except Exception:
        return BASE


def de_video(dossier_video):
    """une vidéo peut avoir le sien (`rythme_voix` dans son reglages.json), sinon celui de sa chaîne"""
    d = pathlib.Path(dossier_video)
    try:
        r = json.loads((d / 'reglages.json').read_text(encoding='utf-8')).get('rythme_voix')
        if r in RYTHMES: return r
    except Exception:
        pass
    return du_compte(d.parent.parent)


def debit(nom_rythme):
    return RYTHMES[nom(nom_rythme)]['debit']


def ecrit(nom_rythme):
    """les caractères lus par seconde de vidéo à ce rythme, pour la longueur du texte"""
    return RYTHMES[nom(nom_rythme)]['ecrit']


def facteur(debit_brut, nom_rythme):
    """la vitesse à appliquer à une voix qui parle à `debit_brut` caractères par seconde (blancs déjà ramenés)"""
    R = RYTHMES[nom(nom_rythme)]
    if not debit_brut or debit_brut <= 0: return 1.0
    return round(min(KMAX, max(R['kmin'], R['debit'] / debit_brut)), 3)


def caracteres(texte):
    return len(' '.join(texte.split()))


if __name__ == '__main__':
    if '--liste' in sys.argv:
        print(json.dumps({'base': BASE, 'rythmes': RYTHMES, 'kmax': KMAX}, ensure_ascii=False, indent=1))
    else:
        print(__doc__)
