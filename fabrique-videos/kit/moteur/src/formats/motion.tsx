// « Le graphique animé » (`motion`, 3.26, refait en 3.34) : le motion design, en vrai relief. Des mots qui bougent au rythme de la voix, des
// formes épaisses qui se transforment l'une en l'autre, des cordes qui se posent, des icônes émaillées, des chiffres sculptés, des graphiques
// qui se construisent en volume, une caméra qui voyage dans une grande scène, de la 3D, un téléphone. Le fond est un vrai décor (papier
// découpé, carreaux, panneau percé, éventail plié, studio) aux couleurs de la chaîne, ou le vrai ciel étoilé. Ni halo, ni rayon : la lumière est dans la matière.
// Mode d'emploi : recettes/styles/motion.md ; exemple complet : exemples/styles/motion.tsx.
// Les temps (t0, cles…) sont en secondes depuis le début du PLAN. L'écran fait 1080 × 1920 ; le contenu reste entre y = 330 et
// y = 1250 (au-dessus : les onglets des applications ; en dessous : les sous-titres).
import React, {createContext, useContext, useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, Easing, useCurrentFrame} from 'remotion';
import {useT, INTER, estAnnee} from './base';
import {ID, ACCENT, SUR_ACCENT, POLICE_TITRE, fondsChaine} from '../identite';
import {motsEntiers} from '../insecable';
import {OBJETS, mele, siClair, useArrivee, useTempsFilm} from '../vie';
import {Debout, Emo, Piece, Plateau, Relief, dedans, encreSur, fichierEmo, lch, melange, ombree, ton, useCadre} from '../relief';
import type {NomPlateau, Volume} from '../relief';
import {Bille, Chapelet, FormeRelief, NombreRelief, PlaqueDerriere, TraitRelief, bille, moule, pointSur} from '../formes';
import {CielReel} from '../astres';
import {Accessoires, Confettis} from './jeu';
import {choisi, signaler} from '../absents';

