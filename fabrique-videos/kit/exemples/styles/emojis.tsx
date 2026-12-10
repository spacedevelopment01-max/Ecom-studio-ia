// Exemple complet du style « Devine avec des émojis » (recettes/styles/emojis.md) : 4 devinettes, 37 s.
// Voix : « Tu fais 4 sur 4 avec des émojis ? / Un pays, facile. [pause 3,5 s] Le Japon… / Un métier.
// [pause] Dentiste… / Un film d'animation. [pause] Le Roi Lion ! / La dernière est la plus dure : une expression. [pause]
// Il pleut des cordes ! / Combien tu en as eu ? Dis-le en commentaire. »
// pauses.json : [{"apres": "facile.", "duree": 3.5}, {"apres": "Un métier.", "duree": 3.5}, …] ; config.json : "sousTitres": "bas".
// compteA = (début de la pause dans phrases.txt) - (début du plan).
import React from 'react';
import {IntroEmojis, Devinette, FinEmojis} from '../formats';

const M = [
	{emojis: ['🍣', '🗻', '🌸'], reponse: 'Le Japon'},
	{emojis: ['🦷', '🪥', '😬'], reponse: 'Dentiste'},
	{emojis: ['🦁', '👑', '🌅'], reponse: 'Le Roi Lion'},
	{emojis: ['🌧️', '🪢', '🪢'], reponse: 'Il pleut des cordes'},
];
export const PLANS: [number, number, React.FC][] = [
	// l'ouverture obligatoire : le temps de dire le défi (1,5 s au plus), avec le vrai nombre de devinettes
	[0, 1.3, () => <IntroEmojis total={4} theme="Devine avec des émojis" reflexion={3} pique="Je parie que tu bloques à la 3" />],
	// une devinette par plan : les couleurs changent toutes seules d'une devinette à l'autre (palette = numero) ;
	// la première garde le défi écrit en haut (defi), le même que l'ouverture
	[1.3, 10.65, () => <Devinette numero={1} total={4} defi={{total: 4, pique: 'Je parie que tu bloques à la 3'}} categorie="Un pays" consigne="Devine le pays !" {...M[0]} compteA={2.62} explication="Sushis, mont Fuji, cerisiers" />],
	[10.65, 17.7, () => <Devinette numero={2} total={4} categorie="Un métier" consigne="Devine le métier !" {...M[1]} compteA={0.89} />],
	[17.7, 23.95, () => <Devinette numero={3} total={4} categorie="Film d'animation" consigne="Devine le film !" {...M[2]} compteA={1.43} />],
	// la plus dure : la première lettre de chaque mot tombe à mi-temps (indice)
	[23.95, 32.7, () => <Devinette numero={4} total={4} categorie="Une expression" consigne="Devine l'expression !" {...M[3]} compteA={3.42} indice />],
	[32.7, 36.74, () => <FinEmojis manches={M} />],
];
