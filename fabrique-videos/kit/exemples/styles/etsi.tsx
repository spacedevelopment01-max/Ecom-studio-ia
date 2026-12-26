// Exemple complet du style « etsi » : tout ce que le format sait faire, plan par plan (40 s).
// Une vraie vidéo suit recettes/styles/etsi.md : UNE question folle, des conséquences vraies et vérifiées, le temps qui passe.
// config.json : "sousTitres": "bas", "sousTitresTaille": "petit".
import React from 'react';
import {PlanEtsi, Terre, Lune, SoleilEtsi, Orbite, CadreEtsi, Plage, CoupeSol, Horloge24, Recif, PaysageNuit, Saisons, ChiffreEtsi} from '../formats';

const Q = {question: 'Et si la Lune\ndisparaissait ?', accent: 'disparaissait'};
const QP = {...Q, questionTaille: 72};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : la question est là dès l'image 0 ; la Lune s'effrite pendant que la voix la pose
	[0, 4, () => (
		<PlanEtsi {...Q}>
			<Orbite cx={440} cy={800} rx={430} ry={380} />
			<Terre x={440} y={800} r={230} maree={0.7} />
			<Lune x={810} y={590} r={95} disparait={[1.2, 3.6]} fantome />
		</PlanEtsi>
	)],
	// le temps qui passe + un paysage qui s'éteint
	[4, 9, () => (
		<PlanEtsi fond="nuit" {...QP} temps="Cette nuit" constat={{texte: 'Chaque nuit serait', fort: 'noire comme une nuit sans lune', y: 1330, debut: 1.8}}>
			<Lune x={790} y={640} r={80} disparait={[1.2, 3]} fantome lueur={0.8} />
			<PaysageNuit clair={[[0, 1], [2, 0]]} y={1150} lune={false} />
		</PlanEtsi>
	)],
	// une coupe de plage dans un cadre de verre
	[9, 14, () => (
		<PlanEtsi {...QP} temps="À la plage" constat={{texte: 'Des marées environ', fort: '2 fois plus faibles', y: 880, debut: 0.6}}>
			<SoleilEtsi x={900} y={650} r={60} />
			<Terre x={440} y={700} r={130} maree={[[0, 0.8], [0.5, 0.35]]} mareeAngle={-8} />
			<CadreEtsi x={70} y={1050} w={940} h={330} titre="Sur la plage">
				<Plage avant={0.75} apres={0.34} debut={0.4} legende="sans la Lune" h={330} />
			</CadreEtsi>
		</PlanEtsi>
	)],
	// sous l'eau
	[14, 19, () => (
		<PlanEtsi fond="ocean" {...QP} temps="Sous l'eau" constat={{texte: 'Les coraux pondent', fort: 'après la pleine lune', y: 1330, debut: 0.8}}>
			<Recif lune={[[0, 1], [3, 0]]} ponte={[[0, 1], [3, 0.12]]} />
		</PlanEtsi>
	)],
	// l'axe de la Terre (inclinaison affichée) et les saisons qui s'affolent
	[19, 25, () => (
		<PlanEtsi {...QP} temps="Dans des millions d'années" constat={{texte: "L'axe de la Terre", fort: 'pourrait basculer', y: 1240, debut: 1}}>
			<Terre x={360} y={840} r={180} axe={[[0, 23], [1.5, 23], [2.2, 55], [2.8, 8], [3.4, 70]]} vitesse={0.08} depart={-24} glace={[[0, 0.3], [3, 0.9]]} />
			<Saisons x={890} y={820} debut={3} />
		</PlanEtsi>
	)],
	// d'autres schémas : la coupe du sol (fond « plan »), l'horloge de 24 h, un grand chiffre
	[25, 30, () => (
		<PlanEtsi fond="plan" question={'Et si on creusait\njusqu’au centre ?'} accent="jusqu’au centre" kicker="Et si…" temps="Le trou descend">
			<CadreEtsi x={70} y={560} w={940} h={760} titre="La Terre en coupe">
				<CoupeSol trou={[[0, 0], [1, 0.3], [2, 0.6], [3, 0.9]]} w={940} h={760} />
			</CadreEtsi>
		</PlanEtsi>
	)],
	[30, 35, () => (
		<PlanEtsi fond="aube" question={'Et si la journée\ndurait moins longtemps ?'} accent="moins longtemps" kicker="Il y a environ 380 millions d'années">
			<Horloge24 x={540} y={830} r={250} heures={22} legende="une journée d'environ 22 h" />
		</PlanEtsi>
	)],
	// la chute : retour à l'image du début
	[35, 40, () => (
		<PlanEtsi {...Q} constat={{texte: 'Heureusement, ce soir,', fort: 'elle est encore là', y: 1290, debut: 0.9}}>
			<Orbite cx={440} cy={800} rx={430} ry={380} periode={0} />
			<Terre x={440} y={800} r={230} maree={0.7} />
			<Lune x={810} y={590} r={95} debut={0.9} lueur={0.8} />
			<ChiffreEtsi x={660} y={1120} texte="384 400 km" legende="distance moyenne Terre-Lune" debut={2} taille={90} />
		</PlanEtsi>
	)],
];
