// Exemple complet du style « bonhommes » : tout ce que le format sait faire, plan par plan (50 s).
// Une vraie vidéo suit recettes/styles/bonhommes.md : les plans sont calés sur phrases.txt, un seul personnage (même tenue
// sur toute la chaîne), un mème au plus. Ici, on montre un peu de tout. config.json : "sousTitres": "bas".
// Ce qui fait la qualité : des personnages GRANDS (s de 1,4 à 1,8 quand il est seul), une scène qui remplit la page de y = 400 à 1350,
// et dans chaque plan quelque chose qui se passe toutes les 1,5 s (un geste, un trait qui se dessine, un objet qui réagit).
import React from 'react';
import {PlanBh, Bonhomme, BulleBh, NoteBh, OnomatopeeBh, EntoureBh, BarreBh, CocheBh, SouligneBh, PictoBh, FluxBh, CourbeBh, BarresBh, MemeDeuxCases, MemeCerveau, MemeReaction, useThemeBh} from '../formats';
import {Trace, Fleche, useTA} from '../formats/trait';
import {Arrive} from '../gestes';

const MOI = {cheveux: 'meche' as const, couleur: '#e63946'};
const AMI = {cheveux: 'pics' as const, lunettes: true, couleur: '#2a9d8f'};

// Un dessin propre à une vidéo : un cœur qui a un visage et qui bat pour de vrai (« poum-poum », puis il se repose), avec ses ondes.
const Coeur: React.FC<{x: number; y: number; s?: number; vite?: number; inquiet?: boolean; saute?: boolean}> = ({x, y, s = 2.2, vite = 1.6, inquiet, saute}) => {
	const t = useTA(), th = useThemeBh(), u = (t * vite) % 1, coup = Math.exp(-(((u - 0.1) / 0.055) ** 2)) + 0.6 * Math.exp(-(((u - 0.32) / 0.06) ** 2));
	const h = saute ? Math.abs(Math.sin(t * 5 + 0.9)) : 0, k = 1 + 0.1 * coup, jambes = saute ? 26 - 12 * h : 0;
	return (
		<g transform={`translate(${x} ${y - h * 95}) scale(${s})`}>
			{[0, 1].map((i) => { const v = (u + i * 0.5) % 1; return <path key={i} d="M0 78 C -62 32 -86 0 -73 -34 C -60 -66 -18 -68 0 -34 C 18 -68 60 -66 73 -34 C 86 0 62 32 0 78 Z" transform={`scale(${1 + v * 0.75})`} fill="none" stroke="#ff6b81" strokeWidth={7} opacity={0.5 * (1 - v)} />; })}
			{saute && <g stroke={th.encre} strokeWidth={6} strokeLinecap="round" fill="none"><path d={`M -24 58 l ${-jambes} 44 M 24 58 l ${jambes} 44 M -72 -8 l -34 ${-34 - h * 14} M 72 -8 l 34 ${-34 - h * 14}`} /></g>}
			<g transform={`scale(${k} ${1 + 0.07 * coup}) translate(-100 -100)`}>
				<Trace d="M100 178 C 38 132 14 100 27 66 C 40 34 82 32 100 66 C 118 32 160 34 173 66 C 186 100 162 132 100 178 Z" remplir="#ff6b81" couleur={th.encre} epaisseur={6} filtre="crayon-bh" debut={-1} />
				<path d="M 48 62 C 54 50 66 48 74 52" stroke="#ffffff" strokeWidth={8} strokeLinecap="round" fill="none" opacity={0.75} />
				<g stroke={th.encre} strokeWidth={4} strokeLinecap="round"><circle cx={80} cy={90} r={inquiet ? 11 : 9} fill="#fff" /><circle cx={120} cy={90} r={inquiet ? 11 : 9} fill="#fff" /><circle cx={82} cy={91} r={4} fill={th.encre} /><circle cx={122} cy={91} r={4} fill={th.encre} />{inquiet ? <ellipse cx={101} cy={120} rx={7} ry={7 + 4 * coup} fill={th.encre} /> : <path d="M 86 114 Q 101 130 116 114" fill="none" />}</g>
			</g>
		</g>
	);
};

