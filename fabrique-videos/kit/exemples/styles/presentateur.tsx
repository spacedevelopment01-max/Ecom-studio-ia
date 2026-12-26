// Exemple complet du style « presentateur » : une vraie vidéo de 26 s (voix gratuite), plan par plan. Une vraie vidéo suit recettes/styles/presentateur.md.
// Un plan = une idée au tableau, en grand : un ou deux gros objets en 3D et quelques mots. Il va voir sur place pour la chute (`decor="jardin"`).
import React from 'react';
import {PlanPresentateur, Ecrit, Emojis, Liste, GrosChiffre, Compare} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : il l'annonce, et le tableau le dit en même temps
	[0, 3.3, () => (
		<PlanPresentateur decor="classe" titre={'Pourquoi les flamants\nsont roses ?'} accent="roses" pose={[[0, 'parle'], [1.1, 'montre']]} expression={[[0, 'sourire'], [1.2, 'etonne']]} titreTableau="À LA NAISSANCE">
			<Emojis liste={['🐣']} debut={-0.5} y={118} />
			<Ecrit lignes={['Ils naissent…', 'GRIS !']} debut={-0.4} y={420} taille={78} accent={1} vitesse={22} />
		</PlanPresentateur>
	)],
	// la promesse
	[3.3, 5.0, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'index']]} expression="malicieux" titreTableau="LEUR COULEUR">
			<Emojis liste={['🍽️', '🎨']} debut={0.1} ecart={0.25} y={140} />
			<Ecrit lignes={['ça se mange !']} debut={0.5} y={430} taille={82} accent={0} vitesse={30} />
		</PlanPresentateur>
	)],
	// le menu : crevettes, algues, pigments
	[5.0, 11.7, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'explique'], [0.5, 'montre'], [5.4, 'parle']]} expression={[[0, 'sourire'], [5.4, 'content']]} titreTableau="AU MENU">
			<Liste items={['🦐 de minuscules crevettes', '🌿 des algues', '🥕 des pigments, comme la carotte']} debut={0.5} ecart={1.9} y={130} taille={52} />
		</PlanPresentateur>
	)],
	// du repas aux plumes
	[11.7, 14.6, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'montre']]} expression="content" titreTableau="À CHAQUE REPAS">
			<Emojis liste={['🦐', '➜', '🪶']} debut={0.1} ecart={0.4} y={170} />
			<Ecrit lignes={['du ventre…', 'aux plumes !']} debut={0.9} y={390} taille={74} accent={1} vitesse={24} />
		</PlanPresentateur>
	)],
	// le temps qu'il faut
	[14.6, 17.3, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'explique'], [1.6, 'pouce']]} expression={[[0, 'sourire'], [1.6, 'content']]} titreTableau="IL FAUT">
			<GrosChiffre valeur={3} avant="2 à " apres=" ans" legende="pour devenir bien roses" debut={0.1} duree={0.7} y={200} />
		</PlanPresentateur>
	)],
	// le plus fou : il va voir sur place ; gros plan sur lui, seul, puis la réponse au tableau
	[17.3, 18.5, () => <PlanPresentateur decor="jardin" tableau={false} cadrage={[[0, 1.35], [1.2, 1.5]]} pose="index" expression="etonne" />],
	[18.5, 20.3, () => (
		<PlanPresentateur decor="jardin" pose="montre" expression={[[0, 'sourire'], [1.0, 'inquiet']]} titreTableau="AU ZOO">
			<Compare gauche={{titre: 'Avec', texte: 'rose vif', emoji: '🦩'}} droite={{titre: 'Sans', texte: 'tout pâle', emoji: '🤍'}} debut={0} ecart={0.55} />
		</PlanPresentateur>
	)],
	// la solution : il change de côté
	[20.3, 22.8, () => (
		<PlanPresentateur decor="jardin" cote="gauche" pose={[[0, 'bras_ouverts'], [0.9, 'montre']]} expression="sourire" titreTableau="LA SOLUTION">
			<Emojis liste={['🥣', '➕', '🥕']} debut={0.1} ecart={0.3} y={170} />
			<Ecrit lignes={['dans la', 'gamelle !']} debut={0.9} y={390} taille={78} accent={1} vitesse={30} />
		</PlanPresentateur>
	)],
	// la chute, qui boucle sur le début
	[22.8, 25.7, () => (
		<PlanPresentateur decor="jardin" cote="gauche" pose={[[0, 'montre'], [1.2, 'pouce']]} expression={[[0, 'malicieux'], [1.0, 'rire']]} titreTableau="EN RÉSUMÉ">
			<Emojis liste={['🦩']} debut={0} y={130} />
			<Ecrit lignes={['il est ce', 'qu’il mange']} debut={0.5} y={430} taille={76} accent={1} vitesse={26} />
		</PlanPresentateur>
	)],
];
