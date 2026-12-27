// « Et si… ? » (style `etsi`) : une question folle et une réponse scientifique vérifiée, montrée avec de vraies choses en relief
// (la vraie Terre et la vraie Lune, un vrai récif, une plage en coupe, une horloge, un forage…).
// Tout se place dans un <PlanEtsi> (le ciel, la question, l'étiquette de temps, le constat) ; temps du plan (0 = début du plan).
// Zones (1080 × 1920) : question 190-390, scène 420-1150, constat ou carte 1050-1540, sous-titres « petit » dessous.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, Easing, Img, staticFile} from 'remotion';
import {ACCENT, SUR_ACCENT} from '../identite';
import {INSTRUMENT, useTA, usePolicesA, val, Anime, ressortA, entreA, hasard, insec} from './trait';
import {pousse} from '../mouvement';
import {useArrivee, useTempsFilm} from '../vie';
import {Debout, Emo, equilibre, imageDe, melange, OmbreSol, Relief, tailleQuiTient, TitreRelief, toileDe, useImages} from '../relief';
import {Bille, bille, Chapelet, FormeRelief, moule, NombreRelief, PlaqueDerriere} from '../formes';
import {Astre, CielReel, peindreAstre} from '../astres';
import {Heure, Lieu, Toile} from '../lieux';
import {MerSVG, peindreMer} from '../mer';

export const FONDS_ETSI = ['espace', 'nuit', 'jour', 'ocean', 'plan', 'aube'] as const;
export type FondEtsi = typeof FONDS_ETSI[number];

const S0: React.CSSProperties = {position: 'absolute', left: 0, top: 0}, borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** un élément de page (une toile, des lettres en relief, un objet) posé dans le dessin SVG : son origine en (x, y) */
const Ici: React.FC<{x?: number; y?: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({x = 0, y = 0, style, children}) => <foreignObject x={x} y={y} width={10} height={10} style={{overflow: 'visible', ...style}}><div style={{position: 'relative', width: 10, height: 10}}>{children}</div></foreignObject>;
/** la plus grande valeur d'un réglage animé : on peint l'objet une fois à cette taille, puis on ne fait que le mettre à l'échelle */
const auPlus = (v: Anime | undefined, d: number) => (Array.isArray(v) ? Math.max(1, ...v.map((q) => q[1])) : v ?? d);

// ---------- les fonds : de vrais ciels, l'eau, le papier du plan ----------
const PhotoCiel: React.FC<{vue: 'jour' | 'soir'}> = ({vue}) => {
	const t = useTempsFilm();
	return <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: vue === 'jour' ? '#8fb8e0' : '#3b4a7c'}}><Img src={staticFile(`objets/ciel-${vue}.webp`)} style={{position: 'absolute', left: -50, top: -80, width: 1180, height: 2080, maxWidth: 'none', willChange: 'transform', transform: `translate(${Math.round(24 * Math.sin(t * 0.06))}px, ${Math.round(10 * Math.cos(t * 0.05))}px)`}} />{vue === 'soir' && <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(34,26,84,.72) 0%, rgba(46,34,98,.5) 34%, rgba(60,40,96,.12) 70%, rgba(60,40,96,0) 100%)'}} />}</div>;
};
const BULLES = new Map<number, HTMLCanvasElement>();
/** une bulle d'air, ronde et transparente, avec son reflet */
const bulle = (r: number) => {
	const deja = BULLES.get(r); if (deja) return deja; const c = toileDe(2 * r + 4, 2 * r + 4), x = c.getContext('2d')!, m = r + 2;
	const g = x.createRadialGradient(m, m, r * 0.5, m, m, r); g.addColorStop(0, 'rgba(210,240,255,.05)'); g.addColorStop(0.72, 'rgba(190,232,255,.16)'); g.addColorStop(1, 'rgba(232,250,255,.85)'); x.fillStyle = g; x.beginPath(); x.arc(m, m, r, 0, 7); x.fill();
	x.strokeStyle = '#ffffff'; x.lineWidth = Math.max(1, r * 0.16); x.lineCap = 'round'; x.beginPath(); x.arc(m, m, r * 0.68, 3.5, 4.5); x.stroke(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(m + r * 0.42, m + r * 0.44, r * 0.10, 0, 7); x.fill(); BULLES.set(r, c); return c;
};
const EAU = {haut: '#4fb0d8', milieu: '#1c6c9c', bas: '#0a3554'};
/** sous l'eau : la surface vue d'en dessous, des bulles qui montent, du plancton qui dérive */
const SousLeau: React.FC = () => {
	const t = useTempsFilm();
	return (
		<AbsoluteFill style={{background: `linear-gradient(180deg, ${EAU.haut} 0%, ${EAU.haut} 17.5%, ${EAU.milieu} 50%, ${EAU.bas} 100%)`}}>
			<svg width={1080} height={1920} style={S0}><g transform="translate(0 340) scale(1 -1)"><MerSVG t={t * 0.7} y={0} h={420} couleurs={{eau: '#2f8fbd', ciel: '#8fd8f2', haut: '#d9f7ff', air: EAU.haut, brillant: '#f2fdff'}} lune={null} agitee={0.8} brille={0} res={0.4} /></g></svg>
			<Toile l={1080} h={1920} cle={t} peindre={(g) => {
				for (let i = 0; i < 70; i++) { const q = 0.35 + hasard(i + 3) * 0.65, x = ((hasard(i + 5) * 1200 + t * (6 + 10 * q)) % 1200) - 60, y = (hasard(i + 8) * 1900 + 22 * Math.sin(t * 0.5 + i)) % 1920; g.fillStyle = `rgba(214,240,255,${(0.10 + 0.22 * q).toFixed(2)})`; g.beginPath(); g.arc(x, y, 0.8 + 1.8 * q, 0, 7); g.fill(); }
				for (let i = 0; i < 26; i++) { const r = [4, 6, 9, 14][i % 4], q = (t * (0.045 + 0.05 * hasard(i + 2)) + hasard(i)) % 1; g.drawImage(bulle(r), hasard(i + 5) * 1080 + (10 + r) * Math.sin(t * 2.1 + i), 1960 - q * 2040); }
			}} />
		</AbsoluteFill>
	);
};
/** le papier bleu des plans d'architecte : ses fibres, ses plis, son quadrillage */
const papierBleu = (g: CanvasRenderingContext2D) => {
	g.fillStyle = '#1b5698'; g.fillRect(0, 0, 1080, 1920);
	const n = toileDe(540, 960), x = n.getContext('2d')!, d = x.createImageData(540, 960); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const v = (s >> 16) & 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 15; } x.putImageData(d, 0, 0); g.drawImage(n, 0, 0, 1080, 1920);
	for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,.035)' : 'rgba(4,20,50,.07)'; g.fillRect(i * 360, j * 480, 360, 480); }
	const trait = (a: number, b: number, c: number, e: number, w: number, o: number) => { g.strokeStyle = `rgba(226,240,255,${o})`; g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); };
	for (let q = 40; q < 1080; q += 40) trait(q, 0, q, 1920, q % 200 ? 1.2 : 2.4, q % 200 ? 0.10 : 0.22); for (let q = 40; q < 1920; q += 40) trait(0, q, 1080, q, q % 200 ? 1.2 : 2.4, q % 200 ? 0.10 : 0.22);
	const pli = (v: boolean, q: number) => { const G = v ? g.createLinearGradient(q - 34, 0, q + 34, 0) : g.createLinearGradient(0, q - 34, 0, q + 34); G.addColorStop(0, 'rgba(3,18,48,0)'); G.addColorStop(0.47, 'rgba(3,18,48,.34)'); G.addColorStop(0.5, 'rgba(235,245,255,.42)'); G.addColorStop(0.55, 'rgba(235,245,255,.12)'); G.addColorStop(1, 'rgba(235,245,255,0)'); g.fillStyle = G; if (v) g.fillRect(q - 34, 0, 68, 1920); else g.fillRect(0, q - 34, 1080, 68); };
	pli(true, 360); pli(true, 720); pli(false, 480); pli(false, 960); pli(false, 1440);
};
const PlanBleu: React.FC = () => (
	<AbsoluteFill style={{background: '#1b5698'}}>
		<Toile l={1080} h={1920} cle="plan" peindre={papierBleu} />
		<div style={{position: 'absolute', left: 150, top: 1790, transform: 'rotate(-38deg)'}}><OmbreSol l={330} h={70} force={0.4} style={{left: -150, top: 6}} /><Emo e="✏️" taille={330} style={{position: 'absolute', left: -165, top: -190}} /></div>
		<div style={{position: 'absolute', left: 960, top: 1760}}><OmbreSol l={360} h={150} force={0.35} style={{left: -170, top: -20}} /><Emo e="📐" taille={360} style={{position: 'absolute', left: -190, top: -200, transform: 'rotate(8deg)'}} /></div>
	</AbsoluteFill>
);
const Ciel: React.FC<{fond: FondEtsi}> = ({fond}) => {
	const t = useTempsFilm();
	if (fond === 'jour' || fond === 'aube') return <PhotoCiel vue={fond === 'aube' ? 'soir' : 'jour'} />;
	if (fond === 'ocean') return <SousLeau />;
	if (fond === 'plan') return <PlanBleu />;
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: '#05091a'}}>
			<CielReel vue={fond === 'nuit' ? 'etoiles' : 'ciel'} />
			{fond === 'espace' && <svg width={1080} height={1920} style={S0}><Lieu nom="sol-lune" x={540 - 26 * Math.sin(t * 0.12)} y={1690} s={1.06} /></svg>}
		</AbsoluteFill>
	);
};

