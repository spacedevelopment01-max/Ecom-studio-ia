// Exemple complet du style « objets » (les objets qui parlent) : une vraie vidéo de 38 s (voix gratuite Le râleur), plan par plan.
// Un objet du quotidien raconte sa propre vie, à la première personne, avec des faits vrais. Une vraie vidéo suit recettes/styles/objets.md.
// Les dessins propres à cette vidéo (fourchette au feu, premier grille-pain, usine…) sont dans le fichier : c'est ainsi qu'on illustre chaque souvenir.
import React from 'react';
import {PlanObjet, SouvenirObjet, ChiffreObjet, TamponObjet, EmojisObjet, EtiquetteObjet, FumeeObjet, FeuObjet} from '../formats/objets';
import {useTA} from '../formats/trait';

// --- dessins de la démo (dans le souvenir : 600 × 440) ---
const E = '#2a1d1a';
/** la fourchette à griller au-dessus du feu */
const FourchetteFeu: React.FC = () => <g>
	<FeuObjet x={300} y={410} s={1.15} />
	<path d="M 30 110 L 318 250" stroke="#6b6b6b" strokeWidth={13} strokeLinecap="round" />
	<rect x={6} y={92} width={70} height={30} rx={12} fill="#8a5a3a" transform="rotate(26 41 107)" />
	<path d="M 312 236 l 54 -14 M 316 252 l 58 4 M 312 266 l 50 22" stroke="#6b6b6b" strokeWidth={9} strokeLinecap="round" />
	<g transform="translate(410 250) rotate(18)"><rect x={-58} y={-68} width={116} height={126} rx={20} fill="#c9823e" stroke={E} strokeWidth={6} /><rect x={-44} y={-54} width={88} height={98} rx={14} fill="#f4cf86" /><rect x={-44} y={14} width={88} height={30} rx={8} fill="#3b2312" opacity={0.75} /></g>
