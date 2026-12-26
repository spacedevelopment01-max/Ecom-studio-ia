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

// Un dessin propre à une vidéo : un cœur qui a un visage et qui bat pour de vrai (« poum-poum », puis il se repose). Tes dessins prennent du volume tout seuls :
// `data-bloc` = ce qui est posé d'un seul morceau sur la feuille (son épaisseur), `data-argile="verre"` = ce qui brille, `data-argile="cordon"` = un bras, une jambe, un fil.
const Coeur: React.FC<{x: number; y: number; s?: number; vite?: number; inquiet?: boolean; saute?: boolean}> = ({x, y, s = 2.2, vite = 1.6, inquiet, saute}) => {
	const t = useTA(), th = useThemeBh(), u = (t * vite) % 1, coup = Math.exp(-(((u - 0.1) / 0.055) ** 2)) + 0.6 * Math.exp(-(((u - 0.32) / 0.06) ** 2));
	const h = saute ? Math.abs(Math.sin(t * 5 + 0.9)) : 0, k = 1 + 0.1 * coup, j = 26 - 12 * h, b = 34 + h * 14;
	return (
		<g transform={`translate(${x} ${y - h * 95}) scale(${s})`} strokeLinecap="round" strokeLinejoin="round" fill="none">
			{saute && <><path data-argile="cordon" d={`M-24 56L${-24 - j} 102M24 56L${24 + j} 102M-70-8L-106 ${-8 - b}M70-8L106 ${-8 - b}`} stroke={th.encre} strokeWidth={9} />
				{[[-28 - j, 104], [28 + j, 104], [-106, -10 - b], [106, -10 - b]].map(([X, Y], i) => <g key={i} data-bloc="8" transform={`translate(${X.toFixed(1)} ${Y.toFixed(1)})`}><ellipse rx={i < 2 ? 15 : 10.5} ry={i < 2 ? 9 : 10.5} fill={i < 2 ? '#c81f40' : '#ffeedb'} /></g>)}</>}
			<g transform={`scale(${k.toFixed(3)} ${(1 + 0.07 * coup).toFixed(3)}) translate(-100 -100)`}>
				<g data-bloc="26"><path d="M100 178C38 132 14 100 27 66C40 34 82 32 100 66C118 32 160 34 173 66C186 100 162 132 100 178Z" fill="#ff4a69" /></g>
				<path d="M47 66C52 52 63 47 74 51" stroke="#fff" strokeWidth={8} strokeOpacity={0.7} data-argile="plat" />
				{[78, 122].map((X) => <g key={X} data-bloc="5"><circle cx={X} cy={90} r={inquiet ? 14 : 12} fill="#fff" data-argile="verre" /><circle cx={X + 2} cy={91} r={6} fill="#1d1d1f" data-argile="plat" /></g>)}
				{inquiet ? <ellipse cx={101} cy={121} rx={8} ry={8 + 4 * coup} fill="#5e0f22" data-argile="plat" /> : <path d="M84 112Q101 133 118 112Z" fill="#5e0f22" stroke="#5e0f22" strokeWidth={4} data-argile="plat" />}
			</g>
		</g>
	);
};

