// « Le graphique animé » (`motion`, 3.26) : le motion design. Des mots qui bougent au rythme de la voix, des formes plates qui
// se transforment l'une en l'autre, des tracés qui se dessinent, des icônes au trait, des chiffres qui défilent, des graphiques
// qui se construisent, une caméra qui voyage dans une grande scène (avec la profondeur), des passages d'une scène à l'autre,
// de la 3D, des particules, un téléphone. Tout est dessiné par Clap (rien à télécharger, aucune image), aux couleurs de la chaîne.
// Mode d'emploi : recettes/styles/motion.md ; exemple complet : exemples/styles/motion.tsx.
// Les temps (t0, cles…) sont en secondes depuis le début du PLAN. L'écran fait 1080 × 1920 ; le contenu reste entre y = 330 et
// y = 1250 (au-dessus : les onglets des applications ; en dessous : les sous-titres).
import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {useT, INTER, LILITA} from './base';
import {ID, ACCENT, SUR_ACCENT, fondsChaine} from '../identite';
import {EmojiCouleur} from './emojis';
import {motsEntiers} from '../insecable';
import {Decor, Particules as Poussieres, mele, tonsDe, useArrivee, useTempsFilm, voile} from '../vie';
import {UNIV} from '../univers';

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
const POLICE = ID ? LILITA : `Lilita, ${INTER}`;

type Ambiance = {clair: boolean; encre: string; doux: string; fond: string};
const Ctx = createContext<Ambiance>({clair: false, encre: '#ffffff', doux: 'rgba(255,255,255,.62)', fond: DEFAUT_SOMBRE[0]});
/** les couleurs du plan en cours (encre = la couleur du texte) */
export const useAmbiance = () => useContext(Ctx);

// ───────────────────────────── le fond et le plan ─────────────────────────────
export type Motif = 'formes' | 'grille' | 'points' | 'rayons' | 'uni';
/** le fond (3.34 : il vit) : un dégradé aux couleurs de la chaîne (sombre, ou clair), dont la lumière se déplace, de grandes formes
 *  douces qui dérivent, le motif, et en bas le monde du sujet. À chaque plan il arrive du côté où va la coupe. */
export const FondMotion: React.FC<{clair?: boolean; motif?: Motif; palette?: string; couleur?: string}> = ({clair = false, motif = 'formes', palette, couleur}) => {
	const t = useT(), film = useTempsFilm(), {k, sens, premier} = useArrivee(0.6);
	const [a, b] = couleur ? [couleur, couleur] : clair ? DEFAUT_CLAIR : ((palette && fondsChaine(palette)) || (ID ? fondsChaine('motion') : null) || DEFAUT_SOMBRE);
	const trait = clair ? 'rgba(20,20,40,.07)' : 'rgba(255,255,255,.06)', part = (1 - k) * sens;
	const lx = 50 + 24 * Math.sin(film * 0.23 + 1), ly = 32 + 9 * Math.cos(film * 0.19), nappes = clair ? [voile(ACCENT, 0.34), voile(mele(ACCENT, a, 0.45), 0.6)] : [voile(ACCENT, 0.13), voile(mele(ACCENT, b, 0.5), 0.2)];
	const vague = (h: number, amp: number, v: number) => `M -80 ${h} ${[0, 1, 2, 3, 4, 5, 6].map((i) => `Q ${-80 + i * 200 + 100} ${(h - amp + amp * 0.55 * Math.sin(film * v + i * 1.9)).toFixed(1)} ${-80 + (i + 1) * 200} ${(h + amp * 0.4 * Math.sin(film * v * 0.8 + i)).toFixed(1)}`).join(' ')} L 1400 1960 L -80 1960 Z`;
	return (
		<AbsoluteFill style={{background: clair ? a : `radial-gradient(1400px 1200px at ${lx.toFixed(1)}% ${ly.toFixed(1)}%, ${mele(b, '#ffffff', 0.07)} 0%, ${b} 30%, ${a} 78%)`, overflow: 'hidden'}}>
			{/* deux grandes nappes de couleur, l'une en haut, l'autre en bas : la profondeur du fond */}
			<div style={{position: 'absolute', width: 1300, height: 1300, left: -520 + 90 * Math.sin(film * 0.21) + part * 260, top: -640 + 60 * Math.cos(film * 0.17), borderRadius: '50%', background: `radial-gradient(circle, ${nappes[0]} 0%, transparent 68%)`}} />
			<div style={{position: 'absolute', width: 1500, height: 1500, left: 320 + 110 * Math.cos(film * 0.18) + part * 420, top: 980 + 70 * Math.sin(film * 0.22), borderRadius: '50%', background: `radial-gradient(circle, ${nappes[1]} 0%, transparent 66%)`}} />
			<AbsoluteFill style={{left: -120, width: 1320, transform: `translateX(${(part * 150).toFixed(1)}px)`}}>
				{motif === 'grille' && <AbsoluteFill style={{backgroundImage: `linear-gradient(${trait} 2px, transparent 2px), linear-gradient(90deg, ${trait} 2px, transparent 2px)`, backgroundSize: '90px 90px', backgroundPosition: `${(t * 12) % 90}px ${(t * 18) % 90}px`}} />}
				{motif === 'points' && <AbsoluteFill style={{backgroundImage: `radial-gradient(${clair ? 'rgba(20,20,40,.13)' : 'rgba(255,255,255,.11)'} 3px, transparent 3.5px)`, backgroundSize: '54px 54px', backgroundPosition: `0px ${(t * 10) % 54}px`}} />}
				{motif === 'rayons' && <AbsoluteFill style={{background: `repeating-conic-gradient(from ${t * 6}deg at 50% 45%, ${trait} 0deg 8deg, transparent 8deg 20deg)`}} />}
			</AbsoluteFill>
			{motif === 'formes' && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
				// les formes ont chacune leur distance : les plus grandes sont devant, elles filent plus vite à la coupe
				const s = 70 + alea(i + 3) * 190, loin = s / 260, x = 60 + alea(i) * 960 + Math.sin(t * 0.3 + i) * 40 + part * 520 * loin, y = 230 + alea(i + 9) * 1500 + Math.cos(t * 0.25 + i * 2) * 50 - ((film * 9 * loin) % 60);
				const r = t * (i % 2 ? 9 : -7) + i * 40, type = (['rond', 'carre', 'triangle', 'anneau', 'plus', 'vague'] as const)[i % 6];
				return <MotifForme key={i} type={type} x={x} y={y} s={s} r={r} couleur={clair ? vive(i) + '38' : 'rgba(255,255,255,.085)'} />;
			})}
			{clair ? (
				// fond clair : deux vagues de couleur tiennent le bas, qui n'est plus jamais un grand vide
				<svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
					<path d={vague(1640, 46, 0.7)} fill={mele(a, ACCENT, 0.34)} opacity={0.75} />
					<path d={vague(1740, 40, -0.9)} fill={mele(a, ACCENT, 0.6)} />
				</svg>
			) : <Decor tons={tonsDe([a, b, b])} bas={90} force={0.8} />}
			<Poussieres type={UNIV.grains} t={film} nombre={clair ? 12 : 22} couleur={clair ? mele(ACCENT, '#3a2a10', 0.25) : '#ffffff'} force={clair ? 0.45 : 0.6} signe={UNIV.signe} />
			<AbsoluteFill style={{opacity: clair ? 0.05 : 0.07, backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27160%27 height=%27160%27%3E%3Cfilter id=%27g%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%271.1%27 numOctaves=%272%27/%3E%3C/filter%3E%3Crect width=%27160%27 height=%27160%27 filter=%27url(%23g)%27/%3E%3C/svg%3E")'}} />
			{!clair && <AbsoluteFill style={{background: 'radial-gradient(120% 85% at 50% 42%, transparent 58%, rgba(0,0,0,.42) 100%)'}} />}
			{/* la coupe : un reflet de lumière balaie l'écran pendant que le plan arrive */}
			{!premier && k < 0.99 && <div style={{position: 'absolute', top: -200, bottom: -200, width: 420, left: 540 - 210 + sens * (900 * (1 - 2 * k)), transform: 'skewX(-14deg)', background: `linear-gradient(90deg, transparent, ${clair ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.16)'}, transparent)`}} />}
		</AbsoluteFill>
	);
};
const MotifForme: React.FC<{type: 'rond' | 'carre' | 'triangle' | 'anneau' | 'plus' | 'vague'; x: number; y: number; s: number; r: number; couleur: string}> = ({type, x, y, s, r, couleur}) => (
	<svg width={s} height={s} viewBox="-50 -50 100 100" style={{position: 'absolute', left: x - s / 2, top: y - s / 2, transform: `rotate(${r}deg)`, overflow: 'visible'}}>
		{type === 'rond' && <circle r={44} fill="none" stroke={couleur} strokeWidth={6} />}
		{type === 'carre' && <rect x={-38} y={-38} width={76} height={76} rx={10} fill="none" stroke={couleur} strokeWidth={6} />}
		{type === 'triangle' && <path d="M0 -44 L40 30 L-40 30 Z" fill="none" stroke={couleur} strokeWidth={6} strokeLinejoin="round" />}
		{type === 'anneau' && <circle r={40} fill="none" stroke={couleur} strokeWidth={14} strokeDasharray="18 14" />}
		{type === 'plus' && <path d="M0 -36 V36 M-36 0 H36" stroke={couleur} strokeWidth={12} strokeLinecap="round" />}
		{type === 'vague' && <path d="M-46 0 q11.5 -18 23 0 t23 0 t23 0 t23 0" fill="none" stroke={couleur} strokeWidth={7} strokeLinecap="round" />}
	</svg>
);

