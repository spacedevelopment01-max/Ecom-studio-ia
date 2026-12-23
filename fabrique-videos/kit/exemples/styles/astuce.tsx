// Exemple complet du style « astuce » : tout ce que le format sait faire, plan par plan (42 s).
// Une vraie vidéo suit recettes/styles/astuce.md : UNE astuce vraie, 2 à 4 étapes, le pourquoi, le piège, le résultat.
// config.json : "sousTitres": "aucun" (le format dessine ses sous-titres sous la carte). Jamais de main ni de personne : les objets bougent seuls.
import React from 'react';
import {PlanAstuce, ChronoAstuce, Bocal, Oeuf, Coquilles, Casserole, VerreAstuce, Citron, PommeAstuce, Cuillere, Saliere, Bouteille, Etincelles, Verdict, Repere, DureesAstuce, Gaz} from '../formats';
import {Fleche} from '../formats/trait';

const ETAPES = ['Cuire', 'Dans le bocal', 'Secouer'];
const TITRE = 'Éplucher un œuf dur\nen quelques secondes';

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : dès l'image 0, le problème que tout le monde connaît (la coquille qui colle), le titre et la promesse (vraie !)
	[0, 4, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={0} carte={{etiquette: "L'astuce", texte: 'Un bocal et un peu d’eau suffisent.', debut: 1.5}}>
			<Oeuf x={540} y={870} s={1.35} etat="colle" entree="aucune" rot={[[0, -8], [2, 8]]} />
			<Repere x={540} y={540} texte="la coquille qui colle…" vers={[540, 650]} debut={-1} />
		</PlanAstuce>
	)],
	// étape 1 : la casserole qui bout (les objets bougent tout seuls)
	[4, 9, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={1} carte={{texte: 'Fais cuire l’œuf, puis passe-le sous l’eau froide.'}} chrono={<ChronoAstuce de={0} a={10} unite="min" duree={2.5} debut={0.6} />}>
			<Casserole x={500} y={950} s={1.1} bout entree="pop">
				<Oeuf x={0} y={-90} s={0.45} etat="entier" debut={0.5} entree="tombe" />
			</Casserole>
		</PlanAstuce>
	)],
	// étape 2 : l'œuf tombe dans le bocal
	[9, 13, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={2} carte={{texte: 'Mets-le dans un bocal avec un fond d’eau.'}}>
			<Bocal x={540} y={900} s={1} eau={0.25} ouvert={1} entree="pop">
				<Oeuf x={0} y={60} s={0.85} etat="entier" debut={0.8} entree="tombe" />
			</Bocal>
			<Fleche de={[860, 480]} a={[640, 600]} courbe={-0.3} debut={0.5} duree={0.4} couleur="#123d33" epaisseur={8} />
		</PlanAstuce>
	)],
	// étape 3 : le bocal se secoue tout seul, la coquille éclate
	[13, 18, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={3} carte={{texte: 'Ferme et secoue fort quelques secondes.'}} chrono={<ChronoAstuce texte="5 s" debut={0.4} />}>
			<Bocal x={540} y={900} s={1} eau={0.25} ouvert={[[0, 1], [0.4, 0]]} secoue={[0.9, 4.2]} entree="aucune" rot={-8}>
				<Oeuf x={0} y={30} s={0.85} etat="fele" entree="aucune" rot={28} />
				<Coquilles x={0} y={0} debut={1.2} />
			</Bocal>
		</PlanAstuce>
	)],
	// le pourquoi (palette ciel), avec une étiquette et un gaz rendu visible
	[18, 23, () => (
		<PlanAstuce palette="ciel" titre={'Pourquoi\nça marche ?'} accent="ça marche" carte={{etiquette: 'Le secret', texte: 'L’eau se glisse sous la coquille et la décolle.'}}>
			<Oeuf x={540} y={860} s={1.4} etat="fele" entree="pop" />
			<Gaz de={[180, 980]} a={[420, 900]} debut={0.6} couleur="#2a7fc0" nom="eau" />
			<Repere x={800} y={560} texte="la peau fine" vers={[640, 720]} debut={1.5} />
		</PlanAstuce>
	)],
	// « sans / avec l'astuce » en barres (dans une vraie vidéo : des durées mesurées ou vérifiées, jamais devinées)
	[23, 28, () => (
		<PlanAstuce palette="citron" titre="Sans ou avec ?" accent="avec" carte={{etiquette: 'Le match', texte: 'Moins de temps, et un œuf entier.'}}>
			<DureesAstuce lignes={[{nom: 'À la main', valeur: 6, texte: 'long'}, {nom: 'Au bocal', valeur: 1, texte: 'vite', bon: true}]} y={620} />
		</PlanAstuce>
	)],
	// le piège, avec une grande croix
	[28, 33, () => (
		<PlanAstuce palette="peche" titre={'Surtout pas\nun œuf chaud'} accent="un œuf chaud" carte={{etiquette: 'Attention', texte: 'Laisse-le refroidir d’abord : tu ne te brûles pas.'}}>
			<Casserole x={520} y={940} s={0.95} bout entree="pop" />
			<Verdict x={830} y={620} debut={0.8} />
		</PlanAstuce>
	)],
	// la galerie des autres objets (palette lavande, puis ardoise)
	[33, 37, () => (
		<PlanAstuce palette="lavande" titre="D'autres objets" accent="objets" carte={{etiquette: 'La boîte à objets', texte: 'Verre, citron, pomme, cuillère, salière, bouteille…'}}>
			<VerreAstuce x={230} y={700} s={0.7} bulles glacons={2} debut={0} />
			<Citron x={540} y={680} s={0.7} debut={0.2} />
			<PommeAstuce x={850} y={690} s={0.7} debut={0.4} />
			<Cuillere x={250} y={1000} s={0.6} rot={-30} debut={0.6} />
			<Saliere x={560} y={1030} s={0.75} rot={180} verse debut={0.8} entree="tombe" />
			<Bouteille x={850} y={1000} s={0.55} debut={1} />
		</PlanAstuce>
	)],
	// le résultat
	[37, 42, () => (
		<PlanAstuce palette="ardoise" titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={4} carte={{etiquette: 'Résultat', texte: 'Un œuf parfait, sans un trou.'}} chrono={<ChronoAstuce texte="5 s" debut={0.4} />}>
			<Oeuf x={540} y={860} s={1.3} etat="epluche" entree="pop" />
			<Etincelles x={540} y={860} r={260} debut={0.3} />
			<Verdict x={820} y={600} bon debut={1} s={0.8} />
		</PlanAstuce>
	)],
];
