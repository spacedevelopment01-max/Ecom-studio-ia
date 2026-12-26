// Les histoires qui font peur (style `peur`) : légendes et faits étranges vérifiés, ambiance sombre (brume, nuit, lune,
// lieu isolé), titre qui intrigue, sous-titres jaunes mot par mot (dessinés par le format : config "sousTitres": "aucun"),
// vent ou vagues en fond. Aucune personne n'est montrée : on montre les lieux, les traces, ce qui manque.
// Tout se place dans un <PlanPeur> ; les temps sont ceux du plan (0 = début du plan).
// Zones (1080 × 1920) : date 100, titre 160-340, mention 380, lieu 450-1330, sous-titres 1380-1510.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, staticFile} from 'remotion';
import {NIVEAU_AMBIANCE, REGLAGE_BRUITAGES, sousLaVoix} from '../niveau-sons';
import {CALADEA, INSTRUMENT, useTA, useTempsVideo, usePolicesA, val, Anime, ressortA, entreA, hasard, insec, SousTitresA} from './trait';
import {pousse} from '../mouvement';
import {doux, secousse, useArrivee} from '../vie';

const NUIT = '#070a12';
export type AmbiancePeur = 'brume' | 'orage' | 'neige' | 'lune_rouge' | 'foret' | 'pluie';

// ---------- les sous-titres jaunes, mot par mot ----------
/** les sous-titres du style « peur » : jaunes, gros, les mots arrivent un par un, le mot dit grossit */
export const SousTitresPeur: React.FC<{y?: number; couleur?: string}> = ({y = 1390, couleur = '#ffd400'}) => (
	<SousTitresA y={y} police="Inter, sans-serif" taille={84} couleur={couleur} actif={couleur} contour="#000" unParUn grossit={1.22} />
);

// ---------- l'ambiance ----------
/** un son de fond en boucle qui continue d'un plan à l'autre sans recommencer (il reprend là où la vidéo en est) */
const AmbianceBoucle: React.FC<{fichier: string; volume: number; decalage: number; longueur: number}> = ({fichier, volume, decalage, longueur}) => {
	const o = ((decalage % longueur) + longueur) % longueur, reste = Math.max(1, Math.round((longueur - o) * 30));
	// loin sous la voix, et encore plus bas quand elle parle (t = le temps depuis le début du plan)
	const niveau = (t: number) => Math.min(volume, 0.6) * NIVEAU_AMBIANCE * REGLAGE_BRUITAGES * sousLaVoix(decalage + t, 0.5);
	return (
		<>
			<Sequence from={0} durationInFrames={reste}><Audio src={staticFile(fichier)} volume={(f) => niveau(f / 30)} startFrom={Math.round(o * 30)} /></Sequence>
			<Sequence from={reste}><Audio src={staticFile(fichier)} volume={(f) => niveau((reste + f) / 30)} loop /></Sequence>
		</>
	);
};
/** une nappe de brume qui dérive (dégradés doux, sans flou coûteux) */
const Brume: React.FC<{y: number; force?: number; vitesse?: number; graine?: number; couleur?: string}> = ({y, force = 0.25, vitesse = 12, graine = 0, couleur = '150,170,200'}) => {
	const t = useTA();
	return (
		<>
			{Array.from({length: 7}).map((_, i) => {
				const w = 500 + hasard(i + graine) * 600, x = ((hasard(i * 3 + graine) * 1600 + t * vitesse * (0.6 + hasard(i + 7) * 0.8)) % 1900) - 500;
				return <div key={i} style={{position: 'absolute', left: x, top: y - 120 + (hasard(i + 11 + graine) - 0.5) * 160, width: w, height: 260, background: `radial-gradient(ellipse at center, rgba(${couleur},${force * (0.6 + 0.4 * hasard(i + 2))}) 0%, rgba(${couleur},0) 70%)`}} />;
			})}
		</>
	);
};
/** le grain de la pellicule, qui bouge à chaque image */
const Grain: React.FC<{force?: number}> = ({force = 0.1}) => {
	const t = useTA(), graine = Math.floor(t * 30) % 12;
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: force, mixBlendMode: 'overlay'}}>
			<filter id={`grain-${graine}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={graine} /><feColorMatrix type="saturate" values="0" /></filter>
			<rect width={1080} height={1920} filter={`url(#grain-${graine})`} />
		</svg>
	);
};
/** la lune, avec son halo et des nuages qui passent devant */
export const LunePeur: React.FC<{x?: number; y?: number; r?: number; rouge?: boolean; nuages?: boolean; voile?: Anime}> = ({x = 790, y = 560, r = 105, rouge, nuages = true, voile = 0}) => {
	const t = useTA(), v = val(voile, t, 0);
	const c1 = rouge ? '#ffb199' : '#f4f1e6', c2 = rouge ? '#a33a2a' : '#bdbfc6', halo = rouge ? '255,110,80' : '190,210,240';
	return (
		<g>
			<circle cx={x} cy={y} r={r * 5} fill={`url(#halo-peur)`} opacity={1 - v * 0.7} />
			<defs>
				<radialGradient id="halo-peur"><stop offset="0" stopColor={`rgb(${halo})`} stopOpacity={0.35} /><stop offset="1" stopColor={`rgb(${halo})`} stopOpacity={0} /></radialGradient>
				<radialGradient id="corps-lune-peur" cx="0.38" cy="0.38" r="0.7"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></radialGradient>
			</defs>
			<circle cx={x} cy={y} r={r} fill="url(#corps-lune-peur)" />
			<g fill={rouge ? '#7a2a1e' : '#9698a3'} opacity={0.35}><circle cx={x - r * 0.3} cy={y - r * 0.28} r={r * 0.17} /><circle cx={x + r * 0.28} cy={y + r * 0.38} r={r * 0.11} /><circle cx={x + r * 0.15} cy={y - r * 0.4} r={r * 0.08} /></g>
			{nuages && [0, 1, 2].map((i) => { const dx = ((t * (14 + i * 6) + i * 400) % 1500) - 600; return <ellipse key={i} cx={x + dx} cy={y + (i - 1) * r * 0.55} rx={r * (2.4 + i * 0.5)} ry={r * 0.5} fill="url(#nuage-peur)" opacity={0.9 - i * 0.2} />; })}
			<defs><radialGradient id="nuage-peur"><stop offset="0" stopColor="#1e2a3e" stopOpacity={0.95} /><stop offset="0.55" stopColor="#1e2a3e" stopOpacity={0.6} /><stop offset="1" stopColor="#1e2a3e" stopOpacity={0} /></radialGradient></defs>
			{v > 0 && <circle cx={x} cy={y} r={r * 1.05} fill="#1e2a3e" opacity={v * 0.85} />}
		</g>
	);
};