/** 3.34 : ce qu'on montre arrive avec la coupe (il glisse et se pose), puis la caméra ne s'arrête jamais : elle avance un peu, toute la durée du plan */
const AvanceMotion: React.FC<{children?: React.ReactNode}> = ({children}) => {
	const t = useT(), {k, sens} = useArrivee(0.5), z = 1 + 0.022 * (1 - Math.exp(-Math.max(0, t) * 0.45)) + 0.07 * (1 - k);
	return <AbsoluteFill style={{transform: `translate(${((1 - k) * sens * 90).toFixed(2)}px, ${(Math.sin(t * 0.8) * 3).toFixed(2)}px) scale(${z.toFixed(4)})`, transformOrigin: '50% 42%'}}>{children}</AbsoluteFill>;
};
/** un plan du style : le fond, puis ce qu'on y montre. clair = un fond clair et plat (encre sombre) */
export const PlanMotion: React.FC<{clair?: boolean; motif?: Motif; palette?: string; couleur?: string; children?: React.ReactNode}> = ({clair = false, motif, palette, couleur, children}) => {
	const amb: Ambiance = clair ? {clair, encre: '#16142b', doux: 'rgba(22,20,43,.6)', fond: couleur || DEFAUT_CLAIR[0]} : {clair, encre: '#ffffff', doux: 'rgba(255,255,255,.62)', fond: couleur || DEFAUT_SOMBRE[0]};
	return (
		<Ctx.Provider value={amb}>
			<AbsoluteFill style={{overflow: 'hidden'}}>
				<FondMotion clair={clair} motif={motif} palette={palette} couleur={couleur} />
				<AvanceMotion>{children}</AvanceMotion>
			</AbsoluteFill>
		</Ctx.Provider>
	);
};

// ───────────────────────────── la typographie qui bouge ─────────────────────────────
export type ModeMots = 'monte' | 'ressort' | 'flou' | 'zoom' | 'tampon' | 'vague' | 'coupe' | 'lettres' | 'machine' | 'glisse';
/** des mots qui arrivent un par un, au rythme de la voix. Un mot entre étoiles (*ainsi*) prend la couleur de la chaîne,
 *  surligné d'une bande qui se pose derrière lui. modes : monte (sort d'une fente), ressort, flou (sort du flou), zoom (arrive
 *  de très près), tampon (frappé), vague (arrive puis ondule), coupe (deux moitiés qui se rejoignent), lettres (lettre par
 *  lettre), machine (tapé à la machine), glisse (arrive de côté). pas = l'écart entre deux mots (s). */
