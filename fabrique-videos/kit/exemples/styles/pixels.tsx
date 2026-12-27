// Exemple du style « pixels » (Devine l'image en pixels). Sans voix : tout est calculé, le son compris.
// Ce fichier est écrit tout seul par le calcul ; ne l'écris pas à la main :
//   python3 outils/medias.py D "red fox portrait" --photo --nombre 3 --nom photo   (puis REGARDE les photos et garde la meilleure)
//   python3 outils/physique/pixels.py D --image D/medias/photo-1.jpg --reponse "Un renard !" --question "Devine l'animal" \
//       --table chocolaterie --graine auto --compte <compte> --duree courte [--centre 0.5,0.42]
//   ou, quand une image d'accroche a été choisie :  … pixels.py D --comme D/accroche-<n>.png --graine auto --compte <compte> --duree courte
//   -> medias/pixels.jpg, medias/pixels.bin, medias/pixels.json, voix_finale.wav, config.json, minutage.json, physique.json… et ce plans.tsx
//   puis python3 outils/rendu.py D et python3 outils/physique/controle.py D (planche par seconde).
// La question et la réponse se changent ici sans refaire le calcul : <Pixels question="…" reponse="…" />
import React from 'react';
import {Pixels} from '../formats/pixels';

export const PLANS: [number, number, React.FC][] = [[0, 28, () => <Pixels />]];
