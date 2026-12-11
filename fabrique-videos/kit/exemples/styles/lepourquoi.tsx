// Exemple complet du style « lepourquoi » (« Le pourquoi du quotidien ») : tout ce que le format sait faire, plan par plan (27 s).
// Une vraie vidéo suit recettes/styles/lepourquoi.md : UNE chose que tout le monde a vécue, la réponse que presque personne ne
// connaît, expliquée étape par étape ; un titre fixe en haut, de la première à la dernière image ; chaque fait vérifié.
// config.json : "sousTitres": "bas".
import React from 'react';
import {PlanQuotidien, Rubrique, GrosMot, Tete, Icone, Tuiles, Chaine, LoupeQuotidien, Coche, FinQuotidien} from '../formats';

const T = 'Pourquoi tes doigts se fripent dans l’eau ?';
// debut = le début du plan dans la vidéo : la barre sous le titre avance de la question à la réponse
const P: React.FC<{debut: number; children: React.ReactNode}> = ({debut, children}) => <PlanQuotidien titre={T} debut={debut}>{children}</PlanQuotidien>;

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : le visage et la main fripée sont là dès l'image 0, la question est écrite en haut
	[0, 3, () => (
		<P debut={0}>
			<Rubrique texte="Tout le monde l’a vu" t0={-0.3} />
			<Tete x={330} y={900} s={0.9} humeur="surpris" effet="question" regard={1} />
			<Icone e="🖐️" x={790} y={1000} taille={190} effet="tourne" t0={-0.4} />
		</P>
	)],
	// ce qu'on croit… et la croix
	[3, 6.5, () => (
		<P debut={3}>
			<Rubrique texte="Ce qu’on croit" ton="alerte" />
			<Icone e="🧽" y={820} taille={240} t0={0} />
			<GrosMot texte="La peau boit l’eau ?" y={1130} taille={78} couleur="#ffffff" t0={0.5} />
			<Coche ok={false} x={790} y={620} taille={170} t0={2} />
		</P>
	)],
	// la vraie raison, étape par étape : le cœur de la vidéo
	[6.5, 12, () => (
		<P debut={6.5}>
			<Rubrique texte="La vraie raison" ton="vif" />
			<Chaine y={470} etapes={[[0.2, '💧', 'L’eau touche ta peau'], [1.4, '🧠', 'Tes nerfs réagissent'], [2.6, '🩸', 'Les vaisseaux se serrent'], [3.8, '🖐️', 'La peau se plisse']]} />
		</P>
	)],
	// le détail fou
	[12, 16, () => (
		<P debut={12}>
			<Rubrique texte="Le détail fou" ton="alerte" />
			<Tete x={300} y={1000} s={0.75} humeur="grimace" effet="eclairs" />
			<LoupeQuotidien e="☝️" x={720} y={760} r={200} t0={0.3} vers={[420, 960]} legende="Nerf coupé : pas de rides" />
		</P>
	)],
	// pourquoi ça existe : l'idée des chercheurs, avec ses mots justes
	[16, 20.5, () => (
		<P debut={16}>
			<Rubrique texte="À quoi ça sert ?" ton="vif" />
			<Tuiles y={470} items={[[0.3, '🛞', 'Comme un pneu de pluie'], [1.6, '🪨', 'Mieux tenir le mouillé']]} />
			<GrosMot texte="Une piste sérieuse" y={900} taille={64} couleur="#ffffff" t0={2.8} />
		</P>
	)],
	// la réponse en une image
	[20.5, 24, () => (
		<P debut={20.5}>
			<Rubrique texte="Bonne nouvelle" ton="ok" />
			<Tete y={880} humeur="ravi" effet="idee" />
			<Coche x={540} y={1260} taille={180} t0={1} />
		</P>
	)],
	// la fin : la question qui boucle sur le spectateur
	[24, 27, () => (
		<P debut={24}>
			<FinQuotidien question="Tu le savais ?" />
		</P>
	)],
];