const CIELS: Record<AmbiancePeur, [string, string, string]> = {
	brume: ['#04060c', '#0b1426', '#1a2a40'], orage: ['#020308', '#0a0f1c', '#17202e'], neige: ['#0a0f1a', '#1a2436', '#3a4a62'],
	lune_rouge: ['#080306', '#1e0b10', '#3a1a1e'], foret: ['#020604', '#08140f', '#12261c'], pluie: ['#05070c', '#0e1622', '#1c2838'],
};
/**
 * Le plan d'une histoire qui fait peur. `titre` (le 2e morceau en italique avec `italique`), `date` (au-dessus du titre),
 * `mention` (« D'après la légende », « Fait vérifié »…), `lune` = {x, y, r, rouge?, voile?} ou false, `eclairs` = temps des
 * éclairs, `ambiance` = le son de fond ('vent' | 'vagues' | null) et son `volume`. Les enfants sont des éléments SVG.
 */
export const PlanPeur: React.FC<{ciel?: AmbiancePeur; titre?: string; italique?: string; titreDebut?: number; date?: string; mention?: string; mentionDebut?: number; lune?: false | {x?: number; y?: number; r?: number; rouge?: boolean; voile?: Anime}; zoom?: Anime; vers?: [number, number]; eclairs?: number[]; brume?: number; ambiance?: 'vent' | 'vagues' | null; volume?: number; sousTitres?: boolean; noir?: Anime; etoiles?: boolean; children?: React.ReactNode}> = ({ciel = 'brume', etoiles = true, titre, italique, titreDebut = -1, date, mention, mentionDebut = 0.3, lune = {}, zoom, vers = [540, 1000], eclairs = [], brume = 1, ambiance = 'vent', volume = 0.35, sousTitres = true, noir = 0, children}) => {
	usePolicesA();
	const t = useTA(), tv = useTempsVideo();
	const [c0, c1, c2] = CIELS[ciel];
	// 3.34 : on avance vraiment vers le lieu (le double d'avant), caméra à la main ; chaque plan sort du noir en se posant, un éclair fait trembler l'image
	const arr = useArrivee(1.1), z = val(zoom, t, 1, 1.2) * (1 + pousse(t, 0.034, 0.22)) * (1.14 - 0.14 * arr.k);
	const sway = {x: Math.sin(tv * 0.5) * 9 + Math.sin(tv * 1.7) * 3, y: Math.cos(tv * 0.37) * 7 + Math.sin(tv * 2.3) * 2}, tremble = eclairs.reduce((s, x) => s || secousse(t - x, 0.7), '');
	const ecl = eclairs.reduce((a, e) => Math.max(a, t >= e && t < e + 0.5 ? (1 - (t - e) / 0.5) * (Math.sin((t - e) * 60) > -0.3 ? 1 : 0.3) : 0), 0);
	const debutPlan = tv - t, longueur = 24;
	const kt = entreA(t, titreDebut, titreDebut + 1.2), km = entreA(t, mentionDebut, mentionDebut + 0.6);
	// la date se lit sur un téléphone : 44 au plus, plus petite seulement si elle est longue (elle tient sur une ligne de 940)
	const tailleDate = date ? Math.min(44, Math.floor(940 / (date.length * 0.78))) : 44;
	const nd = date ? Math.floor(entreA(t, titreDebut + 0.2, titreDebut + 0.2 + date.length * 0.05, 0, date.length + 1, Easing.linear)) : 0;
	return (
		<AbsoluteFill style={{background: c0, overflow: 'hidden', transform: tremble || undefined}}>
			{ambiance && <AmbianceBoucle fichier={`sons/${ambiance}.wav`} volume={volume} decalage={debutPlan} longueur={longueur} />}
			<AbsoluteFill style={{background: `linear-gradient(180deg, ${c0} 0%, ${c1} 45%, ${c2} 68%, ${c0} 100%)`}} />
			<svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
				<g transform={`translate(${vers[0] + sway.x} ${vers[1] + sway.y}) scale(${z}) translate(${-vers[0]} ${-vers[1]})`}>
					{etoiles && Array.from({length: ciel === 'foret' ? 60 : 180}).map((_, i) => <rect key={i} x={hasard(i) * 1080} y={hasard(i + 99) * 1000} width={2} height={2} fill="#dce6ff" opacity={hasard(i + 5) * 0.5 * (0.7 + 0.3 * Math.sin(t * 2 + i))} />)}
					{lune && <LunePeur {...lune} />}
					{children}
				</g>
			</svg>
			{brume > 0 && <><Brume y={1180} force={0.22 * brume} graine={1} /><Brume y={1260} force={0.28 * brume} vitesse={-9} graine={5} /><Brume y={950} force={0.1 * brume} vitesse={6} graine={9} /></>}
			{ciel === 'neige' && <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>{Array.from({length: 120}).map((_, i) => { const q = (t * (0.05 + hasard(i) * 0.06) + hasard(i + 3)) % 1; return <circle key={i} cx={(hasard(i + 8) * 1080 + Math.sin(t + i) * 30)} cy={q * 1920} r={2 + hasard(i + 1) * 4} fill="#fff" opacity={0.7} />; })}</svg>}
			{(ciel === 'pluie' || ciel === 'orage') && <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 0.35}}>{Array.from({length: 140}).map((_, i) => { const q = (t * 1.6 + hasard(i)) % 1; const x = hasard(i + 4) * 1200 - 60; return <path key={i} d={`M ${x} ${q * 2000 - 80} l -14 60`} stroke="#bcd0ff" strokeWidth={2} />; })}</svg>}
			{ecl > 0 && <AbsoluteFill style={{background: '#dfe8ff', opacity: ecl * 0.55, mixBlendMode: 'screen'}} />}
			<AbsoluteFill style={{background: `radial-gradient(${(1250 - 60 * Math.pow(Math.max(0, Math.sin(tv * 4.4)), 6)).toFixed(0)}px ${(1250 - 60 * Math.pow(Math.max(0, Math.sin(tv * 4.4)), 6)).toFixed(0)}px at 50% 47%, rgba(0,0,0,0) 40%, rgba(0,0,0,.8) 100%)`}} />
			{arr.k < 1 && <AbsoluteFill style={{background: '#000', opacity: 0.55 * (1 - doux(arr.f / 0.35))}} />}
			<Grain />
			{val(noir, t, 0) > 0 && <AbsoluteFill style={{background: '#000', opacity: val(noir, t, 0, 0.6)}} />}
			{date && <AbsoluteFill style={{alignItems: 'center', paddingTop: 190, pointerEvents: 'none'}}><div style={{fontFamily: INSTRUMENT, fontWeight: 700, fontSize: tailleDate, letterSpacing: tailleDate * 0.14, color: '#b4c2dd', textTransform: 'uppercase', whiteSpace: 'nowrap', textShadow: '0 2px 10px #000'}}>{date.slice(0, nd)}<span style={{opacity: t >= titreDebut && nd <= date.length && Math.sin(t * 12) > 0 ? 1 : 0}}>▍</span></div></AbsoluteFill>}
			{titre && (
				<AbsoluteFill style={{alignItems: 'center', paddingTop: date ? 264 : 190, pointerEvents: 'none'}}>
					<div style={{width: 900, textAlign: 'center', fontFamily: CALADEA, fontWeight: 700, fontSize: 76, lineHeight: 1.06, color: '#e9ecf5', opacity: kt, filter: `blur(${(1 - kt) * 10}px)`, letterSpacing: (1 - kt) * 6, textShadow: '0 0 30px rgba(160,180,255,.25), 0 4px 12px #000'}}>
						{insec(titre)}{italique && <><br /><em style={{fontStyle: 'italic', color: '#c9d2ea'}}>{insec(italique)}</em></>}
					</div>
				</AbsoluteFill>
			)}
			{mention && <AbsoluteFill style={{alignItems: 'center', paddingTop: (date ? 74 : 0) + (titre ? (italique ? 410 : 330) : 190), pointerEvents: 'none'}}><div style={{opacity: km, transform: `scale(${0.9 + 0.1 * km})`, fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 34, letterSpacing: 5, color: '#ff8f7a', textTransform: 'uppercase', border: '2px solid #ff8f7a88', borderRadius: 10, padding: '8px 22px', background: 'rgba(0,0,0,.35)'}}>{mention}</div></AbsoluteFill>}
			{sousTitres && <SousTitresPeur />}
		</AbsoluteFill>
	);
};

