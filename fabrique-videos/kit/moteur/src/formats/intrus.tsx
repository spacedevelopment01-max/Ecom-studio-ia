// « Trouve l'intrus » : un jeu pour les yeux. Des manches de plus en plus dures : une grille d'émojis tous pareils sauf un
// (GrilleIntrus), ou la même scène dessinée deux fois avec N différences (Differences). Un compte à rebours (avec son
// tic-tac), puis la solution : un cercle rouge se trace sur l'intrus, ou sur chaque différence, l'une après l'autre.
// Les temps sont ceux du plan (0 = début du plan). Recette : recettes/styles/intrus.md ; exemple : exemples/styles/intrus.tsx.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {POLICE_TITRE} from '../identite';
import {INTER, useT, ressort, entre, TicTac, SonJeu, PiqueDefi, Defi} from './base';
import {EmojiCouleur, FondEmojis, PALETTES_EMOJIS, POLICE_EMOJIS, usePoliceEmojis} from './emojis';
import {Eclat, Reflet, Tension, borne, doux, pose, rebond, secousse, useDureePlan} from '../vie';

const LILITA_I = POLICE_TITRE;   // 3.17 : la police des titres de la chaîne
const ORDRE = ['lagon', 'citron', 'raisin', 'menthe', 'braise', 'nuit'];
/** [haut, milieu, bas, encre] : la palette donnée, sinon elle tourne d'une manche à l'autre */
const couleurs = (palette?: string, numero?: number) => PALETTES_EMOJIS[palette || ORDRE[((numero || 1) - 1) % ORDRE.length]] || PALETTES_EMOJIS.lagon;
const ROUGE = '#ff2d55';
/** les sons du jeu (tic-tac, clochette) : seulement dans une vraie vidéo. Une image fixe (outils/apercu.py, la couverture
 *  d'une accroche) n'a qu'une image : une séquence de son y serait vide et le rendu s'arrêterait. */
const useAvecSons = () => useDureePlan() > 1 / 30;

/** le compte à rebours rond (disque foncé, arc blanc, chiffre qui bat), avec son propre tic-tac */
const Chrono: React.FC<{debut: number; duree: number; encre: string; taille?: number}> = ({debut, duree, encre, taille = 200}) => {
	const t = useT(), reste = Math.max(0, debut + duree - t), p = Math.min(1, Math.max(0, (t - debut) / duree));
	const n = Math.min(Math.ceil(duree), Math.ceil(reste)), avant = t < debut, k = ressort(t, debut - 0.6, 180, 12);
	const battement = avant ? 1 + 0.03 * Math.sin(t * 5) : 1 + 0.12 * Math.max(0, 1 - ((t - debut) % 1) * 4);
	const r = taille / 2 - 18, c = 2 * Math.PI * r, rouge = !avant && n <= 1;
	const x = avant ? 0 : (t - debut) % 1, an = -Math.PI / 2 + 2 * Math.PI * p;
	const sons = useAvecSons();
	return (
		<div style={{width: taille, height: taille, position: 'relative', transform: `scale(${(0.6 + 0.4 * k) * battement})`}}>
			{sons && <TicTac debut={debut} duree={duree} />}
			<svg width={taille} height={taille} style={{overflow: 'visible'}}>
				{!avant && reste > 0 && <circle cx={taille / 2} cy={taille / 2} r={taille / 2 - 5 + 46 * pose(x / 0.8)} fill="none" stroke={rouge ? ROUGE : '#fff'} strokeWidth={11 * (1 - x)} opacity={0.75 * (1 - doux(x / 0.75))} />}
				<circle cx={taille / 2} cy={taille / 2} r={taille / 2 - 5} fill={encre} />
				<circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth={18} />
				<circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke={rouge ? ROUGE : '#fff'} strokeWidth={18} strokeLinecap="round"
					strokeDasharray={c} strokeDashoffset={c * p} transform={`rotate(-90 ${taille / 2} ${taille / 2})`} />
				{!avant && reste > 0 && <circle cx={taille / 2 + r * Math.cos(an)} cy={taille / 2 + r * Math.sin(an)} r={12} fill="#fff" stroke={rouge ? ROUGE : encre} strokeWidth={5} />}
			</svg>
			<div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: LILITA_I, fontSize: taille * 0.5, color: rouge ? ROUGE : '#fff', textShadow: '0 6px 0 rgba(0,0,0,.35)', transform: avant ? undefined : `translateY(${((1 - rebond(x / 0.3)) * -30).toFixed(1)}px)`}}>{avant ? '?' : reste > 0 ? n : '!'}</div>
		</div>
	);
};

