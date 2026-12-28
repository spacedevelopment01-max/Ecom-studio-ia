// L'astuce du quotidien montrée pas à pas (style `astuce`) : « Étape 2 sur 3 », de vrais objets sur un plan de travail au soleil,
// qui bougent tout seuls. JAMAIS de main ni de personne : les objets glissent, tombent, versent, se secouent seuls.
// Tout se place dans un <PlanAstuce> (le mur et la table, le titre, les étapes, la carte, le minuteur) ; les temps sont ceux du plan (0 = début du plan).
// Zones (1080 × 1920) : titre 190-350, étapes 360-440, objets 470-1230 (resserrés d'eux-mêmes au-dessus de la carte), carte qui finit à 1384, sous-titres dessous.
// Le mur touche la table à y = 930 ; un objet se pose avec `pied` (là où il touche la table : de 980, au fond, à 1190, devant).
import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {Argile} from '../pate';
import {Relief, colorer, imageDe, largeurDe, useImages, usePolice} from '../relief';
import {pousse} from '../mouvement';
import {borne, mele, siClair, useArrivee} from '../vie';
import {BRICOLAGE, INSTRUMENT, useTA, usePolicesA, val, Anime, ressortA, entreA, hasard, insec, SousTitresA} from './trait';
import {PALETTES_ASTUCE, PalCtx, PaletteAstuce, PhotoAstuce, TableCtx, enc, usePaletteAstuce} from './astuce-objets';
import {choisi} from '../absents';
export {PALETTES_ASTUCE, usePaletteAstuce, Avocat, Banane, Bocal, Bol, Bouteille, Casserole, Chose, Citron, Coquilles, Cuillere, Etagere, Etincelles, Filet, Oeuf, Planche, Plouf, Poele, PommeAstuce, SacPapier, Saliere, Tache, Tissu, Vapeur, VerreAstuce} from './astuce-objets';
export type {GesteAstuce, PaletteAstuce} from './astuce-objets';

const n2 = (v: number) => Number(v.toFixed(2));

// ---------- le décor ----------
/** où se passe l'astuce : le plan de travail d'une cuisine, d'une salle d'eau, l'établi, la table du jardin ; 'uni' = un mur seul, sans table */
export type DecorAstuceNom = 'cuisine' | 'eau' | 'atelier' | 'jardin' | 'uni';
export const DECORS_ASTUCE: DecorAstuceNom[] = ['cuisine', 'eau', 'atelier', 'jardin', 'uni'];
/** le décor qui va avec le sujet de la vidéo, quand le plan n'en demande pas un */
const BORD = 930;
/** le mur (à la couleur de la vidéo) et le plan de travail, photographiés d'un seul tenant : une seule toile, repeinte seulement quand la caméra bouge */
const DecorAstuce: React.FC<{nom: DecorAstuceNom; mur: string; z: number; cy: number; dy: number}> = ({nom, mur, z, cy, dy}) => {
	if (!DECORS_ASTUCE.includes(nom)) throw new Error(`astuce : le décor « ${nom} » n'existe pas. Les décors : ${DECORS_ASTUCE.join(', ')}`);
	const noms = [`objets/mur-${nom}.webp`, `objets/mur-${nom}-r.webp`], la = useImages(noms), ref = useRef<HTMLCanvasElement>(null), fait = useRef(''), cle = [nom, mur, la, z.toFixed(4), cy, dy].join('|');
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !la) return; const r = Math.min(2, window.devicePixelRatio || 1), W = Math.round(1080 * r), H = Math.round(1920 * r); if (fait.current === cle + r) return; fait.current = cle + r;
		if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d', {alpha: false})!;
		g.setTransform(r * z, 0, 0, r * z, r * (540 - 540 * z), r * (cy + (dy - cy) * z)); g.imageSmoothingEnabled = z !== 1 || r !== 1; g.imageSmoothingQuality = 'low'; g.drawImage(colorer(imageDe(noms[0])!, imageDe(noms[1])!, mur), -40, -71, 1160, 2062);
	});
	return <canvas ref={ref} data-decor="" style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}} />;
};