// Un autre dessin à soi : la ligne du cœur, à la craie. Le crayon est à droite, le passé file vers la gauche ; `rythmes` = [[seconde, battements par seconde], …].
const Pouls: React.FC<{y: number; h?: number; rythmes: [number, number][]}> = ({y, h = 250, rythmes}) => {
	const t = useTA(), th = useThemeBh(), g = (u: number, m: number, l: number) => Math.exp(-(((u - m) / l) ** 2));
	const phase = (x: number) => rythmes.reduce((s, [a, r], i) => { const b = rythmes[i + 1]?.[0] ?? 1e9; return x <= a && i ? s : s + (Math.min(x, b) - (i ? a : Math.min(a, x))) * r; }, 0);
	const forme = (x: number) => { const p = phase(x), u = p - Math.floor(p); return 0.12 * g(u, 0.16, 0.04) - 0.16 * g(u, 0.29, 0.02) + g(u, 0.34, 0.022) - 0.3 * g(u, 0.39, 0.022) + 0.24 * g(u, 0.62, 0.06); };
	const P = Array.from({length: 128}).map((_, i) => { const x = -20 + i * 8.2; return `${x.toFixed(1)} ${(y - h * forme(t - (1020 - x) / 430 + 9)).toFixed(1)}`; });
	return <g><path d={'M ' + P.join(' L ')} fill="none" stroke={th.accent} strokeWidth={11} strokeLinejoin="round" strokeLinecap="round" filter="url(#crayon-bh)" /><circle cx={1021} cy={y - h * forme(t + 9)} r={17} fill="#fff" /><circle cx={1021} cy={y - h * forme(t + 9)} r={34} fill={th.accent} opacity={0.35} /></g>;
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : dès l'image 0, le titre, le cœur qui bat déjà et le bonhomme qui réagit ; une onomatopée claque, puis il parle
	[0, 5, () => (
		<PlanBh titre={'Pourquoi ton cœur\nbat plus vite ?'} surligne="plus vite" titreDebut={-1}>
			<Coeur x={770} y={655} s={2.5} vite={2.1} inquiet />
			<Bonhomme x={300} y={1335} s={1.55} pose={[[0, 'choc'], [1.2, 'explique'], [3.4, 'tete_mains']]} humeur={[[0, 'peur'], [1.2, 'content'], [3.4, 'perdu']]} tenue={MOI} entree="aucune" />
			<OnomatopeeBh x={870} y={985} texte="BOUM" debut={-0.3} fin={1.2} taille={1.15} />
			<BulleBh x={446} y={960} w={520} taille={56} texte="Ton cœur accélère tout seul !" debut={1.4} queue={[398, 800]} />
		</PlanBh>
	)],
	// un schéma qui se trace : le signal part du cerveau et circule jusqu'au cœur, qui s'affole ; entourer, souligner
	[5, 11, () => (
		<PlanBh fond="cahier" titre="Un signal part" surligne="signal" titreTaille={104}>
			<PictoBh nom="cerveau" x={270} y={560} s={1.9} debut={0} />
			<Fleche de={[430, 640]} a={[700, 830]} debut={0.7} filtre="crayon-bh" epaisseur={9} />
			<FluxBh de={[430, 640]} a={[690, 822]} debut={1.3} />
			<Arrive de="zoom" a={1.1} x={800} y={960}><Coeur x={800} y={960} s={1.75} vite={2.6} /></Arrive>
			<NoteBh x={600} y={560} texte="« Cours ! »" debut={1.5} taille={72} rot={5} />
			<SouligneBh x={606} y={600} w={330} debut={2.1} />
			<EntoureBh x={800} y={965} rx={205} ry={190} debut={2.9} />
			<Bonhomme x={235} y={1340} s={1.2} pose={[[0, 'montre'], [3.2, 'bras_leves']]} humeur={[[0, 'malin'], [3.2, 'choc']]} tenue={MOI} debut={0.1} entree="gauche" />
		</PlanBh>
	)],
	// une humeur après l'autre, en très grand : sa ligne de cœur change de vitesse avec lui (toutes les humeurs sont dans la recette)
	[11, 17, () => (
		<PlanBh fond="ardoise" titre="Il suit tes émotions" surligne="émotions">
			<Pouls y={1190} rythmes={[[0, 1.2], [1.5, 2.6], [3, 2], [4.5, 1.6]]} />
			<Bonhomme x={540} y={1340} s={1.75} pose={[[0, 'pense'], [1.5, 'tete_mains'], [3, 'poing'], [4.5, 'bras_leves']]} humeur={[[0, 'amoureux'], [1.5, 'peur'], [3, 'fache'], [4.5, 'rire']]} parle={false} tenue={MOI} />
			{([['coeur', 'amoureux', 0.2, 1.5], ['eclair', 'la peur', 1.5, 3], ['feu', 'la colère', 3, 4.5], ['etoile', 'la joie', 4.5, 99]] as [string, string, number, number][]).map(([p, mot, a, b]) => (
				<React.Fragment key={p}>
					<Arrive de="gauche" a={a} fin={b} x={190} y={700}><PictoBh nom={p} x={190} y={620} s={1.35} debut={a} duree={0.4} /></Arrive>
					<Arrive de="droite" a={a} fin={b} x={856} y={700}><NoteBh x={856} y={640} texte={mot} debut={a} taille={60} max={9} align="middle" /></Arrive>
				</React.Fragment>
			))}
		</PlanBh>
	)],
	// une conversation : chacun parle à son tour, l'autre réagit ; la bulle sort de la bouche de celui qui parle
	[17, 23, () => (
		<PlanBh fond="kraft" titre={'« Un muscle ? »'} surligne="muscle" titreTaille={104}>
			<Bonhomme x={285} y={1340} s={1.5} pose={[[0, 'explique'], [3, 'haussement'], [4.4, 'choc']]} humeur={[[0, 'malin'], [3, 'perdu'], [4.4, 'choc']]} tenue={MOI} parle={[[0, 2.8]]} />
			<Bonhomme x={800} y={1340} s={1.5} flip pose={[[0, 'bras_croises'], [3, 'montre']]} humeur={[[0, 'blase'], [3, 'rire']]} tenue={AMI} parle={[[3, 6]]} debut={0.2} entree="droite" />
			<BulleBh x={70} y={400} w={560} taille={60} texte="Le cœur, c'est un muscle." debut={0.5} fin={2.8} queue={[320, 660]} />
			<BulleBh x={440} y={400} w={560} taille={60} texte="Qui ne s'arrête jamais !" debut={3.1} queue={[775, 660]} />
		</PlanBh>
	)],
	// des données dessinées : il court sur la courbe pendant qu'elle se trace…
	[23, 26.2, () => (
		<PlanBh fond="papier" titre="Ta journée, vue par lui" surligne="vue par lui">
			<CourbeBh x={130} y={560} w={800} h={640} points={[0.22, 0.16, 0.42, 0.34, 0.86, 0.4, 0.28]} axeY="battements" axeX="les heures" duree={1.9} coureur={MOI} />
			<NoteBh x={165} y={610} texte="le sport !" debut={1.5} taille={66} vers={[640, 628]} courbe={-0.25} couleur="#e63946" />
		</PlanBh>
	)],
	// … puis il monte sur les barres
	[26.2, 29, () => (
		<PlanBh fond="rose" titre="Battements par minute" surligne="minute">
			<BarresBh x={90} y={420} w={860} h={840} valeurs={[{nom: 'repos', valeur: 70, pose: 'bras_croises', humeur: 'blase', couleur: '#9be38f'}, {nom: 'marche', valeur: 100, pose: 'marche', humeur: 'content', couleur: '#ffd84d'}, {nom: 'course', valeur: 160, pose: 'court', humeur: 'choc', couleur: '#ff6b81'}]} tenue={MOI} ecart={0.3} />
		</PlanBh>
	)],
	// un mème : « ce que tu crois / la réalité » (la seconde case attend, cachée, puis sa feuille s'arrache)
	[29, 34, () => (
		<MemeDeuxCases tenue={MOI} revele={2}
			haut={{legende: 'Ce que tu crois', texte: 'Le cœur est à gauche.', humeur: 'content', pose: 'explique', picto: 'coeur'}}
			bas={{legende: 'La réalité', texte: 'Il est presque au milieu.', humeur: 'choc', pose: 'choc', picto: 'cible'}} />
	)],
	// un mème : le cerveau qui grandit
	[34, 40, () => <MemeCerveau niveaux={['Le cœur bat.', 'Il bat 100 000 fois par jour.', 'Sans jamais prendre de vacances.']} ecart={1.8} />],
	// un mème : la réaction en gros
	[40, 44, () => <MemeReaction haut="Quand tu montes les escaliers en courant" bas="Et qu'il reste un étage" humeur="ko" tenue={MOI} basDebut={1.6} />],
	// la chute : barrer, cocher, et les deux amis qui sautent de joie
	[44, 50, () => (
		<PlanBh titre={'Pourquoi ton cœur\nbat plus vite ?'} surligne="plus vite">
			<Arrive de="bas" a={0} fin={1.75} x={540} y={540}><NoteBh x={540} y={540} texte="il est fatigué" debut={0.1} taille={86} align="middle" /><BarreBh x={245} y={460} w={590} h={105} debut={0.9} /></Arrive>
			<NoteBh x={480} y={540} texte="il t'aide à courir" debut={1.8} taille={86} align="middle" couleur="#2f9e44" />
			<CocheBh x={925} y={510} debut={2.4} s={1.1} />
			<Coeur x={775} y={1120} s={1.75} vite={2} saute />
			<Bonhomme x={325} y={1335} s={1.3} pose={[[0, 'pense'], [1.8, 'bras_leves'], [2.6, 'saute']]} humeur={[[0, 'perdu'], [1.8, 'content'], [2.6, 'rire']]} tenue={MOI} />
		</PlanBh>
	)],
];