// ---------- les textes : en lettres épaisses, posées dans l'image ----------
/** où couper la question et à quelle taille : ses lignes sont gardées ; une ligne trop longue passe sur une de plus plutôt que de devenir minuscule */
const composer = (question: string, taille: number) => {
	const L = question.split('\n').map((l) => l.trim()).filter(Boolean), T = Math.min(...L.map((l) => tailleQuiTient(l, 960, taille, 1))); if (T >= taille * 0.72) return {lignes: L.map((l) => l.split(/\s+/)), taille: T};
	const mots = L.join(' ').split(/\s+/); for (let n = L.length; n < 5; n++) { const c = tailleQuiTient(mots.join(' '), 960, taille, n); if (c < taille * 0.66 && n < 4) continue; const o = equilibre(mots, c, 960), R: string[][] = [[]]; mots.forEach((m, i) => { if (o.has(i)) R.push([]); R[R.length - 1].push(m); }); return {lignes: R, taille: c}; }
	return {lignes: L.map((l) => l.split(/\s+/)), taille: T};
};
/** la question en haut : sa petite étiquette (« QUESTION FOLLE ») puis la question ; `accent` prend la couleur de la chaîne */
const Question: React.FC<{texte: string; accent?: string; kicker?: string; debut: number; taille: number; clair: boolean}> = ({texte, accent, kicker, debut, taille, clair}) => {
	const t = useTA(), kk = ressortA(t, debut, 200, 15), Q = useMemo(() => composer(insec(texte), taille), [texte, taille]), tout = Q.lignes.map((l) => l.join(' ')).join(' '), a = accent ? tout.indexOf(insec(accent).split(/\s+/).join(' ')) : -1, b = a >= 0 ? a + insec(accent!).split(/\s+/).join(' ').length : -1;
	let ou = 0, rang = 0;
	return (
		// 3.17 (essai « eau-titanic ») : l'étiquette du haut commence à 190 px, sous les onglets des applications
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 190, pointerEvents: 'none'}}>
			{kicker && <div style={{height: 42, display: 'flex', alignItems: 'center'}}><div style={{position: 'relative', zIndex: 0, padding: '5px 22px', transform: `scale(${kk.toFixed(4)})`, fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 27, lineHeight: 1.15, letterSpacing: 4, color: '#ffffff', textTransform: 'uppercase', whiteSpace: 'nowrap'}}><PlaqueDerriere v={{couleur: '#2f55b8', ep: 7, biseau: 5, ombre: 10}} rayon={20} marge={[0, 0]} />{kicker}</div></div>}
			<div style={{marginTop: 6}}>
				{Q.lignes.map((l, j) => (
					<div key={j} style={{display: 'flex', justifyContent: 'center', alignItems: 'center', height: Math.round(Q.taille * 1.02), columnGap: Q.taille * 0.25, lineHeight: 1}}>
						{l.map((m, i) => { const d = ou; ou += m.length + 1; const fort = a >= 0 && d < b && d + m.length > a, u = t - debut - rang++ * 0.07, k = 1 - (1 - borne(u / 0.36)) ** 3, r = u > 0.36 ? 0.05 * Math.exp(-(u - 0.36) * 10) * Math.cos((u - 0.36) * 28) : 0;
							return <span key={i} style={{display: 'inline-block', opacity: borne(u / 0.07), transformOrigin: '50% 100%', transform: `translateY(${((1 - k) * -80).toFixed(1)}px) scale(${(1 + r).toFixed(4)}, ${(1 - r).toFixed(4)})`}}><Relief texte={m} taille={Q.taille} couleur={fort ? ACCENT : '#ffffff'} cote={fort ? undefined : clair ? '#1c427f' : '#5868a4'} serre={-1} /></span>; })}
					</div>
				))}
			</div>
		</AbsoluteFill>
	);
};

/** l'étiquette du temps qui passe (« + 1 NUIT », « DANS 1 MILLION D'ANNÉES ») : une plaque et son sablier, qui se retourne */
const Temps: React.FC<{texte: string; y: number; debut: number}> = ({texte, y, debut}) => {
	const t = useTA(), k = ressortA(t, debut, 230, 12), n = Math.floor(t / 1.9), u = borne((t / 1.9 - n) * 1.9 / 0.45), tour = 180 * (n + (1 - (1 - u) ** 3)) - 180;
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, pointerEvents: 'none'}}>
			<div style={{position: 'relative', zIndex: 0, transform: `scale(${k})`, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 32px 10px 74px', background: 'transparent', color: SUR_ACCENT, fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 32, lineHeight: 1.25, letterSpacing: 2, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>
				<PlaqueDerriere v={{couleur: ACCENT, ep: 11, biseau: 7, ombre: 14}} rayon={26} marge={[0, 0]} />
				<Emo e="⏳" taille={70} style={{position: 'absolute', left: 2, top: -5, transform: `rotate(${tour.toFixed(1)}deg)`}} />{texte}
			</div>
		</AbsoluteFill>
	);
};

/** le constat, en gros : une ligne puis la partie forte dans la couleur de la chaîne (« Les marées deviendraient / bien plus faibles ») */
const Constat: React.FC<{texte: string; fort?: string; y: number; debut: number; clair: boolean}> = ({texte, fort, y, debut, clair}) => {
	const t = useTA(), kf = ressortA(t, debut + 0.35, 200, 12);
	// 3.34 : aussi grand que sa plus longue ligne le permet, et jamais dans la bande des sous-titres (« après la pleine lune » passait dessous)
	const long = Math.max(texte.length, (fort || '').length), taille = Math.max(50, Math.min(72, Math.floor(830 / (0.55 * Math.max(1, long))))), lignes = [texte, fort || ''].reduce((s, x) => s + (x ? Math.ceil((x.length * taille * 0.55) / 860) : 0), 0);
	const haut = Math.min(y, Math.round(1378 - lignes * taille * 1.08));
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: haut, pointerEvents: 'none'}}>
			<div style={{width: 830, lineHeight: 1, opacity: t < debut - 0.02 ? 0 : 1}}>
				<TitreRelief texte={insec(texte)} t={t - debut} taille={taille} l={830} cote={clair ? '#1c427f' : '#5868a4'} />
				{fort && <div style={{marginTop: taille * 0.12, transform: `scale(${(0.8 + 0.2 * kf).toFixed(4)})`, opacity: t < debut + 0.33 ? 0 : 1}}><TitreRelief texte={insec(fort)} t={t - debut - 0.35} taille={Math.min(taille * 1.12, tailleQuiTient(insec(fort), 830, taille * 1.12, 2))} l={830} couleur={ACCENT} /></div>}
			</div>
		</AbsoluteFill>
	);
};