// ---------- les lieux (silhouettes) ----------
/** la mer de nuit, avec le reflet de la lune (`refletX`) et des vagues qui bougent */
export const MerPeur: React.FC<{y?: number; refletX?: number; agitee?: number}> = ({y = 1240, refletX = 790, agitee = 1}) => {
	const t = useTA();
	return (
		<g>
			<rect x={-300} y={y} width={1700} height={1200} fill="url(#mer-peur)" />
			<defs><linearGradient id="mer-peur" y1="0" y2="1"><stop offset="0" stopColor="#16243a" /><stop offset="1" stopColor="#03060c" /></linearGradient></defs>
			{Array.from({length: 46}).map((_, i) => { const yy = y + 10 + i * 10, w = (1 - i / 46) * (110 + hasard(i) * 130); return <rect key={i} x={refletX - w / 2 + Math.sin(t * 1.5 + i) * 18 * agitee} y={yy} width={w} height={2.5} fill="#d2dcf0" opacity={0.28 * (1 - i / 46)} />; })}
			{Array.from({length: 8}).map((_, i) => <path key={'v' + i} d={`M ${-100 + ((i * 180 + t * 25 * agitee) % 1300)} ${y + 30 + i * 40} q 30 -8 60 0`} stroke="#5a6f90" strokeWidth={2} fill="none" opacity={0.35} />)}
		</g>
	);
};
/**
 * le phare et la maison du gardien sur leur rocher. `lanterne` (0 à 1) = la lumière du haut ; `faisceau` = elle tourne ;
 * `fenetre` (0 à 1) = la fenêtre de la maison s'allume ; `ombre` = une ombre passe derrière la fenêtre (temps du plan).
 */
