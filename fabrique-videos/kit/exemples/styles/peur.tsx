// Exemple complet du style « peur » : tout ce que le format sait faire, plan par plan (44 s).
// Une vraie vidéo suit recettes/styles/peur.md : une histoire vraie ou une légende signalée comme telle, jamais de personne.
// config.json : "sousTitres": "aucun" (le format dessine ses propres sous-titres jaunes, mot par mot),
// "musique": {"fichier": "musiques/mystere.wav", "volume": 0.16}.
import React from 'react';
import {PlanPeur, Phare, MerPeur, MaisonPeur, ArbresMorts, RoutePeur, Cimetiere, HorlogePeur, TablePeur, Empreintes, BateauPeur, VaguePeur, Corbeaux} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : le lieu dans la brume, le titre (avec une 2e ligne en italique) dès l'image 0
	[0, 5, () => (
		<PlanPeur titre="Personne n'habite plus" italique="ce phare…" zoom={[[0, 1], [5, 1.12]]} vers={[520, 1050]} ambiance="vagues" volume={0.4}>
			<MerPeur y={1240} />
			<Phare x={420} y={1170} s={1.3} fenetre={[[0, 0], [2.5, 1]]} ombre={3.4} />
			<Corbeaux n={3} y={760} debut={1} />
		</PlanPeur>
	)],
	// la date tapée à la machine, une mention « vrai » ou « légende », un orage avec éclairs
	[5, 10, () => (
		<PlanPeur ciel="orage" date="15 décembre 1900" mention="Selon les archives" eclairs={[1.5, 3.8]} lune={false} ambiance="vent" volume={0.45}>
			<MerPeur y={1240} refletX={540} agitee={2} />
			<Phare x={330} y={1170} s={1.1} />
			<BateauPeur y={1226} de={1250} a={640} duree={5} s={1.1} />
		</PlanPeur>
	)],
	// la maison abandonnée : une fenêtre s'allume, une ombre passe, la porte s'entrouvre
	[10, 16, () => (
		<PlanPeur mention="D'après la légende" lune={{x: 850, y: 560, r: 90, voile: [[0, 0], [3, 0.6]]}} zoom={[[0, 1], [6, 1.15]]} vers={[540, 1060]} ambiance="vent">
			<MaisonPeur x={540} y={1250} s={1.15} fenetre={[[0, 0], [1.2, 1]]} ombre={2.6} porte={[[0, 0], [4, 0.7]]} />
		</PlanPeur>
	)],
	// la forêt : deux yeux s'allument entre les arbres
	[16, 21, () => (
		<PlanPeur ciel="foret" lune={{x: 300, y: 520, r: 70}} ambiance="vent" volume={0.4}>
			<ArbresMorts y={1180} n={7} graine={3} loin />
			<ArbresMorts y={1290} n={5} graine={8} yeux={1.5} />
		</PlanPeur>
	)],
	// la route : un lampadaire qui grésille, des pas dans la neige
	[21, 26, () => (
		<PlanPeur ciel="neige" lune={{x: 800, y: 500, r: 70, rouge: true}} ambiance="vent" volume={0.5}>
			<RoutePeur y={1150} />
			<Empreintes de={[260, 1700]} vers={[500, 1180]} n={9} debut={0.8} couleur="#c9d3e6" />
		</PlanPeur>
	)],
	// le cimetière sous la lune rouge
	[26, 31, () => (
		<PlanPeur ciel="lune_rouge" lune={{x: 540, y: 620, r: 140, rouge: true}} ambiance="vent">
			<Cimetiere y={1250} />
		</PlanPeur>
	)],
	// un intérieur (sans étoiles ni lune) : l'horloge arrêtée et le repas resté sur la table
	[31, 36, () => (
		<PlanPeur mention="D'après la légende" lune={false} etoiles={false} brume={0.5} ambiance="vent" volume={0.3}>
			<rect x={-200} y={0} width={1500} height={1920} fill="#0d0a08" />
			<HorlogePeur x={540} y={720} r={170} heure={8} minute={45} debut={0.5} />
			<TablePeur y={1230} debut={2} />
		</PlanPeur>
	)],
	// la vague géante
	[36, 40, () => (
		<PlanPeur ciel="orage" mention="L'enquête" eclairs={[0.5, 2.5]} lune={false} ambiance="vagues" volume={0.6} vers={[540, 1150]} zoom={[[0, 1], [4, 1.1]]}>
			<MerPeur y={1230} agitee={3} />
			<Phare x={760} y={1160} s={0.9} />
			<VaguePeur y={1250} debut={0.4} duree={3.2} x={360} />
		</PlanPeur>
	)],
	// la chute : le phare s'allume tout seul, l'image s'éteint
	[40, 44, () => (
		<PlanPeur date="Depuis 1971" titre="Personne n'habite plus" italique="ce phare…" titreDebut={1.5} ambiance="vagues" noir={[[0, 0], [3.4, 0.9]]}>
			<MerPeur y={1240} />
			<Phare x={420} y={1170} s={1.3} lanterne={[[0, 0], [0.6, 1]]} faisceau />
		</PlanPeur>
	)],
];