export const Mots: React.FC<{texte: string; y: number; t0?: number; mode?: ModeMots; taille?: number; pas?: number; couleur?: string; accent?: string; surligne?: boolean;
	largeur?: number; x?: number; align?: 'center' | 'left'; police?: 'titre' | 'texte'; majuscules?: boolean; ombre?: boolean}> =
	({texte, y, t0 = 0, mode = 'monte', taille = 96, pas = 0.12, couleur, accent = ACCENT, surligne = true, largeur = 960, x, align = 'center', police = 'titre', majuscules = false, ombre = true}) => {
	const t = useT(), amb = useAmbiance(), encre = couleur || amb.encre;
	// *un ou plusieurs mots* entre étoiles : en couleur, surlignés
	let dedans = false;
	const mots = motsEntiers(texte).map((m) => {
		if (m.startsWith('*')) dedans = true;
		const fort = dedans;
		if (/\*[.,!?…:;»"\u00a0]*$/.test(m.slice(m.startsWith('*') ? 1 : 0))) dedans = false;
		return {m: m.replace(/\*/g, ''), fort};
	});
	const fam = police === 'titre' ? POLICE : INTER, poids = police === 'titre' ? 400 : 900;
	const gauche = x ?? (1080 - largeur) / 2;
	if (mode === 'machine') {
		const tout = mots.map((w) => w.m).join(' '), n = Math.floor(borne((t - t0) * 20, 0, tout.length)), curseur = Math.floor(t * 2.2) % 2 === 0 || n < tout.length;
		return (
			<div style={{position: 'absolute', left: gauche, width: largeur, top: y, textAlign: align, fontFamily: INTER, fontWeight: 800, fontSize: taille * 0.82, lineHeight: 1.15, color: encre, textTransform: majuscules ? 'uppercase' : undefined}}>
				{tout.slice(0, n)}<span style={{opacity: curseur && t >= t0 ? 1 : 0, color: accent}}>▍</span>
			</div>
		);
	}
	return (
		<div style={{position: 'absolute', left: gauche, width: largeur, top: y, display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : 'flex-start', columnGap: taille * 0.26, rowGap: taille * 0.08,
			fontFamily: fam, fontWeight: poids, fontSize: taille, lineHeight: 1.08, textTransform: majuscules ? 'uppercase' : undefined}}>
			{mots.map((w, i) => {
				const d = t0 + i * pas, c = w.fort ? accent : encre;
				const k = mode === 'ressort' || mode === 'tampon' || mode === 'vague' ? avance(t, d, mode === 'tampon' ? 0.22 : 0.45, 'rebond') : avance(t, d, 0.42, 'sortie');
				const visible = t >= d;
				const fondFort = w.fort && surligne ? (
					<span style={{position: 'absolute', left: -taille * 0.12, right: -taille * 0.12, top: '16%', bottom: '4%', background: accent, opacity: amb.clair ? 0.9 : 1, borderRadius: taille * 0.12, zIndex: -1,
						transform: `scaleX(${avance(t, d + 0.18, 0.35, 'douce')}) skewX(-6deg)`, transformOrigin: 'left center'}} />
				) : null;
				const couleurTexte = w.fort && surligne ? (accent === ACCENT ? SUR_ACCENT : '#ffffff') : c;
				const ombrage = ombre && !amb.clair ? `0 ${taille * 0.06}px ${taille * 0.18}px rgba(0,0,0,.35)` : undefined;
				if (mode === 'lettres') return (
					<span key={i} style={{position: 'relative', display: 'inline-block', isolation: 'isolate', color: couleurTexte, textShadow: ombrage}}>
						{fondFort}
						{[...w.m].map((ch, j) => {
							const kl = avance(t, d + j * 0.035, 0.35, 'rebond');
							return <span key={j} style={{display: 'inline-block', opacity: borne(kl * 2), transform: `translateY(${(1 - kl) * taille * 0.6}px) rotate(${(1 - kl) * 14}deg)`}}>{ch}</span>;
						})}
					</span>
				);
				if (mode === 'coupe') return (
					<span key={i} style={{position: 'relative', display: 'inline-block', isolation: 'isolate', color: couleurTexte, opacity: visible ? 1 : 0}}>
						{fondFort}
						<span style={{visibility: 'hidden'}}>{w.m}</span>
						<span style={{position: 'absolute', inset: 0, clipPath: 'inset(0 0 50% 0)', transform: `translateX(${(1 - k) * -taille * 1.4}px)`, textShadow: ombrage}}>{w.m}</span>
						<span style={{position: 'absolute', inset: 0, clipPath: 'inset(50% 0 0 0)', transform: `translateX(${(1 - k) * taille * 1.4}px)`, textShadow: ombrage}}>{w.m}</span>
					</span>
				);
				let tr = '', op = 1, flou = 0;
				if (mode === 'monte') tr = `translateY(${(1 - k) * 105}%)`;
				if (mode === 'ressort') { tr = `scale(${k}) rotate(${(1 - k) * -10}deg)`; op = borne(k * 3); }
				if (mode === 'flou') { tr = `translateY(${(1 - k) * taille * 0.3}px)`; op = k; flou = (1 - k) * 18; }
				if (mode === 'zoom') { tr = `scale(${mix(2.6, 1, k)})`; op = k; flou = (1 - k) * 10; }
				if (mode === 'tampon') { tr = `scale(${mix(1.9, 1, k)}) rotate(${(1 - k) * 8}deg)`; op = borne(k * 4); }
				if (mode === 'vague') { tr = `scale(${k}) translateY(${Math.sin(t * 4 - i * 0.7) * taille * 0.06 * borne((t - d - 0.4) * 2)}px)`; op = borne(k * 3); }
				if (mode === 'glisse') { tr = `translateX(${(1 - k) * 380}px)`; op = k; flou = (1 - k) * 12; }
				const interieur = <span style={{display: 'inline-block', transform: tr, opacity: visible ? op : 0, filter: flou > 0.3 ? `blur(${flou}px)` : undefined, textShadow: ombrage}}>{w.m}</span>;
				return (
					<span key={i} style={{position: 'relative', display: 'inline-block', isolation: 'isolate', color: couleurTexte}}>
						{fondFort}
						{mode === 'monte' ? <span style={{display: 'inline-block', overflow: 'hidden', paddingBottom: taille * 0.06, marginBottom: -taille * 0.06, verticalAlign: 'top'}}>{interieur}</span> : interieur}
					</span>
				);
			})}
		</div>
	);
};

/** un mot en relief (lettres épaisses, avec leur profondeur), qui arrive en basculant */
export const Titre3D: React.FC<{texte: string; y: number; t0?: number; taille?: number; couleur?: string; profondeur?: number; cote?: string}> = ({texte, y, t0 = 0, taille = 150, couleur = ACCENT, profondeur = 14, cote}) => {
	const t = useT(), k = avance(t, t0, 0.7, 'rebond'), ombre = cote || '#00000088';
	// une fois posé, le titre se balance dans l'espace, et son épaisseur suit le balancement
	const pose = borne((t - t0 - 0.5) / 0.8), ry = Math.sin((t - t0) * 1.25) * 11 * pose, rx = Math.sin((t - t0) * 0.9 + 1) * 6 * pose, ex = 1 - ry / 12, ey = 1 + rx / 14;
	const relief = Array.from({length: profondeur}, (_, i) => `${((i + 1) * ex).toFixed(1)}px ${((i + 1) * ey).toFixed(1)}px 0 ${ombre}`).join(', ');
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', perspective: 900}}>
			<div style={{display: 'inline-block', fontFamily: POLICE, fontSize: taille, color: couleur, textShadow: `${relief}, ${profondeur + 4}px ${profondeur + 10}px 30px rgba(0,0,0,.35)`,
				transform: `rotateX(${((1 - k) * 80 + rx).toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${(0.7 + 0.3 * k).toFixed(4)})`, opacity: borne(k * 2), transformOrigin: k < 1 ? '50% 100%' : '50% 50%', lineHeight: 1}}>{texte}</div>
		</div>
	);
};

/** un nombre qui défile jusqu'à sa valeur, avec ce qu'on met devant et derrière (« 3 », « milliards ») */
export const Defile: React.FC<{de?: number; a: number; y: number; t0?: number; duree?: number; avant?: string; apres?: string; decimales?: number; taille?: number; couleur?: string; legende?: string; x?: number; fond?: boolean}> =
	({de = 0, a, y, t0 = 0, duree = 1.6, avant = '', apres = '', decimales = 0, taille = 190, couleur, legende, x = 540, fond = false}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'sortie'), v = mix(de, a, k), arrive = avance(t, t0, 0.4, 'rebond'), fini = avance(t, t0 + duree, 0.3, 'rebond');
	const c = couleur || (amb.clair ? mixCouleur(ACCENT, '#16142b', 0.45) : ACCENT);   // sur un fond clair, la couleur vive foncée pour rester lisible
	const ecrit = v.toLocaleString('fr-FR', {minimumFractionDigits: decimales, maximumFractionDigits: decimales});
	return (
		<div style={{position: 'absolute', left: x - 520, width: 1040, top: y, textAlign: 'center', opacity: t >= t0 ? 1 : 0, transform: `scale(${((0.6 + 0.4 * arrive) * (1 + 0.1 * Math.sin(fini * Math.PI) + 0.008 * Math.sin(t * 2.3))).toFixed(4)}) rotate(${(Math.sin(fini * Math.PI) * -1.6).toFixed(2)}deg)`}}>
			<div style={{fontFamily: POLICE, fontSize: taille, lineHeight: 1, color: c, fontVariantNumeric: 'tabular-nums', textShadow: amb.clair ? 'none' : '0 12px 40px rgba(0,0,0,.4)',
				...(fond ? {display: 'inline-block', padding: `${taille * 0.14}px ${taille * 0.3}px`, borderRadius: taille * 0.4, background: amb.clair ? 'rgba(255,255,255,.92)' : 'rgba(10,12,28,.86)', boxShadow: `0 0 0 6px ${ACCENT}, 0 20px 50px rgba(0,0,0,.4)`} : {})}}>
				{avant}{ecrit}{apres && <span style={{fontSize: taille * 0.42}}>{' ' + apres}</span>}
			</div>
			{legende && <div style={{marginTop: 18, fontFamily: INTER, fontWeight: 800, fontSize: Math.max(40, Math.round(taille * 0.25)), color: amb.doux, opacity: avance(t, t0 + 0.5, 0.4)}}>{legende}</div>}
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
/** une forme plate. entree : pop (rebondit), trace (le contour se dessine puis se remplit), pousse (grandit depuis le bas),
 *  tombe (tombe et rebondit). boucle : ce qu'elle fait ensuite. contour = seulement le trait. */
export const Forme: React.FC<{type: TypeForme; x: number; y: number; taille?: number; couleur?: string; t0?: number; entree?: Entree; boucle?: Boucle; contour?: boolean; rotation?: number; ombre?: boolean; children?: React.ReactNode}> =
	({type, x, y, taille = 220, couleur = ACCENT, t0 = 0, entree = 'pop', boucle = 'aucune', contour = false, rotation = 0, ombre = true, children}) => {
	const t = useT(), d = chemin(pointsForme(type));
	const k = entree === 'aucune' ? 1 : avance(t, t0, entree === 'trace' ? 0.9 : 0.55, entree === 'tombe' ? 'rebond' : entree === 'trace' ? 'douce' : 'rebond');
	const apres = Math.max(0, t - t0 - 0.6);
	let tr = `rotate(${rotation}deg)`;
	if (entree === 'pop') tr += ` scale(${k})`;
	if (entree === 'pousse') tr += ` scaleY(${k})`;
	if (entree === 'tombe') tr = `translateY(${(1 - k) * -700}px) ` + tr;
	if (boucle === 'tourne') tr += ` rotate(${apres * 40}deg)`;
	if (boucle === 'pulse') tr += ` scale(${1 + Math.sin(apres * 5) * 0.05})`;
	if (boucle === 'flotte') tr = `translateY(${Math.sin(apres * 2) * 16}px) ` + tr;
	if (boucle === 'balance') tr += ` rotate(${Math.sin(apres * 2.4) * 8}deg)`;
	const remplir = entree === 'trace' ? avance(t, t0 + 0.7, 0.35) : 1;
	return (
		<div style={{position: 'absolute', left: x - taille / 2, top: y - taille / 2, width: taille, height: taille, opacity: t >= t0 ? 1 : 0, transform: tr, transformOrigin: entree === 'pousse' ? '50% 100%' : '50% 50%'}}>
			<svg width={taille} height={taille} viewBox="-1.15 -1.15 2.3 2.3" style={{overflow: 'visible', filter: ombre && !contour ? 'drop-shadow(0 18px 26px rgba(0,0,0,.3))' : undefined}}>
				{!contour && <path d={d} fill={couleur} opacity={remplir} />}
				<path d={d} fill="none" stroke={contour ? couleur : 'rgba(0,0,0,.0)'} strokeWidth={0.07} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={entree === 'trace' ? 1 - k : 0} />
				{entree === 'trace' && !contour && <path d={d} fill="none" stroke={couleur} strokeWidth={0.06} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} />}
			</svg>
			{children && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{children}</div>}
		</div>
	);
};

/** une forme qui se transforme en une autre, puis en une autre… : formes[i] est atteinte au temps temps[i]
 *  (le passage dure duree s ; la couleur suit si couleurs est donné) */
export const Morph: React.FC<{formes: TypeForme[]; temps: number[]; x: number; y: number; taille?: number; couleurs?: string[]; duree?: number; t0?: number; rotation?: boolean; children?: React.ReactNode}> =
	({formes, temps, x, y, taille = 360, couleurs, duree = 0.6, t0 = 0, rotation = true, children}) => {
	const t = useT();
	let i = 0;
	while (i < formes.length - 1 && t >= temps[i + 1] - duree) i++;
	const k = i < formes.length - 1 ? 0 : 1;
	const kk = i > 0 ? avance(t, temps[i] - duree, duree, 'douce') : k;
	const A = pointsForme(formes[Math.max(0, i - 1)]), B = pointsForme(formes[i]);
	const m = i === 0 ? A : A.map(([ax, ay], j) => [mix(ax, B[j][0], kk), mix(ay, B[j][1], kk)] as [number, number]);
	const cs = couleurs || formes.map((_, j) => vive(j));
	const couleur = i === 0 ? cs[0] : mixCouleur(cs[i - 1], cs[i], kk);
	const pop = avance(t, t0, 0.5, 'rebond'), tour = rotation && i > 0 ? (1 - Math.abs(kk * 2 - 1)) * 0 + (i - 1 + kk) * 120 : 0;
	return (
		<div style={{position: 'absolute', left: x - taille / 2, top: y - taille / 2, width: taille, height: taille, opacity: t >= t0 ? 1 : 0, transform: `scale(${pop * (1 + 0.08 * Math.sin(kk * Math.PI))}) rotate(${tour}deg)`}}>
			<svg width={taille} height={taille} viewBox="-1.15 -1.15 2.3 2.3" style={{overflow: 'visible', filter: 'drop-shadow(0 20px 30px rgba(0,0,0,.3))'}}>
				<path d={chemin(m)} fill={couleur} />
			</svg>
			{children && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `rotate(${-tour}deg)`}}>{children}</div>}
		</div>
	);
};
const hex = (c: string) => { const m = c.replace('#', ''); const v = m.length === 3 ? m.split('').map((x) => x + x).join('') : m.slice(0, 6); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)); };
/** le mélange de deux couleurs (#rrggbb) */
export const mixCouleur = (a: string, b: string, k: number) => { try { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], k))).join(',')})`; } catch { return k < 0.5 ? a : b; } };

// ───────────────────────────── les tracés, les flèches, les icônes au trait ─────────────────────────────
/** un tracé (le « d » d'un chemin SVG, en pixels de l'écran) qui se dessine de t0 à t0 + duree ; fleche = une pointe au bout */
export const Trace: React.FC<{d: string; t0?: number; duree?: number; couleur?: string; epaisseur?: number; pointille?: boolean; fleche?: [number, number, number]}> =
	({d, t0 = 0, duree = 0.9, couleur, epaisseur = 12, pointille = false, fleche}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'douce'), c = couleur || amb.encre;
	const id = 'tr' + [...(d + t0)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7).toString(36);   // un masque par tracé, même s'il y en a plusieurs à l'écran
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}}>
			{pointille
				? <><mask id={id}><path d={d} fill="none" stroke="#fff" strokeWidth={epaisseur + 6} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} /></mask>
					<path d={d} fill="none" stroke={c} strokeWidth={epaisseur} strokeLinecap="round" strokeDasharray={`${epaisseur * 0.2} ${epaisseur * 2.2}`} mask={`url(#${id})`} /></>
				: <path d={d} fill="none" stroke={c} strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} />}
			{fleche && k > 0.96 && <path d="M -30 -20 L 0 0 L -30 20" fill="none" stroke={c} strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round"
				transform={`translate(${fleche[0]} ${fleche[1]}) rotate(${fleche[2]}) scale(${avance(t, t0 + duree * 0.96, 0.25, 'rebond')})`} />}
		</svg>
	);
};
/** une flèche courbe qui se dessine de « de » vers « vers » (courbure : 0 = droite, + ou − pour tourner d'un côté ou de l'autre) */
export const Fleche: React.FC<{de: [number, number]; vers: [number, number]; courbure?: number; t0?: number; duree?: number; couleur?: string; epaisseur?: number; pointille?: boolean}> =
	({de, vers, courbure = 0.3, t0 = 0, duree = 0.8, couleur, epaisseur = 12, pointille}) => {
	const [x1, y1] = de, [x2, y2] = vers, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
	const cx = mx - dy * courbure, cy = my + dx * courbure, angle = (Math.atan2(y2 - cy, x2 - cx) * 180) / Math.PI;
	return <Trace d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`} t0={t0} duree={duree} couleur={couleur} epaisseur={epaisseur} pointille={pointille} fleche={[x2, y2, angle]} />;
};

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
/** une icône au trait qui se dessine (nom : une clé de ICONES), dans un rond de couleur si rond est donné */
export const IconeTrait: React.FC<{nom: string; x: number; y: number; taille?: number; couleur?: string; t0?: number; duree?: number; rond?: string; epaisseur?: number}> =
	({nom, x, y, taille = 220, couleur, t0 = 0, duree = 0.9, rond, epaisseur = 1.9}) => {
	const t = useT(), amb = useAmbiance(), traits = ICONES[nom] || ICONES.question, c = couleur || (rond ? '#ffffff' : amb.encre);
	const pop = rond ? avance(t, t0, 0.5, 'rebond') : 1, debut = t0 + (rond ? 0.2 : 0);
	return (
		<div style={{position: 'absolute', left: x - taille / 2, top: y - taille / 2, width: taille, height: taille, opacity: t >= t0 ? 1 : 0, transform: `rotate(${(Math.sin((t - t0) * 1.6) * 3).toFixed(2)}deg) scale(${(1 + 0.025 * Math.sin((t - t0) * 2.4)).toFixed(4)})`}}>
			{/* des ondes partent de la pastille, l'une après l'autre */}
			{rond && [0, 1].map((i) => { const p = (((t - t0 - 0.4) / 1.8 + i / 2) % 1 + 1) % 1; return <div key={i} style={{position: 'absolute', inset: 0, borderRadius: 999, border: `${(taille * 0.03).toFixed(1)}px solid ${rond}`, transform: `scale(${(1 + 0.55 * p).toFixed(3)})`, opacity: t - t0 > 0.4 ? 0.5 * (1 - p) * (1 - p) : 0}} />; })}
			{rond && <div style={{position: 'absolute', inset: 0, borderRadius: 999, background: `radial-gradient(circle at 32% 26%, ${mele(rond, '#ffffff', 0.34)}, ${rond} 62%)`, transform: `scale(${pop})`, boxShadow: '0 18px 36px rgba(0,0,0,.28)'}} />}
			<svg width={taille} height={taille} viewBox={rond ? '-4 -4 32 32' : '0 0 24 24'} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
				{traits.map((d, i) => {
					const k = avance(t, debut + (i * duree) / traits.length * 0.8, duree / Math.max(1, traits.length * 0.7), 'douce');
					return <path key={i} d={d} fill="none" stroke={c} strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} />;
				})}
			</svg>
		</div>
	);
};

/** un émoji en couleur dans une pastille ronde qui saute (anneau = un cercle qui s'ouvre autour) */
export const Pastille: React.FC<{e: string; x: number; y: number; taille?: number; couleur?: string; t0?: number; anneau?: boolean; boucle?: Boucle}> =
	({e, x, y, taille = 220, couleur, t0 = 0, anneau = true, boucle = 'flotte'}) => {
	const t = useT(), k = avance(t, t0, 0.55, 'rebond'), apres = Math.max(0, t - t0 - 0.5), c = couleur || vive(Math.round(x + y));
	const dy = boucle === 'flotte' ? Math.sin(apres * 2.2) * 10 : 0, rot = boucle === 'balance' ? Math.sin(apres * 2.6) * 7 : 0, sc = boucle === 'pulse' ? 1 + Math.sin(apres * 5) * 0.04 : 1;
	const a = avance(t, t0 + 0.1, 0.7);
	return (
		<div style={{position: 'absolute', left: x - taille / 2, top: y - taille / 2 + dy, width: taille, height: taille, opacity: t >= t0 ? 1 : 0}}>
			{anneau && <div style={{position: 'absolute', inset: -taille * 0.25 * a, borderRadius: 999, border: `${6 * (1 - a) + 1}px solid ${c}`, opacity: 1 - a}} />}
			<div style={{position: 'absolute', inset: 0, borderRadius: 999, background: c, transform: `scale(${k * sc}) rotate(${rot}deg)`, boxShadow: '0 18px 36px rgba(0,0,0,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
				<EmojiCouleur e={e} taille={taille * 0.55} />
			</div>
		</div>
	);
};

/** une légende pointée : un point sur la chose montrée, un trait qui part de lui et l'étiquette au bout */
export const Pointe: React.FC<{point: [number, number]; vers: [number, number]; texte: string; t0?: number; couleur?: string; taille?: number}> = ({point, vers, texte, t0 = 0, couleur = ACCENT, taille = 40}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, 0.4, 'rebond'), l = avance(t, t0 + 0.15, 0.4, 'douce'), e = avance(t, t0 + 0.45, 0.4, 'rebond');
	const [px, py] = point, [vx, vy] = vers, gauche = vx < px;
	return (
		<>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
				<circle cx={px} cy={py} r={14 * k} fill={couleur} />
				<circle cx={px} cy={py} r={14 + 26 * ((t * 1.2) % 1)} fill="none" stroke={couleur} strokeWidth={3} opacity={t >= t0 + 0.3 ? 1 - ((t * 1.2) % 1) : 0} />
				<path d={`M ${px} ${py} L ${vx} ${vy}`} stroke={couleur} strokeWidth={5} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - l} strokeLinecap="round" />
			</svg>
			<div style={{position: 'absolute', top: vy - taille * 0.85, ...(gauche ? {right: 1080 - vx} : {left: vx}), transform: `scale(${e})`, transformOrigin: gauche ? 'right center' : 'left center',
				background: amb.clair ? '#16142b' : '#ffffff', color: amb.clair ? '#ffffff' : '#16142b', fontFamily: INTER, fontWeight: 800, fontSize: taille, padding: `${taille * 0.35}px ${taille * 0.6}px`, borderRadius: 18, whiteSpace: 'nowrap', boxShadow: '0 12px 30px rgba(0,0,0,.3)'}}>{texte}</div>
		</>
	);
};

// ───────────────────────────── les données ─────────────────────────────
/** des barres qui poussent l'une après l'autre (valeurs : [nom, valeur, couleur?]) ; la valeur s'écrit au bout */
export const Histogramme: React.FC<{valeurs: [string, number, string?][]; y: number; hauteur?: number; t0?: number; pas?: number; apres?: string; horizontal?: boolean; max?: number}> =
	({valeurs, y, hauteur = 620, t0 = 0, pas = 0.25, apres = '', horizontal = false, max}) => {
	const t = useT(), amb = useAmbiance(), M = max || Math.max(...valeurs.map((v) => v[1]));
	if (horizontal) return (
		<div style={{position: 'absolute', left: 90, width: 900, top: y, display: 'flex', flexDirection: 'column', gap: 26}}>
			{valeurs.map(([nom, v, c], i) => {
				const k = avance(t, t0 + i * pas, 0.9, 'sortie');
				return (
					<div key={i} style={{opacity: t >= t0 + i * pas ? 1 : 0}}>
						<div style={{fontFamily: INTER, fontWeight: 800, fontSize: 36, color: amb.encre, marginBottom: 8}}>{nom}</div>
						<div style={{display: 'flex', alignItems: 'center', gap: 18}}>
							<div style={{height: 64, width: `${(v / M) * 700 * k}px`, background: c || vive(i), borderRadius: 14, boxShadow: '0 10px 24px rgba(0,0,0,.25)'}} />
							<div style={{fontFamily: POLICE, fontSize: 52, color: c || vive(i)}}>{Math.round(v * k).toLocaleString('fr-FR')}{apres}</div>
						</div>
					</div>
				);
			})}
		</div>
	);
	const l = Math.min(200, 860 / valeurs.length - 30);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: hauteur, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 30}}>
			{valeurs.map(([nom, v, c], i) => {
				const k = avance(t, t0 + i * pas, 0.9, 'sortie'), h = (v / M) * (hauteur - 170) * k;
				return (
					<div key={i} style={{width: l, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: t >= t0 + i * pas ? 1 : 0}}>
						<div style={{fontFamily: POLICE, fontSize: Math.min(64, l * 0.42), color: c || vive(i), marginBottom: 10}}>{(v * k).toLocaleString('fr-FR', {maximumFractionDigits: v % 1 ? 1 : 0})}{apres}</div>
						<div style={{width: '100%', height: h, background: `linear-gradient(180deg, ${c || vive(i)}, ${mixCouleur(c || vive(i), '#000000', 0.25)})`, borderRadius: '16px 16px 6px 6px', boxShadow: '0 14px 30px rgba(0,0,0,.28)'}} />
						<div style={{marginTop: 14, fontFamily: INTER, fontWeight: 800, fontSize: Math.min(34, l * 0.2), color: amb.encre, textAlign: 'center', height: 90}}>{nom}</div>
					</div>
				);
			})}
		</div>
	);
};

/** une courbe qui se dessine de gauche à droite, un point qui la suit, la surface dessous ; etiquettes = sous l'axe */
export const Courbe: React.FC<{valeurs: number[]; y: number; hauteur?: number; t0?: number; duree?: number; couleur?: string; etiquettes?: string[]; remplir?: boolean; derniere?: string}> =
	({valeurs, y, hauteur = 560, t0 = 0, duree = 1.8, couleur = ACCENT, etiquettes, remplir = true, derniere}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'douce');
	const W = 880, X = 100, mn = Math.min(...valeurs), mx = Math.max(...valeurs), H = hauteur - 120;
	const pts = valeurs.map((v, i) => [X + (i / (valeurs.length - 1)) * W, y + 40 + H - ((v - mn) / (mx - mn || 1)) * H] as [number, number]);
	let d = `M ${pts[0][0]} ${pts[0][1]}`;
	for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += ` C ${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`; }
	const xk = X + W * k, j = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1))), f = k * (pts.length - 1) - j;
	const yk = pts.length > 1 ? mix(pts[j][1], pts[j + 1][1], (1 - Math.cos(f * Math.PI)) / 2) : pts[0][1];
	return (
		<div style={{position: 'absolute', inset: 0, opacity: t >= t0 ? 1 : 0}}>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<defs><linearGradient id="sousCourbe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={couleur} stopOpacity={0.45} /><stop offset="1" stopColor={couleur} stopOpacity={0} /></linearGradient>
					<clipPath id="jusquA"><rect x={0} y={0} width={xk} height={1920} /></clipPath></defs>
				{[0, 1, 2, 3].map((i) => <line key={i} x1={X} x2={X + W} y1={y + 40 + (H * i) / 3} y2={y + 40 + (H * i) / 3} stroke={amb.clair ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.09)'} strokeWidth={2} />)}
				{remplir && <path d={`${d} L ${X + W} ${y + 40 + H} L ${X} ${y + 40 + H} Z`} fill="url(#sousCourbe)" clipPath="url(#jusquA)" />}
				<path d={d} fill="none" stroke={couleur} strokeWidth={10} strokeLinecap="round" clipPath="url(#jusquA)" />
				<circle cx={xk} cy={yk} r={18} fill="#ffffff" stroke={couleur} strokeWidth={8} />
			</svg>
			{etiquettes && etiquettes.map((e, i) => <div key={i} style={{position: 'absolute', top: y + 60 + H, left: X + (i / (etiquettes.length - 1)) * W - 90, width: 180, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 32, color: amb.doux}}>{e}</div>)}
			{derniere && k > 0.97 && <div style={{position: 'absolute', left: Math.min(860, xk) - 120, top: yk - 110, width: 240, textAlign: 'center', fontFamily: POLICE, fontSize: 56, color: couleur, transform: `scale(${avance(t, t0 + duree, 0.35, 'rebond')})`}}>{derniere}</div>}
		</div>
	);
};

/** un camembert (ou un anneau, donut) dont les parts s'ouvrent l'une après l'autre ; parts : [nom, valeur, couleur?] */
export const Camembert: React.FC<{parts: [string, number, string?][]; x?: number; y: number; r?: number; t0?: number; duree?: number; donut?: boolean; centre?: string}> =
	({parts, x = 540, y, r = 300, t0 = 0, duree = 1.4, donut = true, centre}) => {
	const t = useT(), amb = useAmbiance(), total = parts.reduce((s, p) => s + p[1], 0), k = avance(t, t0, duree, 'douce');
	let cumul = 0;
	const arc = (a0: number, a1: number) => { const p = (a: number) => [x + r * Math.cos(a - Math.PI / 2), y + r * Math.sin(a - Math.PI / 2)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M ${x} ${y} L ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1} Z`; };
	return (
		<div style={{position: 'absolute', inset: 0, opacity: t >= t0 ? 1 : 0}}>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, filter: 'drop-shadow(0 20px 30px rgba(0,0,0,.3))'}}>
				<mask id="donut"><rect width={1080} height={1920} fill="#fff" />{donut && <circle cx={x} cy={y} r={r * 0.56} fill="#000" />}</mask>
				<g mask="url(#donut)">
					{parts.map(([, v, c], i) => {
						const a0 = (cumul / total) * 2 * Math.PI * k, a1 = ((cumul + v) / total) * 2 * Math.PI * k; cumul += v;
						return a1 - a0 > 0.001 ? <path key={i} d={arc(a0, a1)} fill={c || vive(i)} stroke={amb.fond} strokeWidth={6} /> : null;
					})}
				</g>
			</svg>
			{centre && <div style={{position: 'absolute', left: x - r, width: 2 * r, top: y - r * 0.2, textAlign: 'center', whiteSpace: 'nowrap', lineHeight: 1, fontFamily: POLICE, fontSize: r * 0.36, color: amb.encre, opacity: avance(t, t0 + duree * 0.7, 0.4)}}>{centre}</div>}
			{(() => { let c2 = 0; return parts.map(([nom, v, c], i) => {
				const mid = ((c2 + v / 2) / total) * 2 * Math.PI - Math.PI / 2; c2 += v;
				const lx = x + Math.cos(mid) * (r + 90), ly = y + Math.sin(mid) * (r + 70), e = avance(t, t0 + duree * ((c2 - v / 2) / total), 0.4, 'rebond');
				return <div key={i} style={{position: 'absolute', left: lx - 150, width: 300, top: ly - 30, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 34, color: c || vive(i), transform: `scale(${e})`}}>{nom}<br /><span style={{fontFamily: POLICE, fontSize: 46}}>{Math.round((v / total) * 100)} %</span></div>;
			}); })()}
		</div>
	);
};