// ───────────────────────────── le temps et les courbes ─────────────────────────────
const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** les courbes de mouvement : lin (régulier), sortie (rapide puis doux), douce (lent, rapide, lent), rebond (dépasse un peu),
 *  elastique (oscille avant de se poser), entree (lent puis rapide : pour sortir de l'écran) */
export const COURBES = {
	lin: (x: number) => x,
	sortie: Easing.out(Easing.cubic),
	douce: Easing.inOut(Easing.cubic),
	rebond: Easing.out(Easing.back(1.8)),
	elastique: Easing.out(Easing.elastic(1.1)),
	entree: Easing.in(Easing.cubic),
};
export type Courbe = keyof typeof COURBES;
/** l'avancement 0 → 1 d'un mouvement qui commence à t0 et dure d secondes */
export const avance = (t: number, t0: number, d: number, c: Courbe = 'sortie') => COURBES[c](borne((t - t0) / Math.max(0.001, d)));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** un nombre au hasard, mais toujours le même pour le même i (le rendu est le même à chaque fois) */
export const alea = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

// ───────────────────────────── les couleurs ─────────────────────────────
const DEFAUT_SOMBRE: [string, string, string] = ['#0d1024', '#1c2252', '#ffd23f'];
const DEFAUT_CLAIR: [string, string, string] = ['#f6f1e7', '#efe6d4', '#ff5d73'];
/** les couleurs vives des formes et des graphiques : la couleur de la chaîne d'abord */
export const VIVES = [ACCENT, '#ff5d73', '#3ddc97', '#4d9de0', '#a06cd5', '#ff9f1c'];
export const vive = (i: number) => VIVES[((i % VIVES.length) + VIVES.length) % VIVES.length];
const DISQUE = 'M1 0A1 1 0 1 1 -1 0A1 1 0 1 1 1 0Z';
/** le volume d'un objet de cette taille : sa tranche, l'arrondi de ses bords, son ombre */
const vol = (couleur: string, taille: number, o: Partial<Volume> = {}): Volume => ({couleur, ep: Math.max(4, Math.round(taille * 0.075)), biseau: Math.max(3, taille * 0.055), ombre: Math.max(6, Math.round(taille * 0.09)), ...o});

type Ambiance = {clair: boolean; encre: string; doux: string; fond: string; mur: string; plaque: string; sur: string};
const Ctx = createContext<Ambiance>({clair: false, encre: '#ffffff', doux: 'rgba(255,255,255,.78)', fond: DEFAUT_SOMBRE[0], mur: DEFAUT_SOMBRE[0], plaque: '#ffffff', sur: '#1c1836'});
/** les couleurs du plan en cours (encre = la couleur du texte) */
export const useAmbiance = () => useContext(Ctx);

// ───────────────────────────── le fond et le plan ─────────────────────────────
export type Motif = 'formes' | 'grille' | 'points' | 'rayons' | 'uni' | 'ciel' | 'etoiles';
const DECORS: Partial<Record<Motif, NomPlateau>> = {formes: 'papier', grille: 'carreaux', points: 'points', rayons: 'eventail', uni: 'studio'};
/** les tons du décor d'un plan : du mur (le plus loin) à ce qui est devant */
const tonsPlan = (clair: boolean, palette?: string, couleur?: string): [string, string, string, string] => {
	const [a, b] = couleur ? [couleur, couleur] : clair ? DEFAUT_CLAIR : ((palette && fondsChaine(palette)) || (ID ? fondsChaine('motion') : null) || DEFAUT_SOMBRE);
	if (clair) { const c = lch(a)[1] > 0.012 ? a : melange(a, ACCENT, 0.1); return [ton(c, 0.95, 1), ton(c, 0.90, 1.5), ton(melange(c, ACCENT, 0.4), 0.87, 1), ton(ACCENT, Math.max(0.8, lch(ACCENT)[0]), 1)]; }
	const L = Math.min(0.36, Math.max(0.27, lch(b)[0] + 0.02)); return [ton(b, L, 1.25), ton(b, L + 0.075, 1.25), ton(b, L + 0.15, 1.2), ton(b, L + 0.225, 1.15)];
};
/** sur un décor clair, on écrit avec la couleur sombre de la chaîne ; `franc` : la même, plus vive, pour un grand chiffre */
const encreClaire = (palette?: string, franc = false) => { const c = ((palette && fondsChaine(palette)) || (ID ? fondsChaine('motion') : null) || DEFAUT_SOMBRE)[1]; return franc ? ton(c, 0.47, 1.45) : ton(c, 0.27, 1.15); };
/** le fond : un vrai décor en 3D (papier découpé, carreaux, panneau percé, éventail plié, studio), peint aux couleurs de la chaîne, et les
 *  objets du sujet posés en bas. À chaque plan il arrive du côté où va la coupe. */
export const FondMotion: React.FC<{clair?: boolean; motif?: Motif; palette?: string; couleur?: string}> = ({clair = false, motif = 'formes', palette, couleur}) => {
	const film = useTempsFilm(), debut = film - useCurrentFrame() / 30, {k, sens} = useArrivee(0.6), [m, n1, n2, n3] = tonsPlan(clair, palette, couleur), part = (1 - k) * sens, tour = 1 + Math.floor(alea(Math.round(debut * 10) + 3) * 97);
	if (motif === 'ciel' || motif === 'etoiles') return <CielReel vue={motif} style={{transform: `translateX(${(part * 70).toFixed(1)}px)`}} />;
	const T = motif === 'formes' ? [m, n1, n2, n3] : motif === 'grille' ? [m, n1, clair ? n2 : ACCENT, ton(m, lch(m)[0] - 0.09, 1)] : motif === 'points' ? [m, clair ? n3 : n2, ton(m, lch(m)[0] - 0.05, 1)] : motif === 'rayons' ? [m, n1, clair ? n3 : ACCENT] : [m];
	return (
		<AbsoluteFill {...siClair(clair)} style={{background: m, overflow: 'hidden'}}>
			<AbsoluteFill style={{transform: `translateX(${(part * 70).toFixed(1)}px)`}}>
				<Plateau nom={DECORS[motif] || 'papier'} teintes={T} t={film} />
				{motif === 'points' ? <SurTablette tour={tour} /> : motif === 'uni' ? null : <Accessoires sol={1800} tour={tour} />}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** sur la tablette du panneau percé : les objets du sujet, debout */
const SurTablette: React.FC<{tour: number}> = ({tour}) => { const L = OBJETS.filter((e) => fichierEmo(e)), n = [4, 2, 3, 2][tour % 4]; return <>{L.length ? Array.from({length: Math.min(n, L.length)}, (_, i) => <div key={i} style={{position: 'absolute', left: [[170, 410, 670, 910], [820, 960 - 400], [180, 380, 900], [210, 900]][tour % 4][i], top: 1640}}><Debout e={L[(i + tour * 3) % L.length]} h={[[180, 130, 145, 190], [230, 150], [200, 140, 190], [240, 170]][tour % 4][i]} l={250} ombre={0.5} /></div>) : null}</>; };

/** 3.34 : ce qu'on montre arrive avec la coupe (il glisse et se pose), puis la caméra ne s'arrête jamais : elle avance un peu, toute la durée du plan */
const AvanceMotion: React.FC<{children?: React.ReactNode}> = ({children}) => {
	const t = useT(), {k, sens} = useArrivee(0.5), z = 1 + 0.022 * (1 - Math.exp(-Math.max(0, t) * 0.45)) + 0.07 * (1 - k);
	return <AbsoluteFill style={{transform: `translate(${((1 - k) * sens * 90).toFixed(2)}px, ${(Math.sin(t * 0.8) * 3).toFixed(2)}px) scale(${z.toFixed(4)})`, transformOrigin: '50% 42%'}}>{children}</AbsoluteFill>;
};
/** un plan du style : le fond, puis ce qu'on y montre. clair = un décor clair (encre sombre) */
export const PlanMotion: React.FC<{clair?: boolean; motif?: Motif; palette?: string; couleur?: string; children?: React.ReactNode}> = ({clair: jour = false, motif, palette, couleur, children}) => {
	const clair = jour && motif !== 'ciel' && motif !== 'etoiles', [m, n1] = tonsPlan(clair, palette, couleur), nuit = encreClaire(palette), amb: Ambiance = clair ? {clair, encre: nuit, doux: ton(nuit, 0.42, 0.7), fond: m, mur: n1, plaque: nuit, sur: '#ffffff'} : {clair, encre: '#ffffff', doux: ton(m, 0.88, 0.5), fond: m, mur: n1, plaque: '#ffffff', sur: '#1c1836'};
	return (
		<Ctx.Provider value={amb}>
			<AbsoluteFill style={{overflow: 'hidden'}}>
				<FondMotion clair={clair} motif={motif} palette={palette} couleur={couleur} />
				<AvanceMotion>{children}</AvanceMotion>
			</AbsoluteFill>
		</Ctx.Provider>
	);
};

/** ce qu'on écrit sur un panneau de couleur prend l'encre qui s'y lit */
const SurPanneau: React.FC<{c: string; children?: React.ReactNode}> = ({c, children}) => { const L = lch(c)[0], e = encreSur(c), clair = L > 0.7; return <Ctx.Provider value={{clair, encre: clair ? ton(c, 0.24, 0.8) : '#ffffff', doux: melange(e, c, 0.25), fond: c, mur: ton(c, L - 0.08), plaque: clair ? ton(c, 0.24, 0.8) : '#ffffff', sur: clair ? '#ffffff' : ton(c, 0.24, 0.8)}}>{children}</Ctx.Provider>; };
const proches = (a: string, b: string) => { const x = lch(a), y = lch(b); return Math.abs(x[0] - y[0]) < 0.16 && Math.hypot(x[1] * Math.cos(x[2]) - y[1] * Math.cos(y[2]), x[1] * Math.sin(x[2]) - y[1] * Math.sin(y[2])) < 0.1; };

// ───────────────────────────── la typographie qui bouge ─────────────────────────────
export type ModeMots = 'monte' | 'ressort' | 'flou' | 'zoom' | 'tampon' | 'vague' | 'coupe' | 'lettres' | 'machine' | 'glisse';
/** des mots en relief qui arrivent un par un, au rythme de la voix. Un mot entre étoiles (*ainsi*) est posé sur une plaque épaisse de la
 *  couleur de la chaîne. modes : monte (sort d'une fente), ressort, flou (se pose de loin), zoom (arrive de très près), tampon (frappé),
 *  vague (arrive puis ondule), coupe (deux moitiés qui se rejoignent), lettres (lettre par lettre), machine (tapé à la machine), glisse
 *  (arrive de côté). pas = l'écart entre deux mots (s). */
export const Mots: React.FC<{texte: string; y: number; t0?: number; mode?: ModeMots; taille?: number; pas?: number; couleur?: string; accent?: string; surligne?: boolean;
	largeur?: number; x?: number; align?: 'center' | 'left'; police?: 'titre' | 'texte'; majuscules?: boolean; ombre?: boolean}> =
	({texte, y, t0 = 0, mode = 'monte', taille = 96, pas = 0.12, couleur, accent: demande, surligne = true, largeur = 960, x, align = 'center', police = 'titre', majuscules = false}) => {
	const t = useT(), amb = useAmbiance(), encre = couleur || amb.encre, accent = demande || (proches(amb.fond, ACCENT) ? amb.encre : ACCENT);
	// *un ou plusieurs mots* entre étoiles : en couleur, posés sur une plaque
	let dedansFort = false;
	const mots = motsEntiers(majuscules ? texte.toUpperCase() : texte).map((m) => {
		if (m.startsWith('*')) dedansFort = true;
		const fort = dedansFort;
		if (/\*[.,!?…:;»"\u00a0]*$/.test(m.slice(m.startsWith('*') ? 1 : 0))) dedansFort = false;
		return {m: m.replace(/\*/g, ''), fort};
	});
	const gauche = x ?? (1080 - largeur) / 2, titre = police === 'titre', T = mode === 'machine' ? taille * 0.82 : taille;
	const lettre = (texteL: string, c: string, surPlaque = false) => <Relief texte={texteL} taille={T} couleur={c} police={titre && mode !== 'machine' ? undefined : INTER} {...(surPlaque ? {matiere: 'mat' as const, ep: Math.max(2, Math.round(T * 0.028)), biseau: Math.max(2, T * 0.022), ombre: Math.round(T * 0.02)} : {ep: Math.round(T * (titre ? 0.08 : 0.055)), ombre: Math.round(T * 0.1)})} />;
	const place: React.CSSProperties = {position: 'absolute', left: gauche, width: largeur, top: y, display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : 'flex-start', columnGap: T * 0.27, rowGap: T * 0.16, lineHeight: 1.08, fontSize: T};
	if (mode === 'machine') {
		let n = Math.floor(borne((t - t0) * 20, 0, 999)); const curseur = Math.floor(t * 2.2) % 2 === 0;
		return <div style={place}>{mots.map((w, i) => { const v = [...w.m], vu = Math.min(v.length, Math.max(0, n)), ici = n > 0 && n <= v.length; n -= v.length + 1; return <span key={i} style={{position: 'relative', whiteSpace: 'pre'}}>{v.map((c, j) => <span key={j} style={{visibility: j < vu ? 'visible' : 'hidden'}}>{lettre(c, w.fort ? (amb.clair ? encre : accent) : encre)}</span>)}{ici && curseur && <span style={{position: 'absolute', left: `${(100 * vu) / v.length}%`, top: '8%', width: T * 0.07, height: '84%', borderRadius: 9, background: accent}} />}</span>; })}</div>;
	}
	const groupes: {plaque: boolean; mots: {m: string; fort: boolean; i: number}[]}[] = [];
	mots.forEach((w, i) => { const plaque = w.fort && surligne, g = groupes[groupes.length - 1]; if (plaque && g && g.plaque) g.mots.push({...w, i}); else groupes.push({plaque, mots: [{...w, i}]}); });
	const unMot = (w: {m: string; fort: boolean; i: number}) => {
				const i = w.i, d = t0 + i * pas, plaque = w.fort && surligne, c = plaque ? (accent === ACCENT ? SUR_ACCENT : encreSur(accent)) : w.fort ? accent : encre;
				const k = mode === 'ressort' || mode === 'tampon' || mode === 'vague' ? avance(t, d, mode === 'tampon' ? 0.22 : 0.45, 'rebond') : avance(t, d, 0.42, 'sortie'), visible = t >= d;
				let tr = '', op = 1, clip: string | undefined;
				if (mode === 'monte') { tr = `translateY(${((1 - k) * 105).toFixed(2)}%)`; if (k < 1) clip = 'inset(-20% -20% -2% -20%)'; }
				if (mode === 'ressort') { tr = `scale(${k.toFixed(4)}) rotate(${((1 - k) * -10).toFixed(2)}deg)`; op = borne(k * 3); }
				if (mode === 'flou') { tr = `translateY(${((1 - k) * taille * 0.3).toFixed(1)}px) scale(${(0.72 + 0.28 * k).toFixed(4)})`; op = k; }
				if (mode === 'zoom') { tr = `scale(${mix(2.6, 1, k).toFixed(4)})`; op = k; }
				if (mode === 'tampon') { tr = `scale(${mix(1.9, 1, k).toFixed(4)}) rotate(${((1 - k) * 8).toFixed(2)}deg)`; op = borne(k * 4); }
				if (mode === 'vague') { tr = `scale(${k.toFixed(4)}) translateY(${(Math.sin(t * 4 - i * 0.7) * taille * 0.06 * borne((t - d - 0.4) * 2)).toFixed(2)}px)`; op = borne(k * 3); }
				if (mode === 'glisse') { tr = `translateX(${((1 - k) * 380).toFixed(1)}px)`; op = k; }
				const interieur = mode === 'lettres' ? <span style={{display: 'inline-flex', whiteSpace: 'pre', visibility: visible ? 'visible' : 'hidden'}}>{[...w.m].map((ch, j) => { const kl = avance(t, d + j * 0.035, 0.35, 'rebond'); return <span key={j} style={{display: 'inline-block', opacity: borne(kl * 2), transform: `translateY(${((1 - kl) * taille * 0.6).toFixed(1)}px) rotate(${((1 - kl) * 14).toFixed(1)}deg)`}}>{lettre(ch, c, plaque)}</span>; })}</span>
					: mode === 'coupe' ? <span style={{position: 'relative', display: 'inline-block', opacity: visible ? 1 : 0}}><span style={{display: 'inline-block', clipPath: k < 1 ? 'inset(-20% -20% 50% -20%)' : undefined, transform: `translateX(${((1 - k) * -taille * 1.4).toFixed(1)}px)`}}>{lettre(w.m, c, plaque)}</span>{k < 1 && <span aria-hidden data-decor="" style={{position: 'absolute', left: 0, top: 0, clipPath: 'inset(50% -20% -40% -20%)', transform: `translateX(${((1 - k) * taille * 1.4).toFixed(1)}px)`}}>{lettre(w.m, c, plaque)}</span>}</span>
					: <span style={{display: 'inline-block', transform: tr || undefined, opacity: visible ? op : 0}}>{lettre(w.m, c, plaque)}</span>;
				return <span key={i} style={{position: 'relative', display: 'inline-block', clipPath: clip}}>{interieur}</span>;
	};
	return (
		<div style={place}>
			{groupes.map((g, j) => (!g.plaque ? unMot(g.mots[0]) : (
				<span key={'g' + j} style={{position: 'relative', display: 'inline-flex', flexWrap: 'wrap', maxWidth: '100%', justifyContent: 'center', columnGap: T * 0.27, rowGap: T * 0.12, isolation: 'isolate', padding: `0 ${(taille * 0.06).toFixed(1)}px`}}>
					<PlaqueDerriere v={vol(accent, taille * 0.9, {biseau: taille * 0.07})} rayon={taille * 0.2} marge={[taille * 0.15, taille * 0.03]} penche={3} k={Math.min(1.06, avance(t, t0 + g.mots[0].i * pas, 0.42, 'rebond'))} />
					{g.mots.map(unMot)}
				</span>
			)))}
		</div>
	);
};

/** un mot en gros relief (lettres très épaisses), qui arrive en basculant puis se balance un peu */
export const Titre3D: React.FC<{texte: string; y: number; t0?: number; taille?: number; couleur?: string; profondeur?: number; cote?: string}> = ({texte, y, t0 = 0, taille = 150, couleur = ACCENT, profondeur = 14, cote}) => {
	const t = useT(), k = avance(t, t0, 0.7, 'rebond'), pose = borne((t - t0 - 0.5) / 0.8), ry = Math.sin((t - t0) * 1.25) * 7 * pose, rx = Math.sin((t - t0) * 0.9 + 1) * 4 * pose;
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', perspective: 1100, opacity: borne(k * 2)}}>
			<div style={{display: 'inline-block', lineHeight: 1, transform: `rotateX(${((1 - k) * 80 + rx).toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${(0.7 + 0.3 * k).toFixed(4)})`, transformOrigin: k < 1 ? '50% 100%' : '50% 50%'}}><Relief texte={texte} taille={taille} couleur={couleur} cote={cote && !/^#0{3,6}/.test(cote) ? cote : undefined} ep={Math.round(profondeur * 1.35)} biseau={taille * 0.065} ombre={Math.round(taille * 0.15)} /></div>
		</div>
	);
};

/** un nombre sculpté qui défile jusqu'à sa valeur, avec ce qu'on met devant et derrière (« 3 », « milliards ») */
export const Defile: React.FC<{de?: number; a: number; y: number; t0?: number; duree?: number; avant?: string; apres?: string; decimales?: number; taille?: number; couleur?: string; legende?: string; x?: number; fond?: boolean}> =
	({de = 0, a, y, t0 = 0, duree = 1.6, avant = '', apres = '', decimales = 0, taille = 190, couleur, legende, x = 540, fond = false}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'sortie'), v = mix(de, a, k), arrive = avance(t, t0, 0.4, 'rebond'), fini = avance(t, t0 + duree, 0.3, 'rebond');
	const c = couleur || (amb.clair && !fond ? (lch(amb.fond)[1] > 0.045 ? amb.encre : encreClaire(undefined, true)) : proches(amb.fond, ACCENT) ? amb.encre : ACCENT);   // sur un décor clair, la couleur sombre de la chaîne, en plus vif : elle se lit de loin
	const ecrit = estAnnee(a, avant, apres) && !decimales ? String(Math.round(v)) : v.toLocaleString('fr-FR', {minimumFractionDigits: decimales, maximumFractionDigits: decimales});
	return (
		<div style={{position: 'absolute', left: x - 520, width: 1040, top: y, textAlign: 'center', opacity: t >= t0 ? 1 : 0, transform: `scale(${((0.6 + 0.4 * arrive) * (1 + 0.1 * Math.sin(fini * Math.PI) + 0.008 * Math.sin(t * 2.3))).toFixed(4)}) rotate(${(Math.sin(fini * Math.PI) * -1.6).toFixed(2)}deg)`}}>
			<div style={{position: 'relative', display: 'inline-flex', alignItems: 'baseline', gap: taille * 0.12, lineHeight: 1, isolation: 'isolate', ...(fond ? {padding: `${(taille * 0.16).toFixed(0)}px ${(taille * 0.34).toFixed(0)}px`} : {})}}>
				{fond && <PlaqueDerriere v={vol(amb.clair ? '#ffffff' : ton(amb.fond, 0.2, 1.1), 190)} rayon={taille * 0.36} marge={[0, 0]} />}
				<NombreRelief texte={avant + ecrit} taille={taille} couleur={c} fixe={k >= 1} />
				{apres && <Relief texte={apres} taille={Math.round(taille * 0.42)} couleur={fond ? '#ffffff' : amb.encre} />}
			</div>
			{legende && <div style={{marginTop: taille * 0.12, opacity: avance(t, t0 + 0.5, 0.4)}}><Relief texte={legende} taille={Math.max(42, Math.round(taille * 0.26))} couleur={amb.encre} police={INTER} ep={3} ombre={6} /></div>}
		</div>
	);
};

// ───────────────────────────── les formes et leur transformation ─────────────────────────────
export type TypeForme = 'rond' | 'carre' | 'triangle' | 'etoile' | 'hexagone' | 'losange' | 'coeur' | 'goutte' | 'bulle' | 'eclair' | 'fleche' | 'croix';
const N = 120;
const poly = (n: number, r = 1, decal = -Math.PI / 2): [number, number][] => Array.from({length: n}, (_, i) => [Math.cos(decal + (i * 2 * Math.PI) / n) * r, Math.sin(decal + (i * 2 * Math.PI) / n) * r]);
const CONTOURS: Record<TypeForme, () => [number, number][]> = {
	rond: () => poly(N),
	carre: () => [[-0.86, -0.86], [0.86, -0.86], [0.86, 0.86], [-0.86, 0.86]],
	triangle: () => poly(3, 1.05).map(([x, y]) => [x, y + 0.18]),
	etoile: () => Array.from({length: 10}, (_, i) => { const r = i % 2 ? 0.45 : 1.05, a = -Math.PI / 2 + (i * Math.PI) / 5; return [Math.cos(a) * r, Math.sin(a) * r + 0.06]; }),
	hexagone: () => poly(6, 1, 0),
	losange: () => [[0, -1.05], [0.78, 0], [0, 1.05], [-0.78, 0]],
	coeur: () => Array.from({length: 160}, (_, i) => { const a = (i / 160) * 2 * Math.PI; return [(16 * Math.sin(a) ** 3) / 17, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + 0.05]; }),
	goutte: () => Array.from({length: 160}, (_, i) => { const a = (i / 160) * 2 * Math.PI; return [Math.sin(a) * 0.72 * Math.sin(a / 2) ** 1.2, -Math.cos(a) * 1.0 + 0.02]; }),
	bulle: () => Array.from({length: 160}, (_, i) => { const a = (i / 160) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.45 * 0.92, Math.sign(s) * Math.abs(s) ** 0.45 * 0.92]; }),
	eclair: () => [[0.12, -1.05], [-0.62, 0.12], [-0.06, 0.12], [-0.2, 1.05], [0.62, -0.18], [0.06, -0.18]],
	fleche: () => [[-0.95, -0.28], [0.15, -0.28], [0.15, -0.72], [0.98, 0], [0.15, 0.72], [0.15, 0.28], [-0.95, 0.28]],
	croix: () => [[-0.3, -0.95], [0.3, -0.95], [0.3, -0.3], [0.95, -0.3], [0.95, 0.3], [0.3, 0.3], [0.3, 0.95], [-0.3, 0.95], [-0.3, 0.3], [-0.95, 0.3], [-0.95, -0.3], [-0.3, -0.3]],
};
/** le contour d'une forme en N points, rangés par angle depuis le centre : deux formes se transforment alors l'une en l'autre point par point */
const cache = new Map<TypeForme, [number, number][]>();
export const pointsForme = (type: TypeForme): [number, number][] => {
	const c = cache.get(type); if (c) return c;
	const P = CONTOURS[type]();
	const out: [number, number][] = [];
	for (let i = 0; i < N; i++) {
		const a = -Math.PI / 2 + (i * 2 * Math.PI) / N, dx = Math.cos(a), dy = Math.sin(a);
		let best = Infinity;
		for (let j = 0; j < P.length; j++) {
			const [x1, y1] = P[j], [x2, y2] = P[(j + 1) % P.length], ex = x2 - x1, ey = y2 - y1, den = dx * ey - dy * ex;
			if (Math.abs(den) < 1e-9) continue;
			const s = (x1 * ey - y1 * ex) / den, u = (x1 * dy - y1 * dx) / den;
			if (s > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && s < best) best = s;
		}
		out.push(best === Infinity ? [0, 0] : [dx * best, dy * best]);
	}
	cache.set(type, out);
	return out;
};
const chemin = (P: [number, number][]) => 'M' + P.map(([x, y]) => `${x.toFixed(4)} ${y.toFixed(4)}`).join(' L') + ' Z';

export type Entree = 'pop' | 'trace' | 'pousse' | 'tombe' | 'aucune';
export type Boucle = 'aucune' | 'tourne' | 'pulse' | 'flotte' | 'balance';
const CENTRE: React.CSSProperties = {position: 'absolute', display: 'flex', alignItems: 'center', justifyContent: 'center'};
/** une forme épaisse. entree : pop (rebondit), trace (une corde fait son contour, puis elle se remplit), pousse (grandit depuis le bas),
 *  tombe (tombe et rebondit). boucle : ce qu'elle fait ensuite. contour = seulement la corde. */
export const Forme: React.FC<{type: TypeForme; x: number; y: number; taille?: number; couleur?: string; t0?: number; entree?: Entree; boucle?: Boucle; contour?: boolean; rotation?: number; ombre?: boolean; children?: React.ReactNode}> =
	({type, x, y, taille = 220, couleur = ACCENT, t0 = 0, entree = 'pop', boucle = 'aucune', contour = false, rotation = 0, children}) => {
	const t = useT(), d = chemin(pointsForme(type)), e = taille / 2.3, k = entree === 'aucune' ? 1 : avance(t, t0, entree === 'trace' ? 0.9 : 0.55, entree === 'trace' ? 'douce' : 'rebond'), apres = Math.max(0, t - t0 - 0.6), remplir = entree === 'trace' ? avance(t, t0 + 0.7, 0.35, 'rebond') : 1;
	let tr = '';
	if (entree === 'pop') tr += ` scale(${k.toFixed(4)})`;
	if (entree === 'pousse') tr += ` scaleY(${k.toFixed(4)})`;
	if (entree === 'tombe') tr = `translateY(${((1 - k) * -900).toFixed(1)}px)` + tr;
	if (boucle === 'pulse') tr += ` scale(${(1 + Math.sin(apres * 5) * 0.05).toFixed(4)})`;
	if (boucle === 'flotte') tr = `translateY(${(Math.sin(apres * 2) * 16).toFixed(1)}px)` + tr;
	const tour = rotation + (boucle === 'tourne' ? apres * 40 : 0) + (boucle === 'balance' ? Math.sin(apres * 2.4) * 8 : 0);
	return (
		<div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: t >= t0 ? 1 : 0, transform: tr || undefined, transformOrigin: entree === 'pousse' ? `0 ${taille / 2}px` : '0 0'}}>
			{(contour || (entree === 'trace' && k < 1)) && <TraitRelief traits={[d]} k={[k]} epaisseur={Math.max(12, taille * 0.075)} echelle={e} v={vol(couleur, taille * 0.5)} style={{rotate: `${tour}deg`}} />}
			{!contour && remplir > 0 && <FormeRelief d={d} echelle={e} v={vol(couleur, taille)} tourne={tour % 360} change={boucle === 'tourne' || (boucle === 'balance' && apres > 0)} style={{transform: `scale(${remplir.toFixed(4)})`}} />}
			{children && <div style={{...CENTRE, left: -taille / 2, top: -taille / 2, width: taille, height: taille, opacity: borne(remplir)}}>{children}</div>}
		</div>
	);
};

/** une forme épaisse qui se transforme en une autre, puis en une autre… : formes[i] est atteinte au temps temps[i]
 *  (le passage dure duree s ; la couleur suit si couleurs est donné) */
export const Morph: React.FC<{formes: TypeForme[]; temps: number[]; x: number; y: number; taille?: number; couleurs?: string[]; duree?: number; t0?: number; rotation?: boolean; children?: React.ReactNode}> =
	({formes, temps, x, y, taille = 360, couleurs, duree = 0.6, t0 = 0, rotation = true, children}) => {
	const t = useT();
	let i = 0;
	while (i < formes.length - 1 && t >= temps[i + 1] - duree) i++;
	const kk = i > 0 ? avance(t, temps[i] - duree, duree, 'douce') : 1, A = pointsForme(formes[Math.max(0, i - 1)]), B = pointsForme(formes[i]);
	const m = i === 0 || kk >= 1 ? B : A.map(([ax, ay], j) => [mix(ax, B[j][0], kk), mix(ay, B[j][1], kk)] as [number, number]), cs = couleurs || formes.map((_, j) => vive(j)), couleur = i === 0 ? cs[0] : melange(cs[i - 1], cs[i], kk);
	const pop = avance(t, t0, 0.5, 'rebond'), tour = rotation && i > 0 && kk < 1 ? (1 - Math.cos(kk * Math.PI)) * 0.5 * 120 - 120 : 0, bouge = kk < 1 && i > 0, vit = Math.sin((t - t0) * 1.7) * 3;
	return (
		<div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: t >= t0 ? 1 : 0, transform: `scale(${(pop * (1 + 0.08 * Math.sin(kk * Math.PI))).toFixed(4)}) rotate(${vit.toFixed(2)}deg)`}}>
			<FormeRelief d={chemin(m)} echelle={taille / 2.3} v={vol(couleur, taille)} tourne={tour} change={bouge} />
			{children && <div style={{...CENTRE, left: -taille / 2, top: -taille / 2, width: taille, height: taille}}>{children}</div>}
		</div>
	);
};
const hex = (c: string) => { const m = c.replace('#', ''); const v = m.length === 3 ? m.split('').map((x) => x + x).join('') : m.slice(0, 6); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)); };
/** le mélange de deux couleurs (#rrggbb) */
export const mixCouleur = (a: string, b: string, k: number) => { try { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], k))).join(',')})`; } catch { return k < 0.5 ? a : b; } };

// ───────────────────────────── les tracés, les flèches, les icônes ─────────────────────────────
/** une corde épaisse (le « d » d'un chemin SVG, en pixels de l'écran) qui se pose de t0 à t0 + duree ; pointille = un chapelet de billes qui
 *  avance le long du chemin ; fleche = une pointe au bout [x, y, angle] */
export const Trace: React.FC<{d: string; t0?: number; duree?: number; couleur?: string; epaisseur?: number; pointille?: boolean; fleche?: [number, number, number]}> =
	({d, t0 = 0, duree = 0.9, couleur, epaisseur = 12, pointille = false, fleche}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'douce'), c = couleur || amb.encre, e = Math.max(14, epaisseur * 1.35), v = vol(c, e * 5);
	if (t < t0) return null;
	const bout = fleche ? (() => { const [x, y, a] = fleche, r = (a * Math.PI) / 180, l = e * 2.1, P = (px: number, py: number) => `${(x + px * Math.cos(r) - py * Math.sin(r)).toFixed(1)} ${(y + px * Math.sin(r) + py * Math.cos(r)).toFixed(1)}`; return `M ${P(-l, -l * 0.8)} L ${P(0, 0)} L ${P(-l, l * 0.8)}`; })() : null;
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, pointerEvents: 'none'}}>
			{pointille ? <Chapelet d={d} k={k} r={e * 0.52} couleur={c} decale={k >= 1 ? t * 0.7 : 0} /> : <TraitRelief traits={[d]} k={[k]} epaisseur={e} v={v} />}
			{bout && k > 0.93 && <TraitRelief traits={[bout]} k={[1]} epaisseur={e} v={v} style={{transform: `scale(${avance(t, t0 + duree * 0.9, 0.25, 'rebond').toFixed(4)})`, transformOrigin: `${e * 2}px ${e * 2}px`}} />}
		</div>
	);
};
/** une flèche courbe qui se pose de « de » vers « vers » (courbure : 0 = droite, + ou − pour tourner d'un côté ou de l'autre) */
export const Fleche: React.FC<{de: [number, number]; vers: [number, number]; courbure?: number; t0?: number; duree?: number; couleur?: string; epaisseur?: number; pointille?: boolean}> =
	({de, vers, courbure = 0.3, t0 = 0, duree = 0.8, couleur, epaisseur = 12, pointille}) => {
	const [x1, y1] = de, [x2, y2] = vers, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
	const cx = mx - dy * courbure, cy = my + dx * courbure, angle = (Math.atan2(y2 - cy, x2 - cx) * 180) / Math.PI;
	return <Trace d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`} t0={t0} duree={duree} couleur={couleur} epaisseur={epaisseur} pointille={pointille} fleche={[x2, y2, angle]} />;
};
/** un jeton émaillé (un disque à deux étages) */
const Jeton: React.FC<{taille: number; couleur: string; style?: React.CSSProperties}> = ({taille, couleur, style}) => <div data-decor="" style={{position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, ...style}}><FormeRelief d={DISQUE} echelle={taille / 2} v={vol(ton(couleur, lch(couleur)[0] - 0.1, 1.05), taille)} /><FormeRelief d={DISQUE} echelle={taille * 0.41} v={vol(couleur, taille * 0.5, {ombre: 0, ep: 4})} /></div>;

