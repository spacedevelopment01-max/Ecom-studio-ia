// Exemple complet du style « astuce » : tout ce que le format sait faire, plan par plan (42 s).
// Une vraie vidéo suit recettes/styles/astuce.md : UNE astuce vraie, 2 à 4 étapes, le pourquoi, le piège, le résultat.
// Ce qui fait la qualité : chaque objet RÉAGIT (l'œuf tombe, l'eau saute ; on secoue, la coquille part), et le pourquoi se voit
// de tout près, dans une loupe dessinée. config.json : "sousTitres": "aucun" (le format dessine ses sous-titres sous la carte).
// Jamais de main ni de personne : les objets bougent seuls.
import React from 'react';
import {PlanAstuce, ChronoAstuce, Bocal, Oeuf, Coquilles, Casserole, VerreAstuce, Citron, PommeAstuce, Cuillere, Saliere, Bouteille, Etincelles, Verdict, Repere, DureesAstuce} from '../formats';
import {useTA} from '../formats/trait';
import {Lueur, borne, doux, pose, rebond, hasard} from '../gestes';

const ETAPES = ['Cuire', 'Dans le bocal', 'Secouer'];
const TITRE = 'Éplucher un œuf dur\nen quelques secondes';

// ---------- les petites mises en scène de cette vidéo ----------
// l'œuf qui flotte et tremble dans l'eau qui bout
const OeufQuiCuit: React.FC = () => {
	const t = useTA();
	return <g transform={`translate(${7 * Math.sin(t * 9)} ${6 * Math.sin(t * 7)}) rotate(${5 * Math.sin(t * 6)} 0 -90)`}><Oeuf x={0} y={-96} s={0.62} etat="entier" debut={0.5} entree="tombe" /></g>;
};
// l'œuf dans le bocal secoué : il cogne, se fêle, puis sa coquille s'en va
const OeufSecoue: React.FC = () => {
	const t = useTA(), k = t > 0.9 && t < 4.2 ? 1 : 0, etat = t < 1.6 ? 'entier' : t < 2.7 ? 'fele' : 'epluche';
	return <g transform={`translate(${62 * k * Math.sin(t * 25)} ${34 * k * Math.sin(t * 31 + 1)}) rotate(${k * 26 * Math.sin(t * 17)})`}><Oeuf x={0} y={50} s={0.88} etat={etat} entree="aucune" rot={12} /></g>;
};
// le pourquoi, de tout près : l'eau se glisse entre le blanc et la coquille, et la soulève
const SousLaCoquille: React.FC = () => {
	const t = useTA(), k = pose(t / 0.45), av = doux((t - 0.9) / 2.2), R = 345, n = 26;
	const haut = (i: number) => { const u = i / n, passe = borne((av * 1.35 - u) / 0.35); return 118 * doux(passe) * (1 - 0.35 * u); };   // de combien la coquille est soulevée à cet endroit
	const ligne = (dy: (i: number) => number) => Array.from({length: n + 1}).map((_, i) => `${-R + (2 * R * i) / n} ${-26 * Math.sin((Math.PI * i) / n) + dy(i)}`);
	const blanc = ligne(() => 60), dessous = ligne((i) => 60 - haut(i)), dessus = ligne((i) => 60 - haut(i) - 74);
	return (
		<g transform={`translate(540 845) scale(${k})`}>
			<defs><clipPath id="loupe-x"><circle r={R} /></clipPath></defs>
			<circle r={R + 20} fill="#123d5c" /><circle r={R + 7} fill="#ffffff" />
			<g clipPath="url(#loupe-x)">
				<rect x={-R} y={-R} width={2 * R} height={2 * R} fill="#cfe9ff" />
				<path d={`M ${dessous.join(' L ')} L ${[...blanc].reverse().join(' L ')} Z`} fill="#4db2f0" />
				{Array.from({length: 9}).map((_, i) => { const u = (t * 0.5 + i / 9) % 1, x = -R + 2 * R * u * Math.min(1, av * 1.25), e = haut(Math.min(n, Math.max(0, ((x + R) / (2 * R)) * n))); return e > 26 && <circle key={i} cx={x} cy={48 - e * (0.25 + 0.5 * hasard(i))} r={8 + 6 * hasard(i + 3)} fill="none" stroke="#e6f7ff" strokeWidth={5} />; })}
				<path d={`M ${dessous.join(' L ')} L ${[...dessus].reverse().join(' L ')} Z`} fill="#f2c892" stroke="#123d5c" strokeWidth={8} strokeLinejoin="round" />
				{[4, 9, 14, 19, 23].map((i) => { const [x, y] = dessus[i].split(' ').map(Number); return <path key={i} d={`M ${x} ${y} l ${10 - 20 * hasard(i)} 24 l ${-16 + 30 * hasard(i + 2)} 22 l 6 28`} fill="none" stroke="#123d5c" strokeWidth={6} strokeLinejoin="round" opacity={borne(haut(i) / 40)} />; })}
				<path d={`M ${blanc.join(' L ')} L ${R} ${R} L ${-R} ${R} Z`} fill="#fffdf6" stroke="#123d5c" strokeWidth={8} />
				<path d="M -240 200 q 60 -26 120 0 M 60 250 q 60 -26 120 0" stroke="#e6dcc0" strokeWidth={12} fill="none" strokeLinecap="round" />
				<path d="M -250 -250 A 350 350 0 0 1 40 -330" stroke="#ffffff" strokeWidth={26} fill="none" strokeLinecap="round" opacity={0.7} />
			</g>
			<g transform={`translate(${-R + 30 + 12 * Math.sin(t * 7)} 12) scale(${rebond((t - 0.7) / 0.5)})`}><path d="M -150 -30 L -40 -30 L -40 -64 L 40 0 L -40 64 L -40 30 L -150 30 Z" fill="#2a8fd6" stroke="#123d5c" strokeWidth={8} strokeLinejoin="round" transform="translate(-20 0)" /></g>
		</g>
	);
};
// le petit dessin qui mène chaque ligne de la course
const OeufMini: React.FC<{net?: boolean}> = ({net}) => <g><path d="M 0 -82 C 42 -82 68 -28 68 12 C 68 52 38 80 0 80 C -38 80 -68 52 -68 12 C -68 -28 -42 -82 0 -82 Z" fill={net ? '#fffdf6' : '#f2c892'} stroke="#3d3300" strokeWidth={8} />{!net && <path d="M -58 -8 L -34 -26 L -12 2 L 12 -24 L 34 2 L 60 -14" stroke="#3d3300" strokeWidth={7} fill="none" strokeLinejoin="round" />}<ellipse cx={-24} cy={-34} rx={11} ry={20} fill="#fff" opacity={0.9} transform="rotate(-20 -24 -34)" /></g>;
// le résultat : l'œuf nu tourne sur lui-même, puis s'ouvre en deux
const OeufParfait: React.FC = () => {
	const t = useTA(), o = pose((t - 1.7) / 0.5);
	return (
		<g>
			<Lueur x={540} y={830} r={520} force={0.9} />
			{o < 0.02 ? <Oeuf x={540} y={840} s={1.55} etat="epluche" entree="pop" rot={[[0, -12], [1.6, 10]]} /> : <g><Oeuf x={540 - 198 * o} y={840 + 10 * o} s={1.32} rot={-14 * o} etat="coupe" entree="aucune" /><Oeuf x={540 + 198 * o} y={840 + 10 * o} s={1.32} rot={14 * o} etat="coupe" entree="aucune" /></g>}
			<Etincelles x={540} y={830} r={350} debut={0.3} />
		</g>
	);
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : dès l'image 0, le problème que tout le monde connaît (la coquille qui colle), le titre et la promesse (vraie !)
	[0, 4, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={0} carte={{etiquette: "L'astuce", texte: 'Un bocal et un peu d’eau suffisent.', debut: 1.5}}>
			<Oeuf x={540} y={850} s={1.72} etat="colle" entree="aucune" rot={[[0, -7], [2, 7], [4, -4]]} />
			<Repere x={300} y={530} texte="la coquille qui colle…" vers={[590, 690]} debut={-1} />
		</PlanAstuce>
	)],
	// étape 1 : la casserole qui bout (les objets bougent tout seuls)
	[4, 9, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={1} carte={{texte: 'Fais cuire l’œuf, puis passe-le sous l’eau froide.'}} chrono={<ChronoAstuce de={0} a={10} unite="min" duree={2.5} debut={0.6} />}>
			<Casserole x={490} y={890} s={1.42} bout entree="pop"><OeufQuiCuit /></Casserole>
		</PlanAstuce>
	)],
	// étape 2 : l'œuf tombe dans le bocal, l'eau saute
	[9, 13, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={2} carte={{texte: 'Mets-le dans un bocal avec un fond d’eau.'}}>
			<Bocal x={540} y={890} s={1.04} eau={0.36} ouvert={1} plouf={1.16} entree="pop">
				<Oeuf x={0} y={84} s={0.88} etat="entier" debut={0.8} entree="tombe" />
			</Bocal>
		</PlanAstuce>
	)],
	// étape 3 : le bocal se secoue tout seul, la coquille se fêle, puis s'en va
	[13, 18, () => (
		<PlanAstuce titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={3} carte={{texte: 'Ferme et secoue fort quelques secondes.'}} chrono={<ChronoAstuce texte="5 s" debut={0.4} />}>
			<Bocal x={540} y={890} s={1.04} eau={0.36} ouvert={[[0, 1], [0.4, 0]]} secoue={[0.9, 4.2]} entree="aucune" rot={-6}>
				<OeufSecoue />
				<Coquilles x={0} y={40} debut={2.6} />
			</Bocal>
		</PlanAstuce>
	)],
	// le pourquoi (palette ciel), dans une loupe : on voit l'eau faire le travail
	[18, 23, () => (
		<PlanAstuce palette="ciel" table={false} titre={'Pourquoi\nça marche ?'} accent="ça marche" carte={{etiquette: 'Le secret', texte: 'L’eau se glisse sous la coquille et la décolle.'}}>
			<SousLaCoquille />
			<Repere x={810} y={520} texte="la coquille" vers={[700, 640]} debut={0.5} />
			<Repere x={300} y={1130} texte="le blanc" debut={0.9} />
		</PlanAstuce>
	)],
	// « sans / avec l'astuce » : une course (dans une vraie vidéo : des durées mesurées ou vérifiées, jamais devinées)
	[23, 28, () => (
		<PlanAstuce palette="citron" table={false} titre="Sans ou avec ?" accent="avec" carte={{etiquette: 'Le match', texte: 'Moins de temps, et un œuf entier.', debut: 1.4}}>
			<DureesAstuce lignes={[{nom: 'À la main', valeur: 6, texte: 'long…', objet: <OeufMini />}, {nom: 'Au bocal', valeur: 1.4, texte: 'fini !', bon: true, objet: <OeufMini net />}]} y={560} />
		</PlanAstuce>
	)],
	// le piège, avec une grande croix
	[28, 33, () => (
		<PlanAstuce palette="peche" titre={'Surtout pas\nun œuf chaud'} accent="un œuf chaud" carte={{etiquette: 'Attention', texte: 'Laisse-le refroidir d’abord : tu ne te brûles pas.'}}>
			<Lueur x={490} y={840} r={470} couleur="#ff6a3d" force={0.9} />
			<Casserole x={470} y={890} s={1.35} bout entree="pop"><OeufQuiCuit /></Casserole>
			<Verdict x={840} y={600} debut={0.8} s={1.25} />
		</PlanAstuce>
	)],
	// la galerie des autres objets, sur deux étagères
	[33, 37, () => (
		<PlanAstuce palette="lavande" table={false} titre="D'autres objets" accent="objets" carte={{etiquette: 'La boîte à objets', texte: 'Verre, citron, pomme, cuillère, salière, bouteille…'}}>
			{[790, 1186].map((y) => <g key={y}><rect x={60} y={y + 26} width={960} height={26} rx={10} fill="#2a1b5c" opacity={0.14} /><rect x={50} y={y} width={980} height={34} rx={12} fill="#ffffff" stroke="#2a1b5c" strokeWidth={6} /></g>)}
			<VerreAstuce x={230} y={634} s={0.86} bulles glacons={2} debut={0} />
			<Citron x={540} y={682} s={0.84} debut={0.2} />
			<PommeAstuce x={850} y={676} s={0.84} debut={0.4} />
			<Saliere x={230} y={1048} s={0.8} debut={0.6} />
			<Bouteille x={560} y={1034} s={0.58} debut={0.8} />
			<Cuillere x={880} y={1140} s={0.62} rot={90} debut={1} />
		</PlanAstuce>
	)],
	// le résultat : on termine sur l'image qui donne envie
	[37, 42, () => (
		<PlanAstuce palette="ardoise" titre={TITRE} accent="en quelques secondes" etapes={ETAPES} etape={4} carte={{etiquette: 'Résultat', texte: 'Un œuf parfait, sans un trou.'}} chrono={<ChronoAstuce texte="5 s" debut={0.4} />}>
			<OeufParfait />
			<Verdict x={880} y={560} bon debut={1} s={0.8} />
		</PlanAstuce>
	)],
];
