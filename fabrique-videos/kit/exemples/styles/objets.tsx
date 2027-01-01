// Exemple complet du style « objets » (les objets qui parlent) : une vraie vidéo de 38 s (voix gratuite Le râleur), plan par plan.
// Un objet du quotidien raconte sa propre vie, à la première personne, avec des faits vrais. Une vraie vidéo suit recettes/styles/objets.md.
// Le grille-pain, sa cuisine, son visage et ses gestes sont prêts dans l'atelier (`objet="grille_pain"`) ; seuls les souvenirs propres à cette histoire sont dessinés ici.
import React from 'react';
import {PlanObjet, SouvenirObjet, ChiffreObjet, TamponObjet, EmojisObjet, EtiquetteObjet, FumeeObjet, FeuObjet} from '../formats/objets';
import {useTA} from '../formats/trait';

// --- les souvenirs de la démo (600 × 440) : des formes pleines, sans contour ; le moteur leur donne leur relief et leur ombre ---
const CROUTE = 'M -58 72 V -28 Q -78 -34 -78 -62 Q -78 -98 -40 -98 H 40 Q 78 -98 78 -62 Q 78 -34 58 -28 V 72 Q 58 82 48 82 H -48 Q -58 82 -58 72 Z';
const MIE = 'M -45 66 V -36 Q -64 -42 -64 -62 Q -64 -85 -38 -85 H 38 Q 64 -85 64 -62 Q 64 -42 45 -36 V 66 Q 45 70 40 70 H -40 Q -45 70 -45 66 Z';
/** une tranche de pain, vue de face ; `cuit` : 0 = blanche, 1 = dorée, 2 = brûlée */
const Tranche: React.FC<{x: number; y: number; r?: number; s?: number; cuit?: 0 | 1 | 2}> = ({x, y, r = 0, s = 1, cuit = 0}) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} data-bloc="10">
	<path d={CROUTE} fill={['#c98a48', '#a9652c', '#2c1a12'][cuit]} /><path d={MIE} fill={['#f8e2b4', '#e0a95c', '#45291b'][cuit]} data-argile="fin" />
</g>;
/** la fourchette à griller, tendue vers le feu de la cheminée */
const FourchetteFeu: React.FC = () => <g>
	<g data-bloc=""><rect width={600} height={440} fill="#6b4334" />
	{[0, 1, 2, 3, 4, 5, 6].map((r) => [-1, 0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={c * 152 + (r % 2 ? 76 : 0) + 4} y={r * 54 + 4} width={144} height={46} rx={7} fill={(r * 3 + c * 5) % 4 ? '#96604a' : '#a86d53'} />))}
	<rect x={-10} y={382} width={620} height={70} rx={10} fill="#4e2f24" /></g>
	<FeuObjet x={214} y={398} s={1.24} />
	<path d="M 640 60 L 446 164" stroke="#9aa6b2" strokeWidth={30} strokeLinecap="round" />
	<path d="M 470 151 L 392 193" stroke="#b9bec6" strokeWidth={13} strokeLinecap="round" />
	<path d="M 402 158 Q 372 176 398 222 M 402 158 L 330 186 M 398 222 L 336 262" stroke="#b9bec6" strokeWidth={11} strokeLinecap="round" fill="none" />
	<Tranche x={322} y={226} r={-24} s={0.92} cuit={1} />