export const Phare: React.FC<{x?: number; y?: number; s?: number; lanterne?: Anime; faisceau?: boolean; fenetre?: Anime; ombre?: number; maison?: boolean}> = ({x = 420, y = 1160, s = 1.3, lanterne = 0, faisceau, fenetre = 0, ombre, maison = true}) => {
	const t = useTA(), L = val(lanterne, t, 0, 0.2), F = val(fenetre, t, 0, 0.15);
	const clignote = F > 0 ? F * (0.92 + 0.08 * Math.sin(t * 23) * Math.sin(t * 7)) : 0;
	const oX = ombre !== undefined && t > ombre ? ((t - ombre) / 1.6) : -1;
	return (
		<g transform={`translate(${x} ${y}) scale(${s})`}>
			{L > 0 && faisceau && (() => { const w = Math.cos(t * 1.1); return <path d="M 0 -450 L 1500 -540 L 1500 -360 Z" fill="#ffe7a8" opacity={(0.1 + 0.12 * (1 - Math.abs(w))) * L} transform={`translate(0 -450) scale(${w} 1) translate(0 450)`} />; })()}
			<path d="M -420 0 L -300 -40 L -120 -60 L 60 -70 L 200 -50 L 340 -20 L 400 40 L 420 120 L -420 120 Z" fill={NUIT} />
			<path d="M -62 0 L -38 -400 L 38 -400 L 62 0 Z" fill="#0b101c" />
			{[[-340, -280], [-200, -140], [-60, -10]].map(([a, b], i) => { const k1 = (a + 400) / 400, k2 = (b + 400) / 400; return <path key={i} d={`M ${-38 - 24 * k1} ${a} L ${38 + 24 * k1} ${a} L ${38 + 24 * k2} ${b} L ${-38 - 24 * k2} ${b} Z`} fill="rgba(120,30,30,.35)" />; })}
			<path d="M 20 -400 L 62 0 L 38 0 L 10 -400 Z" fill="rgba(170,190,230,.12)" />
			<rect x={-60} y={-420} width={120} height={22} fill="#0b101c" />
			<rect x={-34} y={-480} width={68} height={62} fill="#0b101c" />
			<rect x={-26} y={-472} width={52} height={44} fill={L > 0 ? `rgba(255,214,120,${0.25 + 0.75 * L})` : 'rgba(120,140,170,.22)'} />
			{L > 0 && <circle cx={0} cy={-450} r={160} fill="url(#lanterne-peur)" opacity={L} />}
			<defs><radialGradient id="lanterne-peur"><stop offset="0" stopColor="#ffd98a" stopOpacity={0.55} /><stop offset="0.4" stopColor="#ffc35a" stopOpacity={0.18} /><stop offset="1" stopColor="#ffc35a" stopOpacity={0} /></radialGradient></defs>
			<path d="M 0 -472 L 0 -428" stroke="#0b101c" strokeWidth={5} />
			<path d="M -44 -478 L 0 -520 L 44 -478 Z" fill="#0b101c" />
			{maison && <g>
				<rect x={60} y={-105} width={230} height={110} fill="#0a0e18" />
				<path d="M 45 -100 L 175 -180 L 305 -100 Z" fill="#0a0e18" /><rect x={230} y={-170} width={26} height={50} fill="#0a0e18" />
				{clignote > 0 && <circle cx={180} cy={-70} r={220} fill="url(#fenetre-peur)" opacity={clignote} />}
				<defs><radialGradient id="fenetre-peur"><stop offset="0" stopColor="#ffbe5a" stopOpacity={0.55} /><stop offset="0.3" stopColor="#ffa03c" stopOpacity={0.18} /><stop offset="1" stopColor="#ff8c28" stopOpacity={0} /></radialGradient></defs>
				<rect x={154} y={-100} width={52} height={62} fill={clignote > 0 ? `rgba(255,214,120,${0.3 + 0.7 * clignote})` : '#141b2b'} />
				{oX >= 0 && oX <= 1 && <ellipse cx={154 + oX * 52} cy={-72} rx={14} ry={26} fill="#0a0e18" opacity={0.85} />}
				<path d="M 180 -100 L 180 -38 M 154 -70 L 206 -70" stroke="#0a0e18" strokeWidth={5} />
				<rect x={90} y={-70} width={36} height={44} fill="#141b2b" />
			</g>}
		</g>
	);
};
/** une maison abandonnée (volets, toit penché) ; `fenetre` = l'une des fenêtres s'allume ; `porte` (0 à 1) = la porte s'entrouvre (sur une pièce éclairée, ou noire si `allumee` = false) */
export const MaisonPeur: React.FC<{x?: number; y?: number; s?: number; fenetre?: Anime; porte?: Anime; ombre?: number; allumee?: boolean}> = ({x = 540, y = 1240, s = 1, fenetre = 0, porte = 0, ombre, allumee = true}) => {
	const t = useTA(), F = val(fenetre, t, 0, 0.15), P = val(porte, t, 0, 1.2);
	const fl = F * (0.9 + 0.1 * Math.sin(t * 19) * Math.sin(t * 5));
	const oX = ombre !== undefined && t > ombre ? (t - ombre) / 1.8 : -1;
	return (
		<g transform={`translate(${x} ${y}) scale(${s})`}>
			{fl > 0 && <circle cx={120} cy={-330} r={260} fill="url(#fenetre-peur2)" opacity={fl} />}
			<defs><radialGradient id="fenetre-peur2"><stop offset="0" stopColor="#ffbe5a" stopOpacity={0.5} /><stop offset="1" stopColor="#ff8c28" stopOpacity={0} /></radialGradient></defs>
			<path d="M -260 0 L -260 -420 L 0 -600 L 270 -410 L 260 0 Z" fill="#0a0d16" />
			<path d="M -300 -400 L 0 -625 L 310 -395" stroke="#0a0d16" strokeWidth={26} fill="none" strokeLinejoin="round" />
			<rect x={150} y={-620} width={40} height={110} fill="#0a0d16" />
			{[[-170, -330], [120, -330], [-170, -170]].map(([a, b], i) => <g key={i}>
				<rect x={a - 40} y={b - 50} width={80} height={100} fill={i === 1 && fl > 0 ? `rgba(255,210,120,${0.35 + 0.65 * fl})` : '#121a2a'} />
				{i === 1 && oX >= 0 && oX <= 1 && <ellipse cx={a - 40 + oX * 80} cy={b} rx={16} ry={34} fill="#0a0d16" opacity={0.9} />}
				<path d={`M ${a} ${b - 50} L ${a} ${b + 50} M ${a - 40} ${b} L ${a + 40} ${b}`} stroke="#0a0d16" strokeWidth={6} />
				<path d={`M ${a - 62} ${b - 50} L ${a - 42} ${b - 50} L ${a - 42} ${b + 50} L ${a - 66} ${b + 54} Z`} fill="#0a0d16" transform={i === 2 ? `rotate(${12 + Math.sin(t * 1.3) * 3} ${a - 42} ${b - 50})` : undefined} />
			</g>)}
			<rect x={60} y={-230} width={110} height={230} fill="#05070c" />
			{P > 0 && <path d={`M 60 -230 L ${60 + 110 * (1 - P * 0.6)} ${-230 - P * 10} L ${60 + 110 * (1 - P * 0.6)} ${P * 10} L 60 0 Z`} fill="#141b2b" />}
			{P > 0 && <path d={`M ${60 + 110 * (1 - P * 0.6)} -225 L 170 -230 L 170 0 L ${60 + 110 * (1 - P * 0.6)} -5 Z`} fill={allumee ? '#ffcf7a' : '#000000'} opacity={(allumee ? 0.55 : 0.9) * P} />}
			<path d="M -320 0 L 340 0" stroke="#05070c" strokeWidth={14} />
		</g>
	);
};
/** une rangée d'arbres morts en silhouette ; `yeux` = deux yeux qui s'allument entre les arbres (temps du plan) */
export const ArbresMorts: React.FC<{y?: number; n?: number; graine?: number; loin?: boolean; yeux?: number}> = ({y = 1260, n = 6, graine = 1, loin, yeux}) => {
	const t = useTA();
	const arbre = (x: number, h: number, i: number) => {
		const b = (k: number) => hasard(i * 13 + k + graine);
		const sway = Math.sin(t * 0.8 + i) * 2;
		return (
			<g key={i} transform={`translate(${x} ${y}) rotate(${sway})`} stroke={loin ? '#0d1422' : NUIT} strokeLinecap="round" fill="none">
				<path d={`M 0 0 L ${b(1) * 20 - 10} ${-h}`} strokeWidth={26} />
				{[0.45, 0.6, 0.75, 0.88].map((k, j) => { const s = j % 2 ? 1 : -1, l = h * (0.35 - k * 0.2); return <path key={j} d={`M ${(b(1) * 20 - 10) * k} ${-h * k} q ${s * l * 0.5} ${-l * 0.2} ${s * l} ${-l * (0.4 + b(j + 4) * 0.5)}`} strokeWidth={14 - j * 2.5} />; })}
			</g>
		);
	};
	return (
		<g>
			{Array.from({length: n}).map((_, i) => arbre(-60 + (i + 0.3 * hasard(i + graine)) * (1200 / n), (loin ? 380 : 560) * (0.7 + 0.5 * hasard(i * 7 + graine)), i))}
			{yeux !== undefined && t > yeux && (() => { const c = (t - yeux) % 3.2 < 0.12 ? 0.1 : 1, k = entreA(t, yeux, yeux + 0.8); return <g transform={`translate(560 ${y - 200})`} opacity={k}><ellipse cx={-22} cy={0} rx={10} ry={6 * c} fill="#ffe14d" /><ellipse cx={22} cy={0} rx={10} ry={6 * c} fill="#ffe14d" /><circle cx={0} cy={0} r={60} fill="#ffe14d" opacity={0.06} /></g>; })()}
			<rect x={-300} y={y} width={1700} height={900} fill={NUIT} />
		</g>
	);
};
/** une route vide et un lampadaire qui grésille */
export const RoutePeur: React.FC<{y?: number; lampadaire?: boolean}> = ({y = 1180, lampadaire = true}) => {
	const t = useTA(), on = Math.sin(t * 37) * Math.sin(t * 3.1) > -0.6 ? 1 : 0.15;
	return (
		<g>
			<path d={`M -200 1920 L 470 ${y} L 610 ${y} L 1280 1920 Z`} fill="#0b0f18" />
			{Array.from({length: 7}).map((_, i) => { const q = ((i / 7) + t * 0.08) % 1, yy = y + q * q * 760, w = 4 + q * 22, h = 10 + q * 90; return <rect key={i} x={540 - w / 2} y={yy} width={w} height={h} fill="#c9b56a" opacity={0.6} />; })}
			<rect x={-200} y={0} width={1500} height={y} fill="none" />
			{lampadaire && <g transform={`translate(800 ${y + 140})`}>
				<circle cx={-60} cy={-470} r={240} fill="#ffd27a" opacity={0.12 * on} />
				<path d={`M -60 -440 L -200 140 L 80 140 Z`} fill="#ffd27a" opacity={0.08 * on} />
				<path d="M 0 140 L 0 -480 Q 0 -500 -30 -500 L -70 -500" stroke={NUIT} strokeWidth={14} fill="none" />
				<path d="M -95 -505 L -45 -505 L -55 -470 L -85 -470 Z" fill="#1a2030" /><rect x={-85} y={-472} width={30} height={8} fill="#ffe7a8" opacity={on} />
			</g>}
		</g>
	);
};
/** des tombes de travers et une grille rouillée */
export const Cimetiere: React.FC<{y?: number; graine?: number}> = ({y = 1260, graine = 2}) => (
	<g>
		{Array.from({length: 7}).map((_, i) => { const x = 60 + i * 150 + hasard(i + graine) * 40, h = 120 + hasard(i * 3 + graine) * 90, r = (hasard(i + 9) - 0.5) * 14; return <g key={i} transform={`translate(${x} ${y + 10}) rotate(${r})`}>{i % 3 === 1 ? <path d={`M -12 0 L -12 ${-h} M -50 ${-h * 0.7} L 26 ${-h * 0.7}`} stroke={NUIT} strokeWidth={22} /> : <path d={`M -45 0 L -45 ${-h + 40} Q -45 ${-h} 0 ${-h} Q 45 ${-h} 45 ${-h + 40} L 45 0 Z`} fill={NUIT} />}</g>; })}
		<g stroke={NUIT} strokeWidth={7}>{Array.from({length: 30}).map((_, i) => <path key={i} d={`M ${i * 38} ${y + 60} L ${i * 38} ${y - 90} l -8 -14 m 8 14 l 8 -14`} />)}<path d={`M -20 ${y - 40} L 1100 ${y - 40}`} /></g>
		<rect x={-300} y={y + 50} width={1700} height={900} fill={NUIT} />
	</g>
);
/** une horloge arrêtée (heure et minute fixes), qui apparaît en gros */
export const HorlogePeur: React.FC<{x?: number; y?: number; r?: number; heure?: number; minute?: number; debut?: number}> = ({x = 540, y = 820, r = 200, heure = 3, minute = 17, debut = 0}) => {
	const t = useTA(), k = entreA(t, debut, debut + 1), tremble = t > debut + 1 && t < debut + 1.25 ? Math.sin(t * 90) * 3 : 0;
	const ah = ((heure % 12) + minute / 60) * 30, am = minute * 6;
	return (
		<g transform={`translate(${x} ${y}) scale(${0.9 + 0.1 * k}) rotate(${tremble})`} opacity={k}>
			<circle r={r + 26} fill="#2a1d14" stroke="#5a4028" strokeWidth={8} />
			<circle r={r} fill="#d8ccb0" />
			<circle r={r} fill="url(#taches-peur)" />
			<defs><radialGradient id="taches-peur" cx="0.4" cy="0.4"><stop offset="0.6" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#3a2a14" stopOpacity={0.55} /></radialGradient></defs>
			{Array.from({length: 12}).map((_, i) => { const a = (i / 12) * Math.PI * 2; return <path key={i} d={`M ${Math.sin(a) * r * 0.82} ${-Math.cos(a) * r * 0.82} L ${Math.sin(a) * r * 0.94} ${-Math.cos(a) * r * 0.94}`} stroke="#2a1d14" strokeWidth={i % 3 ? 5 : 10} />; })}
			<path d={`M 0 0 L ${Math.sin((ah * Math.PI) / 180) * r * 0.5} ${-Math.cos((ah * Math.PI) / 180) * r * 0.5}`} stroke="#1a120a" strokeWidth={14} strokeLinecap="round" />
			<path d={`M 0 0 L ${Math.sin((am * Math.PI) / 180) * r * 0.78} ${-Math.cos((am * Math.PI) / 180) * r * 0.78}`} stroke="#1a120a" strokeWidth={8} strokeLinecap="round" />
			<circle r={12} fill="#1a120a" />
			<path d={`M ${-r * 0.3} ${r * 0.1} L ${r * 0.25} ${-r * 0.35} M ${r * 0.05} ${r * 0.5} L ${r * 0.4} ${r * 0.2}`} stroke="#00000044" strokeWidth={3} />
		</g>
	);
};
/** une table vue de face avec un repas resté là (assiettes, chaise renversée), dans la pénombre d'une bougie */
export const TablePeur: React.FC<{y?: number; debut?: number; chaise?: boolean}> = ({y = 1150, debut = 0, chaise = true}) => {
	const t = useTA(), k = entreA(t, debut, debut + 1.2), fl = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 4.3);
	return (
		<g opacity={k}>
			<circle cx={540} cy={y - 220} r={480} fill="url(#bougie-peur)" opacity={fl} />
			<defs><radialGradient id="bougie-peur"><stop offset="0" stopColor="#ffb14a" stopOpacity={0.45} /><stop offset="1" stopColor="#ff8c28" stopOpacity={0} /></radialGradient></defs>
			<path d={`M 140 ${y - 60} L 940 ${y - 60} L 900 ${y - 20} L 180 ${y - 20} Z`} fill="#3a2616" />
			<path d={`M 200 ${y - 20} L 200 ${y + 220} M 880 ${y - 20} L 880 ${y + 220}`} stroke="#24170c" strokeWidth={26} />
			{[330, 540, 750].map((x, i) => <g key={i}><ellipse cx={x} cy={y - 70} rx={88} ry={20} fill="#cfc6b4" /><ellipse cx={x} cy={y - 74} rx={56} ry={12} fill="#a8916a" /></g>)}
			<rect x={420} y={y - 150} width={12} height={78} fill="#b9b1a0" /><rect x={650} y={y - 140} width={24} height={70} rx={4} fill="#8fa3b5" opacity={0.7} />
			<g transform={`translate(540 ${y - 200})`}><rect x={-14} y={0} width={28} height={110} fill="#efe6d2" /><path d={`M 0 -42 C 14 -20 10 -6 0 0 C -10 -6 -14 -20 0 -42 Z`} fill="#ffcf5a" transform={`scale(${fl} ${0.9 + 0.2 * fl})`} /></g>
			{chaise && <g transform={`translate(960 ${y + 200}) rotate(-78)`} stroke="#24170c" strokeWidth={18} strokeLinecap="round" fill="none"><path d="M 0 0 L 0 -260 M 0 -130 L 120 -130 L 120 0 M 120 -130 L 120 -10" /></g>}
		</g>
	);
};
/** des traces de pas qui apparaissent une à une dans la neige ou la boue, en allant vers `vers` */
export const Empreintes: React.FC<{de?: [number, number]; vers?: [number, number]; n?: number; debut?: number; ecart?: number; couleur?: string}> = ({de = [300, 1500], vers = [640, 1000], n = 10, debut = 0, ecart = 0.35, couleur = '#0a0e18'}) => {
	const t = useTA(), ang = (Math.atan2(vers[1] - de[1], vers[0] - de[0]) * 180) / Math.PI + 90;
	return <g>{Array.from({length: n}).map((_, i) => { if (t < debut + i * ecart) return null; const q = i / (n - 1), s = 1 - q * 0.55, x = de[0] + (vers[0] - de[0]) * q + (i % 2 ? 22 : -22) * s, y = de[1] + (vers[1] - de[1]) * q; return <g key={i} transform={`translate(${x} ${y}) rotate(${ang}) scale(${s})`} opacity={entreA(t, debut + i * ecart, debut + i * ecart + 0.3) * 0.85}><ellipse cx={0} cy={0} rx={16} ry={30} fill={couleur} /><ellipse cx={0} cy={38} rx={12} ry={14} fill={couleur} /></g>; })}</g>;
};
/** un bateau à vapeur en silhouette, qui passe au loin (de `de` à `a` en x, entre `debut` et `debut + duree`) */
export const BateauPeur: React.FC<{y?: number; de?: number; a?: number; debut?: number; duree?: number; s?: number; feu?: boolean}> = ({y = 1225, de = 1250, a = -250, debut = 0, duree = 8, s = 1, feu = true}) => {
	const t = useTA(), x = de + (a - de) * entreA(t, debut, debut + duree, 0, 1, Easing.linear), roulis = Math.sin(t * 1.4) * 2;
	return (
		<g transform={`translate(${x} ${y}) scale(${s}) rotate(${roulis})`}>
			<path d="M -160 0 L 170 0 L 140 40 L -140 40 Z" fill={NUIT} />
			<rect x={-90} y={-40} width={170} height={42} fill={NUIT} /><rect x={-20} y={-110} width={34} height={72} fill={NUIT} />
			<path d="M -120 -2 L -120 -120 M 120 -2 L 120 -100" stroke={NUIT} strokeWidth={6} />
			{feu && <g fill="#ffcf6a">{[-60, -30, 0, 30, 60].map((px) => <circle key={px} cx={px} cy={-20} r={5} opacity={0.6 + 0.4 * Math.sin(t * 3 + px)} />)}<circle cx={120} cy={-104} r={7} fill="#ff5a4a" /><circle cx={120} cy={-104} r={30} fill="#ff5a4a" opacity={0.15} /></g>}
			{Array.from({length: 6}).map((_, i) => { const q = (t * 0.4 + i / 6) % 1; return <circle key={i} cx={-3 + q * 120} cy={-120 - q * 80} r={14 + q * 30} fill="#2a3346" opacity={(1 - q) * 0.5} />; })}
		</g>
	);
};
/** des corbeaux qui traversent le ciel */
export const Corbeaux: React.FC<{n?: number; y?: number; debut?: number}> = ({n = 4, y = 700, debut = 0}) => {
	const t = useTA();
	if (t < debut) return null;
	return <g>{Array.from({length: n}).map((_, i) => { const q = (t - debut) * (0.12 + hasard(i) * 0.05), x = -100 + q * 1300 + i * 60, yy = y + Math.sin(q * 6 + i) * 30 + i * 35, b = Math.sin(t * 9 + i * 2) * 14; return <path key={i} transform={`translate(${x} ${yy})`} d={`M -30 ${-b} Q -14 -4 0 4 Q 14 -4 30 ${-b}`} stroke={NUIT} strokeWidth={6} fill="none" strokeLinecap="round" />; })}</g>;
};

