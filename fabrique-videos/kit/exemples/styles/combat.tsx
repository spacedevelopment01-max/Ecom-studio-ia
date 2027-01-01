// Exemple du style « combat » (Le combat). Sans voix : tout est calculé, l'histoire, les images, la musique et les sons.
// Ce fichier est écrit tout seul par le calcul ; ne l'écris pas à la main :
//   python3 outils/physique/combat.py D --graine auto --compte <compte> --duree courte [--un lave] [--deux glace] [--lieux arene,orage,nuit]
//   -> medias/combat.json, voix_finale.wav, config.json, minutage.json, physique.json… et ce plans.tsx
//   puis python3 outils/rendu.py D et python3 outils/physique/controle.py D (planche par seconde).
// L'accroche et la question de la fin se changent ici sans refaire le calcul : <Combat accroche="…" fin="…" />
import React from 'react';
import {Combat} from '../formats/combat';

export const PLANS: [number, number, React.FC][] = [[0, 36, () => <Combat />]];