/** un cercle rouge qui se trace à la main (un tour et un peu plus), avec un halo qui pulse ; centre (x, y), rayon r */
const Entoure: React.FC<{x: number; y: number; r: number; debut: number; epaisseur?: number; numero?: number}> = ({x, y, r, debut, epaisseur = 12, numero}) => {
	const t = useT(), d = t - debut;
	if (d < 0) return null;
	const trace = entre(t, debut, debut + 0.38), c = 2 * Math.PI * r * 1.12, halo = 1 + 0.08 * Math.sin(d * 7);
	const kb = ressort(t, debut + 0.3, 260, 12);
	return (
		<>
			<svg style={{position: 'absolute', left: x - r * 1.6, top: y - r * 1.6, overflow: 'visible'}} width={r * 3.2} height={r * 3.2}>
				{d < 0.7 && <circle cx={r * 1.6} cy={r * 1.6} r={r * (1 + 1.5 * pose(d / 0.6))} fill="none" stroke={ROUGE} strokeWidth={epaisseur * 1.4 * (1 - d / 0.7)} opacity={0.8 * (1 - doux(d / 0.7))} />}
				<ellipse cx={r * 1.6} cy={r * 1.6} rx={r * 1.12 * halo} ry={r * 1.04 * halo} fill="none" stroke="rgba(255,45,85,.25)" strokeWidth={epaisseur * 2.4} opacity={entre(t, debut + 0.3, debut + 0.6)} />
				<ellipse cx={r * 1.6} cy={r * 1.6} rx={r * 1.12} ry={r * 1.04} fill="none" stroke={ROUGE} strokeWidth={epaisseur} strokeLinecap="round"
					strokeDasharray={c} strokeDashoffset={c * (1 - trace)} transform={`rotate(-70 ${r * 1.6} ${r * 1.6})`}
					style={{filter: 'drop-shadow(0 4px 0 rgba(0,0,0,.25))'}} />
			</svg>
			{numero != null && (
				<div style={{position: 'absolute', left: x + r * 0.78 - 24, top: y - r * 0.98 - 24, width: 48, height: 48, borderRadius: 999, background: ROUGE, border: '4px solid #fff',
					color: '#fff', fontFamily: LILITA_I, fontSize: 30, display: 'grid', placeItems: 'center', transform: `scale(${kb})`, boxShadow: '0 4px 0 rgba(0,0,0,.25)'}}>{numero}</div>
			)}
		</>
	);
};

/** l'en-tête d'une manche : la pastille (« 2/4 · Les poissons ») et la consigne en grand */
const Tete: React.FC<{numero?: number; total?: number; categorie: string; consigne: string; encre: string; defi?: Defi}> = ({numero, total, categorie, consigne, encre, defi}) => {
	// 3.17 : avec `defi` (la première manche), le défi « Tu fais N/N ? » reste écrit dans la pastille du haut, déjà net à l'image 0
	const t = useT(), d0 = defi ? -0.4 : 0, kt = ressort(t, d0 - 0.2, 200, 14), kh = ressort(t, d0 - 0.1, 170, 12);
	return (
		<>
			<div style={{position: 'absolute', top: 190, width: 1080, display: 'flex', justifyContent: 'center'}}>
				<div style={{transform: `scale(${kt})`, background: encre, color: '#fff', fontFamily: INTER, fontWeight: 800, fontSize: 32, letterSpacing: 4, textTransform: 'uppercase', padding: '12px 30px', borderRadius: 999, whiteSpace: 'nowrap'}}>
					{defi ? <span style={{color: '#ffd23f'}}>{defi.texte || 'Tu fais'} {defi.total}/{defi.total} ? · </span> : null}{numero ? `${numero}${total ? '/' + total : ''} · ` : ''}{categorie}
				</div>
			</div>
			<div style={{position: 'absolute', top: 262, width: 1080, textAlign: 'center', fontFamily: LILITA_I, fontSize: consigne.length > 22 ? 82 : 96, lineHeight: 1, color: '#fff',
				textShadow: `0 9px 0 ${encre}`, transform: `translateY(${(1 - kh) * -50}px) scale(${0.85 + 0.15 * kh})`, opacity: Math.min(1, kh * 2), whiteSpace: 'nowrap'}}>{consigne}</div>
		</>
	);
};

/** le bas d'une manche : le compte à rebours et l'appel côte à côte, puis, à la solution, une bulle blanche (où était l'intrus).
 *  3.33 : tout le jeu tient au-dessus de y = 1515 et à gauche de x = 980. Avant, le compte à rebours et l'appel étaient dessous,
 *  là où TikTok, Shorts et Reels écrivent la légende, et le bord droit de la grille passait sous leurs boutons. */
