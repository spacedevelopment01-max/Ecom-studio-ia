// Exemple complet du style « Trouve l'intrus » (recettes/styles/intrus.md) : 4 manches, environ 44 s.
// Voix : « Tu fais 4 sur 4 ? Trouve l'intrus, et ça devient vite dur ! / Manche 1, à la ferme : un intrus se cache chez les
// moutons. [pause 3,5 s] La chèvre ! Facile. / Manche 2 : un poisson n'en fait qu'à sa tête. [pause 4,5 s] Lui, il nage dans
// l'autre sens ! / Manche 3 : trois différences au fond de la mer. [pause 5,5 s] La tortue a filé, le crabe est devenu un
// homard, et le poisson-globe a fait demi-tour. / Dernière manche, la plus dure : un manchot n'est pas comme les autres.
// [pause 5,5 s] Celui-là penche ! Tu l'avais vu ? / Alors, combien tu en as trouvé ? Dis-le en commentaire ! »
// pauses.json : [{"apres": "chez les moutons.", "duree": 3.5}, {"apres": "qu'à sa tête.", "duree": 4.5}, …] ;
// config.json : "sousTitres": "aucun". compteA = (début de la pause dans phrases.txt) - (début du plan).
import React from 'react';
import {IntroIntrus, GrilleIntrus, Differences, FinIntrus, ObjetScene} from '../formats/intrus';

// la scène des différences : les objets qui ont `b` sont les différences (dans l'ordre où la voix les dit)
const MER: ObjetScene[] = [
	{e: '🐢', x: 230, y: 250, taille: 130, b: {absent: true}},
	{e: '🦀', x: 420, y: 540, taille: 90, b: {e: '🦞'}},
	{e: '🐡', x: 640, y: 170, taille: 110, b: {miroir: true}},
	{e: '🐙', x: 760, y: 430, taille: 140}, {e: '🪸', x: 110, y: 500, taille: 170}, {e: '🐠', x: 470, y: 330, taille: 100},
	{e: '🐚', x: 880, y: 560, taille: 70}, {e: '🪼', x: 880, y: 160, taille: 100},
];
export const PLANS: [number, number, React.FC][] = [
	// l'ouverture obligatoire, avec le vrai nombre de manches
	[0, 3.2, () => <IntroIntrus total={4} />],
	// facile : un autre animal du même endroit, grille 6 × 9
	[3.2, 12.3, () => <GrilleIntrus numero={1} total={4} categorie="À la ferme" motif="🐑" intrus="🐐" colonnes={6} lignes={9} ligne={3} colonne={5} reflexion={3} compteA={3.3} />],
	// moyen : le même émoji en miroir, grille 8 × 11
	[12.3, 21.4, () => <GrilleIntrus numero={2} total={4} categorie="Les poissons" motif="🐟" effet="miroir" colonnes={8} lignes={11} ligne={8} colonne={2} reflexion={4} compteA={2.6} />],
	// une scène des différences au milieu (le titre « Trouve les 3 différences ! » se compte tout seul)
	[21.4, 35.2, () => <Differences numero={3} total={4} categorie="Au fond de la mer" decor="fondmarin" objets={MER} reflexion={5} compteA={2.7} />],
	// la plus dure : le même émoji, penché, dans la grille la plus dense (9 × 13)
	[35.2, 46.5, () => <GrilleIntrus numero={4} total={4} categorie="Les manchots" motif="🐧" effet="penche" colonnes={9} lignes={13} ligne={10} colonne={7} reflexion={5} compteA={3.6} />],
	// le récapitulatif fait revenir en arrière
	[46.5, 50, () => <FinIntrus manches={[{titre: 'À la ferme', motif: '🐑', intrus: '🐐'}, {titre: 'Les poissons', motif: '🐟', effet: 'miroir'},
		{titre: 'Au fond de la mer', detail: '3 différences'}, {titre: 'Les manchots', motif: '🐧', effet: 'penche'}]} />],
];
