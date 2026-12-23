// Exemple complet du style « echappe » (La balle va-t-elle s'échapper ?). Sans voix : tout est calculé, le son compris.
// Fabrication (dossier de la vidéo = D) :
//   1. python3 outils/physique/echappe.py D --graine auto --compte <compte> [--regle couches|grossit|naissance|accelere]
//      -> medias/echappe.json et .bin, voix_finale.wav (nappe + une note par rebond), config.json, minutage.json…
//   2. ce fichier en plans.tsx, tel quel, puis python3 outils/rendu.py D
//   3. python3 outils/physique/controle.py D (planche par seconde, sonie, calage du son)
//      et python3 outils/physique/tiktok.py D (la version sans musique, pour le son TikTok conseillé)
// L'accroche, la règle écrite sous les compteurs et le mot de la fin se changent ici sans refaire le calcul :
//   <Echappe accroche="…" regleTexte="…" finTexte="…" />  (sinon : ceux tirés par le calcul, dans medias/echappe.json)
import React from 'react';
import {Echappe} from '../formats';
import config from './config.json';

const DUREE = (config as any).duree;   // écrite par echappe.py : rien à recopier
export const PLANS: [number, number, React.FC][] = [
	[0, DUREE, () => <Echappe />],
];
