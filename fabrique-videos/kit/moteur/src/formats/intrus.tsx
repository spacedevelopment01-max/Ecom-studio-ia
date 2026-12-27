// « Trouve l'intrus » : un jeu pour les yeux. Des manches de plus en plus dures : une grille d'objets tous pareils sauf un
// (GrilleIntrus), ou la même scène deux fois avec N différences (Differences). Un compte à rebours (avec son
// tic-tac), puis la solution : un cercle rouge se trace sur l'intrus, ou sur chaque différence, l'une après l'autre.
// Les temps sont ceux du plan (0 = début du plan). Recette : recettes/styles/intrus.md ; exemple : exemples/styles/intrus.tsx.
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : une vraie vitrine à étagères où sont rangés de vrais objets en 3D, et six
// lieux en 3D pour les différences. Toutes les cases ont exactement la même lumière : jamais un indice. Aucun halo.
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {ACCENT, POLICE_TITRE, SUR_ACCENT} from '../identite';
import {INTER, useT, ressort, entre, SonJeu, PiqueDefi, Defi} from './base';
import {EmojiCouleur, PALETTES_EMOJIS, usePoliceEmojis} from './emojis';
import {borne, doux, pose, secousse, useDureePlan} from '../vie';
import {Emo, OmbreSol, Piece, Relief, TitreRelief, dedans, fichierEmo, lch, melange, ton} from '../relief';
import {Chrono, Confettis, Jeu, Plaque, PlateauJeu, VERT, couleursJeu} from './jeu';
import {choisi, signaler} from '../absents';

const LILITA_I = POLICE_TITRE;   // 3.17 : la police des titres de la chaîne
const ORDRE = ['lagon', 'citron', 'raisin', 'menthe', 'braise', 'nuit'];
/** [haut, milieu, bas, encre] : la palette donnée, sinon elle tourne d'une manche à l'autre */
const couleurs = (palette?: string, numero?: number) => choisi('palette', PALETTES_EMOJIS, palette || ORDRE[((numero || 1) - 1) % ORDRE.length], 'lagon');
/** les couleurs du décor d'une manche. Un orange ou un jaune reste clair (assombri, il vire au brun) */
const jeu = (palette?: string, numero?: number): Jeu => {
	const [, b, c, encre] = couleurs(palette, numero), d = ((lch(b)[2] * 180) / Math.PI + 360) % 360, chaud = d > 38 && d < 112, J = couleursJeu('violet');
	return {...J, mur: ton(b, chaud ? 0.74 : 0.54, 1.08), forme: ton(b, chaud ? 0.81 : 0.63, 1.05), sol: ton(melange(b, c, 0.3), chaud ? 0.64 : 0.44, 1), fond: ton(b, 0.95, 0.3), clair: '#ffffff', encre: ton(encre, Math.min(0.27, lch(encre)[0]), 1)};
};
/** le décor : une galerie d'arches ; l'enquêteur et sa loupe attendent en bas, à chaque manche */
const Fond: React.FC<{J: Jeu; enqueteur?: boolean}> = ({J, enqueteur = false}) => { const t = useT(); return (
	<>
		<PlateauJeu nom="arches" teintes={[J.mur, J.forme, J.sol]} />
		{enqueteur && <><Emo e="🕵️" taille={290} pose style={{position: 'absolute', left: 60, top: 1560}} /><Emo e="🔍" taille={250} pose style={{position: 'absolute', left: 736 + 40 * Math.sin(t * 1.3), top: 1580, transform: `rotate(${(8 * Math.sin(t * 1.3 + 0.6)).toFixed(2)}deg)`}} /></>}
	</>); };
const ROUGE = '#ff2d55';
/** les sons du jeu (tic-tac, clochette) : seulement dans une vraie vidéo. Une image fixe (outils/apercu.py, la couverture
 *  d'une accroche) n'a qu'une image : une séquence de son y serait vide et le rendu s'arrêterait. */
const useAvecSons = () => useDureePlan() > 1 / 30;