const Pied: React.FC<{compteA: number; reflexion: number; encre: string; appel: string; solution?: string; haut: number}> = ({compteA, reflexion, encre, appel, solution, haut}) => {
	const t = useT(), revele = compteA + reflexion, kr = ressort(t, revele + 0.35, 220, 11);
	return (
		<div style={{position: 'absolute', top: haut, width: 1080, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26}}>
			{t < revele ? (
				<>
					<Chrono debut={compteA} duree={reflexion} encre={encre} taille={148} />
					<div style={{background: '#fff', color: encre, fontFamily: INTER, fontWeight: 900, fontSize: 38, lineHeight: 1.15, padding: '14px 32px', borderRadius: 34, boxShadow: `0 8px 0 ${encre}`,
						opacity: entre(t, compteA - 0.2, compteA + 0.2), transform: `scale(${1 + 0.035 * Math.sin(t * 8)})`, maxWidth: 560, textAlign: 'center', textWrap: 'balance' as never}}>{appel}</div>
				</>
			) : solution ? (
				<div style={{marginTop: 10, background: '#fff', borderRadius: 36, padding: '18px 44px', boxShadow: `0 12px 0 ${encre}`, transform: `rotate(${-2 + 2 * (1 - kr)}deg) scale(${0.4 + 0.6 * kr})`,
					fontFamily: LILITA_I, fontSize: 64, color: encre, whiteSpace: 'nowrap', position: 'relative'}}>
					<div style={{position: 'absolute', inset: 0, borderRadius: 36, overflow: 'hidden'}}><Reflet t={t - revele - 0.8} force={0.9} /></div>
					{solution}
					<div style={{position: 'absolute', right: -24, top: -28, width: 66, height: 66, borderRadius: 999, background: '#22c55e', border: '6px solid #fff', display: 'grid', placeItems: 'center',
						color: '#fff', fontWeight: 900, fontSize: 36, fontFamily: INTER, transform: `scale(${ressort(t, revele + 0.55, 260, 10)})`}}>✓</div>
				</div>
			) : null}
		</div>
	);
};

/** une manche « grille » : `colonnes` × `lignes` émojis `motif`, sauf un, `intrus`, en (ligne, colonne) (comptées depuis 1,
 *  en haut à gauche). Sans `intrus`, c'est le même émoji transformé par `effet` (miroir, tourne (à l'envers), penche, petit).
 *  `texte` : le motif est une lettre ou un chiffre (O et Q, 8 et B…) au lieu d'un émoji.
 *  compteA : la seconde du plan où commence le compte à rebours = le début de la pause de la voix (pauses.json).
 *  solution : ce que dit la bulle à la fin (par défaut « Ligne 3, colonne 5 »). */
