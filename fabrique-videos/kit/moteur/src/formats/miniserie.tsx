// La mini-série (style `miniserie`) : une histoire en épisodes d'environ une minute, des personnages qui reviennent (même
// dessin, même voix d'un épisode à l'autre), et chaque épisode coupe net sur un suspense (« À suivre… Épisode 2 »).
// Fiction assumée, personnages inventés : chacun vient de la bible de la série (rangée par Clap) ; le présentateur
// du client n'y entre jamais.
// Les temps donnés aux composants sont ceux du plan (0 = début du plan), sauf les `repliques` de `episode()` (temps de la vidéo).
// Zones (1080 × 1920) : générique et heure 90-430, image 0-1920, sous-titres 1350-1510 (laisse cette bande libre de texte).
import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Freeze, useCurrentFrame, Easing} from 'remotion';
import {dessinerPersonnage, anglesPose, estGeste, etatGeste, GesteQuotidien} from '../personnage/dessin';
import {BALOO, BRICOLAGE, CALADEA, FPS_A, useTA, useTempsVideo, usePolicesA, val, Anime, etat, Suite, ressortA, entreA, boucheA, hasard, insec, MOTS_A, Mot, COUVERTURE_A, BAS_ST, tailleLigne} from './trait';
import {grouperMots} from '../groupes';
import {pousse} from '../mouvement';
import {Particules, borne, corps, doux, useArrivee, useTempsFilm} from '../vie';

export type PoseMs = 'repos' | 'parle' | 'montre' | 'explique' | 'bras_ouverts' | 'index' | 'pouce' | 'reflechit' | 'haussement' | GesteQuotidien;
export type ExpressionMs = 'neutre' | 'sourire' | 'content' | 'etonne' | 'rire' | 'serieux' | 'malicieux' | 'inquiet';
export type DecorMs = 'maison' | 'couloir' | 'cuisine' | 'chambre' | 'salon' | 'cave' | 'rue' | 'noir';
export type LumiereMs = 'jour' | 'matin' | 'soir' | 'nuit' | 'lampe';
export type CadreMs = 'pied' | 'genoux' | 'buste' | 'gros' | 'visage';

/** un personnage de la série, tel qu'il est rangé dans la bible : son nom affiché, sa couleur (étiquette des sous-titres), son dessin */
export type Fiche = {nom: string; couleur: string; config: Record<string, string>; voix?: string};
/** [début de la réplique (temps de la vidéo, d'après phrases.txt), qui la dit : une clé de `acteurs`, ou 'narration'] */
export type Replique = [number, string];

// ---------- l'épisode : la distribution et qui parle quand (appelé une fois, en haut de plans.tsx) ----------
let EP: {acteurs: Record<string, Fiche>; repliques: Replique[]; serie: string; numero: number} = {acteurs: {}, repliques: [], serie: '', numero: 1};
/** déclare la série, le numéro de l'épisode, les personnages (de la bible) et le début de chaque réplique */
export const episode = (e: {serie: string; numero: number; acteurs: Record<string, Fiche>; repliques: Replique[]}) => {
	EP = {...e, repliques: [...e.repliques].sort((a, b) => a[0] - b[0])};
};
/** qui parle au temps tv (temps de la vidéo) : la dernière réplique commencée */
export const quiParle = (tv: number): string | null => {
	let q: string | null = null;
	for (const [s, k] of EP.repliques) { if (tv >= s - 0.06) q = k; else break; }
	return q;
};

// Freeze (la coupe nette) remet le temps à zéro pour ce qu'il fige : la scène figée lit le vrai temps de la vidéo ici
const FigeCtx = createContext<number | null>(null);
const useTv = () => { const fige = useContext(FigeCtx), tv = useTempsVideo(); return fige ?? tv; };

