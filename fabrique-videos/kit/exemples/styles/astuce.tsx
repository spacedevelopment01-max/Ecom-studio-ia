// Exemple complet du style « astuce » : tout ce que le format sait faire, plan par plan (46 s).
// Une vraie vidéo suit recettes/styles/astuce.md : UNE astuce vraie, 2 à 4 étapes, le pourquoi, le piège, le résultat.
// Ce qui fait la qualité : de vrais objets posés sur une vraie table (`pied`), chacun RÉAGIT (l'œuf tombe, l'eau saute ; on secoue,
// la coquille part), et le pourquoi se voit de tout près, dans la loupe. config.json : "sousTitres": "aucun" (le format dessine les siens).
// Jamais de main ni de personne : les objets bougent seuls.
import React from 'react';
import {PlanAstuce, ChronoAstuce, Bocal, Oeuf, Coquilles, Casserole, VerreAstuce, Citron, PommeAstuce, Saliere, Bouteille, Etagere, Etincelles, Verdict, Repere, DureesAstuce, LoupeAstuce, Chose, Vapeur} from '../formats';
import {useTA} from '../formats/trait';
import {borne, doux, pose, rebond, hasard} from '../gestes';

const ETAPES = ['Cuire', 'Dans le bocal', 'Secouer'];
const TITRE = 'Éplucher un œuf dur\nen quelques secondes';

