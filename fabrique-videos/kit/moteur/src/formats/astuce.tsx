// L'astuce du quotidien montrée pas à pas (style `astuce`) : « Étape 2 sur 3 », des objets dessinés proprement qui bougent
// tout seuls, des flèches, un chronomètre. JAMAIS de main ni de personne : les objets glissent, tombent, se secouent seuls.
// Tout se place dans un <PlanAstuce> (fond, titre, étapes, carte, chrono) ; les temps sont ceux du plan (0 = début du plan).
// Zones (1080 × 1920) : titre 190-350, étapes 360-440, objets 470-1230 (resserrés d'eux-mêmes au-dessus de la carte), carte qui finit à 1384, sous-titres dessous.
import React from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {BRICOLAGE, INSTRUMENT, Fleche, useTA, usePolicesA, val, Anime, ressortA, entreA, hasard, insec, SousTitresA} from './trait';
import {pousse} from '../mouvement';
import {Decor, Particules, Reflet, TitreVivant, borne, mele, pose, siClair, tonsDe, useArrivee, useTempsFilm} from '../vie';

// ---------- les palettes ----------
export type PaletteAstuce = {fond: string; fond2: string; rond: string; rond2: string; encre: string; accent: string; doux: string; carte: string; ombre: string; jaune: string; vert: string};
export const PALETTES_ASTUCE: Record<string, PaletteAstuce> = {
	menthe: {fond: '#c6f1e1', fond2: '#aee5d0', rond: '#d9f7ea', rond2: '#ace6d0', encre: '#123d33', accent: '#ff6b4a', doux: '#4c7a6d', carte: '#ffffff', ombre: '#8fd3bb', jaune: '#ffd23f', vert: '#2f8f6f'},
	peche: {fond: '#ffe4d1', fond2: '#ffd0b3', rond: '#fff0e6', rond2: '#ffc9a6', encre: '#4a1f12', accent: '#e8432a', doux: '#9a5a44', carte: '#ffffff', ombre: '#f2a98a', jaune: '#ffd23f', vert: '#2f8f6f'},
	ciel: {fond: '#dbeeff', fond2: '#c3e1ff', rond: '#ecf6ff', rond2: '#b5d8fb', encre: '#0f2e4d', accent: '#ff6b4a', doux: '#4f6f8f', carte: '#ffffff', ombre: '#9cc6ef', jaune: '#ffd23f', vert: '#2f8f6f'},
	citron: {fond: '#fff5bf', fond2: '#ffeb94', rond: '#fffbe0', rond2: '#ffe680', encre: '#3d3300', accent: '#e85d04', doux: '#8a7a2a', carte: '#ffffff', ombre: '#e9cf5c', jaune: '#ff9f1c', vert: '#2f8f6f'},
	lavande: {fond: '#ebe4ff', fond2: '#dcd0ff', rond: '#f5f1ff', rond2: '#cfc0ff', encre: '#2a1b5c', accent: '#ff4f8b', doux: '#6a5a9a', carte: '#ffffff', ombre: '#b9a8f0', jaune: '#ffd23f', vert: '#2f8f6f'},
	ardoise: {fond: '#22303c', fond2: '#18222b', rond: '#2b3b49', rond2: '#1d2a35', encre: '#f3f6f8', accent: '#ffb02e', doux: '#9fb3c2', carte: '#f3f6f8', ombre: '#0f161c', jaune: '#ffd23f', vert: '#3fbf8f'},
};
const PalCtx = React.createContext<PaletteAstuce>(PALETTES_ASTUCE.menthe);
export const usePaletteAstuce = () => React.useContext(PalCtx);
const enc = (p: PaletteAstuce) => (p.encre === '#f3f6f8' ? '#18222b' : p.encre); // l'encre des objets reste foncée sur fond sombre

/** le titre : `accent` = le morceau écrit dans la couleur d'accent (souvent la promesse : « en 3 secondes ») */
const TitreAstuce: React.FC<{texte: string; accent?: string; p: PaletteAstuce; debut: number; taille: number}> = ({texte, accent, p, debut, taille}) => {
	const t = useTA(), k = ressortA(t, debut, 170, 15);
	const i = accent ? texte.indexOf(accent) : -1;
	const morceaux = i >= 0 ? [texte.slice(0, i), accent!, texte.slice(i + accent!.length)] : [texte, '', ''];
	const br = (s: string) => insec(s).split('\n').map((x, j) => <React.Fragment key={j}>{j > 0 && <br />}{x}</React.Fragment>);
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 190, pointerEvents: 'none'}}>
			<div style={{width: 900, textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.02, letterSpacing: -1.5, color: p.encre, transform: `translateY(${(1 - k) * 30}px)`, opacity: Math.min(1, k * 1.5)}}>
				{br(morceaux[0])}<span style={{color: p.accent}}>{br(morceaux[1])}</span>{br(morceaux[2])}
			</div>
		</AbsoluteFill>
	);
};

