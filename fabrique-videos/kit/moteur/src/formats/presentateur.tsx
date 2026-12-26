// Le présentateur (style `presentateur`) : le personnage de la chaîne, créé par le client dans l'atelier du personnage
// (src/courante/personnage.json), présente la vidéo en grand, debout dans un décor, à côté d'un tableau où apparaissent les
// exemples. Sa bouche suit la voix (minutage.json), il cligne des yeux, il change de geste (montre, explique, lève l'index…)
// et d'expression ; ses paroles s'écrivent dans une bulle. Les temps sont ceux du plan (0 = début du plan).
// Zones (1080 × 1920) : titre 190-340, tableau 380-1020 (côté opposé au personnage), bulle qui finit à 1510, personnage 620-1900.
import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Img, staticFile, Easing} from 'remotion';
import personnageCourant from '../courante/personnage.json';
import {dessinerPersonnage, anglesPose, estGeste, etatGeste, GesteQuotidien} from '../personnage/dessin';
import {BALOO, BRICOLAGE, INSTRUMENT, useTA, useTempsVideo, usePolicesA, val, Anime, etat, Suite, ressortA, entreA, boucheA, hasard, insec, GROUPES_A, BAS_ST, tailleLigne} from './trait';
import {LARGE} from '../groupes';
import {Eclat, Particules, Reflet, corps, siClair, useArrivee, useTempsFilm} from '../vie';
import {pousse} from '../mouvement';

export type PosePres = 'repos' | 'parle' | 'montre' | 'explique' | 'bras_ouverts' | 'index' | 'pouce' | 'reflechit' | 'haussement' | GesteQuotidien;
export type ExpressionPres = 'neutre' | 'sourire' | 'content' | 'etonne' | 'rire' | 'serieux' | 'malicieux' | 'inquiet';
export type DecorPres = 'classe' | 'labo' | 'studio' | 'magasin' | 'cuisine' | 'bureau' | 'salon' | 'exterieur';

// ---------- les décors : le fond, et le tableau qui va avec (craie, feutre, écran, panneau) ----------
type Tableau = {fond: string; bord: string; encre: string; accent: string; police: string; ecran?: boolean};
const TABLEAUX: Record<DecorPres, Tableau> = {
	classe: {fond: '#2f4a3a', bord: '#9a6a3e', encre: '#f4f1e8', accent: '#ffd96a', police: BALOO},
	labo: {fond: '#fbfcfd', bord: '#9aa6b4', encre: '#1f4f9a', accent: '#d8343f', police: BRICOLAGE},
	studio: {fond: '#0d1226', bord: '#3fe0ff', encre: '#ffffff', accent: '#ffd23f', police: BRICOLAGE, ecran: true},
	magasin: {fond: '#ffd23f', bord: '#d8343f', encre: '#20161a', accent: '#d8343f', police: BALOO},
	cuisine: {fond: '#2b2b2e', bord: '#a77a4a', encre: '#f6f2ea', accent: '#ffb347', police: BALOO},
	bureau: {fond: '#ffffff', bord: '#5d6675', encre: '#22304a', accent: '#d8343f', police: BRICOLAGE},
	salon: {fond: '#111318', bord: '#2e3138', encre: '#ffffff', accent: '#7ee0a0', police: BRICOLAGE, ecran: true},
	exterieur: {fond: '#c48a55', bord: '#7a4e2a', encre: '#2e1a0c', accent: '#fff3c4', police: BALOO},
};
const TabCtx = createContext<Tableau>(TABLEAUX.classe);
export const useTableau = () => useContext(TabCtx);