/** les icônes au trait (dessinées dans un carré de 24) : chacune se dessine trait après trait */
export const ICONES: Record<string, string[]> = {
	coche: ['M5 12.5l4.5 4.5L19 7.5'], croix: ['M6 6l12 12', 'M18 6L6 18'], fleche: ['M4 12h16', 'M14 6l6 6-6 6'],
	coeur: ['M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'], eclair: ['M13 2L4 14h7l-1 8 9-12h-7l1-8z'],
	horloge: ['M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18', 'M12 7v5l3.5 2'], maison: ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
	etoile: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'], loupe: ['M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13', 'M15.5 15.5L21 21'],
	ampoule: ['M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z', 'M9.5 18.5h5', 'M10.5 21h3'],
	cible: ['M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18', 'M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10', 'M12 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2'],
	globe: ['M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18', 'M3 12h18', 'M12 3c3 3.2 3 14.8 0 18', 'M12 3c-3 3.2-3 14.8 0 18'],
	cadenas: ['M6 11h12v10H6z', 'M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11', 'M12 15v2.5'], euro: ['M17 6.5A7 7 0 1 0 17 17.5', 'M4 10h9', 'M4 14h9'],
	graphe: ['M4 4v16h16', 'M7 15l4-4 3 3 5-6'], oeil: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6'],
	cloche: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4z', 'M10 21h4'], fusee: ['M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2z', 'M9 15l-3 3 1-4', 'M15 15l3 3-1-4', 'M12 7.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 1 1 0-3'],
	feuille: ['M5 19C5 10 10 5 20 4c-1 10-6 15-15 15z', 'M5 19l8-8'], goutte: ['M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z'],
	soleil: ['M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8', 'M12 2v2', 'M12 20v2', 'M2 12h2', 'M20 12h2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
	lune: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'], nuage: ['M7 18h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6-1.5A4.5 4.5 0 0 0 7 18z'],
	personne: ['M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8', 'M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'],
	groupe: ['M9 5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7', 'M2 20c0-3.6 3-6 7-6s7 2.4 7 6', 'M16 5.5a3 3 0 1 1 0 6', 'M18 14c2.4.6 4 2.6 4 5.5'],
	telephone: ['M7 2h10v20H7z', 'M11 18h2'], message: ['M4 5h16v11H9l-5 4z'], avion: ['M3 11l18-8-7 18-3-7z', 'M11 14L21 3'],
	livre: ['M4 5a2 2 0 0 1 2-2h6v17H6a2 2 0 0 0-2 2z', 'M20 5a2 2 0 0 0-2-2h-6v17h6a2 2 0 0 1 2 2z'], calendrier: ['M4 6h16v15H4z', 'M4 10h16', 'M8 3v5', 'M16 3v5'],
	panier: ['M3 8h18l-2 12H5z', 'M8 8l4-5 4 5'], camion: ['M2 6h11v10H2z', 'M13 10h5l3 3v3h-8z', 'M6 16a2 2 0 1 0 0 4a2 2 0 1 0 0-4', 'M17 16a2 2 0 1 0 0 4a2 2 0 1 0 0-4'],
	feu: ['M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 1.5 1 2 2.5 2 4 1-1.5 1-5 1-8z'], alerte: ['M12 3L2 20h20z', 'M12 9v5', 'M12 17v.5'],
	question: ['M9 9a3 3 0 1 1 4 2.8c-.7.3-1 1-1 1.7V15', 'M12 18.5v.5'], musique: ['M9 18V5l11-2v13', 'M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0', 'M20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0'],
	cerveau: ['M12 5a3 3 0 0 0-5.5-1.5A3 3 0 0 0 4 8a3 3 0 0 0 0 5a3 3 0 0 0 3 4 3 3 0 0 0 5 1z', 'M12 5a3 3 0 0 1 5.5-1.5A3 3 0 0 1 20 8a3 3 0 0 1 0 5a3 3 0 0 1-3 4 3 3 0 0 1-5 1z', 'M12 5v13'],
	atome: ['M12 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2', 'M12 3c2.2 0 4 4 4 9s-1.8 9-4 9-4-4-4-9 1.8-9 4-9z', 'M4.2 7.5c1.1-1.9 5.4-1.4 9.8 1.1s6.9 6 5.8 7.9-5.4 1.4-9.8-1.1-6.9-6-5.8-7.9z'],
	cadeau: ['M4 10h16v11H4z', 'M3 7h18v3H3z', 'M12 7v14', 'M12 7c-1-3-5-4-5-1.5S10 7 12 7c2 0 5-1 5-1.5S13 4 12 7z'],
	carte: ['M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z', 'M9 4v14', 'M15 6v14'], epingle: ['M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z', 'M12 6.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5'],
	tasse: ['M4 8h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', 'M16 10h2a2.5 2.5 0 0 1 0 5h-2', 'M8 3v2', 'M12 3v2'],
	pomme: ['M12 7c-3-2-8-1-8 5s4 9 6 9c1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 6-3 6-9s-5-7-8-5z', 'M12 7c0-2 1-4 3-4'],
};
/** une icône en émail qui se dessine trait après trait (nom : une clé de ICONES), sur un jeton de couleur si rond est donné */
export const IconeTrait: React.FC<{nom: string; x: number; y: number; taille?: number; couleur?: string; t0?: number; duree?: number; rond?: string; epaisseur?: number}> =
	({nom, x, y, taille = 220, couleur, t0 = 0, duree = 0.9, rond, epaisseur = 1.9}) => {
	const t = useT(), amb = useAmbiance(), traits = choisi('IconeTrait', ICONES, nom, 'question'), c = couleur || (rond ? encreSur(rond) : amb.encre), pop = rond ? avance(t, t0, 0.5, 'rebond') : 1, debut = t0 + (rond ? 0.2 : 0), e = rond ? taille / 36 : taille / 24;
	const K = traits.map((_, i) => avance(t, debut + (i * duree) / traits.length * 0.8, duree / Math.max(1, traits.length * 0.7), 'douce'));
	return (
		<div style={{position: 'absolute', left: x - taille / 2, top: y - taille / 2, width: taille, height: taille, opacity: t >= t0 ? 1 : 0, transform: `rotate(${(Math.sin((t - t0) * 1.6) * 3).toFixed(2)}deg) scale(${(pop * (1 + 0.025 * Math.sin((t - t0) * 2.4))).toFixed(4)})`}}>
			{rond && <Jeton taille={taille} couleur={rond} />}
			<div style={{position: 'absolute', left: taille / 2 - 12 * e, top: taille / 2 - 12 * e - (rond ? taille * 0.012 : 0)}}><TraitRelief traits={traits} k={K} epaisseur={epaisseur * e * 1.18} echelle={e} v={vol(c, taille * 0.42, {ombre: Math.round(taille * 0.035)})} /></div>
		</div>
	);
};

/** un objet en 3D qui saute sur son jeton (sans `couleur`, le jeton prend celle qui le fait ressortir ; anneau = le jeton ; faux : l'objet tout seul) */
export const Pastille: React.FC<{e: string; x: number; y: number; taille?: number; couleur?: string; t0?: number; anneau?: boolean; boucle?: Boucle}> =
	({e, x, y, taille = 220, couleur, t0 = 0, anneau = true, boucle = 'flotte'}) => {
	const t = useT(), k = avance(t, t0, 0.55, 'rebond'), o = avance(t, t0 + 0.12, 0.6, 'rebond'), apres = Math.max(0, t - t0 - 0.5), cadre = useCadre(e);
	const dy = boucle === 'flotte' ? Math.sin(apres * 2.2) * 10 : 0, rot = boucle === 'balance' ? Math.sin(apres * 2.6) * 7 : 0, sc = boucle === 'pulse' ? 1 + Math.sin(apres * 5) * 0.04 : 1, T = taille * (anneau ? 0.8 : 1), L = lch(cadre.c), c = couleur || (L[1] < 0.035 ? vive(Math.round(x + y)) : ton(cadre.c, L[0] > 0.74 ? 0.42 : 0.93, L[0] > 0.74 ? 0.9 : 0.42, L[0] > 0.74 ? 180 : 0));
	return (
		<div style={{position: 'absolute', left: x - taille / 2, top: y - taille / 2, width: taille, height: taille, opacity: t >= t0 ? 1 : 0, transform: `scale(${(k * sc).toFixed(4)})`}}>
			{anneau && <Jeton taille={taille} couleur={c} />}
			{anneau && <div style={{position: 'absolute', left: taille * 0.2, top: taille * 0.62, width: taille * 0.66, height: taille * 0.22, borderRadius: '50%', background: 'radial-gradient(50% 50% at 50% 50%, rgba(10,5,24,.42), rgba(10,5,24,0))'}} />}
			<Emo e={e} taille={T} style={{position: 'absolute', left: (taille - T) / 2, top: (taille - T) / 2 - taille * 0.05 + dy, transform: `translateY(${((1 - o) * -taille * 0.5).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`}} />
		</div>
	);
};

/** une légende pointée : une épingle sur la chose montrée, une corde qui part d'elle et l'étiquette épaisse au bout */
export const Pointe: React.FC<{point: [number, number]; vers: [number, number]; texte: string; t0?: number; couleur?: string; taille?: number}> = ({point, vers, texte, t0 = 0, couleur = ACCENT, taille = 40}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, 0.4, 'rebond'), l = avance(t, t0 + 0.15, 0.4, 'douce'), e = avance(t, t0 + 0.45, 0.4, 'rebond'), [px, py] = point, [ax, vy] = vers, gauche = ax < px, large = [...texte].length * taille * 0.56 + taille * 1.2, vx = gauche ? Math.max(ax, 40 + large) : Math.min(ax, 1040 - large);   // une étiquette longue ne sort jamais de l'écran
	if (t < t0) return null;
	return (
		<>
			{l > 0 && <TraitRelief traits={[`M ${px} ${py} L ${vx} ${vy}`]} k={[l]} epaisseur={11} v={vol(couleur, 60)} />}
			<div style={{position: 'absolute', left: px, top: py, transform: `scale(${(k * (1 + 0.09 * Math.sin((t - t0) * 4.2))).toFixed(4)})`}}><Bille r={22} couleur={couleur} /></div>
			<div style={{position: 'absolute', top: vy - taille * 0.85, ...(gauche ? {right: 1080 - vx} : {left: vx}), transform: `scale(${e.toFixed(4)})`, transformOrigin: gauche ? 'right center' : 'left center', isolation: 'isolate', color: amb.sur, fontFamily: INTER, fontWeight: 800, fontSize: taille, padding: `${taille * 0.35}px ${taille * 0.6}px`, whiteSpace: 'nowrap'}}><PlaqueDerriere v={vol(amb.plaque, 110)} rayon={taille * 0.45} marge={[0, 0]} />{texte}</div>
		</>
	);
};