/** les étapes en pastilles : faites (coche), en cours (foncée), à venir (claire) */
const Etapes: React.FC<{noms: string[]; actuelle: number; p: PaletteAstuce; depuis: number}> = ({noms, actuelle, p, depuis}) => {
	const t = useTA(), sombre = p.encre === '#f3f6f8', ecrit = Math.max(26, Math.min(37, (950 - noms.length * 112) / (0.56 * Math.max(1, noms.join('').length))));
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 362, pointerEvents: 'none'}}>
			<div style={{display: 'flex', gap: 14, justifyContent: 'center', width: 1000, flexWrap: 'nowrap'}}>
				{noms.map((n, i) => {
					const fait = i < actuelle, actif = i === actuelle, kc = fait ? ressortA(t, depuis, 260, 11) : 1, ka = actif ? ressortA(t, depuis, 200, 12) : 1;
					return (
						<div key={i} style={{display: 'flex', alignItems: 'center', gap: 12, padding: '10px 24px 10px 10px', borderRadius: 999, fontFamily: BRICOLAGE, fontWeight: 600, fontSize: ecrit, whiteSpace: 'nowrap',
							background: actif ? p.encre : sombre ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.55)', color: actif ? p.fond : sombre ? '#dfe7ee' : p.doux, boxShadow: actif ? `0 0 0 ${(4 + 5 * Math.sin(t * 4)).toFixed(1)}px ${p.jaune}66` : undefined, transform: `scale(${actif ? 0.9 + 0.16 * ka : 1})`}}>
							<span style={{width: 50, height: 50, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 28, background: fait ? p.vert : actif ? p.jaune : '#fff', color: fait ? '#fff' : p.encre, transform: `scale(${kc})`}}>{fait ? '✓' : i + 1}</span>{n}
						</div>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

/** le chronomètre jaune : un texte (« 3 s », « 48 h ») ou un nombre qui compte de `de` à `a` */
export const ChronoAstuce: React.FC<{x?: number; y?: number; texte?: string; de?: number; a?: number; unite?: string; debut?: number; duree?: number; taille?: number}> = ({x = 835, y = 1265, texte, de, a, unite = '', debut = 0, duree = 2, taille = 150}) => {
	const t = useTA(), p = usePaletteAstuce(), k = ressortA(t, debut, 240, 11);
	if (t < debut - 0.05) return null;
	const compte = de !== undefined && a !== undefined;
	const v = compte ? Math.round(de! + (a! - de!) * entreA(t, debut + 0.2, debut + 0.2 + duree, 0, 1, Easing.inOut(Easing.quad))) : 0;
	const tour = entreA(t, debut + 0.2, debut + 0.2 + (compte ? duree : 1.5), 0, 1, Easing.linear);
	const r = taille / 2, c = 2 * Math.PI * (r - 16);
	const lab = compte ? `${v}${unite ? ' ' + unite : ''}` : texte || '';
	return (
		<div style={{position: 'absolute', left: x - r, top: y - r, width: taille, height: taille, transform: `scale(${k}) rotate(${8 + Math.sin(t * 3) * 2}deg)`, zIndex: 5}}>
			<svg width={taille} height={taille} style={{position: 'absolute', inset: 0}}>
				<circle cx={r} cy={r} r={r - 4} fill={p.jaune} stroke={enc(p)} strokeWidth={7} />
				<circle cx={r} cy={r} r={r - 16} fill="none" stroke={enc(p)} strokeOpacity={0.25} strokeWidth={6} strokeDasharray={c} strokeDashoffset={c * (1 - tour)} transform={`rotate(-90 ${r} ${r})`} />
				<rect x={r - 9} y={-14} width={18} height={18} rx={4} fill={enc(p)} />
			</svg>
			<div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: Math.min(taille * 0.36, (taille * 0.78) / (Math.max(1, lab.length) * 0.58)), color: enc(p), textAlign: 'center', lineHeight: 0.95, whiteSpace: 'nowrap'}}>{lab}</div>
		</div>
	);
};

type Carte = {texte: string; etiquette?: string; debut?: number};
// 3.33 : la carte finit au-dessus des sous-titres (avant, ils s'écrivaient sur sa deuxième ligne) et grandit vers le haut ; les objets,
// placés entre y = 470 et 1230, se resserrent d'eux-mêmes au-dessus d'elle : rien à changer dans un plan déjà écrit
const BAS_CARTE = 1384, SERRE = 0.89, HAUT_CARTE_AVANT = 1290;
/**
 * Le plan d'une astuce. `etapes` = les noms courts des étapes (2 à 4 mots chacun), `etape` = l'étape en cours (1, 2, 3…,
 * 0 = aucune, ou des clés [[temps, n], …]) ; la carte du bas dit « ÉTAPE n SUR N » toute seule (ou `carte.etiquette`).
 * Les enfants sont des éléments SVG (Bocal, Oeuf, Avocat…) en coordonnées 1080 × 1920.
 */
export const PlanAstuce: React.FC<{palette?: string; titre?: string; accent?: string; titreDebut?: number; titreTaille?: number; etapes?: string[]; etape?: Anime; carte?: Carte; chrono?: React.ReactNode; zoom?: Anime; sousTitres?: boolean; table?: boolean; children?: React.ReactNode}> = ({palette = 'menthe', sousTitres = true, table = true, titre, accent, titreDebut = -1, titreTaille = 78, etapes, etape = 0, carte, chrono, zoom, children}) => {
	usePolicesA();
	const t = useTA(), p = PALETTES_ASTUCE[palette] || PALETTES_ASTUCE.menthe;
	const n = Math.round(val(etape, t, 0, 0.01));
	const depuis = typeof etape === 'number' ? 0 : [...(etape as [number, number][])].reverse().find(([ti]) => t >= ti)?.[0] ?? 0;
	const z = val(zoom, t, 1, 0.6) * (1 + pousse(t, 0.02, 0.06));
	// 3.34 : le monde du sujet au bas de l'image, une lumière qui se promène, et les objets qui glissent à leur place à chaque étape
	const film = useTempsFilm(), arr = useArrivee(), g = `translate(${((1 - arr.k) * 420 * arr.sens).toFixed(2)} 0) translate(540 850) rotate(${((1 - arr.k) * 9 * arr.sens).toFixed(3)}) translate(-540 -850)`, tons = tonsDe([p.fond2, p.fond, p.ombre]);
	const kc = carte ? ressortA(t, carte.debut ?? 0.15, 170, 15) : 0;
	const etiq = carte?.etiquette ?? (n > 0 && etapes && n <= etapes.length ? `Étape ${n} sur ${etapes.length}` : '');
	return (
		<PalCtx.Provider value={p}>
			<AbsoluteFill {...siClair(p.fond)} style={{background: `linear-gradient(180deg, ${p.fond}, ${p.fond2})`}}>
				<div style={{position: 'absolute', width: 360, height: 360, borderRadius: '50%', background: p.rond, left: 740 + Math.sin(film * 0.4) * 34, top: 165 + Math.cos(film * 0.3) * 26, transform: `scale(${(1 + 0.08 * Math.sin(film * 0.7)).toFixed(4)})`}} />
				<div style={{position: 'absolute', width: 460, height: 460, borderRadius: '50%', background: p.rond2, left: -140 + Math.cos(film * 0.35) * 34, top: 1110 + Math.sin(film * 0.4) * 26, transform: `scale(${(1 + 0.07 * Math.sin(film * 0.6 + 2)).toFixed(4)})`}} />
				<Decor tons={tons} bas={table ? (carte ? 912 : 985) - 1800 : 110} force={table ? 0.5 : 1} />
				{/* 3.34 : la table, un peu plus foncée que le mur, avec son bord éclairé : les objets sont posés quelque part */}
				{table && <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
					<defs><linearGradient id="table-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mele(p.fond2, p.ombre, 0.75)} /><stop offset="0.3" stopColor={mele(p.fond2, p.ombre, 0.35)} /><stop offset="1" stopColor={mele(p.fond2, p.ombre, 0.8)} /></linearGradient></defs>
					<rect x={0} y={carte ? 912 : 985} width={1080} height={1020} fill="url(#table-a)" /><rect x={0} y={carte ? 912 : 985} width={1080} height={16} fill="#ffffff" opacity={p.encre === '#f3f6f8' ? 0.1 : 0.5} />
				</svg>}
				<Particules type="signes" t={film} nombre={26} couleur={mele(p.fond2, p.ombre, 0.5)} force={0.8} />
				<svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
					{/* la lumière vient d'en haut à gauche : le volume (`vol-a`) et la rondeur (`rond-a`) se posent sur chaque objet */}
					<defs>
						<linearGradient id="vol-a" x1="0" y1="0" x2="1" y2="0.8"><stop offset="0" stopColor="#ffffff" stopOpacity={0.5} /><stop offset="0.36" stopColor="#ffffff" stopOpacity={0} /><stop offset="0.6" stopColor="#24103a" stopOpacity={0} /><stop offset="1" stopColor="#24103a" stopOpacity={0.32} /></linearGradient>
						<radialGradient id="rond-a" cx="0.36" cy="0.28" r="0.82"><stop offset="0" stopColor="#ffffff" stopOpacity={0.6} /><stop offset="0.4" stopColor="#ffffff" stopOpacity={0} /><stop offset="0.66" stopColor="#24103a" stopOpacity={0.03} /><stop offset="1" stopColor="#24103a" stopOpacity={0.36} /></radialGradient>
						<linearGradient id="eau-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a6e0ff" /><stop offset="1" stopColor="#3f9fe6" /></linearGradient>
						<linearGradient id="feu-a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ffe45c" /><stop offset="0.5" stopColor="#ff9a2e" /><stop offset="1" stopColor="#f2412e" /></linearGradient>
					</defs>
					<g transform={carte ? `translate(540 462) scale(${SERRE}) translate(-540 -470)` : undefined}><g transform={`${g} translate(540 850) scale(${z}) translate(-540 -850)`}>{children}</g></g>
				</svg>
				{titre && <TitreAstuce texte={titre} accent={accent} p={p} debut={titreDebut} taille={titreTaille} />}
				{etapes && <Etapes noms={etapes} actuelle={n - 1} p={p} depuis={depuis} />}
				{carte && (
					<div style={{position: 'absolute', left: 80, bottom: 1920 - BAS_CARTE, width: 820, padding: '30px 40px 34px', background: p.carte, borderRadius: 40, boxShadow: `0 16px 0 ${p.ombre}, 0 34px 60px ${p.encre}22`, transform: `translateY(${((1 - kc) * 260).toFixed(2)}px) rotate(${((1 - kc) * 5 * arr.sens + 0.35 * Math.sin(film * 1.3)).toFixed(3)}deg)`, opacity: Math.min(1, kc * 2)}}>
						<div style={{position: 'absolute', inset: 0, borderRadius: 40, overflow: 'hidden'}}><Reflet t={t - (carte.debut ?? 0.15) - 0.3} duree={0.9} force={0.8} /></div>
						{etiq && <div style={{fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: p.accent, textTransform: 'uppercase', marginBottom: 8}}>{etiq}</div>}
						<div style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: carte.texte.length > 60 ? 46 : 54, lineHeight: 1.06, letterSpacing: -1, color: enc(p)}}><TitreVivant texte={insec(carte.texte)} t={t - (carte.debut ?? 0.15) - 0.12} pas={0.045} couleur={enc(p)} /></div>
						{/* le chronomètre se pose sur le coin de la carte, où qu'elle commence */}
						<div style={{position: 'absolute', left: -80, top: -HAUT_CARTE_AVANT, width: 1080, height: 1920, pointerEvents: 'none'}}>{chrono}</div>
					</div>
				)}
				{!carte && chrono}
				{sousTitres && <SousTitresA y={1420} centre={490} police={BRICOLAGE} poids={800} taille={58} couleur={enc(p)} actif={p.accent} fond={p.carte} />}
			</AbsoluteFill>
		</PalCtx.Provider>
	);
};

// ---------- les objets (dessinés proprement, trait foncé, sans main) ----------
type Pos = {x?: Anime; y?: Anime; s?: Anime; rot?: Anime; debut?: number; entree?: 'pop' | 'tombe' | 'gauche' | 'droite' | 'aucune'};
/** position animée commune : entrée (pop, tombe d'en haut, glisse) puis les images clés */
const usePos = ({x = 540, y = 850, s = 1, rot = 0, debut = 0, entree = 'pop'}: Pos) => {
	const t = useTA();
	// 3.33 : un objet là dès le début du plan est déjà à moitié entré sur la première image (avant, elle était vide)
	const d = debut >= 0 && debut <= 0.05 ? debut - 0.1 : debut, k = entree === 'aucune' ? 1 : entree === 'tombe' ? entreA(t, d, d + 0.45, 0, 1, Easing.bounce) : ressortA(t, d, 190, 13);
	let X = val(x, t, 540), Y = val(y, t, 850), S = val(s, t, 1);
	if (entree === 'pop') S *= k; else if (entree === 'tombe') Y -= (1 - k) * 900; else if (entree === 'gauche') X -= (1 - k) * 900; else if (entree === 'droite') X += (1 - k) * 900;
	return {t, X, Y, S, R: val(rot, t, 0), visible: t >= debut - 0.01 || entree === 'aucune'};
};
const Ombre: React.FC<{w: number; y?: number; o?: number}> = ({w, y = 0, o = 0.2}) => { const p = usePaletteAstuce(); return <g fill={enc(p)}><ellipse cx={w * 0.12} cy={y} rx={w * 1.12} ry={w * 0.15} opacity={o * 0.5} /><ellipse cx={0} cy={y} rx={w * 0.86} ry={w * 0.1} opacity={o} /></g>; };
/** la lumière posée sur une forme : `rond` pour ce qui est bombé (un fruit, un œuf), sinon une face éclairée d'un côté */
const Volume: React.FC<{d: string; rond?: boolean; transform?: string}> = ({d, rond, transform}) => <path d={d} transform={transform} fill={`url(#${rond ? 'rond-a' : 'vol-a'})`} />;

/** un bocal en verre : `eau` (0 à 1), `plouf` = le moment où quelque chose tombe dedans (l'eau saute et éclabousse), `secoue` = il se secoue fort (avec les traits de mouvement), `ouvert` = couvercle levé (0 à 1). Les enfants vont dedans. */
export const Bocal: React.FC<Pos & {eau?: number; secoue?: boolean | [number, number]; ouvert?: Anime; plouf?: number; children?: React.ReactNode}> = ({eau = 0.3, secoue, ouvert = 0, plouf, children, ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	const sec = secoue === true || (Array.isArray(secoue) && t >= secoue[0] && t <= secoue[1]);
	const ang = sec ? Math.sin(t * 28) * 13 : 0, dx = sec ? Math.sin(t * 28 + 1) * 18 : 0;
	const o = val(ouvert, t, 0);
	const id = `bocal-${Math.round(hasard(X + Y) * 1e6)}`;
	const niv = 260 - eau * 520 + 260, up = plouf === undefined ? -1 : t - plouf, houle = up > 0 ? 46 * Math.exp(-3.2 * up) : 0, v1 = (sec ? 26 : 5) + houle, v2 = Math.sin(t * (sec || houle > 4 ? 13 : 5)); // y de la surface (bocal de -260 à +260)
	return (
		<g transform={`translate(${X} ${Y}) scale(${S})`}>
			<Ombre w={250} y={300} />
			{sec && <g stroke={E} strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.85}>
				<path d="M -285 -130 Q -340 0 -285 130" /><path d="M -335 -80 Q -370 0 -335 80" opacity={0.5} />
				<path d="M 285 -170 Q 340 -40 285 90" /><path d="M 335 -120 Q 370 -40 335 40" opacity={0.5} />
			</g>}
			<g transform={`rotate(${R + ang}) translate(${dx} 0)`}>
				<defs><clipPath id={id}><rect x={-210} y={-250} width={420} height={510} rx={80} /></clipPath></defs>
				<rect x={-210} y={-250} width={420} height={510} rx={80} fill="#e9fbf4" />
				<g clipPath={`url(#${id})`}>
					<path d={`M -240 ${niv - 275 - v1 * v2 * 0.5} Q -120 ${niv - 285 - v1 * v2} 0 ${niv - 270} T 240 ${niv - 270 + v1 * v2 * 0.5} L 240 300 L -240 300 Z`} fill="#c4ecff" opacity={0.9} />
					<g transform={`translate(0 ${((eau > 0 ? 5 * Math.sin(t * 2.6) : 0) + houle * v2 * 0.5).toFixed(2)}) rotate(${(eau > 0 ? 2.4 * Math.sin(t * 1.9) + houle * 0.12 * v2 : 0).toFixed(2)})`}>{children}</g>
					<path d={`M -240 ${niv - 260 + v1 * v2 * 0.6} Q -120 ${niv - 260 + v1 * v2 * 1.4} 0 ${niv - 260} T 240 ${niv - 260 - v1 * v2 * 0.6} L 240 300 L -240 300 Z`} fill="url(#eau-a)" opacity={0.62} />
					{Array.from({length: sec ? 12 : 6}).map((_, i) => { const q = (t * (sec ? 1.7 : 0.55) + hasard(i + 6)) % 1; return <circle key={i} cx={-160 + hasard(i + 2) * 320 + 8 * Math.sin(t * 5 + i)} cy={250 - q * (eau * 480)} r={5 + 8 * hasard(i)} fill="none" stroke="#ffffff" strokeWidth={4} opacity={0.75 * (1 - q)} />; })}
				</g>
				<rect x={-210} y={-250} width={420} height={510} rx={80} fill="url(#verre-a)" stroke={E} strokeWidth={9} />
				<defs><linearGradient id="verre-a" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity={0.55} /><stop offset="0.5" stopColor="#fff" stopOpacity={0.15} /><stop offset="1" stopColor="#fff" stopOpacity={0.4} /></linearGradient></defs>
				<path d="M -170 -190 Q -182 -50 -170 150" stroke="#fff" strokeWidth={18} strokeLinecap="round" fill="none" opacity={0.9} /><path d="M -132 -196 L -132 -60" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.7} /><path d="M 176 -150 Q 186 60 168 190" stroke="#0f3a52" strokeWidth={14} strokeLinecap="round" fill="none" opacity={0.12} />
				<rect x={-175} y={-290} width={350} height={50} rx={14} fill="#e9fbf4" stroke={E} strokeWidth={9} />
				<g data-couvercle transform={`translate(${(o * 296).toFixed(2)} ${(-321 + o * 388 - 170 * Math.sin(Math.PI * o)).toFixed(2)}) rotate(${(o * 83).toFixed(2)}) translate(0 321)`}>
					<rect x={-195} y={-365} width={390} height={88} rx={22} fill={p.accent} stroke={E} strokeWidth={9} /><rect x={-195} y={-365} width={390} height={88} rx={22} fill="url(#vol-a)" />
					<path d="M -155 -350 v 58 M -105 -350 v 58 M -55 -350 v 58 M -5 -350 v 58 M 45 -350 v 58 M 95 -350 v 58 M 145 -350 v 58" stroke="#00000033" strokeWidth={7} />
				</g>
				{plouf !== undefined && <Plouf x={0} y={-250} debut={plouf} />}
			</g>
		</g>
	);
};

