// Exemple complet du style « echappe » (La balle va-t-elle s'échapper ?). Sans voix : tout est calculé, le son compris.
// Fabrication (dossier de la vidéo = D) :
//   1. python3 outils/physique/echappe.py D --graine auto --compte <compte> [--regle couches|grossit|naissance|accelere]
//      -> medias/echappe.json et .bin, voix_finale.wav (nappe + une note par rebond), config.json, minutage.json…
//      Il affiche la durée de la vidéo : c'est la fin du plan ci-dessous.
//   2. ce fichier en plans.tsx (seule la durée change), puis python3 outils/rendu.py D
//   3. python3 outils/physique/controle.py D (planche par seconde, sonie, calage du son)
//      et python3 outils/physique/tiktok.py D (la version sans musique, pour le son TikTok conseillé)
// L'accroche, la règle écrite sous l'arène et le mot de la fin se changent ici sans refaire le calcul :
//   <Echappe accroche="…" regleTexte="…" finTexte="…" />  (sinon : ceux tirés par le calcul, dans medias/echappe.json)
import React from 'react';
import {Echappe} from '../formats';

const DUREE = 44.8;   // = « duree » de config.json, écrit par echappe.py
export const PLANS: [number, number, React.FC][] = [
	[0, DUREE, () => <Echappe />],
];