/** une jauge en anneau qui se remplit jusqu'à valeur (0 à 1), avec son texte au centre */
export const Anneau: React.FC<{valeur: number; x?: number; y: number; r?: number; t0?: number; duree?: number; couleur?: string; texte?: string; legende?: string}> =
	({valeur, x = 540, y, r = 240, t0 = 0, duree = 1.4, couleur = ACCENT, texte, legende}) => {
	const t = useT(), amb = useAmbiance(), k = avance(t, t0, duree, 'douce'), p = avance(t, t0, 0.45, 'rebond');
	return (
		<div style={{position: 'absolute', left: x - r - 30, top: y - r - 30, width: 2 * r + 60, height: 2 * r + 60, transform: `scale(${(p * (1 + 0.05 * Math.sin(Math.PI * borne((t - t0 - duree) / 0.35)))).toFixed(4)})`, opacity: t >= t0 ? 1 : 0}}>
			<svg width={2 * r + 60} height={2 * r + 60} style={{transform: 'rotate(-90deg)'}}>
				<circle cx={r + 30} cy={r + 30} r={r} fill="none" stroke={amb.clair ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.1)'} strokeWidth={46} />
				<circle cx={r + 30} cy={r + 30} r={r} fill="none" stroke={couleur} strokeWidth={46} strokeLinecap="round" pathLength={1} strokeDasharray={`${valeur * k} 1`} style={{filter: `drop-shadow(0 0 ${(14 + 6 * Math.sin(t * 3)).toFixed(1)}px ${voile(couleur, 0.55)})`}} />
				{k > 0.01 && <circle cx={r + 30 + r * Math.cos(2 * Math.PI * valeur * k)} cy={r + 30 + r * Math.sin(2 * Math.PI * valeur * k)} r={13} fill="#ffffff" />}
			</svg>
			<div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
				<div style={{fontFamily: POLICE, fontSize: Math.min(r * 0.6, (r * 2.7) / Math.max(4, [...(texte ?? '')].length)), whiteSpace: 'nowrap', color: amb.encre, lineHeight: 1}}>{texte ?? `${Math.round(valeur * 100 * k)} %`}</div>
				{legende && <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 40, color: amb.doux, marginTop: 10, maxWidth: r * 1.5, textAlign: 'center'}}>{legende}</div>}
			</div>
		</div>
	);
};