/**
 * Le plan « Et si… ». `question` (avec `accent` en couleur et `kicker` au-dessus) reste en haut ; `temps` = l'étiquette du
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
			{temps && <Temps texte={temps} y={question ? Math.max(420, Math.round(212 + (kicker ? 36 : 0) + question.split('\n').length * questionTaille * 0.98 + questionTaille * 0.14)) : 190} debut={tempsDebut} />}
			{constat && <Constat texte={constat.texte} fort={constat.fort} y={constat.y ?? 1080} debut={constat.debut ?? 0.4} clair={clair} />}
			{fl > 0 && <AbsoluteFill style={{background: '#fff', opacity: fl * 0.8}} />}
		</AbsoluteFill>
	);
};

// ---------- les astres : leurs vraies images, tournées en boule ----------
/** l'eau des marées : une enveloppe ronde et brillante autour de la planète, étirée vers la Lune */
const Maree: React.FC<{R: number; m: number; angle: number; t: number}> = ({R, m, angle, t}) => {
	const a = R * (1 + 0.42 * m), b = R * (1 + 0.1 * m), id = `eau-${Math.round(R)}`, bord = useMemo(() => Array.from({length: 91}).map((_, i) => i / 90 * Math.PI * 2), []), arc = (de: number, vers: number, k: number) => { const p = (u: number) => `${(Math.cos(u) * a * k).toFixed(1)} ${(Math.sin(u) * b * k).toFixed(1)}`; return `M${p(de)} A${(a * k).toFixed(1)} ${(b * k).toFixed(1)} 0 0 1 ${p(vers)}`; };
	return (
		<g transform={`rotate(${angle})`}>
			<defs><radialGradient id={id}><stop offset="0.6" stopColor="#4aa8f0" stopOpacity={0.02} /><stop offset="0.84" stopColor="#4aa8f0" stopOpacity={0.30} /><stop offset="0.96" stopColor="#8fd2ff" stopOpacity={0.62} /><stop offset="1" stopColor="#e2f5ff" stopOpacity={0.95} /></radialGradient></defs>
			<path d={'M' + bord.map((u) => { const w = 1 + 0.006 * Math.sin(u * 13 + t * 2.4) + 0.004 * Math.sin(u * 21 - t * 3.1); return `${(Math.cos(u) * a * w).toFixed(1)} ${(Math.sin(u) * b * w).toFixed(1)}`; }).join('L') + 'Z'} fill={`url(#${id})`} />
			<path d={arc(3.75, 4.55, 0.95)} fill="none" stroke="#ffffff" strokeOpacity={0.9} strokeWidth={R * 0.032} strokeLinecap="round" /><path d={arc(4.68, 4.76, 0.95)} fill="none" stroke="#ffffff" strokeOpacity={0.9} strokeWidth={R * 0.032} strokeLinecap="round" /><path d={arc(0.5, 1.15, 0.955)} fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={R * 0.02} strokeLinecap="round" />
		</g>
	);
};
/**
 * La Terre vue de l'espace, la vraie : océans, continents qui tournent, villes allumées du côté de la nuit.
 * `maree` = l'eau des marées qui se bombe (0 à 1) ; `axe` = inclinaison de l'axe en degrés (montre l'axe) ;
 * `nuit` = côté à l'ombre (0 à 1) ; `chaleur` = elle roussit (0 à 1) ; `glace` = les calottes blanches descendent (0 à 1).
 */
export const Terre: React.FC<{x?: Anime; y?: Anime; r?: Anime; vitesse?: number; maree?: Anime; mareeAngle?: number; axe?: Anime; nuit?: number; chaleur?: Anime; glace?: Anime; debut?: number; halo?: boolean; depart?: number}> = ({x = 440, y = 760, r = 230, vitesse = 0.06, maree, mareeAngle = -25, axe, nuit = 0.8, chaleur = 0, glace = 0, debut, depart = 0}) => {
	const t = useTA(), Rm = auPlus(r, 230), k = (val(r, t, 230) / Rm) * (debut === undefined ? 1 : ressortA(t, debut, 120, 14)), m = val(maree, t, 0), ax = axe !== undefined ? val(axe, t, 23) : null, B = Rm * 1.4;
	return (
		<g transform={`translate(${val(x, t, 440)} ${val(y, t, 760)}) scale(${k.toFixed(4)})`}>
			{ax !== null && <Ici>
				<Chapelet d={`M0 ${-Rm * 1.5} V${-Rm * 1.06}`} k={1} r={Math.max(3, Rm * 0.017)} couleur="#dfe8ff" />
				<div style={{position: 'absolute', left: 0, top: 0, transform: `rotate(${ax.toFixed(2)}deg)`}}><FormeRelief d={`M${-Rm * 0.028} ${-B}H${Rm * 0.028}V${B}H${-Rm * 0.028}Z`} v={{couleur: ACCENT, ep: 4, biseau: Rm * 0.026, matiere: 'metal', ombre: 0}} /><Bille r={Rm * 0.075} couleur={ACCENT} style={{left: 0, top: -B}} /><Bille r={Rm * 0.075} couleur={ACCENT} style={{left: 0, top: B}} /></div>
			</Ici>}
			<Ici><Astre nom="terre" r={Rm} depart={depart} tourne={vitesse * 82} penche={ax === null ? -14 : Math.round(ax * 2) / 2} ambiance={0.05 + (1 - nuit) * 0.55} glace={Math.round(val(glace, t, 0) * 50) / 50} chaleur={Math.round(val(chaleur, t, 0) * 50) / 50} /></Ici>
			{m > 0.01 && <Maree R={Rm} m={m} angle={mareeAngle} t={t} />}
			{ax !== null && <g><path d={`M0 ${-Rm * 1.24}A${Rm * 1.24} ${Rm * 1.24} 0 0 ${ax >= 0 ? 1 : 0} ${(Rm * 1.24 * Math.sin((ax * Math.PI) / 180)).toFixed(1)} ${(-Rm * 1.24 * Math.cos((ax * Math.PI) / 180)).toFixed(1)}`} fill="none" stroke={ACCENT} strokeWidth={Rm * 0.03} strokeLinecap="round" /><Ici x={Rm * (ax >= 0 ? -0.62 : 0.18)} y={-Rm * 1.52}><NombreRelief texte={`${Math.round(Math.abs(ax))}°`} taille={Rm * 0.27} couleur={ACCENT} style={{lineHeight: 1}} /></Ici></g>}
		</g>
	);
};

type Eclat = {cx: number; cy: number; p: [number, number][]; quand: number; n: number};
const CASSES = new Map<number, Eclat[]>();
/** la Lune découpée en morceaux de roche qui ne se ressemblent pas (chacun a ses voisins pour bords) */
const morceaux = (R: number): Eclat[] => {
	const deja = CASSES.get(R); if (deja) return deja; const G: [number, number][] = [], s = 0.25;
	for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const n = (j + 5) * 11 + i + 5, x = (i + (j % 2 ? 0.5 : 0) + (hasard(n) - 0.5) * 0.8) * s, y = (j * 0.9 + (hasard(n + 200) - 0.5) * 0.8) * s; if (Math.hypot(x, y) < 1.12) G.push([x, y]); }
	const E = G.map(([x, y], n) => {
		let P: [number, number][] = [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]];
		for (const [a, b] of G) { const dx = a - x, dy = b - y; if (!dx && !dy) continue; const c = (dx * (a + x) + dy * (b + y)) / 2, N: [number, number][] = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = p[0] * dx + p[1] * dy - c, v = q[0] * dx + q[1] * dy - c; if (u <= 0) N.push(p); if ((u < 0 && v > 0) || (u > 0 && v < 0)) { const w = u / (u - v); N.push([p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w]); } } P = N; if (!P.length) break; }
		return {cx: x * R, cy: y * R, p: P.map(([a, b]) => [(a - x) * R * 1.02, (b - y) * R * 1.02] as [number, number]), quand: (1 - x) / 2.3 + (hasard(n + 60) - 0.5) * 0.07, n};
	});
	CASSES.set(R, E); return E;
};
const LUNES = new Map<string, HTMLCanvasElement>();
const luneEntiere = (R: number, clarte: number) => { const cle = `${R}|${clarte}`, deja = LUNES.get(cle); if (deja) return deja; const c = toileDe(2 * R + 2, 2 * R + 2); if (!peindreAstre(c, {nom: 'lune', r: R, lumiere: [-0.5, -0.42, 0.76], penche: 0, tour: 0.522, ambiance: 0.05, teinte: [clarte, clarte, clarte * 1.02]})) return null; LUNES.set(cle, c); return c; };
/** la Lune, la vraie : `disparait` = [début, fin] : elle se brise en morceaux de roche qui partent vers la droite (ou `desagrege` fixe, 0 à 1) ;
 *  `fantome` = sa place vide, marquée par un rang de perles ; `lueur` = elle est plus ou moins éclairée */
