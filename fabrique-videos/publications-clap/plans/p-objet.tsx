// « Ton téléphone a un truc à te dire » : le téléphone râle, puis il découvre Clap. Style « Les objets qui parlent ».
import React from 'react';
import {PlanObjet, PancarteObjet, ChiffreObjet, EmojisObjet} from '../formats';
import {Adresse, Carte, Fil, Ordi} from './style/commun';

const AUTRES = ['medias/autre-0.jpg', 'medias/autre-1.jpg', 'medias/autre-2.jpg', 'medias/autre-3.jpg', 'medias/autre-4.jpg', 'medias/autre-5.jpg', 'medias/autre-6.jpg', 'medias/autre-7.jpg'];
export const PLANS: [number, number, React.FC][] = [
	// il en peut plus
	[0, T(1)-.1, () => (
		<PlanObjet decor="chambre" objet="📱" humeur={[[0, 'colere'], [1.0, 'vexe']]} mouvement={[[0, 'tremble'], [0.9, 'repos']]} cadrage={[[0, 1.12], [0.55, 1]]} titre="Ton téléphone a un truc à te dire" accent="à te dire" />
	)],
	// les vidéos des autres, toute la journée
	[T(1)-.1, T(1,'Et')-.06, () => (
		<PlanObjet decor="chambre" objet="📱" x={775} taille={0.84} humeur={[[0, 'fatigue'], [1.4, 'vexe']]} mouvement={[[0, 'penche'], [1.4, 'repos']]} regard={[[0, -0.9], [1.6, 0]]} geste={[[0, 'montre_gauche'], [1.7, 'auto']]}>
			<Fil images={AUTRES} x={310} y={640} l={440} h={800} />
		</PlanObjet>
	)],
	// et les tiennes ? zéro
	[T(1,'Et')-.06, T(2)-.1, () => (
		<PlanObjet decor="chambre" objet="📱" taille={0.76} humeur={[[0, 'neutre'], [R(1,'Zéro')-.05, 'colere']]} mouvement={[[0, 'repos'], [R(1,'Zéro')-.05, 'tremble']]} cadrage={[[0, 1.3], [0.85, 1]]}>
			<ChiffreObjet valeur={0} legende="vidéo de toi" y={400} debut={R(1,'Zéro')-.05} duree={0.05} />
		</PlanObjet>
	)],
	// les trois excuses, une par une
	[T(2)-.1, T(2,'Je')-.1, () => (
		<PlanObjet decor="chambre" objet="📱" taille={0.8} humeur={[[0, 'malicieux'], [R(2,'temps')-.3, 'vexe'], [R(2,'aime')-.2, 'rire']]} mouvement={[[0, 'penche'], [R(2,'aime')-.2, 'repos']]} regard={[[0, -0.4], [1.0, 0.4], [2.0, -0.2]]}>
			<PancarteObjet lignes={["« J'ai pas d'idée ! »"]} x={450} y={290} rot={-4} debut={0.02} taille={60} />
			<PancarteObjet lignes={["« J'ai pas le temps ! »"]} x={612} y={470} rot={3} debut={R(2,'ai',2)-.12} taille={60} couleur="#9fe3ff" />
			<PancarteObjet lignes={["« J'aime pas ma voix ! »"]} x={480} y={650} rot={-2} debut={R(2,'aime')-.12} taille={60} couleur="#ffb3cf" />
		</PlanObjet>
	)],
	// il a tout entendu
	[T(2,'Je')-.1, T(3)-.12, () => (
		<PlanObjet decor="chambre" objet="📱" humeur={[[0, 'malicieux']]} mouvement="repos" cadrage={[[0, 1.5], [1.2, 1.62]]} geste="hanches" />
	)],
	// l'ordi lui a montré un truc : Clap
	[T(3)-.12, T(4)-.1, () => (
		<PlanObjet decor="bureau" objet="📱" taille={0.66} humeur={[[0, 'malicieux'], [R(3,'Clap')-.1, 'content']]} mouvement={[[0, 'repos'], [R(3,'Clap')-.05, 'rebond']]} geste={[[0, 'auto'], [R(3,'montré'), 'montre_haut']]} regard={[[0, 0], [0.7, -0.2]]} derriere={<Ordi y={215} l={900} pied={1290} t0={0.15} vues={[[0, 'medias/p-idee-1.jpg', 20, 700, 1000], [R(3,'Clap')-.1, 'medias/p-fini.jpg', 1180, 700, 1000]]} />} />
	)],
	// l'idée, le texte, la voix, le montage : quatre vrais écrans
	[T(4)-.1, T(4,'Toi')-.08, () => (
		<PlanObjet decor="bureau" objet="📱" taille={0.66} humeur={[[0, 'content'], [R(4,'monte')-.1, 'choc']]} mouvement={[[0, 'rebond']]} geste={[[0, 'montre_haut'], [R(4,'monte')-.1, 'joues']]} regard={[[0, -0.3], [2, 0.2]]} derriere={<Ordi y={215} l={900} pied={1290} t0={-1} vues={[[0, 'medias/p-idee-3.jpg', 20, 700, 900], [R(4,'écrit')-.15, 'medias/p-voix-2.jpg', 280, 700, 900], [R(4,'fait')-.15, 'medias/p-voix-3.jpg', 280, 700, 900], [R(4,'monte')-.12, 'medias/p-monter-2.jpg', 580, 700, 900]]} />} />
	)],
	// toi : le style, le thème, c'est tout
	[T(4,'Toi')-.08, T(5)-.1, () => (
		<PlanObjet decor="bureau" objet="📱" taille={0.66} humeur={[[0, 'malicieux'], [R(4,'tout',2)-.2, 'rire']]} mouvement={[[0, 'penche'], [R(4,'tout',2)-.2, 'rebond']]} geste={[[0, 'auto'], [R(4,'tout',2)-.3, 'pouce']]} derriere={<Ordi y={215} l={900} pied={1290} t0={-1} vues={[[0, 'medias/c-styles-0.jpg', 20, 700, 1240], [R(4,'style')-.1, 'medias/c-styles-1.jpg', 20, 700, 1240], [R(4,'style')+.15, 'medias/c-styles-2.jpg', 20, 700, 1240], [R(4,'thème')-.12, 'medias/c-themes-0.jpg', 960, 880, 860], [R(4,'thème')+.13, 'medias/c-themes-1.jpg', 960, 880, 860], [R(4,'thème')+.38, 'medias/c-themes-2.jpg', 960, 880, 860]]} />} />
	)],
	// une vidéo de toi, enfin
	[T(5)-.1, T(6)-.12, () => (
		<PlanObjet decor="chambre" objet="📱" x={775} taille={0.84} humeur={[[0, 'content'], [1.1, 'rire']]} mouvement={[[0, 'fier'], [1.1, 'danse']]} regard={[[0, 0], [0.6, -0.8], [1.8, 0]]} geste={[[0, 'auto'], [0.5, 'montre_gauche']]}>
			<Carte src="medias/facteur-a.mp4" x={310} y={690} l={430} t0={0.3} depart={0.6} rot={-3} />
		</PlanObjet>
	)],
	// la chute : deux pour cent
	[T(6)-.12, T(7)+1.5, () => (
		<PlanObjet decor="chambre" objet="📱" taille={0.84} humeur={[[0, 'neutre'], [0.7, 'fatigue']]} mouvement={[[0, 'repos'], [0.7, 'penche']]} regard={[[0, 0], [0.8, 0.4]]}>
			<EmojisObjet liste={[{e: '🪫', x: 880, y: 690, taille: 190, t: R(6,'deux')-.12, rot: 12}]} />
			<Adresse t0={0.3} y={300} />
		</PlanObjet>
	)],
];