// ───────────────────────────── les données ─────────────────────────────
/** une plaque fixe de l x h, du vrai relief (un panneau, le dos d'une carte) */
const Dalle: React.FC<{l: number; h: number; r?: number; v: Volume; style?: React.CSSProperties}> = ({l, h, r = 40, v, style}) => <div data-decor="" style={{position: 'absolute', left: l / 2, top: h / 2, width: 0, height: 0, ...style}}><FormeRelief d={`M${-l / 2 + r} ${-h / 2}H${l / 2 - r}A${r} ${r} 0 0 1 ${l / 2} ${-h / 2 + r}V${h / 2 - r}A${r} ${r} 0 0 1 ${l / 2 - r} ${h / 2}H${-l / 2 + r}A${r} ${r} 0 0 1 ${-l / 2} ${h / 2 - r}V${-h / 2 + r}A${r} ${r} 0 0 1 ${-l / 2 + r} ${-h / 2}Z`} v={v} /></div>;
const etiq = (amb: Ambiance, taille: number): React.CSSProperties => ({fontFamily: INTER, fontWeight: 800, fontSize: taille, color: amb.encre, lineHeight: 1.12});
/** des barres en volume qui poussent l'une après l'autre (valeurs : [nom, valeur, couleur?]) ; la valeur monte avec elles */
export const Histogramme: React.FC<{valeurs: [string, number, string?][]; y: number; hauteur?: number; t0?: number; pas?: number; apres?: string; horizontal?: boolean; max?: number}> =
	({valeurs, y, hauteur = 620, t0 = 0, pas = 0.25, apres = '', horizontal = false, max}) => {
	const t = useT(), amb = useAmbiance(), M = max || Math.max(...valeurs.map((v) => v[1])), dec = (v: number) => (v % 1 ? 1 : 0), sel = (c: string) => (amb.clair ? amb.encre : c);
	if (horizontal) return (
		<div style={{position: 'absolute', left: 80, width: 920, top: y, display: 'flex', flexDirection: 'column', gap: 30}}>
			{valeurs.map(([nom, v, c], i) => { const k = avance(t, t0 + i * pas, 0.9, 'sortie'), L = Math.max(80, (v / M) * 690 * k), cc = c || vive(i); return (
				<div key={i} style={{opacity: t >= t0 + i * pas ? 1 : 0}}>
					<div style={{...etiq(amb, 40), marginBottom: 12}}>{nom}</div>
					<div style={{display: 'flex', alignItems: 'center', gap: 26}}>
						<Piece nom="tube" l={L} h={76} e={0.95} teintes={[cc]} />
						<NombreRelief texte={(v * k).toLocaleString('fr-FR', {maximumFractionDigits: dec(v)}) + apres} taille={62} couleur={sel(cc)} fixe />
					</div>
				</div>); })}
		</div>
	);
	const l = Math.min(210, 900 / valeurs.length - 26);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: hauteur}}>
			<Dalle l={960} h={26} r={13} v={vol(amb.mur, 90)} style={{left: 540, top: hauteur - 92}} />
			<div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 26}}>
				{valeurs.map(([nom, v, c], i) => { const k = avance(t, t0 + i * pas, 0.9, 'sortie'), h = Math.max(l * 0.36, (v / M) * (hauteur - 234) * k), cc = c || vive(i); return (
					<div key={i} style={{width: l, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: t >= t0 + i * pas ? 1 : 0}}>
						<div style={{marginBottom: 58}}><NombreRelief texte={(v * k).toLocaleString('fr-FR', {maximumFractionDigits: dec(v)}) + apres} taille={Math.min(70, l * 0.44)} couleur={sel(cc)} fixe /></div>
						<Piece nom="bloc" l={l} h={h} e={0.5} teintes={[cc]} />
						<div style={{...etiq(amb, Math.min(36, l * 0.22)), marginTop: 30, textAlign: 'center', height: 74}}>{nom}</div>
					</div>); })}
			</div>
		</div>
	);
};