// ---------- les décors ----------
const LumCtx = createContext<LumiereMs>('jour');
const Plancher: React.FC<{y: number; c1: string; c2: string}> = ({y, c1, c2}) => (
	<g><rect x={0} y={y} width={1080} height={1920 - y} fill={c1} /><rect x={0} y={y} width={1080} height={12} fill={c2} />
		{Array.from({length: 9}).map((_, i) => <path key={i} d={`M ${540 + (i - 4) * 150} ${y + 12} L ${540 + (i - 4) * 420} 1920`} stroke={c2} strokeWidth={5} opacity={0.55} />)}
		{[0.18, 0.42, 0.72].map((k, i) => <path key={'h' + i} d={`M 0 ${y + (1920 - y) * k} H 1080`} stroke={c2} strokeWidth={4} opacity={0.35} />)}</g>
);
const Fenetre: React.FC<{x: number; y: number; w: number; h: number; t: number; nuit: boolean}> = ({x, y, w, h, t, nuit}) => (
	<g>
		<rect x={x - 14} y={y - 14} width={w + 28} height={h + 28} rx={8} fill="#f4ede1" stroke="#3a2c26" strokeWidth={6} />
		<rect x={x} y={y} width={w} height={h} fill={nuit ? '#1b2650' : '#a9dcff'} />
		{nuit ? <><circle cx={x + w * 0.68} cy={y + h * 0.3} r={w * 0.14} fill="#fff6d2" /><circle cx={x + w * 0.62} cy={y + h * 0.27} r={w * 0.13} fill="#1b2650" opacity={0.0} />
			{Array.from({length: 8}).map((_, i) => <circle key={i} cx={x + hasard(i + 3) * w} cy={y + hasard(i + 11) * h * 0.8} r={3} fill="#fff" opacity={0.4 + 0.5 * Math.abs(Math.sin(t * 1.7 + i))} />)}</>
			: <><circle cx={x + w * 0.75} cy={y + h * 0.28} r={w * 0.13} fill="#fff3a8" /><ellipse cx={x + w * 0.3 + Math.sin(t * 0.3) * 12} cy={y + h * 0.35} rx={w * 0.2} ry={h * 0.07} fill="#fff" /></>}
		<path d={`M ${x + w / 2} ${y} V ${y + h} M ${x} ${y + h / 2} H ${x + w}`} stroke="#f4ede1" strokeWidth={12} />
		<path d={`M ${x - 40} ${y - 30} Q ${x - 10} ${y + h / 2} ${x - 46} ${y + h + 40} L ${x - 70} ${y + h + 40} L ${x - 70} ${y - 30} Z M ${x + w + 40} ${y - 30} Q ${x + w + 10} ${y + h / 2} ${x + w + 46} ${y + h + 40} L ${x + w + 70} ${y + h + 40} L ${x + w + 70} ${y - 30} Z`} fill="#b8423f" stroke="#3a2c26" strokeWidth={5} />
	</g>
);
/** une porte (avec une plaque `texte`) qui peut trembler (`tremble` : 0 à 1, coups frappés de l'autre côté) */
export const Porte: React.FC<{x: number; y: number; w?: number; h?: number; texte?: string; tremble?: number; couleur?: string; t?: number; ouverte?: number; cle?: number}> = ({x, y, w = 360, h = 820, texte, tremble = 0, couleur = '#7a4a2e', t = 0, ouverte = 0, cle}) => {
	const dx = tremble ? Math.sin(t * 90) * 7 * tremble : 0;
	return <g>
		<rect x={x - 24} y={y - 24} width={w + 48} height={h + 24} fill="#efe6d6" stroke="#3a2c26" strokeWidth={6} />
		<rect x={x} y={y} width={w} height={h} fill="#0d0a10" />
		<g transform={`translate(${dx} 0) translate(${x} 0) scale(${1 - ouverte * 0.75} 1) translate(${-x} 0)`}>
			<rect x={x} y={y} width={w} height={h} fill={couleur} stroke="#2a1a14" strokeWidth={7} />
			<rect x={x + 38} y={y + 40} width={w - 76} height={h * 0.38} rx={8} fill="none" stroke="#2a1a14" strokeWidth={6} opacity={0.6} />
			<rect x={x + 38} y={y + h * 0.5} width={w - 76} height={h * 0.42} rx={8} fill="none" stroke="#2a1a14" strokeWidth={6} opacity={0.6} />
			<rect x={x} y={y} width={w * 0.5} height={h} fill="#fff" opacity={0.06} />
			<circle cx={x + w - 46} cy={y + h * 0.52} r={18} fill="#e0b64e" stroke="#2a1a14" strokeWidth={5} />
			<rect x={x + w - 56} y={y + h * 0.52 + 26} width={20} height={34} rx={6} fill="#2a1a14" />
			{cle !== undefined && <g transform={`rotate(${cle * 360} ${x + w - 46} ${y + h * 0.52 + 43})`}><circle cx={x + w - 46} cy={y + h * 0.52 + 43} r={7} fill="#c9a23a" /><rect x={x + w - 52} y={y + h * 0.52 + 43} width={12} height={46} rx={4} fill="#e0b64e" stroke="#2a1a14" strokeWidth={4} /><circle cx={x + w - 46} cy={y + h * 0.52 + 104} r={22} fill="#e0b64e" stroke="#2a1a14" strokeWidth={5} /><circle cx={x + w - 46} cy={y + h * 0.52 + 104} r={8} fill={couleur} /></g>}
			{texte && <g transform={`rotate(-3 ${x + w / 2} ${y + 130})`}><rect x={x + w / 2 - 120} y={y + 90} width={240} height={86} rx={10} fill="#f6efd9" stroke="#2a1a14" strokeWidth={6} />
				<text x={x + w / 2} y={y + 150} textAnchor="middle" fontFamily={BALOO} fontWeight={800} fontSize={58} fill="#2a1a14" letterSpacing={4}>{texte}</text></g>}
		</g>
	</g>;
};
/** un plateau de petit-déjeuner (bol, tasse, croissant), pour poser sur un meuble */
export const Plateau: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<ellipse cx={0} cy={30} rx={170} ry={26} fill="#000" opacity={0.15} />
		<rect x={-160} y={-6} width={320} height={34} rx={14} fill="#c98a4b" stroke="#3a2c26" strokeWidth={6} />
		<path d="M -110 -6 Q -110 -70 -50 -70 Q 10 -70 10 -6 Z" fill="#f6f2ea" stroke="#3a2c26" strokeWidth={6} /><path d="M -96 -40 H -4" stroke="#7fb6e8" strokeWidth={10} />
		<rect x={40} y={-60} width={64} height={56} rx={10} fill="#e8423f" stroke="#3a2c26" strokeWidth={6} /><path d="M 104 -48 q 26 4 0 30" fill="none" stroke="#3a2c26" strokeWidth={6} />
		<path d="M 120 -8 q 20 -40 50 -10 q -24 10 -50 10 z" fill="#e9a94a" stroke="#3a2c26" strokeWidth={5} />
		{[0, 1, 2].map((i) => <path key={i} d={`M ${56 + i * 14} -74 q 8 -16 0 -30`} fill="none" stroke="#fff" strokeWidth={5} opacity={0.6} />)}
	</g>
);