export const Lune: React.FC<{x?: Anime; y?: Anime; r?: Anime; desagrege?: number; disparait?: [number, number]; fantome?: boolean; lueur?: number; debut?: number}> = ({x = 800, y = 575, r = 95, desagrege = 0, disparait, fantome, lueur = 0.4, debut}) => {
	const t = useTA(), R = Math.round(Math.min(330, auPlus(r, 95))), k = (val(r, t, 95) / R) * (debut === undefined ? 1 : ressortA(t, debut, 140, 14)), d = disparait ? entreA(t, disparait[0], disparait[1], 0, 1, Easing.in(Easing.quad)) : desagrege, la = useImages(['objets/astre-lune.webp']), ref = useRef<HTMLCanvasElement>(null);
	const G = -R - 24, H = -R * 3.4, l = Math.ceil(R * 6.4 + 24), h = Math.ceil(R * 5.4), clarte = Math.round((0.94 + 0.3 * lueur) * 20) / 20;
	useLayoutEffect(() => {
		const c = ref.current, L = la ? luneEntiere(R, clarte) : null; if (!c || !L) return; const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, l, h); g.setTransform(1, 0, 0, 1, -G, -H);
		if (d <= 0) { g.drawImage(L, -R - 1, -R - 1); return; } const E = morceaux(R), la1 = E.filter((e) => d < e.quand), partis = E.filter((e) => d >= e.quand), contour = (e: Eclat, dx: number, dy: number) => e.p.forEach(([a, b], i) => (i ? g.lineTo(a + dx, b + dy) : g.moveTo(a + dx, b + dy)));
		// ce qui tient encore : la tranche sombre de la roche, puis sa surface
		if (la1.length) { g.save(); g.beginPath(); g.arc(3, 2, R, 0, 7); g.clip(); g.fillStyle = '#26262d'; g.beginPath(); la1.forEach((e) => { contour(e, e.cx + R * 0.055, e.cy + R * 0.03); g.closePath(); }); g.fill(); g.restore(); g.save(); g.beginPath(); la1.forEach((e) => { contour(e, e.cx, e.cy); g.closePath(); }); g.clip(); g.drawImage(L, -R - 1, -R - 1); g.restore(); }
		const fin = 1 - borne((d - 0.84) / 0.16);
		for (const e of partis) {
			const age = (d - e.quand) * 3, z = Math.max(0, 1 - age * 0.62) * fin; if (z < 0.05) continue; const a = age * (hasard(e.n + 5) - 0.5) * 5;
			g.save(); g.translate(e.cx + age * R * (1.1 + 2.4 * hasard(e.n + 9)), e.cy - age * R * (0.2 + 1.1 * hasard(e.n + 3)) + Math.sin(e.n) * age * R * 0.5); g.rotate(a); g.scale(z, z); g.fillStyle = '#2b2b33'; g.beginPath(); contour(e, R * 0.05, R * 0.06); g.closePath(); g.fill();
			g.beginPath(); contour(e, 0, 0); g.closePath(); g.save(); g.clip(); g.drawImage(L, -R - 1 - e.cx * 0.86, -R - 1 - e.cy * 0.86); g.restore(); g.strokeStyle = 'rgba(236,238,246,.55)'; g.lineWidth = 1.2; g.stroke(); g.restore();
		}
		for (let i = 0; i < 150; i++) {
			const px = (hasard(i) * 2 - 1) * R, py = (hasard(i + 50) * 2 - 1) * Math.sqrt(Math.max(0, R * R - px * px)), q = (1 - px / R) / 2.3; if (d < q) continue; const age = (d - q) * 3, s = (0.9 + hasard(i + 7) * 3.4) * (1 - age * 0.6) * fin; if (s < 0.3) continue;
			g.fillStyle = ['#d9d9e2', '#a5a6b1', '#6c6d78'][i % 3]; g.beginPath(); g.arc(px + age * (120 + hasard(i + 9) * 260), py - age * (40 + hasard(i + 3) * 120) + Math.sin(i) * age * 60, s, 0, 7); g.fill();
		}
	});
	const rond = `M${-R} 0A${R} ${R} 0 0 1 ${R} 0A${R} ${R} 0 0 1 ${-R} 0`;
	return <g transform={`translate(${val(x, t, 800)} ${val(y, t, 575)}) scale(${k.toFixed(4)})`}><Ici>{fantome && <Chapelet d={rond} k={1} r={Math.max(2.6, R * 0.034)} couleur="#c3cdf0" style={{opacity: 0.35 + 0.55 * borne(d * 2.5)}} />}<canvas ref={ref} width={l} height={h} style={{position: 'absolute', left: G, top: H, width: l, height: h, maxWidth: 'none'}} /></Ici></g>;
};

/** le Soleil, le vrai : sa surface qui bouillonne */
export const SoleilEtsi: React.FC<{x?: Anime; y?: Anime; r?: Anime; debut?: number}> = ({x = 900, y = 400, r = 110, debut}) => {
	const t = useTA(), R = Math.min(330, auPlus(r, 110)), k = (val(r, t, 110) / R) * (debut === undefined ? 1 : ressortA(t, debut, 140, 14));
	return <g transform={`translate(${val(x, t, 900)} ${val(y, t, 400)}) scale(${k.toFixed(4)})`}><Ici><Astre nom="soleil" r={R} tourne={5} /></Ici></g>;
};

/** une orbite en perles (plus grosses devant, plus petites derrière) ; `corps` (un élément SVG) tourne dessus si `periode` > 0 (secondes par tour) */
export const Orbite: React.FC<{cx?: number; cy?: number; rx?: number; ry?: number; rot?: number; periode?: number; depart?: number; corps?: React.ReactNode; opacite?: number}> = ({cx = 440, cy = 760, rx = 430, ry = 380, rot = -8, periode = 0, depart = -0.6, corps, opacite = 0.35}) => {
	const t = useTA(), film = useTempsFilm(), a = depart + (periode ? (t / periode) * Math.PI * 2 : 0), r = (rot * Math.PI) / 180, ou = (u: number): [number, number] => { const px = Math.cos(u) * rx, py = Math.sin(u) * ry; return [px * Math.cos(r) - py * Math.sin(r), px * Math.sin(r) + py * Math.cos(r)]; }, D = Math.ceil(Math.hypot(rx, ry)) + 16, n = Math.max(24, Math.round((Math.PI * (rx + ry)) / 38)), [bx, by] = ou(a), ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => { const c = ref.current; if (!c) return; const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 2 * D, 2 * D); g.translate(D, D); for (let i = 0; i < n; i++) { const u = ((i + ((film * 0.5) % 1)) / n) * Math.PI * 2, [px, py] = ou(u), M = bille([3, 4, 5, 6][Math.min(3, Math.floor((1 + Math.sin(u)) * 2))], '#c6d2f8', 0); g.drawImage(M.c, px + M.x, py + M.y); } });
	return <g><Ici x={cx} y={cy}><canvas ref={ref} width={2 * D} height={2 * D} style={{position: 'absolute', left: -D, top: -D, maxWidth: 'none', opacity: borne(opacite * 2.4)}} /></Ici>{corps && <g transform={`translate(${cx + bx} ${cy + by})`}>{corps}</g>}</g>;
};