export const GrilleIntrus: React.FC<{motif: string; intrus?: string; effet?: 'miroir' | 'tourne' | 'penche' | 'petit'; colonnes: number; lignes: number;
	ligne: number; colonne: number; categorie: string; consigne?: string; numero?: number; total?: number; reflexion?: number; compteA?: number;
	palette?: string; appel?: string; solution?: string; texte?: boolean; defi?: Defi}> = ({
	motif, intrus, effet, colonnes, lignes, ligne, colonne, categorie, consigne = 'Trouve l’intrus !', numero, total, reflexion = 5, compteA = 1.4, defi,
	palette, appel = 'Tu l’as vu ? Dis où en commentaire', solution, texte}) => {
	usePoliceEmojis();
	const t = useT(), [, , , encre] = couleurs(palette, numero), revele = compteA + reflexion, apres = t >= revele;
	// la carte blanche : 880 px de large au plus, 960 de haut au plus (tout ce que les applications laissent libre) ; des cases carrées
	const L = 880, H = 960, marge = 30, cote = Math.floor(Math.min((L - 2 * marge) / colonnes, (H - 2 * marge) / lignes));
	const larg = cote * colonnes + 2 * marge, haut = cote * lignes + 2 * marge, gauche = (1080 - larg) / 2, sommet = 372;   // 3.17 (audit) : la tête descend sous les onglets de l'application
	const taille = Math.round(cote * (texte ? 0.86 : 0.8));
	const xi = marge + (colonne - 0.5) * cote, yi = marge + (ligne - 0.5) * cote;
	// à la solution : on zoome un peu vers l'intrus, les autres pâlissent, lui grossit
	const z = 1 + 0.34 * pose((t - revele) / 0.7), pali = entre(t, revele, revele + 0.3);
	// 3.34 : pendant qu'on cherche, une vague soulève toutes les cases l'une après l'autre (l'intrus comme les autres : ce n'est pas un indice)
	const cherche = t >= compteA && !apres, vague = (l: number, c: number) => { const v = ((t * 1.15 + 40 - (c / colonnes) * 0.9 - (l / lignes) * 0.5) % 2.3) / 0.55; return apres || v > 1 ? 0 : Math.sin(Math.PI * v); }, zoom = cherche ? 1 + 0.028 * doux((t - compteA) / reflexion) : apres ? 1.028 - 0.028 * pose((t - revele) / 0.5) : 1;
	const tremble = !apres && t > revele - 1 ? Math.sin(t * 60) * 1.6 : 0;
	const kc = ressort(t, defi ? -0.4 : 0, 160, 13);
	const effetCss = effet === 'miroir' ? 'scaleX(-1)' : effet === 'tourne' ? 'rotate(180deg)' : effet === 'penche' ? 'rotate(24deg)' : effet === 'petit' ? 'scale(.72)' : '';
	// la carte respire à peine pendant qu'on cherche (jamais un reflet ou un voile : on croirait à une case différente)
	const souffle = apres ? 1 : 1 + 0.006 * Math.sin(t * 2.2);
	const case_ = (estIntrus: boolean) => {
		const contenu = estIntrus && intrus ? intrus : motif;
		const st: React.CSSProperties = {transform: estIntrus ? effetCss : undefined, display: 'inline-block'};
		return texte
			? <span style={{fontFamily: LILITA_I, fontSize: taille, lineHeight: 1, color: encre, ...st}}>{contenu}</span>
			: <EmojiCouleur e={contenu} taille={taille} style={st} />;
	};
	const sons = useAvecSons();
	return (
		<AbsoluteFill>
			{sons && <SonJeu t={revele} son="trouve" />}
			<FondEmojis palette={palette || ORDRE[((numero || 1) - 1) % ORDRE.length]} centreY={sommet + haut / 2} />
			<Tension t={t} debut={compteA} duree={reflexion} />
			<Tete numero={numero} total={total} categorie={categorie} consigne={consigne} encre={encre} defi={defi} />
			<AbsoluteFill style={{transform: `${secousse(t - revele - 0.18, 0.7)} scale(${zoom.toFixed(5)})`, transformOrigin: '50% 45%'}}>
			<div style={{position: 'absolute', left: gauche, top: sommet, width: larg, height: haut, borderRadius: 48, background: '#fff', boxShadow: `0 16px 0 ${encre}`,
				transform: `scale(${(0.8 + 0.2 * kc) * souffle}) rotate(${tremble}deg)`, overflow: 'hidden'}}>
				<div style={{position: 'absolute', inset: 0, transform: `scale(${z})`, transformOrigin: `${xi}px ${yi}px`}}>
					{Array.from({length: lignes}, (_, l) => Array.from({length: colonnes}, (_, c) => {
						const estIntrus = l + 1 === ligne && c + 1 === colonne;
						// les cases arrivent en vague depuis le centre, en 0,5 s
						const dist = Math.hypot(c - (colonnes - 1) / 2, l - (lignes - 1) / 2) / Math.hypot(colonnes / 2, lignes / 2);
						const k = ressort(t, (defi ? -0.7 : -0.15) + dist * 0.45, 220, 14);   // avec le défi (1re manche) : la grille est déjà pleine
						const ki = estIntrus ? 1 + 0.55 * ressort(t, revele + 0.15, 200, 10) : 1;
						return (
							<div key={`${l}-${c}`} style={{position: 'absolute', left: marge + c * cote, top: marge + l * cote, width: cote, height: cote, display: 'grid', placeItems: 'center',
								opacity: estIntrus ? 1 : 1 - 0.75 * pali, transform: `translateY(${(-0.13 * cote * vague(l, c)).toFixed(2)}px) scale(${(k * ki * (1 + 0.1 * vague(l, c))).toFixed(4)})`, zIndex: estIntrus ? 2 : 1}}>{case_(estIntrus)}</div>
						);
					}))}
					<Entoure x={xi} y={yi} r={cote * 0.82} debut={revele + 0.2} />
				</div>
			</div>
			<Pied compteA={compteA} reflexion={reflexion} encre={encre} appel={appel} haut={sommet + haut + 32}
				solution={solution || `Ligne ${ligne}, colonne ${colonne}`} />
			<Eclat t={t - revele - 0.18} x={gauche + xi} y={sommet + yi} taille={0.5} couleurs={[ROUGE, '#ffd23f', '#ffffff', encre, '#3ddc84']} />
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// ——— Les différences : la même scène deux fois, en haut (A) et en bas (B) ———

/** les décors des scènes (960 × 620, identiques en haut et en bas) */
export type Decor = 'plage' | 'prairie' | 'nuit' | 'cuisine' | 'espace' | 'fondmarin';
export const DECORS: Decor[] = ['plage', 'prairie', 'nuit', 'cuisine', 'espace', 'fondmarin'];
const W = 960, H = 620;
const etoiles = (n: number, graine: number, hmax: number) => Array.from({length: n}, (_, i) => {
	const a = Math.sin(i * 12.9898 + graine * 78.233) * 43758.5453, b = Math.sin(i * 93.989 + graine * 17.17) * 24634.6345;
	return [(a - Math.floor(a)) * W, (b - Math.floor(b)) * hmax, 1 + ((i * 7) % 3)];
});
export const DecorScene: React.FC<{decor: Decor}> = ({decor}) => {
	const id = 'd-' + decor;
	if (decor === 'plage') return (
		<svg width={W} height={H}>
			<defs>
				<linearGradient id={id + 'c'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5ec8ff" /><stop offset="1" stopColor="#c9f0ff" /></linearGradient>
				<linearGradient id={id + 'm'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1fa3d6" /><stop offset="1" stopColor="#3fd3d0" /></linearGradient>
				<linearGradient id={id + 's'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe2a3" /><stop offset="1" stopColor="#f5c46e" /></linearGradient>
				<radialGradient id={id + 'h'}><stop offset="0" stopColor="#fff7c2" stopOpacity=".9" /><stop offset="1" stopColor="#fff7c2" stopOpacity="0" /></radialGradient>
			</defs>
			<rect width={W} height={H} fill={`url(#${id}c)`} />
			<circle cx={760} cy={110} r={170} fill={`url(#${id}h)`} />
			<rect y={290} width={W} height={150} fill={`url(#${id}m)`} />
			{[320, 360, 400].map((y, i) => <path key={i} d={`M0 ${y} Q 60 ${y - 8} 120 ${y} T 240 ${y} T 360 ${y} T 480 ${y} T 600 ${y} T 720 ${y} T 840 ${y} T 960 ${y}`} stroke="rgba(255,255,255,.45)" strokeWidth={4} fill="none" />)}
			<path d={`M0 420 Q 240 390 480 420 T 960 410 L960 ${H} L0 ${H} Z`} fill={`url(#${id}s)`} />
			<path d={`M0 430 Q 240 400 480 430 T 960 420`} stroke="rgba(255,255,255,.7)" strokeWidth={8} fill="none" />
		</svg>
	);
	if (decor === 'prairie') return (
		<svg width={W} height={H}>
			<defs>
				<linearGradient id={id + 'c'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cc8ff" /><stop offset="1" stopColor="#e6f6ff" /></linearGradient>
				<linearGradient id={id + 'a'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fd16a" /><stop offset="1" stopColor="#5daa45" /></linearGradient>
				<linearGradient id={id + 'b'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6cc04f" /><stop offset="1" stopColor="#3f8f35" /></linearGradient>
			</defs>
			<rect width={W} height={H} fill={`url(#${id}c)`} />
			<path d="M0 330 Q 200 230 420 300 T 960 270 L960 620 L0 620 Z" fill="#b5dcae" opacity=".8" />
			<path d="M0 380 Q 260 300 520 370 T 960 350 L960 620 L0 620 Z" fill={`url(#${id}a)`} />
			<path d="M0 470 Q 300 410 620 470 T 960 450 L960 620 L0 620 Z" fill={`url(#${id}b)`} />
			<path d="M430 620 Q 470 520 560 470 Q 600 450 640 452" stroke="#e8d3a0" strokeWidth={46} fill="none" strokeLinecap="round" />
		</svg>
	);
	if (decor === 'nuit') return (
		<svg width={W} height={H}>
			<defs>
				<linearGradient id={id + 'c'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d1440" /><stop offset="1" stopColor="#3b2c7a" /></linearGradient>
				<radialGradient id={id + 'h'}><stop offset="0" stopColor="#fff6d6" stopOpacity=".55" /><stop offset="1" stopColor="#fff6d6" stopOpacity="0" /></radialGradient>
			</defs>
			<rect width={W} height={H} fill={`url(#${id}c)`} />
			{etoiles(46, 3, 380).map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.5 + (i % 4) * 0.12} />)}
			<circle cx={180} cy={120} r={150} fill={`url(#${id}h)`} />
			<path d="M0 420 Q 220 340 470 410 T 960 380 L960 620 L0 620 Z" fill="#241a52" />
			<path d="M0 500 Q 300 440 620 500 T 960 480 L960 620 L0 620 Z" fill="#150f33" />
		</svg>
	);
	if (decor === 'cuisine') return (
		<svg width={W} height={H}>
			<defs>
				<pattern id={id + 'p'} width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#f4efe6" /><rect x="2" y="2" width="76" height="76" rx="6" fill="#fbf8f2" /></pattern>
				<linearGradient id={id + 'b'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c98b56" /><stop offset="1" stopColor="#9c6337" /></linearGradient>
			</defs>
			<rect width={W} height={H} fill={`url(#${id}p)`} />
			<rect x={70} y={60} width={300} height={190} rx={18} fill="#bfe6ff" stroke="#e7dccb" strokeWidth={14} />
			<line x1={220} y1={60} x2={220} y2={250} stroke="#e7dccb" strokeWidth={10} />
			<rect y={420} width={W} height={36} fill="#7d4f2c" />
			<rect y={456} width={W} height={164} fill={`url(#${id}b)`} />
			{[160, 480, 800].map((x) => <rect key={x} x={x - 6} y={520} width={12} height={50} rx={6} fill="#7d4f2c" />)}
		</svg>
	);
	if (decor === 'espace') return (
		<svg width={W} height={H}>
			<defs>
				<radialGradient id={id + 'c'} cx=".3" cy=".3"><stop offset="0" stopColor="#3a1f7a" /><stop offset="1" stopColor="#060818" /></radialGradient>
				<radialGradient id={id + 'n'} cx=".5" cy=".5"><stop offset="0" stopColor="#ff4fa3" stopOpacity=".35" /><stop offset="1" stopColor="#ff4fa3" stopOpacity="0" /></radialGradient>
				<linearGradient id={id + 'p'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb36b" /><stop offset="1" stopColor="#d1495b" /></linearGradient>
			</defs>
			<rect width={W} height={H} fill={`url(#${id}c)`} />
			<ellipse cx={700} cy={200} rx={330} ry={200} fill={`url(#${id}n)`} />
			{etoiles(70, 7, H).map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r * 0.9} fill="#fff" opacity={0.4 + (i % 5) * 0.12} />)}
			<circle cx={820} cy={560} r={210} fill={`url(#${id}p)`} />
			<ellipse cx={820} cy={560} rx={300} ry={46} fill="none" stroke="rgba(255,226,170,.55)" strokeWidth={14} transform="rotate(-14 820 560)" />
		</svg>
	);
	// fond marin
	return (
		<svg width={W} height={H}>
			<defs>
				<linearGradient id={id + 'c'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#36c6e8" /><stop offset="1" stopColor="#0b4f8a" /></linearGradient>
				<linearGradient id={id + 'r'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
			</defs>
			<rect width={W} height={H} fill={`url(#${id}c)`} />
			{[120, 330, 560, 780].map((x, i) => <path key={i} d={`M${x} 0 L${x + 70} 0 L${x + 170 + i * 10} ${H} L${x + 40} ${H} Z`} fill={`url(#${id}r)`} opacity=".5" />)}
			<path d="M0 520 Q 240 480 480 515 T 960 500 L960 620 L0 620 Z" fill="#e9cf96" />
			<path d="M0 540 Q 260 505 520 540 T 960 525" stroke="#f6e2b5" strokeWidth={6} fill="none" />
		</svg>
	);
};

/** un objet d'une scène des différences : un émoji en (x, y) dans le décor (960 × 620), de `taille` px.
 *  `b` = ce qui change dans la scène du bas (une différence) : un autre émoji, absent, en miroir, tourné, plus gros
 *  ou plus petit, déplacé. Sans `b`, l'objet est le même en haut et en bas. */
export type ObjetScene = {e: string; x: number; y: number; taille?: number; miroir?: boolean; tourne?: number;
	b?: {e?: string; absent?: boolean; miroir?: boolean; tourne?: number; taille?: number; x?: number; y?: number}};

const SceneDessinee: React.FC<{decor: Decor; objets: ObjetScene[]; variante: 'a' | 'b'}> = ({decor, objets, variante}) => {
	const t = useT();
	return (
		<div style={{position: 'relative', width: W, height: H}}>
			<div style={{position: 'absolute', inset: 0}}><DecorScene decor={decor} /></div>
			{objets.map((o, i) => {
				const v = variante === 'b' && o.b ? {...o, ...o.b} : o;
				if (variante === 'b' && o.b?.absent) return null;
				const taille = v.taille ?? 110, k = ressort(t, -0.1 + i * 0.04, 200, 13);
				// un tout petit flottement, identique en haut et en bas (sinon on croirait à une différence)
				const f = Math.sin(t * 1.6 + i * 1.3) * 3;
				return (
					<div key={i} style={{position: 'absolute', left: v.x - taille / 2, top: v.y - taille / 2 + f, width: taille, height: taille, display: 'grid', placeItems: 'center',
						transform: `scale(${k}) ${v.miroir ? 'scaleX(-1)' : ''} rotate(${v.tourne ?? 0}deg)`}}>
						<EmojiCouleur e={v.e} taille={taille} style={{filter: 'drop-shadow(0 6px 4px rgba(0,0,0,.18))'}} />
					</div>
				);
			})}
		</div>
	);
};

/** une manche « différences » : la même scène en haut et en bas, avec N différences (les objets qui ont `b`).
 *  Les cercles se tracent sur chaque différence, dans les deux images, l'une après l'autre, après le compte à rebours :
 *  le premier `premier` s après la fin du compte à rebours, puis un toutes les `ecart` s (calés sur la voix qui les dit). */
export const Differences: React.FC<{decor: Decor; objets: ObjetScene[]; categorie: string; consigne?: string; numero?: number; total?: number;
	reflexion?: number; compteA?: number; palette?: string; appel?: string; premier?: number; ecart?: number; defi?: Defi}> = ({decor, objets, categorie, consigne, numero, total, reflexion = 6, compteA = 1.4, palette, defi,
	appel = 'Combien tu en vois ?', premier = 0.2, ecart = 0.55}) => {
	usePoliceEmojis();
	const t = useT(), [, , , encre] = couleurs(palette, numero), revele = compteA + reflexion;
	const diffs = objets.filter((o) => o.b).map((o) => ({a: {x: o.x, y: o.y}, b: {x: o.b?.x ?? o.x, y: o.b?.y ?? o.y}, r: Math.max(o.taille ?? 110, o.b?.taille ?? 0) * 0.62}));
	const n = diffs.length;
	// les deux images : 960 × 620, réduites aux trois quarts : la consigne au-dessus, le compte à rebours dessous, tout se voit dans
	// les applications (avant 3.33, l'image du haut cachait la moitié de la consigne et le compte à rebours était sous la légende)
	const S = 0.75, w = W * S, h = H * S, gauche = (1080 - w) / 2, hautA = 370, hautB = hautA + h + 42;
	const kA = ressort(t, defi ? -0.4 : 0, 170, 13), kB = ressort(t, defi ? -0.3 : 0.12, 170, 13);
	const quand = (i: number) => revele + premier + i * ecart;
	const trouve = diffs.filter((_, i) => t >= quand(i)).length, dernier = trouve ? t - quand(trouve - 1) : 9;
	const zoom = t >= compteA && t < revele ? 1 + 0.026 * doux((t - compteA) / reflexion) : t >= revele ? 1.026 - 0.026 * pose((t - revele) / 0.5) : 1;
	const cadre = (k: number): React.CSSProperties => ({position: 'absolute', left: gauche, width: w, height: h, borderRadius: 30, overflow: 'hidden',
		border: '8px solid #fff', boxShadow: `0 12px 0 ${encre}`, transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5), boxSizing: 'content-box', marginLeft: -8});
	const image = (variante: 'a' | 'b') => (
		<div style={{transform: `scale(${S})`, transformOrigin: '0 0', width: W, height: H, position: 'relative'}}>
			<SceneDessinee decor={decor} objets={objets} variante={variante} />
			{diffs.map((d, i) => <Entoure key={i} x={d[variante].x} y={d[variante].y} r={d.r} debut={quand(i)} numero={i + 1} epaisseur={11} />)}
		</div>
	);
	const sons = useAvecSons();
	return (
		<AbsoluteFill>
			{sons && diffs.map((_, i) => <SonJeu key={i} t={quand(i) + 0.05} son="trouve" />)}
			<FondEmojis palette={palette || ORDRE[((numero || 1) - 1) % ORDRE.length]} centreY={900} />
			<Tension t={t} debut={compteA} duree={reflexion} />
			<Tete numero={numero} total={total} categorie={categorie} consigne={consigne || `Trouve les ${n} différences !`} encre={encre} defi={defi} />
			<AbsoluteFill style={{transform: `${secousse(dernier, 0.35)} scale(${zoom.toFixed(5)})`, transformOrigin: '50% 45%'}}>
			<div style={{...cadre(kA), top: hautA}}>{image('a')}</div>
			<div style={{...cadre(kB), top: hautB}}>{image('b')}</div>
			<div style={{position: 'absolute', top: hautB + h + 34, width: 1080, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26}}>
				{t < revele ? (
					<>
						<Chrono debut={compteA} duree={reflexion} encre={encre} taille={128} />
						<div style={{background: '#fff', color: encre, fontFamily: INTER, fontWeight: 900, fontSize: 40, padding: '12px 28px', borderRadius: 999, boxShadow: `0 8px 0 ${encre}`,
							opacity: entre(t, compteA - 0.2, compteA + 0.2), whiteSpace: 'nowrap'}}>{appel}</div>
					</>
				) : (
					<div style={{display: 'flex', gap: 16, alignItems: 'center', marginTop: 12}}>
						{diffs.map((_, i) => {
							const k = ressort(t, quand(i) + 0.1, 260, 11);
							return <div key={i} style={{width: 92, height: 92, borderRadius: 999, background: i < trouve ? ROUGE : 'rgba(255,255,255,.3)', border: '6px solid #fff', display: 'grid', placeItems: 'center',
								fontFamily: LILITA_I, fontSize: 52, color: '#fff', transform: `scale(${0.7 + 0.3 * k})`, boxShadow: `0 8px 0 ${encre}`}}>{i + 1}</div>;
						})}
						<div style={{fontFamily: LILITA_I, fontSize: 66, color: '#fff', textShadow: `0 7px 0 ${encre}`, marginLeft: 12, transform: `scale(${(1 + 0.4 * (1 - pose(dernier / 0.4))).toFixed(4)})`}}>{trouve}/{n}</div>
					</div>
				)}
			</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

/** l'ouverture obligatoire (comme un quiz) : « Tu fais 4/4 ? », avec le vrai nombre de manches, dès l'image 0.
 *  Derrière, une loupe passe sur une grille floue : jamais un émoji d'une manche (ce serait un indice). */
export const IntroIntrus: React.FC<{total: number; defi?: string; theme?: string; sous?: string; palette?: string; chances?: number | number[]; pique?: string}> = ({total, defi, theme = 'Trouve l’intrus', sous, palette = 'raisin', chances, pique}) => {
	usePoliceEmojis();
	const t = useT(), k = ressort(t, -0.3, 200, 12), k2 = ressort(t, -0.2), [, , , encre] = couleurs(palette), pulse = 1 + 0.04 * Math.sin(t * 6);
	const lx = 540 + Math.sin(t * 1.3) * 300, ly = 1480 + Math.cos(t * 1.7) * 120;
	return (
		<AbsoluteFill>
			<FondEmojis palette={palette} centreY={900} />
			<AbsoluteFill style={{opacity: 0.22}}>
				{Array.from({length: 7 * 12}, (_, i) => {
					const c = i % 7, l = Math.floor(i / 7);
					return <div key={i} style={{position: 'absolute', left: 30 + c * 150, top: 40 + l * 160, width: 110, height: 110, borderRadius: 30, background: '#fff', transform: `rotate(${((i % 3 - 1) * 6 + 5 * Math.sin(t * 2 + i)).toFixed(2)}deg) scale(${(1 + 0.32 * Math.max(0, 1 - Math.hypot(85 + c * 150 - lx, 95 + l * 160 - ly) / 330)).toFixed(4)})`}} />;
				})}
			</AbsoluteFill>
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: INTER}}>
				<div style={{background: encre, color: '#fff', fontWeight: 800, fontSize: 36, letterSpacing: 4, textTransform: 'uppercase', padding: '12px 32px', borderRadius: 999, marginBottom: 34, transform: `scale(${Math.max(0.3, k2)})`}}>{theme}</div>
				<div style={{fontFamily: LILITA_I, fontSize: 112, color: '#fff', lineHeight: 1, textShadow: `0 9px 0 ${encre}`, opacity: Math.max(0.4, Math.min(1, k * 1.6)), width: 960}}>{defi || 'Tu fais'}</div>
				<div style={{fontFamily: LILITA_I, fontSize: 300, lineHeight: 1, color: '#fff', marginTop: 6, textShadow: `0 16px 0 ${encre}`, transform: `scale(${Math.max(0.3, k) * pulse}) rotate(${(1 - k) * -10}deg)`}}>{total}/{total}<span style={{color: '#ffe14d'}}> ?</span></div>
				{chances || pique ? <PiqueDefi total={total} chances={chances} pique={pique} regle="" k={k2} fond="#fff" encre={encre} police={LILITA_I} /> : <div style={{marginTop: 30, background: '#fff', color: encre, fontWeight: 800, fontSize: 46, padding: '14px 36px', borderRadius: 999, opacity: Math.max(0.3, k2), transform: `translateY(${(1 - k2) * 30}px)`}}>{sous || `${total} manches · de plus en plus dur`}</div>}
			</AbsoluteFill>
			<div style={{position: 'absolute', left: lx - 90, top: ly - 90, transform: `rotate(${Math.sin(t * 2) * 10}deg)`, filter: 'drop-shadow(0 12px 10px rgba(0,0,0,.3))'}}><EmojiCouleur e="🔍" taille={180} /></div>
		</AbsoluteFill>
	);
};

/** la fin : « Combien tu en as trouvé ? », avec le récapitulatif des manches (on revient en arrière pour revoir) */
export const FinIntrus: React.FC<{manches?: {titre: string; motif?: string; intrus?: string; effet?: string; detail?: string}[]; texte?: string; sous?: string; palette?: string}> = ({manches = [], texte = 'Combien tu en as trouvé ?', sous = 'Dis-le en commentaire', palette = 'nuit'}) => {
	usePoliceEmojis();
	const t = useT(), k = ressort(t, -0.1), k2 = ressort(t, 0.1), [, , , encre] = couleurs(palette), tour = t > 1.4 && manches.length ? Math.floor((t - 1.4) / 0.6) % manches.length : -1;
	const effetCss = (e?: string) => e === 'miroir' ? 'scaleX(-1)' : e === 'tourne' ? 'rotate(180deg)' : e === 'penche' ? 'rotate(24deg)' : e === 'petit' ? 'scale(.72)' : '';
	return (
		<AbsoluteFill>
			<FondEmojis palette={palette} centreY={400} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 300, fontFamily: INTER, textAlign: 'center'}}>
				<div style={{fontFamily: LILITA_I, fontSize: 112, lineHeight: 1.02, color: '#fff', width: 960, textWrap: 'balance', textShadow: `0 10px 0 ${encre}`, transform: `scale(${Math.max(0.3, k)})`} as React.CSSProperties}>{texte}</div>
				<div style={{marginTop: 28, display: 'inline-flex', alignItems: 'center', gap: 14, background: '#fff', color: encre, fontWeight: 900, fontSize: 50, padding: '14px 36px', borderRadius: 999, opacity: k2, transform: `translateY(${(1 - k2) * 30}px)`}}>
					{sous} <EmojiCouleur e="👇" taille={52} style={{transform: `translateY(${Math.sin(t * 7) * 5}px)`}} />
				</div>
				<div style={{marginTop: 50, display: 'flex', flexDirection: 'column', gap: 18, width: 830}}>
					{manches.map((m, i) => {
						const km = ressort(t, 0.15 + i * 0.16), vu = tour === i ? Math.sin(Math.PI * borne(((t - 1.4) % 0.6) / 0.6)) : 0;
						return (
							<div key={i} style={{display: 'flex', alignItems: 'center', gap: 22, background: `rgba(255,255,255,${(0.16 + 0.16 * vu).toFixed(3)})`, border: '3px solid rgba(255,255,255,.35)', borderRadius: 28, padding: '12px 24px',
								transform: `translateX(${((1 - km) * (i % 2 ? 300 : -300)).toFixed(1)}px) scale(${(1 + 0.045 * vu).toFixed(4)})`, opacity: Math.min(1, km * 1.5)}}>
								<div style={{width: 56, height: 56, borderRadius: 999, background: encre, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 30, flex: 'none'}}>{i + 1}</div>
								<div style={{flex: 1, textAlign: 'left', fontWeight: 900, fontSize: 40, color: '#fff'}}>{m.titre}</div>
								{!m.motif && m.detail && <div style={{flex: 'none', fontWeight: 900, fontSize: 36, color: '#ffe14d'}}>{m.detail}</div>}
								{m.motif && (
									<div style={{flex: 'none', display: 'flex', alignItems: 'center', gap: 10, fontFamily: POLICE_EMOJIS}}>
										<EmojiCouleur e={m.motif} taille={62} /><span style={{fontFamily: INTER, fontWeight: 900, fontSize: 40, color: '#fff'}}>→</span>
										<span style={{display: 'inline-block', transform: effetCss(m.effet)}}><EmojiCouleur e={m.intrus || m.motif} taille={62} /></span>
									</div>
								)}
							</div>
						);
					})}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