const Decor: React.FC<{decor: DecorMs; t: number; porte?: string; tremble?: number; plateaux?: number; ouverte?: number; cle?: number}> = ({decor, t, porte, tremble = 0, plateaux = 0, ouverte = 0, cle}) => {
	const L = useContext(LumCtx), nuit = L === 'nuit' || L === 'lampe' || L === 'soir';
	const svg = (c: React.ReactNode) => <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>{c}</svg>;
	switch (decor) {
		case 'maison': return svg(<>
			<defs><linearGradient id="msciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={nuit ? '#0b1030' : '#7cc6ff'} /><stop offset="1" stopColor={nuit ? '#33285e' : '#dff3ff'} /></linearGradient></defs>
			<rect width={1080} height={1920} fill="url(#msciel)" />
			{nuit && Array.from({length: 40}).map((_, i) => <circle key={i} cx={hasard(i) * 1080} cy={hasard(i + 40) * 900} r={1.5 + hasard(i + 7) * 3} fill="#fff" opacity={0.3 + 0.6 * Math.abs(Math.sin(t * 1.2 + i))} />)}
			<circle cx={860} cy={640} r={80} fill={nuit ? '#fff6d2' : '#fff3a8'} /><circle cx={860} cy={640} r={180} fill="#fff6d2" opacity={0.08} />
			<path d="M 0 1420 Q 260 1330 540 1390 T 1080 1360 V 1920 H 0 Z" fill={nuit ? '#22344a' : '#7cc46a'} />
			{[[90, 1380, 1.3], [990, 1350, 1.5]].map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><rect x={-14} y={-20} width={28} height={130} fill="#2a1a14" /><circle cx={0} cy={-90} r={110} fill={nuit ? '#182638' : '#4b9244'} /><circle cx={-60} cy={-40} r={70} fill={nuit ? '#142030' : '#4b9244'} /><circle cx={60} cy={-50} r={80} fill={nuit ? '#142030' : '#4b9244'} /></g>)}
			<path d="M 440 1920 Q 500 1700 540 1560 Q 580 1700 640 1920 Z" fill={nuit ? '#3a3448' : '#d9c29a'} opacity={0.9} />
			<g transform="translate(540 1150) scale(1.35)">
				<ellipse cx={0} cy={300} rx={420} ry={40} fill="#000" opacity={0.25} />
				<path d="M -340 -40 L 0 -370 L 340 -40 Z" fill={nuit ? '#4a3346' : '#b8423f'} stroke="#1a1018" strokeWidth={8} strokeLinejoin="round" />
				{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M ${-300 + i * 30} ${-40 - i * 64} H ${300 - i * 30}`} stroke="#1a1018" strokeWidth={4} opacity={0.35} />)}
				<rect x={150} y={-330} width={70} height={140} fill={nuit ? '#4a3346' : '#b8423f'} stroke="#1a1018" strokeWidth={8} />
				{nuit && [0, 1, 2].map((i) => <circle key={i} cx={185 + Math.sin(t * 0.8 + i) * 14} cy={-360 - ((t * 30 + i * 40) % 120)} r={16 + i * 6} fill="#c9c2d6" opacity={0.25 - ((t * 30 + i * 40) % 120) / 600} />)}
				<rect x={-290} y={-40} width={580} height={340} fill={nuit ? '#7a6478' : '#f1dfc0'} stroke="#1a1018" strokeWidth={8} />
				<rect x={-290} y={-40} width={580} height={340} fill="url(#mspierre)" opacity={0.0} />
				<rect x={-55} y={110} width={110} height={190} rx={8} fill="#5a3422" stroke="#1a1018" strokeWidth={6} /><circle cx={30} cy={210} r={7} fill="#e0b64e" />
				{[[-230, 10], [120, 10]].map(([x, y], i) => <g key={i}>
					{nuit && i === 0 && <ellipse cx={x + 55} cy={y + 55} rx={140} ry={120} fill="#ffcf6a" opacity={0.22 + 0.06 * Math.sin(t * 3)} />}
					<rect x={x} y={y} width={110} height={110} fill={nuit ? (i === 0 ? '#ffd76a' : '#2a3566') : '#a9dcff'} stroke="#1a1018" strokeWidth={6} />
					<path d={`M ${x + 55} ${y} V ${y + 110} M ${x} ${y + 55} H ${x + 110}`} stroke="#1a1018" strokeWidth={5} /></g>)}
				{/* le soupirail de la cave : une lueur qui vacille */}
				<ellipse cx={-155} cy={262} rx={90} ry={34} fill="#ffb347" opacity={nuit ? 0.25 + 0.2 * Math.abs(Math.sin(t * 5.3)) : 0} />
				<rect x={-210} y={240} width={110} height={44} rx={6} fill={nuit ? '#ffb347' : '#3a2c26'} opacity={nuit ? 0.65 + 0.3 * Math.abs(Math.sin(t * 5.3)) : 0.8} stroke="#1a1018" strokeWidth={5} />
				{[-185, -160, -135].map((x) => <path key={x} d={`M ${x} 240 V 284`} stroke="#1a1018" strokeWidth={5} />)}
			</g>
			<rect x={0} y={1700} width={1080} height={220} fill={nuit ? '#121c28' : '#4b9244'} />
		</>);
		case 'couloir': return svg(<>
			<rect width={1080} height={1920} fill="#d9c9a8" />
			{Array.from({length: 14}).map((_, i) => <g key={i}><rect x={i * 80} y={0} width={40} height={1180} fill="#cdb993" />{Array.from({length: 12}).map((_, j) => <circle key={j} cx={i * 80 + 60} cy={j * 100 + 50 + (i % 2) * 50} r={8} fill="#b8a27a" />)}</g>)}
			<rect x={0} y={1180} width={1080} height={420} fill="#8a5a3a" /><rect x={0} y={1180} width={1080} height={22} fill="#6b4228" />
			{Array.from({length: 7}).map((_, i) => <rect key={i} x={30 + i * 150} y={1240} width={120} height={300} rx={6} fill="none" stroke="#6b4228" strokeWidth={5} />)}
			<g transform="translate(150 520)"><rect x={-90} y={-110} width={180} height={220} fill="#f6efd9" stroke="#6b4a2a" strokeWidth={14} /><circle cx={0} cy={-20} r={44} fill="#e8a37a" /><path d="M -60 90 Q 0 20 60 90" fill="#7a4fb0" /><circle cx={0} cy={-46} r={50} fill="#f2f2ee" opacity={0.9} /></g>
			<Porte x={600} y={760} w={360} h={840} texte={porte} tremble={tremble} t={t} ouverte={ouverte} cle={cle} />
			<rect x={70} y={1300} width={190} height={20} fill="#5a3a24" /><rect x={90} y={1320} width={16} height={280} fill="#5a3a24" /><rect x={224} y={1320} width={16} height={280} fill="#5a3a24" />
			<path d="M 120 1300 L 140 1180 L 190 1180 L 210 1300 Z" fill="#ffd96a" stroke="#3a2c26" strokeWidth={5} /><rect x={160} y={1120} width={10} height={60} fill="#3a2c26" />
			{nuit && <ellipse cx={165} cy={1240} rx={150} ry={110} fill="#ffd96a" opacity={L === 'lampe' ? 0 : 0.10} />}
			<Plancher y={1600} c1="#9a6a44" c2="#7a4e2e" />
		</>);
		case 'cuisine': return svg(<>
			<rect width={1080} height={1920} fill="#f6efe2" />
			{Array.from({length: 15}).map((_, i) => Array.from({length: 7}).map((_, j) => <rect key={i + '-' + j} x={j * 160 + (i % 2) * 80 - 80} y={700 + i * 50} width={150} height={44} rx={4} fill={(i + j) % 5 ? '#e6f1ee' : '#bfe0d6'} opacity={i < 11 ? 1 : 0} />))}
			<Fenetre x={360} y={220} w={360} h={360} t={t} nuit={nuit} />
			<rect x={0} y={1240} width={1080} height={700} fill="#4a7a8c" /><rect x={0} y={1220} width={1080} height={46} rx={6} fill="#d8c6a6" stroke="#3a2c26" strokeWidth={6} />
			{[0, 1, 2, 3].map((i) => <g key={i}><rect x={20 + i * 265} y={1300} width={245} height={380} rx={10} fill="#5a8ea2" stroke="#2c4a56" strokeWidth={6} /><rect x={120 + i * 265} y={1330} width={44} height={12} rx={6} fill="#e0b64e" /></g>)}
			{[[140, 640, '#e86f4a'], [240, 640, '#5ad1a0'], [880, 640, '#ffd23f']].map(([x, y, c], i) => <g key={i}><rect x={(x as number) - 36} y={(y as number) - 100} width={72} height={100} rx={16} fill={c as string} stroke="#3a2c26" strokeWidth={5} /><rect x={(x as number) - 24} y={(y as number) - 124} width={48} height={26} rx={6} fill="#3a2c26" /></g>)}
			<rect x={80} y={640} width={920} height={16} rx={6} fill="#a77a4a" />
			{Array.from({length: plateaux}).map((_, i) => <Plateau key={i} x={plateaux === 1 ? 400 : 250 + i * 330} y={1196} s={0.95} />)}
			<rect x={0} y={1680} width={1080} height={240} fill="#c9b08a" /><Plancher y={1690} c1="#d8c6a6" c2="#b9a27f" />
		</>);
		case 'chambre': return svg(<>
			<rect width={1080} height={1920} fill="#cfe0f0" />{Array.from({length: 12}).map((_, i) => <path key={i} d={`M ${i * 100} 0 V 1450`} stroke="#bcd2e8" strokeWidth={30} />)}
			<Fenetre x={140} y={330} w={320} h={380} t={t} nuit={nuit} />
			<g transform="translate(560 1080)"><rect x={0} y={60} width={500} height={320} rx={20} fill="#e8423f" stroke="#3a2c26" strokeWidth={7} /><rect x={0} y={0} width={500} height={100} rx={20} fill="#f6efe2" stroke="#3a2c26" strokeWidth={7} /><rect x={-20} y={-160} width={40} height={560} rx={10} fill="#8a5a3a" stroke="#3a2c26" strokeWidth={6} />
				{[0, 1, 2, 3].map((i) => <path key={i} d={`M ${60 + i * 110} 120 l 50 50 l -50 50`} stroke="#fff" strokeWidth={8} fill="none" opacity={0.35} />)}</g>
			<rect x={0} y={1450} width={1080} height={470} fill="#b98a5a" /><Plancher y={1460} c1="#c49a6a" c2="#9a6e44" />
		</>);
		case 'salon': return svg(<>
			<rect width={1080} height={1920} fill="#f0dfc8" />{Array.from({length: 14}).map((_, i) => <rect key={i} x={i * 80} y={0} width={36} height={1420} fill="#e7d2b6" />)}
			<g transform="translate(780 520)"><rect x={-130} y={-150} width={260} height={300} fill="#f6efd9" stroke="#6b4a2a" strokeWidth={14} /><path d="M -110 120 L -30 0 L 20 60 L 60 20 L 110 120 Z" fill="#5aa84f" /><circle cx={60} cy={-60} r={34} fill="#ffd23f" /></g>
			<g transform="translate(180 1060)"><path d="M -10 380 L 20 0 L 120 0 L 150 380 Z" fill="#b8423f" opacity={0} /><rect x={-40} y={-260} width={12} height={640} fill="#3a2c26" /><path d="M -110 -260 L 40 -260 L 0 -400 L -70 -400 Z" fill="#ffd96a" stroke="#3a2c26" strokeWidth={6} /></g>
			<g transform="translate(560 1250)"><rect x={-380} y={0} width={760} height={260} rx={40} fill="#5a7fb0" stroke="#2a3a56" strokeWidth={8} /><rect x={-420} y={-60} width={110} height={320} rx={40} fill="#4a6c9a" stroke="#2a3a56" strokeWidth={8} /><rect x={310} y={-60} width={110} height={320} rx={40} fill="#4a6c9a" stroke="#2a3a56" strokeWidth={8} /><rect x={-300} y={-120} width={600} height={150} rx={30} fill="#6a90c2" stroke="#2a3a56" strokeWidth={8} /></g>
			<rect x={0} y={1600} width={1080} height={320} fill="#b98a5a" /><Plancher y={1610} c1="#c49a6a" c2="#9a6e44" />
		</>);
		case 'cave': return svg(<>
			<rect width={1080} height={1920} fill="#2a2430" />
			{Array.from({length: 26}).map((_, i) => Array.from({length: 7}).map((_, j) => <rect key={i + '-' + j} x={j * 170 + (i % 2) * 85 - 85} y={i * 70} width={160} height={62} rx={14} fill={['#4a4250', '#3e3746', '#544a5c'][(i * 3 + j) % 3]} />))}
			{Array.from({length: 8}).map((_, i) => <g key={i}><rect x={120 + i * 60} y={1000 + i * 90} width={520 - i * 20} height={30} fill="#6b5a4a" stroke="#1a1418" strokeWidth={5} /><rect x={120 + i * 60} y={1030 + i * 90} width={520 - i * 20} height={60} fill="#4a3e34" /></g>)}
			{[[820, 760], [900, 760], [980, 760]].map(([x, y], i) => <g key={i}><rect x={x - 26} y={y} width={52} height={150} rx={20} fill="#2f5a3a" stroke="#1a1418" strokeWidth={5} /><rect x={x - 10} y={y - 40} width={20} height={44} fill="#2f5a3a" stroke="#1a1418" strokeWidth={4} /></g>)}
			<rect x={760} y={910} width={300} height={20} fill="#6b4a2a" /><rect x={0} y={1720} width={1080} height={200} fill="#1e1a22" />
		</>);
		case 'rue': return svg(<>
			<rect width={1080} height={1920} fill={nuit ? '#1a1f3a' : '#9fd3ff'} />
			{[[0, 300, 360, '#c98a6a'], [360, 200, 380, '#e2c08d'], [740, 340, 340, '#9a8ab0']].map(([x, y, w, c], i) => <g key={i}><rect x={x as number} y={y as number} width={w as number} height={1500 - (y as number)} fill={c as string} stroke="#2a1a14" strokeWidth={6} />{Array.from({length: 4}).map((_, j) => <rect key={j} x={(x as number) + 50 + (j % 2) * ((w as number) / 2 - 20)} y={(y as number) + 80 + Math.floor(j / 2) * 220} width={110} height={150} fill={nuit ? (hasard(i * 7 + j) > 0.5 ? '#ffd76a' : '#1b2650') : '#cde9ff'} stroke="#2a1a14" strokeWidth={5} />)}</g>)}
			<rect x={0} y={1500} width={1080} height={420} fill="#5d5a64" /><rect x={0} y={1500} width={1080} height={40} fill="#8a8792" />
			{[0, 1, 2, 3].map((i) => <rect key={i} x={60 + i * 280} y={1720} width={160} height={20} fill="#f4f1ea" opacity={0.8} />)}
		</>);
		default: return svg(<rect width={1080} height={1920} fill="#07070c" />);
	}
};

/**
 * La lumière de la scène. Sur le décor (`fond`) : nuit bleutée et sombre, matin doré, soir violet. Sur toute l'image : une
 * teinte légère qui garde les personnages lisibles, ou la lampe torche (`lampe`, en coordonnées de l'écran) qui plonge tout
 * dans le noir sauf son rond de lumière.
 */
const Lumiere: React.FC<{lumiere: LumiereMs; lampe?: [number, number]; t: number; fond?: boolean}> = ({lumiere, lampe, t, fond}) => {
	if (lumiere === 'jour') return null;
	if (fond) {
		const c = {matin: 'rgba(255,190,110,.20)', soir: 'rgba(110,60,150,.40)', nuit: 'rgba(12,20,70,.66)', lampe: 'rgba(12,20,70,.5)'}[lumiere];
		return <>
			<AbsoluteFill style={{background: c, mixBlendMode: lumiere === 'matin' ? 'soft-light' : 'multiply'}} />
			{lumiere === 'nuit' && <AbsoluteFill style={{background: 'radial-gradient(ellipse at 80% 10%, rgba(150,180,255,.30), rgba(0,0,0,0) 55%)', mixBlendMode: 'screen'}} />}
			{lumiere === 'matin' && <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 15%, rgba(255,236,180,.45), rgba(0,0,0,0) 60%)', mixBlendMode: 'screen'}} />}
		</>;
	}
	const [lx, ly] = lampe || [540, 900];
	const tr = lumiere === 'lampe' ? Math.sin(t * 13) * 6 + Math.sin(t * 7.3) * 5 : 0;
	if (lumiere === 'lampe') return <>
		<AbsoluteFill style={{background: `radial-gradient(circle at ${lx + tr}px ${ly}px, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 170px, rgba(3,4,14,.93) 560px)`}} />
		<AbsoluteFill style={{background: `radial-gradient(circle at ${lx + tr}px ${ly}px, rgba(255,214,140,.38) 0px, rgba(255,214,140,0) 380px)`, mixBlendMode: 'screen'}} />
	</>;
	const c = {matin: 'rgba(255,200,130,.10)', soir: 'rgba(120,70,150,.16)', nuit: 'rgba(40,60,150,.26)'}[lumiere];
	return <AbsoluteFill style={{background: c, mixBlendMode: lumiere === 'matin' ? 'soft-light' : 'multiply'}} />;
};

// ---------- un personnage de la série ----------
const lisse = (f: (t: number) => number, t: number) => (f(t) + f(t - 1 / 30) * 0.6 + f(t - 2 / 30) * 0.3) / 1.9;
// la place du personnage selon le cadre : largeur du dessin (600 × 1000) et hauteur de son bord haut, pour un écran 1080 × 1920
const CADRES: Record<CadreMs, {w: number; y: number}> = {
	// 3.33 : dans les gros plans, la bouche reste au-dessus des sous-titres (y = 1350) : on la voit parler
	pied: {w: 640, y: 630}, genoux: {w: 980, y: 330}, buste: {w: 1400, y: 180}, gros: {w: 1900, y: -90}, visage: {w: 2700, y: -600},
};
/**
 * Un personnage de la série (sa fiche est dans `episode({acteurs})`). Sa bouche suit la voix **seulement quand c'est sa
 * réplique** (d'après `repliques`) ; il cligne des yeux, respire, change de pose et d'expression.
 * `cadre` : pied (en pied), genoux, buste, gros (gros plan), visage (très gros plan). `x` = le centre du personnage.
 * `regard` : -1 (il regarde à gauche) à 1 (à droite). `entre` : il entre dans le cadre par ce côté au début du plan.
 */
export const Acteur: React.FC<{qui: string; cadre?: CadreMs; x?: number; decale?: number; pose?: Suite<PoseMs>; expression?: Suite<ExpressionMs>; regard?: Anime; regardY?: number; entre?: 'gauche' | 'droite'; muet?: boolean; ombre?: number}> = ({qui, cadre = 'buste', x = 540, decale = 0, pose = 'repos', expression = 'neutre', regard = 0, regardY = 0, entre, muet, ombre = 0}) => {
	const t = useTA(), tv = useTv();
	const f = EP.acteurs[qui];
	if (!f) return null;
	const [p1, p0, d] = etat<PoseMs>(pose, t, 'repos');
	const k = entreA(t, d, d + 0.38, 0, 1, Easing.inOut(Easing.cubic));
	const rg = val(regard, t, 0, 0.3), cote = rg >= 0 ? 1 : -1;
	// une pose de parole ou un geste du quotidien (cuisiner, lire, conduire…) : les bras passent de l'un à l'autre en douceur
	const brasDe = (p: string) => estGeste(p) ? etatGeste(f.config, p, tv + qui.length).bras : anglesPose(p, cote, tv);
	const a0 = brasDe(p0), a1 = brasDe(p1);
	const geste = estGeste(p1) ? p1 : estGeste(p0) ? p0 : undefined, gesteK = estGeste(p1) ? (estGeste(p0) ? 1 : k) : 1 - k;
	const mix = (u: any[], v: any[]) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, k < 0.5 ? u[2] : v[2]];
	const [ex, , de] = etat<ExpressionMs>(expression, t, 'neutre');
	const sienne = !muet && quiParle(tv) === qui;
	const bouche = sienne ? Math.min(1, lisse(boucheA, tv) * 0.95) : 0;
	const per = 2.9 + hasard(Math.floor(tv / 4.1) + qui.length) * 1.9, ph = (tv + qui.length * 0.7) % per;
	const yeux = ph < 0.07 ? 0.25 : ph < 0.14 ? 0.05 : ph < 0.2 ? 0.45 : 1;
	const svg = dessinerPersonnage(f.config, {bouche, yeux, expression: ex, regard: rg, regardY, cote, t: tv + qui.length, bras: {gauche: mix(a0.gauche, a1.gauche), droit: mix(a0.droit, a1.droit)}, id: 'ms' + qui, geste, gesteK});
	const C = CADRES[cadre];
	const glisse = entre ? (1 - entreA(t, 0, 0.55, 0, 1, Easing.out(Easing.cubic))) * (entre === 'gauche' ? -900 : 900) : 0;
	return <svg viewBox="0 0 600 1000" width={C.w} height={C.w * 1000 / 600} style={{position: 'absolute', left: x - C.w / 2 + glisse, top: C.y + decale, overflow: 'visible', transform: corps(tv, bouche, de > 0.05 ? t - de : 9, qui.length), transformOrigin: '50% 80%', filter: ombre ? `brightness(${1 - ombre * 0.6})` : undefined}} dangerouslySetInnerHTML={{__html: svg}} />;
};

// ---------- la scène : décor, lumière, caméra ----------
/**
 * Un plan de la série. `decor` + `lumiere` font le lieu et l'heure ; `camera` = le zoom (1 à 1.6, ou des clés) vers
 * `vise` [x, y] ; `bouge` = la caméra à l'épaule (0 à 1). Les enfants (des `Acteur`, des dessins SVG) se posent dessus.
 * `porte` = le texte de la plaque de la porte (couloir), `tremble` = la porte qui tremble (clés 0 à 1), `ouverte` = la porte
 * entrouverte (0 à 1), `cle` = une clé dans la serrure qui tourne (nombre de tours, clés), `plateaux` = plateaux sur le comptoir (cuisine).
 * `flou` = le décor flou derrière les personnages (gros plans). `sousTitres` est vrai par défaut.
 */
export const Scene: React.FC<{decor: DecorMs; lumiere?: LumiereMs; lampe?: [number, number]; camera?: Anime; vise?: [number, number]; bouge?: number; porte?: string; tremble?: Anime; ouverte?: Anime; cle?: Anime; plateaux?: number; flou?: number; sousTitres?: boolean; children?: React.ReactNode}> = ({decor, lumiere = 'jour', lampe, camera, vise = [540, 960], bouge = 0.4, porte, tremble, ouverte, cle, plateaux, flou = 0, sousTitres = true, children}) => {
	usePolicesA();
	const t = useTA();
	// 3.34 : filmé comme une série. Chaque plan se pose, la caméra avance vers le visage, le décor (plus loin) bouge moins et se floute en gros
	// plan ; la nuit, les phares d'une voiture balaient la pièce ; le jour, la poussière danse dans la lumière
	const film = useTempsFilm(), arr = useArrivee(0.45), z = val(camera, t, 1, 0.5) * (1 + pousse(t, 0.02, 0.09)) * (1 + 0.055 * (1 - arr.k)), zd = 1 + (z - 1) * 0.8, net = Math.max(flou, borne((z - 1.28) / 0.4) * 5);
	const ax = Math.sin(film * 0.9) * 9 * bouge + Math.sin(film * 2.3) * 3 * bouge, ay = Math.cos(film * 0.7) * 8 * bouge, phare = ((film + 5.2) % 8.5) / 1.7, dedans = lumiere === 'nuit' && !['maison', 'rue', 'noir', 'cave'].includes(decor);
	return (
		<LumCtx.Provider value={lumiere}>
			<AbsoluteFill style={{background: '#07070c', overflow: 'hidden'}}>
				<div style={{position: 'absolute', inset: 0, transform: `translate(${(ax * 0.6).toFixed(2)}px, ${(ay * 0.6).toFixed(2)}px) scale(${zd.toFixed(5)})`, transformOrigin: `${vise[0]}px ${vise[1]}px`}}>
					<div style={{position: 'absolute', inset: 0, filter: net > 0.4 ? `blur(${net.toFixed(1)}px)` : undefined}}><Decor decor={decor} t={t} porte={porte} tremble={val(tremble, t, 0, 0.05)} plateaux={plateaux} ouverte={val(ouverte, t, 0, 0.5)} cle={cle === undefined ? undefined : val(cle, t, 0, 0.35)} />{decor !== 'maison' && decor !== 'rue' && <Lumiere lumiere={lumiere} t={t} fond />}</div>
					{dedans && phare < 1 && <AbsoluteFill style={{mixBlendMode: 'screen', opacity: 0.5 * Math.sin(Math.PI * phare), background: `linear-gradient(100deg, transparent ${(130 * doux(phare) - 48).toFixed(1)}%, rgba(255,236,190,.55) ${(130 * doux(phare) - 24).toFixed(1)}%, transparent ${(130 * doux(phare)).toFixed(1)}%)`}} />}
				</div>
				{(lumiere === 'jour' || lumiere === 'matin' || lumiere === 'lampe') && decor !== 'noir' && <Particules type="poussiere" t={film} nombre={14} couleur="#fff2cf" force={0.6} />}
				<div style={{position: 'absolute', inset: 0, transform: `translate(${ax.toFixed(2)}px, ${ay.toFixed(2)}px) scale(${z.toFixed(5)})`, transformOrigin: `${vise[0]}px ${vise[1]}px`}}>{children}</div>
				<Lumiere lumiere={lumiere} lampe={lampe} t={t} />
				<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.42) 100%)'}} />
				<Grain />
				{sousTitres && <SousTitresSerie />}
			</AbsoluteFill>
		</LumCtx.Provider>
	);
};
const Grain: React.FC = () => {
	const f = useCurrentFrame();
	return <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 0.06, mixBlendMode: 'overlay', pointerEvents: 'none'}}>
		<filter id={`grain${f % 4}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 4} /></filter>
		<rect width={1080} height={1920} filter={`url(#grain${f % 4})`} /></svg>;
};

// ---------- les sous-titres : la réplique en cours, avec le nom de celui qui parle ----------
// 3.33 : 4 mots au plus, sur une seule ligne (5 mots en faisaient deux, qui descendaient à y = 1700, sous la légende des applications)
const GROUPES_S: Mot[][] = grouperMots(MOTS_A, 'bas', 4);
/** les sous-titres de la série (posés par `Scene`) : groupe de mots en blanc, le mot dit en jaune, et l'étiquette du personnage */
export const SousTitresSerie: React.FC<{bas?: number}> = ({bas = BAS_ST}) => {
	const tv = useTempsVideo();
	if (useContext(FigeCtx) !== null) return null;   // rien ne s'écrit sur l'image figée
	if (COUVERTURE_A) return null;   // la couverture se fait sans sous-titres
	const i = GROUPES_S.findIndex((g, k) => tv >= g[0].s - 0.05 && tv < (GROUPES_S[k + 1] ? Math.min(GROUPES_S[k + 1][0].s - 0.05, g[g.length - 1].e + 0.6) : g[g.length - 1].e + 0.6));
	if (i < 0) return null;
	const g = GROUPES_S[i], qui = quiParle(g[0].s + 0.01), f = qui ? EP.acteurs[qui] : undefined;
	const k = entreA(tv, g[0].s - 0.05, g[0].s + 0.08, 0, 1);   // 3.33 : plein dès sa première image (jamais en fondu)
	const recit = !f, mots = g.map((m) => insec(m.w.replace(/[.,:;]$/, ''))), taille = tailleLigne(mots, recit ? CALADEA : BRICOLAGE, recit ? 'italic 700' : 800, recit ? 76 : 80, 0.28);
	return (
		<div data-sous-titres style={{position: 'absolute', left: 0, right: 0, bottom: 1920 - bas, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, pointerEvents: 'none', transform: `translateY(${(1 - k) * 8}px)`}}>
			{f && <span style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 34, letterSpacing: 2, lineHeight: 1.15, textTransform: 'uppercase', color: '#fff', background: f.couleur, padding: '6px 22px', borderRadius: 14, boxShadow: '0 6px 0 rgba(0,0,0,.35)'}}>{f.nom}</span>}
			<div style={{maxWidth: 850, textAlign: 'center', lineHeight: 1.08}}>
				{g.map((m, j) => { const dit = tv >= m.s - 0.04 && tv <= m.e + 0.05;
					return <span key={j} style={{display: 'inline-block', margin: '0 11px', fontFamily: recit ? CALADEA : BRICOLAGE, fontStyle: recit ? 'italic' : 'normal', fontWeight: 800, fontSize: taille, letterSpacing: recit ? 0 : -1, color: dit ? '#ffd43b' : '#fff',
						WebkitTextStroke: '11px #0a0a12', paintOrder: 'stroke fill', textShadow: '0 8px 26px rgba(0,0,0,.65)', transform: `scale(${dit ? 1.05 : 1})`} as React.CSSProperties}>{mots[j]}</span>; })}
			</div>
		</div>
	);
};