// Un autre dessin à soi : la ligne du cœur, tracée par une vraie craie (`data-argile="craie"` : un trait de craie ; "encre" : un trait de feutre). La craie est à droite,
// le passé file vers la gauche ; `rythmes` = [[seconde, battements par seconde], …].
const Pouls: React.FC<{y: number; h?: number; rythmes: [number, number][]}> = ({y, h = 250, rythmes}) => {
	const t = useTA(), th = useThemeBh(), g = (u: number, m: number, l: number) => Math.exp(-(((u - m) / l) ** 2));
	const phase = (x: number) => rythmes.reduce((s, [a, r], i) => { const b = rythmes[i + 1]?.[0] ?? 1e9; return x <= a && i ? s : s + (Math.min(x, b) - (i ? a : Math.min(a, x))) * r; }, 0);
	const forme = (x: number) => { const p = phase(x), u = p - Math.floor(p); return 0.12 * g(u, 0.16, 0.04) - 0.16 * g(u, 0.29, 0.02) + g(u, 0.34, 0.022) - 0.3 * g(u, 0.39, 0.022) + 0.24 * g(u, 0.62, 0.06); };
	const P = Array.from({length: 120}).map((_, i) => { const x = 30 + i * 8.1; return `${x.toFixed(1)} ${(y - h * forme(t - (994 - x) / 430 + 9)).toFixed(1)}`; });
	return <g><path data-argile="craie" d={'M ' + P.join(' L ')} fill="none" stroke={th.accent} strokeWidth={13} strokeLinejoin="round" strokeLinecap="round" /><g data-bloc="20" transform={`translate(994 ${(y - h * forme(t + 9)).toFixed(1)}) rotate(24)`}><rect x={-15} y={-168} width={30} height={170} rx={9} fill={th.accent} /></g></g>;
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : dès l'image 0, le titre, le cœur qui bat déjà et le bonhomme qui réagit ; une onomatopée claque, puis il parle
	[0, 5, () => (
		<PlanBh titre={'Pourquoi ton cœur\nbat plus vite ?'} surligne="plus vite" titreDebut={-1}>
			<Coeur x={770} y={655} s={2.5} vite={2.1} inquiet />
			<Bonhomme x={300} y={1335} s={1.55} pose={[[0, 'choc'], [1.2, 'explique'], [3.4, 'tete_mains']]} humeur={[[0, 'peur'], [1.2, 'content'], [3.4, 'perdu']]} tenue={MOI} entree="aucune" />
			<OnomatopeeBh x={870} y={985} texte="BOUM" debut={-0.3} fin={1.2} taille={1.15} />
			<BulleBh x={456} y={925} w={520} taille={56} texte="Ton cœur accélère tout seul !" debut={1.4} queue={[398, 800]} />
		</PlanBh>
	)],
	// un schéma qui se trace : le signal part du cerveau et circule jusqu'au cœur, qui s'affole ; entourer, souligner
	[5, 11, () => (
		<PlanBh fond="cahier" titre="Un signal part" surligne="signal" titreTaille={104}>
			<PictoBh nom="cerveau" x={270} y={550} s={1.65} debut={0} />
			<Fleche de={[430, 640]} a={[700, 830]} debut={0.7} epaisseur={9} />
			<FluxBh de={[430, 640]} a={[690, 822]} debut={1.3} />
			<Arrive de="zoom" a={1.1} x={800} y={960}><Coeur x={800} y={960} s={1.75} vite={2.6} /></Arrive>
			<NoteBh x={600} y={560} texte="« Cours ! »" debut={1.5} taille={72} rot={5} />
			<SouligneBh x={606} y={600} w={330} debut={2.1} />
			<EntoureBh x={800} y={965} rx={205} ry={190} debut={2.9} />
			<Bonhomme x={235} y={1345} s={1.15} pose={[[0, 'montre'], [3.2, 'bras_leves']]} humeur={[[0, 'malin'], [3.2, 'choc']]} tenue={MOI} debut={0.1} entree="gauche" />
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
					<Arrive de="droite" a={a} fin={b} x={880} y={700}><NoteBh x={880} y={650} texte={mot} debut={a} taille={60} max={9} align="middle" /></Arrive>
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
			<NoteBh x={215} y={770} texte="le sport !" debut={1.5} taille={66} vers={[628, 652]} courbe={-0.25} couleur="#e63946" />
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
			<Arrive de="gauche" a={0} fin={1.7} x={540} y={540}><NoteBh x={540} y={540} texte="il est fatigué" debut={0.1} taille={86} align="middle" /><BarreBh x={245} y={460} w={590} h={105} debut={0.9} /></Arrive>
			<NoteBh x={480} y={540} texte="il t'aide à courir" debut={1.8} taille={86} align="middle" couleur="#2f9e44" />
			<CocheBh x={925} y={510} debut={2.4} s={1.1} />
			<Coeur x={775} y={1120} s={1.75} vite={2} saute />
			<Bonhomme x={325} y={1335} s={1.3} pose={[[0, 'pense'], [1.8, 'bras_leves'], [2.6, 'saute']]} humeur={[[0, 'perdu'], [1.8, 'content'], [2.6, 'rire']]} tenue={MOI} />
		</PlanBh>
	)],
];