/** une vague énorme qui se lève et se brise (entre `debut` et `debut + duree`), avec son écume */
export const VaguePeur: React.FC<{y?: number; debut?: number; duree?: number; x?: number}> = ({y = 1260, debut = 0, duree = 2.4, x = 540}) => {
	const t = useTA(), p = entreA(t, debut, debut + duree, 0, 1, Easing.inOut(Easing.quad));
	if (p <= 0) return null;
	const h = Math.sin(Math.min(1, p * 1.25) * Math.PI) * 520, bout = 160 + p * 380;
	return (
		<g transform={`translate(${x - 640 + p * 260} ${y})`}>
			<path d={`M -200 0 C 200 0 380 ${-h * 0.9} 560 ${-h} C 640 ${-h - 30} ${bout + 560} ${-h + 40} ${bout + 520} ${-h * 0.55} C ${bout + 470} ${-h * 0.75} 640 ${-h * 0.7} 700 ${-h * 0.3} C 760 0 900 0 1400 0 L 1400 300 L -200 300 Z`} fill="url(#vague-peur)" />
			<defs><linearGradient id="vague-peur" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#3a5474" /><stop offset="0.5" stopColor="#1a2a40" /><stop offset="1" stopColor="#0a1220" /></linearGradient></defs>
			<path d={`M 560 ${-h} C 640 ${-h - 30} ${bout + 560} ${-h + 40} ${bout + 520} ${-h * 0.55}`} stroke="#c7d3e6" strokeWidth={10} fill="none" opacity={0.6} strokeLinecap="round" />
			{Array.from({length: 26}).map((_, i) => <circle key={i} cx={560 + hasard(i) * (bout + 40)} cy={-h + 20 + hasard(i + 3) * h * 0.5 + Math.sin(t * 6 + i) * 6} r={4 + hasard(i + 6) * 10} fill="#dfe8f5" opacity={0.5 * Math.min(1, p * 3)} />)}
		</g>
	);
};