/** une grille de pictogrammes : total petits personnages (ou émojis), dont les « actifs » premiers s'allument (« 3 sur 10 ») */
export const Pictos: React.FC<{total: number; actifs: number; y: number; colonnes?: number; e?: string; icone?: string; couleur?: string; t0?: number; pas?: number; taille?: number}> =
	({total, actifs, y, colonnes = 5, e, icone = 'personne', couleur = ACCENT, t0 = 0, pas = 0.05, taille = 150}) => {
	const t = useT(), amb = useAmbiance(), lignes = Math.ceil(total / colonnes), ecart = taille * 1.15, x0 = 540 - ((colonnes - 1) * ecart) / 2;
	return (
		<>
			{Array.from({length: total}, (_, i) => {
				const cx = x0 + (i % colonnes) * ecart, cy = y + Math.floor(i / colonnes) * ecart, k = avance(t, t0 + i * pas, 0.4, 'rebond');
				const allume = i < actifs && t >= t0 + total * pas + 0.3 + i * 0.12, kk = avance(t, t0 + total * pas + 0.3 + i * 0.12, 0.3, 'rebond');
				const c = allume ? couleur : (amb.clair ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.22)');
				return (
					<div key={i} style={{position: 'absolute', left: cx - taille / 2, top: cy - taille / 2, width: taille, height: taille, transform: `scale(${k * (allume ? 1 + 0.15 * Math.sin(kk * Math.PI) : 1)})`, opacity: t >= t0 + i * pas ? 1 : 0}}>
						{e ? <div style={{filter: allume ? 'none' : 'grayscale(1) opacity(.35)', textAlign: 'center'}}><EmojiCouleur e={e} taille={taille * 0.8} /></div>
							: <svg width={taille} height={taille} viewBox="0 0 24 24">{(ICONES[icone] || ICONES.personne).map((d, j) => <path key={j} d={d} fill={j === 0 ? c : 'none'} stroke={c} strokeWidth={2.4} strokeLinecap="round" />)}</svg>}
					</div>
				);
			})}
			{lignes > 0 && null}
		</>
	);
};

