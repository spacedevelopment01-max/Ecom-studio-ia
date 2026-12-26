// « Et si… ? » (style `etsi`) : une question folle et une réponse scientifique vérifiée, en schémas animés en 2D
// (la Terre, la Lune, le Soleil, une plage, une coupe du sol, une horloge, un récif…).
// Tout se place dans un <PlanEtsi> (le ciel, la question, l'étiquette de temps, le constat) ; temps du plan (0 = début du plan).
// Zones (1080 × 1920) : question 140-390, scène 420-1150, constat ou carte 1050-1540, sous-titres « petit » dessous.
import React from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {ACCENT, SUR_ACCENT} from '../identite';
import {BRICOLAGE, INSTRUMENT, useTA, usePolicesA, val, Anime, ressortA, entreA, hasard, insec} from './trait';
import {pousse} from '../mouvement';
import {TitreVivant, useArrivee, useTempsFilm} from '../vie';

export const FONDS_ETSI = ['espace', 'nuit', 'jour', 'ocean', 'plan', 'aube'] as const;
export type FondEtsi = typeof FONDS_ETSI[number];

/** le ciel étoilé (étoiles fixes qui scintillent, une nébuleuse violette) */
const Etoiles: React.FC<{n?: number; graine?: number; densite?: number}> = ({n = 260, graine = 1}) => {
	const t = useTA();
	return <g>{Array.from({length: n}).map((_, i) => { const a = hasard(i * 3 + graine), r = 0.6 + a * a * 2.6; return <circle key={i} cx={hasard(i * 7 + graine) * 1080} cy={hasard(i * 11 + graine) * 1920} r={r} fill="#fff" opacity={(0.25 + a * 0.7) * (0.75 + 0.25 * Math.sin(t * (1 + a * 3) + i))} />; })}</g>;
};
/** une étoile filante de temps en temps */
const Filante: React.FC<{t: number}> = ({t}) => { const n = Math.floor(t / 3.7), u = (t % 3.7) / 0.7; if (u > 1) return null; const x = 200 + 760 * hasard(n + 3), y = 480 + 420 * hasard(n + 9), d = 700 * u; return <g opacity={Math.sin(Math.PI * u)}><path d={`M${x - d} ${y + d * 0.42}l190 -80`} stroke="#fff" strokeWidth={5} strokeLinecap="round" /><path d={`M${x - d + 40} ${y + d * 0.42 - 17}l420 -176`} stroke="#bcd7ff" strokeWidth={2} opacity={0.5} /></g>; };
/** le sol d'un monde au bas de l'image (un arc de roche et sa lumière) : les scènes de l'espace ne flottent plus au-dessus d'un vide noir */
const SolLunaire: React.FC<{t: number}> = ({t}) => (
	<g transform={`translate(${(-26 * Math.sin(t * 0.12)).toFixed(1)} 0)`}>
		<defs><radialGradient id="sol-etsi" gradientUnits="userSpaceOnUse" cx={700} cy={3080} r={1500}><stop offset="0.86" stopColor="#0a0f2c" /><stop offset="0.985" stopColor="#26316d" /><stop offset="1" stopColor="#7f93ff" /></radialGradient><radialGradient id="air-etsi" gradientUnits="userSpaceOnUse" cx={700} cy={3080} r={1680}><stop offset="0.88" stopColor="#6f86ff" stopOpacity={0.34} /><stop offset="1" stopColor="#6f86ff" stopOpacity={0} /></radialGradient></defs>
		<circle cx={700} cy={3080} r={1680} fill="url(#air-etsi)" /><circle cx={700} cy={3080} r={1500} fill="url(#sol-etsi)" />
		{[[240, 1756, 64, 15], [470, 1690, 40, 9], [760, 1716, 96, 21], [980, 1772, 52, 13], [620, 1840, 120, 28], [330, 1874, 70, 18], [900, 1868, 80, 20]].map(([x, y, a, b], i) => <g key={i}><ellipse cx={x} cy={y} rx={a} ry={b} fill="#0b1030" /><path d={`M${x - a} ${y}a${a} ${b} 0 0 0 ${2 * a} 0`} fill="none" stroke="#5e70d8" strokeWidth={3} opacity={0.6} /></g>)}
	</g>
);
const Nuages: React.FC<{t: number; couleur: string; o: number}> = ({t, couleur, o}) => <g fill={couleur} opacity={o}>{[[120, 520, 1.1, 16], [760, 700, 0.8, 24], [420, 1560, 1.5, 11], [980, 1680, 1.2, 19]].map(([x, y, s, vit], i) => <g key={i} transform={`translate(${(((x + t * vit + 300) % 1700) - 300).toFixed(1)} ${y}) scale(${s})`}><ellipse cx={0} cy={0} rx={130} ry={44} /><circle cx={-44} cy={-28} r={54} /><circle cx={34} cy={-46} r={70} /><circle cx={92} cy={-14} r={42} /></g>)}</g>;
/** 3.34 : le ciel vit (il dérive lentement d'un plan à l'autre, des nuages, une étoile filante) */
const Ciel: React.FC<{fond: FondEtsi}> = ({fond}) => {
	const t = useTempsFilm(), derive = `scale(${(1.06 + 0.05 * Math.sin(t * 0.11)).toFixed(4)}) translate(${(16 * Math.sin(t * 0.17)).toFixed(1)}px, ${(14 * Math.cos(t * 0.13)).toFixed(1)}px)`;
	const S: React.CSSProperties = {position: 'absolute', inset: 0};
	if (fond === 'jour') return <AbsoluteFill style={{background: 'linear-gradient(180deg, #4fa3f0 0%, #9fd3ff 55%, #e9f6ff 100%)'}}><svg width={1080} height={1920} style={S}><Nuages t={t} couleur="#ffffff" o={0.62} /></svg></AbsoluteFill>;
	if (fond === 'aube') return <AbsoluteFill style={{background: 'linear-gradient(180deg, #1b2a5c 0%, #7a4b8f 45%, #ff9e7a 80%, #ffd6a0 100%)'}}><svg width={1080} height={1920} style={{...S, opacity: 0.6, transform: derive}}><Etoiles n={90} /></svg><svg width={1080} height={1920} style={S}><Nuages t={t} couleur="#ffd9c2" o={0.3} /></svg></AbsoluteFill>;
	if (fond === 'ocean') return (
		<AbsoluteFill style={{background: 'linear-gradient(180deg, #0c4a6e 0%, #08304a 50%, #041a2a 100%)'}}>
			<svg width={1080} height={1920} style={S}>
				{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M ${200 + i * 170 + Math.sin(t * 0.5 + i) * 30} -50 L ${120 + i * 190 + 40 * Math.sin(t * 0.4 + i)} 1900 L ${220 + i * 190 + 40 * Math.sin(t * 0.4 + i)} 1900 Z`} fill="#bfe9ff" opacity={0.07 + 0.05 * Math.sin(t + i)} />)}
				{Array.from({length: 46}).map((_, i) => { const q = (t * (0.05 + 0.05 * hasard(i + 2)) + hasard(i)) % 1; return <circle key={i} cx={hasard(i + 5) * 1080 + 18 * Math.sin(t * 2 + i)} cy={1920 - q * 2000} r={3 + hasard(i + 9) * 9} fill="none" stroke="#dff4ff" strokeWidth={2.5} opacity={0.4} />; })}
			</svg>
		</AbsoluteFill>
	);
	if (fond === 'plan') return <AbsoluteFill style={{background: '#123b6b', backgroundImage: 'radial-gradient(900px 900px at 50% 40%, #1b5596, #123b6b00), linear-gradient(#ffffff14 2px, transparent 2px), linear-gradient(90deg, #ffffff14 2px, transparent 2px)', backgroundSize: '100% 100%, 60px 60px, 60px 60px', backgroundPosition: `0 0, 0 ${(t * 9 % 60).toFixed(1)}px, ${(t * 6 % 60).toFixed(1)}px 0`}} />;
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: fond === 'nuit' ? 'radial-gradient(1300px 1300px at 50% 35%, #0b1430 0%, #04060f 75%)' : 'radial-gradient(1300px 1500px at 40% 40%, #0d1640 0%, #060a22 50%, #020309 100%)'}}>
			{fond === 'espace' && <AbsoluteFill style={{background: `radial-gradient(700px 700px at ${850 + Math.sin(t * 0.3) * 70}px ${300 + Math.cos(t * 0.24) * 50}px, rgba(140,90,255,.3), transparent 70%), radial-gradient(760px 700px at ${160 + Math.sin(t * 0.22) * 60}px 1240px, rgba(40,150,255,.2), transparent 70%)`}} />}
			<svg width={1080} height={1920} style={{...S, transform: derive}}><Etoiles n={fond === 'nuit' ? 150 : 210} /></svg>
			<svg width={1080} height={1920} style={S}><Filante t={t} />{fond === 'espace' && <SolLunaire t={t} />}</svg>
		</AbsoluteFill>
	);
};

/** la question en haut : petite ligne (« QUESTION FOLLE ») puis la question, `accent` en dégradé */
const Question: React.FC<{texte: string; accent?: string; kicker?: string; debut: number; taille: number; clair: boolean}> = ({texte, accent, kicker, debut, taille, clair}) => {
	const t = useTA(), k = ressortA(t, debut, 160, 15), kk = entreA(t, debut, debut + 0.4);
	const i = accent ? texte.indexOf(accent) : -1;
	const br = (s: string) => insec(s).split('\n').map((x, j) => <React.Fragment key={j}>{j > 0 && <br />}{x}</React.Fragment>);
	const c = clair ? '#0b2544' : '#fff';
	return (
		// 3.17 (essai « eau-titanic ») : l'étiquette du haut commence à 190 px, sous les onglets des applications
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 190, pointerEvents: 'none'}}>
			{kicker && <div style={{fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 30, letterSpacing: 6, color: clair ? '#1f5fd1' : '#8fd8ff', opacity: kk, textTransform: 'uppercase'}}>{kicker}</div>}
			<div style={{marginTop: 10, width: 960, textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 0.98, letterSpacing: -2.5, color: c, transform: `translateY(${(1 - k) * 40}px) scale(${0.94 + 0.06 * k})`, opacity: Math.min(1, k * 1.5), textShadow: clair ? 'none' : '0 6px 30px rgba(0,0,0,.5)'}}>
				{i >= 0 ? <>{br(texte.slice(0, i))}<span style={{background: 'linear-gradient(90deg,#9ee7ff,#c9a8ff,#ffc3ec,#9ee7ff)', backgroundSize: '300% 100%', backgroundPosition: `${(-t * 60).toFixed(1)}% 0`, WebkitBackgroundClip: 'text', color: 'transparent', textShadow: 'none'} as React.CSSProperties}>{br(accent!)}</span>{br(texte.slice(i + accent!.length))}</> : br(texte)}
			</div>
		</AbsoluteFill>
	);
};

/** l'étiquette du temps qui passe (« + 1 NUIT », « DANS 1 MILLION D'ANNÉES ») */
const Temps: React.FC<{texte: string; y: number; debut: number}> = ({texte, y, debut}) => {
	const t = useTA(), k = ressortA(t, debut, 230, 12);
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, pointerEvents: 'none'}}>
			<div style={{transform: `scale(${k})`, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 30px 12px 16px', borderRadius: 999, background: ACCENT, color: SUR_ACCENT, fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 32, letterSpacing: 3, textTransform: 'uppercase', boxShadow: '0 10px 30px rgba(0,0,0,.35)'}}>
				<svg width={40} height={40}><circle cx={20} cy={20} r={16} fill="none" stroke="#0b1020" strokeWidth={4} /><path d={`M 20 20 L ${20 + Math.sin(t * 4) * 11} ${20 - Math.cos(t * 4) * 11}`} stroke="#0b1020" strokeWidth={4} strokeLinecap="round" /></svg>{texte}
			</div>
		</AbsoluteFill>
	);
};

/** le constat, en gros : une ligne blanche puis la partie forte en jaune (« Les marées deviendraient / bien plus faibles ») */
const Constat: React.FC<{texte: string; fort?: string; y: number; debut: number; clair: boolean}> = ({texte, fort, y, debut, clair}) => {
	const t = useTA(), k = ressortA(t, debut, 170, 14), kf = ressortA(t, debut + 0.35, 200, 12);
	// 3.34 : aussi grand que sa plus longue ligne le permet, et jamais dans la bande des sous-titres (« après la pleine lune » passait dessous)
	const long = Math.max(texte.length, (fort || '').length), taille = Math.max(50, Math.min(72, Math.floor(830 / (0.55 * Math.max(1, long))))), lignes = [texte, fort || ''].reduce((s, x) => s + (x ? Math.ceil((x.length * taille * 0.55) / 860) : 0), 0);
	const haut = Math.min(y, Math.round(1378 - lignes * taille * 1.08));
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: haut, pointerEvents: 'none'}}>
			<div style={{width: 830, textWrap: 'balance', textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.08, color: clair ? '#0b2544' : '#fff', textShadow: clair ? 'none' : '0 4px 18px #000', opacity: t < debut - 0.02 ? 0 : 1, transform: `translateY(${((1 - k) * 30 + 4 * Math.sin(t * 1.6)).toFixed(2)}px)`}}>
				<TitreVivant texte={insec(texte)} t={t - debut} couleur={clair ? '#0b2544' : '#fff'} />{fort && <><br /><span style={{color: clair ? '#d9480f' : ACCENT, display: 'inline-block', transform: `scale(${((0.8 + 0.2 * kf) * (1 + 0.02 * Math.sin(t * 3))).toFixed(4)})`, opacity: t < debut + 0.33 ? 0 : 1}}><TitreVivant texte={insec(fort)} t={t - debut - 0.35} couleur={clair ? '#d9480f' : ACCENT} vive={clair ? '#d9480f' : ACCENT} forts={[insec(fort).toLowerCase()]} /></span></>}
			</div>
		</AbsoluteFill>
	);
};

/**
 * Le plan « Et si… ». `question` (avec `accent` en dégradé et `kicker` au-dessus) reste en haut ; `temps` = l'étiquette du
 * temps qui passe ; `constat` = {texte, fort, y?, debut?} en gros sous la scène. Les enfants sont des éléments SVG.
 */
export const PlanEtsi: React.FC<{fond?: FondEtsi; question?: string; accent?: string; kicker?: string; questionDebut?: number; questionTaille?: number; temps?: string; tempsDebut?: number; constat?: {texte: string; fort?: string; y?: number; debut?: number}; zoom?: Anime; vers?: [number, number]; flash?: number; children?: React.ReactNode}> = ({fond = 'espace', question, accent, kicker = 'Question folle', questionDebut = -1, questionTaille = 96, temps, tempsDebut = 0.2, constat, zoom, vers = [540, 800], flash, children}) => {
	usePolicesA();
	const t = useTA();
	const clair = fond === 'jour';
	const arr = useArrivee(0.7), z = val(zoom, t, 1, 0.8) * (1 + pousse(t, 0.026, 0.09)) * (0.84 + 0.16 * arr.k);   // 3.34 : la scène arrive de loin, puis la caméra continue d'avancer
	const fl = flash !== undefined ? Math.max(0, 1 - Math.abs(t - flash) * 5) : 0;
	return (
		<AbsoluteFill>
			<Ciel fond={fond} />
			<svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
				<g transform={`translate(${vers[0]} ${vers[1]}) scale(${z.toFixed(5)}) rotate(${((1 - arr.k) * 5 * arr.sens).toFixed(3)}) translate(${(-vers[0] + (1 - arr.k) * 260 * arr.sens).toFixed(2)} ${-vers[1]})`}>{children}</g>
			</svg>
			{question && <Question texte={question} accent={accent} kicker={kicker} debut={questionDebut} taille={questionTaille} clair={clair} />}
			{temps && <Temps texte={temps} y={question ? Math.max(420, Math.round(200 + (kicker ? 36 : 0) + question.split('\n').length * questionTaille * 0.98 + questionTaille * 0.14)) : 190} debut={tempsDebut} />}
			{constat && <Constat texte={constat.texte} fort={constat.fort} y={constat.y ?? 1080} debut={constat.debut ?? 0.4} clair={clair} />}
			{fl > 0 && <AbsoluteFill style={{background: '#fff', opacity: fl * 0.8}} />}
		</AbsoluteFill>
	);
};

// ---------- les astres ----------
const CONTINENTS = [
	'M-0.95 -0.3 L-0.75 -0.58 L-0.4 -0.85 L0.1 -0.82 L0.45 -0.72 L0.58 -0.45 L0.95 -0.12 L0.72 0.08 L0.55 0.5 L0.3 0.8 L0.12 1.0 L-0.05 0.86 L-0.12 0.35 L-0.3 0.02 L-0.75 -0.03 Z',
	'M0.66 -0.6 L1.0 -0.5 L1.12 -0.2 L0.85 -0.05 L0.7 -0.35 Z',
	'M-0.55 -1.05 L-0.2 -1.25 L0.3 -1.3 L0.7 -1.15 L0.55 -0.95 L0.2 -1.0 L-0.1 -0.92 L-0.45 -0.9 Z',
	'M0.72 0.45 L0.82 0.38 L0.85 0.62 L0.74 0.72 Z',
	// l'autre face (les Amériques, très simplifiées)
	'M-3.2 -1.1 L-2.6 -1.25 L-2.2 -1.0 L-2.35 -0.6 L-2.6 -0.35 L-2.75 -0.1 L-3.0 -0.3 L-3.35 -0.7 Z',
	'M-2.65 0.0 L-2.3 0.05 L-2.0 0.3 L-2.15 0.7 L-2.4 1.05 L-2.55 0.8 L-2.6 0.4 Z',
];
/**
 * La Terre vue de l'espace : océans, continents qui tournent, nuages, atmosphère.
 * `maree` = renflement des marées (0 à 1, pointillés) ; `axe` = inclinaison de l'axe en degrés (affiche l'axe) ;
 * `nuit` = côté à l'ombre (0 à 1) ; `chaleur` = teinte rouge (0 à 1) ; `glace` = calottes blanches (0 à 1).
 */
export const Terre: React.FC<{x?: Anime; y?: Anime; r?: Anime; vitesse?: number; maree?: Anime; mareeAngle?: number; axe?: Anime; nuit?: number; chaleur?: Anime; glace?: Anime; debut?: number; halo?: boolean}> = ({x = 440, y = 760, r = 230, vitesse = 0.06, maree, mareeAngle = -25, axe, nuit = 0.8, chaleur = 0, glace = 0, debut, halo = true}) => {
	const t = useTA();
	const X = val(x, t, 440), Y = val(y, t, 760), R = val(r, t, 230) * (debut === undefined ? 1 : ressortA(t, debut, 120, 14));
	const id = `terre-${Math.round(X)}-${Math.round(Y)}`;
	const dec = ((t * vitesse) % 4.4);
	const m = val(maree, t, 0), ax = axe !== undefined ? val(axe, t, 23) : null, ch = val(chaleur, t, 0), gl = val(glace, t, 0);
	const rot = ax !== null ? ax : 0;
	return (
		<g transform={`translate(${X} ${Y})`}>
			<defs>
				<radialGradient id={`${id}-o`} cx=".38" cy=".35" r=".8"><stop offset="0" stopColor="#4fb6ff" /><stop offset=".55" stopColor="#1f5fd1" /><stop offset="1" stopColor="#0b2a7a" /></radialGradient>
				<radialGradient id={`${id}-n`} cx=".3" cy=".3" r=".95"><stop offset=".45" stopColor="#000" stopOpacity={0} /><stop offset=".85" stopColor="#020617" stopOpacity={0.75 * nuit} /><stop offset="1" stopColor="#020617" stopOpacity={0.95 * nuit} /></radialGradient>
				<radialGradient id={`${id}-h`} r=".5"><stop offset=".78" stopColor="#5ab8ff" stopOpacity={0} /><stop offset=".84" stopColor="#5ab8ff" stopOpacity={0.55} /><stop offset="1" stopColor="#5ab8ff" stopOpacity={0} /></radialGradient>
				<clipPath id={`${id}-c`}><circle r={R} /></clipPath>
				<filter id={`${id}-f`}><feGaussianBlur stdDeviation={R / 38} /></filter>
			</defs>
			{m > 0 && <g transform={`rotate(${mareeAngle})`}>
				<ellipse rx={R * (1 + 0.42 * m)} ry={R * (1 + 0.1 * m)} fill="#4fb6ff" opacity={0.08} />
				<ellipse rx={R * (1 + 0.42 * m)} ry={R * (1 + 0.1 * m)} fill="none" stroke="#8fd8ff" strokeWidth={4} strokeDasharray="14 12" strokeDashoffset={-t * 20} opacity={0.75} />
			</g>}
			{halo && <circle r={R * 1.3} fill={`url(#${id}-h)`} />}
			<g transform={`rotate(${rot})`}>
				<circle r={R} fill={`url(#${id}-o)`} />
				<g clipPath={`url(#${id}-c)`}>
					{[0, 1].map((k) => (
						<g key={k} transform={`translate(${R * (0.07 + (dec - k * 4.4) * 1) * 1} ${R * 0.26}) scale(${R * 0.54} ${R * 0.7})`}>
							{CONTINENTS.map((d, i) => <path key={i} d={d} fill={ch > 0 ? `rgb(${63 + 150 * ch},${174 - 80 * ch},${106 - 60 * ch})` : '#3fae6a'} />)}
						</g>
					))}
					{gl > 0 && <><ellipse cx={0} cy={-R} rx={R * 0.75 * gl} ry={R * 0.3 * gl} fill="#f4fbff" /><ellipse cx={0} cy={R} rx={R * 0.7 * gl} ry={R * 0.28 * gl} fill="#f4fbff" /></>}
					<g fill="#fff" opacity={0.8} filter={`url(#${id}-f)`}>
						{[[-0.8, -0.25, 0.35], [0.2, 0.42, 0.3], [-0.25, -0.75, 0.22], [0.5, -0.3, 0.25]].map(([a, b, w], i) => <ellipse key={i} cx={((a + t * 0.02 * (i + 1)) % 2.2 + 2.2) % 2.2 * R - 1.1 * R} cy={b * R} rx={w * R} ry={w * R * 0.18} />)}
					</g>
					{ch > 0 && <circle r={R} fill="#ff5a1f" opacity={0.3 * ch} />}
					<circle r={R} fill={`url(#${id}-n)`} />
				</g>
				<circle r={R} fill="none" stroke="#9fd8ff" strokeWidth={3} opacity={0.5} />
				{ax !== null && <g><path d={`M 0 ${-R * 1.35} L 0 ${R * 1.35}`} stroke="#ffd23f" strokeWidth={6} strokeDasharray="18 12" strokeLinecap="round" /><circle cy={-R * 1.35} r={10} fill="#ffd23f" /></g>}
			</g>
			{ax !== null && <g><path d={`M 0 ${-R * 1.5} L 0 ${-R * 1.2}`} stroke="#ffffff66" strokeWidth={4} /><text x={R * 0.5} y={-R * 1.32} fontFamily={BRICOLAGE} fontWeight={800} fontSize={R * 0.22} fill="#ffd23f">{Math.round(Math.abs(ax))}°</text></g>}
		</g>
	);
};

/** la Lune : `disparait` = [début, fin] : elle s'effrite en poussière vers la droite (ou `desagrege` fixe, 0 à 1) ; `fantome` = sa place vide en pointillés */
export const Lune: React.FC<{x?: Anime; y?: Anime; r?: Anime; desagrege?: number; disparait?: [number, number]; fantome?: boolean; lueur?: number; debut?: number}> = ({x = 790, y = 490, r = 95, desagrege = 0, disparait, fantome, lueur = 0.4, debut}) => {
	const t = useTA();
	const X = val(x, t, 790), Y = val(y, t, 490), R = val(r, t, 95) * (debut === undefined ? 1 : ressortA(t, debut, 140, 14));
	const d = disparait ? entreA(t, disparait[0], disparait[1], 0, 1, Easing.in(Easing.quad)) : desagrege;
	const id = `lune-${Math.round(X)}-${Math.round(Y)}`;
	// bord déchiqueté qui avance de droite à gauche
	const bord = R - 2.3 * R * d;
	const pts: string[] = [`${-R - 10} ${-R - 10}`];
	for (let i = 0; i <= 10; i++) { const yy = -R - 10 + (i / 10) * (2 * R + 20); pts.push(`${bord + (i % 2 ? 1 : -1) * R * 0.18 * Math.min(1, d * 6)} ${yy}`); }
	pts.push(`${-R - 10} ${R + 10}`);
	return (
		<g transform={`translate(${X} ${Y})`}>
			<defs>
				<radialGradient id={`${id}-g`} cx=".35" cy=".35" r=".8"><stop offset="0" stopColor="#f4f4f8" /><stop offset=".6" stopColor="#b9bccb" /><stop offset="1" stopColor="#5d6175" /></radialGradient>
				<clipPath id={`${id}-c`}><polygon points={pts.join(' ')} /></clipPath>
			</defs>
			{fantome && <circle r={R} fill="none" stroke="#fff" strokeWidth={3} strokeDasharray="5 11" opacity={0.45} />}
			{lueur > 0 && d < 1 && <circle r={R * 1.9} fill="#dfe6ff" opacity={lueur * 0.18 * (1 - d)} />}
			<g clipPath={`url(#${id}-c)`}>
				<circle r={R} fill={`url(#${id}-g)`} />
				<g fill="#8d90a3" opacity={0.7}><circle cx={-R * 0.47} cy={-R * 0.32} r={R * 0.17} /><circle cx={-R * 0.21} cy={R * 0.42} r={R * 0.12} /><circle cx={-R * 0.63} cy={R * 0.26} r={R * 0.08} /><circle cx={R * 0.3} cy={-R * 0.1} r={R * 0.14} /></g>
			</g>
			{d > 0 && Array.from({length: 140}).map((_, i) => {
				const px0 = (hasard(i) * 2 - 1) * R, py0 = (hasard(i + 50) * 2 - 1) * R * Math.sqrt(Math.max(0, 1 - (px0 / R) ** 2));
				const parti = (R - px0) / (2.3 * R);
				if (d < parti) return null;
				const age = (d - parti) * 3, dx = age * (120 + hasard(i + 9) * 260), dy = -age * (40 + hasard(i + 3) * 120) + Math.sin(i) * age * 60;
				const a = Math.max(0, 1 - age * 0.9) * (1 - entreA(d, 0.8, 1));
				return a > 0 ? <circle key={i} cx={px0 + dx} cy={py0 + dy} r={1.2 + hasard(i + 7) * 5 * a} fill="#dce1f0" opacity={a * 0.9} /> : null;
			})}
		</g>
	);
};

/** le Soleil, qui brille */
export const SoleilEtsi: React.FC<{x?: Anime; y?: Anime; r?: Anime; debut?: number}> = ({x = 900, y = 400, r = 110, debut}) => {
	const t = useTA(), X = val(x, t, 900), Y = val(y, t, 400), R = val(r, t, 110) * (debut === undefined ? 1 : ressortA(t, debut, 140, 14));
	return (
		<g transform={`translate(${X} ${Y})`}>
			<circle r={R * 2.6} fill="#ffb347" opacity={0.12} /><circle r={R * 1.7} fill="#ffd27a" opacity={0.25} />
			{Array.from({length: 12}).map((_, i) => { const a = (i / 12) * Math.PI * 2 + t * 0.2; return <path key={i} d={`M ${Math.cos(a) * R * 1.15} ${Math.sin(a) * R * 1.15} L ${Math.cos(a) * R * (1.45 + 0.08 * Math.sin(t * 4 + i))} ${Math.sin(a) * R * (1.45 + 0.08 * Math.sin(t * 4 + i))}`} stroke="#ffd23f" strokeWidth={R * 0.09} strokeLinecap="round" />; })}
			<circle r={R} fill="#ffcf3f" /><circle r={R * 0.8} cx={-R * 0.12} cy={-R * 0.12} fill="#ffe27a" />
		</g>
	);
};

/** une orbite en pointillés ; `corps` (un élément SVG) tourne dessus si `periode` > 0 (secondes par tour) */
export const Orbite: React.FC<{cx?: number; cy?: number; rx?: number; ry?: number; rot?: number; periode?: number; depart?: number; corps?: React.ReactNode; opacite?: number}> = ({cx = 440, cy = 760, rx = 430, ry = 380, rot = -8, periode = 0, depart = -0.6, corps, opacite = 0.35}) => {
	const t = useTA(), a = depart + (periode ? (t / periode) * Math.PI * 2 : 0), r = (rot * Math.PI) / 180;
	const px = Math.cos(a) * rx, py = Math.sin(a) * ry;
	return (
		<g>
			<ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="#fff" strokeWidth={2.5} strokeDasharray="3 14" opacity={opacite} transform={`rotate(${rot} ${cx} ${cy})`} />
			{corps && <g transform={`translate(${cx + px * Math.cos(r) - py * Math.sin(r)} ${cy + px * Math.sin(r) + py * Math.cos(r)})`}>{corps}</g>}
		</g>
	);
};

// ---------- les cartes et coupes ----------
/** un cadre de verre sombre avec un titre (« SUR LA PLAGE ») : les enfants sont dessinés dedans (coordonnées du cadre) */
export const CadreEtsi: React.FC<{x?: number; y?: number; w?: number; h?: number; titre?: string; debut?: number; children?: React.ReactNode}> = ({x = 70, y = 1100, w = 940, h = 420, titre, debut = 0, children}) => {
	const t = useTA(), k = ressortA(t, debut, 170, 15);
	if (t < debut - 0.05) return null;
	const id = `cadre-${x}-${y}`;
	return (
		<g transform={`translate(${x} ${y + (1 - k) * 200})`} opacity={Math.min(1, k * 2)}>
			<defs><clipPath id={id}><rect width={w} height={h} rx={36} /></clipPath></defs>
			<rect width={w} height={h} rx={36} fill="rgba(14,22,52,.82)" stroke="rgba(160,200,255,.3)" strokeWidth={2} />
			<g clipPath={`url(#${id})`}>{children}</g>
			{titre && <text x={38} y={58} fontFamily={INSTRUMENT} fontWeight={700} fontSize={30} letterSpacing={4} fill="#8fd8ff">{titre.toUpperCase()}</text>}
		</g>
	);
};

/** la plage en coupe : la mer monte jusqu'à `avant` puis redescend vers `apres` (0 = bas, 1 = haut de la plage) */
export const Plage: React.FC<{avant?: number; apres?: number; debut?: number; duree?: number; ligne?: string; legende?: string; bateau?: boolean; w?: number; h?: number}> = ({avant = 0.75, apres = 0.3, debut = 0.6, duree = 1.6, ligne = 'marée haute aujourd’hui', legende, bateau = true, w = 940, h = 420}) => {
	const t = useTA();
	const niv = avant + (apres - avant) * entreA(t, debut, debut + duree, 0, 1, Easing.inOut(Easing.cubic));
	const yMer = h - 50 - niv * (h - 170), yAvant = h - 50 - avant * (h - 170);
	const plage = `M 0 ${h} L 0 ${h - 40} L ${w * 0.32} ${h - 40} C ${w * 0.46} ${h - 48} ${w * 0.62} ${h * 0.45} ${w} ${h * 0.12} L ${w} ${h} Z`;
	const fl = entreA(t, debut + duree * 0.6, debut + duree + 0.2);
	return (
		<g>
			<rect x={0} y={yMer} width={w} height={h} fill="url(#mer-etsi)" />
			<defs><linearGradient id="mer-etsi" y1="0" y2="1"><stop offset="0" stopColor="#3a9bff" /><stop offset="1" stopColor="#123a8a" /></linearGradient></defs>
			<path d={`M 0 ${yMer} ${Array.from({length: 18}).map((_, i) => `Q ${i * 60 + 30} ${yMer - 8 + Math.sin(t * 3 + i) * 3} ${i * 60 + 60} ${yMer}`).join(' ')}`} fill="none" stroke="#cfe9ff" strokeWidth={5} />
			<path d={plage} fill="#e8c98a" /><path d={`M ${w * 0.32} ${h - 40} C ${w * 0.46} ${h - 48} ${w * 0.62} ${h * 0.45} ${w} ${h * 0.12}`} fill="none" stroke="#c9a463" strokeWidth={5} />
			<path d={`M 0 ${yAvant} L ${w * 0.7} ${yAvant}`} stroke="#8fd8ff" strokeWidth={4} strokeDasharray="14 10" />
			<text x={36} y={yAvant - 16} fontFamily={INSTRUMENT} fontWeight={700} fontSize={30} fill="#8fd8ff">{ligne}</text>
			{legende && <text x={36} y={yMer - 18} fontFamily={INSTRUMENT} fontWeight={700} fontSize={30} fill="#fff" opacity={fl}>{legende}</text>}
			{fl > 0 && <g opacity={fl}><path d={`M ${w * 0.5} ${yAvant + 12} L ${w * 0.5} ${yMer - 14}`} stroke="#ffd23f" strokeWidth={7} strokeLinecap="round" /><path d={`M ${w * 0.5 - 16} ${yMer - 30} L ${w * 0.5} ${yMer - 10} L ${w * 0.5 + 16} ${yMer - 30}`} stroke="#ffd23f" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}
			{bateau && <g transform={`translate(${w * 0.73} ${Math.min(h * 0.55, yMer - 10)}) rotate(${-24 * fl + Math.sin(t * 2) * 3 * (1 - fl)})`}><path d="M -48 0 L 48 0 L 32 24 L -32 24 Z" fill="#ff6b4a" /><path d="M 0 0 V -62 L 34 -10 Z" fill="#fff" /><path d="M 0 0 V -62" stroke="#333" strokeWidth={4} /></g>}
		</g>
	);
};

/** une coupe du sol, couche par couche (`couches` du haut vers le bas), avec un trou qui descend jusqu'à `trou` (0 à 1) */
export const CoupeSol: React.FC<{couches?: {nom: string; couleur: string; part: number}[]; trou?: Anime; w?: number; h?: number; debut?: number}> = ({couches = [{nom: 'croûte', couleur: '#a0703a', part: 0.15}, {nom: 'manteau', couleur: '#e0632a', part: 0.45}, {nom: 'noyau externe', couleur: '#ffb02e', part: 0.22}, {nom: 'noyau interne', couleur: '#ffe27a', part: 0.18}], trou, w = 940, h = 420, debut = 0}) => {
	const t = useTA();
	let y0 = 90;
	const H = h - 100, tr = val(trou, t, 0);
	return (
		<g>
			<rect x={0} y={60} width={w} height={30} fill="#57c27a" />
			{couches.map((c, i) => { const hh = c.part * H, y = y0; y0 += hh; const k = entreA(t, debut + i * 0.25, debut + 0.4 + i * 0.25); return <g key={i} opacity={k}><rect x={0} y={y} width={w} height={hh + 1} fill={c.couleur} /><text x={w - 76} y={y + hh / 2 + 11} textAnchor="end" fontFamily={INSTRUMENT} fontWeight={700} fontSize={30} fill="#1a1a1a" opacity={0.8}>{c.nom}</text></g>; })}
			{tr > 0 && <g><rect x={w * 0.3 - 20} y={60} width={40} height={tr * (H + 30)} fill="#111" /><path d={`M ${w * 0.3 - 30} ${60 + tr * (H + 30)} l 30 30 l 30 -30`} fill="#ffd23f" /></g>}
		</g>
	);
};

/** une horloge de 24 h : l'aiguille fait le tour de la journée ; `heures` = durée de la journée affichée (ex. 22) */
export const Horloge24: React.FC<{x?: number; y?: number; r?: number; heures?: Anime; debut?: number; legende?: string}> = ({x = 540, y = 800, r = 230, heures = 24, debut = 0, legende}) => {
	const t = useTA(), k = ressortA(t, debut, 160, 14), h = val(heures, t, 24);
	const tour = entreA(t, debut + 0.3, debut + 2.3, 0, h / 24, Easing.inOut(Easing.cubic));
	return (
		<g transform={`translate(${x} ${y}) scale(${k})`}>
			<circle r={r} fill="#0e1634" stroke="#8fd8ff" strokeWidth={8} />
			<path d={`M 0 0 L 0 ${-r + 20} A ${r - 20} ${r - 20} 0 ${tour > 0.5 ? 1 : 0} 1 ${Math.sin(tour * Math.PI * 2) * (r - 20)} ${-Math.cos(tour * Math.PI * 2) * (r - 20)} Z`} fill="#ffd23f" opacity={0.25} />
			{Array.from({length: 24}).map((_, i) => { const a = (i / 24) * Math.PI * 2; return <path key={i} d={`M ${Math.sin(a) * (r - 14)} ${-Math.cos(a) * (r - 14)} L ${Math.sin(a) * (r - (i % 6 ? 30 : 46))} ${-Math.cos(a) * (r - (i % 6 ? 30 : 46))}`} stroke="#cfe9ff" strokeWidth={i % 6 ? 3 : 6} />; })}
			<path d={`M 0 0 L ${Math.sin(tour * Math.PI * 2) * (r - 40)} ${-Math.cos(tour * Math.PI * 2) * (r - 40)}`} stroke="#ffd23f" strokeWidth={12} strokeLinecap="round" />
			<circle r={16} fill="#ffd23f" />
			<text y={r * 0.42} textAnchor="middle" fontFamily={BRICOLAGE} fontWeight={800} fontSize={r * 0.36} fill="#fff">{Math.round(tour * 24)} h</text>
			{legende && <text y={r + 70} textAnchor="middle" fontFamily={INSTRUMENT} fontWeight={700} fontSize={36} fill="#cfe9ff">{legende}</text>}
		</g>
	);
};

/** un récif de corail sous l'eau ; `ponte` = des œufs roses montent (0 = rien, 1 = plein) ; `lune` = un rond de lumière en haut */
export const Recif: React.FC<{ponte?: Anime; lune?: Anime; debut?: number; y?: number}> = ({ponte = 0, lune = 0, debut = 0, y = 1115}) => {
	const t = useTA(), p = val(ponte, t, 0), l = val(lune, t, 0), k = entreA(t, debut, debut + 0.6);
	const branches = 'M 0 0 C -10 -60 -60 -80 -70 -150 M 0 0 C 0 -80 10 -120 0 -200 M 0 0 C 20 -50 70 -90 80 -160 M -35 -90 C -60 -110 -90 -110 -100 -130 M 40 -100 C 60 -120 100 -120 110 -140';
	// 3.34 : du relief (un bord sombre, un trait de lumière), et chacun ondule à son rythme
	const corail = (x: number, dy: number, s: number, c: string, i: number, loin = false) => (
		<g key={i} transform={`translate(${x} ${y + dy}) scale(${s}) rotate(${(Math.sin(t * 0.8 + i) * 2.6).toFixed(2)})`} opacity={loin ? 0.55 : 1}>
			{!loin && <path d={branches} stroke="#04233a" strokeOpacity={0.45} strokeWidth={36} strokeLinecap="round" fill="none" />}
			<path d={branches} stroke={loin ? '#2f7fa3' : c} strokeWidth={26} strokeLinecap="round" fill="none" />
			{!loin && <path d={branches} transform="translate(-6 -3)" stroke="#ffffff" strokeOpacity={0.38} strokeWidth={6} strokeLinecap="round" fill="none" />}
		</g>
	);
	const algue = (x: number, dy: number, h: number, i: number) => { const v = 26 * Math.sin(t * 1.3 + i); return <path key={`a${i}`} d={`M ${x} ${y + dy} C ${x - 24} ${y + dy - h * 0.3} ${x + 30 + v * 0.4} ${y + dy - h * 0.6} ${x + v} ${y + dy - h}`} stroke={i % 2 ? '#1f9d7a' : '#2bb68b'} strokeWidth={20} strokeLinecap="round" fill="none" />; };
	// un banc qui traverse, chacun bat de la queue
	const poisson = (i: number) => {
		const sens = i < 5 ? 1 : -1, s = i < 5 ? 0.9 : 0.6, q = (t * (i < 5 ? 0.085 : 0.06) + (i < 5 ? 0.1 + 0.055 * i : 0.25 + 0.06 * i)) % 1, px = sens > 0 ? -120 + 1320 * q : 1200 - 1320 * q, py = y - (i < 5 ? 420 : 560) + 62 * Math.sin(i * 2.4) + 16 * Math.sin(t * 2 + i), qu = 14 * Math.sin(t * 11 + i);
		return <g key={`p${i}`} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${s * sens} ${s})`}><path d={`M -34 0 L -72 ${-26 + qu} L -62 ${qu * 0.6} L -72 ${26 + qu} Z`} fill={i % 2 ? '#ff9d2e' : '#ffd23f'} /><path d="M 48 0 C 26 -34 -20 -32 -40 0 C -20 32 26 34 48 0 Z" fill={i % 2 ? '#ffb347' : '#ffe07a'} /><path d="M 6 -27 C 14 -10 14 10 6 27 L -8 28 C 0 10 0 -10 -8 -28 Z" fill="#ffffff" opacity={0.85} /><circle cx={28} cy={-7} r={5.5} fill="#0b2544" /></g>;
	};
	return (
		<g opacity={k}>
			<defs><linearGradient id="sable-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8864e" /><stop offset="0.3" stopColor="#6a6350" /><stop offset="1" stopColor="#1d3d52" /></linearGradient><radialGradient id="lune-e"><stop offset="0.45" stopColor="#fdf8e4" stopOpacity={0.5} /><stop offset="1" stopColor="#bfe0ff" stopOpacity={0} /></radialGradient></defs>
			{l > 0 && <g opacity={l}><circle cx={852} cy={540} r={230} fill="url(#lune-e)" /><circle cx={852} cy={540} r={84} fill="#fbf6e2" /><circle cx={828} cy={520} r={15} fill="#dfd7bb" /><circle cx={874} cy={566} r={21} fill="#dfd7bb" /><circle cx={880} cy={512} r={9} fill="#dfd7bb" /><path d="M 800 590 L 380 1300 L 1080 1300 L 900 590 Z" fill="#dfe8ff" opacity={0.1} /></g>}
			{corail(90, 10, 0.8, '', 10, true)}{corail(300, 0, 0.95, '', 11, true)}{corail(560, 6, 0.85, '', 12, true)}{corail(800, 0, 1, '', 13, true)}{corail(1010, 10, 0.8, '', 14, true)}
			{[0, 1, 2, 3, 4, 5, 6, 7].map(poisson)}
			<path d={`M -20 ${y + 40} C 200 ${y - 30} 400 ${y + 60} 600 ${y + 10} C 800 ${y - 30} 950 ${y + 40} 1100 ${y} L 1100 1920 L -20 1920 Z`} fill="url(#sable-e)" />
			{[0, 1, 2, 3].map((i) => <path key={`r${i}`} d={`M ${60 + i * 260} ${y + 118 + (i % 2) * 34} q 60 -16 120 0 t 120 0`} stroke="#fff1cf" strokeOpacity={0.2} strokeWidth={7} strokeLinecap="round" fill="none" />)}
			{algue(286, 34, 210, 0)}{algue(318, 38, 150, 1)}{algue(786, 24, 230, 2)}{algue(820, 30, 160, 3)}
			{corail(170, 48, 1.25, '#ff7aa2', 0)}{corail(470, 40, 1.6, '#ffb347', 1)}{corail(706, 34, 1.3, '#c27cff', 2)}{corail(930, 44, 1.15, '#ff6b6b', 3)}
			<g transform={`translate(612 ${y + 50})`}>{Array.from({length: 9}).map((_, i) => { const an = (-72 + 18 * i) * Math.PI / 180, v = 0.12 * Math.sin(t * 1.8 + i * 0.7), l2 = 92 + 12 * Math.sin(i * 2); return <path key={i} d={`M ${(18 * Math.sin(an)).toFixed(1)} 0 Q ${(l2 * 0.5 * Math.sin(an)).toFixed(1)} ${(-l2 * 0.7).toFixed(1)} ${(l2 * Math.sin(an + v)).toFixed(1)} ${(-l2 * Math.cos(an + v)).toFixed(1)}`} stroke={i % 2 ? '#7ff0d0' : '#55dcc0'} strokeWidth={15} strokeLinecap="round" fill="none" />; })}<ellipse cy={6} rx={54} ry={22} fill="#1f9d8a" /></g>
			{p > 0 && Array.from({length: 90}).map((_, i) => { const q = ((t * 0.12 + hasard(i)) % 1); if (hasard(i + 40) > p) return null; return <circle key={i} cx={120 + hasard(i + 2) * 860 + Math.sin(q * 6 + i) * 20} cy={y - 120 - q * 700} r={5 + hasard(i + 5) * 6} fill="#ffc2d4" opacity={0.85 * (1 - q * 0.6)} />; })}
		</g>
	);
};

/** un grand chiffre posé dans la scène (« ×2 », « 22 h »), avec sa légende */
export const ChiffreEtsi: React.FC<{x?: number; y?: number; texte: string; legende?: string; debut?: number; couleur?: string; taille?: number}> = ({x = 540, y = 800, texte, legende, debut = 0, couleur = ACCENT, taille = 180}) => {
	const t = useTA(), k = ressortA(t, debut, 220, 11);
	if (t < debut - 0.05) return null;
	return (
		<g transform={`translate(${x} ${y}) scale(${k})`}>
			<text textAnchor="middle" fontFamily={BRICOLAGE} fontWeight={800} fontSize={taille} fill={couleur} style={{filter: 'drop-shadow(0 8px 20px rgba(0,0,0,.5))'}}>{texte}</text>
			{legende && <text y={taille * 0.45} textAnchor="middle" fontFamily={INSTRUMENT} fontWeight={700} fontSize={38} fill="#cfe9ff">{legende}</text>}
		</g>
	);
};

/** une saison qui s'emballe : un petit thermomètre qui monte et descend tout seul */
export const Saisons: React.FC<{x?: number; y?: number; debut?: number; fou?: Anime}> = ({x = 840, y = 820, debut = 0, fou = 1}) => {
	const t = useTA(), k = ressortA(t, debut, 180, 13), f = val(fou, t, 1);
	const niv = 0.5 + 0.42 * Math.sin(t * (1.2 + 4 * f)) * f;
	return (
		<g transform={`translate(${x} ${y}) scale(${k})`}>
			<rect x={-34} y={-200} width={68} height={330} rx={34} fill="#fff" />
			<circle cy={160} r={62} fill="#fff" /><circle cy={160} r={46} fill={niv > 0.5 ? '#ff5d5d' : '#5ab0f0'} />
			<rect x={-16} y={120 - niv * 300} width={32} height={niv * 300 + 40} rx={16} fill={niv > 0.5 ? '#ff5d5d' : '#5ab0f0'} />
			<g transform="translate(-130 -160)"><circle r={30} fill="#ffd23f" />{Array.from({length: 8}).map((_, i) => { const a = (i / 8) * Math.PI * 2; return <path key={i} d={`M ${Math.cos(a) * 40} ${Math.sin(a) * 40} L ${Math.cos(a) * 56} ${Math.sin(a) * 56}`} stroke="#ffd23f" strokeWidth={8} strokeLinecap="round" />; })}</g>
			<g transform="translate(-130 70)" stroke="#bfe6ff" strokeWidth={8} strokeLinecap="round">{[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M 0 -48 L 0 48 M -14 -34 L 0 -20 L 14 -34 M -14 34 L 0 20 L 14 34" fill="none" />)}</g>
		</g>
	);
};

/** un paysage de nuit (collines, un arbre, une maison, un lac) éclairé par la Lune : `clair` de 1 (pleine lune) à 0 (noir) */
export const PaysageNuit: React.FC<{clair?: Anime; y?: number; lune?: boolean}> = ({clair = 1, y = 1100, lune = true}) => {
	const t = useTA(), c = val(clair, t, 1, 0.9);
	return (
		<g>
			{lune && <g opacity={c}><circle cx={800} cy={640} r={150 * 1.9} fill="#dfe6ff" opacity={0.12} /><circle cx={800} cy={640} r={80} fill="#f1f0ea" /><circle cx={775} cy={620} r={13} fill="#c9c9d2" /><circle cx={820} cy={665} r={9} fill="#c9c9d2" /></g>}
			<path d={`M -20 ${y - 60} C 200 ${y - 200} 380 ${y - 120} 560 ${y - 170} C 760 ${y - 230} 900 ${y - 120} 1100 ${y - 160} L 1100 ${y + 900} L -20 ${y + 900} Z`} fill={`rgb(${Math.round(28 + 40 * c)},${Math.round(40 + 60 * c)},${Math.round(66 + 70 * c)})`} />
			<path d={`M -20 ${y + 40} C 300 ${y - 40} 600 ${y + 60} 1100 ${y - 10} L 1100 ${y + 900} L -20 ${y + 900} Z`} fill={`rgb(${Math.round(12 + 30 * c)},${Math.round(20 + 45 * c)},${Math.round(32 + 50 * c)})`} />
			<g transform={`translate(300 ${y - 40})`}><rect x={-70} y={-110} width={140} height={110} fill="#0c1222" /><path d="M -90 -105 L 0 -180 L 90 -105 Z" fill="#0c1222" /><rect x={-20} y={-80} width={36} height={40} fill="#ffcf6a" opacity={0.85} /></g>
			<g transform={`translate(760 ${y - 60})`} fill="#0c1222"><rect x={-12} y={-120} width={24} height={130} /><circle cy={-170} r={80} /><circle cx={-60} cy={-130} r={55} /><circle cx={60} cy={-130} r={55} /></g>
			<ellipse cx={560} cy={y + 170} rx={330} ry={60} fill={`rgb(${Math.round(18 + 70 * c)},${Math.round(30 + 90 * c)},${Math.round(60 + 120 * c)})`} />
			{c > 0.05 && Array.from({length: 14}).map((_, i) => <rect key={i} x={760 - 60 + hasard(i) * 120 + Math.sin(t * 2 + i) * 10} y={y + 130 + i * 6} width={30 + hasard(i + 3) * 60} height={3} fill="#e8eeff" opacity={c * 0.5 * (1 - i / 14)} />)}
			<rect x={-20} y={0} width={1120} height={1920} fill="#000" opacity={(1 - c) * 0.2} />
		</g>
	);
};