/** un œuf dur : `etat` = 'entier' | 'fele' | 'epluche' | 'coupe' (en deux, avec son jaune) | 'colle' (la coquille qui ne veut pas partir) */
export const Oeuf: React.FC<Pos & {etat?: 'entier' | 'fele' | 'epluche' | 'colle' | 'coupe'}> = ({etat = 'entier', ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	const forme = 'M 0 -165 C 85 -165 135 -55 135 25 C 135 105 75 160 0 160 C -75 160 -135 105 -135 25 C -135 -55 -85 -165 0 -165 Z', tire = Math.max(0, Math.sin(t * 3.1)) ** 3;   // « colle » : on tire sur la coquille, elle se soulève… et revient
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<g transform={`rotate(${-R})`}><Ombre w={128} y={164} /></g>
			<path d={forme} fill={etat === 'epluche' || etat === 'colle' || etat === 'coupe' ? '#fffdf6' : '#f2c892'} stroke={E} strokeWidth={8} />
			{(etat === 'entier' || etat === 'fele') && [[-60, 40], [40, -60], [70, 60], [-20, 110], [20, 20], [-80, -30], [90, 0], [0, -110], [-40, -50]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={3 + 3 * hasard(i)} fill="#a86a34" opacity={0.35} />)}
			<Volume d={forme} rond />
			{etat === 'coupe' && <g><path d={forme} transform="scale(0.9)" fill="#ffffff" opacity={0.85} /><circle cx={2} cy={28} r={72} fill="#ffa51f" stroke="#e07f0c" strokeWidth={6} /><circle cx={2} cy={28} r={72} fill="url(#rond-a)" /><ellipse cx={-26} cy={0} rx={18} ry={12} fill="#fff" opacity={0.75} transform="rotate(-30 -26 0)" /></g>}
			{/* « colle » : la coquille qui ne part pas, un grand morceau en bas, deux éclats, et le blanc arraché par endroits */}
			{etat === 'colle' && <>
				<path d="M -135 25 C -135 105 -75 160 0 160 C 75 160 135 105 135 25 L 112 4 L 88 34 L 58 -10 L 26 28 L -2 -16 L -36 22 L -64 -22 L -96 14 L -119 -8 Z" fill="#f2c892" stroke={E} strokeWidth={6} strokeLinejoin="round" />
				<path d="M -135 25 C -135 105 -75 160 0 160 C 75 160 135 105 135 25 L 112 4 L 88 34 L 58 -10 L 26 28 L -2 -16 L -36 22 L -64 -22 L -96 14 L -119 -8 Z" fill="url(#vol-a)" />
				{/* un éclat qu'on tire : il se soulève, la petite peau s'étire, et il se recolle */}
				{tire > 0.02 && <path d={`M 26 -86 Q ${36 + 20 * tire} ${-104 - 40 * tire} ${40 + 46 * tire} ${-96 - 66 * tire} M 72 -78 Q ${78 + 20 * tire} ${-96 - 30 * tire} ${80 + 44 * tire} ${-86 - 56 * tire}`} stroke="#e2d8bb" strokeWidth={7} fill="none" />}
				<path transform={`translate(${46 * tire} ${-66 * tire}) rotate(${26 * tire} 50 -90)`} d="M 28 -124 L 62 -112 L 78 -74 L 46 -60 L 22 -86 Z" fill="#f2c892" stroke={E} strokeWidth={5} strokeLinejoin="round" />
				<path d="M -96 -62 L -66 -80 L -46 -58 L -64 -38 L -94 -40 Z" fill="#f2c892" stroke={E} strokeWidth={5} strokeLinejoin="round" />
				<path d="M -22 -64 C -8 -78 18 -72 18 -56 C 18 -42 -8 -36 -20 -46 Z M 88 -46 C 100 -50 112 -38 107 -26 C 100 -14 84 -22 82 -32 Z M -20 -126 C -10 -134 6 -128 4 -118 C 0 -108 -18 -110 -22 -118 Z" fill="#e2d8bb" />
			</>}
			{etat === 'fele' && <path d="M -120 -10 L -80 -40 L -50 0 L -10 -45 L 30 0 L 65 -40 L 95 -5 L 125 -30" stroke={E} strokeWidth={6} fill="none" strokeLinejoin="round" />}
			{etat === 'fele' && <path d="M -135 25 C -135 105 -75 160 0 160 C 75 160 135 105 135 25 L 95 -5 L 65 -40 L 30 0 L -10 -45 L -50 0 L -80 -40 L -120 -10 Z" fill="#e8c08a" opacity={0.5} />}
			{etat !== 'colle' && etat !== 'coupe' && <ellipse cx={-45} cy={-85} rx={22} ry={40} fill="#fff" opacity={0.85} transform="rotate(-20 -45 -85)" />}
		</g>
	);
};

