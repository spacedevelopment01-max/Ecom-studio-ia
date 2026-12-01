// Exemple complet du style « presentateur » : une vraie vidéo de 26 s (voix gratuite), plan par plan. Une vraie vidéo suit recettes/styles/presentateur.md.
import React from 'react';
import {PlanPresentateur, Ecrit, Emojis, Liste, GrosChiffre, Compare} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : il l'annonce, et le tableau le dit en même temps
	[0, 3.3, () => (
		<PlanPresentateur decor="classe" titre={'Pourquoi les flamants\nsont roses ?'} accent="roses ?" pose={[[0, 'parle'], [1.1, 'montre']]} expression={[[0, 'sourire'], [1.2, 'etonne']]} titreTableau="À LA NAISSANCE">
			<Emojis liste={['🐣']} debut={-0.5} taille={170} y={110} />
			<Ecrit lignes={['Ils naissent…', 'GRIS !']} debut={-0.4} y={330} taille={70} accent={1} vitesse={22} />
		</PlanPresentateur>
	)],
	// la promesse
	[3.3, 5.0, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'index']]} expression="malicieux" titreTableau="LEUR COULEUR">
			<Emojis liste={['🍽️', '🎨']} debut={0.6} taille={150} y={140} />
			<Ecrit lignes={['…ça se mange !']} debut={0.8} y={400} taille={66} accent={0} vitesse={30} />
		</PlanPresentateur>
	)],
	// le menu : crevettes, algues, pigments
	[5.0, 11.7, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'explique'], [1.8, 'montre'], [5.2, 'parle']]} expression={[[0, 'sourire'], [5.4, 'content']]} titreTableau="AU MENU">
			<Liste items={['🦐 de minuscules crevettes', '🌿 des algues', '🥕 des pigments, comme la carotte']} debut={1.8} ecart={1.7} y={130} taille={46} />
		</PlanPresentateur>
	)],
	// du repas aux plumes
	[11.7, 14.6, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'parle'], [1.0, 'montre']]} expression="content" titreTableau="À CHAQUE REPAS">
			<Emojis liste={['🦐', '➜', '🪶']} debut={0.9} ecart={0.4} taille={140} y={170} />
			<Ecrit lignes={['du ventre… aux plumes']} debut={1.4} y={420} taille={54} accent={0} vitesse={30} />
		</PlanPresentateur>
	)],
	// le temps qu'il faut
	[14.6, 17.3, () => (
		<PlanPresentateur decor="classe" pose={[[0, 'explique'], [1.6, 'pouce']]} expression={[[0, 'sourire'], [1.6, 'content']]}>
			<GrosChiffre valeur={3} avant="2 à " apres=" ans" legende="pour devenir bien roses" debut={0.4} duree={0.8} y={180} />
		</PlanPresentateur>
	)],
	// le plus fou : gros plan, il s'étonne
	[17.3, 20.3, () => (
		<PlanPresentateur decor="classe" cadrage={[[0, 1], [0.05, 1.55], [1.2, 1.55], [1.3, 1]]} pose={[[0, 'index'], [1.3, 'montre']]} expression={[[0, 'etonne'], [2.2, 'inquiet']]} titreTableau="AU ZOO">
			<Compare gauche={{titre: 'Avec', texte: 'rose vif', emoji: '🦩'}} droite={{titre: 'Sans', texte: 'tout pâle', emoji: '🤍'}} debut={1.3} ecart={1.0} />
		</PlanPresentateur>
	)],
	// la solution : il change de côté
	[20.3, 22.8, () => (
		<PlanPresentateur decor="classe" cote="gauche" pose={[[0, 'bras_ouverts'], [1.0, 'montre']]} expression="sourire" titreTableau="LA SOLUTION">
			<Emojis liste={['🥣', '➕', '🥕']} debut={0.4} ecart={0.35} taille={130} y={170} />
			<Ecrit lignes={['dans la gamelle !']} debut={1.0} y={420} taille={56} accent={0} vitesse={30} />
		</PlanPresentateur>
	)],
	// la chute, qui boucle sur le début
	[22.8, 25.7, () => (
		<PlanPresentateur decor="classe" cote="gauche" pose={[[0, 'montre'], [1.2, 'pouce']]} expression={[[0, 'malicieux'], [1.0, 'rire']]} titreTableau="EN RÉSUMÉ">
			<Emojis liste={['🦩', '=', '🦐', '🥕']} debut={0.3} ecart={0.3} taille={110} y={200} />
		</PlanPresentateur>
	)],
];