// ---------- les cartes et coupes ----------
const rect = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const Petit: React.FC<{texte: string; x: number; y: number; droite?: boolean; couleur?: string; encre?: string; taille?: number; k?: number}> = ({texte, x, y, droite, couleur = '#ffffff', encre = '#13284f', taille = 27, k = 1}) => <Ici x={x} y={y}><div style={{position: 'absolute', zIndex: 0, [droite ? 'right' : 'left']: droite ? 10 : 0, top: 0, padding: `${Math.round(taille * 0.16)}px ${Math.round(taille * 0.6)}px`, fontFamily: INSTRUMENT, fontWeight: 700, fontSize: taille, lineHeight: 1.2, color: encre, whiteSpace: 'nowrap', transform: `scale(${k.toFixed(3)})`, transformOrigin: droite ? '100% 50%' : '0% 50%', visibility: k > 0.01 ? undefined : 'hidden'}}><PlaqueDerriere v={{couleur, ep: 6, biseau: 4, ombre: 8}} rayon={14} marge={[0, 0]} />{texte}</div></Ici>;
/** une vitrine de musée avec son titre (« SUR LA PLAGE ») : les enfants sont dessinés dedans (coordonnées de la vitrine) */
export const CadreEtsi: React.FC<{x?: number; y?: number; w?: number; h?: number; titre?: string; debut?: number; children?: React.ReactNode}> = ({x = 70, y = 1100, w = 940, h = 420, titre, debut = 0, children}) => {
	const t = useTA(), k = ressortA(t, debut, 170, 15);
	if (t < debut - 0.05) return null;
	const id = `cadre-${x}-${y}`;
	return (
		<g transform={`translate(${x} ${y + (1 - k) * 200})`} opacity={Math.min(1, k * 2)}>
			<defs><clipPath id={id}><rect width={w} height={h} rx={26} /></clipPath><linearGradient id={`${id}-o`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#020612" stopOpacity={0.55} /><stop offset="1" stopColor="#020612" stopOpacity={0} /></linearGradient></defs>
			<rect width={w} height={h} rx={26} fill="#101c40" />
			<g clipPath={`url(#${id})`}>{children}<rect width={w} height={26} fill={`url(#${id}-o)`} /></g>
			<Ici><FormeRelief d={rect(-15, -15, w + 30, h + 30, 38) + rect(0, 0, w, h, 26)} v={{couleur: '#37519b', ep: 12, biseau: 8, ombre: 20}} /></Ici>
			{titre && <Petit texte={titre.toUpperCase()} x={24} y={22} couleur={ACCENT} encre={SUR_ACCENT} />}
		</g>
	);
};

const SOL_PLAGE = (u: number) => (u < 0.32 ? 0.4 : 0.4 + 3.3 * Math.min(1.12, (u - 0.32) / 0.68) ** 1.35), RIVAGE = (z: number) => 0.32 + 0.68 * Math.max(0, (z - 0.4) / 3.3) ** (1 / 1.35);
/** la plage en coupe : du vrai sable, une vraie eau qui monte jusqu'à `avant` puis redescend vers `apres` (0 = bas, 1 = haut de la plage) */
export const Plage: React.FC<{avant?: number; apres?: number; debut?: number; duree?: number; ligne?: string; legende?: string; bateau?: boolean; w?: number; h?: number}> = ({avant = 0.75, apres = 0.3, debut = 0.6, duree = 1.6, ligne = 'marée haute aujourd’hui', legende, bateau = true, w = 940, h = 420}) => {
	const t = useTA(), film = useTempsFilm(), la = useImages(['objets/lieu-plage.webp', 'objets/ciel-aube.webp']), ref = useRef<HTMLCanvasElement>(null), mer = useMemo(() => toileDe(10, 10), []);
	const niv = avant + (apres - avant) * entreA(t, debut, debut + duree, 0, 1, Easing.inOut(Easing.cubic)), yDe = (n: number) => h - 50 - n * (h - 170), zDe = (y: number) => ((h - y) / h) * 4.2, yMer = yDe(niv), yAvant = yDe(avant), z = zDe(yMer), xs = RIVAGE(z) * w;
	const fl = entreA(t, debut + duree * 0.6, debut + duree + 0.2), fond = (u: number): number => w / 2 + (u - w / 2) * 0.85, haut = (y: number) => h - ((0.84 + 0.85 * zDe(y)) / 4.2) * h;
	useLayoutEffect(() => {
		const c = ref.current, S = imageDe('objets/lieu-plage.webp'), C = imageDe('objets/ciel-aube.webp'); if (!c || !la || !S || !C) return; const g = c.getContext('2d')!; g.clearRect(0, 0, w, h);
		g.drawImage(C, 0, 1440, 1180, (1180 * h) / w, 0, 0, w, h); g.drawImage(S, 0, 0, w, h);
		const bord = (de: number, y: number) => { const P: [number, number][] = []; for (let i = 0; i <= 40; i++) { const u = (de + ((xs / w - de) * i) / 40) * w; P.push([u, h - (SOL_PLAGE(u / w) / 4.2) * h]); } return P.filter((p) => p[1] >= y - 0.5); };
		// le sable reste mouillé là où l'eau est passée
		if (niv < avant - 0.01) { const a = RIVAGE(zDe(yAvant)) * w; g.fillStyle = 'rgba(104,66,24,.30)'; g.beginPath(); g.moveTo(xs, yMer); for (let i = 0; i <= 20; i++) { const u = xs + ((a - xs) * i) / 20; g.lineTo(u, h - (SOL_PLAGE(u / w) / 4.2) * h); } for (let i = 20; i >= 0; i--) { const u = xs + ((a - xs) * i) / 20, y = h - (SOL_PLAGE(u / w) / 4.2) * h; g.lineTo(fond(u), haut(y)); } g.closePath(); g.fill(); }
		// le dessus de l'eau, qui s'éloigne, puis sa tranche, claire en haut et sombre au fond
		const yb = haut(yMer), vague = (u: number, a: number) => a * (Math.sin(u * 0.021 + film * 2.1) + 0.6 * Math.sin(u * 0.047 - film * 2.9)); peindreMer(mer, film, w, 230, 0.6, 0, {eau: '#1f86b4', ciel: '#a9dcf2', haut: '#e6f8ff', air: '#9fd3ea', brillant: '#ffffff'}, null, 0.7, 0);
		g.save(); g.beginPath(); g.moveTo(0, yb); for (let u = 0; u <= fond(xs); u += 14) g.lineTo(u, yb + vague(u + 90, 1.1)); g.lineTo(fond(xs), yb); g.lineTo(xs, yMer); g.lineTo(0, yMer + 3); g.closePath(); g.clip(); g.drawImage(mer, 0, mer.height * 0.32, mer.width, mer.height * 0.68, 0, yb - 3, w, yMer - yb + 8); g.restore();
		const G = g.createLinearGradient(0, yMer, 0, h); G.addColorStop(0, 'rgba(70,186,218,.80)'); G.addColorStop(0.3, 'rgba(22,122,176,.88)'); G.addColorStop(1, 'rgba(8,52,104,.96)'); g.fillStyle = G; g.beginPath(); g.moveTo(0, yMer + vague(0, 2)); for (let u = 0; u < xs - 6; u += 10) g.lineTo(u, yMer + vague(u, 2.2)); g.lineTo(xs, yMer); bord(0, yMer).reverse().forEach(([a, b]) => g.lineTo(a, b)); g.lineTo(0, h - (0.4 / 4.2) * h); g.closePath(); g.fill();
		g.strokeStyle = 'rgba(240,252,255,.95)'; g.lineWidth = 4; g.lineJoin = g.lineCap = 'round'; g.beginPath(); for (let u = 0; u < xs - 6; u += 10) (u ? g.lineTo : g.moveTo).call(g, u, yMer + vague(u, 2.2)); g.lineTo(xs, yMer); g.stroke();
		// l'écume au bord du sable
		for (let q = 0; q < 2; q++) { g.strokeStyle = q ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.95)'; g.lineWidth = q ? 3 : 7; g.beginPath(); for (let i = 0; i <= 12; i++) { const f = i / 12, u = xs + (fond(xs) - xs) * f - q * 16 + 3.5 * Math.sin(i * 1.7 + film * 2.4), y = yMer + (yb - yMer) * f; i ? g.lineTo(u, y) : g.moveTo(u, y); } g.stroke(); }
		for (let i = 0; i < 12; i++) { const q = (film * (0.10 + 0.06 * hasard(i)) + hasard(i + 4)) % 1, u = hasard(i + 8) * xs * 0.9; g.globalAlpha = 0.7; g.drawImage(bulle(4), u, h - 60 - q * (h - 80 - yMer)); g.globalAlpha = 1; }
	});
	const ub = 0.73 * w, sol = h - (SOL_PLAGE(0.73) / 4.2) * h, flotte = Math.min(yMer - 4, sol), pose = borne((yMer - sol + 26) / 40);
	return (
		<g>
			<Ici><canvas ref={ref} width={w} height={h} style={{position: 'absolute', left: 0, top: 0, maxWidth: 'none'}} />
				<div style={{position: 'absolute', left: (0.885 + 0.012 * Math.sin(film * 0.8)) * w, top: h - (SOL_PLAGE(0.885) / 4.2) * h - 6, transform: `rotate(${(-26 + 3 * Math.sin(film * 6)).toFixed(1)}deg)`}}><Debout e="🦀" h={h * 0.15} ombre={0.35} /></div>
				{bateau && <div style={{position: 'absolute', left: ub, top: flotte + 10 + 3 * Math.sin(film * 2) * (1 - pose), transform: `rotate(${(-17 * pose + Math.sin(film * 1.7) * 3 * (1 - pose)).toFixed(2)}deg)`}}><Debout e="⛵" h={h * 0.30} ombre={0.3 * pose} /></div>}
				<Chapelet d={`M8 ${yAvant}H${RIVAGE(zDe(yAvant)) * w - 20}`} k={1} r={5} pas={19} couleur="#ffffff" />
			</Ici>
			<Petit texte={ligne} x={22} y={yAvant - 50} />
			{legende && <Petit texte={legende} x={22} y={yMer - 52} k={fl} couleur={ACCENT} encre={SUR_ACCENT} />}
			{fl > 0 && yMer - yAvant > 40 && <Ici x={w * 0.47} y={yAvant + 14}><div style={{position: 'absolute', transform: `scale(${fl.toFixed(3)}) translateY(${(3 * Math.sin(t * 5)).toFixed(1)}px)`, transformOrigin: '0 0'}}><FormeRelief d={((q) => `M-9 0H9V${q - 26}H25L0 ${q}L-25 ${q - 26}H-9Z`)(Math.round((yDe(apres) - yAvant - 24) / 4) * 4)} v={{couleur: ACCENT, ep: 7, biseau: 5, ombre: 9}} /></div></Ici>}
		</g>
	);
};

const MATIERES = ['terre', 'roche', 'lave', 'metal'], matiereDe = (nom: string, i: number) => (/noyau (ext|liq)|magma|lave|fondu/i.test(nom) ? 'lave' : /noyau|graine|fer|m[ée]tal/i.test(nom) ? 'metal' : /cro[ûu]te|terre|argile|sable|boue|humus|sol\b/i.test(nom) ? 'terre' : /manteau|roche|granit|calcaire|pierre/i.test(nom) ? 'roche' : MATIERES[i % 4]);
/** une coupe du sol dans de vraies roches, couche par couche (`couches` du haut vers le bas), avec un forage qui descend jusqu'à `trou` (0 à 1) */
export const CoupeSol: React.FC<{couches?: {nom: string; couleur: string; part: number}[]; trou?: Anime; w?: number; h?: number; debut?: number}> = ({couches = [{nom: 'croûte', couleur: '#a0703a', part: 0.15}, {nom: 'manteau', couleur: '#e0632a', part: 0.45}, {nom: 'noyau externe', couleur: '#ffb02e', part: 0.25}, {nom: 'noyau interne', couleur: '#ffe08a', part: 0.15}], trou, w = 940, h = 420, debut = 0}) => {
	const t = useTA(), film = useTempsFilm(), H = h - 100, tr = val(trou, t, 0), noms = MATIERES.map((m) => `objets/tex-${m}.webp`), la = useImages(noms), ref = useRef<HTMLCanvasElement>(null), cle = couches.map((c) => c.nom + c.couleur + c.part).join('|') + w + h;
	const L = useMemo(() => {
		if (!la) return null; let y0 = 90; return couches.map((c, i) => {
			const hh = c.part * H, y = y0; y0 += hh; const C = toileDe(w, Math.ceil(hh + 24)), g = C.getContext('2d')!, m = imageDe(`objets/tex-${matiereDe(c.nom, i)}.webp`)!; g.beginPath(); g.moveTo(0, C.height); for (let u = 0; u <= w; u += 10) g.lineTo(u, 11 + 6 * Math.sin(u * 0.021 + i * 2.1) + 3.4 * Math.sin(u * 0.067 + i) + 1.6 * Math.sin(u * 0.19)); g.lineTo(w, C.height); g.closePath(); g.save(); g.clip();
			for (let a = -((i * 137) % 300); a < w; a += 380) for (let b = -((i * 91) % 200); b < C.height; b += 380) g.drawImage(m, a, b, 380.5, 380.5); g.globalCompositeOperation = 'multiply'; g.fillStyle = melange(c.couleur, '#ffffff', 0.12); g.fillRect(0, 0, w, C.height); g.globalCompositeOperation = 'source-over'; const G = g.createLinearGradient(0, 6, 0, 52); G.addColorStop(0, 'rgba(20,8,0,.62)'); G.addColorStop(1, 'rgba(20,8,0,0)'); g.fillStyle = G; g.fillRect(0, 0, w, 56); g.restore(); return {C, y: y - 12, hh, nom: c.nom, milieu: y + hh / 2};
		});
	}, [la, cle]);
	const xf = Math.round(w * 0.3), bas = 60 + tr * (H + 22);
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !L) return; const g = c.getContext('2d')!; g.clearRect(0, 0, w, h); L.forEach((q, i) => { const k = entreA(t, debut + i * 0.25, debut + 0.45 + i * 0.25); if (k > 0) g.drawImage(q.C, 0, 0, Math.max(1, w * k), q.C.height, 0, q.y, Math.max(1, w * k), q.C.height); });
		// l'herbe
		const T = g.createLinearGradient(0, 58, 0, 104); T.addColorStop(0, '#5f8f35'); T.addColorStop(1, '#3c5a22'); g.fillStyle = T; g.beginPath(); g.moveTo(0, 70); g.lineTo(w, 70); g.lineTo(w, 92); for (let u = w; u >= 0; u -= 12) g.lineTo(u, 92 + 5 * Math.sin(u * 0.05) + 3 * Math.sin(u * 0.17)); g.closePath(); g.fill();
		for (let i = 0; i < w / 3; i++) { const u = i * 3 + hasard(i) * 4, q = 10 + 16 * hasard(i + 31), v = (hasard(i + 7) - 0.5) * 9 + 2.2 * Math.sin(film * 1.6 + u * 0.02); g.strokeStyle = ['#7fb244', '#5c8f31', '#94c456', '#4a7628'][i % 4]; g.lineWidth = 2.2; g.beginPath(); g.moveTo(u, 80); g.quadraticCurveTo(u + v * 0.3, 76 - q * 0.5, u + v, 78 - q); g.stroke(); }
		if (tr <= 0) return;
		// le trou, la tige d'acier et sa tête qui tourne, les éclats de roche
		g.fillStyle = '#120a06'; g.beginPath(); g.roundRect(xf - 32, 56, 64, bas - 56, [0, 0, 18, 18]); g.fill(); const A = g.createLinearGradient(xf - 18, 0, xf + 18, 0); [[0, '#3c4454'], [0.22, '#aeb8c8'], [0.36, '#f4f7fb'], [0.55, '#8d97a8'], [1, '#2a303c']].forEach(([q, k]) => A.addColorStop(q as number, k as string)); g.fillStyle = A; g.fillRect(xf - 18, 0, 36, bas - 40);
		g.save(); g.beginPath(); g.rect(xf - 18, 0, 36, bas - 40); g.clip(); g.strokeStyle = 'rgba(18,24,36,.55)'; g.lineWidth = 7; for (let y = -60 + ((film * 90) % 46); y < bas; y += 46) { g.beginPath(); g.moveTo(xf - 20, y); g.lineTo(xf + 20, y + 24); g.stroke(); } g.restore();
		const K = moule('tete-forage', [-30, -46, 60, 78], (x) => { x.beginPath(); x.moveTo(-30, -46); x.lineTo(30, -46); x.lineTo(24, -10); x.lineTo(0, 32); x.lineTo(-24, -10); x.closePath(); x.fill(); }, {couleur: ACCENT, ep: 5, biseau: 9, matiere: 'metal', ombre: 6}); g.drawImage(K.c, xf + K.x, bas + K.y - 6);
		g.save(); g.beginPath(); g.moveTo(xf - 28, bas - 50); g.lineTo(xf + 28, bas - 50); g.lineTo(xf + 22, bas - 16); g.lineTo(xf, bas + 24); g.lineTo(xf - 22, bas - 16); g.closePath(); g.clip(); g.strokeStyle = 'rgba(30,16,0,.5)'; g.lineWidth = 5; for (let y = -30 + ((film * 70) % 20); y < 90; y += 20) { g.beginPath(); g.moveTo(xf - 32, bas - 60 + y); g.lineTo(xf + 32, bas - 40 + y); g.stroke(); } g.restore();
		if (tr < 0.995 && Array.isArray(trou)) for (let i = 0; i < 16; i++) { const q = (film * (1.5 + hasard(i)) + hasard(i + 3)) % 1, s = i % 2 ? 1 : -1, u = xf + s * (26 + q * (30 + 60 * hasard(i + 6))), y = bas - 8 - Math.sin(q * 3.1) * (26 + 40 * hasard(i + 9)) + q * 20; g.fillStyle = ['#7a4a22', '#c98a4a', '#40240e'][i % 3]; g.save(); g.translate(u, y); g.rotate(q * 7 + i); g.fillRect(-4, -3, 8 * (1 - q * 0.5), 6 * (1 - q * 0.5)); g.restore(); }
	});
	return <g><rect x={0} y={0} width={w} height={h} fill="#8fc4ec" /><Ici><canvas ref={ref} width={w} height={h} style={{position: 'absolute', left: 0, top: 0, maxWidth: 'none'}} /></Ici>{L && L.map((q, i) => { const s = Math.max(20, Math.min(30, q.hh * 0.5)); return <Petit key={i} droite texte={q.nom} x={w - 40} y={q.milieu - s * 0.76} taille={s} k={ressortA(t, debut + 0.2 + i * 0.25, 220, 15)} />; })}</g>;
};

