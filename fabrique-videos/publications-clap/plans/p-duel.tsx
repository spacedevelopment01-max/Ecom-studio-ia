// « Toi contre ton ordi » : un duel dans l'arène de Clap. Aucun chiffre : des réponses de tous les jours, pour rire.
import React from 'react';
import {Duel} from '../formats';
import {Adresse, Decor, Ordi} from './style/commun';

export const PLANS: [number, number, React.FC][] = [
	[0, T(6)-.1, () => <Duel
		gauche={{nom: 'Toi', sous: 'motivé (enfin…)', emoji: '🥱', couleurs: ['#ff9aa8', '#e8304f', '#6a0a1c']}}
		droite={{nom: 'Ton ordi', sous: 'branché', emoji: '💻', couleurs: ['#8fd0ff', '#2b7de0', '#0c2a66']}}
		criteres={[
			{nom: 'L’idée', t: T(1)-.05, texteGauche: 'euh… attends', texteDroite: 'trouvée', gagnant: 'droite'},
			{nom: 'Le montage', t: T(2)-.05, texteGauche: 'demain, promis', texteDroite: 'déjà fini', gagnant: 'droite'},
			{nom: 'Le sommeil', t: T(3)-.05, texteGauche: 'tu dors', texteDroite: 'jamais', gagnant: 'droite'},
			{nom: 'Le café', t: T(4)-.05, texteGauche: 'un délice', texteDroite: 'il grille', gagnant: 'gauche'},
		]}
		suspense={T(5)}
		verdict={{t: T(5,'Personne')-.05, gagnant: 'juger', texte: 'BELLE ÉQUIPE !', sous: 'Toi, tu choisis. Lui, il bosse.'}}
	/>],
	[T(6)-.1, T(7)+1.7, () => <Decor nom="duel" objets={['🎞️', '🍿', '🎬', '🎥']} teintes={['#6b4a74', '#d62a48', '#2b7de0', '#f4e3b8']}><Ordi y={330} l={960} t0={-0.05} vues={[[0, 'medias/c-styles-0.jpg', 20, 700, 1240], [R(6,'Clap')-.05, 'medias/p-fini.jpg', 1180, 700, 1000]]} /><Adresse t0={R(6,'Clap')-.05} y={1130} /></Decor>],
];