// ---------- les mots ----------
/** coupe un texte en lignes équilibrées qui tiennent dans `l` points (mesurées avec la vraie police) */
const habiller = (texte: string, police: string, graisse: number, taille: number, l: number, serre = 0): string[] => {
	const w = (s: string) => largeurDe(s, police, taille, graisse, serre), plier = (max: number) => { const L: string[] = []; for (const bout of texte.split('\n')) { let c = ''; for (const m of bout.trim().split(/ +/)) { if (c && w(c + ' ' + m) > max) { L.push(c); c = m; } else c = c ? c + ' ' + m : m; } L.push(c); } return L; };
	const n = plier(l).length; let a = l * 0.5, b = l; for (let i = 0; i < 9 && n > 1; i++) { const m = (a + b) / 2, L = plier(m); if (L.length <= n && L.every((x) => w(x) <= m + 1)) b = m; else a = m; } return plier(b);
};
/** le titre, en lettres épaisses posées sur le mur : `accent` = le morceau écrit dans la couleur vive (souvent la promesse : « en 3 secondes ») */
const TitreAstuce: React.FC<{texte: string; accent?: string; p: PaletteAstuce; debut: number; taille: number}> = ({texte, accent, p, debut, taille}) => {
	const t = useTA(), net = insec(texte), i = accent ? net.indexOf(insec(accent)) : -1, fin = i < 0 ? -1 : i + insec(accent!).length, sombre = p.encre === '#f3f6f8'; let pos = 0, rang = 0;
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 190, pointerEvents: 'none'}}>
			{net.split('\n').map((ligne, k) => { const depart = pos; pos += ligne.length + 1; let q = depart; return (
				<div key={k} style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: taille * 0.24, width: 960, lineHeight: 1.04}}>
					{ligne.split(' ').map((mot, j) => { const vif = i >= 0 && q >= i && q < fin, u = ressortA(t, debut + rang++ * 0.05, 210, 14); q += mot.length + 1; return !mot ? null : <span key={j} style={{display: 'inline-block', transformOrigin: '50% 100%', transform: `translateY(${n2((1 - Math.min(1, u)) * 34)}px) scale(${n2(u)})`}}><Relief texte={mot} taille={taille} police={BRICOLAGE} graisse={800} serre={-1.5} ep={Math.round(taille * 0.065)} biseau={2} matiere="mat" couleur={vif ? p.accent : p.encre} cote={vif ? undefined : sombre ? '#8b98a3' : mele(p.encre, '#000000', 0.35)} /></span>; })}
				</div>); })}
		</AbsoluteFill>
	);
};

