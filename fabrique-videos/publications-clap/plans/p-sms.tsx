// « Ton ordi t'écrit » : la conversation entre toi et ton ordinateur, le lendemain du jour où tu as installé Clap.
import React from 'react';
import {Conversation} from '../formats';
import {Adresse, SurFond} from './style/commun';

export const PLANS: [number, number, React.FC][] = [
	[0, T(10)+2.2, () => <SurFond objets={['🎬', '🍿', '🎥']}><Conversation contact="Ton ordi" avatar="💻" heure="07:12" messages={[
		{de: 'lui', texte: 'La vidéo du jour est prête !', t: -1},
		{de: 'moi', texte: 'Quelle vidéo ?', t: T(1)-.05},
		{de: 'lui', texte: 'Celle sur les chats ! J’ai trouvé l’idée tout seul !', t: T(2)-.05},
		{de: 'moi', texte: 'Quoi ? T’as trouvé une idée ?', t: T(3)-.05},
		{de: 'lui', texte: 'J’ai aussi écrit le texte. Et fait la voix. Et le montage !', t: T(4)-.05, reaction: '😮'},
		{de: 'moi', texte: 'Mais… t’es qui, toi ?', t: T(5)-.05},
		{de: 'lui', texte: 'Ton ordi ! T’as installé Clap hier, tu te souviens ?', t: T(6)-.05},
		{de: 'moi', texte: 'Ah oui… Et moi, je fais quoi, alors ?', t: T(7)-.05},
		{de: 'lui', texte: 'Toi ? Tu choisis le thème… et tu fais le café !', t: T(8)-.05, reaction: '😂'},
		{de: 'lui', texte: 'Pour moi, sans sucre ! ☕', t: T(9)-.05},
		{de: 'lui', texte: 'clapshorts.fr sur Mac et sur Windows', t: T(10)-.1},
	]} /><div style={{position: 'absolute', inset: 0, transform: 'translateX(-34px)'}}><Adresse t0={T(10)-.16} y={1202} /></div></SurFond>],
];