const Fond: React.FC<{decor: DecorPres; t: number}> = ({decor, t}) => {
	const sol = 1700;
	const plancher = (c1: string, c2: string) => <><rect x={0} y={sol} width={1080} height={220} fill={c1} /><rect x={0} y={sol} width={1080} height={14} fill={c2} />{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M ${i * 220 - 60} ${sol + 14} L ${i * 260 - 300} 1920`} stroke={c2} strokeWidth={4} opacity={0.5} />)}</>;
	switch (decor) {
		case 'labo': return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<rect width={1080} height={1920} fill="#dfe9ef" />{Array.from({length: 22}).map((_, i) => <path key={i} d={`M 0 ${i * 90} H 1080`} stroke="#c9d6de" strokeWidth={3} />)}{Array.from({length: 12}).map((_, i) => <path key={'v' + i} d={`M ${i * 90 + (i % 2) * 45} 0 V 1920`} stroke="#c9d6de" strokeWidth={3} opacity={0.6} />)}
			<rect x={700} y={330} width={340} height={22} rx={6} fill="#8a96a5" />{[['#5ad1a0', 740, 120], ['#ff7a8a', 820, 90], ['#ffd23f', 900, 140], ['#6aa8ff', 980, 100]].map(([c, x, h], i) => <g key={i}><rect x={(x as number) - 22} y={330 - (h as number)} width={44} height={h as number} rx={14} fill="#fff" opacity={0.7} stroke="#7d8896" strokeWidth={4} /><rect x={(x as number) - 18} y={330 - (h as number) * 0.55} width={36} height={(h as number) * 0.55 - 4} rx={10} fill={c as string} opacity={0.85} /><circle cx={(x as number) - 6} cy={330 - (h as number) * 0.4 - ((t * 40 + i * 17) % 50)} r={5} fill="#fff" opacity={0.8} /></g>)}
			{plancher('#b9c4cf', '#9aa6b4')}</svg>;
		case 'studio': return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<defs><linearGradient id="stf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#141a36" /><stop offset="1" stopColor="#2a1f4d" /></linearGradient><radialGradient id="spot" cx=".5" cy="0" r="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient></defs>
			<rect width={1080} height={1920} fill="url(#stf)" />{[[180, -0.2], [880, 0.2]].map(([x, a], i) => <path key={i} d={`M ${(x as number) - 30} 0 L ${(x as number) + 30} 0 L ${(x as number) + 360 * (a as number) + 260} 1750 L ${(x as number) + 360 * (a as number) - 260} 1750 Z`} fill="url(#spot)" opacity={0.6 + 0.15 * Math.sin(t * 1.3 + i)} />)}
			{Array.from({length: 30}).map((_, i) => <circle key={i} cx={hasard(i) * 1080} cy={hasard(i + 50) * 1500} r={2 + hasard(i + 9) * 4} fill="#fff" opacity={0.15 + 0.2 * Math.abs(Math.sin(t * 2 + i))} />)}
			<ellipse cx={540} cy={1790} rx={620} ry={170} fill="#3b2f6e" /><ellipse cx={540} cy={1770} rx={460} ry={90} fill="#5a4aa0" opacity={0.6} /></svg>;
		case 'magasin': return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<rect width={1080} height={1920} fill="#fbe7c6" />
			{[300, 620, 940, 1260].map((y, r) => <g key={r}><rect x={0} y={y} width={1080} height={20} fill="#b07a4a" />{Array.from({length: 9}).map((_, i) => { const c = ['#ff6b4a', '#4aa3ff', '#5ad1a0', '#ffd23f', '#b07aff', '#ff8fc0'][(i + r * 2) % 6], h = 120 + hasard(i + r * 9) * 110; return <g key={i}><rect x={20 + i * 118} y={y - h} width={96} height={h} rx={8} fill={c} stroke="#5a3a20" strokeWidth={4} /><rect x={34 + i * 118} y={y - h + 20} width={68} height={22} rx={4} fill="#fff" opacity={0.7} /></g>; })}</g>)}
			<rect x={0} y={0} width={1080} height={1920} fill="#fbe7c6" opacity={0.35} />{plancher('#e8d1a8', '#c9a77a')}</svg>;
		case 'cuisine': return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<rect width={1080} height={1920} fill="#f3f0ea" />{Array.from({length: 22}).map((_, i) => <path key={i} d={`M 0 ${i * 80} H 1080`} stroke="#ddd6ca" strokeWidth={4} />)}{Array.from({length: 14}).map((_, i) => <path key={'v' + i} d={`M ${i * 80} 0 V 1920`} stroke="#ddd6ca" strokeWidth={4} />)}
			<rect x={700} y={360} width={320} height={16} rx={6} fill="#a77a4a" />{[[760, '#e86f4a'], [860, '#5ad1a0'], [960, '#ffd23f']].map(([x, c], i) => <g key={i}><rect x={(x as number) - 34} y={270} width={68} height={90} rx={14} fill={c as string} stroke="#5a3a20" strokeWidth={4} /><rect x={(x as number) - 22} y={250} width={44} height={22} rx={6} fill="#5a3a20" /></g>)}
			<rect x={0} y={1640} width={1080} height={280} fill="#a77a4a" /><rect x={0} y={1640} width={1080} height={26} fill="#c99868" /></svg>;
		case 'bureau': return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<rect width={1080} height={1920} fill="#e6e9f0" /><rect x={700} y={330} width={320} height={380} rx={10} fill="#9fd3ff" stroke="#5d6675" strokeWidth={10} />
			{[[720, 140], [790, 220], [860, 170], [930, 260], [990, 120]].map(([x, h], i) => <rect key={i} x={x} y={700 - h} width={60} height={h} fill="#7d8aa6" opacity={0.8} />)}<path d="M 860 330 V 710 M 700 520 H 1020" stroke="#5d6675" strokeWidth={8} />
			<circle cx={130} cy={1560} r={70} fill="#5ad1a0" /><rect x={95} y={1600} width={70} height={100} rx={10} fill="#c9724a" />{plancher('#c9cdd6', '#a8aebb')}</svg>;
		case 'salon': return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<rect width={1080} height={1920} fill="#f2e4d4" />{Array.from({length: 14}).map((_, i) => <rect key={i} x={i * 80} y={0} width={40} height={1700} fill="#ead7c3" />)}
			<path d="M 930 330 L 1010 330 L 1040 450 L 900 450 Z" fill="#ffd96a" stroke="#6b4a2a" strokeWidth={5} /><rect x={966} y={450} width={8} height={400} fill="#6b4a2a" /><ellipse cx={970} cy={470} rx={120} ry={30} fill="#ffe9a8" opacity={0.25 + 0.05 * Math.sin(t * 2)} />
			{plancher('#b98a5a', '#9a6e44')}</svg>;
		case 'exterieur': return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cc6ff" /><stop offset="1" stopColor="#d9f1ff" /></linearGradient></defs>
			<rect width={1080} height={1920} fill="url(#ciel)" /><circle cx={900} cy={420} r={90} fill="#fff3a8" />{[[200, 420], [620, 300], [860, 620]].map(([x, y], i) => <g key={i} transform={`translate(${(x as number) + Math.sin(t * 0.3 + i) * 30} ${y})`}><ellipse cx={0} cy={0} rx={110} ry={44} fill="#fff" /><ellipse cx={-50} cy={-26} rx={60} ry={40} fill="#fff" /><ellipse cx={40} cy={-30} rx={70} ry={46} fill="#fff" /></g>)}
			<path d="M 0 1300 Q 300 1150 600 1280 T 1080 1240 V 1920 H 0 Z" fill="#7cc46a" /><path d="M 0 1480 Q 400 1380 760 1470 T 1080 1450 V 1920 H 0 Z" fill="#5aa84f" /><rect x={0} y={1700} width={1080} height={220} fill="#4b9244" /></svg>;
		default: return <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
			<rect width={1080} height={1920} fill="#efe4cc" /><rect x={0} y={1420} width={1080} height={300} fill="#c49766" /><rect x={0} y={1420} width={1080} height={16} fill="#a87a4c" />
			<circle cx={930} cy={430} r={70} fill="#fff" stroke="#6b4a2a" strokeWidth={10} /><path d={`M 930 430 L ${930 + 40 * Math.sin(t * 0.5)} ${430 - 40 * Math.cos(t * 0.5)} M 930 430 L 960 440`} stroke="#2a1f1a" strokeWidth={8} strokeLinecap="round" />
			{['A', 'B', 'C', 'D', 'E', 'F'].map((l, i) => <g key={l}><rect x={700 + (i % 3) * 110} y={560 + Math.floor(i / 3) * 110} width={90} height={90} rx={12} fill={['#ff6b4a', '#4aa3ff', '#5ad1a0', '#ffd23f', '#b07aff', '#ff8fc0'][i]} /><text x={745 + (i % 3) * 110} y={622 + Math.floor(i / 3) * 110} textAnchor="middle" fontFamily={BALOO} fontSize={58} fontWeight={800} fill="#fff">{l}</text></g>)}
			{plancher('#b98a5a', '#9a6e44')}</svg>;
	}
};

// ---------- le personnage ----------
const lisse = (f: (t: number) => number, t: number) => (f(t) + f(t - 1 / 30) * 0.6 + f(t - 2 / 30) * 0.3) / 1.9;
export const Personnage: React.FC<{config?: Record<string, string>; pose?: Suite<PosePres>; expression?: Suite<ExpressionPres>; cote: number; x: number; y: number; largeur: number; regard?: Anime; parle?: boolean}> = ({config, pose = 'parle', expression = 'sourire', cote, x, y, largeur, regard, parle = true}) => {
	const t = useTA(), tv = useTempsVideo();
	const [p1, p0, d] = etat<PosePres>(pose, t, 'parle');
	const k = entreA(t, d, d + 0.38, 0, 1, Easing.inOut(Easing.cubic));
	// une pose de parole ou un geste du quotidien (cuisiner, lire, conduire…) : les bras passent de l'un à l'autre en douceur
	const brasDe = (p: string) => estGeste(p) ? etatGeste(config || personnageCourant, p, tv).bras : anglesPose(p, cote, tv);
	const a0 = brasDe(p0), a1 = brasDe(p1);
	const geste = estGeste(p1) ? p1 : estGeste(p0) ? p0 : undefined, gesteK = estGeste(p1) ? (estGeste(p0) ? 1 : k) : 1 - k;
	const mix = (u: any[], v: any[]) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, k < 0.5 ? u[2] : v[2]];
	const brasG = mix(a0.gauche, a1.gauche), brasD = mix(a0.droit, a1.droit);
	const [ex, , de] = etat<ExpressionPres>(expression, t, 'sourire');
	// la bouche : elle s'ouvre à chaque syllabe du mot dit (lissée pour ne pas claquer)
	const bouche = parle ? Math.min(1, lisse(boucheA, tv) * 0.9) : 0;
	// les yeux : un clignement toutes les 3 à 5 secondes
	const per = 3.1 + hasard(Math.floor(tv / 4.3)) * 1.8, ph = tv % per;
	const yeux = ph < 0.07 ? 0.25 : ph < 0.14 ? 0.05 : ph < 0.2 ? 0.45 : 1;
	const rg = val(regard, t, p1 === 'montre' ? cote * 0.85 : Math.sin(tv * 0.37) * 0.15, 0.3);
	const svg = dessinerPersonnage(config || personnageCourant, {bouche, yeux, expression: ex, regard: rg, regardY: p1 === 'montre' ? -0.4 : 0, cote, t: tv, bras: {gauche: brasG, droit: brasD}, id: 'pres', geste, gesteK});
	const h = largeur * 1000 / 600;
	return <svg viewBox="0 0 600 1000" width={largeur} height={h} style={{position: 'absolute', left: x - largeur / 2, top: y, overflow: 'visible', transform: corps(tv, bouche, de > 0.05 ? t - de : 9), transformOrigin: '50% 100%'}} dangerouslySetInnerHTML={{__html: svg}} />;
};

// ---------- les paroles dans une bulle, groupe par groupe ----------
/** 3.33 : elle finit à `bas` (1510, au-dessus de la légende des applications) et grandit vers le haut ; un mot trop long pour elle rétrécit */
const Bulle: React.FC<{gauche: number; largeur: number; bas: number; versX: number; versY: number}> = ({gauche, largeur, bas, versX, versY}) => {
	const tv = useTempsVideo();
	const i = GROUPES_A.findIndex((g, k) => tv >= g[0].s - 0.05 && tv < (GROUPES_A[k + 1] ? Math.min(GROUPES_A[k + 1][0].s - 0.05, g[g.length - 1].e + 0.8) : g[g.length - 1].e + 0.8));
	if (i < 0) return null;
	const g = GROUPES_A[i], k = entreA(tv, g[0].s - 0.05, g[0].s + 0.12, 0, 1, Easing.out(Easing.back(1.6)));   // 3.33 : pleine dès sa première image (jamais en fondu)
	const queueX = versX > gauche + largeur / 2 ? gauche + largeur - 70 : gauche + 70, mots = g.map((m) => m.w.replace(/[.,:;]$/, ''));
	const taille = Math.min(...mots.map((m) => tailleLigne([m], BRICOLAGE, 800, 64, 0, LARGE - (largeur - 102))));
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, pointerEvents: 'none'}}>
			<svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}><path d={`M ${queueX - 34} ${bas - 130} L ${versX} ${versY} L ${queueX + 34} ${bas - 130} Z`} fill="#fff" stroke="#221c2e" strokeWidth={7} strokeLinejoin="round" /></svg>
			<div data-sous-titres style={{position: 'absolute', left: gauche, bottom: 1920 - bas, width: largeur, minHeight: 150, padding: '26px 34px', boxSizing: 'border-box', background: '#fff', border: '7px solid #221c2e', borderRadius: 46, boxShadow: '0 14px 0 rgba(34,28,46,.25)', transform: `scale(${0.94 + 0.06 * k})`, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
				{g.map((m, j) => { const dit = tv >= m.s - 0.04 && tv <= m.e + 0.05;
					return <span key={j} style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.05, letterSpacing: -1, margin: '0 10px', color: dit ? '#e8423f' : '#221c2e', transform: `scale(${dit ? 1.08 : 1})`, display: 'inline-block'}}>{mots[j]}</span>; })}
			</div>
		</div>
	);
};

// ---------- le plan ----------
/**
 * Un plan du présentateur. `cote` = où se tient le personnage ('droite' : le tableau est à gauche). `pose`, `expression` :
 * une valeur ou des clés [[temps, valeur], …]. `cadrage` = 1 (plan large) à 1.7 (gros plan sur lui), ou des clés.
 * Les enfants vont SUR le tableau (coordonnées du tableau : 0 à 600 de large, 0 à 640 de haut) ; `tableau={false}` le retire.
 */
export const PlanPresentateur: React.FC<{decor?: DecorPres; cote?: 'gauche' | 'droite'; pose?: Suite<PosePres>; expression?: Suite<ExpressionPres>; regard?: Anime; titre?: string; accent?: string; cadrage?: Anime; tableau?: boolean; titreTableau?: string; sousTitres?: boolean; personnage?: Record<string, string>; children?: React.ReactNode}> = ({decor = 'classe', cote = 'droite', pose = 'parle', expression = 'sourire', regard, titre, accent, cadrage, tableau = true, titreTableau, sousTitres = true, personnage, children}) => {
	usePolicesA();
	const t = useTA(), T = TABLEAUX[decor] || TABLEAUX.classe;
	const droite = cote === 'droite', cx = droite ? 832 : 248, versTableau = droite ? -1 : 1;
	// 3.34 : la caméra se pose puis avance ; la pièce, le tableau et lui ne sont pas à la même distance. Il se tient plus au bord, un peu
	// plus petit : ses cheveux ne cachent plus la fin des lignes du tableau
	const film = useTempsFilm(), arr = useArrivee(0.5), z = val(cadrage, t, 1, 0.6) * (1 + pousse(t, 0.02, 0.07)) * (1 + 0.09 * (1 - arr.k)), loin = 1.03 + (z - 1) * 0.6, mx = Math.sin(film * 0.55) * 8 + (1 - arr.k) * 70 * arr.sens, my = Math.cos(film * 0.43) * 5;
	const cam = (e: number, p: number): React.CSSProperties => ({position: 'absolute', inset: 0, transform: `translate(${(mx * p).toFixed(2)}px, ${(my * p).toFixed(2)}px) scale(${e.toFixed(5)})`, transformOrigin: `${cx}px 1060px`});
	const tabX = droite ? 40 : 440, tabY = 380, tabW = 600, tabH = 640;   // 3.17 (audit) : le titre descend sous les onglets, le tableau suit
	const kt = ressortA(t, 0, 200, 16);
	return (
		<TabCtx.Provider value={T}>
			<AbsoluteFill {...siClair(true)} style={{background: '#000', overflow: 'hidden'}}>
				<div data-decor style={cam(loin, 0.4)}><Fond decor={decor} t={t} /></div>
				<AbsoluteFill style={{background: `radial-gradient(760px 900px at ${(cx + 120 * Math.sin(film * 0.29)).toFixed(0)}px 620px, rgba(255,244,214,.26), rgba(255,244,214,0) 70%)`}} />
				<Particules type="poussiere" t={film} nombre={12} couleur="#fff6dc" force={0.6} />
				<div data-gros-plan={z > 1.15 ? 1 : undefined} style={cam(z, 1)}>
					{tableau && (
						<div style={{position: 'absolute', left: tabX, top: tabY, width: tabW, height: tabH, borderRadius: T.ecran ? 30 : 16, background: T.fond, border: `${T.ecran ? 10 : 22}px solid ${T.bord}`, boxShadow: T.ecran ? `0 0 60px ${T.bord}66, 0 24px 0 rgba(0,0,0,.25)` : '0 24px 0 rgba(0,0,0,.18)', boxSizing: 'border-box', overflow: 'hidden', transform: `scale(${0.96 + 0.04 * kt})`}}>
							{!T.ecran && T.fond !== '#ffffff' && T.fond !== '#fbfcfd' && <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,.10), transparent 60%)'}} />}
							{titreTableau && <div style={{position: 'absolute', left: 0, right: 0, top: 24, textAlign: 'center', fontFamily: T.police, fontWeight: 800, fontSize: 50, color: T.accent, letterSpacing: 1}}>{insec(titreTableau)}</div>}
							<div style={{position: 'absolute', inset: 0}}>{children}</div>
							<Reflet t={t - 0.15} duree={0.9} force={0.16} />
						</div>
					)}
					<Personnage config={personnage} pose={pose} expression={expression} regard={regard} cote={versTableau} x={cx} y={730} largeur={700} />
				</div>
				{titre && <TitrePres texte={titre} accent={accent} />}
				{sousTitres && <Bulle gauche={droite ? 40 : 420} largeur={520} bas={BAS_ST} versX={droite ? 738 : 342} versY={1200} />}
			</AbsoluteFill>
		</TabCtx.Provider>
	);
};

const TitrePres: React.FC<{texte: string; accent?: string}> = ({texte, accent}) => {
	const t = useTA(), k = 1 + 0 * t;   // le titre est là dès la première image (l'accroche)
	const parts = accent && texte.includes(accent) ? texte.split(accent) : [texte];
	return (
		<div style={{position: 'absolute', left: 40, right: 40, top: 185, textAlign: 'center', transform: `translateY(${(1 - k) * -60}px)`, opacity: Math.min(1, k * 1.4)}}>
			<span style={{display: 'inline-block', padding: '18px 34px', background: '#fff', border: '7px solid #221c2e', borderRadius: 34, boxShadow: '0 12px 0 rgba(34,28,46,.25)', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: texte.length > 30 ? 62 : 74, lineHeight: 1.02, letterSpacing: -2, color: '#221c2e', whiteSpace: 'pre-line'}}>
				{parts.length > 1 ? <>{insec(parts[0])}<span style={{color: '#e8423f'}}>{insec(accent!)}</span>{insec(parts[1])}</> : insec(texte)}
			</span>
		</div>
	);
};

// ---------- ce qui s'écrit ou apparaît sur le tableau ----------
/** des lignes qui s'écrivent lettre à lettre, comme à la craie ou au feutre */
export const Ecrit: React.FC<{lignes: string[]; debut?: number; vitesse?: number; taille?: number; y?: number; accent?: number}> = ({lignes, debut = 0.2, vitesse = 26, taille = 58, y = 120, accent = -1}) => {
	const t = useTA(), T = useTableau();
	let reste = Math.max(0, (t - debut) * vitesse);
	return <div style={{position: 'absolute', left: 40, right: 40, top: y, display: 'grid', gap: 18}}>
		{lignes.map((l, i) => { const n = Math.min(l.length, Math.floor(reste)); reste -= l.length + 4;
			return <div key={i} style={{fontFamily: T.police, fontWeight: 800, fontSize: taille, lineHeight: 1.08, color: i === accent ? T.accent : T.encre, textShadow: T.ecran ? `0 0 18px ${T.encre}55` : 'none', minHeight: taille * 1.08}}>{insec(l.slice(0, n))}{n > 0 && n < l.length && <span style={{display: 'inline-block', width: taille * 0.2, height: taille * 0.62, marginLeft: 8, borderRadius: 5, background: T.ecran ? T.accent : '#fff', transform: `rotate(${(28 + 16 * Math.sin(t * 40)).toFixed(1)}deg)`, boxShadow: '0 3px 6px rgba(0,0,0,.3)'}} />}</div>; })}
	</div>;
};
/** un grand nombre qui compte jusqu'à sa valeur */
export const GrosChiffre: React.FC<{valeur: number; avant?: string; apres?: string; legende?: string; debut?: number; duree?: number; y?: number}> = ({valeur, avant = '', apres = '', legende, debut = 0.2, duree = 1.2, y = 170}) => {
	const t = useTA(), T = useTableau(), k = ressortA(t, debut, 200, 12);
	if (t < debut - 0.05) return null;
	const v = Math.round(valeur * entreA(t, debut, debut + duree, 0, 1, Easing.out(Easing.cubic)));
	const fini = t - debut - duree, coup = fini > 0 && fini < 0.3 ? 0.14 * Math.sin((fini / 0.3) * Math.PI) : 0;
	return <div style={{position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', transform: `scale(${(k * (1 + coup)).toFixed(4)})`}}>
		<div style={{position: 'absolute', left: '50%', top: 75}}><Eclat t={fini} ici taille={0.7} couleurs={[T.accent, T.encre]} /></div>
		<div style={{fontFamily: T.police, fontWeight: 800, fontSize: 150, lineHeight: 1, color: T.accent}}>{avant}{v.toLocaleString('fr-FR')}{apres}</div>
		{legende && <div style={{fontFamily: T.police, fontWeight: 800, fontSize: 44, lineHeight: 1.1, color: T.encre, marginTop: 14, padding: '0 36px'}}>{insec(legende)}</div>}
	</div>;
};
/** des émojis qui apparaissent l'un après l'autre */
export const Emojis: React.FC<{liste: string[]; debut?: number; ecart?: number; taille?: number; y?: number}> = ({liste, debut = 0.2, ecart = 0.35, taille = 130, y = 230}) => {
	const t = useTA();
	return <div style={{position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center', gap: 20, flexWrap: 'wrap'}}>
		{liste.map((e, i) => { const k = ressortA(t, debut + i * ecart, 220, 11); return <span key={i} style={{fontSize: taille, transform: `scale(${t < debut + i * ecart ? 0 : k}) rotate(${Math.sin(t * 2 + i) * 6}deg)`, display: 'inline-block'}}>{e}</span>; })}
	</div>;
};
/** une liste qui se coche ligne à ligne */
export const Liste: React.FC<{items: string[]; debut?: number; ecart?: number; y?: number; taille?: number}> = ({items, debut = 0.2, ecart = 0.8, y = 120, taille = 52}) => {
	const t = useTA(), T = useTableau();
	return <div style={{position: 'absolute', left: 50, right: 40, top: y, display: 'grid', gap: 26}}>
		{items.map((x, i) => { const d = debut + i * ecart, k = ressortA(t, d, 200, 14); if (t < d - 0.05) return null;
			return <div key={i} style={{display: 'flex', alignItems: 'center', gap: 22, transform: `translateX(${(1 - k) * -80}px)`, opacity: Math.min(1, k * 1.5)}}><span style={{width: 58, height: 58, borderRadius: 14, border: `6px solid ${T.encre}`, display: 'grid', placeItems: 'center', fontSize: 44, color: T.accent, fontWeight: 900, flex: 'none'}}>✓</span><span style={{fontFamily: T.police, fontWeight: 800, fontSize: taille, color: T.encre, lineHeight: 1.05}}>{insec(x)}</span></div>; })}
	</div>;
};
/** une photo (fichier dans medias/ de la vidéo), comme un polaroïd punaisé */
export const Photo: React.FC<{src: string; legende?: string; debut?: number; rot?: number}> = ({src, legende, debut = 0.2, rot = -4}) => {
	const t = useTA(), k = ressortA(t, debut, 180, 12);
	if (t < debut - 0.05) return null;
	return <div style={{position: 'absolute', left: 70, top: 80, width: 440, padding: '18px 18px 70px', background: '#fff', boxShadow: '0 16px 30px rgba(0,0,0,.3)', transform: `rotate(${rot}deg) scale(${k})`}}>
		<Img src={staticFile(src)} style={{width: '100%', height: 340, objectFit: 'cover'}} />
		{legende && <div style={{position: 'absolute', left: 0, right: 0, bottom: 14, textAlign: 'center', fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 36, color: '#2a2a2a'}}>{insec(legende)}</div>}
		<div style={{position: 'absolute', left: '50%', top: -14, width: 30, height: 30, marginLeft: -15, borderRadius: '50%', background: '#e8423f', boxShadow: '0 4px 0 rgba(0,0,0,.25)'}} />
	</div>;
};
/** deux colonnes face à face : « avant / après », « mythe / vrai », « lui / elle » */
export const Compare: React.FC<{gauche: {titre: string; texte: string; emoji?: string}; droite: {titre: string; texte: string; emoji?: string}; debut?: number; ecart?: number}> = ({gauche, droite, debut = 0.2, ecart = 0.9}) => {
	const t = useTA(), T = useTableau();
	const col = (c: {titre: string; texte: string; emoji?: string}, d: number, i: number) => { const k = ressortA(t, d, 200, 13); if (t < d - 0.05) return <div key={i} />;
		return <div key={i} style={{textAlign: 'center', transform: `scale(${k})`}}>{c.emoji && <div style={{fontSize: 110}}>{c.emoji}</div>}<div style={{fontFamily: T.police, fontWeight: 800, fontSize: 46, color: T.accent}}>{insec(c.titre)}</div><div style={{fontFamily: T.police, fontWeight: 800, fontSize: 40, color: T.encre, marginTop: 8, lineHeight: 1.1}}>{insec(c.texte)}</div></div>; };
	return <div style={{position: 'absolute', left: 30, right: 30, top: 120, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20}}>{col(gauche, debut, 0)}{col(droite, debut + ecart, 1)}<div style={{position: 'absolute', left: '50%', top: 0, bottom: -60, width: 6, marginLeft: -3, background: T.encre, opacity: 0.35}} /></div>;
};
