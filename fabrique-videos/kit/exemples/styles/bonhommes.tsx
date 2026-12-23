// Exemple complet du style « bonhommes » : tout ce que le format sait faire, plan par plan (50 s).
// Une vraie vidéo suit recettes/styles/bonhommes.md : les plans sont calés sur phrases.txt, un seul personnage (même tenue
// sur toute la chaîne), un mème au plus. Ici, on montre un peu de tout. config.json : "sousTitres": "bas".
import React from 'react';
import {PlanBh, Bonhomme, BulleBh, NoteBh, OnomatopeeBh, EntoureBh, BarreBh, CocheBh, SouligneBh, PictoBh, CourbeBh, BarresBh, MemeDeuxCases, MemeCerveau, MemeReaction, useThemeBh} from '../formats';
import {Trace, Fleche, useTA} from '../formats/trait';

const MOI = {cheveux: 'meche' as const, couleur: '#e63946'};
const AMI = {cheveux: 'pics' as const, lunettes: true, couleur: '#2a9d8f'};

// Un dessin propre à une vidéo : un cœur avec un visage, qui bat (on l'écrit dans plans.tsx avec Trace).
const Coeur: React.FC<{x: number; y: number}> = ({x, y}) => {
	const t = useTA(), th = useThemeBh(), k = 1 + 0.08 * Math.max(0, Math.sin(t * 7));
	return (
		<g transform={`translate(${x} ${y}) scale(${k * 2.2}) translate(-100 -100)`}>
			<Trace d="M100 170 C 40 125 18 95 30 62 C 42 32 82 30 100 62 C 118 30 158 32 170 62 C 182 95 160 125 100 170 Z" remplir="#ff6b81" couleur={th.encre} filtre="crayon-bh" debut={-1} />
			<g stroke={th.encre} strokeWidth={4} strokeLinecap="round"><circle cx={80} cy={88} r={7} fill="#fff" /><circle cx={120} cy={88} r={7} fill="#fff" /><circle cx={81} cy={89} r={3} fill={th.encre} /><circle cx={121} cy={89} r={3} fill={th.encre} /><path d="M 88 110 Q 100 120 112 110" fill="none" /></g>
		</g>
	);
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : dès l'image 0, le titre, le cœur déjà dessiné (debut={-1}) et le bonhomme qui réagit ; une onomatopée claque
	[0, 5, () => (
		<PlanBh titre={'Pourquoi ton cœur\nbat plus vite ?'} surligne="plus vite" titreDebut={-1}>
			<Bonhomme x={330} y={1320} s={1.2} pose={[[0, 'choc'], [1.2, 'explique']]} humeur={[[0, 'peur'], [1.2, 'content']]} tenue={MOI} entree="aucune" />
			<Coeur x={790} y={720} />
			<OnomatopeeBh x={820} y={470} texte="BOUM" debut={-0.3} />
			<BulleBh x={500} y={980} w={500} texte="Ton cœur accélère tout seul !" debut={1.4} queue={[420, 960]} />
		</PlanBh>
	)],
	// un schéma qui se trace : flèches, étiquettes, entourer, souligner
	[5, 11, () => (
		<PlanBh fond="cahier" titre="Le schéma se dessine" surligne="schéma">
			<PictoBh nom="cerveau" x={300} y={600} s={1.1} debut={0.2} />
			<PictoBh nom="coeur" x={780} y={900} s={1} debut={1.2} />
			<Fleche de={[400, 680]} a={[700, 850]} debut={0.9} filtre="crayon-bh" />
			<NoteBh x={600} y={690} texte="un signal" debut={1.4} />
			<EntoureBh x={780} y={900} rx={150} ry={140} debut={2.4} />
			<SouligneBh x={600} y={710} w={220} debut={3} />
			<Bonhomme x={200} y={1330} s={0.75} pose="montre" baguette humeur="content" tenue={MOI} debut={0.1} />
		</PlanBh>
	)],
	// toutes les humeurs, sur l'ardoise
	[11, 17, () => (
		<PlanBh fond="ardoise" titre="12 humeurs" surligne="humeurs">
			{(['content', 'neutre', 'choc', 'triste', 'fache', 'malin', 'perdu', 'rire', 'blase', 'amoureux', 'ko', 'peur'] as const).map((h, i) => (
				<Bonhomme key={h} x={150 + (i % 4) * 260} y={620 + Math.floor(i / 4) * 330} s={0.55} pose="repos" humeur={h} parle={false} debut={i * 0.15} graine={i} ombre={false} />
			))}
		</PlanBh>
	)],
	// les poses et les tenues (un second personnage pour une conversation : parle à tour de rôle)
	[17, 23, () => (
		<PlanBh fond="kraft" titre="Deux bonhommes discutent" surligne="discutent">
			<Bonhomme x={260} y={1320} s={1} pose={[[0, 'explique'], [3, 'haussement']]} humeur={[[0, 'malin'], [3, 'perdu']]} tenue={MOI} parle={[[0, 2.8]]} />
			<Bonhomme x={820} y={1320} s={1} flip pose={[[0, 'bras_croises'], [3, 'montre']]} humeur={[[0, 'blase'], [3, 'rire']]} tenue={AMI} parle={[[3, 6]]} debut={0.3} entree="droite" />
			<BulleBh x={60} y={420} w={480} texte="Le cœur, c'est un muscle." debut={0.5} fin={2.8} queue={[260, 830]} />
			<BulleBh x={540} y={420} w={480} texte="Qui ne s'arrête jamais !" debut={3.1} queue={[820, 830]} />
		</PlanBh>
	)],
	// des données dessinées
	[23, 29, () => (
		<PlanBh fond="papier" titre="Ton cœur dans la journée" surligne="journée">
			<CourbeBh x={150} y={480} w={780} h={420} points={[0.3, 0.25, 0.5, 0.45, 0.9, 0.4, 0.35]} axeY="battements" axeX="heures" point="le sport !" />
			<BarresBh x={160} y={1000} w={760} h={300} valeurs={[{nom: 'repos', valeur: 70}, {nom: 'marche', valeur: 100}, {nom: 'course', valeur: 160}]} debut={2} />
		</PlanBh>
	)],
	// un mème : « ce que tu crois / la réalité »
	[29, 34, () => (
		<MemeDeuxCases tenue={MOI} revele={2}
			haut={{legende: 'Ce que tu crois', texte: 'Le cœur est à gauche.', humeur: 'content', pose: 'explique', picto: 'coeur'}}
			bas={{legende: 'La réalité', texte: 'Il est presque au milieu.', humeur: 'choc', pose: 'choc'}} />
	)],
	// un mème : le cerveau qui grandit
	[34, 40, () => <MemeCerveau niveaux={['Le cœur bat.', 'Il bat 100 000 fois par jour.', 'Sans jamais prendre de vacances.']} ecart={1.8} />],
	// un mème : la réaction en gros
	[40, 44, () => <MemeReaction haut="Quand tu montes les escaliers en courant" bas="Ton cœur :" humeur="ko" tenue={MOI} basDebut={1.6} />],
	// la chute : barrer, cocher, et le bonhomme qui saute de joie
	[44, 50, () => (
		<PlanBh titre={'Pourquoi ton cœur\nbat plus vite ?'} surligne="plus vite">
			<NoteBh x={540} y={620} texte="il est fatigué" debut={0.2} taille={60} align="middle" />
			<BarreBh x={340} y={560} w={400} h={90} debut={0.9} />
			<NoteBh x={540} y={860} texte="il t'aide à courir" debut={1.6} taille={60} align="middle" couleur="#2f9e44" />
			<CocheBh x={860} y={840} debut={2.4} />
			<Bonhomme x={540} y={1330} s={0.9} pose={[[0, 'bras_leves'], [3, 'saute']]} humeur={[[0, 'content'], [3, 'rire']]} tenue={MOI} debut={0} />
		</PlanBh>
	)],
];