/** des morceaux de coquille qui volent (autour de 0,0) */
export const Coquilles: React.FC<{x: number; y: number; debut?: number}> = ({x, y, debut = 0}) => {
	const t = useTA(), p = usePaletteAstuce(), E = enc(p);
	if (t < debut) return null;
	return <g transform={`translate(${x} ${y})`}>{[0, 1, 2, 3, 4, 5].map((i) => { const a = hasard(i) * Math.PI * 2, d = 60 + ((t - debut) * 120 + hasard(i + 9) * 80) % 160; return <path key={i} transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d}) rotate(${(t - debut) * 200 * (i % 2 ? 1 : -1)})`} d="M -18 -10 L 16 -16 L 20 12 L -14 16 Z" fill="#f2d3a6" stroke={E} strokeWidth={5} strokeLinejoin="round" />; })}</g>;
};

/** un avocat : `mur` de 0 (vert, dur) à 1 (presque noir, mûr) ; `coupe` = coupé en deux (chair et noyau) */
export const Avocat: React.FC<Pos & {mur?: Anime; coupe?: boolean; dur?: boolean}> = ({mur = 0, coupe, dur, ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	const m = val(mur, t, 0);
	const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * m)).join(',')})`;
	const peau = mix([88, 140, 52], [58, 42, 38]);
	const forme = 'M 0 -170 C 55 -170 70 -110 80 -60 C 100 0 130 40 125 95 C 118 160 60 185 0 185 C -60 185 -118 160 -125 95 C -130 40 -100 0 -80 -60 C -70 -110 -55 -170 0 -170 Z';
	if (coupe) return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={150} y={195} />
			<path d={forme} fill={peau} stroke={E} strokeWidth={8} />
			<path transform="scale(0.86) translate(0 8)" d={forme} fill="#d8e87a" />
			<path transform="scale(0.62) translate(0 30)" d={forme} fill="#eef3a0" opacity={0.8} />
			<Volume d={forme} />
			<circle cx={0} cy={70} r={62} fill="#a0642f" stroke={E} strokeWidth={7} /><circle cx={0} cy={70} r={62} fill="url(#rond-a)" />
			<ellipse cx={-20} cy={50} rx={14} ry={20} fill="#fff" opacity={0.35} />
		</g>
	);
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={140} y={195} />
			<path d={forme} fill={peau} stroke={E} strokeWidth={8} />
			{Array.from({length: 14}).map((_, i) => <circle key={i} cx={(hasard(i) - 0.5) * 170} cy={-100 + hasard(i + 3) * 260} r={4 + hasard(i + 5) * 4} fill="#00000022" />)}
			<Volume d={forme} rond />
			<path d="M -6 -170 Q -2 -190 8 -196" stroke="#6b4a2a" strokeWidth={10} strokeLinecap="round" fill="none" />
			<ellipse cx={-50} cy={-40} rx={18} ry={46} fill="#fff" opacity={0.25} transform="rotate(15 -50 -40)" />
			{dur && <g stroke={E} strokeWidth={6} strokeLinecap="round" opacity={0.5 + 0.5 * Math.abs(Math.sin(t * 5))}><path d="M 150 -60 L 185 -75 M 155 -20 L 195 -20 M 150 20 L 185 35" /></g>}
		</g>
	);
};

