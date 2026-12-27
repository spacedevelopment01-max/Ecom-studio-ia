"""« --help » sur n'importe quel outil de Clap : son mode d'emploi, tout de suite, et rien d'autre (3.34).

Avant, « rendu.py --help » attendait son tour derrière une voix gratuite : la vidéo restait bloquée tout ce temps, sans que personne ne sache
pourquoi ; et « musiques.py --help » rangeait des musiques dans un dossier appelé « --help ». Chaque outil importe ce fichier avant de travailler
(systeme.py le fait pour ceux qui passent par lui).
"""
import sys

if sys.argv[1:2] and sys.argv[1] in ('--help', '-h', '--aide'):
    import __main__
    print((getattr(__main__, '__doc__', None) or 'Pas de mode d’emploi écrit pour cet outil.').strip())
    sys.exit(0)