/** une corde qui trace la courbe de gauche à droite, une bille à sa tête, sur un panneau quadrillé ; etiquettes = sous l'axe */
export const Courbe: React.FC<{valeurs: number[]; y: number; hauteur?: number; t0?: number; duree?: number; couleur?: string; etiquettes?: string[]; remplir?: boolean; derniere?: string}> =
	({valeurs, y, hauteur = 560, t0 = 0, duree = 1.8, couleur, etiquettes, remplir = true, derniere}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'douce'), W = 840, X = 120, mn = Math.min(...valeurs), mx = Math.max(...valeurs), H = hauteur - 130, papier = amb.clair ? '#ffffff' : ton(amb.fond, 0.95, 0.25), c = couleur ? ton(couleur, Math.min(0.72, lch(couleur)[0]), 1.15) : lch(ACCENT)[0] > 0.72 ? encreClaire(undefined, true) : ACCENT;
	const pts = valeurs.map((v, i) => [X + (i / (valeurs.length - 1)) * W, y + 50 + H - ((v - mn) / (mx - mn || 1)) * H] as [number, number]);
	let d = `M ${pts[0][0]} ${pts[0][1]}`;
	for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += ` C ${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`; }
	const [xk, yk] = pointSur(d, k), dit = avance(t, t0 + duree, 0.4, 'rebond');
	return (
		<div style={{position: 'absolute', inset: 0, opacity: t >= t0 ? 1 : 0}}>
			<div style={{position: 'absolute', left: 50, top: y - 20}}><Dalle l={980} h={hauteur + 40} r={36} v={vol(papier, 210, {matiere: 'mat'})} /></div>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<defs><clipPath id="jusquA"><rect x={0} y={0} width={xk} height={1920} /></clipPath></defs>
				{Array.from({length: 13}, (_, i) => <line key={'v' + i} x1={X + (W * i) / 12} x2={X + (W * i) / 12} y1={y + 20} y2={y + 50 + H} stroke={melange(papier, c, 0.16)} strokeWidth={2} />)}
				{[0, 1, 2, 3, 4].map((i) => <line key={i} x1={X} x2={X + W} y1={y + 50 + (H * i) / 4} y2={y + 50 + (H * i) / 4} stroke={melange(papier, c, i === 4 ? 0.6 : 0.24)} strokeWidth={i === 4 ? 5 : 2} />)}
				{remplir && <path d={`${d} L ${X + W} ${y + 50 + H} L ${X} ${y + 50 + H} Z`} fill={melange(papier, c, 0.3)} clipPath="url(#jusquA)" />}
			</svg>
			<TraitRelief traits={[d]} k={[k]} epaisseur={20} v={vol(c, 120)} tete={false} />
			<div style={{position: 'absolute', left: xk, top: yk, transform: `scale(${(1 + 0.08 * Math.sin(t * 4)).toFixed(3)})`}}><Bille r={30} couleur={couleur || ACCENT} /></div>
			{derniere && dit > 0 && <div style={{position: 'absolute', right: Math.max(50, 1080 - xk - 120), top: yk - 152, transform: `scale(${dit.toFixed(4)})`, transformOrigin: '80% 100%', isolation: 'isolate', padding: '4px 26px'}}><PlaqueDerriere v={vol(ACCENT, 90)} rayon={20} marge={[0, 0]} /><Relief texte={derniere} taille={72} couleur={SUR_ACCENT} matiere="mat" ep={3} ombre={2} /></div>}
			{etiquettes && etiquettes.map((e, i) => <div key={i} style={{position: 'absolute', left: X + (W * i) / Math.max(1, etiquettes.length - 1) - 90, width: 180, top: y + 66 + H, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 32, color: '#1c1836'}}>{e}</div>)}
		</div>
	);
};

const arcDe = (r: number, a0: number, a1: number, r2 = 0) => { const P = (a: number, q: number) => `${(q * Math.cos(a - Math.PI / 2)).toFixed(2)} ${(q * Math.sin(a - Math.PI / 2)).toFixed(2)}`, g = a1 - a0 > Math.PI ? 1 : 0; return r2 ? `M ${P(a0, r)} A ${r} ${r} 0 ${g} 1 ${P(a1, r)} L ${P(a1, r2)} A ${r2} ${r2} 0 ${g} 0 ${P(a0, r2)} Z` : `M 0 0 L ${P(a0, r)} A ${r} ${r} 0 ${g} 1 ${P(a1, r)} Z`; };
/** un camembert en parts épaisses, légèrement écartées, qui tombent en place l'une après l'autre (donut = percé au milieu) */
export const Camembert: React.FC<{parts: [string, number, string?][]; x?: number; y: number; r?: number; t0?: number; duree?: number; donut?: boolean; centre?: string}> =
	({parts, x = 540, y, r = 300, t0 = 0, duree = 1.4, donut = true, centre}) => {
	const t = useT(), amb = useAmbiance(), total = parts.reduce((s, p) => s + p[1], 0); let cumul = 0;
	return (
		<div style={{position: 'absolute', inset: 0, opacity: t >= t0 ? 1 : 0}}>
			{parts.map(([nom, v, c], i) => {
				const a0 = (cumul / total) * 2 * Math.PI, a1 = ((cumul + v) / total) * 2 * Math.PI, mid = (a0 + a1) / 2 - Math.PI / 2, d0 = t0 + duree * 0.85 * (cumul / total), k = avance(t, d0, 0.5, 'rebond'), e = avance(t, d0 + 0.25, 0.4, 'rebond'), cc = c || vive(i), loin = 9 + (1 - k) * 90; cumul += v;
				return (
					<React.Fragment key={i}>
						<div style={{position: 'absolute', left: x + Math.cos(mid) * loin, top: y + Math.sin(mid) * loin, opacity: borne(k * 3), transform: `scale(${(0.7 + 0.3 * k).toFixed(4)})`}}><FormeRelief d={arcDe(r, a0, Math.min(a1, a0 + 2 * Math.PI - 0.001), donut ? r * 0.52 : 0)} v={vol(cc, r * 0.7)} /></div>
						<div style={{position: 'absolute', left: x + Math.cos(mid) * (r + 96) - 150, width: 300, top: y + Math.sin(mid) * (r + 78) - 44, textAlign: 'center', transform: `scale(${e.toFixed(4)})`}}><div style={etiq(amb, 36)}>{nom}</div><NombreRelief texte={`${Math.round((v / total) * 100)} %`} taille={56} couleur={amb.clair ? amb.encre : cc} fixe /></div>
					</React.Fragment>
				);
			})}
			{centre && donut && <div style={{position: 'absolute', left: x, top: y, transform: `scale(${avance(t, t0 + duree * 0.6, 0.4, 'rebond').toFixed(4)})`}}><FormeRelief d={DISQUE} echelle={r * 0.44} v={vol(amb.clair ? '#ffffff' : amb.mur, r * 0.6)} /></div>}
			{centre && <div style={{position: 'absolute', left: x - r, width: 2 * r, top: y - r * 0.2, textAlign: 'center', whiteSpace: 'nowrap', lineHeight: 1, transform: `scale(${avance(t, t0 + duree * 0.7, 0.4, 'rebond').toFixed(4)})`}}><Relief texte={centre} taille={Math.round(Math.min(r * 0.36, (r * 1.18) / Math.max(3, [...centre].length)))} couleur={amb.encre} /></div>}
		</div>
	);
};