/** une frise : une ligne qui se trace, et chaque étape (date, texte) qui apparaît sur elle à son temps ; verticale ou à plat */
export const Frise: React.FC<{etapes: [number, string, string][]; y: number; verticale?: boolean; couleur?: string; hauteur?: number}> = ({etapes, y, verticale = true, couleur = ACCENT, hauteur = 840}) => {
	const amb = useAmbiance(), ecrit = amb.clair ? mixCouleur(couleur, '#16142b', 0.45) : couleur;   // sur un fond clair, une date en couleur vive ne se lisait pas
	const t = useT(), fin = etapes[etapes.length - 1]?.[0] ?? 0, k = avance(t, etapes[0]?.[0] ?? 0, Math.max(0.6, fin - (etapes[0]?.[0] ?? 0) + 0.4), 'lin'), ici = etapes.filter((e) => t >= e[0]).length - 1;
	if (!verticale) return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: 400}}>
			<div style={{position: 'absolute', left: 90, top: 150, height: 10, width: 900 * k, background: couleur, borderRadius: 9}} />
			{etapes.map(([te, date, texte], i) => { const x = 90 + (900 * i) / Math.max(1, etapes.length - 1), e = avance(t, te, 0.45, 'rebond'); return (
				<div key={i} style={{position: 'absolute', left: x - 110, width: 220, top: 0, textAlign: 'center', opacity: t >= te ? 1 : 0}}>
					<div style={{fontFamily: POLICE, fontSize: 56, color: ecrit, transform: `translateY(${(1 - e) * 30}px)`}}>{date}</div>
					<div style={{margin: '24px auto 0', width: 44, height: 44, borderRadius: 99, background: '#fff', border: `10px solid ${couleur}`, transform: `scale(${e})`}} />
					<div style={{marginTop: 18, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: amb.encre, transform: `scale(${e})`}}>{texte}</div>
				</div>); })}
		</div>
	);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: hauteur}}>
			<div style={{position: 'absolute', left: 230, top: 0, width: 10, height: hauteur * k, background: couleur, borderRadius: 9}} />
			{etapes.map(([te, date, texte], i) => { const yy = (hauteur * i) / Math.max(1, etapes.length - 1) - 30, e = avance(t, te, 0.45, 'rebond'); return (
				<div key={i} style={{position: 'absolute', left: 0, right: 40, top: yy, display: 'flex', alignItems: 'center', opacity: t >= te ? 1 : 0}}>
					<div style={{width: 200, textAlign: 'right', fontFamily: POLICE, fontSize: 68, color: ecrit, transform: `translateX(${(1 - e) * -40}px)`}}>{date}</div>
					<div style={{width: 50, height: 50, margin: '0 24px 0 6px', borderRadius: 99, background: '#fff', border: `11px solid ${couleur}`, transform: `scale(${(e * (1 + (i === ici ? 0.16 * Math.max(0, Math.sin((t - te) * 5)) : 0))).toFixed(3)})`, boxShadow: i === ici ? `0 0 0 ${(10 + 8 * Math.max(0, Math.sin((t - te) * 5))).toFixed(1)}px ${voile(couleur, 0.35)}` : undefined, flex: 'none'}} />
					<div style={{fontFamily: INTER, fontWeight: 800, fontSize: 56, color: i <= ici ? amb.encre : amb.doux, transform: `translateX(${(1 - e) * 60}px)`, lineHeight: 1.15}}>{texte}</div>
				</div>); })}
		</div>
	);
};

