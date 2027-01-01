// Les histoires qui font peur (style `peur`) : légendes et faits étranges vérifiés, dans de vrais lieux de nuit (phare, maison abandonnée,
// bois, cimetière, route, mer), en vraie 3D, éclairés par la lune, une fenêtre, une lanterne ou une bougie ; de vrais nuages, une vraie
// mer, de la pluie, de la neige, des éclairs. Un titre qui intrigue, des sous-titres jaunes mot par mot (dessinés par le format : config
// "sousTitres": "aucun"), le vent ou les vagues en fond. Aucune personne n'est montrée : les lieux, les traces, ce qui manque.
// Tout se place dans un <PlanPeur> ; les temps sont ceux du plan (0 = début du plan).
// Zones (1080 × 1920) : date 190, titre 264, mention sous le titre, lieu 450-1330, sous-titres 1380-1510.
import React, {useId, useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, staticFile} from 'remotion';
import {NIVEAU_AMBIANCE, REGLAGE_BRUITAGES, sousLaVoix} from '../niveau-sons';
import {CALADEA, INSTRUMENT, useTA, useTempsVideo, usePolicesA, val, Anime, entreA, hasard, insec, SousTitresA} from './trait';
import {pousse} from '../mouvement';
import {doux, secousse, useArrivee} from '../vie';
import {Astre} from '../astres';
import {imageDe, Relief, rvb, toileDe, useImages} from '../relief';
import {LIEUX} from '../lieux-liste';
import {alHeure, brumeDe, BrumeSVG, ECLAIR, Ecume, Foudre, Heure, Lieu, Neige, nuages, NappeBrume, Pluie, TempsCtx, Toile, useTemps} from '../lieux';
import {Mer, MerSVG} from '../mer';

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