/** une jauge ronde : une gorge creusée, un tube de couleur qui la remplit jusqu'à valeur (0 à 1), une bille à sa tête ; au centre : le texte */
export const Anneau: React.FC<{valeur: number; x?: number; y: number; r?: number; t0?: number; duree?: number; couleur?: string; texte?: string; legende?: string}> =
	({valeur, x = 540, y, r = 240, t0 = 0, duree = 1.4, couleur = ACCENT, texte, legende}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'douce'), p = avance(t, t0, 0.45, 'rebond'), ep = Math.max(34, r * 0.19), a = Math.max(0.002, Math.min(0.9999, valeur * k)) * 2 * Math.PI, P = (q: number) => `${(r * Math.cos(q - Math.PI / 2)).toFixed(2)} ${(r * Math.sin(q - Math.PI / 2)).toFixed(2)}`, plein = Math.min(0.9999, valeur) * 2 * Math.PI, moitie = plein / 2;
	const arc = `M ${P(0)} A ${r} ${r} 0 0 1 ${P(moitie)} A ${r} ${r} 0 0 1 ${P(plein)}`, creux = ton(amb.fond, amb.clair ? 0.82 : 0.2, 1.1), dit = texte ?? `${Math.round(valeur * 100 * k)} %`, M = /\p{Extended_Pictographic}/u.test(dit), seul = M && !!fichierEmo(dit.trim());
	return (
		<div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, transform: `scale(${(p * (1 + 0.05 * Math.sin(Math.PI * borne((t - t0 - duree) / 0.35)))).toFixed(4)})`, opacity: t >= t0 ? 1 : 0}}>
			<FormeRelief d={DISQUE} echelle={r + ep * 0.92} v={vol(amb.clair ? '#ffffff' : amb.mur, 260)} />
			<svg width={2 * r + 200} height={2 * r + 200} viewBox={`${-r - 100} ${-r - 100} ${2 * r + 200} ${2 * r + 200}`} style={{position: 'absolute', left: -r - 100, top: -r - 100}}><circle r={r} fill="none" stroke={creux} strokeWidth={ep * 1.14} /><circle r={r + ep * 0.5} fill="none" stroke="rgba(10,5,24,.28)" strokeWidth={ep * 0.14} /><circle r={r - ep * 0.5} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth={ep * 0.1} /></svg>
			{k > 0 && <TraitRelief traits={[arc]} k={[k]} epaisseur={ep * 0.84} v={vol(couleur, ep * 3.2, {ombre: 6})} tete={false} />}
			<div style={{position: 'absolute', left: r * Math.cos(a - Math.PI / 2), top: r * Math.sin(a - Math.PI / 2)}}><Bille r={ep * 0.5} couleur="#ffffff" /></div>
			<div style={{...CENTRE, left: -r, top: -r, width: 2 * r, height: 2 * r, flexDirection: 'column', gap: 12}}>
				{!dit.trim() ? null : seul ? <Emo e={dit.trim()} taille={r * 1.16} style={{transform: `rotate(${(Math.sin(t * 1.9) * 4).toFixed(2)}deg)`}} /> : M ? <div style={{display: 'flex', alignItems: 'center', gap: 6}}>{dit.split(/\s+/).map((m, i) => (/\p{Extended_Pictographic}/u.test(m) ? <Emo key={i} e={m} taille={r * 0.5} /> : <Relief key={i} texte={m} taille={Math.round(r * 0.3)} couleur={amb.encre} />))}</div>
					: <NombreRelief texte={dit} taille={Math.round(Math.min(r * 0.58, (r * 2.6) / Math.max(4, [...dit].length)))} couleur={amb.encre} fixe={k >= 1 || !!texte} />}
				{legende && <div style={{...etiq(amb, 40), color: amb.doux, maxWidth: r * 1.5, textAlign: 'center'}}>{legende}</div>}
			</div>
		</div>
	);
};

const PERSONNE = 'M0 -0.98A.37 .37 0 1 1 0 -.24A.37 .37 0 1 1 0 -.98ZM-.66 .96V.5A.54 .54 0 0 1 -.12 -.06H.12A.54 .54 0 0 1 .66 .5V.96Z';
/** une grille d'objets (ou d'icônes) dont les premiers prennent leurs couleurs : montrer une proportion sans pourcentage */
export const Pictos: React.FC<{total: number; actifs: number; y: number; colonnes?: number; e?: string; icone?: string; couleur?: string; t0?: number; pas?: number; taille?: number}> =
	({total, actifs, y, colonnes = 5, e, icone = 'personne', couleur = ACCENT, t0 = 0, pas = 0.05, taille = 150}) => {
	if (!e && !ICONES[icone]) signaler('Pictos', icone, 'personne');
	const t = useT(), amb = useAmbiance(), ecart = taille * 1.15, x0 = 540 - ((colonnes - 1) * ecart) / 2, eteint = ton(amb.fond, amb.clair ? 0.78 : 0.46, 0.7), u = taille / 24;
	return (
		<>
			{Array.from({length: total}, (_, i) => {
				const cx = x0 + (i % colonnes) * ecart, cy = y + Math.floor(i / colonnes) * ecart, k = avance(t, t0 + i * pas, 0.4, 'rebond'), d = t0 + total * pas + 0.3 + i * 0.12, allume = i < actifs && t >= d, kk = avance(t, d, 0.3, 'rebond');
				return (
					<div key={i} style={{position: 'absolute', left: cx - taille / 2, top: cy - taille / 2, width: taille, height: taille, transform: `scale(${(k * (allume ? 1 + 0.15 * Math.sin(kk * Math.PI) : 1)).toFixed(4)})`, opacity: t >= t0 + i * pas ? 1 : 0}}>
						{e ? <Emo e={e} taille={taille} style={{filter: allume ? undefined : 'grayscale(1) brightness(.62) contrast(.7)'}} />
							: !ICONES[icone] || icone === 'personne' ? <div style={{position: 'absolute', left: taille / 2, top: taille / 2}}><FormeRelief d={PERSONNE} echelle={taille * 0.45} v={vol(allume ? couleur : eteint, taille)} /></div>
							: <TraitRelief traits={ICONES[icone] || ICONES.personne} k={(ICONES[icone] || ICONES.personne).map(() => 1)} epaisseur={u * 2.7} echelle={u} v={vol(allume ? couleur : eteint, taille * 0.5)} />}
					</div>
				);
			})}
		</>
	);
};

/** une frise : une corde se pose, chaque étape y plante son jeton à son temps (etapes = [temps, date, texte]) ; verticale par défaut */
export const Frise: React.FC<{etapes: [number, string, string][]; y: number; verticale?: boolean; couleur?: string; hauteur?: number}> = ({etapes, y, verticale = true, couleur = ACCENT, hauteur = 840}) => {
	const amb = useAmbiance(), ecrit = amb.clair ? amb.encre : couleur, t = useT(), t1 = etapes[0]?.[0] ?? 0, fin = etapes[etapes.length - 1]?.[0] ?? 0, k = avance(t, t1, Math.max(0.6, fin - t1 + 0.4), 'lin'), ici = etapes.filter((e) => t >= e[0]).length - 1, n = Math.max(1, etapes.length - 1);
	// les dates tiennent entre le bord gauche (50 px) et le trait : « 0 min » le touchait presque, « 10 juillet » en sortait
	const corps = Math.round(Math.min(64, 290 / Math.max(1, ...etapes.map((e) => e[1].length))));
	const jeton = (e: number, i: number, te: number) => <div style={{position: 'absolute', width: 0, height: 0, transform: `scale(${(e * (1 + (i === ici ? 0.12 * Math.max(0, Math.sin((t - te) * 5)) : 0))).toFixed(3)})`}}><FormeRelief d={DISQUE} echelle={34} v={vol(couleur, 110)} /><FormeRelief d={DISQUE} echelle={17} v={vol('#ffffff', 50, {ombre: 2})} /></div>;
	if (!verticale) return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: 400}}>
			<TraitRelief traits={['M 90 150 L 990 150']} k={[k]} epaisseur={16} v={vol(couleur, 90)} tete={false} />
			{etapes.map(([te, date, texte], i) => { const x = 90 + (900 * i) / n, e = avance(t, te, 0.45, 'rebond'), bord = i === 0 ? 30 : i === n ? -30 : 0; return (
				<div key={i} style={{position: 'absolute', left: x, top: 0, opacity: t >= te ? 1 : 0}}>
					<div style={{position: 'absolute', left: -120 + bord, width: 240, top: 6, textAlign: 'center', lineHeight: 1, transform: `translateY(${((1 - e) * 30).toFixed(1)}px)`}}><Relief texte={date} taille={58} couleur={ecrit} /></div>
					<div style={{position: 'absolute', left: 0, top: 150}}>{jeton(e, i, te)}</div>
					<div style={{...etiq(amb, 32), position: 'absolute', left: -120 + bord, width: 240, top: 206, textAlign: 'center', transform: `scale(${e.toFixed(4)})`}}>{texte}</div>
				</div>); })}
		</div>
	);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: hauteur}}>
			<TraitRelief traits={[`M 262 0 L 262 ${hauteur}`]} k={[k]} epaisseur={18} v={vol(couleur, 90)} tete={false} />
			{etapes.map(([te, date, texte], i) => { const yy = (hauteur * i) / n, e = avance(t, te, 0.45, 'rebond'); return (
				<div key={i} style={{position: 'absolute', left: 0, right: 0, top: yy, height: 0, opacity: t >= te ? 1 : 0}}>
					<div style={{position: 'absolute', left: 0, width: 214, top: -0.62 * corps, textAlign: 'right', lineHeight: 1, whiteSpace: 'nowrap', transform: `translateX(${((1 - e) * -40).toFixed(1)}px)`}}><Relief texte={date} taille={corps} couleur={ecrit} /></div>
					<div style={{position: 'absolute', left: 262, top: 0}}>{jeton(e, i, te)}</div>
					<div style={{...etiq(amb, 50), position: 'absolute', left: 340, maxWidth: 640, top: 0, translate: '0 -50%', color: amb.sur, isolation: 'isolate', padding: '20px 32px', transform: `translateX(${((1 - e) * 60).toFixed(1)}px) scale(${(0.8 + 0.2 * e).toFixed(4)})`, transformOrigin: 'left center'}}><PlaqueDerriere v={vol(i <= ici ? amb.plaque : ton(amb.plaque, 0.8, 1), 150)} rayon={24} marge={[0, 0]} />{texte}</div>
				</div>); })}
		</div>
	);
};

/** des objets à l'échelle les uns des autres (items : [emoji, taille relative, nom]), debout sur une même tablette, du plus petit au plus grand */
export const Echelle: React.FC<{items: [string, number, string][]; y: number; t0?: number; pas?: number; hauteurMax?: number}> = ({items, y, t0 = 0, pas = 0.5, hauteurMax = 600}) => {
	const t = useT(), amb = useAmbiance(), M = Math.max(...items.map((i) => i[1])), H = items.map((i) => Math.max(56, (i[1] / M) * hauteurMax)), L = H.map((h) => Math.max(170, h * 0.92)), somme = L.reduce((a, b) => a + b, 0), q = Math.min(1, 980 / somme), ecart = Math.min(40, (980 - somme * q) / Math.max(1, items.length - 1)); let x = 540 - (somme * q + ecart * (items.length - 1)) / 2;
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: hauteurMax + 120}}>
			<Dalle l={1000} h={30} r={15} v={vol(amb.mur, 100)} style={{left: 540, top: hauteurMax + 12}} />
			{items.map(([e, , nom], i) => { const k = avance(t, t0 + i * pas, 0.7, 'rebond'), l = L[i] * q, cx = x + l / 2; x += l + ecart; return (
				<div key={i} style={{position: 'absolute', left: cx, top: hauteurMax, opacity: t >= t0 + i * pas ? 1 : 0}}>
					<div style={{transform: `scale(${k.toFixed(4)})`}}><Debout e={e} h={H[i] * q} l={l} ombre={0.5} /></div>
					<div style={{...etiq(amb, 36), position: 'absolute', left: -140, width: 280, top: 44, textAlign: 'center'}}>{nom}</div>
				</div>); })}
		</div>
	);
};