</g>;
/** le premier grille-pain électrique : des fils qui rougissent, une tranche d'un seul côté */
const PremierGrillePain: React.FC = () => { const t = useTA(); const rouge = 0.6 + 0.4 * Math.sin(t * 5);
	return <g>
		<rect x={150} y={360} width={300} height={34} rx={8} fill="#7a5a3a" stroke={E} strokeWidth={6} />
		<rect x={190} y={150} width={220} height={210} rx={10} fill="none" stroke="#8a8f96" strokeWidth={10} />
		{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M ${205 + i * 38} 165 V 345`} stroke={`rgba(255,${80 + 60 * (1 - rouge)},40,${0.6 + 0.4 * rouge})`} strokeWidth={8} />)}
		<g transform="translate(470 250)"><rect x={-26} y={-90} width={52} height={180} rx={10} fill="#c9823e" stroke={E} strokeWidth={6} /><rect x={-16} y={-80} width={20} height={160} rx={6} fill="#3b2312" /><rect x={4} y={-80} width={12} height={160} rx={4} fill="#f4cf86" /></g>
	</g>; };
/** l'usine et la cantine du Minnesota */
const Usine: React.FC = () => { const t = useTA();
	return <g>
		<rect width={600} height={440} fill="#e9d7b4" />
		<path d="M 0 330 V 200 L 90 150 V 200 L 180 150 V 200 L 270 150 V 330 Z" fill="#8a6a52" stroke={E} strokeWidth={6} />
		<rect x={210} y={70} width={40} height={130} fill="#6b4a3a" stroke={E} strokeWidth={6} />
		{[0, 1, 2].map((i) => { const p = ((t * 0.4 + i / 3) % 1); return <circle key={i} cx={230 + p * 40} cy={60 - p * 60} r={18 + p * 22} fill="#9a9a9a" opacity={0.6 * (1 - p)} />; })}
		{[30, 120, 210].map((x) => <rect key={x} x={x} y={240} width={50} height={46} fill="#ffd77a" stroke={E} strokeWidth={5} />)}
		<rect x={0} y={330} width={600} height={110} fill="#b99a72" />
		<ellipse cx={440} cy={300} rx={130} ry={40} fill="#fff" stroke={E} strokeWidth={6} />
		<g transform="translate(440 270)"><rect x={-70} y={-40} width={140} height={60} rx={16} fill="#3b2312" stroke={E} strokeWidth={6} /><rect x={-56} y={-30} width={112} height={40} rx={10} fill="#22140a" /></g>
		{[0, 1].map((i) => { const p = ((t * 0.5 + i / 2) % 1); return <circle key={i} cx={420 + i * 40} cy={220 - p * 90} r={14 + p * 20} fill="#555" opacity={0.6 * (1 - p)} />; })}
	</g>; };
/** le pain de mie tranché */
const PainTranche: React.FC = () => <g>
	<rect width={600} height={440} fill="#f6e6c8" />
	{[0, 1, 2, 3, 4, 5, 6].map((i) => <g key={i} transform={`translate(${120 + i * 52} ${250 - i * 4}) rotate(${-6 + i * 0.5})`}>
		<path d="M -36 120 V -60 Q -56 -64 -56 -94 Q -56 -134 -16 -134 Q 0 -146 16 -134 Q 56 -134 56 -94 Q 56 -64 36 -60 V 120 Z" fill="#c9823e" stroke={E} strokeWidth={5} />
		<path d="M -26 112 V -60 Q -42 -66 -42 -92 Q -42 -120 -12 -120 Q 0 -130 12 -120 Q 42 -120 42 -92 Q 42 -66 26 -60 V 112 Z" fill="#f8deaa" />
	</g>)}
</g>;
/** la fausse page Internet */
const PageWeb: React.FC = () => <g>
	<rect width={600} height={440} fill="#fff" />
	<rect width={600} height={56} fill="#dfe3ea" /><circle cx={30} cy={28} r={10} fill="#ff6b5a" /><circle cx={60} cy={28} r={10} fill="#ffcf4a" /><circle cx={90} cy={28} r={10} fill="#5ad16a" />
	<rect x={130} y={14} width={440} height={28} rx={14} fill="#fff" />
	<text x={40} y={120} fontFamily="Caladea, Georgia, serif" fontWeight={700} fontSize={44} fill="#222">Le grille-pain électrique</text>
	<rect x={40} y={140} width={520} height={4} fill="#ccc" />
	<rect x={40} y={170} width={150} height={190} fill="#e6e6e6" stroke="#bbb" strokeWidth={4} /><text x={115} y={290} textAnchor="middle" fontSize={110} fill="#9a9a9a" fontFamily="Baloo2, sans-serif" fontWeight={800}>?</text>
	<text x={215} y={200} fontFamily="Instrument, sans-serif" fontWeight={700} fontSize={30} fill="#222">Inventeur :</text>
	<text x={215} y={244} fontFamily="Instrument, sans-serif" fontWeight={700} fontSize={30} fill="#1f5fd0">un Écossais ?</text>
	{[290, 320, 350].map((y) => <rect key={y} x={215} y={y} width={y === 350 ? 220 : 340} height={14} rx={7} fill="#e2e2e2" />)}
</g>;

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : les tartines brûlées fument, il est furieux
	[0, 2.8, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" action={1} variante="brule" humeur={[[0, 'colere'], [1.6, 'vexe']]} mouvement={[[0, 'tremble'], [1.5, 'repos']]} cadrage={[[0, 1], [1.6, 1.3]]} titre={'Ton grille-pain a\ndes choses à te dire'} accent="à te dire" derriere={<FumeeObjet x={540} y={900} force={1.1} />} />
	)],
	// avant lui : le pain au bout d'une fourchette
	[2.8, 6.2, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" x={790} taille={0.78} humeur={[[0, 'neutre'], [2.3, 'malicieux']]} mouvement="penche" regard={[[0, 0], [0.4, -0.9]]}>
			<SouvenirObjet x={330} y={700} largeur={560} rot={-5} legende="Avant moi…" debut={0.15}><FourchetteFeu /></SouvenirObjet>
		</PlanObjet>
	)],
	// 1893 : il devient électrique
	[6.2, 9.8, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" humeur={[[0, 'content'], [2.6, 'rire']]} mouvement={[[0, 'repos'], [2.6, 'fier']]} regard={[[0, 0], [0.2, -0.3], [2.4, 0]]}>
			<ChiffreObjet valeur={1893} annee legende="en Angleterre" y={420} debut={0.1} />
			<EmojisObjet liste={[{e: '⚡', x: 190, y: 980, taille: 170, t: 2.6, rot: -12}, {e: '⚡', x: 900, y: 930, taille: 150, t: 2.75, rot: 10}]} />
		</PlanObjet>
	)],
	// un seul côté, il ne saute pas : ça brûle
	[9.8, 14.3, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" x={790} taille={0.78} humeur={[[0, 'vexe'], [1.7, 'colere'], [3.7, 'choc']]} mouvement={[[0, 'repos'], [1.7, 'tremble'], [2.5, 'repos']]} regard={[[0, -0.8], [1.7, 0]]} derriere={<FumeeObjet x={790} y={1060} largeur={200} force={0.85} debut={3.6} />}>
			<SouvenirObjet x={330} y={700} largeur={560} rot={4} legende="Un côté à la fois" debut={0.1}><PremierGrillePain /></SouvenirObjet>
		</PlanObjet>
	)],
	// 1919 : le mécanicien et la cantine de son usine
	[14.3, 19.3, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.8} humeur={[[0, 'neutre'], [1.4, 'fatigue']]} mouvement={[[0, 'repos'], [1.4, 'penche']]} regard={[[0, 0], [0.3, -0.2]]}>
			<SouvenirObjet x={540} y={630} largeur={700} rot={-3} legende="1919 · Minnesota, États-Unis" debut={0.1}><Usine /></SouvenirObjet>
		</PlanObjet>
	)],
	// le ressort : les tartines sautent toutes seules
	[19.3, 22.4, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" action={[[0, 0], [2.05, 1]]} humeur={[[0, 'malicieux'], [2.1, 'rire']]} mouvement={[[0, 'repos'], [2.05, 'saute']]} regard={[[0, 0.6], [1.0, 0]]}>
			<EtiquetteObjet texte="le ressort" x={830} y={620} versX={826} versY={1205} debut={0.25} />
		</PlanObjet>
	)],
	// le plus fou : le pain de mie tranché arrive après lui
	[22.4, 26.4, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.82} humeur={[[0, 'choc'], [2.2, 'malicieux']]} mouvement={[[0, 'tremble'], [0.9, 'repos']]} cadrage={[[0, 1.75], [1.35, 1]]}>
			<SouvenirObjet x={540} y={640} largeur={660} rot={3} legende="1928 : enfin tranché !" debut={1.5}><PainTranche /></SouvenirObjet>
		</PlanObjet>
	)],
	// 35 ans à couper le pain à la main
	[26.4, 29.6, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.88} humeur={[[0, 'fatigue']]} mouvement="penche" regard={[[0, 0], [0.3, -0.3]]}>
			<ChiffreObjet valeur={35} apres=" ans" legende="à couper le pain à la main" y={430} debut={0.1} duree={0.45} />
			<EmojisObjet liste={[{e: '🔪', x: 170, y: 900, taille: 150, t: 1.5, rot: -20}, {e: '🍞', x: 910, y: 880, taille: 160, t: 1.65, rot: 8}]} />
		</PlanObjet>
	)],
	// 10 ans de fausse page Internet
	[29.6, 32.75, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.8} humeur={[[0, 'neutre'], [1.2, 'malicieux']]} mouvement="repos" regard={[[0, 0], [1.0, -0.2]]}>
			<SouvenirObjet x={540} y={640} largeur={660} rot={-3} legende="Pendant 10 ans…" sepia={false} debut={0.1}><PageWeb /></SouvenirObjet>
		</PlanObjet>
	)],
	// un canular d'étudiants
	[32.75, 34.3, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.8} humeur="rire" mouvement="rebond">
			<SouvenirObjet x={540} y={640} largeur={660} rot={-3} legende="Pendant 10 ans…" sepia={false} debut={-1}><PageWeb /></SouvenirObjet>
			<TamponObjet texte="CANULAR !" y={650} debut={0.12} />
		</PlanObjet>
	)],
	// la chute qui boucle : le pain brûlé, le moindre de ses problèmes
	[34.3, 37.8, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" action={1} variante="brule" humeur={[[0, 'fatigue'], [1.55, 'malicieux']]} mouvement={[[0, 'repos'], [1.55, 'penche']]} cadrage={[[0, 1], [1.5, 1.28]]} derriere={<FumeeObjet x={540} y={900} force={0.9} />} />
	)],
];