// ---------- le ciel et la lumière de chaque ambiance ----------
type Monde = {ciel: string | null; bas: string; haut: string; fond: [string, string, string]; etoiles: number; heure: Heure; loin: Heure; brume: string; epais: number; mer: Mer};
const MONDES: Record<AmbiancePeur, Monde> = {
	brume: {ciel: 'nuit-lune', bas: '#070d1a', haut: '#7288b3', fond: ['#03060d', '#0a1528', '#1c2f4e'], etoiles: 1, heure: {mul: '#93abd9', sat: 0.55, gam: 1.2, air: '#22334f', voile: 0.03}, loin: {mul: '#6d86b6', sat: 0.3, gam: 1.1, air: '#263a5a', voile: 0.5}, brume: '#8fa6cc', epais: 1, mer: {eau: '#040a14', ciel: '#2a4064', haut: '#060b16', air: '#22365a', brillant: '#e6eefc'}},
	orage: {ciel: 'nuit-orage', bas: '#05070d', haut: '#4a5876', fond: ['#04060b', '#0b1220', '#1b2638'], etoiles: 0, heure: {mul: '#7d92bd', sat: 0.4, gam: 1.3, air: '#1a2536', voile: 0.05}, loin: {mul: '#55688e', sat: 0.2, gam: 1.15, air: '#1e2a3e', voile: 0.55}, brume: '#73839f', epais: 0.7, mer: {eau: '#04080f', ciel: '#253449', haut: '#080c14', air: '#1d2a3d', brillant: '#cfdcf0'}},
	neige: {ciel: 'nuit-voile', bas: '#101a2b', haut: '#6d82a6', fond: ['#0a1120', '#1a273c', '#3d4f6c'], etoiles: 0, heure: {mul: '#a9bde4', sat: 0.45, gam: 1.12, air: '#42536f', voile: 0.05}, loin: {mul: '#7f94bc', sat: 0.25, gam: 1, air: '#4a5d7c', voile: 0.6}, brume: '#a9bbd8', epais: 0.9, mer: {eau: '#0a121e', ciel: '#48597a', haut: '#141d2d', air: '#43546f', brillant: '#e9f0fc'}},
	lune_rouge: {ciel: 'nuit-voile', bas: '#0a0305', haut: '#75302a', fond: ['#080204', '#1b080c', '#45191a'], etoiles: 0.6, heure: {mul: '#e6a294', sat: 0.35, gam: 1.06, air: '#3a1719', voile: 0.04}, loin: {mul: '#8e4b44', sat: 0.15, gam: 1.15, air: '#431c1d', voile: 0.55}, brume: '#a86a60', epais: 0.9, mer: {eau: '#0c0406', ciel: '#5a2622', haut: '#12060a', air: '#451d1d', brillant: '#ffcdb8'}},
	foret: {ciel: 'nuit-voile', bas: '#020706', haut: '#3a5a50', fond: ['#020505', '#071410', '#193428'], etoiles: 0, heure: {mul: '#a9cfc3', sat: 0.5, gam: 1.05, air: '#16302a', voile: 0.03}, loin: {mul: '#6c9186', sat: 0.3, gam: 1.05, air: '#1b362e', voile: 0.5}, brume: '#8fb0a5', epais: 1.15, mer: {eau: '#040b09', ciel: '#26453a', haut: '#050d0a', air: '#1d382e', brillant: '#e2f3ea'}},
	pluie: {ciel: 'nuit-voile', bas: '#070b12', haut: '#46566f', fond: ['#05080e', '#0e1725', '#223145'], etoiles: 0, heure: {mul: '#849bc4', sat: 0.45, gam: 1.28, air: '#223042', voile: 0.05}, loin: {mul: '#5b6f94', sat: 0.2, gam: 1.12, air: '#26364a', voile: 0.6}, brume: '#7f91ae', epais: 0.9, mer: {eau: '#050a11', ciel: '#2c3d54', haut: '#0a1019', air: '#25344a', brillant: '#d3dff2'}},
};
type LunePlan = {x?: number; y?: number; r?: number; rouge?: boolean; voile?: Anime; nuages?: boolean};
/** la vraie lune (la carte de la NASA), pleine, ou rousse avec `rouge` ; `voile` (0 à 1) = elle disparaît derrière les nuages */
export const LunePeur: React.FC<LunePlan> = ({x = 790, y = 560, r = 105, rouge, voile = 0}) => {
	const t = useTA(), v = val(voile, t, 0);
	return <foreignObject x={x - r - 2} y={y - r - 2} width={2 * r + 4} height={2 * r + 4} opacity={1 - v * 0.95}><div style={{position: 'relative', width: 2 * r + 4, height: 2 * r + 4}}><Astre nom="lune" r={r} x={r + 2} y={r + 2} tourne={0} depart={8} lumiere={[-0.34, -0.3, 0.9]} ambiance={0.1} teinte={rouge ? [1.16, 0.56, 0.4] : [1.02, 1.03, 1.08]} /></div></foreignObject>;
};
/** les étoiles et le fond du ciel : peints une fois */
/** le fond du ciel et ses étoiles : ils sont si loin qu'ils ne bougent pas avec la caméra (et une grande image qui ne change pas de taille se pose cinq fois plus vite) */
const FondCiel: React.FC<{M: Monde; etoiles: number}> = ({M, etoiles}) => <Toile l={1080} h={1920} cle={M.fond.join() + etoiles} opaque peindre={(g) => {
	g.translate(-80, -60);
	const f = g.createLinearGradient(0, 0, 0, 1500); f.addColorStop(0, M.fond[0]); f.addColorStop(0.5, M.fond[1]); f.addColorStop(0.86, M.fond[2]); f.addColorStop(1, M.fond[1]); g.fillStyle = f; g.fillRect(0, 0, 1240, 2000);
	for (let i = 0; i < 420 * etoiles; i++) { const m = hasard(i + 5) ** 5, r = 0.55 + 1.7 * m, c = hasard(i + 21); g.globalAlpha = (0.25 + 0.75 * hasard(i + 5) ** 2) * (1 - (hasard(i + 99) * 1250) / 1500); g.fillStyle = c > 0.82 ? '#ffe2c2' : c < 0.25 ? '#bcd2ff' : '#f2f6ff'; g.beginPath(); g.arc(hasard(i) * 1240, hasard(i + 99) * 1250, r, 0, 6.3); g.fill(); }
	g.globalAlpha = 1;
}} />;
/** les vrais nuages de la nuit, avec la lune (`children`) et ce qui passe devant elle ; pendant un éclair, ils s'allument de l'intérieur */
const Nuages: React.FC<{M: Monde; t: number; lune: {x: number; y: number; r: number} | null; clair: number; eclair: number; children?: React.ReactNode}> = ({M, t, lune, clair, eclair, children}) => {
	const f = M.ciel ? `objets/ciel-${M.ciel}.webp` : '', la = useImages(M.ciel ? [f] : []), L = 1330, H = 1580, X = -150, Y = -120, k = 1; if (!M.ciel) return <>{children}</>;
	const l: [number, number, number] | null = lune ? [(lune.x - X) * k, (lune.y - Y) * k, lune.r * k] : null, cl = l ? l.map(Math.round).join() : '', dx = Math.round(11 - 25 * Math.cos(t * 0.17)), pose = (bas: string, haut: string, sorte: 'ciel' | 'eclaire' | 'devant') => (g: CanvasRenderingContext2D) => { const c = nuages(M.ciel as string, bas, haut, l, sorte); if (c) g.drawImage(c, 0, 0, L, H); }, st = {left: X, top: Y, transform: `translateX(${dx}px)`};
	return (
		<>
			{(clair < 0.99 || !lune) && <Toile l={L} h={H} res={k} pret={la} cle={'n' + M.ciel + M.haut + cl} peindre={pose(M.bas, M.haut, 'ciel')} style={st} />}
			{lune && clair > 0.01 && <Toile l={L} h={H} res={k} pret={la} cle={'l' + M.ciel + M.haut + cl} peindre={pose(M.bas, M.haut, 'eclaire')} style={{...st, opacity: clair}} />}
			{children}
			{lune && clair > 0.01 && <div style={{position: 'absolute', left: lune.x - lune.r - 1, top: lune.y - lune.r - 1, width: 2 * lune.r + 2, height: 2 * lune.r + 2, borderRadius: '50%', overflow: 'hidden', opacity: clair}}><Toile l={L} h={H} res={k} pret={la} cle={'d' + M.ciel + M.haut + cl} peindre={pose(M.bas, M.haut, 'devant')} style={{...st, left: X - lune.x + lune.r + 1, top: Y - lune.y + lune.r + 1}} /></div>}
			{eclair > 0.01 && <Toile l={L} h={H} res={0.5} pret={la} cle={'e' + M.ciel + cl} peindre={pose('#1a2338', '#c9d6f2', 'ciel')} style={{...st, opacity: Math.min(1, eclair)}} />}
		</>
	);
};
/** la date, frappée lettre après lettre sur une bande d'étiqueteuse */
const DatePeur: React.FC<{texte: string; t: number; debut: number; taille: number}> = ({texte, t, debut, taille}) => {
	const n = Math.floor(entreA(t, debut, debut + texte.length * 0.05, 0, texte.length + 1, Easing.linear)); if (n <= 0) return null;
	return <div style={{position: 'relative', height: taille * 1.62, padding: `0 ${(taille * 0.55).toFixed(0)}px`, display: 'flex', alignItems: 'center', clipPath: n <= texte.length ? `inset(-20px ${((1 - (n + 0.55) / (texte.length + 1.1)) * 100).toFixed(1)}% -30px -20px)` : undefined, background: 'linear-gradient(180deg, #3b414e 0%, #1b1f28 9%, #12151c 70%, #1f2430 94%, #06070a 100%)', borderRadius: 4, boxShadow: '0 7px 10px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.05)', fontFamily: INSTRUMENT, fontWeight: 700, fontSize: taille, letterSpacing: taille * 0.14, color: '#e8edf6', textTransform: 'uppercase', whiteSpace: 'nowrap', textShadow: '0 -1px 0 #fff, 0 2px 1px rgba(0,0,0,.85)'}}>{texte}</div>;
};
/** le titre : des lettres pâles, taillées comme dans l'os, qui sortent de l'ombre l'une après l'autre */
const TitrePeur: React.FC<{texte: string; t: number; italique?: boolean; retard?: number; taille?: number}> = ({texte, t, italique, retard = 0, taille = 78}) => (
	<div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: taille * 0.24, width: 920, lineHeight: 1.04}}>
		{texte.split(' ').filter(Boolean).map((m, i) => { const u = Math.min(1, Math.max(0, (t - retard - i * 0.11) / 0.9)), k = 1 - (1 - u) ** 3; return <span key={i} style={{display: 'inline-block', opacity: Math.min(1, u * 1.8), transform: `translateY(${((1 - k) * 22).toFixed(1)}px) scale(${(1.1 - 0.1 * k).toFixed(4)})`}}><Relief texte={m} taille={taille} police={CALADEA} graisse={700} italique={italique} couleur={italique ? '#b9c4dc' : '#ece9df'} cote={italique ? '#2b3448' : '#3d3a38'} matiere="mat" ep={6} biseau={3.4} ombre={13} /></span>; })}
	</div>
);
/** « D'après la légende », « Fait vérifié » : tamponné sur une étiquette en carton */
const MentionPeur: React.FC<{texte: string; k: number}> = ({texte, k}) => <div style={{opacity: Math.min(1, k * 1.6), transform: `rotate(-1.4deg) scale(${(1.14 - 0.14 * k).toFixed(4)})`, fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 34, letterSpacing: 5, color: '#8f1f17', textTransform: 'uppercase', padding: '9px 26px 9px 58px', background: 'radial-gradient(circle at 30px 50%, #17120c 0 7px, #a48a5e 7.5px 13px, transparent 13.5px), linear-gradient(100deg, #cdb98c 0%, #d9c79d 38%, #c6b183 100%)', clipPath: 'polygon(16px 0, 100% 0, 100% 100%, 16px 100%, 0 72%, 0 28%)', whiteSpace: 'nowrap'}}>{texte}</div>;
const VIGNETTE = (g: CanvasRenderingContext2D) => { const v = g.createRadialGradient(620, 1020, 470, 620, 1020, 1330); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.55, 'rgba(0,0,0,.34)'); v.addColorStop(1, 'rgba(0,0,0,.9)'); g.fillStyle = v; g.fillRect(0, 0, 1240, 2080); };
/**
 * Le plan d'une histoire qui fait peur. `titre` (le 2e morceau en italique avec `italique`), `date` (au-dessus du titre),
 * `mention` (« D'après la légende », « Fait vérifié »…), `lune` = {x, y, r, rouge?, voile?} ou false, `eclairs` = temps des
 * éclairs, `ambiance` = le son de fond ('vent' | 'vagues' | null) et son `volume`. Les enfants sont des éléments SVG.
 */
