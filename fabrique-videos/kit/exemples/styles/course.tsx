// Exemple complet du style « course » (la course éliminatoire). Sans voix : tout est calculé, le son compris.
// Fabrication (dossier de la vidéo = D) :
//   1. python3 outils/physique/course.py D --graine auto --compte <compte> [--billes 12] [--equipes "France,Italie,…"]
//      -> medias/course.json et .bin, voix_finale.wav (nappe, pulsation, une note par élimination), config.json…
//      Le calcul affiche le vainqueur : Clap ne le choisit jamais et ne relance jamais pour en avoir un autre.
//   2. ce fichier en plans.tsx, tel quel, puis python3 outils/rendu.py D
//   3. python3 outils/physique/controle.py D, puis python3 outils/physique/tiktok.py D
// Le stade (sol, couleur des gradins et des plaques) dépend du tirage : rien à choisir, rien à ajouter autour.
// L'accroche se change ici (les 2 derniers mots sont surlignés à la couleur de la chaîne ; accent={3} pour 3 mots) :
//   <Course accroche="Quel pays restera le dernier ?" />
import React from 'react';
import {Course} from '../formats';
import config from './config.json';

const DUREE = (config as any).duree;   // écrite par course.py : rien à recopier
export const PLANS: [number, number, React.FC][] = [
	[0, DUREE, () => <Course />],
];