/** un cercle rouge tracé au gros feutre (un tour et un peu plus), avec un bord blanc qui le détache de tout ; centre (x, y), rayon r */
const Entoure: React.FC<{x: number; y: number; r: number; debut: number; epaisseur?: number; numero?: number}> = ({x, y, r, debut, epaisseur = 13, numero}) => {
	const t = useT(), d = t - debut;
	if (d < 0) return null;
	const u = pose(d / 0.42), tour = 400 * u, kb = ressort(t, debut + 0.3, 260, 12), k = 1 + 0.03 * Math.sin(d * 7) * borne(d - 0.4);
	// le trait se dessine à la main : son rayon change un peu, et il finit à côté de son départ
	const n = Math.max(2, Math.round(tour / 8)), P = Array.from({length: n}, (_, i) => { const v = i / (n - 1), a = ((-118 + tour * v) * Math.PI) / 180, q = r * (1.1 + 0.05 * Math.sin(a * 2 + 1) + 0.07 * (tour * v / 400)); return `${i ? 'L' : 'M'}${(q * Math.cos(a)).toFixed(1)} ${(q * 0.96 * Math.sin(a)).toFixed(1)}`; }).join('');
	return (
		<>
			<svg style={{position: 'absolute', left: x, top: y, overflow: 'visible', transform: `scale(${k.toFixed(4)})`, transformOrigin: '0 0'}} width={1} height={1}>
				<path d={P} fill="none" stroke="#fff" strokeWidth={epaisseur * 1.75} strokeLinecap="round" strokeLinejoin="round" />
				<path d={P} fill="none" stroke={ROUGE} strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" />
			</svg>
			{numero != null && <div style={{position: 'absolute', left: x + r * 0.82 - 29, top: y - r * 0.98 - 29, width: 58, height: 58, transform: `scale(${kb.toFixed(4)})`}}><Piece nom="pastille" l={58} h={58} e={0.3} teintes={[ROUGE]} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', fontFamily: INTER, fontWeight: 900, fontSize: 32}}>{numero}</div></div>}
		</>
	);
};

/** l'en-tête d'une manche : la plaque (« 2/4 · Les poissons ») et la consigne en grand, en relief */
const Tete: React.FC<{numero?: number; total?: number; categorie: string; consigne: string; J: Jeu; defi?: Defi}> = ({numero, total, categorie, consigne, J, defi}) => {
	// 3.17 : avec `defi` (la première manche), le défi « Tu fais N/N ? » reste écrit dans la plaque du haut, déjà net à l'image 0
	const t = useT(), d0 = defi ? -0.4 : 0, kt = ressort(t, d0 - 0.2, 200, 14);
	return (
		<>
			<div style={{position: 'absolute', top: 190, width: 1080, display: 'flex', justifyContent: 'center'}}>
				<Plaque teinte={J.encre} e={0.36} style={{transform: `scale(${kt.toFixed(4)})`}} contenu={{padding: '9px 30px 13px', color: '#fff', fontFamily: INTER, fontWeight: 800, fontSize: 32, letterSpacing: 3, textTransform: 'uppercase'}}>
					{defi ? <span style={{color: ACCENT}}>{defi.texte || 'Tu fais'} {defi.total}/{defi.total} ? · </span> : null}{numero ? `${numero}${total ? '/' + total : ''} · ` : ''}{categorie}
				</Plaque>
			</div>
			<div style={{position: 'absolute', top: 262, width: 1080, display: 'flex', justifyContent: 'center'}}><TitreRelief texte={consigne} t={t - d0 + 0.1} taille={Math.min(96, Math.floor(1950 / consigne.length))} l={1020} pas={0.05} cote={J.encre} /></div>
		</>
	);
};

/** le bas d'une manche : le compte à rebours et l'appel côte à côte, puis, à la solution, une plaque blanche (où était l'intrus).
 *  3.33 : tout le jeu tient au-dessus de y = 1515 et à gauche de x = 980. Avant, le compte à rebours et l'appel étaient dessous,
 *  là où TikTok, Shorts et Reels écrivent la légende, et le bord droit de la grille passait sous leurs boutons. */
const Pied: React.FC<{compteA: number; reflexion: number; J: Jeu; appel: string; solution?: string; haut: number}> = ({compteA, reflexion, J, appel, solution, haut}) => {
	const t = useT(), revele = compteA + reflexion, kr = ressort(t, revele + 0.35, 220, 11), sons = useAvecSons();
	return (
		<div style={{position: 'absolute', top: haut, width: 1080, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26}}>
			{t < revele ? (
				<>
					<Chrono t={t} debut={compteA} duree={reflexion} J={J} taille={136} son={sons} />
					<Plaque teinte="#ffffff" style={{opacity: entre(t, compteA - 0.2, compteA + 0.2), transform: `scale(${(1 + 0.025 * Math.sin(t * 8)).toFixed(4)})`}} contenu={{padding: '14px 34px 19px', color: J.encre, fontFamily: INTER, fontWeight: 900, fontSize: 38, lineHeight: 1.15, maxWidth: 600, whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance'} as React.CSSProperties}>{appel}</Plaque>
				</>
			) : solution ? (
				<Plaque teinte="#ffffff" style={{marginTop: 8, transform: `rotate(${(-2 + 2 * (1 - kr)).toFixed(2)}deg) scale(${(0.4 + 0.6 * kr).toFixed(4)})`}} contenu={{padding: '16px 48px 22px', fontFamily: LILITA_I, fontSize: 64, lineHeight: 1.05, color: J.encre}}>
					{solution}
					<div style={{position: 'absolute', right: -30, top: -34, width: 78, height: 78, transform: `scale(${ressort(t, revele + 0.55, 260, 10).toFixed(4)})`}}><Piece nom="pastille" l={78} h={78} e={0.4} teintes={[VERT]} /><svg viewBox="0 0 78 78" style={{position: 'absolute', inset: 0}}><path d="M23 40L35 52L56 28" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" /></svg></div>
				</Plaque>
			) : null}
		</div>
	);
};

/** une manche « grille » : `colonnes` × `lignes` objets `motif`, sauf un, `intrus`, en (ligne, colonne) (comptées depuis 1,
 *  en haut à gauche). Sans `intrus`, c'est le même objet transformé par `effet` (miroir, tourne (à l'envers), penche, petit).
 *  `texte` : le motif est une lettre ou un chiffre (O et Q, 8 et B…) au lieu d'un émoji.
 *  compteA : la seconde du plan où commence le compte à rebours = le début de la pause de la voix (pauses.json).
 *  solution : ce que dit la plaque à la fin (par défaut « Ligne 3, colonne 5 »). */
export const GrilleIntrus: React.FC<{motif: string; intrus?: string; effet?: 'miroir' | 'tourne' | 'penche' | 'petit'; colonnes: number; lignes: number;
	ligne: number; colonne: number; categorie: string; consigne?: string; numero?: number; total?: number; reflexion?: number; compteA?: number;
	palette?: string; appel?: string; solution?: string; texte?: boolean; defi?: Defi}> = ({
	motif, intrus, effet, colonnes, lignes, ligne, colonne, categorie, consigne = 'Trouve l’intrus !', numero, total, reflexion = 5, compteA = 1.4, defi,
	palette, appel = 'Tu l’as vu ? Dis où en commentaire', solution, texte}) => {
	usePoliceEmojis();
	const t = useT(), J = jeu(palette, numero), revele = compteA + reflexion, apres = t >= revele;
	// la vitrine : 880 px de large au plus, 960 de haut au plus (tout ce que les applications laissent libre) ; des cases carrées
	const L = 880, H = 960, marge = 36, cote = Math.floor(Math.min((L - 2 * marge) / colonnes, (H - 2 * marge) / lignes));
	const larg = cote * colonnes + 2 * marge, haut = cote * lignes + 2 * marge, gauche = (1080 - larg) / 2, sommet = 372;   // 3.17 (audit) : la tête descend sous les onglets de l'application
	const ep = cote * 0.09, taille = Math.round(cote * (texte ? 0.9 : 0.92)), D = dedans('vitrine', larg, haut, 0.6);
	const xi = marge + (colonne - 0.5) * cote, yi = marge + (ligne - 0.5) * cote;
	// à la solution : on zoome un peu vers l'intrus, les autres pâlissent, lui grossit
	const z = 1 + 0.34 * pose((t - revele) / 0.7), pali = entre(t, revele, revele + 0.3);
	// 3.34 : pendant qu'on cherche, une vague soulève toutes les cases l'une après l'autre (l'intrus comme les autres : ce n'est pas un indice)
	const cherche = t >= compteA && !apres, vague = (l: number, c: number) => { const v = ((t * 1.15 + 40 - (c / colonnes) * 0.9 - (l / lignes) * 0.5) % 2.3) / 0.55; return apres || v > 1 ? 0 : Math.sin(Math.PI * v); }, zoom = cherche ? 1 + 0.02 * doux((t - compteA) / reflexion) : apres ? 1.02 - 0.02 * pose((t - revele) / 0.5) : 1;
	const tremble = !apres && t > revele - 1 ? Math.sin(t * 60) * 1.2 : 0, kc = ressort(t, defi ? -0.4 : 0, 160, 13);
	const effetCss = effet === 'miroir' ? 'scaleX(-1)' : effet === 'tourne' ? 'rotate(180deg)' : effet === 'penche' ? 'rotate(24deg)' : effet === 'petit' ? 'scale(.72)' : '';
	const case_ = (estIntrus: boolean) => {
		const contenu = estIntrus && intrus ? intrus : motif, st: React.CSSProperties = {transform: estIntrus ? effetCss : undefined, transformOrigin: effet === 'petit' ? '50% 97%' : undefined};
		return texte ? <div style={{width: taille, height: taille, display: 'grid', placeItems: 'end center', fontFamily: LILITA_I, fontSize: taille, lineHeight: 0.98, color: J.encre, ...st}}>{contenu}</div>
			: fichierEmo(contenu) ? <Emo e={contenu} taille={taille} style={st} /> : <div style={{width: taille, height: taille, display: 'grid', placeItems: 'center', ...st}}><EmojiCouleur e={contenu} taille={taille * 0.86} /></div>;
	};
	const sons = useAvecSons();
	return (
		<AbsoluteFill>
			{sons && <SonJeu t={revele} son="trouve" />}
			<Fond J={J} enqueteur />
			<Tete numero={numero} total={total} categorie={categorie} consigne={consigne} J={J} defi={defi} />
			<AbsoluteFill style={{transform: `${secousse(t - revele - 0.18, 0.7)} scale(${zoom.toFixed(5)})`, transformOrigin: '50% 45%'}}>
			<div style={{position: 'absolute', left: gauche, top: sommet, width: larg, height: haut, transform: `scale(${(0.86 + 0.14 * kc).toFixed(4)}) rotate(${tremble.toFixed(2)}deg)`}}>
				<Piece nom="vitrine" l={larg} h={haut} e={0.6} teintes={['#ffffff', J.fond]} fond={
					<div style={{position: 'absolute', left: -D.x, top: -D.y, width: larg, height: haut, background: J.fond, transform: `scale(${z.toFixed(4)})`, transformOrigin: `${xi}px ${yi}px`}}>
						{/* les étagères et les ombres : peintes une fois, elles ne bougent pas */}
						<div style={{position: 'absolute', inset: 0}}>{Array.from({length: lignes}, (_, l) => <React.Fragment key={l}>
							{/* l'étagère : son dessus, sa tranche, l'ombre qu'elle fait sur le mur dessous */}
							<div style={{position: 'absolute', left: 0, right: 0, top: marge + (l + 1) * cote - ep * 1.5, height: ep * 0.95, background: `linear-gradient(180deg, ${ton(J.fond, 0.86, 1.15)}, ${ton(J.fond, 0.93, 1)})`}} />
							<div style={{position: 'absolute', left: 0, right: 0, top: marge + (l + 1) * cote - ep * 0.55, height: ep * 0.75, background: `linear-gradient(180deg, #ffffff 0 22%, ${ton(J.fond, 0.9, 1.1)} 34%, ${ton(J.fond, 0.84, 1.2)})`}} />
							{l < lignes - 1 && <div style={{position: 'absolute', left: 0, right: 0, top: marge + (l + 1) * cote + ep * 0.2, height: ep * 1.9, background: `linear-gradient(180deg, ${ton(J.fond, 0.79, 1.3)}, ${J.fond})`}} />}
							{Array.from({length: colonnes}, (_, c) => <OmbreSol key={c} l={taille * 0.7} h={ep * 1.2} force={0.46} style={{left: marge + (c + 0.5) * cote - taille * 0.35, top: marge + (l + 1) * cote - ep * 1.6}} />)}
						</React.Fragment>)}</div>
						{Array.from({length: lignes}, (_, l) => Array.from({length: colonnes}, (_, c) => {
							const estIntrus = l + 1 === ligne && c + 1 === colonne;
							// les objets arrivent en vague depuis le centre, en 0,5 s
							const dist = Math.hypot(c - (colonnes - 1) / 2, l - (lignes - 1) / 2) / Math.hypot(colonnes / 2, lignes / 2), v = vague(l, c);
							const k = ressort(t, (defi ? -0.7 : -0.15) + dist * 0.45, 220, 14);   // avec le défi (1re manche) : la grille est déjà pleine
							const ki = estIntrus ? 1 + 0.42 * ressort(t, revele + 0.15, 200, 10) : 1;
							return <div key={`${l}-${c}`} style={{position: 'absolute', left: marge + (c + 0.5) * cote - taille / 2, top: marge + (l + 1) * cote - ep - taille * 0.965, width: taille, height: taille, opacity: estIntrus ? 1 : 1 - 0.72 * pali, transformOrigin: '50% 97%',
								transform: `translateY(${(-0.13 * cote * v).toFixed(2)}px) scale(${(k * ki * (1 + 0.05 * v)).toFixed(4)})`, zIndex: estIntrus ? 2 : 1}}>{case_(estIntrus)}</div>;
						}))}
					</div>} />
				<Entoure x={xi} y={yi} r={cote * 0.86} debut={revele + 0.2} />
			</div>
			<Pied compteA={compteA} reflexion={reflexion} J={J} appel={appel} haut={sommet + haut + 30}
				solution={solution || `Ligne ${ligne}, colonne ${colonne}`} />
			<Confettis t={t - revele - 0.18} x={gauche + xi} y={sommet + yi} n={34} force={0.7} couleurs={[ROUGE, ACCENT, '#ffffff', J.mur]} />
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// ——— Les différences : la même scène deux fois, en haut (A) et en bas (B) ———
/** les lieux des scènes, en vraie 3D (960 × 620, identiques en haut et en bas) */
export type Decor = 'plage' | 'prairie' | 'nuit' | 'cuisine' | 'espace' | 'fondmarin';
export const DECORS: Decor[] = ['plage', 'prairie', 'nuit', 'cuisine', 'espace', 'fondmarin'];
const W = 960, H = 620;
/** la ligne où commence le sol de chaque lieu : un objet posé dessous a son ombre au sol, un objet au-dessus flotte ou vole */
const SOLS: Record<Decor, number> = {plage: 424, prairie: 396, nuit: 434, cuisine: 410, espace: 9999, fondmarin: 508};
export const DecorScene: React.FC<{decor: Decor}> = ({decor}) => { const la = DECORS.includes(decor); if (!la) signaler('Differences', decor, 'prairie'); return <Img src={staticFile(`objets/decor-scene-${la ? decor : 'prairie'}.webp`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />; };
/** un objet d'une scène des différences : un émoji en (x, y) dans le décor (960 × 620), de `taille` px.
 *  `b` = ce qui change dans la scène du bas (une différence) : un autre émoji, absent, en miroir, tourné, plus gros
 *  ou plus petit, déplacé. Sans `b`, l'objet est le même en haut et en bas. */
export type ObjetScene = {e: string; x: number; y: number; taille?: number; miroir?: boolean; tourne?: number;
	b?: {e?: string; absent?: boolean; miroir?: boolean; tourne?: number; taille?: number; x?: number; y?: number}};

const SceneVue: React.FC<{decor: Decor; objets: ObjetScene[]; variante: 'a' | 'b'}> = ({decor, objets, variante}) => {
	const t = useT();
	return <>{objets.map((o, i) => {
		const v = variante === 'b' && o.b ? {...o, ...o.b} : o;
		if (variante === 'b' && o.b?.absent) return null;
		// un tout petit mouvement, identique en haut et en bas (sinon on croirait à une différence) : au sol, l'objet respire ; en l'air, il flotte
		const taille = v.taille ?? 110, k = ressort(t, -0.1 + i * 0.04, 200, 13), auSol = v.y + taille * 0.4 > SOLS[decor], f = auSol ? 0 : Math.sin(t * 1.6 + i * 1.3) * 4;
		return (
			<React.Fragment key={i}>
				{auSol && <OmbreSol l={taille * 0.8} h={taille * 0.17} force={0.46 * borne(k)} style={{left: v.x - taille * 0.4, top: v.y + taille * 0.38}} />}
				<div style={{position: 'absolute', left: v.x - taille / 2, top: v.y - taille / 2 + f, width: taille, height: taille, display: 'grid', placeItems: 'center', transformOrigin: auSol ? '50% 95%' : '50% 50%',
					transform: `scale(${(k * (v.miroir ? -1 : 1)).toFixed(4)}, ${(k * (auSol ? 1 + 0.012 * Math.sin(t * 2.2 + i) : 1)).toFixed(4)}) rotate(${v.tourne ?? 0}deg)`}}>
					<EmojiCouleur e={v.e} taille={taille} />
				</div>
			</React.Fragment>
		);
	})}</>;
};

/** une manche « différences » : la même scène en haut et en bas, avec N différences (les objets qui ont `b`).
 *  Les cercles se tracent sur chaque différence, dans les deux images, l'une après l'autre, après le compte à rebours :
 *  le premier `premier` s après la fin du compte à rebours, puis un toutes les `ecart` s (calés sur la voix qui les dit). */
export const Differences: React.FC<{decor: Decor; objets: ObjetScene[]; categorie: string; consigne?: string; numero?: number; total?: number;
	reflexion?: number; compteA?: number; palette?: string; appel?: string; premier?: number; ecart?: number; defi?: Defi}> = ({decor, objets, categorie, consigne, numero, total, reflexion = 6, compteA = 1.4, palette, defi,
	appel = 'Combien tu en vois ?', premier = 0.2, ecart = 0.55}) => {
	usePoliceEmojis();
	const t = useT(), J = jeu(palette, numero), revele = compteA + reflexion;
	const diffs = objets.filter((o) => o.b).map((o) => ({a: {x: o.x, y: o.y}, b: {x: o.b?.x ?? o.x, y: o.b?.y ?? o.y}, r: Math.max(o.taille ?? 110, o.b?.taille ?? 0) * 0.62}));
	const n = diffs.length;
	// les deux images : 960 × 620, réduites aux trois quarts : la consigne au-dessus, le compte à rebours dessous, tout se voit dans
	// les applications (avant 3.33, l'image du haut cachait la moitié de la consigne et le compte à rebours était sous la légende)
	const S = 0.74, w = W * S, h = H * S, B = 18, gauche = (1080 - w) / 2 - B, hautA = 356, hautB = hautA + h + 2 * B + 8, D = dedans('vitrine', w + 2 * B, h + 2 * B, 0.5);
	const kA = ressort(t, defi ? -0.4 : 0, 170, 13), kB = ressort(t, defi ? -0.3 : 0.12, 170, 13);
	const quand = (i: number) => revele + premier + i * ecart;
	const trouve = diffs.filter((_, i) => t >= quand(i)).length, dernier = trouve ? t - quand(trouve - 1) : 9;
	const zoom = t >= compteA && t < revele ? 1 + 0.018 * doux((t - compteA) / reflexion) : t >= revele ? 1.018 - 0.018 * pose((t - revele) / 0.5) : 1;
	const image = (variante: 'a' | 'b', haut: number, k: number) => (
		<div style={{position: 'absolute', left: gauche, top: haut, width: w + 2 * B, height: h + 2 * B, transform: `scale(${(0.85 + 0.15 * k).toFixed(4)})`, opacity: Math.min(1, k * 1.5)}}>
			<Piece nom="vitrine" l={w + 2 * B} h={h + 2 * B} e={0.5} teintes={['#ffffff', J.fond]} fond={<><DecorScene decor={decor} /><div style={{position: 'absolute', left: B - D.x, top: B - D.y, width: W, height: H, transform: `scale(${S})`, transformOrigin: '0 0'}}><SceneVue decor={decor} objets={objets} variante={variante} /></div></>} />
			<div style={{position: 'absolute', left: B, top: B, width: W, height: H, transform: `scale(${S})`, transformOrigin: '0 0'}}>{diffs.map((d, i) => <Entoure key={i} x={d[variante].x} y={d[variante].y} r={d.r} debut={quand(i)} numero={i + 1} />)}</div>
		</div>
	);
	const sons = useAvecSons();
	return (
		<AbsoluteFill>
			{sons && diffs.map((_, i) => <SonJeu key={i} t={quand(i) + 0.05} son="trouve" />)}
			<Fond J={J} enqueteur />
			<Tete numero={numero} total={total} categorie={categorie} consigne={consigne || `Trouve les ${n} différences !`} J={J} defi={defi} />
			<AbsoluteFill style={{transform: `${secousse(dernier, 0.35)} scale(${zoom.toFixed(5)})`, transformOrigin: '50% 45%'}}>
			{image('a', hautA, kA)}{image('b', hautB, kB)}
			<div style={{position: 'absolute', top: hautB + h + 2 * B + 12, width: 1080, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26}}>
				{t < revele ? (
					<>
						<Chrono t={t} debut={compteA} duree={reflexion} J={J} taille={108} son={sons} />
						<Plaque teinte="#ffffff" style={{opacity: entre(t, compteA - 0.2, compteA + 0.2)}} contenu={{padding: '14px 32px 19px', color: J.encre, fontFamily: INTER, fontWeight: 900, fontSize: 40}}>{appel}</Plaque>
					</>
				) : (
					<div style={{display: 'flex', gap: 16, alignItems: 'center', marginTop: 4}}>
						{diffs.map((_, i) => {
							const k = ressort(t, quand(i) + 0.1, 260, 11);
							return <div key={i} style={{position: 'relative', width: 96, height: 96, transform: `scale(${(0.8 + 0.2 * k).toFixed(4)})`}}><Piece nom="pastille" l={96} h={96} e={0.48} teintes={[i < trouve ? ROUGE : ton(J.mur, 0.72, 0.5)]} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 50, color: '#fff'}}>{i + 1}</div></div>;
						})}
						<div style={{marginLeft: 14, transform: `scale(${(1 + 0.4 * (1 - pose(dernier / 0.4))).toFixed(4)})`}}><Relief key={trouve} texte={`${trouve}/${n}`} taille={84} couleur={ACCENT} /></div>
					</div>
				)}
			</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

/** l'ouverture obligatoire (comme un quiz) : « Tu fais 4/4 ? », avec le vrai nombre de manches, dès l'image 0.
 *  Dessous, une grande loupe cherche, et l'enquêteur la suit des yeux : jamais un objet d'une manche (ce serait un indice). */
export const IntroIntrus: React.FC<{total: number; defi?: string; theme?: string; sous?: string; palette?: string; chances?: number | number[]; pique?: string}> = ({total, defi, theme = 'Trouve l’intrus', sous, palette = 'raisin', chances, pique}) => {
	const t = useT(), J = jeu(palette), k = ressort(t, -0.4, 200, 12), k2 = ressort(t, -0.25), taille = total >= 10 ? 290 : 380, ton0 = ton(J.mur, 0.62, 1);
	const chute = (i: number) => { const v = borne((t + 0.24 - i * 0.05) / 0.5), y = -150 * (1 - v) * (1 - v), e = v < 1 ? 1 : 1 + 0.06 * Math.exp(-(t - 0.26 - i * 0.05) * 9) * Math.sin((t - 0.26 - i * 0.05) * 26); return `translateY(${y.toFixed(1)}px) scale(${(2 - e).toFixed(4)}, ${e.toFixed(4)}) rotate(${(1.5 * Math.sin(t * 1.7 + i)).toFixed(2)}deg)`; };
	const lx = 700 + 150 * Math.sin(t * 1.5), ly = 1560 + 46 * Math.cos(t * 2.1);
	return (
		<AbsoluteFill>
			<Fond J={J} />
			<Emo e="🕵️" taille={430} pose style={{position: 'absolute', left: 60, top: 1360, transform: `rotate(${(2 * Math.sin(t * 1.5)).toFixed(2)}deg)`, transformOrigin: '50% 97%'}} secours={<EmojiCouleur e="👀" taille={300} />} />
			<div style={{position: 'absolute', left: lx - 190, top: ly - 190, transform: `rotate(${(8 * Math.sin(t * 1.5 + 0.6)).toFixed(2)}deg)`}}><OmbreSol l={300} h={60} force={0.4} style={{left: 40, top: 360}} /><Emo e="🔍" taille={380} /></div>
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{position: 'absolute', top: 196}}><Plaque teinte={ACCENT} style={{transform: `scale(${Math.max(0.3, k2).toFixed(3)})`}}><span style={{fontFamily: LILITA_I, fontWeight: 900, fontSize: 42, letterSpacing: 2, color: SUR_ACCENT, textTransform: 'uppercase'}}>{theme}</span></Plaque></div>
				<div style={{position: 'absolute', top: 330, transform: `scale(${(0.9 + 0.1 * k).toFixed(4)})`}}><Relief texte={defi || 'Tu fais'} taille={(defi || '').length > 12 ? 104 : 146} cote={ton0} /></div>
				<div style={{position: 'absolute', top: 500, display: 'flex', alignItems: 'center'}}>{[String(total), '/', String(total), '?'].map((x, i) => <span key={i} style={{display: 'inline-block', transformOrigin: '50% 90%', transform: chute(i), margin: i === 3 ? '0 0 0 26px' : i === 1 ? '0 -22px 0 10px' : 0}}><Relief texte={x} taille={taille} couleur={i === 3 ? '#ffffff' : ACCENT} cote={i === 3 ? ton0 : undefined} ep={Math.round(taille * 0.13)} ombre={46} /></span>)}</div>
				<div style={{position: 'absolute', top: 960}}>{chances || pique ? <PiqueDefi total={total} chances={chances} pique={pique} regle="" k={k2} fond={ACCENT} encre={J.encre} police={LILITA_I} />
					: <Plaque teinte="#ffffff" style={{transform: `scale(${Math.max(0.3, k2).toFixed(3)})`}} contenu={{padding: '16px 40px 21px', fontWeight: 900, fontSize: 46, color: J.encre}}>{sous || `${total} manches · de plus en plus dur`}</Plaque>}</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

/** la fin : « Combien tu en as trouvé ? », avec le récapitulatif des manches (on revient en arrière pour revoir) */
export const FinIntrus: React.FC<{manches?: {titre: string; motif?: string; intrus?: string; effet?: string; detail?: string}[]; texte?: string; sous?: string; palette?: string}> = ({manches = [], texte = 'Combien tu en as trouvé ?', sous = 'Dis-le en commentaire', palette = 'nuit'}) => {
	usePoliceEmojis();
	const t = useT(), J = jeu(palette), k2 = ressort(t, 0.1), tour = t > 1.4 && manches.length ? Math.floor((t - 1.4) / 0.6) % manches.length : -1, n = Math.max(1, manches.length), h = Math.min(132, (690 - 16 * (n - 1)) / n);
	const effetCss = (e?: string) => e === 'miroir' ? 'scaleX(-1)' : e === 'tourne' ? 'rotate(180deg)' : e === 'penche' ? 'rotate(24deg)' : e === 'petit' ? 'scale(.72)' : '', objet = (e: string, st?: React.CSSProperties) => fichierEmo(e) ? <Emo e={e} taille={h * 0.72} style={st} /> : <span style={{display: 'inline-block', ...st}}><EmojiCouleur e={e} taille={h * 0.62} /></span>;
	return (
		<AbsoluteFill>
			<Fond J={J} />
			<Emo e="🔍" taille={300} pose style={{position: 'absolute', left: 700, top: 1470, transform: `rotate(${(6 * Math.sin(t * 1.8)).toFixed(2)}deg)`}} />
			<Emo e="🕵️" taille={330} pose style={{position: 'absolute', left: 90, top: 1440}} />
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{position: 'absolute', top: 196}}><TitreRelief texte={texte} t={t + 0.4} taille={texte.length > 20 ? 118 : 138} l={1000} cote={ton(J.mur, 0.62, 1)} /></div>
				<div style={{position: 'absolute', top: 480, opacity: Math.min(1, k2 * 1.4), transform: `translateY(${((1 - k2) * 30).toFixed(1)}px)`}}><Plaque teinte={ACCENT} contenu={{padding: '14px 40px 18px'}}><span style={{fontWeight: 900, fontSize: 48, color: SUR_ACCENT}}>{sous}</span></Plaque></div>
				<div style={{position: 'absolute', top: 630, display: 'flex', flexDirection: 'column', gap: 16}}>
					{manches.map((m, i) => {
						const km = ressort(t, 0.15 + i * 0.16), vu = tour === i ? Math.sin(Math.PI * borne(((t - 1.4) % 0.6) / 0.6)) : 0;
						return (
							<div key={i} style={{position: 'relative', width: 860, height: h, transform: `translateX(${((1 - km) * (i % 2 ? 300 : -300)).toFixed(1)}px) scale(${(1 + 0.045 * vu).toFixed(4)})`, opacity: Math.min(1, km * 1.5)}}>
								<Piece nom="panneau" l={860} h={h} e={0.55} teintes={['#ffffff']} style={{position: 'absolute', left: 0, top: 0}} />
								<div style={{position: 'absolute', inset: 0, padding: '0 30px 0 22px', display: 'flex', alignItems: 'center', gap: 22}}>
									<div style={{position: 'relative', width: 68, height: 68, flex: 'none'}}><Piece nom="pastille" l={68} h={68} e={0.34} teintes={[J.mur]} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 900, fontSize: 36}}>{i + 1}</div></div>
									<div style={{flex: 1, textAlign: 'left', fontWeight: 900, fontSize: 42, color: J.encre}}>{m.titre}</div>
									{!m.motif && m.detail && <div style={{flex: 'none', fontWeight: 900, fontSize: 36, color: J.mur}}>{m.detail}</div>}
									{m.motif && <div style={{flex: 'none', display: 'flex', alignItems: 'center', gap: 12}}>{objet(m.motif)}<span style={{fontWeight: 900, fontSize: 42, color: J.encre}}>→</span>{objet(m.intrus || m.motif, {transform: effetCss(m.effet)})}</div>}
								</div>
							</div>
						);
					})}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