/** une liste d'objets et de textes sur des plaques épaisses, qui tombent une ligne à la fois (items : [temps, emoji ou icône, texte]) */
export const ListeIcones: React.FC<{items: [number, string, string][]; y: number; taille?: number}> = ({items, y, taille = 52}) => {
	const t = useT(), amb = useAmbiance(), T = taille * 1.9;
	return (
		<div style={{position: 'absolute', left: 80, right: 80, top: y, display: 'flex', flexDirection: 'column', gap: taille * 0.62}}>
			{items.map(([te, ic, texte], i) => { const k = avance(t, te, 0.5, 'rebond'); return (
				<div key={i} style={{position: 'relative', isolation: 'isolate', display: 'flex', alignItems: 'center', gap: 34, padding: `${taille * 0.3}px 40px ${taille * 0.3}px 30px`, minHeight: T, opacity: t >= te ? 1 : 0, transform: `translateX(${((1 - k) * -140).toFixed(1)}px) rotate(${((1 - k) * -3).toFixed(2)}deg)`}}>
					<PlaqueDerriere v={vol(amb.plaque, 170)} rayon={30} marge={[0, 0]} />
					<div style={{position: 'relative', width: T, height: T, flex: 'none', transform: `scale(${k.toFixed(4)})`}}><Jeton taille={T} couleur={vive(i)} />{ICONES[ic] ? <div style={{position: 'absolute', left: T / 2 - 12 * (T / 38), top: T / 2 - 12 * (T / 38)}}><TraitRelief traits={ICONES[ic]} k={ICONES[ic].map(() => 1)} epaisseur={2.5 * (T / 38)} echelle={T / 38} v={vol(encreSur(vive(i)), 40, {ombre: 2})} /></div> : <Emo e={ic} taille={T * 0.82} style={{position: 'absolute', left: T * 0.09, top: T * 0.06}} />}</div>
					<div style={{fontFamily: INTER, fontWeight: 800, fontSize: taille, color: amb.sur, lineHeight: 1.12}}>{texte}</div>
				</div>); })}
		</div>
	);
};

// ───────────────────────────── la caméra et la profondeur ─────────────────────────────
type Cam = {x: number; y: number; z: number; r: number; W: number; H: number};
const CamCtx = createContext<Cam | null>(null);
/** une caméra qui voyage dans une grande scène (largeur × hauteur px) : cles = [temps, x, y, zoom, rotation°] (le point
 *  regardé, au centre de l'écran). Entre deux clés, le mouvement est doux. Les Couche à l'intérieur donnent la profondeur. */
export const Camera: React.FC<{cles: [number, number, number, number, number?][]; largeur?: number; hauteur?: number; courbe?: Courbe; children: React.ReactNode}> = ({cles, largeur = 1080, hauteur = 1920, courbe = 'douce', children}) => {
	const t = useT();
	let i = 0; while (i < cles.length - 1 && t >= cles[i + 1][0]) i++;
	const a = cles[i], b = cles[Math.min(cles.length - 1, i + 1)], k = b === a ? 0 : avance(t, a[0], b[0] - a[0], courbe);
	const cam: Cam = {x: mix(a[1], b[1], k), y: mix(a[2], b[2], k), z: mix(a[3], b[3], k), r: mix(a[4] || 0, b[4] || 0, k), W: largeur, H: hauteur};
	return (
		<CamCtx.Provider value={cam}>
			<AbsoluteFill style={{overflow: 'hidden'}}>
				<div style={{position: 'absolute', left: 0, top: 0, width: largeur, height: hauteur, transformOrigin: '0 0', transform: `translate(540px, 960px) rotate(${cam.r}deg) scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)`}}>{children}</div>
			</AbsoluteFill>
		</CamCtx.Provider>
	);
};
/** une couche de la scène, à une profondeur : 1 = la scène, moins de 1 = plus loin (bouge moins), plus de 1 = plus près (bouge plus) */
export const Couche: React.FC<{profondeur: number; children: React.ReactNode}> = ({profondeur, children}) => {
	const cam = useContext(CamCtx);
	const dx = cam ? (cam.x - cam.W / 2) * (1 - profondeur) : 0, dy = cam ? (cam.y - cam.H / 2) * (1 - profondeur) : 0;
	return <div style={{position: 'absolute', inset: 0, transform: `translate(${dx}px, ${dy}px)`}}>{children}</div>;
};

/** un mouvement libre : n'importe quoi passe de « de » à « vers » (x, y en px ; s = taille ; r = rotation ; o = opacité),
 *  avec une courbe, puis boucle ; trainee = un flou de vitesse pendant le mouvement */
export type Pose = {x?: number; y?: number; s?: number; r?: number; o?: number};
export const Anime: React.FC<{de?: Pose; vers?: Pose; t0?: number; duree?: number; courbe?: Courbe; boucle?: Boucle; trainee?: boolean; children: React.ReactNode}> =
	({de = {}, vers = {}, t0 = 0, duree = 0.6, courbe = 'sortie', boucle = 'aucune', trainee = false, children}) => {
	const t = useT();
	const pose = (tt: number) => { const k = avance(tt, t0, duree, courbe); const g = (c: keyof Pose, def: number) => mix(de[c] ?? vers[c] ?? def, vers[c] ?? de[c] ?? def, k); return {x: g('x', 0), y: g('y', 0), s: g('s', 1), r: g('r', 0), o: g('o', 1)}; };
	const p = pose(t), apres = Math.max(0, t - t0 - duree);
	const b = boucle === 'flotte' ? `translateY(${Math.sin(apres * 2) * 14}px)` : boucle === 'tourne' ? `rotate(${apres * 50}deg)` : boucle === 'pulse' ? `scale(${1 + Math.sin(apres * 5) * 0.05})` : boucle === 'balance' ? `rotate(${Math.sin(apres * 2.5) * 7}deg)` : '';
	const tr = (q: typeof p) => `translate(${q.x}px, ${q.y}px) scale(${q.s}) rotate(${q.r}deg) ${b}`;
	const vite = trainee && t > t0 && t < t0 + duree;
	return (
		<>
			{vite && [3, 2, 1].map((n) => { const q = pose(t - n / 60); return <AbsoluteFill key={n} style={{transform: tr(q), opacity: q.o * 0.18}}>{children}</AbsoluteFill>; })}
			<AbsoluteFill style={{transform: tr(p), opacity: t >= t0 || de.o === undefined ? p.o : de.o}}>{children}</AbsoluteFill>
		</>
	);
};

/** ce qui est dedans se dévoile par une forme qui s'ouvre : rond (depuis x, y), haut, bas, gauche, droite, diagonale */
export const Masque: React.FC<{forme?: 'rond' | 'haut' | 'bas' | 'gauche' | 'droite' | 'diagonale'; t0?: number; duree?: number; x?: number; y?: number; children: React.ReactNode}> = ({forme = 'rond', t0 = 0, duree = 0.7, x = 540, y = 960, children}) => {
	const t = useT(), k = avance(t, t0, duree, 'douce'), p = (1 - k) * 100;
	const clip = forme === 'rond' ? `circle(${k * 2300}px at ${x}px ${y}px)` : forme === 'haut' ? `inset(0 0 ${p}% 0)` : forme === 'bas' ? `inset(${p}% 0 0 0)` : forme === 'gauche' ? `inset(0 ${p}% 0 0)` : forme === 'droite' ? `inset(0 0 0 ${p}%)`
		: `polygon(0 0, ${k * 200}% 0, 0 ${k * 200}%)`;
	return <AbsoluteFill style={{clipPath: clip, opacity: t >= t0 ? 1 : 0}}>{children}</AbsoluteFill>;
};

// ───────────────────────────── les passages d'une scène à l'autre ─────────────────────────────
export type TypeVolet = 'balaye' | 'rond' | 'volets' | 'formes' | 'eclair' | 'rideau';
const OMBRE_PAPIER = '0 26px 34px rgba(10,5,24,.42)', bord = (c: string): React.CSSProperties => ({background: c, boxShadow: OMBRE_PAPIER, outline: `3px solid ${melange(c, '#ffffff', 0.32)}`, outlineOffset: -3});
/** un passage : de grandes feuilles de couleur épaisses couvrent l'écran (sens « couvre », à la fin d'un plan) ou le découvrent (« decouvre »,
 *  au début du suivant, dans la même couleur : le spectateur voit un seul mouvement). duree ≈ 0,35 s de chaque côté. */
export const Volet: React.FC<{type?: TypeVolet; sens: 'couvre' | 'decouvre'; t0: number; duree?: number; couleur?: string; x?: number; y?: number}> = ({type = 'balaye', sens, t0, duree = 0.35, couleur = ACCENT, x = 540, y = 960}) => {
	const t = useT(), k0 = avance(t, t0, duree, sens === 'couvre' ? 'entree' : 'sortie'), k = sens === 'couvre' ? k0 : 1 - k0, tons = [ombree(couleur, 0.5), ombree(couleur, 0.25), couleur];
	if ((sens === 'couvre' && t < t0) || (sens === 'decouvre' && t > t0 + duree)) return null;
	if (type === 'eclair') return <AbsoluteFill style={{background: '#ffffff', opacity: k * 0.95}} />;
	if (type === 'rond') return <>{tons.map((c, i) => { const kk = borne(k * 1.35 - (2 - i) * 0.0 - i * 0.17), R = kk * 2300; return kk > 0 ? <div key={i} style={{position: 'absolute', left: x - R / 1, top: y - R / 1, width: 2 * R, height: 2 * R, borderRadius: '50%', ...bord(c)}} /> : null; })}</>;
	if (type === 'rideau') return <>{[0, 1].map((i) => <div key={i} style={{position: 'absolute', [i ? 'right' : 'left']: 0, top: -20, width: 541 * k, height: 1960, ...bord(i ? tons[1] : couleur)}} />)}</>;
	if (type === 'volets') return <>{[0, 1, 2, 3, 4, 5].map((i) => { const kk = borne(k * 1.6 - (sens === 'couvre' ? i : 5 - i) * 0.12); return <div key={i} style={{position: 'absolute', left: i * 180, top: 0, width: 181, height: 1920, transform: `scaleY(${kk})`, transformOrigin: i % 2 ? '50% 100%' : '50% 0', ...bord(i % 2 ? couleur : tons[1])}} />; })}</>;
	if (type === 'formes') return <>{[vive(1), vive(3), couleur].map((c, i) => { const kk = borne(k * 1.5 - (sens === 'couvre' ? i : 2 - i) * 0.25); return kk > 0 ? <div key={i} style={{position: 'absolute', left: 540 - 1400 * kk, top: 960 - 1400 * kk, width: 2800 * kk, height: 2800 * kk, borderRadius: '50%', ...bord(c)}} /> : null; })}</>;
	// balaye : trois grandes feuilles penchées traversent l'écran, l'une sur l'autre
	return <>{tons.map((c, i) => { const q = borne(k0 * 1.24 - (sens === 'couvre' ? i : 2 - i) * 0.12), pos = sens === 'couvre' ? mix(-3300, -900, q) : mix(-900, 2100, q); return <div key={i} style={{position: 'absolute', left: pos, top: -700, width: 3000, height: 3400, transform: 'rotate(14deg)', ...bord(c)}} />; })}</>;
};

/** deux panneaux épais face à face : la comparaison (gauche et droite = ce qu'on montre dedans) */
export const Partage: React.FC<{titreG: string; titreD: string; couleurG?: string; couleurD?: string; t0?: number; gauche?: React.ReactNode; droite?: React.ReactNode; y?: number; hauteur?: number}> =
	({titreG, titreD, couleurG = vive(1), couleurD = vive(3), t0 = 0, gauche, droite, y = 380, hauteur = 860}) => {
	const t = useT(), kg = avance(t, t0, 0.6, 'sortie'), kd = avance(t, t0 + 0.15, 0.6, 'sortie'), v = avance(t, t0 + 0.6, 0.4, 'rebond');
	const panneau = (c: string, titre: string, k: number, cote: 1 | -1, enfant?: React.ReactNode) => (
		<div style={{position: 'absolute', top: y, height: hauteur, width: 474, left: cote < 0 ? 44 : 562, transform: `translateX(${((1 - k) * cote * 700).toFixed(1)}px)`}}>
			<Dalle l={474} h={hauteur} v={vol(c, 280)} />
			<div style={{position: 'relative', padding: '34px 16px 0', textAlign: 'center', lineHeight: 1.05}}><Relief texte={titre} taille={titre.length > 12 ? 48 : 62} couleur="#ffffff" cote={ombree(c, 0.7)} /></div>
			<div style={{position: 'absolute', inset: '140px 0 0 0'}}><SurPanneau c={c}>{enfant}</SurPanneau></div>
		</div>
	);
	return (
		<>
			{panneau(couleurG, titreG, kg, -1, gauche)}
			{panneau(couleurD, titreD, kd, 1, droite)}
			<div style={{position: 'absolute', left: 540, top: y + hauteur / 2, width: 0, height: 0, transform: `scale(${v.toFixed(4)}) rotate(${((1 - v) * -90).toFixed(1)}deg)`}}><FormeRelief d={DISQUE} echelle={76} v={vol('#ffffff', 170)} /><div style={{...CENTRE, left: -76, top: -80, width: 152, height: 152, lineHeight: 1}}><Relief texte="VS" taille={66} couleur="#1c1836" ombre={3} ep={4} /></div></div>
		</>
	);
};