const TOUR = Math.PI * 2, CADRANS = new Map<number, HTMLCanvasElement>();
/** le cadran d'une journée : la nuit en haut, l'aube à droite, le plein jour en bas, le soir à gauche, et ses 24 traits */
const cadran = (r: number) => {
	const deja = CADRANS.get(r); if (deja) return deja; const c = toileDe(2 * r, 2 * r), x = c.getContext('2d')!; x.translate(r, r); x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip();
	const G = x.createConicGradient(-Math.PI / 2, 0, 0); [[0, '#0c1740'], [0.17, '#20336f'], [0.235, '#c9637a'], [0.265, '#ffb27a'], [0.32, '#9ed2f4'], [0.5, '#5fb2ee'], [0.68, '#9ed2f4'], [0.735, '#ff9a63'], [0.765, '#a2508c'], [0.83, '#20336f'], [1, '#0c1740']].forEach(([a, b]) => G.addColorStop(a as number, b as string)); x.fillStyle = G; x.fillRect(-r, -r, 2 * r, 2 * r);
	for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (hasard(i) - 0.5) * 2.1, q = r * (0.3 + 0.62 * hasard(i + 40)); x.fillStyle = `rgba(255,255,255,${(0.4 + 0.6 * hasard(i + 9)).toFixed(2)})`; x.beginPath(); x.arc(Math.cos(a) * q, Math.sin(a) * q, 0.9 + 1.5 * hasard(i + 3), 0, 7); x.fill(); }
	for (let i = 0; i < 24; i++) { const a = (i / 24) * TOUR, g = i % 6 === 0; x.strokeStyle = '#ffffff'; x.lineWidth = g ? r * 0.034 : r * 0.014; x.lineCap = 'round'; x.beginPath(); x.moveTo(Math.sin(a) * r * 0.93, -Math.cos(a) * r * 0.93); x.lineTo(Math.sin(a) * r * (g ? 0.80 : 0.86), -Math.cos(a) * r * (g ? 0.80 : 0.86)); x.stroke(); }
	CADRANS.set(r, c); return c;
};
/** une horloge de 24 h : l'aiguille fait le tour de la journée ; `heures` = durée de la journée affichée (ex. 22) */
export const Horloge24: React.FC<{x?: number; y?: number; r?: number; heures?: Anime; debut?: number; legende?: string}> = ({x = 540, y = 800, r = 230, heures = 24, debut = 0, legende}) => {
	const t = useTA(), k = ressortA(t, debut, 160, 14), h = val(heures, t, 24), tour = entreA(t, debut + 0.3, debut + 2.3, 0, h / 24, Easing.inOut(Easing.cubic)), ref = useRef<HTMLCanvasElement>(null), f = r - 16;
	useLayoutEffect(() => {
		const c = ref.current; if (!c) return; const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 2 * f, 2 * f); g.drawImage(cadran(f), 0, 0); g.translate(f, f); if (tour >= 0.999) return;
		g.fillStyle = 'rgba(9,13,30,.80)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, f, -Math.PI / 2 + tour * TOUR, -Math.PI / 2 + TOUR); g.closePath(); g.fill();
	});
	return (
		<g transform={`translate(${x} ${y}) scale(${k})`}>
			<Ici>
				<canvas ref={ref} width={2 * f} height={2 * f} style={{position: 'absolute', left: -f, top: -f, maxWidth: 'none'}} />
				<FormeRelief d={`M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0ZM${-f} 0A${f} ${f} 0 1 0 ${f} 0A${f} ${f} 0 1 0 ${-f} 0Z`} v={{couleur: '#e9b44a', ep: 14, biseau: 9, matiere: 'metal', ombre: 22}} />
				<div style={{position: 'absolute', left: 0, top: 0, transform: `rotate(${(tour * 360).toFixed(2)}deg)`}}><FormeRelief d={`M${-r * 0.034} ${r * 0.16}L${-r * 0.034} ${-r * 0.5}L0 ${-r * 0.76}L${r * 0.034} ${-r * 0.5}L${r * 0.034} ${r * 0.16}Z`} v={{couleur: '#ffffff', ep: 5, biseau: 5, ombre: 9}} /></div>
				<Bille r={r * 0.085} couleur="#e9b44a" />
				<div style={{position: 'absolute', left: -r, top: r * 0.2, width: 2 * r, textAlign: 'center', lineHeight: 1}}><NombreRelief texte={`${Math.round(tour * 24)} h`} taille={r * 0.38} couleur="#ffffff" cote="#33509c" /></div>
				{legende && <div style={{position: 'absolute', left: -480, top: r + 44, width: 960, textAlign: 'center'}}><span style={{position: 'relative', zIndex: 0, display: 'inline-block', padding: '8px 26px', fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 36, lineHeight: 1.2, color: '#13284f'}}><PlaqueDerriere v={{couleur: '#ffffff', ep: 8, biseau: 5, ombre: 12}} rayon={18} marge={[0, 0]} />{legende}</span></div>}
			</Ici>
		</g>
	);
};