// ---------- les petites mises en scène de cette vidéo ----------
// l'œuf qui flotte et tremble dans l'eau qui bout (son milieu est au ras de l'eau : le bas trempe)
const OeufQuiCuit: React.FC = () => {
	const t = useTA();
	return <g transform={`translate(${7 * Math.sin(t * 9)} ${6 * Math.sin(t * 7)}) rotate(${5 * Math.sin(t * 6)} 0 -60)`}><Oeuf x={0} y={-74} s={0.72} etat="entier" debut={0.5} entree="tombe" /></g>;
};
// l'œuf dans le bocal secoué : il cogne, se fêle, puis sa coquille s'en va
const OeufSecoue: React.FC = () => {
	const t = useTA(), k = t > 0.9 && t < 4.2 ? 1 : 0, etat = t < 1.6 ? 'entier' : t < 2.7 ? 'fele' : 'epluche';
	return <g transform={`translate(${46 * k * Math.sin(t * 25)} ${34 * k * Math.sin(t * 31 + 1)}) rotate(${k * 26 * Math.sin(t * 17)})`}><Oeuf x={0} y={64} s={0.78} etat={etat} entree="aucune" rot={12} /></g>;
};
// le pourquoi, de tout près : l'eau se glisse entre le blanc et la coquille, et soulève ses morceaux un par un.
// Chaque morceau garde sa forme et ne fait que bouger (translate, rotate) : c'est beau, et c'est rapide à monter
const MORCEAUX: [number, number, string][] = [[-300, 74, 'M -66 -20 L 34 -30 L 48 -8 L 58 -26 L 70 -24 L 62 22 L -62 34 Z'], [-176, 52, 'M -60 -22 L 40 -30 L 66 -30 L 50 -2 L 64 20 L -44 28 L -64 24 L -52 4 Z'], [-50, 42, 'M -60 -28 L 58 -30 L 72 -4 L 60 24 L -64 26 L -52 0 Z'], [80, 42, 'M -56 -30 L 50 -28 L 60 -6 L 74 -26 L 70 26 L -58 26 L -44 -2 Z'], [208, 54, 'M -56 -30 L 60 -20 L 46 6 L 62 30 L -58 22 L -56 -4 Z'], [326, 80, 'M -58 -28 L 74 -12 L 74 40 L -56 28 L -70 4 Z']];
const SousLaCoquille: React.FC = () => {
	const t = useTA(), av = doux((t - 0.7) / 2.4), front = -400 + 860 * av;
	const leve = (x: number) => 104 * doux(borne((front - x) / 170));   // de combien la coquille est soulevée à cet endroit
	const n = 28, X = (i: number) => -400 + (800 * i) / n, sol = (x: number) => 88 + 0.00034 * x * x;
	return (
		<g>
			<path d={`M ${Array.from({length: n + 1}, (_, i) => `${X(i)} ${sol(X(i)) - leve(X(i)) * 0.94}`).join(' L ')} L 400 260 L -400 260 Z`} fill="#4db2f0" data-argile="plat" />
			<path d="M -420 148 Q 0 28 420 148 L 420 420 L -420 420 Z" fill="#fff8ea" />
			{MORCEAUX.map(([x, y, d], i) => { const h = leve(x); return <g key={i} transform={`translate(${x} ${y - 26 - h + (h > 60 ? 5 * Math.sin(t * 4 + i) : 0)}) rotate(${(i - 2.5) * 3 + (h / 104) * (i % 2 ? 9 : -8)})`}><path d={d} fill="#e6ac74" /></g>; })}
			{Array.from({length: 11}, (_, i) => { const u = (t * 0.45 + i / 11) % 1, x = -380 + 760 * u * Math.min(1, av * 1.2), e = leve(x); return e > 40 && <circle key={i} cx={x} cy={sol(x) - e * (0.2 + 0.5 * hasard(i))} r={7 + 7 * hasard(i + 3)} fill="#ffffff" fillOpacity={0.45} stroke="#ffffff" strokeWidth={3} data-argile="plat" />; })}
			<g transform={`translate(${-232 + 14 * Math.sin(t * 7)} -170) rotate(38) scale(${rebond((t - 0.4) / 0.5)})`}><path d="M -110 -26 L 10 -26 L 10 -62 L 96 0 L 10 62 L 10 26 L -110 26 Z" fill="#2a8fd6" /></g>
		</g>
	);
};
// le résultat : l'œuf nu se dandine, puis s'ouvre en deux
const OeufParfait: React.FC = () => {
	const t = useTA(), o = pose((t - 1.7) / 0.5);
	return (
		<g>
			{o < 0.02 ? <Oeuf x={540} pied={1140} s={1.6} etat="epluche" rot={[[0, -9], [0.8, 8], [1.6, 0]]} /> : <g><Oeuf x={540 - 205 * o} pied={1140} s={1.36} rot={-7 * o} etat="coupe" entree="aucune" /><Oeuf x={540 + 205 * o} pied={1140} s={1.36} rot={7 * o} etat="coupe" entree="aucune" /></g>}
			<Etincelles x={540} y={860} r={370} debut={0.3} />
		</g>
	);
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : dès l'image 0, le problème que tout le monde connaît (la coquille qui colle), le titre et la promesse (vraie !)
	[0, 4, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={0} carte={{etiquette: "L'astuce", texte: 'Un bocal et un peu d’eau suffisent.', debut: 1.5}}>
			<Oeuf x={560} pied={1150} s={1.75} etat="colle" entree="aucune" rot={[[0, -5], [2, 5], [4, -3]]} />
			<Repere x={300} y={520} texte="la coquille qui colle…" vers={[500, 730]} debut={-1} />
		</PlanAstuce>
	)],
	// étape 1 : la casserole qui bout (les objets bougent tout seuls)
	[4, 9, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={1} carte={{texte: 'Fais cuire l’œuf, puis passe-le sous l’eau froide.'}} chrono={<ChronoAstuce de={0} a={10} unite="min" duree={2.5} debut={0.6} />}>
			<Casserole x={440} pied={1170} s={1.22} bout><OeufQuiCuit /></Casserole>
		</PlanAstuce>
	)],
	// étape 2 : l'œuf tombe dans le bocal, l'eau saute ; le couvercle attend à côté
	[9, 13, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={2} carte={{texte: 'Mets-le dans un bocal avec un fond d’eau.'}}>
			<Bocal x={400} pied={1160} s={1.2} eau={0.36} ouvert={1} plouf={1.16}>
				<Oeuf x={0} y={84} s={0.78} etat="entier" debut={0.8} entree="tombe" />
			</Bocal>
		</PlanAstuce>
	)],
	// étape 3 : le bocal se ferme, se secoue tout seul, la coquille se fêle, puis s'en va
	[13, 18, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={3} carte={{texte: 'Ferme et secoue fort quelques secondes.'}} chrono={<ChronoAstuce texte="5 s" debut={0.4} />}>
			<Bocal x={[[0, 400], [0.7, 520]]} pied={1160} s={1.2} eau={0.36} ouvert={[[0, 1], [0.35, 0]]} secoue={[0.9, 4.2]} entree="aucune">
				<OeufSecoue />
				<Coquilles x={0} y={40} debut={2.6} />
			</Bocal>
		</PlanAstuce>
	)],
	// le pourquoi (palette ciel), dans la loupe : on voit l'eau faire le travail
	[18, 23, () => (
		<PlanAstuce palette="ciel" table={false} titre={'Pourquoi\nça marche ?'} accent="ça marche" carte={{etiquette: 'Le secret', texte: 'L’eau se glisse sous la coquille et la décolle.'}}>
			<LoupeAstuce x={540} y={850} r={345}><SousLaCoquille /></LoupeAstuce>
			<Repere x={840} y={520} texte="la coquille" vers={[745, 782]} debut={2.3} />
			<Repere x={250} y={1140} texte="le blanc" vers={[430, 1050]} debut={0.9} />
		</PlanAstuce>
	)],
	// « sans / avec l'astuce » : une course (dans une vraie vidéo : des durées mesurées ou vérifiées, jamais devinées)
	[23, 28, () => (
		<PlanAstuce palette="citron" table={false} titre="Sans ou avec ?" accent="avec" carte={{etiquette: 'Le match', texte: 'Moins de temps, et un œuf entier.', debut: 1.4}}>
			<DureesAstuce lignes={[{nom: 'À la main', valeur: 6, texte: 'long…', objet: <Oeuf x={0} y={0} s={0.6} etat="colle" entree="aucune" />}, {nom: 'Au bocal', valeur: 1.4, texte: 'fini !', bon: true, objet: <Oeuf x={0} y={0} s={0.6} etat="epluche" entree="aucune" />}]} y={560} />
		</PlanAstuce>
	)],
	// le piège, avec une grande croix
	[28, 33, () => (
		<PlanAstuce palette="peche" titre={'Surtout pas\nun œuf chaud'} accent="un œuf chaud" carte={{etiquette: 'Attention', texte: 'Laisse-le refroidir d’abord : tu ne te brûles pas.'}}>
			<Oeuf x={470} pied={1140} s={1.4} etat="entier" />
			<Vapeur x={470} y={760} l={330} h={300} debut={0.3} />
			<Verdict x={820} y={690} debut={0.8} s={1.25} />
		</PlanAstuce>
	)],
	// la galerie des autres objets, sur deux étagères
	[33, 37, () => (
		<PlanAstuce palette="lavande" table={false} titre="D'autres objets" accent="objets" carte={{etiquette: 'La boîte à objets', texte: 'Verre, citron, pomme, salière, bouteille…'}}>
			<Etagere x={540} y={800} /><Etagere x={540} y={1190} />
			<VerreAstuce x={230} pied={802} s={0.92} bulles glacons={2} />
			<Citron x={540} pied={802} s={0.95} debut={0.2} />
			<PommeAstuce x={850} pied={802} s={0.95} debut={0.4} />
			<Saliere x={230} pied={1192} s={0.86} debut={0.6} />
			<Bouteille x={540} pied={1192} s={0.62} debut={0.8} />
			<Oeuf x={850} pied={1192} s={0.8} etat="coupe" debut={1} />
		</PlanAstuce>
	)],
	// n'importe quel autre objet : un émoji devient un objet 3D posé sur la table, avec son geste tout prêt
	[37, 41, () => (
		<PlanAstuce palette="menthe" decor="eau" titre="Et tous les autres" accent="tous" carte={{etiquette: 'Un mot suffit', texte: 'Un panier, une éponge, un flacon : tout existe en relief.'}}>
			<Chose e="🧺" x={270} pied={1050} taille={360} geste="bondit" quand={[0.5, 1.7]} />
			<Chose e="🧴" x={800} pied={1070} taille={440} geste="secoue" quand={[1.7, 3]} debut={0.2} />
			<Chose e="🧽" x={520} pied={1185} taille={270} geste="frotte" quand={[0.9, 3.6]} debut={0.4} />
		</PlanAstuce>
	)],
	// le résultat : on termine sur l'image qui donne envie
	[41, 46, () => (
		<PlanAstuce palette="ardoise" titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={4} carte={{etiquette: 'Résultat', texte: 'Un œuf parfait, sans un trou.'}} chrono={<ChronoAstuce texte="5 s" debut={0.4} />}>
			<OeufParfait />
			<Verdict x={880} y={560} bon debut={1} s={0.8} />
		</PlanAstuce>
	)],
];