</g>;
/** le premier grille-pain électrique : des fils nus qui rougissent, et une tranche grillée d'un seul côté */
const PremierGrillePain: React.FC = () => { const t = useTA(), vif = Math.sin(t * 5) > 0 ? '#ff7a2e' : '#ff5a1f';
	return <g>
		<rect width={600} height={440} fill="#d9c093" /><rect x={-10} y={352} width={620} height={100} fill="#c3ccd3" />
		<rect x={96} y={336} width={408} height={44} rx={14} fill="#33414f" />
		<path d="M 178 336 V 116 Q 178 96 198 96 H 372 Q 392 96 392 116 V 336" stroke="#c3c8cf" strokeWidth={17} strokeLinecap="round" fill="none" />
		{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M ${213 + i * 36} 118 V 326`} stroke={vif} strokeWidth={9} strokeLinecap="round" />)}
		<Tranche x={452} y={246} r={7} s={1.12} cuit={2} />
		<circle cx={126} cy={320} r={19} fill="#d8a63c" /><path d="M 116 330 Q 60 352 26 324 Q 4 304 -20 316" stroke="#3a2a22" strokeWidth={11} strokeLinecap="round" fill="none" />
	</g>; };
/** l'usine du Minnesota, et ce que sert sa cantine */
const Usine: React.FC = () => { const t = useTA(), fumee = (x: number, y: number, i: number, c: string) => { const p = (t * 0.32 + i / 3) % 1; return <circle key={`${x}${i}`} r={27} fill={c} transform={`translate(${x + p * 74 + 8 * Math.sin(i * 2)} ${y - p * 96})`} opacity={Math.min(1, p * 6) * (1 - p)} />; };
	return <g>
		<rect width={600} height={440} fill="#ead8b2" />
		{[0, 1, 2].map((i) => fumee(256, 62, i, '#a79c90'))}
		<g data-bloc="16">
			<path d="M 232 210 L 238 62 H 280 L 286 210 Z" fill="#a8503a" /><rect x={230} y={56} width={58} height={16} rx={6} fill="#86392a" />
			<path d="M 14 346 V 206 L 112 144 V 206 L 210 144 V 206 L 308 144 V 346 Z" fill="#c4654a" strokeLinejoin="round" />
			{[36, 134, 232].map((x) => <rect key={x} x={x} y={228} width={56} height={52} rx={6} fill="#ffe08a" />)}
			<rect x={132} y={296} width={60} height={50} rx={4} fill="#6d4130" />
		</g>
		<rect x={-10} y={344} width={620} height={110} rx={8} fill="#b9c6ce" />
		<ellipse cx={452} cy={364} rx={132} ry={32} fill="#fdf8ec" /><ellipse cx={452} cy={358} rx={92} ry={18} fill="#e8dfca" data-argile="fin" />
		<Tranche x={452} y={262} r={-8} s={1.02} cuit={2} />
		{[0, 1, 2].map((i) => fumee(430, 150, i, '#5e5552'))}
	</g>; };
/** le pain de mie, déjà tranché, sur son plateau */
const PainTranche: React.FC = () => <g>
	<rect width={600} height={440} fill="#efdcb6" /><rect x={-10} y={330} width={620} height={120} fill="#c3ccd3" />
	<rect x={44} y={318} width={512} height={46} rx={20} fill="#33414f" />
	{[0, 1, 2, 3, 4, 5].map((i) => <Tranche key={i} x={128 + i * 62} y={214 + (i === 5 ? 6 : 0)} r={i === 5 ? 9 : 0} s={1.34} />)}
</g>;
/** la fausse page Internet : du papier, pas du relief (`data-argile="plat"`) */
const PageWeb: React.FC = () => <g data-argile="plat">
	<rect width={600} height={440} fill="#ffffff" />
	<rect width={600} height={58} fill="#dfe4ec" />{['#ff6b5a', '#ffcf4a', '#5ad16a'].map((c, i) => <circle key={c} cx={32 + i * 32} cy={29} r={10} fill={c} />)}
	<rect x={134} y={14} width={436} height={30} rx={15} fill="#ffffff" />
	<text x={38} y={124} fontFamily="Caladea, Georgia, serif" fontWeight={700} fontSize={46} fill="#22242a">Le grille-pain électrique</text>
	<rect x={38} y={144} width={524} height={4} fill="#cfd4dc" />
	<rect x={38} y={172} width={156} height={200} rx={8} fill="#e8ebf0" /><text x={116} y={312} textAnchor="middle" fontSize={130} fill="#9aa2ae" fontFamily="Baloo2, sans-serif" fontWeight={800}>?</text>
	<text x={220} y={206} fontFamily="Instrument, sans-serif" fontWeight={700} fontSize={33} fill="#22242a">Inventeur :</text>
	<text x={220} y={252} fontFamily="Instrument, sans-serif" fontWeight={700} fontSize={33} fill="#1f5fd0">un Écossais ?</text>
	{[292, 324, 356].map((y) => <rect key={y} x={220} y={y} width={y === 356 ? 210 : 340} height={15} rx={7} fill="#e3e6ec" />)}
</g>;

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : les tartines brûlées fument, il est furieux
	[0, 2.8, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" action={1} variante="brule" humeur={[[0, 'colere'], [1.6, 'vexe']]} mouvement={[[0, 'tremble'], [1.5, 'repos']]} cadrage={[[0, 1], [1.6, 1.2]]} titre="Ton grille-pain a des choses à te dire" accent="à te dire" derriere={<FumeeObjet x={540} y={720} largeur={330} force={0.8} />} />
	)],
	// avant lui : le pain au bout d'une fourchette
	[2.8, 6.2, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" x={690} taille={0.8} humeur={[[0, 'neutre'], [2.3, 'malicieux']]} mouvement="penche" regard={[[0, 0], [0.4, -0.9]]}>
			<SouvenirObjet x={440} y={560} largeur={690} rot={-5} legende="Avant moi…" debut={0.15}><FourchetteFeu /></SouvenirObjet>
		</PlanObjet>
	)],
	// 1893 : il devient électrique
	[6.2, 9.8, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" humeur={[[0, 'content'], [2.6, 'rire']]} mouvement={[[0, 'repos'], [2.6, 'fier']]} regard={[[0, 0], [0.2, -0.3], [2.4, 0]]}>
			<ChiffreObjet valeur={1893} annee legende="en Angleterre" y={420} debut={0.1} />
			<EmojisObjet liste={[{e: '⚡', x: 126, y: 660, taille: 170, t: 2.6, rot: -12}, {e: '⚡', x: 960, y: 640, taille: 150, t: 2.75, rot: 10}]} />
		</PlanObjet>
	)],
	// un seul côté, il ne saute pas : ça brûle
	[9.8, 14.3, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" x={390} taille={0.8} humeur={[[0, 'vexe'], [1.7, 'colere'], [3.7, 'choc']]} mouvement={[[0, 'repos'], [1.7, 'tremble'], [2.5, 'repos']]} regard={[[0, 0.8], [1.7, 0]]} derriere={<FumeeObjet x={390} y={930} largeur={240} force={0.85} debut={3.4} />}>
			<SouvenirObjet x={640} y={560} largeur={690} rot={4} legende="Un côté à la fois" debut={0.1}><PremierGrillePain /></SouvenirObjet>
		</PlanObjet>
	)],
	// 1919 : le mécanicien et la cantine de son usine
	[14.3, 19.3, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.8} humeur={[[0, 'neutre'], [1.4, 'fatigue']]} mouvement={[[0, 'repos'], [1.4, 'penche']]} regard={[[0, 0], [0.3, -0.2]]}>
			<SouvenirObjet x={540} y={550} largeur={700} rot={-3} legende="1919 · Minnesota, États-Unis" debut={0.1}><Usine /></SouvenirObjet>
		</PlanObjet>
	)],
	// le ressort : les tartines sautent toutes seules
	[19.3, 22.4, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" action={[[0, 0], [2.05, 1]]} humeur={[[0, 'malicieux'], [2.1, 'rire']]} mouvement={[[0, 'repos'], [2.05, 'saute']]} geste={[[0, 'hanches'], [2, 'auto']]} regard={[[0, 0.45], [1.0, 0]]}>
			<EtiquetteObjet texte="le ressort" x={770} y={640} versX={892} versY={1046} debut={0.25} />
		</PlanObjet>
	)],
	// le plus fou : le pain de mie tranché arrive après lui
	[22.4, 26.4, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.82} humeur={[[0, 'choc'], [2.2, 'malicieux']]} mouvement={[[0, 'tremble'], [0.9, 'repos']]} cadrage={[[0, 1.75], [1.35, 1]]}>
			<SouvenirObjet x={540} y={560} largeur={680} rot={3} legende="1928 : enfin tranché !" debut={1.5}><PainTranche /></SouvenirObjet>
		</PlanObjet>
	)],
	// 35 ans à couper le pain à la main
	[26.4, 29.6, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.88} humeur={[[0, 'fatigue']]} mouvement="penche" regard={[[0, 0], [0.3, -0.3]]}>
			<ChiffreObjet valeur={35} apres=" ans" legende="à couper le pain à la main" y={430} debut={0.1} duree={0.45} />
			<EmojisObjet liste={[{e: '🔪', x: 150, y: 730, taille: 160, t: 1.5, rot: -20}, {e: '🍞', x: 925, y: 730, taille: 170, t: 1.65, rot: 8}]} />
		</PlanObjet>
	)],
	// 10 ans de fausse page Internet
	[29.6, 32.75, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.8} humeur={[[0, 'neutre'], [1.2, 'malicieux']]} mouvement="repos" regard={[[0, 0], [1.0, -0.2]]}>
			<SouvenirObjet x={540} y={560} largeur={680} rot={-3} legende="Pendant 10 ans…" sepia={false} debut={0.1}><PageWeb /></SouvenirObjet>
		</PlanObjet>
	)],
	// un canular d'étudiants
	[32.75, 34.3, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" taille={0.8} humeur="rire" mouvement="rebond">
			<SouvenirObjet x={540} y={560} largeur={680} rot={-3} legende="Pendant 10 ans…" sepia={false} debut={-1}><PageWeb /></SouvenirObjet>
			<TamponObjet texte="CANULAR !" y={560} debut={0.12} />
		</PlanObjet>
	)],
	// la chute qui boucle : le pain brûlé, le moindre de ses problèmes
	[34.3, 37.8, () => (
		<PlanObjet decor="cuisine" objet="grille_pain" action={1} variante="brule" humeur={[[0, 'fatigue'], [1.55, 'malicieux']]} mouvement={[[0, 'repos'], [1.55, 'penche']]} cadrage={[[0, 1], [1.5, 1.28]]} derriere={<FumeeObjet x={540} y={720} largeur={330} force={0.8} />} />
	)],
];