export const PlanPeur: React.FC<{ciel?: AmbiancePeur; titre?: string; italique?: string; titreDebut?: number; date?: string; mention?: string; mentionDebut?: number; lune?: false | LunePlan; zoom?: Anime; vers?: [number, number]; eclairs?: number[]; brume?: number; ambiance?: 'vent' | 'vagues' | null; volume?: number; sousTitres?: boolean; noir?: Anime; etoiles?: boolean; children?: React.ReactNode}> = ({ciel = 'brume', etoiles = true, titre, italique, titreDebut = -1, date, mention, mentionDebut = 0.3, lune = {}, zoom, vers = [540, 1000], eclairs = [], brume = 1, ambiance = 'vent', volume = 0.35, sousTitres = true, noir = 0, children}) => {
	usePolicesA();
	const t = useTA(), tv = useTempsVideo(), M = MONDES[ciel], debutPlan = tv - t, longueur = 24;
	// la caméra s'approche des lieux ; les nuages et la lune, si loin, ne grossissent que si le plan le demande (`zoom`)
	const arr = useArrivee(1.1), zoome = val(zoom, t, 1, 1.2), z = zoome * (1 + pousse(t, 0.034, 0.22)) * (1.14 - 0.14 * arr.k), zc = 1 + (zoome - 1) * 0.42;
	const sway = {x: Math.sin(tv * 0.5) * 9 + Math.sin(tv * 1.7) * 3, y: Math.cos(tv * 0.37) * 7 + Math.sin(tv * 2.3) * 2}, coeur = Math.pow(Math.max(0, Math.sin(tv * 4.4)), 6), tremble = eclairs.reduce((s, x) => s || secousse(t - x, 0.7), '');
	// un éclair frappe deux fois, puis s'éteint : le ciel et les lieux passent vraiment en pleine lumière
	const frappe = (d: number) => (d < 0 || d > 0.75 ? 0 : d < 0.05 ? 1 : d < 0.1 ? 0.22 : d < 0.17 ? 0.95 : 0.8 * (1 - (d - 0.17) / 0.58) ** 2), ecl = eclairs.reduce((a, e) => Math.max(a, frappe(t - e)), 0), foudre = eclairs.findIndex((e) => t >= e && t < e + 0.36);
	const L = lune ? {x: 790, y: 560, r: 105, ...lune} : null, vl = L ? val(L.voile, t, 0) : 1, rouge = !!L && (L.rouge || ciel === 'lune_rouge');
	const temps = useMemo(() => ({heure: M.heure, loin: M.loin, eclair: Math.round(ecl * 20) / 20, neige: ciel === 'neige', brume: M.brume, mer: M.mer, astre: L ? ([L.x, L.y, 1 - vl] as [number, number, number]) : null}), [M, Math.round(ecl * 20), L && L.x, L && L.y, Math.round(vl * 20)]);
	const km = entreA(t, mentionDebut, mentionDebut + 0.4);
	// la date se lit sur un téléphone : 44 au plus, plus petite seulement si elle est longue (elle tient sur une ligne de 940)
	const tailleDate = date ? Math.min(44, Math.floor(880 / (date.length * 0.78))) : 44;
	return (
		<TempsCtx.Provider value={temps}>
			<AbsoluteFill style={{background: M.fond[0], overflow: 'hidden', transform: tremble || undefined}}>
				{ambiance && <AmbianceBoucle fichier={`sons/${ambiance}.wav`} volume={volume} decalage={debutPlan} longueur={longueur} />}
				<FondCiel M={M} etoiles={etoiles ? M.etoiles : 0} />
				<AbsoluteFill style={{transform: `translate(${Math.round(sway.x * 0.3)}px, ${Math.round(sway.y * 0.3)}px)${Math.abs(zc - 1) > 0.0005 ? ` scale(${zc.toFixed(5)})` : ''}`, transformOrigin: `${vers[0]}px ${vers[1]}px`, willChange: 'transform'}}>
					<Nuages M={M} t={t} lune={L} clair={1 - vl} eclair={ecl}>{L && <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}><LunePeur {...L} rouge={rouge} /></svg>}</Nuages>
					{foudre >= 0 && <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}><Foudre graine={foudre * 7 + Math.round(debutPlan * 3) + 3} k={ecl} x={foudre % 2 ? 760 : 300} bas={1060} /></svg>}
				</AbsoluteFill>
				<svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
					<g transform={`translate(${vers[0] + sway.x} ${vers[1] + sway.y}) scale(${z}) translate(${-vers[0]} ${-vers[1]})`}>{children}</g>
				</svg>
				{brume > 0 && <><NappeBrume t={tv} y={1210} force={0.34 * brume * M.epais} v={15} couleur={M.brume} depart={300} /><NappeBrume t={tv} y={1330} h={520} force={0.3 * brume * M.epais} v={-22} couleur={M.brume} depart={900} miroir /></>}
				{ciel === 'neige' && <Neige t={tv} />}
				{(ciel === 'pluie' || ciel === 'orage') && <Pluie t={tv} force={ciel === 'pluie' ? 1.15 : 0.85} />}
				{ecl > 0 && <AbsoluteFill style={{background: '#dfe8ff', opacity: ecl * 0.14}} />}
				<Toile l={1240} h={2080} cle="vignette" peindre={VIGNETTE} style={{left: -80, top: -80, transform: coeur > 0.03 ? `scale(${(1 - 0.03 * coeur).toFixed(4)})` : undefined}} />
				{arr.k < 1 && <AbsoluteFill style={{background: '#000', opacity: 0.55 * (1 - doux(arr.f / 0.35))}} />}
				{val(noir, t, 0) > 0 && <AbsoluteFill style={{background: '#000', opacity: val(noir, t, 0, 0.6)}} />}
				{date && <AbsoluteFill style={{alignItems: 'center', paddingTop: 190, pointerEvents: 'none'}}><DatePeur texte={date} t={t} debut={titreDebut + 0.2} taille={tailleDate} /></AbsoluteFill>}
				{titre && <AbsoluteFill style={{alignItems: 'center', paddingTop: date ? 276 : 190, pointerEvents: 'none'}}><TitrePeur texte={insec(titre)} t={t - titreDebut} />{italique && <TitrePeur texte={insec(italique)} t={t - titreDebut} italique retard={0.35} />}</AbsoluteFill>}
				{mention && km > 0 && <AbsoluteFill style={{alignItems: 'center', paddingTop: (date ? 86 : 0) + (titre ? (italique ? 420 : 340) : 190), pointerEvents: 'none'}}><MentionPeur texte={mention} k={km} /></AbsoluteFill>}
				{sousTitres && <SousTitresPeur />}
			</AbsoluteFill>
		</TempsCtx.Provider>
	);
};