// ---------- le générique, l'heure, le rappel, la carte de suspense ----------
/** le générique court (3.17) : une petite pastille « NOM DE LA SÉRIE · ÉP. N » en haut à gauche, sous la zone des onglets de l'application (250 px du haut), là dès l'image 0, qui laisse
 *  toute la scène visible (avant 3.17, le nom en très grand prenait tout le haut de l'écran pendant les 3 premières secondes) */
export const Generique: React.FC<{fin?: number; couleur?: string}> = ({fin = 2.8, couleur = '#e8423f'}) => {
	const t = useTA();
	const sort = entreA(t, fin, fin + 0.35, 0, 1, Easing.in(Easing.cubic));
	if (sort >= 1) return null;
	const k = ressortA(t, 0.05, 220, 14);
	return (
		<div style={{position: 'absolute', left: 48, top: 250, display: 'flex', alignItems: 'center', gap: 0, transform: `translateX(${-sort * 120}px) scale(${0.85 + 0.15 * k})`, transformOrigin: '0 50%', opacity: 1 - sort, pointerEvents: 'none', boxShadow: '0 8px 24px rgba(0,0,0,.45)', borderRadius: 14, overflow: 'hidden'}}>
			<span style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: 40, color: '#fff7e6', background: 'rgba(10,8,6,.72)', padding: '8px 18px', maxWidth: 640, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{insec(EP.serie)}</span>
			<span style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 32, letterSpacing: 3, color: '#fff', background: couleur, padding: '13px 16px'}}>ÉP. {EP.numero}</span>
		</div>
	);
};
/** l'heure ou le lieu, tapé en haut à gauche comme dans une série (« 3 h 00 du matin », « Le lendemain ») */
export const Heure: React.FC<{texte: string; debut?: number; duree?: number}> = ({texte, debut = 0.1, duree = 2.4}) => {
	const t = useTA();
	if (t < debut || t > debut + duree + 0.3) return null;
	const n = Math.floor((t - debut) * 26), sort = entreA(t, debut + duree, debut + duree + 0.3, 1, 0);
	return <div style={{position: 'absolute', left: 60, top: 250, fontFamily: 'Inter, monospace', fontWeight: 800, fontSize: 46, color: '#fff', letterSpacing: 2, opacity: sort, textShadow: '0 4px 14px rgba(0,0,0,.8)', background: 'rgba(0,0,0,.35)', padding: '10px 20px', borderLeft: '8px solid #e8423f'}}>
		{insec(texte.slice(0, n))}<span style={{opacity: Math.floor(t * 3) % 2 ? 1 : 0}}>▍</span></div>;
};
/** le rappel de l'épisode précédent (épisode 2 et suivants), en début de vidéo, pendant que la narratrice le résume */
export const Precedemment: React.FC<{lignes: string[]; fin: number}> = ({lignes, fin}) => {
	const t = useTA();
	const sort = entreA(t, fin - 0.3, fin, 0, 1);
	if (sort >= 1) return null;
	return <AbsoluteFill style={{pointerEvents: 'none', opacity: 1 - sort}}>
		<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(10,8,20,.82), rgba(10,8,20,.35) 40%, rgba(10,8,20,0) 60%)'}} />
		<div style={{position: 'absolute', left: 70, right: 70, top: 250}}>
			<div style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 40, letterSpacing: 10, color: '#ffd43b'}}>PRÉCÉDEMMENT…</div>
			{lignes.map((l, i) => { const d = 0.3 + i * Math.max(0.6, (fin - 1) / Math.max(1, lignes.length)), k = ressortA(t, d, 200, 15); if (t < d) return null;
				return <div key={i} style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: 56, lineHeight: 1.1, color: '#fff', marginTop: 18, transform: `translateX(${(1 - k) * -60}px)`, opacity: Math.min(1, k * 1.4), textShadow: '0 4px 18px rgba(0,0,0,.8)'}}>— {insec(l)}</div>; })}
		</div>
	</AbsoluteFill>;
};
/**
 * La coupe nette au pire moment : à `a` (temps du plan), l'image se fige, devient sombre, et la carte « À SUIVRE… » tombe,
 * avec le numéro de l'épisode suivant et l'appel à revenir (`appel`). Les enfants = la scène qui sera figée.
 */
