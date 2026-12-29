// « Trouve l'intrus » : deux grilles, et les deux intrus ont le même secret.
import React from 'react';
import {IntroIntrus, GrilleIntrus, FinIntrus} from '../formats';
import {Adresse, Decor, Dit, Ordi} from './style/commun';

const M = [{titre: 'Les créateurs épuisés', motif: '😩', intrus: '😎', detail: 'Sa vidéo est déjà finie'}, {titre: 'Les ordis endormis', motif: '💻', intrus: '🖥️', detail: 'Il a installé Clap'}];
export const PLANS: [number, number, React.FC][] = [
	[0, T(1)-.1, () => <IntroIntrus total={2} pique="Les deux ont le même secret" />],
	[T(1)-.1, T(3)-.1, () => <GrilleIntrus numero={1} total={2} categorie="Les créateurs épuisés" motif="😩" intrus="😎" colonnes={9} lignes={10} ligne={8} colonne={3} reflexion={3} compteA={F(1)-T(1)+.2} solution="Sa vidéo est déjà finie" />],
	[T(3)-.1, T(4,'Alors')-.1, () => <GrilleIntrus numero={2} total={2} palette="menthe" categorie="Les ordis endormis" motif="💻" intrus="🖥️" colonnes={8} lignes={9} ligne={3} colonne={6} reflexion={3} compteA={F(3)-T(3)+.2} solution="Il a installé Clap" />],
	[T(4,'Alors')-.1, T(5)-.1, () => <Decor nom="arches" palette="raisin" objets={['🔍', '🕵️', '🔎', '🕵️']}><Ordi y={330} l={960} t0={-0.4} vues={[[0, 'medias/p-idee-3.jpg', 0, 700, 1240], [R(4,'écrit')-.1, 'medias/p-idee-4.jpg', 0, 700, 1240], [R(4,'voix')-.1, 'medias/p-voix-2.jpg', 300, 700, 1240], [R(4,'monte')-.1, 'medias/p-monter-2.jpg', 650, 700, 1240]]} /><Dit /></Decor>],
	[T(5)-.1, T(6)-.1, () => <Decor nom="arches" palette="raisin" objets={['🔍', '🕵️', '🔎', '🕵️']}><Ordi y={330} l={960} t0={-2} vues={[[0, 'medias/p-fini.jpg', 1180, 700, 1000]]} /><Adresse t0={0} y={1130} /><Dit /></Decor>],
	[T(6)-.1, T(7)+1.7, () => <FinIntrus manches={M} texte="2 sur 2 ?" />],
];