/** une banane : `mur` de 0 (verte) à 1 (jaune tachetée) */
export const Banane: React.FC<Pos & {mur?: Anime}> = ({mur = 0.7, ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	const m = val(mur, t, 0.7), c = m < 0.5 ? `rgb(${Math.round(150 + 210 * m)},${Math.round(200 + 20 * m)},${Math.round(70 - 30 * m)})` : '#ffd84a';
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={170} y={110} />
			<path d="M -200 -40 C -150 70 120 90 200 -60 C 205 -70 220 -66 215 -50 C 170 90 -120 140 -220 -20 Z" fill={c} stroke={E} strokeWidth={8} strokeLinejoin="round" />
			<Volume d="M -200 -40 C -150 70 120 90 200 -60 C 205 -70 220 -66 215 -50 C 170 90 -120 140 -220 -20 Z" />
			<path d="M -190 -20 C -120 60 100 70 190 -40" stroke="#00000022" strokeWidth={8} fill="none" />
			<path d="M 200 -60 L 228 -92 L 244 -82 L 215 -50" fill="#6b5a2a" stroke={E} strokeWidth={7} strokeLinejoin="round" />
			<path d="M -220 -20 L -232 -10 L -214 2" stroke={E} strokeWidth={7} fill="#3a2a1a" />
			{m > 0.75 && [[-100, 50], [-20, 72], [70, 58], [130, 20], [-150, 15]].map(([a, b], i) => <ellipse key={i} cx={a} cy={b} rx={7} ry={5} fill="#6b4a1a" opacity={(m - 0.75) * 4} />)}
		</g>
	);
};

/** une pomme */
export const PommeAstuce: React.FC<Pos & {couleur?: string}> = ({couleur = '#ff5d5d', ...pos}) => {
	const {X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={120} y={135} />
			<path d="M 0 -80 C -50 -120 -135 -95 -130 0 C -125 90 -60 140 0 118 C 60 140 125 90 130 0 C 135 -95 50 -120 0 -80 Z" fill={couleur} stroke={E} strokeWidth={8} />
			<Volume d="M 0 -80 C -50 -120 -135 -95 -130 0 C -125 90 -60 140 0 118 C 60 140 125 90 130 0 C 135 -95 50 -120 0 -80 Z" rond />
			<path d="M 0 -80 Q -6 -115 10 -140" stroke="#6b4a2a" strokeWidth={10} fill="none" strokeLinecap="round" />
			<path d="M 10 -110 C 40 -150 85 -140 95 -125 C 65 -105 35 -100 10 -110 Z" fill="#57c27a" stroke={E} strokeWidth={6} />
			<ellipse cx={-60} cy={-30} rx={18} ry={36} fill="#fff" opacity={0.35} transform="rotate(20 -60 -30)" />
		</g>
	);
};

/** un demi-citron vu de face */
export const Citron: React.FC<Pos> = (pos) => {
	const {X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={120} y={130} />
			<circle r={120} fill="#ffe14d" stroke={E} strokeWidth={8} />
			<circle r={100} fill="#fff6b0" />
			{Array.from({length: 8}).map((_, i) => <path key={i} d={`M 0 0 L ${Math.cos((i / 8) * Math.PI * 2) * 92} ${Math.sin((i / 8) * Math.PI * 2) * 92}`} stroke="#ffe14d" strokeWidth={10} />)}
			<circle r={12} fill="#fff6b0" /><circle r={120} fill="url(#rond-a)" opacity={0.8} />
		</g>
	);
};

