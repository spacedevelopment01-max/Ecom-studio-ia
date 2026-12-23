// Exemple complet du style « Trouve l'intrus » (recettes/styles/intrus.md) : 4 manches, 47 s.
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
	// l'ouverture obligatoire : le temps de dire le défi (1,5 s au plus), avec le vrai nombre de manches
	[0, 1.3, () => <IntroIntrus total={4} pique="Je parie que tu bloques à la 4" />],
	// facile : un autre animal du même endroit, grille 7 × 8 ; la première manche garde le défi dans la pastille du haut
	[1.3, 11.5, () => <GrilleIntrus numero={1} total={4} defi={{total: 4, pique: 'Je parie que tu bloques à la 4'}} categorie="À la ferme" motif="🐑" intrus="🐐" colonnes={7} lignes={8} ligne={3} colonne={5} reflexion={3} compteA={4.89} />],
	// moyen : le même émoji en miroir, grille 9 × 10
	[11.5, 20.1, () => <GrilleIntrus numero={2} total={4} categorie="Les poissons" motif="🐟" effet="miroir" colonnes={9} lignes={10} ligne={8} colonne={2} reflexion={4} compteA={2.4} />],
	// une scène des différences au milieu (le titre « Trouve les 3 différences ! » se compte tout seul) ;
	// premier et ecart calent chaque cercle sur la voix qui dit la différence (28,3 s, 29,45 s, 30,5 s dans phrases.txt)
	[20.1, 32.3, () => <Differences numero={3} total={4} categorie="Au fond de la mer" decor="fondmarin" objets={MER} reflexion={5} compteA={2.46} premier={0.7} ecart={1.1} />],
	// la plus dure : le même émoji, penché, dans la grille la plus dense (10 × 12)
	[32.3, 43.1, () => <GrilleIntrus numero={4} total={4} categorie="Les manchots" motif="🐧" effet="penche" colonnes={10} lignes={12} ligne={10} colonne={7} reflexion={5} compteA={3.28} />],
	// le récapitulatif fait revenir en arrière
	[43.1, 47.2, () => <FinIntrus manches={[{titre: 'À la ferme', motif: '🐑', intrus: '🐐'}, {titre: 'Les poissons', motif: '🐟', effet: 'miroir'},
		{titre: 'Au fond de la mer', detail: '3 différences'}, {titre: 'Les manchots', motif: '🐧', effet: 'penche'}]} />],
];
