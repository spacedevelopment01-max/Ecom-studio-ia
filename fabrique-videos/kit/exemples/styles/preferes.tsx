// Exemple complet du style « Tu préfères… ? » (recettes/styles/preferes.md) : 3 dilemmes, 30 s, sans sous-titres.
// Voix : « Tu préfères ne plus jamais avoir froid… ou ne plus jamais avoir faim ? [pause 3,5 s] Tu préfères parler aux
// animaux… ou parler toutes les langues du monde ? [pause] Et la plus dure : un an sans téléphone… ou un an sans musique ?
// [pause] Écris tes trois couleurs en commentaire. »
// pauses.json : [{"apres": "avoir faim ?", "duree": 3.5}, …] ; config.json : "sousTitres": "aucun" (le texte est déjà à l'écran).
// tHaut / tBas : quand la voix dit chaque choix ; compteA : début de la pause. Le premier dilemme montre ses deux choix
// dès la première demi-seconde (l'accroche se lit sans le son).
// Illustrations : un dessin prêt ('soleil', 'burger', 'chat', 'globe', 'telephone', 'musique'), un dessin SVG écrit pour
// la vidéo (centré sur 0,0, environ ±200), une vraie image ({src: 'medias/plage-1.jpg'}) ou un émoji ({emoji: '🍕'}).
import React from 'react';
import {Dilemme, FinPreferes} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	[0, 9.0, () => <Dilemme numero={1} total={3} couleurs="rougebleu" haut={{texte: 'Ne plus jamais avoir froid', dessin: 'soleil'}} bas={{texte: 'Ne plus jamais avoir faim', dessin: 'burger'}} tHaut={0} tBas={0.5} compteA={5.01} />],
	[9.0, 18.1, () => <Dilemme numero={2} total={3} couleurs="violetvert" haut={{texte: 'Parler aux animaux', dessin: 'chat'}} bas={{texte: 'Parler toutes les langues du monde', dessin: 'globe'}} tHaut={0.11} tBas={2.47} compteA={5.11} />],
	[18.1, 26.9, () => <Dilemme numero={3} total={3} couleurs="orangeturquoise" titre="La plus dure…" haut={{texte: 'Un an sans téléphone', dessin: 'telephone'}} bas={{texte: 'Un an sans musique', dessin: 'musique'}} tHaut={1.48} tBas={3.2} compteA={4.78} />],
	[26.9, 30.33, () => <FinPreferes dilemmes={[
		{haut: 'Jamais froid', bas: 'Jamais faim', couleurs: 'rougebleu'},
		{haut: 'Parler aux animaux', bas: 'Toutes les langues', couleurs: 'violetvert'},
		{haut: 'Un an sans téléphone', bas: 'Un an sans musique', couleurs: 'orangeturquoise'}]} />],
];