// ---------- les lieux, en vraie 3D ----------
/** la vraie mer de nuit : ses vagues renvoient le ciel et la lune (`refletX` = là où la lune se reflète) ; `agitee` : 1 calme, 2 houle, 3 tempête */
export const MerPeur: React.FC<{y?: number; refletX?: number; agitee?: number}> = ({y = 1240, refletX = 790, agitee = 1}) => {
	const tv = useTempsVideo(), T = useTemps(), a = T.astre, M = T.mer || MONDES.brume.mer, e = T.eclair, C = e > 0.02 ? {...M, ciel: '#6c82ac', haut: '#334463', air: '#5b6f97'} : M;
	return <MerSVG t={tv} y={y} couleurs={C} agitee={agitee} lune={[refletX, a ? Math.max(260, y - a[1]) : 520]} brille={a ? 0.12 + 0.88 * a[2] : 0.1} />;
};
/** quelqu'un passe derrière une vitre éclairée : `k` de 0 à 1 */
const PasseDerriere: React.FC<{coins?: number[][]; k: number}> = ({coins, k}) => {
	const id = 'v' + useId().replace(/[^a-zA-Z0-9]/g, ''); if (!coins || k < 0 || k > 1) return null;
	const xs = coins.map((c) => c[0]), ys = coins.map((c) => c[1]), x0 = Math.min(...xs), l = Math.max(...xs) - x0, y0 = Math.min(...ys), h = Math.max(...ys) - y0, x = x0 - l * 0.45 + k * l * 1.9;
	return <g clipPath={`url(#${id})`}><defs><clipPath id={id}><polygon points={coins.map((c) => c.join(',')).join(' ')} /></clipPath></defs><path transform={`translate(${x.toFixed(1)} ${(y0 + h * (0.2 + 0.015 * Math.sin(k * 26))).toFixed(1)}) scale(${(h / 100).toFixed(3)})`} d="M 0 0 C 13 0 19 9 18 21 C 17 32 11 38 9 41 C 9 46 14 48 24 51 C 36 55 38 66 38 100 L -38 100 C -38 66 -36 55 -24 51 C -14 48 -9 46 -9 41 C -11 38 -17 32 -18 21 C -19 9 -13 0 0 0 Z" fill="#120a05" opacity={0.93} /></g>;
};
/**
 * le phare et la maison du gardien sur leur rocher. `lanterne` (0 à 1) = la lumière du haut ; `faisceau` = elle tourne ;
 * `fenetre` (0 à 1) = la fenêtre de la maison s'allume ; `ombre` = une ombre passe derrière la fenêtre (temps du plan) ; `maison` = false : le phare seul.
 */
