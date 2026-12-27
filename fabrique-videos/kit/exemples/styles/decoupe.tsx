// Exemple du style « decoupe » (La découpe satisfaisante). Sans voix : tout est calculé, le son compris.
// Ce fichier est écrit tout seul par le calcul ; ne l'écris pas à la main :
//   python3 outils/physique/decoupe.py D --graine auto --compte <compte> --duree courte [--objet pasteque] [--cuisine jardin]
//   -> medias/decoupe.json, voix_finale.wav, config.json, minutage.json, physique.json… et ce plans.tsx
//   puis python3 outils/rendu.py D et python3 outils/physique/controle.py D (planche par seconde).
// L'accroche et le mot de la fin se changent ici sans refaire le calcul : <Decoupe accroche="…" fin="…" />
import React from 'react';
import {Decoupe} from '../formats/decoupe';

export const PLANS: [number, number, React.FC][] = [[0, 36, () => <Decoupe />]];