/** un verre : `niveau` d'eau (0 à 1), `bulles` = eau gazeuse, `couleur` du liquide */
export const VerreAstuce: React.FC<Pos & {niveau?: Anime; bulles?: boolean; couleur?: string; glacons?: number}> = ({niveau = 0.7, bulles, couleur = '#7cc8ff', glacons = 0, ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	const n = val(niveau, t, 0.7), ny = 170 - n * 320;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={110} y={178} />
			<path d={`M ${-110 + (1 - n) * 20} ${ny} L -90 170 L 90 170 L ${110 - (1 - n) * 20} ${ny} Z`} fill={couleur} opacity={0.85} /><path d={`M ${-110 + (1 - n) * 20} ${ny} L -90 170 L 90 170 L ${110 - (1 - n) * 20} ${ny} Z`} fill="url(#vol-a)" /><ellipse cx={0} cy={ny} rx={Math.max(10, 110 - (1 - n) * 20)} ry={13} fill="#ffffff" opacity={0.45} />
			{bulles && Array.from({length: 9}).map((_, i) => { const q = (t * 0.8 + hasard(i)) % 1; return <circle key={i} cx={-70 + hasard(i + 2) * 140} cy={165 - q * (165 - ny)} r={5 + hasard(i) * 5} fill="none" stroke="#fff" strokeWidth={3} opacity={1 - q * 0.6} />; })}
			{Array.from({length: glacons}).map((_, i) => <rect key={i} x={-70 + i * 50} y={ny - 30 + Math.sin(t * 2 + i) * 6} width={56} height={56} rx={10} fill="#ffffffcc" stroke={E} strokeWidth={5} transform={`rotate(${i * 17 - 10} ${-42 + i * 50} ${ny})`} />)}
			<path d="M -130 -170 L -90 170 L 90 170 L 130 -170" fill="#ffffff33" stroke={E} strokeWidth={8} strokeLinejoin="round" />
			<path d="M -95 -130 L -70 120" stroke="#fff" strokeWidth={12} strokeLinecap="round" opacity={0.7} />
		</g>
	);
};

/** une casserole sur le feu : `bout` = l'eau bout (bulles et vapeur) */
export const Casserole: React.FC<Pos & {bout?: boolean; couleur?: string; children?: React.ReactNode}> = ({bout, couleur = '#8fa3b5', children, ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			{bout && [0, 1, 2, 3, 4, 5].map((i) => { const q = (t * 0.42 + i / 6) % 1, cx = -130 + (i * 97) % 270; return <g key={i} opacity={Math.sin(Math.PI * q) * 0.42} fill="#ffffff"><circle cx={cx + 26 * Math.sin(q * 6 + i)} cy={-130 - q * 300} r={26 + 62 * q} /><circle cx={cx + 34 + 26 * Math.sin(q * 6 + i)} cy={-150 - q * 300} r={18 + 44 * q} /></g>; })}
			<path d="M 200 -40 L 360 -60" stroke={E} strokeWidth={30} strokeLinecap="round" />
			<path d="M 200 -40 L 360 -60" stroke="#3a3a3a" strokeWidth={16} strokeLinecap="round" />
			<path d="M -210 -80 L -190 110 Q -185 140 -150 140 L 150 140 Q 185 140 190 110 L 210 -80 Z" fill={couleur} stroke={E} strokeWidth={9} strokeLinejoin="round" />
			<Volume d="M -210 -80 L -190 110 Q -185 140 -150 140 L 150 140 Q 185 140 190 110 L 210 -80 Z" /><path d="M -158 -20 L -146 96" stroke="#fff" strokeWidth={16} strokeLinecap="round" opacity={0.65} />
			<ellipse cx={0} cy={-80} rx={210} ry={34} fill="url(#eau-a)" stroke={E} strokeWidth={9} />
			<g clipPath="url(#cass-a)">{children}</g><defs><clipPath id="cass-a"><path d="M -600 -900 L 600 -900 L 600 -80 L 206 -80 A 206 31 0 0 1 -206 -80 L -600 -80 Z" /></clipPath></defs>
			{bout && Array.from({length: 11}).map((_, i) => { const q = (t * 1.6 + hasard(i + 3)) % 1; return <circle key={i} cx={-165 + i * 33} cy={-70 - 16 * q} r={6 + 13 * q} fill="#ffffff" fillOpacity={0.5 * (1 - q)} stroke="#ffffff" strokeWidth={4} opacity={1 - q * q} />; })}
			<path d="M -150 140 L -170 175 M 150 140 L 170 175" stroke={E} strokeWidth={9} strokeLinecap="round" />
			{bout && <g>{[-140, -84, -28, 28, 84, 140].map((x, i) => { const h = 46 + 16 * Math.sin(t * 13 + i * 2.1), v = 8 * Math.sin(t * 9 + i); return <path key={i} d={`M ${x - 22} 214 C ${x - 34} 190 ${x - 12 + v} 182 ${x + v} ${214 - h} C ${x + 14 + v} 184 ${x + 34} 192 ${x + 22} 214 Z`} fill="url(#feu-a)" />; })}<rect x={-190} y={210} width={380} height={18} rx={9} fill={E} opacity={0.75} /></g>}
		</g>
	);
};

/** un sac en papier kraft, vu de face : les enfants (fruits) sont dedans et dépassent tant que `ferme` < 1 */
export const SacPapier: React.FC<Pos & {ferme?: Anime; transparent?: boolean; plastique?: boolean; gouttes?: boolean; children?: React.ReactNode}> = ({ferme = 0, transparent, plastique, gouttes, children, ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	const f = val(ferme, t, 0), haut = -300 + f * 120;
	const kraft = plastique ? '#ffffff' : '#d9a86c', kraftF = plastique ? '#dff1ff' : '#c48f52';
	const idc = `sac-${Math.round(hasard(X * 7 + Y) * 1e6)}`;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={240} y={262} />
			<path d={`M -210 ${haut} L 210 ${haut} L 220 250 L -220 250 Z`} fill={kraftF} stroke={E} strokeWidth={8} strokeLinejoin="round" opacity={plastique ? 0.5 : 1} />
			<defs><clipPath id={idc}><rect x={-600} y={haut + 8 - (1 - f) * 500} width={1200} height={1200} /></clipPath></defs>
			<g clipPath={`url(#${idc})`}>{children}</g>
			<path d={`M -220 ${haut + (1 - f) * 150} L 220 ${haut + (1 - f) * 150} L 220 250 L -220 250 Z`} fill={kraft} stroke={E} strokeWidth={8} strokeLinejoin="round" opacity={transparent || plastique ? 0.35 : 1} />
			{f > 0 && <path d={`M -222 ${haut} L 222 ${haut} L 222 ${haut + 70 * f} L -222 ${haut + 70 * f} Z`} fill={kraftF} stroke={E} strokeWidth={8} strokeLinejoin="round" opacity={plastique ? 0.6 : 1} />}
			{!plastique && <path d={`M -150 ${haut + (1 - f) * 150 + 40} L -150 230 M 150 ${haut + (1 - f) * 150 + 40} L 150 230`} stroke="#00000018" strokeWidth={8} />}
			{plastique && <path d="M -180 -40 Q -195 80 -170 200" stroke="#fff" strokeWidth={14} strokeLinecap="round" fill="none" opacity={0.9} />}
			{gouttes && Array.from({length: 12}).map((_, i) => <path key={i} transform={`translate(${-180 + hasard(i) * 360} ${-60 + hasard(i + 4) * 280 + ((t * 20 + i * 7) % 30)})`} d="M 0 -12 C 0 -12 -8 0 -8 5 C -8 10 -4 13 0 13 C 4 13 8 10 8 5 C 8 0 0 -12 0 -12 Z" fill="#7cc8ffcc" stroke={E} strokeWidth={2} />)}
		</g>
	);
};