export const CoupeNette: React.FC<{a: number; appel?: string; children: React.ReactNode}> = ({a, appel = 'Abonne-toi : la suite arrive demain', children}) => {
	const t = useTA(), f = useCurrentFrame(), tv = useTempsVideo();
	const fige = t >= a;
	const k = entreA(t, a, a + 0.25, 0, 1), flash = t >= a && t < a + 2 / FPS_A;
	const kt = ressortA(t, a + 0.15, 260, 12), ka = ressortA(t, a + 0.7, 200, 14);
	return <AbsoluteFill>
		{fige ? <FigeCtx.Provider value={tv - t + a}><Freeze frame={Math.round(a * FPS_A)}>{children}</Freeze></FigeCtx.Provider> : children}
		{fige && <>
			<AbsoluteFill style={{background: `rgba(8,4,12,${0.62 * k})`}} />
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 50%, rgba(232,66,63,.0), rgba(232,66,63,.28))', opacity: k}} />
			{flash && <AbsoluteFill style={{background: '#fff'}} />}
			<div style={{position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
				<div style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: 150, color: '#fff7e6', transform: `scale(${t < a + 0.15 ? 0 : 0.6 + 0.4 * kt}) rotate(-4deg)`, textShadow: '0 10px 0 rgba(0,0,0,.5), 0 0 60px rgba(232,66,63,.6)', letterSpacing: -2}}>À suivre…</div>
				<div style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 56, letterSpacing: 8, color: '#fff', background: '#e8423f', padding: '10px 34px', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.4)', transform: `scale(${t < a + 0.7 ? 0 : ka})`}}>ÉPISODE {EP.numero + 1}</div>
				<div style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 46, color: '#fff', opacity: entreA(t, a + 1.1, a + 1.5, 0, 1), marginTop: 18, textShadow: '0 4px 16px rgba(0,0,0,.8)', textAlign: 'center', padding: '0 80px', lineHeight: 1.15}}>{insec(appel)}</div>
				<div style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: 52, color: '#fff7e6', opacity: 0.85 * entreA(t, a + 1.4, a + 1.8, 0, 1), marginTop: 40}}>{insec(EP.serie)}</div>
			</div>
			<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 10, background: '#e8423f', transformOrigin: 'left', transform: `scaleX(${Math.min(1, (f / FPS_A - a) / 2.5)})`}} />
		</>}
	</AbsoluteFill>;
};
