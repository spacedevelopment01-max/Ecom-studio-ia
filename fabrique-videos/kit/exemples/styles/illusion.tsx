// Style « illusion » (illusions d'optique) : NE S'ÉCRIT PAS À LA MAIN. Tout le mouvement est calculé en Python, et
// outils/illusions/fabriquer.py écrit lui-même ce plans.tsx (identique pour toutes les illusions), avec les données
// medias/scene.json et medias/nuage.bin, la musique (voix_finale.wav), config.json et phrases.txt.
// La recette complète : recettes/styles/illusion.md.
//
// Exemple réel (essai du 29 novembre 2026 : la silhouette d'un renard sur une lune, qui tourne sur lui-même) :
//
//   python3 outils/illusions/fabriquer.py donnees/comptes/<compte>/videos/renard --compte donnees/comptes/<compte> \
//       --famille silhouette --sujet renard \
//       --accroche "Il tourne sur lui-même… mais dans quel sens ?" \
//       --defi "Il tourne vers la droite…|Essaie de le voir tourner vers la gauche.|Regarde ses pattes, pas son dos.|Cligne des yeux, puis regarde sa queue.|Et maintenant, reviens vers la droite.|Combien de fois as-tu changé de sens ?"
//   python3 outils/rendu.py donnees/comptes/<compte>/videos/renard
//   python3 outils/illusions/controle_illusion.py donnees/comptes/<compte>/videos/renard
//
// (Lance d'abord fabriquer.py sans --defi, lis "sens" dans reglages.json, puis relance dans le même dossier avec tes
// phrases : la graine tirée reste la même, donc le sens aussi.)
//
// Ce que fabriquer.py écrit dans plans.tsx :
import React from 'react';
import {Illusion} from '../formats/illusion';
import config from './config.json';
export const PLANS: [number, number, React.FC][] = [[0, (config as any).duree, Illusion]];
