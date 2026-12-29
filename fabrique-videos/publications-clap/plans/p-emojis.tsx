// Trois devinettes en émojis : les deux corvées, puis le logiciel qui les fait (👏).
import React from 'react';
import {IntroEmojis, Devinette, FinEmojis} from '../formats';
import {Adresse, Coches, Decor, Ordi, Sol} from './style/commun';

const M = [{emojis: ['✂️', '🎞️', '😫'], reponse: 'Le montage'}, {emojis: ['🫵', '🎙️', '🙉'], reponse: 'Sa voix'}, {emojis: ['👏', '🎬'], reponse: 'Clap'}];
const VIOLET: [string, string, string] = ['#5d51a3', '#7568c2', '#4c418c'], BLEU: [string, string, string] = ['#1f6ca8', '#2f82c2', '#175384'], ROSE: [string, string, string] = ['#a63a6b', '#c04c80', '#7f2450'];
const O = ['🤔', '🧠', '⏱️', '🎯'];

export const PLANS: [number, number, React.FC][] = [
	[0, T(1)-.1, () => <Sol teintes={VIOLET} objets={O}><IntroEmojis total={3} theme="Devine avec des émojis" reflexion={2} pique="La dernière se fait avec les mains" decor={[]} /></Sol>],
	[T(1)-.1, T(3)-.1, () => <Sol teintes={BLEU} objets={O} tour={1}><Devinette numero={1} total={3} categorie="La corvée du dimanche soir" consigne="Devine la corvée !" {...M[0]} reflexion={2.4} compteA={F(1)-T(1)+.2} /></Sol>],
	[T(3)-.1, T(5)-.1, () => <Sol teintes={ROSE} objets={O} tour={2}><Devinette numero={2} total={3} categorie="Dans ses propres vidéos" consigne="Devine le bruit !" {...M[1]} reflexion={2.4} compteA={F(3)-T(3)+.2} /></Sol>],
	[T(5)-.1, T(6,'Il')-.1, () => <Sol teintes={VIOLET} objets={O} tour={3}><Devinette numero={3} total={3} categorie="Un logiciel" consigne="Fais-le !" {...M[2]} reflexion={2.4} compteA={F(5)-T(5)+.2} /></Sol>],
	[T(6,'Il')-.1, T(7)-.1, () => <Decor palette="violet" objets={['🎬', '✂️', '🎙️', '🎞️']}><Ordi y={250} l={960} t0={-0.3} vues={[[0, 'medias/p-voix-2.jpg', 300, 700, 1240], [R(6,'montage')-.3, 'medias/p-monter-2.jpg', 650, 700, 1240], [R(6,'toi')-.05, 'medias/c-styles-0.jpg', 20, 700, 1240], [R(6,'thème')-.1, 'medias/c-themes-1.jpg', 780, 880, 1200]]} /><Coches y={1040} pas={122} taille={62} liste={[[R(6,'voix')-.1, 'la voix'], [R(6,'montage')-.1, 'le montage']]} /></Decor>],
	[T(7)-.1, T(7,'Alors')-.1, () => <Decor palette="violet" objets={['🎬', '✂️', '🎙️', '🎞️']}><Ordi y={330} l={960} t0={-2} vues={[[0, 'medias/p-fini.jpg', 1180, 700, 1000]]} /><Adresse t0={0} y={1130} /></Decor>],
	[T(7,'Alors')-.1, T(8)+1.7, () => <Sol teintes={BLEU} objets={O} tour={4}><FinEmojis manches={M} texte="3 sur 3 ?" /></Sol>],
];