const EAU_LOIN: Heure = {mul: '#8fc7e6', sat: 0.8, gam: 1, air: '#2f86b4', voile: 0.32}, EAU_NUIT: Heure = {mul: '#6f9fd0', sat: 0.75, gam: 1.25, air: '#0f3c62', voile: 0.12}, TEL_QUEL: Heure = {mul: '#ffffff', sat: 1, gam: 1, air: '#000000', voile: 0};
/** un vrai récif de corail ; `ponte` = des œufs roses montent (0 = rien, 1 = plein) ; `lune` = la pleine lune, vue à travers l'eau */
export const Recif: React.FC<{ponte?: Anime; lune?: Anime; debut?: number; y?: number}> = ({ponte = 0, lune = 0, debut = 0, y = 1115}) => {
	const t = useTA(), film = useTempsFilm(), p = val(ponte, t, 0), l = val(lune, t, 0), k = entreA(t, debut, debut + 0.6), v = (i: number, a: number) => a * Math.sin(film * 0.9 + i * 1.7) + a * 0.4 * Math.sin(film * 1.7 + i);
	// un banc qui traverse : chacun ondule et bat de la queue
	const poisson = (i: number, loin: boolean) => { const sens = i % 5 < 3 ? 1 : -1, h = (loin ? 62 : 108) * (0.8 + 0.4 * hasard(i)), q = (film * (loin ? 0.045 : 0.07) * (0.8 + 0.4 * hasard(i + 4)) + hasard(i + 11)) % 1, px = sens > 0 ? -140 + 1360 * q : 1220 - 1360 * q, py = y - (loin ? 470 : 300) + 150 * (hasard(i + 21) - 0.5) + 16 * Math.sin(film * 1.6 + i), b = Math.sin(film * 9 + i * 2); return <div key={i} style={{position: 'absolute', left: px, top: py, opacity: loin ? 0.8 : 1, transform: `scaleX(${(-sens * (1 + 0.07 * b)).toFixed(3)}) skewY(${(2.4 * b).toFixed(2)}deg) rotate(${(4 * Math.sin(film * 1.3 + i)).toFixed(1)}deg)`}}><Emo e={['🐠', '🐟', '🐠', '🐡', '🐠'][i % 5]} taille={h} style={{position: 'absolute', left: -h / 2, top: -h / 2}} /></div>; };
	return (
		<g opacity={debut > 0 ? k : 1}>
			{l > 0.01 && <g opacity={l}><Ici x={852} y={560}><Astre nom="lune" r={92} tourne={0} depart={8} lumiere={[-0.3, -0.3, 0.92]} ambiance={0.16} teinte={[1.02, 1.12, 1.2]} style={{transform: `scale(${(1 + 0.014 * Math.sin(film * 2.1)).toFixed(4)}, ${(1 + 0.02 * Math.sin(film * 1.6 + 1)).toFixed(4)}) skewX(${(1.6 * Math.sin(film * 1.3)).toFixed(2)}deg)`}} /></Ici></g>}
			<Lieu nom="recif-loin" x={540} y={y - 10} s={1.02} heure={EAU_LOIN} />
			<Ici>{[0, 1, 2, 3, 4, 5].map((i) => poisson(i + 20, true))}</Ici>
			<Lieu nom="gorgone" x={300} y={y + 70} s={1.15} tourne={v(1, 2.2)} heure={TEL_QUEL} /><Lieu nom="algue-1" x={820} y={y + 60} s={0.95} tourne={v(2, 3.4)} heure={TEL_QUEL} /><Lieu nom="algue-2" x={96} y={y + 90} s={0.85} tourne={v(3, 3.4)} heure={TEL_QUEL} />
			<Lieu nom="recif" x={540} y={y + 30} s={1} heure={TEL_QUEL} />
			<Lieu nom="algue-1" x={1010} y={y + 210} s={1.1} tourne={v(4, 3)} miroir heure={TEL_QUEL} />
			<Ici>{[0, 1, 2, 3, 4].map((i) => poisson(i, false))}</Ici>
			{p > 0 && <Ici><Toile l={1080} h={1300} cle={[film, p]} peindre={(g) => { for (let i = 0; i < 110; i++) { if (hasard(i + 40) > p) continue; const q = (film * 0.12 + hasard(i)) % 1, r = [5, 7, 9, 11][i % 4], M = bille(r, '#ff9fbd', 0), a = Math.min(1, q * 8) * Math.min(1, (1 - q) * 5); g.globalAlpha = a; g.drawImage(M.c, 90 + hasard(i + 2) * 900 + Math.sin(q * 6 + i) * 24 + M.x, y + 40 - q * 760 + M.y); } g.globalAlpha = 1; }} /></Ici>}
		</g>
	);
};