/** les étapes en pastilles d'émail : faites (coche verte), en cours (jaune), à venir (blanches) */
const EtapesAstuce: React.FC<{noms: string[]; actuelle: number; p: PaletteAstuce; depuis: number}> = ({noms, actuelle, p, depuis}) => {
	const t = useTA(), prete = usePolice(BRICOLAGE), E = enc(p), H = 70, ecart = 16, place = 1000 - (noms.length - 1) * ecart - noms.length * 98, base = noms.map((n) => largeurDe(insec(n), BRICOLAGE, 100, 700)).reduce((a, b) => a + b, 0) / 100, T = Math.max(25, Math.min(38, place / Math.max(0.1, base)));
	const L = noms.map((n) => largeurDe(insec(n), BRICOLAGE, T, 700) + 98), total = L.reduce((a, b) => a + b, 0) + (noms.length - 1) * ecart; let x = 540 - total / 2;
	return (
		<Argile viewBox="0 340 1080 130" largeur={1080} hauteur={130} fixe portee={[5, 8, 9, 0.34]} style={{position: 'absolute', left: 0, top: 340}}>
			<g data-prete={prete}>
				{noms.map((n, i) => {
					const fait = i < actuelle, actif = i === actuelle, kc = fait || actif ? ressortA(t, depuis, 240, 11) : 1, g = x, w = L[i]; x += w + ecart;
					return (
						<g key={i} transform={`translate(${n2(g + w / 2)} 402) scale(${n2(actif ? 0.92 + 0.16 * kc : 1)})`}>
							<g data-bloc="9" data-matiere="papier"><rect x={n2(-w / 2)} y={-H / 2} width={n2(w)} height={H} rx={H / 2} fill={actif ? p.jaune : '#fffdf8'} /></g>
							<g transform={`translate(${n2(-w / 2 + 37)} 0) scale(${n2(fait ? kc : 1)})`}><circle r={24} fill={fait ? p.vert : actif ? '#fffdf8' : mele(p.fond2, '#ffffff', 0.25)} />{fait ? <path d="M -11 1 L -3 9 L 12 -9" fill="none" stroke="#ffffff" strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" data-argile="plat" /> : <text y={11} textAnchor="middle" fontFamily={BRICOLAGE} fontWeight={800} fontSize={31} fill={E} data-argile="plat">{i + 1}</text>}</g>
							<text x={n2(-w / 2 + 72)} y={n2(T * 0.34)} fontFamily={BRICOLAGE} fontWeight={700} fontSize={n2(T)} fill={actif ? E : mele(E, '#ffffff', 0.24)} data-argile="plat">{insec(n)}</text>
						</g>
					);
				})}
			</g>
		</Argile>
	);
};

/** le minuteur de cuisine : un texte (« 3 s », « 48 h ») ou un nombre qui compte de `de` à `a` ; sa couronne tourne */
export const ChronoAstuce: React.FC<{x?: number; y?: number; texte?: string; de?: number; a?: number; unite?: string; debut?: number; duree?: number; taille?: number}> = ({x = 835, y = 1265, texte, de, a, unite = '', debut = 0, duree = 2, taille = 150}) => {
	const t = useTA(), p = usePaletteAstuce(), k = ressortA(t, debut, 240, 11), prete = usePolice(BRICOLAGE); if (t < debut - 0.05) return null;
	const compte = de !== undefined && a !== undefined, v = compte ? Math.round(de! + (a! - de!) * entreA(t, debut + 0.2, debut + 0.2 + duree, 0, 1, Easing.inOut(Easing.quad))) : 0, tour = entreA(t, debut + 0.2, debut + 0.2 + (compte ? duree : 1.5), 0, 1, Easing.linear);
	const lab = insec(compte ? `${v}${unite ? ' ' + unite : ''}` : texte || ''), [haut, ...reste] = lab.split(' '), bas = reste.join(' '), w = (s: string) => Math.max(0.2, largeurDe(s, BRICOLAGE, 100, 800) / 100), T1 = Math.min(bas ? 50 : 56, 78 / w(haut)), T2 = bas ? Math.min(27, 66 / w(bas)) : 0, s = (taille * 1.3) / 150;
	return (
		<Argile viewBox="-100 -116 200 220" largeur={200 * s} hauteur={220 * s} style={{position: 'absolute', left: x - 100 * s, top: y - 116 * s, zIndex: 5, transformOrigin: '50% 53%', transform: `scale(${k.toFixed(4)}) rotate(${(6 + Math.sin(t * 3) * 1.6).toFixed(2)}deg)`}}>
			<PhotoAstuce n="minuteur" c={p.jaune} />
			<g transform={`rotate(${n2(-330 * tour)})`}><PhotoAstuce n="cadran" /></g>
			<g data-argile="plat" data-prete={prete} fill="#1b2028" fontFamily={BRICOLAGE} fontWeight={800} textAnchor="middle"><text y={n2(bas ? T1 * 0.2 : T1 * 0.35)} fontSize={n2(T1)}>{haut}</text>{bas && <text y={n2(T1 * 0.2 + T2 * 0.98)} fontSize={n2(T2)}>{bas}</text>}</g>
		</Argile>
	);
};

type Carte = {texte: string; etiquette?: string; debut?: number};
// 3.33 : la carte finit au-dessus des sous-titres (avant, ils s'écrivaient sur sa deuxième ligne) et grandit vers le haut ; les objets,
// placés entre y = 470 et 1230, se resserrent d'eux-mêmes au-dessus d'elle : rien à changer dans un plan déjà écrit
const BAS_CARTE = 1384, SERRE = 0.89, HAUT_CARTE_AVANT = 1290;
/** la carte : un carton épais posé devant, avec son étiquette et une phrase */
const CarteAstuce: React.FC<{carte: Carte; etiquette: string; p: PaletteAstuce; chrono?: React.ReactNode}> = ({carte, etiquette, p, chrono}) => {
	const t = useTA(), arr = useArrivee(), prete = usePolice(BRICOLAGE), E = enc(p), d = carte.debut ?? 0.15, k = ressortA(t, d, 170, 15), net = insec(carte.texte), T = net.length > 60 ? 46 : 54, L = habiller(net, BRICOLAGE, 800, T, 748, -1), H = 62 + (etiquette ? 38 : 0) + L.length * T * 1.1, haut = BAS_CARTE - H;
	if (t < d - 0.05) return null;
	const dx = Math.round((1 - k) * 1000 * -arr.sens), ry = (1 - k) * 2.5 * arr.sens;   // le carton est peint une fois ; c'est sa toile qui glisse depuis le côté (par le bas, il passait sur les sous-titres)
	return <>
		<Argile viewBox={`40 ${Math.floor(haut) - 60} 900 ${Math.ceil(H) + 130}`} largeur={900} hauteur={Math.ceil(H) + 130} fixe portee={[10, 17, 20, 0.42]} style={{position: 'absolute', left: 40, top: Math.floor(haut) - 60, transform: dx || Math.abs(ry) > 0.02 ? `translateX(${dx}px) rotate(${n2(ry)}deg)` : undefined}}>
			<g data-prete={prete}>
				<g data-bloc="18" data-matiere="papier"><rect x={80} y={n2(haut)} width={820} height={n2(H)} rx={36} fill={p.carte} /></g>
				{etiquette && <text x={120} y={n2(haut + 56)} fontFamily={INSTRUMENT} fontWeight={700} fontSize={29} letterSpacing={3} fill={mele(p.accent, '#000000', 0.08)} data-argile="plat">{etiquette.toLocaleUpperCase('fr')}</text>}
				<g fontFamily={BRICOLAGE} fontWeight={800} fontSize={T} letterSpacing={-1} fill={E} data-argile="plat">{L.map((l, i) => <text key={i} x={120} y={n2(haut + 28 + (etiquette ? 38 : 0) + T * (0.86 + 1.1 * i))}>{l + (i < L.length - 1 ? ' ' : '')}</text>)}</g>
			</g>
		</Argile>
		{/* le minuteur se pose sur le coin de la carte, où qu'elle commence */}
		<div style={{position: 'absolute', left: dx, top: haut - HAUT_CARTE_AVANT, width: 1080, height: 1920, pointerEvents: 'none'}}>{chrono}</div>
	</>;
};

/**
 * Le plan d'une astuce. `etapes` = les noms courts des étapes (2 à 4 mots chacun), `etape` = l'étape en cours (1, 2, 3…,
 * 0 = aucune, ou des clés [[temps, n], …]) ; la carte du bas dit « ÉTAPE n SUR N » toute seule (ou `carte.etiquette`).
 * `palette` = la couleur du mur ; `decor` = où l'on est (d'après le sujet, sinon la cuisine) ; `table={false}` = un mur seul (une course, une loupe).
 * Les enfants sont des éléments SVG (Bocal, Oeuf, Chose, ton propre dessin…) en coordonnées 1080 × 1920.
 */
export const PlanAstuce: React.FC<{palette?: string; decor?: DecorAstuceNom; titre?: string; accent?: string; titreDebut?: number; titreTaille?: number; etapes?: string[]; etape?: Anime; carte?: Carte; chrono?: React.ReactNode; zoom?: Anime; sousTitres?: boolean; table?: boolean; children?: React.ReactNode}> = ({palette = 'menthe', decor, sousTitres = true, table = true, titre, accent, titreDebut = -1, titreTaille = 78, etapes, etape = 0, carte, chrono, zoom, children}) => {
	usePolicesA();
	const t = useTA(), p = choisi('palette', PALETTES_ASTUCE, palette, 'menthe');
	const n = Math.round(val(etape, t, 0, 0.01));
	const depuis = typeof etape === 'number' ? 0 : [...(etape as [number, number][])].reverse().find(([ti]) => t >= ti)?.[0] ?? 0;
	const z = val(zoom, t, 1, 0.6) * (1 + pousse(t, 0.02, 0.05)), arr = useArrivee();
	// les objets glissent à leur place sur la table à chaque étape ; le mur et la table, eux, ne bougent pas
	const glisse = `translate(${n2((1 - arr.k) * 560 * arr.sens)} 0) translate(540 850) scale(${z.toFixed(5)}) translate(-540 -850)`;
	const etiq = carte?.etiquette ?? (n > 0 && etapes && n <= etapes.length ? `Étape ${n} sur ${etapes.length}` : '');
	return (
		<PalCtx.Provider value={p}>
			<AbsoluteFill {...siClair(p.fond)} style={{background: p.fond2}}>
				<DecorAstuce nom={table ? decor || 'cuisine' : 'uni'} mur={p.fond2} z={Math.max(1, z)} cy={carte ? 800 : 850} dy={carte ? -51 : 0} />
				<TableCtx.Provider value={table ? BORD : null}>
					<Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe style={{position: 'absolute', left: 0, top: 0}}>
						{/* pour tes propres dessins : `vol-a` et `rond-a` donnent un côté ombré à une forme, `eau-a` et `feu-a` sont l'eau et le feu */}
						<defs>
							<linearGradient id="vol-a" x1="0" y1="0" x2="1" y2="0.8"><stop offset="0" stopColor="#ffffff" stopOpacity={0.5} /><stop offset="0.36" stopColor="#ffffff" stopOpacity={0} /><stop offset="0.6" stopColor="#24103a" stopOpacity={0} /><stop offset="1" stopColor="#24103a" stopOpacity={0.32} /></linearGradient>
							<radialGradient id="rond-a" cx="0.36" cy="0.28" r="0.82"><stop offset="0" stopColor="#ffffff" stopOpacity={0.6} /><stop offset="0.4" stopColor="#ffffff" stopOpacity={0} /><stop offset="0.66" stopColor="#24103a" stopOpacity={0.03} /><stop offset="1" stopColor="#24103a" stopOpacity={0.36} /></radialGradient>
							<linearGradient id="eau-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a6e0ff" /><stop offset="1" stopColor="#3f9fe6" /></linearGradient>
							<linearGradient id="feu-a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ffe45c" /><stop offset="0.5" stopColor="#ff9a2e" /><stop offset="1" stopColor="#f2412e" /></linearGradient>
						</defs>
						<g transform={carte ? `translate(540 462) scale(${SERRE}) translate(-540 -470)` : undefined}><g transform={glisse}>{children}</g></g>
					</Argile>
				</TableCtx.Provider>
				{titre && <TitreAstuce texte={titre} accent={accent} p={p} debut={titreDebut} taille={titreTaille} />}
				{etapes && <EtapesAstuce noms={etapes} actuelle={n - 1} p={p} depuis={depuis} />}
				{carte && <CarteAstuce carte={carte} etiquette={etiq} p={p} chrono={chrono} />}
				{!carte && chrono}
				{sousTitres && <SousTitresA y={1420} centre={490} police={BRICOLAGE} poids={800} taille={58} couleur={enc(p)} actif={p.accent} fond={p.carte} />}
			</AbsoluteFill>
		</PalCtx.Provider>
	);
};

// ---------- les effets ----------
/** le contour d'une étiquette en carton, coins coupés du côté de l'œillet */
const etiquette = (w: number, h: number) => `M ${n2(-w / 2 + 26)} ${-h / 2} L ${n2(w / 2 - 14)} ${-h / 2} Q ${n2(w / 2)} ${-h / 2} ${n2(w / 2)} ${-h / 2 + 14} L ${n2(w / 2)} ${h / 2 - 14} Q ${n2(w / 2)} ${h / 2} ${n2(w / 2 - 14)} ${h / 2} L ${n2(-w / 2 + 26)} ${h / 2} L ${n2(-w / 2)} ${h / 2 - 24} L ${n2(-w / 2)} ${-h / 2 + 24} Z`;
/** une étiquette en carton posée sur l'image, reliée par une ficelle à ce qu'elle nomme (`vers`) */
export const Repere: React.FC<{x: number; y: number; texte: string; vers?: [number, number]; debut?: number; couleur?: string}> = ({x, y, texte, vers, debut = 0, couleur}) => {
	const t = useTA(), p = usePaletteAstuce(), k = ressortA(t, debut, 220, 13), prete = usePolice(BRICOLAGE); if (t < debut) return null;
	const net = insec(texte), w = largeurDe(net, BRICOLAGE, 42, 800) + 92, h = 82, cx = Math.min(1036 - w / 2, Math.max(44 + w / 2, x)), u = entreA(t, debut + 0.1, debut + 0.45);   // jamais hors de l'écran
	const bas = vers && vers[1] > y, de = vers ? [Math.max(cx - w * 0.36, Math.min(cx + w * 0.36, vers[0])), y + (bas ? 34 : -34)] : [0, 0], mi = vers ? [(de[0] + vers[0]) / 2 + (vers[1] - de[1]) * 0.12, (de[1] + vers[1]) / 2 + 22] : [0, 0];
	return (
		<g data-prete={prete}>
			{vers && u > 0.02 && <><path d={`M ${n2(de[0])} ${n2(de[1])} Q ${n2(mi[0])} ${n2(mi[1])} ${vers[0]} ${vers[1]}`} pathLength={1} strokeDasharray={1} strokeDashoffset={n2(1 - u)} fill="none" stroke="#f5efe2" strokeWidth={8} strokeLinecap="round" data-argile="cordon" />{u > 0.95 && <circle r={13} transform={`translate(${vers[0]} ${vers[1]})`} fill={p.accent} />}</>}
			<g transform={`translate(${n2(cx)} ${n2(y)}) scale(${n2(k)}) rotate(${n2(1.2 * Math.sin(t * 2.1))})`}>
				<g data-bloc="11" data-matiere="papier"><path d={etiquette(w, h)} fill={couleur || '#f1d9ad'} /></g>
				<circle cx={n2(-w / 2 + 24)} r={9} fill="#7a5a34" data-argile="creux" />
				<text x={16} y={15} textAnchor="middle" fontFamily={BRICOLAGE} fontWeight={800} fontSize={42} fill={enc(p)} data-argile="plat">{net}</text>
			</g>
		</g>
	);
};
/** un gaz invisible rendu visible : des petites vagues qui vont de `de` vers `a`, avec une étiquette */
export const Gaz: React.FC<{de: [number, number]; a: [number, number]; debut?: number; couleur?: string; nom?: string; nombre?: number}> = ({de, a, debut = 0, couleur = '#9b5de5', nom, nombre = 5}) => {
	const t = useTA(); if (t < debut) return null;
	const L = Math.hypot(a[0] - de[0], a[1] - de[1]), ang = (Math.atan2(a[1] - de[1], a[0] - de[0]) * 180) / Math.PI;
	return <>
		<g transform={`translate(${de[0]} ${de[1]}) rotate(${n2(ang)})`}>{Array.from({length: nombre}, (_, i) => { const q = ((t - debut) * 0.45 + i / nombre) % 1, k = Math.sin(q * Math.PI); return t - debut < q * 0.4 ? null : <g key={i} transform={`translate(${n2(q * L)} ${n2(Math.sin(q * 10 + i) * 30 + ((i % 3) - 1) * 26)}) scale(${n2(Math.max(0.05, Math.min(1, k * 1.8)))})`}><path d="M -40 0 q 10 -18 20 0 t 20 0 t 20 0 t 20 0" stroke={couleur} strokeWidth={13} fill="none" strokeLinecap="round" /></g>; })}</g>
		{nom && <Repere x={(de[0] + a[0]) / 2} y={(de[1] + a[1]) / 2 - 96} texte={nom} debut={debut} couleur={mele(couleur, '#ffffff', 0.62)} />}
	</>;
};
/** une grande croix rouge (« surtout pas ») ou une grande coche verte (« c'est bon ») */
export const Verdict: React.FC<{x: number; y: number; bon?: boolean; debut?: number; s?: number}> = ({x, y, bon, debut = 0, s = 1}) => {
	const t = useTA(), p = usePaletteAstuce(), k = ressortA(t, debut, 260, 11); if (t < debut) return null;
	return (
		<g transform={`translate(${x} ${y}) scale(${n2(k * s)}) rotate(${n2((1 - k) * -20)})`}>
			<g data-bloc="16"><circle r={95} fill={bon ? p.vert : '#e63946'} /></g>
			<path d={bon ? 'M -45 0 L -12 34 L 48 -34' : 'M -38 -38 L 38 38 M 38 -38 L -38 38'} stroke="#fffdf8" strokeWidth={25} strokeLinecap="round" strokeLinejoin="round" fill="none" />
		</g>
	);
};
/** une grande loupe cerclée de métal : « de tout près », on voit ce que l'œil ne voit pas. Les enfants : ton dessin, centré en 0, 0, de -`r` à `r` ; `vers` = ce qu'elle regarde */
export const LoupeAstuce: React.FC<{x?: number; y?: number; r?: number; debut?: number; vers?: [number, number]; fond?: string; children?: React.ReactNode}> = ({x = 540, y = 845, r = 345, debut = 0, vers, fond = '#cfe9ff', children}) => {
	const t = useTA(), k = ressortA(t, debut <= 0.05 ? debut - 0.1 : debut, 170, 14), id = React.useId().replace(/[^a-zA-Z0-9]/g, ''); if (t < debut) return null;
	const a = vers ? Math.atan2(vers[1] - y, vers[0] - x) : 0;
	return <>
		{vers && <path d={`M ${n2(x + Math.cos(a - 0.5) * r * 0.9 * k)} ${n2(y + Math.sin(a - 0.5) * r * 0.9 * k)} L ${vers[0]} ${vers[1]} L ${n2(x + Math.cos(a + 0.5) * r * 0.9 * k)} ${n2(y + Math.sin(a + 0.5) * r * 0.9 * k)} Z`} fill="#ffffff" fillOpacity={0.4} data-argile="plat" />}
		<g transform={`translate(${x} ${y}) scale(${n2(k)})`}>
			<clipPath id={`l${id}`}><circle r={r} /></clipPath>
			<g data-bloc="20"><circle r={r + 22} fill="#c9ced6" data-argile="verre" /></g>
			<circle r={r} fill={fond} data-argile="plat" />
			<g clipPath={`url(#l${id})`}>{children}</g>
			<circle r={n2(r + 4)} fill="none" stroke="#7d8794" strokeWidth={8} data-argile="plat" />
		</g>
	</>;
};
/** « sans l'astuce » contre « avec l'astuce » : une course contre la montre. Les deux avancent à la même vitesse, la plus courte
 *  a fini pendant que l'autre peine encore : la différence de temps se VOIT. `objet` = un petit dessin (de -100 à 100) ou un émoji qui mène
 *  chaque ligne ; `temps` = les secondes de plan que prend la plus longue. Des durées mesurées ou vérifiées, jamais devinées. */
export const DureesAstuce: React.FC<{lignes: {nom: string; valeur: number; texte: string; bon?: boolean; objet?: React.ReactNode}[]; y?: number; debut?: number; temps?: number}> = ({lignes, y = 560, debut = 0, temps = 3.2}) => {
	const t = useTA(), p = usePaletteAstuce(), E = enc(p), id = React.useId().replace(/[^a-zA-Z0-9]/g, ''), max = Math.max(...lignes.map((l) => l.valeur)), pas = lignes.length > 2 ? 235 : 320, L = 860;
	return (
		<g>
			{lignes.map((l, i) => {
				const part = l.valeur / max, q = borne((t - debut - 0.3) / (temps * part)), k = ressortA(t, debut + i * 0.12, 200, 14), fini = t - debut - 0.3 - temps * part, w = Math.max(130, part * L) * (0.13 + 0.87 * q), yy = y + i * pas, c = l.bon ? p.vert : p.accent, dedans = part > 0.62, peine = q < 1 ? Math.sin(t * 17) * 3 : 0, kf = fini > 0 ? ressortA(fini, 0, 260, 11) : 0;
				return (
					<g key={i} transform={`translate(${n2((1 - k) * (i % 2 ? 300 : -300))} 0)`}>
						<text x={114} y={yy} fontFamily={BRICOLAGE} fontWeight={800} fontSize={62} letterSpacing={-1} fill={p.encre}>{insec(l.nom)}</text>
						<clipPath id={`v${id}${i}`}><rect x={104} y={yy + 34} width={L + 12} height={138} rx={69} /></clipPath>
						<rect x={104} y={yy + 34} width={L + 12} height={138} rx={69} fill={mele(p.fond2, '#1a1026', 0.2)} data-argile="creux" />
						{/* la barre glisse hors de son rail : toujours la même forme, qu'on ne remodèle jamais */}
						<g clipPath={`url(#v${id}${i})`}><rect x={-L + 116} y={yy + 40} width={L} height={126} rx={63} transform={`translate(${n2(w)} 0)`} fill={c} /></g>
						<g transform={`translate(${n2(110 + w - 63 + peine)} ${yy + 103}) scale(${n2(1 + 0.16 * Math.sin(Math.PI * borne(fini / 0.4)))})`}>
							<g data-bloc="12"><circle r={74} fill={p.carte} /></g>
							{l.objet ? <g transform="scale(0.6)">{typeof l.objet === 'string' ? <text y={58} textAnchor="middle" fontSize={160}>{l.objet}</text> : l.objet}</g> : <g><circle r={50} fill={p.jaune} /><path d="M 0 0 L 0 -34" transform={`rotate(${n2(((t - debut) * 5 * (q < 1 ? 1 : 0) + q * 6) * 57.3)})`} stroke={E} strokeWidth={9} strokeLinecap="round" /></g>}
						</g>
						{fini > 0 && <g transform={`translate(${n2(dedans ? 110 + w - 165 : 110 + w + 40)} ${yy + 126}) scale(${n2(0.6 + 0.4 * kf)})`}><text textAnchor={dedans ? 'end' : 'start'} fontFamily={BRICOLAGE} fontWeight={800} fontSize={70} letterSpacing={-1} fill={dedans ? '#ffffff' : p.encre}>{insec(l.texte)}</text></g>}
						{l.bon && fini > 0 && <g transform={`translate(${n2(110 + w - 14)} ${yy + 46}) scale(${n2(0.5 * kf)})`}><g data-bloc="14"><circle r={70} fill={p.vert} /></g><path d="M -32 0 L -8 24 L 34 -24" stroke="#fffdf8" strokeWidth={19} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}
					</g>
				);
			})}
		</g>
	);
};