/** une cuillère (vue de dessus) */
export const Cuillere: React.FC<Pos> = (pos) => {
	const {X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<path d="M -12 40 L -18 300 Q 0 320 18 300 L 12 40 Z" fill="#c9d3dc" stroke={E} strokeWidth={7} strokeLinejoin="round" /><Volume d="M -12 40 L -18 300 Q 0 320 18 300 L 12 40 Z" />
			<ellipse cx={0} cy={-40} rx={70} ry={95} fill="#c9d3dc" stroke={E} strokeWidth={8} /><ellipse cx={0} cy={-40} rx={52} ry={76} fill="#a9b6c2" /><ellipse cx={0} cy={-40} rx={70} ry={95} fill="url(#rond-a)" />
			<ellipse cx={-20} cy={-60} rx={16} ry={40} fill="#fff" opacity={0.6} />
		</g>
	);
};

/** une salière (`verse` = des grains tombent) */
export const Saliere: React.FC<Pos & {verse?: boolean}> = ({verse, ...pos}) => {
	const {t, X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			{verse && Array.from({length: 16}).map((_, i) => { const q = (t * 1.5 + hasard(i)) % 1; return <rect key={i} x={-30 + hasard(i + 1) * 60} y={-160 - q * 320} width={8} height={8} fill="#fff" stroke={E} strokeWidth={1.5} opacity={1 - q} />; })}
			<path d="M -70 -60 L -80 150 Q -80 170 -60 170 L 60 170 Q 80 170 80 150 L 70 -60 Z" fill="#eef6ff" stroke={E} strokeWidth={8} strokeLinejoin="round" />
			<path d="M -70 -60 Q -70 -150 0 -150 Q 70 -150 70 -60 Z" fill="#c9d3dc" stroke={E} strokeWidth={8} />
			{[-30, 0, 30].map((x) => <circle key={x} cx={x} cy={-110} r={6} fill={E} />)}
			<path d="M -60 20 L 60 20 L 62 150 L -62 150 Z" fill="#ffffff" opacity={0.9} /><Volume d="M -70 -60 Q -70 -150 0 -150 Q 70 -150 70 -60 L 80 150 Q 80 170 60 170 L -60 170 Q -80 170 -80 150 Z" />
		</g>
	);
};

/** une bouteille d'eau (sans marque) */
export const Bouteille: React.FC<Pos & {niveau?: number; couleur?: string}> = ({niveau = 0.8, couleur = '#7cc8ff', ...pos}) => {
	const {X, Y, S, R, visible} = usePos(pos), p = usePaletteAstuce(), E = enc(p);
	if (!visible) return null;
	const ny = 260 - niveau * 420;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${R}) scale(${S})`}>
			<Ombre w={90} y={265} />
			<path d={`M -80 ${ny} L 80 ${ny} L 80 240 Q 80 262 58 262 L -58 262 Q -80 262 -80 240 Z`} fill={couleur} opacity={0.7} />
			<path d="M -32 -280 L 32 -280 L 32 -220 Q 80 -190 80 -120 L 80 240 Q 80 262 58 262 L -58 262 Q -80 262 -80 240 L -80 -120 Q -80 -190 -32 -220 Z" fill="#ffffff44" stroke={E} strokeWidth={8} strokeLinejoin="round" />
			<rect x={-38} y={-320} width={76} height={44} rx={8} fill={p.accent} stroke={E} strokeWidth={7} />
			<path d="M -80 0 L 80 0 L 80 90 L -80 90 Z" fill="#ffffffcc" stroke={E} strokeWidth={5} />
			<Volume d="M -32 -280 L 32 -280 L 32 -220 Q 80 -190 80 -120 L 80 240 Q 80 262 58 262 L -58 262 Q -80 262 -80 240 L -80 -120 Q -80 -190 -32 -220 Z" /><path d="M -55 -100 L -55 200" stroke="#fff" strokeWidth={12} strokeLinecap="round" opacity={0.7} />
		</g>
	);
};

// ---------- les effets ----------
/** une éclaboussure : au moment `debut`, des gouttes jaillissent de (x, y) et retombent (quelque chose vient de tomber dans l'eau) */
export const Plouf: React.FC<{x: number; y: number; debut: number; force?: number; couleur?: string}> = ({x, y, debut, force = 1, couleur = '#8fd6ff'}) => {
	const t = useTA(), p = usePaletteAstuce(), u = t - debut;
	if (u < 0 || u > 0.95) return null;
	const r = 60 + 150 * pose(u / 0.5);
	return (
		<g transform={`translate(${x} ${y})`}>
			<ellipse rx={r} ry={r * 0.2} fill="none" stroke="#ffffff" strokeWidth={11 * (1 - u / 0.95)} />
			{Array.from({length: 13}).map((_, i) => { const a = (i / 12 - 0.5) * 1.9, v = (620 + 420 * hasard(i + 3)) * force, X = Math.sin(a) * v * u, Y = -Math.cos(a) * v * u + 1750 * u * u; return Y > 60 ? null : <circle key={i} cx={X} cy={Y} r={(9 + 11 * hasard(i)) * (1 - u * 0.4)} fill={couleur} stroke={enc(p)} strokeWidth={4} />; })}
		</g>
	);
};
/** un gaz invisible rendu visible : des petites vagues pointillées qui vont de `de` vers `a`, avec une étiquette */
export const Gaz: React.FC<{de: [number, number]; a: [number, number]; debut?: number; couleur?: string; nom?: string; nombre?: number}> = ({de, a, debut = 0, couleur = '#9b5de5', nom, nombre = 5}) => {
	const t = useTA(), p = usePaletteAstuce();
	if (t < debut) return null;
	const ko = entreA(t, debut, debut + 0.5);
	const L = Math.hypot(a[0] - de[0], a[1] - de[1]), ang = (Math.atan2(a[1] - de[1], a[0] - de[0]) * 180) / Math.PI;
	return (
		<g opacity={ko}>
			<g transform={`translate(${de[0]} ${de[1]}) rotate(${ang})`}>
				{Array.from({length: nombre}).map((_, i) => {
					const q = ((t - debut) * 0.45 + i / nombre) % 1, x = q * L, y = Math.sin(q * 10 + i) * 30 + (i % 3 - 1) * 26;
					return <g key={i} transform={`translate(${x} ${y})`} opacity={Math.sin(q * Math.PI)}>
						<path d="M -36 0 q 9 -14 18 0 t 18 0 t 18 0 t 18 0" stroke={couleur} strokeWidth={7} fill="none" strokeLinecap="round" />
					</g>;
				})}
			</g>
			{nom && <g transform={`translate(${(de[0] + a[0]) / 2} ${(de[1] + a[1]) / 2 - 90})`}><rect x={-(nom.length * 13 + 30)} y={-36} width={nom.length * 26 + 60} height={62} rx={31} fill={couleur} /><text textAnchor="middle" y={9} fontFamily={BRICOLAGE} fontWeight={800} fontSize={36} fill="#fff">{nom}</text></g>}
		</g>
	);
};
/** des étincelles de propreté (« c'est réussi ») autour d'un point */
export const Etincelles: React.FC<{x: number; y: number; r?: number; debut?: number; couleur?: string}> = ({x, y, r = 200, debut = 0, couleur}) => {
	const t = useTA(), p = usePaletteAstuce();
	if (t < debut) return null;
	return <g transform={`translate(${x} ${y})`}>{Array.from({length: 7}).map((_, i) => { const a = (i / 7) * Math.PI * 2 + 0.4, k = Math.max(0, Math.sin((t - debut) * 3 + i * 1.3)), d = r * (0.8 + 0.3 * hasard(i)); return <path key={i} transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d}) scale(${k * (0.6 + hasard(i + 3) * 0.6)})`} d="M 0 -30 Q 4 -4 30 0 Q 4 4 0 30 Q -4 4 -30 0 Q -4 -4 0 -30 Z" fill={couleur || p.jaune} stroke={enc(p)} strokeWidth={4} />; })}</g>;
};
/** une grande croix rouge (« surtout pas ») ou une grande coche verte (« c'est bon ») */
export const Verdict: React.FC<{x: number; y: number; bon?: boolean; debut?: number; s?: number}> = ({x, y, bon, debut = 0, s = 1}) => {
	const t = useTA(), p = usePaletteAstuce(), k = ressortA(t, debut, 260, 11);
	if (t < debut) return null;
	return (
		<g transform={`translate(${x} ${y}) scale(${k * s}) rotate(${(1 - k) * -20})`}>
			<circle r={95} fill={bon ? p.vert : '#e63946'} stroke={enc(p)} strokeWidth={8} />
			<path d={bon ? 'M -45 0 L -12 34 L 48 -34' : 'M -38 -38 L 38 38 M 38 -38 L -38 38'} stroke="#fff" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" fill="none" />
		</g>
	);
};
/** une étiquette posée sur l'image, reliée à un point par un petit trait */
export const Repere: React.FC<{x: number; y: number; texte: string; vers?: [number, number]; debut?: number; couleur?: string}> = ({x, y, texte, vers, debut = 0, couleur}) => {
	const t = useTA(), p = usePaletteAstuce(), k = ressortA(t, debut, 220, 13);
	if (t < debut) return null;
	const w = texte.length * 23.5 + 58, cx = Math.min(1036 - w / 2, Math.max(44 + w / 2, x));   // jamais hors de l'écran
	return (
		<g>
			{vers && <Fleche de={[cx, y + 40]} a={vers} courbe={0.2} debut={debut + 0.1} duree={0.35} couleur={enc(p)} epaisseur={6} />}
			<g transform={`translate(${cx} ${y}) scale(${k}) rotate(${(1.2 * Math.sin(t * 2.1)).toFixed(2)})`}>
				<rect x={-w / 2} y={-41} width={w} height={78} rx={39} fill={couleur || p.carte} stroke={enc(p)} strokeWidth={5} />
				<text textAnchor="middle" y={13} fontFamily={BRICOLAGE} fontWeight={800} fontSize={42} fill={enc(p)}>{texte}</text>
			</g>
		</g>
	);
};
/** « sans l'astuce » contre « avec l'astuce » : une course contre la montre. Les deux avancent à la même vitesse, la plus courte
 *  a fini pendant que l'autre peine encore : la différence de temps se VOIT. `objet` = un petit dessin (de -100 à 100) qui mène
 *  chaque ligne ; `temps` = les secondes de plan que prend la plus longue. Des durées mesurées ou vérifiées, jamais devinées. */