// ───────────────────────────── la 3D ─────────────────────────────
/** une carte épaisse qui se retourne au temps `tourne` : la question devant, la réponse derrière */
export const Carte3D: React.FC<{recto: React.ReactNode; verso: React.ReactNode; tourne: number; x?: number; y: number; largeur?: number; hauteur?: number; couleurR?: string; couleurV?: string; t0?: number}> =
	({recto, verso, tourne, x = 540, y, largeur = 680, hauteur = 760, couleurR = vive(3), couleurV = ACCENT, t0 = 0}) => {
	const t = useT(), k = avance(t, tourne, 0.8, 'rebond'), p = avance(t, t0, 0.5, 'rebond');
	const face = (c: string, contenu: React.ReactNode, dos: boolean) => <div style={{position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: dos ? 'rotateY(180deg)' : undefined}}><Dalle l={largeur} h={hauteur} v={vol(c, 330)} /><Dalle l={largeur - 60} h={hauteur - 60} r={26} v={vol(ton(c, lch(c)[0] + 0.05, 0.95), 60, {ombre: 0, ep: 3, biseau: 5})} style={{left: largeur / 2, top: hauteur / 2}} /><div style={{...CENTRE, inset: 0, overflow: 'hidden', borderRadius: 40}}><SurPanneau c={ton(c, lch(c)[0] + 0.05, 0.95)}>{contenu}</SurPanneau></div></div>;
	return (
		<div style={{position: 'absolute', left: x - largeur / 2, top: y, width: largeur, height: hauteur, perspective: 1600, transform: `scale(${p.toFixed(4)})`, opacity: t >= t0 ? 1 : 0}}>
			<div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${(k * 180 + 4 * Math.sin(t * 1.3)).toFixed(2)}deg)`}}>{face(couleurR, recto, false)}{face(couleurV, verso, true)}</div>
		</div>
	);
};
/** un cube dont les faces tournent au rythme de la voix : la face i arrive au temps temps[i] (4 faces au plus) */
export const Cube: React.FC<{faces: React.ReactNode[]; temps: number[]; x?: number; y: number; cote?: number; couleurs?: string[]}> = ({faces, temps, x = 540, y, cote = 560, couleurs}) => {
	const t = useT();
	let i = 0; while (i < faces.length - 1 && t >= temps[i + 1] - 0.6) i++;
	const k = i > 0 ? avance(t, temps[i] - 0.6, 0.6, 'rebond') : 0, angle = ((i > 0 ? i - 1 : 0) + (i > 0 ? k : 0)) * -90 + 6 * Math.sin(t * 0.9), pop = avance(t, temps[0] ?? 0, 0.5, 'rebond'), C = couleurs || VIVES;
	return (
		<div style={{position: 'absolute', left: x - cote / 2, top: y, width: cote, height: cote, perspective: 2200, transform: `scale(${pop.toFixed(4)})`}}>
			<div style={{position: 'absolute', left: -cote * 0.14, top: cote * 0.94, width: cote * 1.4, height: cote * 0.26, borderRadius: '50%', background: 'radial-gradient(50% 50% at 50% 50%, rgba(10,5,24,.5), rgba(10,5,24,0))'}} />
			<div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `translateZ(${-cote / 2}px) rotateX(-12deg) rotateY(${angle.toFixed(2)}deg)`}}>
				{faces.slice(0, 4).map((f, j) => { const c = C[j % C.length], a = ((angle + j * 90) * Math.PI) / 180; return (
					<div key={j} style={{position: 'absolute', inset: 0, transform: `rotateY(${j * 90}deg) translateZ(${cote / 2}px)`, backfaceVisibility: 'hidden', background: c, borderRadius: 10}}>
						<Dalle l={cote - 50} h={cote - 50} r={30} v={vol(ton(c, lch(c)[0] + 0.05, 0.95), 110, {ombre: 6})} style={{left: cote / 2, top: cote / 2 - 4}} />
						<div style={{...CENTRE, inset: 0, overflow: 'hidden'}}><SurPanneau c={ton(c, lch(c)[0] + 0.05, 0.95)}>{f}</SurPanneau></div>
						<div style={{position: 'absolute', inset: 0, borderRadius: 10, background: '#0a0518', opacity: borne(0.06 + 0.62 * Math.max(0, Math.sin(a)) + 0.3 * Math.max(0, -Math.sin(a)))}} />
					</div>); })}
				<div style={{position: 'absolute', inset: 0, background: ombree(C[0], 0.1), transform: `rotateX(90deg) translateZ(${cote / 2}px)`, borderRadius: 10}} />
			</div>
		</div>
	);
};

// ───────────────────────────── les particules ─────────────────────────────
/** des éclats qui jaillissent (type : confettis, etincelles (des grains de matière), bulles (qui montent), etoiles (qui apparaissent autour)) */
export const Particules: React.FC<{type?: 'confettis' | 'etincelles' | 'bulles' | 'etoiles'; x?: number; y?: number; t0?: number; nombre?: number; couleurs?: string[]; graine?: number}> =
	({type = 'confettis', x = 540, y = 800, t0 = 0, nombre = 40, couleurs = VIVES, graine = 1}) => {
	const t = useT(), d = t - t0, ref = useRef<HTMLCanvasElement>(null), etoile = chemin(pointsForme('etoile'));
	useLayoutEffect(() => {
		const c = ref.current; if (!c) return; c.width = 1080; c.height = 1920; const g = c.getContext('2d')!;
		for (let i = 0; i < nombre; i++) {
			const a = alea(i * 3 + graine), b = alea(i * 7 + graine * 5), coul = couleurs[i % couleurs.length]; let px = 0, py = 0, z = 1, r = 0, M;
			if (type === 'bulles') { px = x + (a - 0.5) * 600 + Math.sin(d * 3 + i) * 20; py = y - d * (180 + b * 200); z = borne((3 - d) / 0.4); M = bille(12 + Math.round(b * 5) * 4, coul); }
			else if (type === 'etoiles') { const ang = a * 2 * Math.PI, q = 190 + b * 270; px = x + Math.cos(ang) * q; py = y + Math.sin(ang) * q * 1.05; z = Math.max(0, Math.sin((d * 2.2 + a * 6) % Math.PI)); r = d * 30 * (i % 2 ? 1 : -1); M = moule('etoile', [-26, -26, 52, 52], (o) => { o.scale(22, 22); o.fill(new Path2D(etoile)); }, vol(couleurs === VIVES ? '#ffe9a8' : coul, 46)); }
			else { const ang = a * 2 * Math.PI, v = 620 * (0.4 + b * 0.6), f = 1 - Math.exp(-d * 3.4); px = x + Math.cos(ang) * v * f * 0.62; py = y + Math.sin(ang) * v * f * 0.62 + 420 * d * d; z = borne((1.1 - d) / 0.45); M = bille(7 + Math.round(b * 3) * 3, coul); }
			if (z <= 0) continue; g.setTransform(z, 0, 0, z, px, py); g.rotate((r * Math.PI) / 180); g.drawImage(M.c, M.x, M.y);
		}
	});
	if (d < 0 || d > 3.5) return null;
	return type === 'confettis' ? <Confettis t={d} x={x} y={y} n={nombre} couleurs={couleurs} /> : <canvas ref={ref} style={{position: 'absolute', left: 0, top: 0}} />;
};

// ───────────────────────────── le téléphone et ses notifications ─────────────────────────────
/** un vrai téléphone (children = ce qu'il y a sur l'écran, 440 × 900 px) qui monte du bas ; inclinaison = degrés */
export const Telephone: React.FC<{x?: number; y?: number; echelle?: number; t0?: number; inclinaison?: number; fondEcran?: string; children?: React.ReactNode}> = ({x = 540, y = 330, echelle = 1, t0 = 0, inclinaison = 0, fondEcran = '#ffffff', children}) => {
	const t = useT(), k = avance(t, t0, 0.7, 'rebond'), D = dedans('telephone', 500, 980, 0.7);
	return (
		<div style={{position: 'absolute', left: x - 250 * echelle, top: y, width: 500, height: 980, transformOrigin: '0 0', transform: `scale(${echelle}) translateY(${((1 - k) * 1400).toFixed(1)}px) rotate(${inclinaison}deg)`}}>
			<Piece nom="telephone" l={500} h={980} e={0.7} teintes={['#23232c', '#0c0c12']}>
				<div style={{position: 'absolute', left: D.x - 1, top: D.y - 1, width: D.l + 2, height: D.h + 2, borderRadius: 50, background: fondEcran, overflow: 'hidden'}}><div style={{position: 'absolute', left: 0, top: 0, width: 440, height: 900, transform: `scale(${((D.l + 2) / 440).toFixed(4)})`, transformOrigin: '0 0'}}>{children}</div></div>
				<div style={{position: 'absolute', left: 190, top: D.y + 14, width: 120, height: 34, borderRadius: 30, background: '#0c0c12'}} />
			</Piece>
		</div>
	);
};
/** une notification qui tombe du haut de l'écran (dans un Telephone, ou en plein écran avec largeur = 960) */
export const Notif: React.FC<{titre: string; texte: string; e?: string; t0?: number; y?: number; largeur?: number; x?: number}> = ({titre, texte, e = '🔔', t0 = 0, y = 70, largeur = 400, x = 20}) => {
	const t = useT(), k = avance(t, t0, 0.5, 'rebond'), q = largeur > 600 ? 1.7 : 1;
	return (
		<div style={{position: 'absolute', left: x, top: y, width: largeur, boxSizing: 'border-box', isolation: 'isolate', transform: `translateY(${((1 - k) * -260).toFixed(1)}px)`, opacity: t >= t0 ? 1 : 0, padding: `${16 * q}px ${18 * q}px`, display: 'flex', gap: 14 * q, alignItems: 'center'}}>
			<PlaqueDerriere v={vol('#ffffff', 90 * q)} rayon={26 * q} marge={[0, 0]} />
			<Emo e={e} taille={66 * q} />
			<div style={{fontFamily: INTER, color: '#16142b', lineHeight: 1.2}}><div style={{fontWeight: 900, fontSize: 26 * q}}>{titre}</div><div style={{fontWeight: 600, fontSize: 24 * q, opacity: 0.75}}>{texte}</div></div>
		</div>
	);
};

// ───────────────────────────── la fin ─────────────────────────────
/** l'écran de fin : la phrase en grand relief, une ligne en dessous, des confettis (rien d'autre : la boucle repart sur le début) */
export const FinMotion: React.FC<{texte: string; sous?: string; t0?: number; confettis?: boolean}> = ({texte, sous, t0 = 0.1, confettis = true}) => (
	<>
		<Mots texte={texte} y={640} t0={t0} mode="ressort" taille={112} pas={0.1} />
		{sous && <Mots texte={sous} y={1000} t0={t0 + 0.6} mode="flou" taille={50} police="texte" />}
		{confettis && <Particules type="confettis" y={760} t0={t0 + 0.4} nombre={46} />}
	</>
);