export const Phare: React.FC<{x?: number; y?: number; s?: number; lanterne?: Anime; faisceau?: boolean; fenetre?: Anime; ombre?: number; maison?: boolean}> = ({x = 420, y = 1160, s = 1.3, lanterne = 0, faisceau, fenetre = 0, ombre, maison = true}) => {
	const t = useTA(), tv = useTempsVideo(), L = val(lanterne, t, 0, 0.2), F = maison ? val(fenetre, t, 0, 0.15) : 0, nom = maison ? 'phare' : 'phare-seul', f = F * (0.93 + 0.07 * Math.sin(t * 23) * Math.sin(t * 7)), P = (LIEUX[nom] && LIEUX[nom].lanterne) || [0, -452];
	const a = t * 1.1 + 0.4, w = Math.cos(a), devant = Math.sin(a), tour = faisceau ? 0.72 + 0.28 * Math.max(0, devant) ** 6 : 1;
	const rayon = (d: number, k: number) => { const long = 1500 * Math.abs(d) + 30, sens = Math.sign(d) || 1; return [1, 0.66, 0.36].map((e, i) => <path key={i} d={`M ${P[0]} ${P[1] - 7 * e} L ${P[0] + sens * long} ${P[1] - 7 * e - long * 0.052 * e - 26 * e} L ${P[0] + sens * long} ${P[1] + 7 * e + long * 0.052 * e + 26 * e} L ${P[0]} ${P[1] + 7 * e} Z`} fill={`url(#rayon-phare-${sens > 0 ? 'd' : 'g'})`} opacity={0.16 * k * L} />); };
	return (
		<g transform={`translate(${x} ${y}) scale(${s})`}>
			{L > 0 && faisceau && <><defs>{(['d', 'g'] as const).map((c) => <linearGradient key={c} id={`rayon-phare-${c}`} x1={c === 'd' ? 0 : 1} x2={c === 'd' ? 1 : 0} y1="0" y2="0"><stop offset="0" stopColor="#fff3cf" stopOpacity={1} /><stop offset="0.35" stopColor="#ffe9b4" stopOpacity={0.55} /><stop offset="1" stopColor="#ffe4a6" stopOpacity={0} /></linearGradient>)}</defs>{rayon(w, 0.75 + 0.25 * devant)}{rayon(-w, 0.75 - 0.25 * devant)}</>}
			<Lieu nom={nom} x={0} y={0} lumieres={[{nom: `${nom}-lanterne`, force: L * tour}, ...(maison ? [{nom: 'phare-fenetre', force: f}] : [])]} />
			{maison && f > 0 && ombre !== undefined && <PasseDerriere coins={LIEUX.phare && LIEUX.phare.fenetre} k={(t - ombre) / 1.6} />}
			{L > 0 && faisceau && devant > 0.55 && <ellipse cx={P[0]} cy={P[1]} rx={15 * devant ** 3} ry={11 * devant ** 3} fill="#fffaf0" opacity={L} />}
			<Ecume nom={nom} t={tv} />
		</g>
	);
};
/** une maison abandonnée ; `fenetre` = une fenêtre du haut s'allume ; `porte` (0 à 1) = la porte s'ouvre (sur une pièce éclairée, ou noire si `allumee` = false) ; `ombre` = quelqu'un passe derrière la fenêtre (temps du plan) */
export const MaisonPeur: React.FC<{x?: number; y?: number; s?: number; fenetre?: Anime; porte?: Anime; ombre?: number; allumee?: boolean}> = ({x = 540, y = 1240, s = 1, fenetre = 0, porte = 0, ombre, allumee = true}) => {
	const t = useTA(), T = useTemps(), F = val(fenetre, t, 0, 0.15), P = Math.min(1, Math.max(0, val(porte, t, 0, 1.2))) * 5, f = F * (0.93 + 0.07 * Math.sin(t * 19) * Math.sin(t * 5)), avecPorte = porte !== 0, n = Math.floor(P), r = P - n, lampe = 0.94 + 0.06 * Math.sin(t * 11) * Math.sin(t * 3.7);
	const pas = [1, 2, 3, 4, 5], dessus = avecPorte ? pas.map((i) => ({nom: `maison-porte-${i}`, force: i === n ? 1 : i === n + 1 ? r : 0})) : [], lueur = avecPorte && allumee ? pas.map((i) => ({nom: `maison-lueur-${i}`, force: lampe * (i === n ? 1 - (n < 5 ? r : 0) : i === n + 1 ? r : 0)})) : [];
	return (
		<g transform={`translate(${x} ${y}) scale(${s})`}>
			<Lieu nom={T.neige ? 'sol-neige' : 'sol-herbe'} x={0} y={0} fond={0.35} />
			<Lieu nom="maison" x={0} y={0} dessus={dessus} lumieres={[...(fenetre !== 0 ? [{nom: 'maison-fenetre', force: f}] : []), ...lueur]} />
			{f > 0 && ombre !== undefined && <PasseDerriere coins={LIEUX.maison && LIEUX.maison.fenetre} k={(t - ombre) / 1.8} />}
		</g>
	);
};
/** deux yeux de bête dans le noir : ils s'ouvrent, fixent et clignent */
const YeuxBete: React.FC<{x: number; y: number; t: number; debut: number}> = ({x, y, t, debut}) => {
	const id = 'y' + useId().replace(/[^a-zA-Z0-9]/g, ''), q = (t - debut) % 3.2; if (t < debut) return null;
	const o = entreA(t, debut, debut + 0.35) * (q > 2.86 && t - debut > 1 ? Math.abs(Math.cos(((q - 2.86) / 0.34) * Math.PI)) : 1), h = 9.5 * o, dx = Math.sin(t * 0.7) * 1.6;
	return <g transform={`translate(${x} ${y + Math.sin(t * 0.9) * 2}) scale(1.35)`}><defs><radialGradient id={id} cx="0.5" cy="0.42" r="0.6"><stop offset="0" stopColor="#fff3a6" /><stop offset="0.4" stopColor="#f2bd2e" /><stop offset="0.82" stopColor="#8d5210" /><stop offset="1" stopColor="#2a1604" /></radialGradient></defs>
		{[-1, 1].map((c) => <g key={c} transform={`translate(${c * 23} 0) rotate(${c * 9})`}><clipPath id={id + (c > 0 ? 'd' : 'g')}><path d={`M -14 0 Q 0 ${-h * 1.9} 14 0 Q 0 ${h * 1.5} -14 0 Z`} /></clipPath><g clipPath={`url(#${id + (c > 0 ? 'd' : 'g')})`}><rect x={-16} y={-14} width={32} height={28} fill="#1b0e04" /><circle cx={dx} cy={0} r={11.5} fill={`url(#${id})`} /><ellipse cx={dx} cy={0} rx={2.5} ry={9} fill="#060302" /><circle cx={dx - 3.6} cy={-4} r={1.9} fill="#fffef2" /></g></g>)}</g>;
};
/** des arbres morts, sur un vrai sol de bois ; `loin` = une rangée du fond, noyée dans la brume ; `yeux` = deux yeux qui s'allument entre les arbres (temps du plan) */
export const ArbresMorts: React.FC<{y?: number; n?: number; graine?: number; loin?: boolean; yeux?: number}> = ({y = 1260, n = 6, graine = 1, loin, yeux}) => {
	const t = useTA(), tv = useTempsVideo(), T = useTemps(), R = Array.from({length: n}, (_, i) => ({i, x: -60 + (i + 0.3 * hasard(i + graine)) * (1200 / n), h: (loin ? 400 : 640) * (0.7 + 0.5 * hasard(i * 7 + graine)), g: 1 + Math.floor(hasard(i * 5 + graine * 3 + 1) * 4.999)})).sort((a, b) => a.h - b.h), moitie = Math.floor(n / 2);
	const arbre = (a: (typeof R)[number]) => <Lieu key={a.i} nom={`arbre-${a.g}`} x={a.x} y={y + (a.h - 500) * 0.05} s={a.h / 640} miroir={hasard(a.i + graine * 11) > 0.5} tourne={Math.sin(tv * 0.8 + a.i) * 0.45} loin={loin} />;
	return (
		<g>
			{!loin && <Lieu nom="lisiere" x={540} y={y - 40} loin />}
			<Lieu nom={T.neige ? 'sol-neige' : 'sol-foret'} x={540} y={y} loin={loin} fond={0.55} />
			{R.slice(0, moitie).map(arbre)}
			{!loin && <BrumeSVG t={tv} y={y - 60} h={300} force={0.45} v={11} couleur={T.brume} depart={graine * 200} />}
			{yeux !== undefined && <YeuxBete x={560} y={y - 200} t={t} debut={yeux} />}
			{R.slice(moitie).map(arbre)}
		</g>
	);
};
/** une vieille route vide et un lampadaire qui grésille (il éclaire vraiment le bitume) */
export const RoutePeur: React.FC<{y?: number; lampadaire?: boolean}> = ({y = 1180, lampadaire = true}) => {
	const t = useTA(), T = useTemps(), on = Math.sin(t * 37) * Math.sin(t * 3.1) > -0.6 ? 0.94 + 0.06 * Math.sin(t * 61) : 0.1, nom = T.neige ? 'route-neige' : 'route';
	return (
		<g>
			<Lieu nom={nom} x={540} y={y + 170} fond={0.45} lumieres={lampadaire ? [{nom: `${nom}-lampe`, force: on * 0.95}] : []} />
			{lampadaire && <Lieu nom="lampadaire" x={930} y={y + 330} s={1.12} lumieres={[{nom: 'lampadaire-lampe', force: on}]} />}
		</g>
	);
};
/** un vieux cimetière : des tombes de pierre de travers, une grille de fer, l'herbe haute */
export const Cimetiere: React.FC<{y?: number; graine?: number}> = ({y = 1260, graine = 2}) => {
	const tv = useTempsVideo(), T = useTemps(), pierre = (i: number, x: number, dy: number, s: number, loin = false) => <Lieu key={i} nom={`tombe-${1 + ((i * 3 + graine) % 7)}`} x={x + hasard(i + graine) * 40} y={y + dy} s={s * (0.92 + 0.2 * hasard(i * 3 + graine))} miroir={hasard(i + 4) > 0.5} tourne={(hasard(i + 9) - 0.5) * 9} heure={loin ? {...T.heure, voile: 0.26} : undefined} />;
	return (
		<g>
			<Lieu nom={T.neige ? 'sol-neige' : 'sol-herbe'} x={540} y={y + 40} fond={0.5} />
			{[-60, 263, 586, 909].map((x, i) => <Lieu key={i} nom="grille" x={x} y={y - 96} s={0.675} loin />)}
			{[110, 390, 640, 900].map((x, i) => pierre(i, x, -46, 0.62, true))}
			<BrumeSVG t={tv} y={y - 30} h={260} force={0.5} v={-9} couleur={T.brume} depart={400} />
			{[40, 330, 700, 980].map((x, i) => pierre(i + 4, x, 78 + (i % 2) * 26, 1.18))}
		</g>
	);
};
/** une vieille pièce, la nuit : papier peint taché, bas de mur laqué, dalles, la lune par la fenêtre (le fond de l'horloge et de la table) ; `bougie` (0 à 1) = la bougie de la table éclaire le mur */
export const PiecePeur: React.FC<{bougie?: Anime}> = ({bougie = 0}) => { const t = useTA(), b = val(bougie, t, 0, 0.6); return <g><rect x={-300} y={-300} width={1700} height={2600} fill="#05070c" /><Lieu nom="piece" x={540} y={960} s={1.06} lumieres={bougie !== 0 ? [{nom: 'piece-bougie', force: b * (0.86 + 0.09 * Math.sin(t * 13) * Math.sin(t * 4.3) + 0.05 * Math.sin(t * 27))}] : []} /></g>; };
/** une vieille horloge arrêtée (heure et minute fixes), qui apparaît en gros */
export const HorlogePeur: React.FC<{x?: number; y?: number; r?: number; heure?: number; minute?: number; debut?: number}> = ({x = 540, y = 820, r = 200, heure = 3, minute = 17, debut = 0}) => {
	const t = useTA(), T = useTemps(), k = entreA(t, debut, debut + 1), ref = useRef<HTMLCanvasElement>(null), N = ['horloge', 'aiguille-heure', 'aiguille-minute'], la = useImages(N.map((n) => `objets/lieu-${n}.webp`));
	// elle se bloque : l'aiguille des minutes essaie d'avancer d'un cran, et retombe
	const d = t - debut - 1, cran = d > 0 ? (d % 1 < 0.12 ? 3.2 * (d % 1) / 0.12 : d % 1 < 0.3 ? 3.2 * Math.exp(-((d % 1) - 0.12) * 26) * Math.cos(((d % 1) - 0.12) * 60) : 0) : 0, am = minute * 6 + Math.round(cran * 4) / 4, ah = ((heure % 12) + minute / 60) * 30, H: Heure = {...T.heure, gam: 1.05, voile: 0, sat: 0.8, mul: '#d3dbef'};
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !la) return; const g = c.getContext('2d')!; g.setTransform(1.6, 0, 0, 1.6, 416, 416); g.clearRect(-260, -260, 520, 520);
		const pose = (n: string) => { const F = LIEUX[n], i = alHeure(n, H); if (F && i) g.drawImage(i, F.x, F.y, F.l, F.h); }; pose('horloge');
		for (const [n, a, z] of [['aiguille-heure', ah, 5], ['aiguille-minute', am, 8]] as const) { g.save(); g.shadowColor = 'rgba(20,10,4,.6)'; g.shadowBlur = z * 1.4; g.shadowOffsetX = z * 1.3; g.shadowOffsetY = z * 1.7; g.rotate((a * Math.PI) / 180); pose(n); g.restore(); }
	}, [la, am, ah, H.mul]);
	return <g transform={`translate(${x} ${y}) scale(${((r / 200) * (0.9 + 0.1 * k)).toFixed(4)})`} opacity={k}><foreignObject x={-260} y={-260} width={520} height={520}><canvas ref={ref} width={832} height={832} style={{display: 'block', width: 520, height: 520}} /></foreignObject></g>;
};
/** la flamme d'une bougie, en `x`, `y` (la mèche) */
const Flamme: React.FC<{x: number; y: number; t: number; h?: number}> = ({x, y, t, h = 58}) => {
	const id = 'f' + useId().replace(/[^a-zA-Z0-9]/g, ''), p = Math.sin(t * 5.1) * 3 + Math.sin(t * 12.7) * 1.8, H = h * (0.94 + 0.07 * Math.sin(t * 9.3) + 0.05 * Math.sin(t * 21)), f = (l: number, a: number, b: number) => `M ${x} ${y - b} C ${x + l} ${y - b} ${x + l * 0.95 + p * 0.3} ${y - a * 0.42} ${x + p} ${y - a} C ${x - l * 0.95 + p * 0.3} ${y - a * 0.42} ${x - l} ${y - b} ${x} ${y - b} Z`;
	return <g><defs><linearGradient id={id} x1="0" x2="0" y1="1" y2="0"><stop offset="0" stopColor="#4d7bff" stopOpacity={0.65} /><stop offset="0.18" stopColor="#ff9a2e" stopOpacity={0.92} /><stop offset="0.6" stopColor="#ffc24a" /><stop offset="1" stopColor="#ff8a1e" stopOpacity={0.85} /></linearGradient><linearGradient id={id + 'c'} x1="0" x2="0" y1="1" y2="0"><stop offset="0" stopColor="#ffcf6e" stopOpacity={0.4} /><stop offset="0.35" stopColor="#fffbe6" /><stop offset="1" stopColor="#ffe690" stopOpacity={0.9} /></linearGradient></defs><path d={f(12, H, 0)} fill={`url(#${id})`} /><path d={f(7, H * 0.7, 5)} fill={`url(#${id}c)`} /></g>;
};
/** une vraie table de pierre avec un repas resté là (assiettes, pain, bouteille, gobelet couché), éclairée par sa bougie ; `chaise` = une chaise renversée devant */
export const TablePeur: React.FC<{y?: number; debut?: number; chaise?: boolean}> = ({y = 1150, debut = 0, chaise = true}) => {
	const t = useTA(), k = entreA(t, debut, debut + 1.2), fl = 0.86 + 0.09 * Math.sin(t * 13) * Math.sin(t * 4.3) + 0.05 * Math.sin(t * 27), F = (LIEUX['table-bougie'] && LIEUX['table-bougie'].flamme) || [3, -200];
	return <g opacity={k}><Lieu nom="table" x={540} y={y} lumieres={[{nom: 'table-bougie', force: fl}]} /><Flamme x={540 + F[0]} y={y + F[1] + 6} t={t} />{chaise && <Lieu nom="table-chaise" x={540} y={y} />}</g>;
};
/** des traces de pas enfoncées dans la neige ou la boue, une à une, en allant vers `vers` */
export const Empreintes: React.FC<{de?: [number, number]; vers?: [number, number]; n?: number; debut?: number; ecart?: number; couleur?: string}> = ({de = [300, 1500], vers = [640, 1000], n = 10, debut = 0, ecart = 0.35, couleur}) => {
	const t = useTA(), T = useTemps(), id = 'e' + useId().replace(/[^a-zA-Z0-9]/g, ''), creux = couleur || (T.neige ? '#46597c' : '#07090f'), bord = T.neige ? '#dbe7fb' : '#5d6a80';
	const semelle = 'M 0 -34 C 13 -34 18 -21 16 -6 C 15 4 10 8 10 15 C 11 24 12 40 0 42 C -12 40 -11 24 -10 15 C -10 8 -15 4 -16 -6 C -18 -21 -13 -34 0 -34 Z';
	return (
		<g>
			<defs><linearGradient id={id} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#02040a" stopOpacity={0.95} /><stop offset="0.45" stopColor={creux} stopOpacity={0.92} /><stop offset="1" stopColor={creux} stopOpacity={0.6} /></linearGradient></defs>
			{Array.from({length: n}).map((_, i) => {
				if (t < debut + i * ecart) return null; const q = i / Math.max(1, n - 1), s = 1 - q * 0.6, a = entreA(t, debut + i * ecart, debut + i * ecart + 0.16), x = de[0] + (vers[0] - de[0]) * q + (i % 2 ? 25 : -25) * s, y = de[1] + (vers[1] - de[1]) * q, ang = (Math.atan2((vers[1] - de[1]) * 1.6, vers[0] - de[0]) * 180) / Math.PI + 90 + (i % 2 ? 7 : -7);
				// vue de biais : la semelle est écrasée en hauteur ; le bord du fond prend la lumière, l'autre reste à l'ombre
				return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s * 1.12).toFixed(3)} ${(s * 0.7).toFixed(3)}) rotate(${ang.toFixed(1)})`} opacity={a}><path d={semelle} transform="translate(3.4 4.6) scale(1.09)" fill={bord} opacity={0.55} /><path d={semelle} transform="translate(-2 -2.4) scale(1.07)" fill="#02040a" opacity={0.4} /><path d={semelle} fill={`url(#${id})`} /><path d="M -11 -14 H 11 M -12 -6 H 12 M -9 22 H 9 M -9 30 H 9" stroke={bord} strokeWidth={2.4} opacity={0.22} /></g>;
			})}
		</g>
	);
};
let FUMEES: HTMLCanvasElement[] | null = null;
/** trois bouffées de vraie fumée, découpées dans la brume */
const fumees = () => { if (FUMEES) return FUMEES; const b = brumeDe('#59657d'); if (!b) return null; FUMEES = [120, 520, 930].map((x0, i) => { const c = toileDe(160, 160), g = c.getContext('2d')!; g.drawImage(b, x0, 90 + i * 20, 230, 230, 0, 0, 160, 160); g.drawImage(b, x0 + 160, 70, 200, 200, 0, 0, 160, 160); g.globalCompositeOperation = 'destination-in'; const r = g.createRadialGradient(80, 80, 12, 80, 80, 78); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,.7)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 160, 160); return c; }); return FUMEES; };
const Fumee: React.FC<{x: number; y: number; t: number; vent?: number}> = ({x, y, t, vent = 1}) => {
	const ref = useRef<HTMLCanvasElement>(null), la = useImages(['objets/brume.webp']);
	useLayoutEffect(() => { const c = ref.current, S = la && fumees(); if (!c || !S) return; const g = c.getContext('2d')!; g.clearRect(0, 0, 420, 260); for (let i = 0; i < 13; i++) { const u = (t * 0.17 + i / 13) % 1, r = 12 + 62 * u ** 0.8, n = Math.floor(t * 0.17 + i / 13); g.save(); g.globalAlpha = Math.min(1, u * 9) * (1 - u) ** 1.3 * 0.95; g.translate((vent > 0 ? 30 : 390) + vent * 330 * u ** 1.25, 226 - 150 * u ** 0.72 + 8 * Math.sin(u * 9 + i)); g.rotate(i * 1.7 + n + u * 1.4); g.drawImage(S[i % 3], -r, -r, 2 * r, 2 * r); g.restore(); } });
	return <foreignObject x={vent > 0 ? x - 30 : x - 390} y={y - 226} width={420} height={260}><canvas ref={ref} width={420} height={260} style={{display: 'block'}} /></foreignObject>;
};
/** un bateau à vapeur qui passe au loin (de `de` à `a` en x, entre `debut` et `debut + duree`), ses hublots allumés avec `feu`, sa fumée derrière lui */
export const BateauPeur: React.FC<{y?: number; de?: number; a?: number; debut?: number; duree?: number; s?: number; feu?: boolean}> = ({y = 1225, de = 1250, a = -250, debut = 0, duree = 8, s = 1, feu = true}) => {
	const t = useTA(), x = de + (a - de) * entreA(t, debut, debut + duree, 0, 1, Easing.linear), roulis = Math.sin(t * 1.4) * 1.6, sens = a < de ? -1 : 1, F = (LIEUX.bateau && LIEUX.bateau.cheminee) || [-32, -113];
	return (
		<g transform={`translate(${x} ${y + Math.sin(t * 1.1) * 3}) scale(${s * sens} ${s})`}>
			<g transform={`rotate(${roulis})`}><Fumee x={F[0]} y={F[1]} t={t + 6} vent={-1} /><Lieu nom="bateau" x={0} y={10} lumieres={feu ? [{nom: 'bateau-feux', force: 0.9 + 0.1 * Math.sin(t * 7)}] : []} /></g>
			<path d={`M -166 ${13 + Math.sin(t * 3)} q 40 -6 84 0 t 84 0 t 84 0 t 84 0`} stroke="#c9d6ea" strokeWidth={3} fill="none" opacity={0.42} strokeLinecap="round" />
		</g>
	);
};
/** l'aile d'un corbeau : l'épaule, le poignet, puis les plumes écartées du bout ; `a` et `b` = la pente du bras et de la main (en radians) */
const aileCorbeau = (a: number, b: number, c: number) => {
	const V = (r: number, q: number, x = 0, y = 0) => [x + c * r * Math.cos(q), y - r * Math.sin(q)], e = [c * 5, -3], w = V(25, a, e[0], e[1]), p = (v: number[]) => `${v[0].toFixed(1)} ${v[1].toFixed(1)}`;
	let d = `M ${p(e)} Q ${p(V(14, a + 0.24, e[0], e[1]))} ${p(w)}`; const doigts = [[33, 0.13], [35, 0], [33, -0.14], [29, -0.3], [24, -0.5]];
	doigts.forEach(([r, q], i) => { const bout = V(r, b + q, w[0], w[1]), creux = V(r * 0.6, b + q - 0.11, w[0], w[1]); d += i ? ` L ${p(bout)}` : ` Q ${p(V(19, b + 0.2, w[0], w[1]))} ${p(bout)}`; d += ` Q ${p(V(r * 0.8, b + q - 0.09, w[0], w[1]))} ${p(creux)}`; });
	const s1 = V(17, a - 0.95, w[0], w[1]), s2 = V(15, a - 0.85, e[0], e[1]); return d + ` Q ${p(s1)} ${p([(s1[0] + s2[0]) / 2, (s1[1] + s2[1]) / 2 + 3])} Q ${p(s2)} ${p([c * 3, 7])} Z`;
};
/** des corbeaux qui traversent le ciel à grands coups d'ailes, puis planent */
export const Corbeaux: React.FC<{n?: number; y?: number; debut?: number}> = ({n = 4, y = 700, debut = 0}) => {
	const t = useTA(); if (t < debut) return null;
	return (
		<g>
			{Array.from({length: n}).map((_, i) => {
				const q = (t - debut) * (0.12 + hasard(i) * 0.05), x = -100 + q * 1300 + i * 60, yy = y + Math.sin(q * 6 + i) * 30 + i * 35, w = t * (9.4 + hasard(i + 3) * 1.8) + i * 2, plane = Math.min(1, Math.max(0, (Math.sin(t * 0.9 + i * 1.7) - 0.55) * 5)), m = 1 - plane, bat = Math.sin(w), s = 0.8 + hasard(i + 6) * 0.6, a = 0.2 + m * bat * 0.62, b = -0.04 + m * Math.sin(w - 0.9) * 0.85;
				return <g key={i} transform={`translate(${x.toFixed(1)} ${(yy + bat * m * 5).toFixed(1)}) rotate(${(Math.cos(q * 6 + i) * 6 + 4).toFixed(1)}) scale(${s.toFixed(2)})`} fill="#05070c">
					<g transform="skewX(-16)"><path d={aileCorbeau(a * 0.96, b * 0.96, 1)} fill="#0b0f17" /></g>
					<path d="M 27 -1 C 22 -3 20 -6 14 -6.5 C 8 -7 4 -5.5 -2 -4 C -12 -2 -18 0 -25 1 L -39 -2 L -37 2 L -41 5 L -36 6 L -38 10 L -24 7 C -14 8 -4 8 4 6 C 12 4.5 17 2.5 20 0.5 Z" />
					<g transform="skewX(12)"><path d={aileCorbeau(a, b, -1)} /></g>
				</g>;
			})}
		</g>
	);
};
/** une vague énorme qui se lève et se brise (entre `debut` et `debut + duree`), avec son écume et ses embruns */
export const VaguePeur: React.FC<{y?: number; debut?: number; duree?: number; x?: number}> = ({y = 1260, debut = 0, duree = 2.4, x = 540}) => {
	const t = useTA(), T = useTemps(), p = entreA(t, debut, debut + duree, 0, 1, Easing.linear), noms = useMemo(() => Array.from({length: N_VAGUE}, (_, i) => `objets/lieu-vague-${String(i + 1).padStart(2, '0')}.webp`), []), la = useImages(noms), ref = useRef<HTMLCanvasElement>(null), F = LIEUX['vague-01'];
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !la || !F) return; const g = c.getContext('2d')!, q = p * (N_VAGUE - 1), i = Math.floor(q), f = q - i; g.clearRect(0, 0, c.width, c.height); if (p <= 0) return;
		// entre deux images, la crête garde une seule hauteur : jamais deux crêtes l'une sur l'autre
		const haute = (n: number) => LIEUX[`vague-${String(Math.min(N_VAGUE, n + 1)).padStart(2, '0')}`]?.crete || 60, H = haute(i) * (1 - f) + haute(i + 1) * f, m = rvb(T.heure.mul), pose = (n: number, a: number) => { const im = imageDe(noms[Math.min(N_VAGUE - 1, n)]), B = LIEUX[`vague-${String(Math.min(N_VAGUE, n + 1)).padStart(2, '0')}`]; if (!im || !B || a <= 0.01) return; const k = c.width / VAGUE[2], z = Math.min(1.7, Math.max(0.55, H / haute(n))); g.globalAlpha = a; g.drawImage(im, (B.x - VAGUE[0]) * k, (B.y * z - VAGUE[1]) * k, B.l * k, B.h * z * k); };
		pose(i, 1); pose(i + 1, f); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(${m.map((v) => Math.round(v * 70)).join()},${(0.28 * (1 - T.eclair)).toFixed(2)})`; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over';
	}, [la, Math.round(p * 400), T.eclair, T.heure.mul]);
	if (!F || p <= 0 || p >= 1) return null;
	return <foreignObject x={x + VAGUE[0]} y={y + VAGUE[1]} width={VAGUE[2]} height={VAGUE[3]}><canvas ref={ref} width={Math.round(VAGUE[2] * 0.75)} height={Math.round(VAGUE[3] * 0.75)} style={{display: 'block', width: VAGUE[2], height: VAGUE[3]}} /></foreignObject>;
};
const N_VAGUE = 30, VAGUE = [-760, -760, 1520, 1240];