/** un grand chiffre en relief posé dans la scène (« ×2 », « 22 h »), avec sa légende */
export const ChiffreEtsi: React.FC<{x?: number; y?: number; texte: string; legende?: string; debut?: number; couleur?: string; taille?: number}> = ({x = 540, y = 800, texte, legende, debut = 0, couleur = ACCENT, taille = 180}) => {
	const t = useTA(), k = ressortA(t, debut, 220, 11);
	if (t < debut - 0.05) return null;
	return (
		<g transform={`translate(${x} ${y}) scale(${k})`}>
			<Ici><div style={{position: 'absolute', left: -480, top: -taille * 0.8, width: 960, textAlign: 'center', lineHeight: 1}}><NombreRelief texte={texte} taille={taille} couleur={couleur} /></div>
				{legende && <div style={{position: 'absolute', left: -480, top: taille * 0.34, width: 960, textAlign: 'center'}}><span style={{position: 'relative', zIndex: 0, display: 'inline-block', padding: '6px 22px', fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 34, lineHeight: 1.2, color: '#13284f'}}><PlaqueDerriere v={{couleur: '#ffffff', ep: 7, biseau: 5, ombre: 10}} rayon={16} marge={[0, 0]} />{legende}</span></div>}</Ici>
		</g>
	);
};
/** un objet en relief posé debout dans la scène (un émoji : 🦖, 🌳, 🏠…), ses pieds en (x, y) ; `taille` = sa hauteur ; il se balance un peu */
export const ObjetEtsi: React.FC<{e: string; x?: number; y?: number; taille?: number; debut?: number; ombre?: number; balance?: number}> = ({e, x = 540, y = 1000, taille = 260, debut = 0, ombre = 0.35, balance = 1}) => {
	const t = useTA(), k = ressortA(t, debut, 190, 12); if (t < debut - 0.05) return null;
	return <g transform={`translate(${x} ${y}) scale(${k.toFixed(4)}) rotate(${(balance * 1.4 * Math.sin(t * 1.9 + x)).toFixed(2)})`}><Ici><Debout e={e} h={taille} ombre={ombre} /></Ici></g>;
};

/** les saisons qui s'emballent : un vrai thermomètre de verre qui monte et descend tout seul, et la saison qui change avec lui */
export const Saisons: React.FC<{x?: number; y?: number; debut?: number; fou?: Anime}> = ({x = 840, y = 820, debut = 0, fou = 1}) => {
	const t = useTA(), k = ressortA(t, debut, 180, 13), f = val(fou, t, 1), ph = t * (1.2 + 4 * f), niv = 0.5 + 0.42 * Math.sin(ph) * f, q = (((ph / TOUR + 0.125) % 1) + 1) % 1, quart = Math.floor(q * 4), u = borne((q * 4 - quart) * 5), chaud = niv > 0.5, c = chaud ? ['#ffb0a2', '#f0332c', '#a30f14'] : ['#c3e8ff', '#2f97ea', '#0f4f9c'], saut = 1 - (1 - u) ** 3;
	return (
		<g transform={`translate(${x} ${y}) scale(${k})`}>
			<defs><linearGradient id="therm-l"><stop offset="0" stopColor={c[2]} /><stop offset="0.3" stopColor={c[0]} /><stop offset="0.55" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient><radialGradient id="therm-b" cx="0.36" cy="0.32" r="0.75"><stop offset="0" stopColor={c[0]} /><stop offset="0.42" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></radialGradient></defs>
			<Ici><FormeRelief d={rect(-66, -228, 132, 456, 40)} v={{couleur: '#f4efe4', ep: 12, biseau: 8, ombre: 20}} /></Ici>
			{Array.from({length: 13}).map((_, i) => <path key={i} d={`M26 ${118 - i * 25}h${i % 3 ? 13 : 24}`} stroke="#46506a" strokeWidth={4} strokeLinecap="round" />)}
			<rect x={-19} y={-204} width={38} height={356} rx={19} fill="#cfdbe8" /><rect x={-13} y={-198} width={26} height={350} rx={13} fill="#8ea1b8" /><rect x={-13} y={118 - niv * 300} width={26} height={niv * 300 + 40} fill="url(#therm-l)" /><circle cy={160} r={44} fill="#cfdbe8" /><circle cy={160} r={38} fill="url(#therm-b)" />
			<path d="M-9 -186V96" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" opacity={0.85} /><path d="M-22 146A24 24 0 0 1 -6 136" stroke="#ffffff" strokeWidth={8} strokeLinecap="round" fill="none" />
			<Ici x={-176} y={90}><div style={{position: 'absolute', transform: `scale(${(0.3 + 0.7 * saut).toFixed(3)}) rotate(${((1 - saut) * -40).toFixed(1)}deg)`}}><Debout e={['🌸', '☀️', '🍂', '❄️'][quart]} h={150} /></div></Ici>
		</g>
	);
};

const CLAIR: Heure = {mul: '#d6e1ff', sat: 0.9, gam: 0.74, air: '#000000', voile: 0}, NOIR: Heure = {mul: '#4b5a8c', sat: 0.45, gam: 1.02, air: '#0a1020', voile: 0.14};
/** un vrai paysage la nuit (une petite maison au bord d'un lac, un arbre, des collines) éclairé par la Lune : `clair` de 1 (pleine lune) à 0 (noir) */
export const PaysageNuit: React.FC<{clair?: Anime; y?: number; lune?: boolean}> = ({clair = 1, y = 1100, lune = true}) => {
	const t = useTA(), film = useTempsFilm(), c = val(clair, t, 1, 0.9), H = y - 190, m = (a: string, b: string) => melange(b, a, c), feu = [{nom: 'rive-fenetre', force: 0.92 + 0.05 * Math.sin(film * 3.1)}], plan = (nom: string, py: number, s: number, L: {nom: string; force: number}[]) => <g><Lieu nom={nom} x={540} y={py} s={s} heure={NOIR} lumieres={L} />{c > 0.01 && <Lieu nom={nom} x={540} y={py} s={s} heure={CLAIR} lumieres={L} opacite={c} />}</g>;
	return (
		<g>
			{lune && <g opacity={borne(c * 1.2)}><Ici x={800} y={640}><Astre nom="lune" r={86} tourne={0} depart={8} lumiere={[-0.4, -0.3, 0.86]} ambiance={0.06} /></Ici></g>}
			{plan('collines', H + 14, 1.05, [])}
			<MerSVG t={film * 0.6} y={H} h={760} couleurs={{eau: m('#12305c', '#060b18'), ciel: m('#3e63a4', '#0b1224'), haut: m('#8fb2ec', '#141d34'), air: m('#38568c', '#0a1020'), brillant: '#eaf1ff'}} lune={c > 0.05 ? [800, H - 640] : null} agitee={0.35} brille={c} />
			{plan('rive', y + 30, 1.04, feu)}
		</g>
	);
};