export const DureesAstuce: React.FC<{lignes: {nom: string; valeur: number; texte: string; bon?: boolean; objet?: React.ReactNode}[]; y?: number; debut?: number; temps?: number}> = ({lignes, y = 560, debut = 0, temps = 3.2}) => {
	const t = useTA(), p = usePaletteAstuce(), E = enc(p), max = Math.max(...lignes.map((l) => l.valeur)), pas = lignes.length > 2 ? 235 : 320, L = 860;
	return (
		<g>
			<defs><pattern id="file-a" width={56} height={56} patternUnits="userSpaceOnUse" patternTransform={`translate(${-t * 90} 0) skewX(-28)`}><rect width={28} height={56} fill="#ffffff" opacity={0.22} /></pattern></defs>
			{lignes.map((l, i) => {
				const part = l.valeur / max, q = borne((t - debut - 0.3) / (temps * part)), k = ressortA(t, debut + i * 0.12, 200, 14), fini = t - debut - 0.3 - temps * part, w = Math.max(130, part * L) * (0.13 + 0.87 * q), yy = y + i * pas, c = l.bon ? p.vert : p.accent, dedans = part > 0.62, peine = q < 1 ? Math.sin(t * 17) * 3 : 0, kf = fini > 0 ? ressortA(fini, 0, 260, 11) : 0;
				return (
					<g key={i} transform={`translate(${(1 - k) * (i % 2 ? 300 : -300)} 0)`}>
						<text x={114} y={yy} fontFamily={BRICOLAGE} fontWeight={800} fontSize={62} letterSpacing={-1} fill={p.encre}>{l.nom}</text>
						<rect x={104} y={yy + 34} width={L + 12} height={138} rx={69} fill="#ffffff" opacity={0.55} /><rect x={104} y={yy + 34} width={L + 12} height={138} rx={69} fill="none" stroke={E} strokeWidth={6} strokeOpacity={0.35} />
						<g><rect x={110} y={yy + 40} width={w} height={126} rx={63} fill={c} stroke={E} strokeWidth={7} /><rect x={110} y={yy + 40} width={w} height={126} rx={63} fill={q < 1 ? 'url(#file-a)' : 'url(#vol-a)'} /></g>
						<g transform={`translate(${110 + w - 63 + peine} ${yy + 103}) scale(${1 + 0.16 * Math.sin(Math.PI * borne(fini / 0.4))})`}>
							<circle r={74} fill={p.carte} stroke={E} strokeWidth={7} />
							{l.objet ? <g transform="scale(0.6)">{l.objet}</g> : <g><circle r={50} fill={p.jaune} stroke={E} strokeWidth={5} /><path d={`M 0 0 L ${36 * Math.sin((t - debut) * 5 * (q < 1 ? 1 : 0) + q * 6)} ${-36 * Math.cos((t - debut) * 5 * (q < 1 ? 1 : 0) + q * 6)}`} stroke={E} strokeWidth={8} strokeLinecap="round" /></g>}
						</g>
						{fini > 0 && <g transform={`translate(${dedans ? 110 + w - 165 : 110 + w + 40} ${yy + 126}) scale(${0.6 + 0.4 * kf})`}><text textAnchor={dedans ? 'end' : 'start'} fontFamily={BRICOLAGE} fontWeight={800} fontSize={70} letterSpacing={-1} fill={dedans ? '#ffffff' : p.encre}>{l.texte}</text></g>}
						{l.bon && fini > 0 && <g transform={`translate(${110 + w - 14} ${yy + 46}) scale(${0.5 * kf})`}><circle r={70} fill={p.vert} stroke={E} strokeWidth={10} /><path d="M -32 0 L -8 24 L 34 -24" stroke="#fff" strokeWidth={18} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}
					</g>
				);
			})}
		</g>
	);
};