/** des objets mis à l'échelle côte à côte (une fourmi, un homme, une baleine) : chacun grandit jusqu'à sa vraie taille relative */
export const Echelle: React.FC<{items: [string, number, string][]; y: number; t0?: number; pas?: number; hauteurMax?: number}> = ({items, y, t0 = 0, pas = 0.5, hauteurMax = 600}) => {
	const t = useT(), amb = useAmbiance(), M = Math.max(...items.map((i) => i[1]));
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, height: hauteurMax + 120, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 50}}>
			{items.map(([e, v, nom], i) => { const k = avance(t, t0 + i * pas, 0.7, 'rebond'), h = Math.max(50, (v / M) * hauteurMax); return (
				<div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: t >= t0 + i * pas ? 1 : 0}}>
					<div style={{transform: `scale(${k})`, transformOrigin: '50% 100%'}}><EmojiCouleur e={e} taille={h} /></div>
					<div style={{marginTop: 12, fontFamily: INTER, fontWeight: 800, fontSize: 34, color: amb.encre, textAlign: 'center'}}>{nom}</div>
				</div>); })}
		</div>
	);
};

/** une liste dont les lignes arrivent l'une après l'autre (items : [temps, icône (clé de ICONES) ou émoji, texte]) */
export const ListeIcones: React.FC<{items: [number, string, string][]; y: number; taille?: number}> = ({items, y, taille = 52}) => {
	const t = useT(), amb = useAmbiance();
	return (
		<div style={{position: 'absolute', left: 90, right: 90, top: y, display: 'flex', flexDirection: 'column', gap: taille * 0.55}}>
			{items.map(([te, ic, texte], i) => { const k = avance(t, te, 0.5, 'rebond'); return (
				<div key={i} style={{display: 'flex', alignItems: 'center', gap: 28, opacity: t >= te ? 1 : 0, transform: `translateX(${(1 - k) * -120}px)`}}>
					<div style={{width: taille * 1.7, height: taille * 1.7, borderRadius: 999, background: vive(i), flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${k})`}}>
						{ICONES[ic] ? <svg width={taille} height={taille} viewBox="0 0 24 24">{ICONES[ic].map((d, j) => <path key={j} d={d} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />)}</svg> : <EmojiCouleur e={ic} taille={taille * 0.95} />}
					</div>
					<div style={{fontFamily: INTER, fontWeight: 800, fontSize: taille, color: amb.encre, lineHeight: 1.15}}>{texte}</div>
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
			{vite && [3, 2, 1].map((n) => { const q = pose(t - n / 60); return <AbsoluteFill key={n} style={{transform: tr(q), opacity: q.o * 0.18, filter: 'blur(4px)'}}>{children}</AbsoluteFill>; })}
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
/** un passage : à la fin d'un plan, « couvre » recouvre l'écran ; au début du plan suivant, « decouvre » le libère (même type,
 *  même couleur : le spectateur voit un seul mouvement). duree ≈ 0,35 s de chaque côté. */
export const Volet: React.FC<{type?: TypeVolet; sens: 'couvre' | 'decouvre'; t0: number; duree?: number; couleur?: string; x?: number; y?: number}> = ({type = 'balaye', sens, t0, duree = 0.35, couleur = ACCENT, x = 540, y = 960}) => {
	const t = useT(), k0 = avance(t, t0, duree, sens === 'couvre' ? 'entree' : 'sortie'), k = sens === 'couvre' ? k0 : 1 - k0;
	if ((sens === 'couvre' && t < t0) || (sens === 'decouvre' && t > t0 + duree)) return null;
	if (type === 'eclair') return <AbsoluteFill style={{background: '#ffffff', opacity: k * 0.95}} />;
	if (type === 'rond') return <AbsoluteFill style={{background: couleur, clipPath: `circle(${k * 2300}px at ${x}px ${y}px)`}} />;
	if (type === 'rideau') return <><div style={{position: 'absolute', left: 0, top: 0, width: 541 * k, height: 1920, background: couleur}} /><div style={{position: 'absolute', right: 0, top: 0, width: 541 * k, height: 1920, background: couleur}} /></>;
	if (type === 'volets') return <>{[0, 1, 2, 3, 4, 5].map((i) => { const kk = borne(k * 1.6 - (sens === 'couvre' ? i : 5 - i) * 0.12); return <div key={i} style={{position: 'absolute', left: i * 180, top: 0, width: 181, height: 1920, background: i % 2 ? couleur : mixCouleur(couleur, '#000000', 0.15), transform: `scaleY(${kk})`, transformOrigin: i % 2 ? '50% 0' : '50% 100%'}} />; })}</>;
	if (type === 'formes') return <>{[0, 1, 2].map((i) => { const kk = borne(k * 1.5 - (sens === 'couvre' ? i : 2 - i) * 0.25); return <div key={i} style={{position: 'absolute', left: 540 - 1400, top: 960 - 1400, width: 2800, height: 2800, borderRadius: 9999, background: [vive(1), vive(3), couleur][i], transform: `scale(${kk})`}} />; })}</>;
	// balaye : une grande bande penchée qui traverse l'écran
	const pos = sens === 'couvre' ? mix(-2600, -300, k0) : mix(-300, 2000, k0);
	return <div style={{position: 'absolute', left: pos, top: -600, width: 2900, height: 3200, background: couleur, transform: 'rotate(14deg)', boxShadow: '0 0 0 40px rgba(255,255,255,.12)'}} />;
};

/** l'écran partagé : deux panneaux qui arrivent chacun de son côté, avec leur titre (gauche/droite : ce qu'on y montre) */
export const Partage: React.FC<{titreG: string; titreD: string; couleurG?: string; couleurD?: string; t0?: number; gauche?: React.ReactNode; droite?: React.ReactNode; y?: number; hauteur?: number}> =
	({titreG, titreD, couleurG = vive(1), couleurD = vive(3), t0 = 0, gauche, droite, y = 380, hauteur = 860}) => {
	const t = useT(), kg = avance(t, t0, 0.6, 'sortie'), kd = avance(t, t0 + 0.15, 0.6, 'sortie'), v = avance(t, t0 + 0.6, 0.4, 'rebond');
	const panneau = (c: string, titre: string, k: number, cote: 1 | -1, enfant?: React.ReactNode) => (
		<div style={{position: 'absolute', top: y, height: hauteur, width: 470, left: cote < 0 ? 50 : 560, borderRadius: 40, background: c, transform: `translateX(${(1 - k) * cote * 700}px)`, boxShadow: '0 24px 50px rgba(0,0,0,.3)', overflow: 'hidden'}}>
			<div style={{padding: '30px 20px 0', textAlign: 'center', fontFamily: POLICE, fontSize: 58, color: '#fff', lineHeight: 1.05}}>{titre}</div>
			<div style={{position: 'absolute', inset: '140px 0 0 0'}}>{enfant}</div>
		</div>
	);
	return (
		<>
			{panneau(couleurG, titreG, kg, -1, gauche)}
			{panneau(couleurD, titreD, kd, 1, droite)}
			<div style={{position: 'absolute', left: 540 - 70, top: y + hauteur / 2 - 70, width: 140, height: 140, borderRadius: 99, background: '#ffffff', color: '#16142b', fontFamily: POLICE, fontSize: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${v}) rotate(${(1 - v) * -90}deg)`, boxShadow: '0 14px 30px rgba(0,0,0,.35)'}}>VS</div>
		</>
	);
};

// ───────────────────────────── la 3D ─────────────────────────────
/** une carte qui se retourne en 3D au temps tourne : le recto, puis le verso */
export const Carte3D: React.FC<{recto: React.ReactNode; verso: React.ReactNode; tourne: number; x?: number; y: number; largeur?: number; hauteur?: number; couleurR?: string; couleurV?: string; t0?: number}> =
	({recto, verso, tourne, x = 540, y, largeur = 680, hauteur = 760, couleurR = vive(3), couleurV = ACCENT, t0 = 0}) => {
	const t = useT(), k = avance(t, tourne, 0.8, 'rebond'), p = avance(t, t0, 0.5, 'rebond');
	const face = (c: string, contenu: React.ReactNode, dos: boolean) => (
		<div style={{position: 'absolute', inset: 0, borderRadius: 40, background: c, backfaceVisibility: 'hidden', transform: dos ? 'rotateY(180deg)' : undefined, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 30px 60px rgba(0,0,0,.35)', overflow: 'hidden'}}>{contenu}</div>
	);
	return (
		<div style={{position: 'absolute', left: x - largeur / 2, top: y, width: largeur, height: hauteur, perspective: 1600, transform: `scale(${p})`, opacity: t >= t0 ? 1 : 0}}>
			<div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${k * 180}deg)`}}>
				{face(couleurR, recto, false)}{face(couleurV, verso, true)}
			</div>
		</div>
	);
};
/** un cube en 3D qui tourne d'une face à l'autre : faces[i] est montrée au temps temps[i] (4 faces au plus) */
export const Cube: React.FC<{faces: React.ReactNode[]; temps: number[]; x?: number; y: number; cote?: number; couleurs?: string[]}> = ({faces, temps, x = 540, y, cote = 560, couleurs}) => {
	const t = useT();
	let i = 0; while (i < faces.length - 1 && t >= temps[i + 1] - 0.6) i++;
	const k = i > 0 ? avance(t, temps[i] - 0.6, 0.6, 'rebond') : 0, angle = ((i > 0 ? i - 1 : 0) + (i > 0 ? k : 0)) * -90;
	const pop = avance(t, temps[0] ?? 0, 0.5, 'rebond');
	return (
		<div style={{position: 'absolute', left: x - cote / 2, top: y, width: cote, height: cote, perspective: 2200, transform: `scale(${pop})`}}>
			<div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `translateZ(${-cote / 2}px) rotateX(-12deg) rotateY(${angle}deg)`}}>
				{faces.slice(0, 4).map((f, j) => (
					<div key={j} style={{position: 'absolute', inset: 0, borderRadius: 30, background: (couleurs || VIVES)[j % (couleurs || VIVES).length], transform: `rotateY(${j * 90}deg) translateZ(${cote / 2}px)`, backfaceVisibility: 'hidden',
						display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0 0 0 6px rgba(255,255,255,.15)', overflow: 'hidden'}}>{f}</div>
				))}
			</div>
		</div>
	);
};

// ───────────────────────────── les particules ─────────────────────────────
/** une gerbe de particules au temps t0, depuis x, y : confettis (qui retombent), etincelles (qui filent et s'éteignent),
 *  bulles (qui montent), etoiles (qui scintillent autour) */
export const Particules: React.FC<{type?: 'confettis' | 'etincelles' | 'bulles' | 'etoiles'; x?: number; y?: number; t0?: number; nombre?: number; couleurs?: string[]; graine?: number}> =
	({type = 'confettis', x = 540, y = 800, t0 = 0, nombre = 40, couleurs = VIVES, graine = 1}) => {
	const t = useT(), d = t - t0;
	if (d < 0 || d > 3.5) return null;
	return (
		<>
			{Array.from({length: nombre}, (_, i) => {
				const a = alea(i * 3 + graine), b = alea(i * 7 + graine * 5), c = couleurs[i % couleurs.length];
				if (type === 'bulles') { const px = x + (a - 0.5) * 600 + Math.sin(d * 3 + i) * 20, py = y - d * (180 + b * 200), s = 16 + b * 40; return <div key={i} style={{position: 'absolute', left: px, top: py, width: s, height: s, borderRadius: 99, border: `4px solid ${c}`, opacity: borne(1 - d / 3)}} />; }
				if (type === 'etoiles') { const ang = a * 2 * Math.PI, r = 160 + b * 260, s = 20 + b * 30, sc = Math.max(0, Math.sin((d * 3 + a * 6) % Math.PI)); return <div key={i} style={{position: 'absolute', left: x + Math.cos(ang) * r - s / 2, top: y + Math.sin(ang) * r - s / 2, width: s, height: s, background: c, clipPath: 'polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)', transform: `scale(${sc})`, opacity: borne(1 - d / 3.5) }} />; }
				const ang = -Math.PI / 2 + (a - 0.5) * (type === 'etincelles' ? 2 * Math.PI : 2.2), v = (type === 'etincelles' ? 900 : 1300) * (0.45 + b * 0.55);
				const px = x + Math.cos(ang) * v * d, py = y + Math.sin(ang) * v * d + (type === 'confettis' ? 1400 * d * d : 300 * d * d);
				if (type === 'etincelles') return <div key={i} style={{position: 'absolute', left: px, top: py, width: 34, height: 6, borderRadius: 9, background: c, transform: `rotate(${(ang * 180) / Math.PI}deg)`, opacity: borne(1 - d / 0.9), boxShadow: `0 0 12px ${c}`}} />;
				return <div key={i} style={{position: 'absolute', left: px, top: py, width: 22, height: 12 + b * 12, background: c, borderRadius: 3, transform: `rotate(${d * (300 + a * 500)}deg) rotateX(${d * 400 * b}deg)`, opacity: borne(1.4 - d / 2.5)}} />;
			})}
		</>
	);
};

// ───────────────────────────── le téléphone et ses notifications ─────────────────────────────
/** un téléphone dessiné, qui arrive par le bas ; ce qu'on met dedans s'affiche sur son écran (440 × 900 px) */
export const Telephone: React.FC<{x?: number; y?: number; echelle?: number; t0?: number; inclinaison?: number; fondEcran?: string; children?: React.ReactNode}> = ({x = 540, y = 330, echelle = 1, t0 = 0, inclinaison = 0, fondEcran = '#ffffff', children}) => {
	const t = useT(), k = avance(t, t0, 0.7, 'rebond');
	return (
		<div style={{position: 'absolute', left: x - 250 * echelle, top: y, width: 500, height: 980, transformOrigin: '0 0', transform: `scale(${echelle}) translateY(${(1 - k) * 1400}px) rotate(${inclinaison}deg)`, perspective: 1500}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: 70, background: '#15151c', boxShadow: '0 40px 80px rgba(0,0,0,.45), inset 0 0 0 4px #3a3a46'}} />
			<div style={{position: 'absolute', left: 30, top: 40, width: 440, height: 900, borderRadius: 48, background: fondEcran, overflow: 'hidden'}}>{children}</div>
			<div style={{position: 'absolute', left: 190, top: 54, width: 120, height: 34, borderRadius: 30, background: '#15151c'}} />
		</div>
	);
};
/** une notification qui glisse depuis le haut (dans un Telephone, ou en haut de l'écran) */
export const Notif: React.FC<{titre: string; texte: string; e?: string; t0?: number; y?: number; largeur?: number; x?: number}> = ({titre, texte, e = '🔔', t0 = 0, y = 70, largeur = 400, x = 20}) => {
	const t = useT(), k = avance(t, t0, 0.5, 'rebond');
	return (
		<div style={{position: 'absolute', left: x, top: y, width: largeur, transform: `translateY(${(1 - k) * -260}px)`, opacity: t >= t0 ? 1 : 0, background: 'rgba(255,255,255,.97)', borderRadius: 26, padding: '18px 20px', display: 'flex', gap: 16, alignItems: 'center', boxShadow: '0 16px 34px rgba(0,0,0,.25)'}}>
			<div style={{width: 64, height: 64, borderRadius: 16, background: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none'}}><EmojiCouleur e={e} taille={38} /></div>
			<div style={{fontFamily: INTER, color: '#16142b', lineHeight: 1.2}}><div style={{fontWeight: 900, fontSize: 26}}>{titre}</div><div style={{fontWeight: 600, fontSize: 24, opacity: 0.75}}>{texte}</div></div>
		</div>
	);
};

// ───────────────────────────── la fin ─────────────────────────────
/** la fin : la dernière phrase en grand, qui arrive mot par mot, et une gerbe de confettis (confettis=false pour un sujet grave) */
export const FinMotion: React.FC<{texte: string; sous?: string; t0?: number; confettis?: boolean}> = ({texte, sous, t0 = 0.1, confettis = true}) => (
	<>
		<Mots texte={texte} y={640} t0={t0} mode="ressort" taille={110} pas={0.1} />
		{sous && <Mots texte={sous} y={1000} t0={t0 + 0.6} mode="flou" taille={48} police="texte" />}
		{confettis && <Particules type="confettis" y={760} t0={t0 + 0.4} nombre={46} />}
	</>
);
