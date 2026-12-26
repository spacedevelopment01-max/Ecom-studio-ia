// « Devine avec des émojis » : 4 à 6 devinettes (un pays, un métier, un film, une expression…) écrites en grands émojis,
// un compte à rebours, des cases de lettres, puis la réponse. Les temps sont ceux du plan (0 = début du plan).
// Les émojis viennent de la police libre Noto Color Emoji fournie avec Clap (moteur/public/polices/NotoColorEmoji.ttf,
// licence OFL) : ils sont les mêmes sur Windows, Mac et Linux, quel que soit l'ordinateur qui fait le rendu.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile} from 'remotion';
import {INTER, useT, ressort, entre, TicTac, SonJeu, PiqueDefi, BandeauDefi, Defi, MOTIF} from './base';
import {ID, POLICE_TITRE, fondsChaine} from '../identite';
import {Decor, Eclat, Particules, Reflet, Tension, borne, doux, mele, pose, rebond, secousse, tonsDe, useTempsFilm} from '../vie';

const LILITA_E = POLICE_TITRE;   // 3.17 : la police des titres de la chaîne
/** la famille à mettre sur tout texte qui contient des émojis (avant les polices du système, au cas où) */
export const POLICE_EMOJIS = "ClapEmoji, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
let promesseEmojis: Promise<void> | null = null;
/** charge une seule fois la police d'émojis du kit */
export const chargerEmojis = () => promesseEmojis || (promesseEmojis = new FontFace('ClapEmoji', `url(${staticFile('polices/NotoColorEmoji.ttf')})`)
	.load().then((f) => { (document.fonts as any).add(f); }).catch(() => {}));
/** à appeler dans un composant qui affiche des émojis : le rendu attend que la police soit prête */
export const usePoliceEmojis = () => {
	const [h] = useState(() => delayRender('police des émojis'));
	useEffect(() => { chargerEmojis().then(() => continueRender(h)); }, [h]);
};
/** un émoji (ou une suite d'émojis) en couleur, avec la police du kit. Au-delà de 200 px, l'image devient un peu douce. */
export const EmojiCouleur: React.FC<{e: string; taille?: number; style?: React.CSSProperties}> = ({e, taille = 120, style}) => {
	usePoliceEmojis();
	return <span style={{fontFamily: POLICE_EMOJIS, fontSize: taille, lineHeight: 1, display: 'inline-block', fontWeight: 400, ...style}}>{e}</span>;
};

/** les couleurs des devinettes : [haut, milieu, bas, encre (ombres, compte à rebours)] ; sans palette, elles tournent d'une manche à l'autre */
export const PALETTES_EMOJIS: Record<string, [string, string, string, string]> = {
	braise: ['#ff3d7f', '#ff7a3d', '#ffb42b', '#2a0f4d'], lagon: ['#00c9a7', '#00a3c4', '#2f6bff', '#0b2150'],
	raisin: ['#8b3dff', '#c03bd8', '#ff4f9a', '#250b45'], citron: ['#ffcf24', '#ff9f1a', '#ff5a36', '#3b1306'],
	menthe: ['#3ddc84', '#16b39a', '#0f7ea8', '#062b33'], nuit: ['#3b3bff', '#6a2cf0', '#c02bd8', '#120a3a'],
};
const ORDRE = ['braise', 'lagon', 'raisin', 'citron', 'menthe', 'nuit'];
const choisir = (palette?: string, numero?: number): [string, string, string, string] => {
	// 3.17 : les couleurs de la chaîne (une de ses trois palettes par manche), sinon celles de Clap qui tournent
	const f = fondsChaine(palette || 'manche' + (numero || 1));
	if (f) return [f[1], f[1], f[0], f[0]];
	return PALETTES_EMOJIS[palette || ORDRE[((numero || 1) - 1) % ORDRE.length]] || PALETTES_EMOJIS.braise;
};

/** le fond : dégradé vif et rayons de soleil qui tournent lentement */
export const FondEmojis: React.FC<{palette?: string; numero?: number; centreY?: number}> = ({palette, numero, centreY = 620}) => {
	const t = useT(), [a, b, c, encre] = choisir(palette, numero), film = useTempsFilm(), f = fondsChaine(palette || 'manche' + (numero || 1));
	// 3.34 : le monde du sujet, au bas de l'image (là où la légende des applications se pose), dans les couleurs de la manche
	const tons = f ? tonsDe([f[0], f[1], f[2]]) : {loin: mele(c, encre, 0.14), moyen: mele(c, encre, 0.24), pres: mele(c, encre, 0.38), vif: mele(a, '#ffffff', 0.45), lueur: '#ffffff'};
	return (
		<AbsoluteFill style={{background: `linear-gradient(165deg, ${a} 0%, ${b} 50%, ${c} 100%)`, overflow: 'hidden'}}>
			{/* 3.17 : les rayons, sauf pour une chaîne dont le décor est un motif (points, grille, grain) : elle garde le sien */}
			{!ID || ID.motif === 'lignes' || ID.motif === 'aucun' ? <div style={{position: 'absolute', left: 540 - 1500, top: centreY - 1500, width: 3000, height: 3000, transform: `rotate(${t * 7}deg)`,
				background: 'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,.10) 0 7deg, transparent 7deg 18deg)'}} />
				: <AbsoluteFill style={{opacity: 0.16, ...(MOTIF[ID.motif]?.('#ffffff', t) || {})}} />}
			<AbsoluteFill style={{background: `radial-gradient(900px 700px at ${(50 + 10 * Math.sin(film * 0.5)).toFixed(2)}% 32%, rgba(255,255,255,.2), transparent 70%)`}} />
			<Decor tons={tons} bas={130} />
			<Particules t={film} nombre={16} couleur={mele(a, '#ffffff', 0.55)} force={0.75} />
		</AbsoluteFill>
	);
};

/** des confettis qui jaillissent d'un point pendant 1,4 s (couleurs vives, toujours les mêmes d'un rendu à l'autre) */
const Confettis: React.FC<{debut: number; x?: number; y?: number; nombre?: number}> = ({debut, x = 540, y = 900, nombre = 46}) => {
	const t = useT(), d = t - debut;
	if (d < 0 || d > 1.6) return null;
	const COUL = ['#ffd23f', '#ffffff', '#3ddc84', '#ff4f9a', '#3fd0e0', '#8b3dff'];
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{Array.from({length: nombre}, (_, i) => {
				const ang = (i / nombre) * Math.PI * 2 + (i % 3) * 0.3, v = 700 + ((i * 97) % 500);
				const px = x + Math.cos(ang) * v * d, py = y + Math.sin(ang) * v * d * 0.8 + 900 * d * d;
				return <div key={i} style={{position: 'absolute', left: px, top: py, width: 18, height: i % 2 ? 30 : 18, borderRadius: i % 3 ? 4 : 999,
					background: COUL[i % COUL.length], opacity: Math.max(0, 1 - d / 1.6), transform: `rotate(${d * 720 + i * 40}deg)`}} />;
			})}
		</AbsoluteFill>
	);
};

/** le compte à rebours rond des devinettes (disque foncé, arc blanc, chiffre qui bat) */
const Chrono: React.FC<{debut: number; duree: number; encre: string; taille?: number}> = ({debut, duree, encre, taille = 250}) => {
	const t = useT(), reste = Math.max(0, debut + duree - t), p = Math.min(1, Math.max(0, (t - debut) / duree));
	const n = Math.min(Math.ceil(duree), Math.ceil(reste)), avant = t < debut, k = ressort(t, debut - 0.6, 180, 12);
	const battement = avant ? 1 + 0.03 * Math.sin(t * 5) : 1 + 0.12 * Math.max(0, 1 - ((t - debut) % 1) * 4);
	const r = taille / 2 - 20, c = 2 * Math.PI * r, rouge = !avant && n <= 1;
	const x = avant ? 0 : (t - debut) % 1, an = -Math.PI / 2 + 2 * Math.PI * p;
	return (
		<div style={{width: taille, height: taille, position: 'relative', transform: `scale(${(0.6 + 0.4 * k) * battement})`}}>
			<TicTac debut={debut} duree={duree} />
			<svg width={taille} height={taille} style={{overflow: 'visible'}}>
				{!avant && reste > 0 && <circle cx={taille / 2} cy={taille / 2} r={taille / 2 - 6 + 74 * pose(x / 0.8)} fill="none" stroke={rouge ? '#ff3b5c' : '#fff'} strokeWidth={13 * (1 - x)} opacity={0.75 * (1 - doux(x / 0.75))} />}
				<circle cx={taille / 2} cy={taille / 2} r={taille / 2 - 6} fill={encre} />
				<circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth={20} />
				<circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke={rouge ? '#ff3b5c' : '#fff'} strokeWidth={20} strokeLinecap="round"
					strokeDasharray={c} strokeDashoffset={c * p} transform={`rotate(-90 ${taille / 2} ${taille / 2})`} />
				{!avant && reste > 0 && <circle cx={taille / 2 + r * Math.cos(an)} cy={taille / 2 + r * Math.sin(an)} r={15} fill="#fff" stroke={rouge ? '#ff3b5c' : encre} strokeWidth={5} />}
			</svg>
			<div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: LILITA_E, fontSize: taille * 0.5, color: rouge ? '#ff3b5c' : '#fff', textShadow: `0 7px 0 rgba(0,0,0,.35)`, transform: avant ? undefined : `translateY(${((1 - rebond(x / 0.3)) * -46).toFixed(1)}px)`}}>{avant ? '?' : reste > 0 ? n : '!'}</div>
		</div>
	);
};

const estLettre = (ch: string) => /[0-9A-Za-zÀ-ÖØ-öø-ÿŒœ]/.test(ch);
/** les cases de lettres : vides pendant la devinette, la première lettre de chaque mot peut tomber à mi-temps (indice),
 *  puis toutes les lettres se retournent l'une après l'autre au moment de la réponse */
const Cases: React.FC<{reponse: string; indice?: number | null; revele: number; encre: string}> = ({reponse, indice, revele, encre}) => {
	const t = useT(), mots = reponse.toUpperCase().split(/\s+/).filter(Boolean);
	const n = mots.reduce((s, m) => s + [...m].filter(estLettre).length, 0);
	const largeur = Math.max(44, Math.min(64, Math.floor((830 - (mots.length - 1) * 30) / Math.max(1, n) - 10)));
	let rang = 0;
	return (
		<div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 30, rowGap: 16, width: 850}}>
			{mots.map((m, i) => (
				<div key={i} style={{display: 'flex', gap: 10, alignItems: 'flex-end'}}>
					{[...m].map((ch, j) => {
						if (!estLettre(ch)) return <div key={j} style={{fontFamily: LILITA_E, fontSize: largeur * 0.9, color: '#fff', lineHeight: 1, marginBottom: 6, opacity: entre(t, revele, revele + 0.2)}}>{ch}</div>;
						const r = rang++, debutLettre = revele + r * 0.05, premiere = j === 0;
						const montre = t >= debutLettre || (indice != null && premiere && t >= indice);
						const quand = t >= debutLettre ? debutLettre : indice ?? debutLettre, flip = montre ? Math.min(1, (t - quand) / 0.18) : 0;
						return (
							<div key={j} style={{width: largeur, height: largeur * 1.27, borderRadius: 12, display: 'grid', placeItems: 'center',
								background: montre ? '#fff' : 'rgba(255,255,255,.28)', borderBottom: `8px solid ${montre ? encre : '#fff'}`,
								transform: `rotateX(${(1 - flip) * 90 * (montre ? 1 : 0)}deg) translateY(${(montre ? -26 * Math.sin(Math.PI * borne((t - quand) / 0.32)) : Math.sin(t * 3 + r) * 4).toFixed(2)}px)`,
								fontFamily: LILITA_E, fontSize: largeur * 0.82, color: encre, lineHeight: 1}}>{montre ? ch : ''}</div>
						);
					})}
				</div>
			))}
		</div>
	);
};

/** une devinette. Jamais le titre d'une œuvre ni un nom de marque à l'écran avant la réponse : seulement les émojis.
 *  emojis : 2 à 5 émojis (chaque élément du tableau = un bloc, ex. '🦁', '👑', '🌅').
 *  categorie : ce qu'on devine (« Un métier »), consigne : le titre (« Devine le métier ! »).
 *  compteA : la seconde du plan où commence le compte à rebours = le début de la pause de la voix (pauses.json).
 *  indice : true = la première lettre de chaque mot tombe à mi-temps (pour la devinette la plus dure). */
export const Devinette: React.FC<{emojis: string[]; reponse: string; categorie: string; consigne?: string; numero?: number; total?: number;
	reflexion?: number; compteA?: number; explication?: string; palette?: string; indice?: boolean; appel?: string; defi?: Defi}> = ({
	emojis, reponse, categorie, consigne = 'Devine !', numero, total, reflexion = 3, compteA = 1.4, explication, palette, indice, appel = 'Ta réponse en commentaire', defi}) => {
	usePoliceEmojis();
	const t = useT(), revele = compteA + reflexion, apres = t >= revele, encre = choisir(palette, numero)[3];
	const d0 = defi ? -0.4 : 0, kt = ressort(t, d0 - 0.2, 200, 14), kh = ressort(t, d0 - 0.1, 170, 12), kc = ressort(t, d0, 160, 13);
	const taille = emojis.length <= 3 ? 172 : emojis.length === 4 ? 150 : 124;
	// la dernière seconde : la carte tremble ; à la réponse : elle saute
	const tremble = !apres && t > revele - 1 && t < revele ? Math.sin(t * 60) * 2.2 : 0;
	const saut = apres ? 1 + 0.06 * Math.max(0, 1 - (t - revele) * 3) : 1;
	const kr = ressort(t, revele, 220, 11);
	// 3.34 : pendant qu'on cherche, chaque émoji se détache à son tour (on les lit l'un après l'autre) et le jeu s'approche ; à la réponse, tout repart
	const u = t - compteA, cherche = u >= 0 && !apres, tour = cherche ? Math.floor(u / 0.55) % emojis.length : -1, elan = cherche ? Math.sin(Math.PI * borne((u % 0.55) / 0.55)) : 0;
	const zoom = cherche ? 1 + 0.03 * doux(u / reflexion) : apres ? 1.03 - 0.03 * pose((t - revele) / 0.5) : 1;
	const tailleRep = Math.min(104, Math.floor(1500 / Math.max(6, reponse.length)));
	// 3.17 (audit) : le défi « Tu fais N/N ? » descend sous les onglets de l'application (190 px) et prend la place de l'étiquette
	// sans défi, l'étiquette est elle aussi sous les onglets (190) et tout descend de 40 (essai « Émojis »)
	const dy = defi ? 70 : 40;
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="trouve" />
			<FondEmojis palette={palette} numero={numero} />
			<Tension t={t} debut={compteA} duree={reflexion} />
			{defi && <BandeauDefi defi={defi} />}
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, transform: `${secousse(t - revele, 0.8)} scale(${zoom.toFixed(5)})`, transformOrigin: '50% 40%'}}>
				{!defi && <div style={{position: 'absolute', top: 190, transform: `scale(${kt})`, background: encre, color: '#fff', fontWeight: 800, fontSize: 32, letterSpacing: 4, textTransform: 'uppercase', padding: '12px 30px', borderRadius: 999, whiteSpace: 'nowrap'}}>
					{numero ? `${numero}${total ? '/' + total : ''} · ` : ''}{categorie}
				</div>}
				<div style={{position: 'absolute', top: 222 + dy, width: 980, textAlign: 'center', fontFamily: LILITA_E, fontSize: consigne.length > 16 ? 104 : 124, lineHeight: 1, color: '#fff',
					textShadow: `0 10px 0 ${encre}`, transform: `translateY(${(1 - kh) * -50}px) scale(${0.85 + 0.15 * kh})`, opacity: Math.min(1, kh * 2)}}>{consigne}</div>
				<div style={{position: 'absolute', top: 405 + dy, left: 70, width: 940, height: 360, borderRadius: 56, background: '#fff', boxShadow: `0 18px 0 ${encre}`,
					display: 'flex', alignItems: 'center', justifyContent: 'center', gap: emojis.length > 4 ? 8 : 22,
					transform: `scale(${(0.75 + 0.25 * kc) * saut}) rotate(${tremble}deg)`}}>
					{emojis.map((e, i) => {
						const k = ressort(t, (defi ? -0.6 : 0.05) + i * (defi ? 0.1 : 0.28), 210, 11), vit = Math.sin(t * 2.6 + i * 1.7);   // avec le défi : déjà là
						const bond = apres ? Math.sin(Math.PI * borne((t - revele - i * 0.09) / 0.42)) : 0;
						return <div key={i} style={{transform: `scale(${(k * (1 + (tour === i ? 0.17 * elan : 0) + 0.1 * bond)).toFixed(4)}) rotate(${((1 - k) * -40 + vit * 4 + (tour === i ? 7 * Math.sin(u * 22) * elan : 0)).toFixed(2)}deg) translateY(${(vit * 8 - 58 * bond).toFixed(2)}px)`, filter: `drop-shadow(0 8px 0 rgba(0,0,0,.12))`}}><EmojiCouleur e={e} taille={taille} /></div>;
					})}
				</div>
				{!apres ? (
					<div style={{position: 'absolute', top: 805 + dy}}><Chrono debut={compteA} duree={reflexion} encre={encre} /></div>
				) : (
					<div style={{position: 'absolute', top: 835 + dy, width: 960, display: 'flex', justifyContent: 'center'}}>
						<div style={{background: '#fff', borderRadius: 40, padding: '26px 46px', boxShadow: `0 14px 0 ${encre}`, transform: `rotate(${-3 + 3 * (1 - kr)}deg) scale(${0.4 + 0.6 * kr})`, maxWidth: 880, textAlign: 'center', position: 'relative'}}>
							<div style={{position: 'absolute', inset: 0, borderRadius: 40, overflow: 'hidden'}}><div style={{position: 'absolute', inset: 0, background: mele(encre, '#ffffff', 0.86), transform: `translateX(${(-100 + 100 * pose((t - revele - 0.1) / 0.6)).toFixed(1)}%)`}} /><Reflet t={t - revele - 0.35} force={0.9} /></div>
							<div style={{position: 'relative', fontFamily: LILITA_E, fontSize: tailleRep, lineHeight: 1.02, color: encre}}>{reponse}</div>
							<div style={{position: 'absolute', right: -26, top: -30, width: 74, height: 74, borderRadius: 999, background: '#22c55e', border: '6px solid #fff', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 900, fontSize: 42, transform: `scale(${ressort(t, revele + 0.25, 260, 10)})`}}>✓</div>
						</div>
					</div>
				)}
				{/* l'explication prend la place des cases, au-dessus des sous-titres (la voix la dit : en bas, les sous-titres la cachaient) */}
				<div style={{position: 'absolute', top: 1095 + dy, opacity: explication ? 1 - entre(t, revele + 0.9, revele + 1.2) : 1}}><Cases reponse={reponse} indice={indice ? compteA + reflexion / 2 : null} revele={revele + 0.1} encre={encre} /></div>
				{explication && apres && <div style={{position: 'absolute', top: 1080 + dy, width: 830, textAlign: 'center', opacity: entre(t, revele + 1.1, revele + 1.4)}}>
					<span style={{display: 'inline-block', color: '#fff', fontWeight: 800, fontSize: explication.length > 60 ? 38 : 44, lineHeight: 1.2, textShadow: `0 4px 0 ${encre}`, textWrap: 'balance'} as React.CSSProperties}>{explication}</span>
				</div>}
				<div style={{position: 'absolute', top: 1255 + dy, width: 960, textAlign: 'center'}}>
					{!apres ? (
						<span style={{display: 'inline-block', background: encre, color: '#fff', fontWeight: 800, fontSize: 44, padding: '14px 34px', borderRadius: 999,
							// 3.18 (audit : le sous-titre de la question se posait sur ce bouton) : il arrive après le dernier mot dit, une fois
							// les sous-titres partis (ils restent 0,6 s au plus après le dernier mot, moteur/src/Film.tsx)
							opacity: entre(t, compteA + 0.65, compteA + 0.95), transform: `scale(${1 + 0.04 * Math.sin(t * 8)})`}}>{appel}</span>
					) : null}
				</div>
			</AbsoluteFill>
			<Eclat t={t - revele} y={960} taille={0.8} confettis={false} couleurs={['#ffffff', '#ffe14d', '#ffffff']} />
			<Confettis debut={revele + 0.05} y={900} />
		</AbsoluteFill>
	);
};

/** l'ouverture obligatoire (comme un quiz) : « Tu fais 5/5 ? », avec le vrai nombre de devinettes, dès l'image 0.
 *  Les émojis qui volent autour sont neutres : jamais ceux d'une devinette (ce serait un indice). */
export const IntroEmojis: React.FC<{total: number; defi?: string; theme?: string; reflexion?: number; palette?: string; decor?: string[]; pique?: string}> = ({total, defi, theme, reflexion = 3, palette = 'braise', pique, decor = ['🤔', '🧠', '⏱️', '🎯', '🔥', '✨', '😎', '🤯']}) => {
	usePoliceEmojis();
	// 3.12 : tout est déjà là à l'image 0 (recettes/accroche.md)
	const t = useT(), k = ressort(t, -0.4, 200, 12), k2 = ressort(t, -0.25), encre = choisir(palette)[3], pulse = 1 + 0.04 * Math.sin(t * 6);
	const places = [[150, 250], [540, 170], [930, 260], [330, 420], [760, 430], [170, 1640], [910, 1620], [540, 1760]];
	return (
		<AbsoluteFill>
			<FondEmojis palette={palette} centreY={900} />
			{decor.slice(0, places.length).map((e, i) => {
				const ke = ressort(t, -0.45 + i * 0.04, 160, 10), [x, y] = places[i];
				return <div key={i} style={{position: 'absolute', left: x - 60, top: y - 60 + Math.sin(t * 2 + i) * 18, transform: `translate(${((x - 540) * 0.05 * t).toFixed(1)}px, ${((y - 900) * 0.04 * t).toFixed(1)}px) scale(${(ke * [1.25, 0.8, 1.1, 0.7, 0.9, 1.3, 0.85, 1.15][i] * (1 + 0.05 * t)).toFixed(4)}) rotate(${(Math.sin(t * 1.5 + i * 2) * 12).toFixed(2)}deg)`}}><EmojiCouleur e={e} taille={110} /></div>;
			})}
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: INTER}}>
				{theme && <div style={{background: encre, color: '#fff', fontWeight: 800, fontSize: 36, letterSpacing: 4, textTransform: 'uppercase', padding: '12px 32px', borderRadius: 999, marginBottom: 34, transform: `scale(${k2})`}}>{theme}</div>}
				<div style={{fontFamily: LILITA_E, fontSize: 112, color: '#fff', lineHeight: 1, textShadow: `0 9px 0 ${encre}`, opacity: Math.min(1, k * 1.6), width: 960}}>{defi || 'Tu fais'}</div>
				<div style={{fontFamily: LILITA_E, fontSize: 300, lineHeight: 1, color: '#fff', marginTop: 6, textShadow: `0 16px 0 ${encre}`, transform: `scale(${Math.max(0.2, k) * pulse}) rotate(${(1 - k) * -10}deg)`}}>{total}/{total}<span style={{color: '#ffe14d'}}> ?</span></div>
				{pique ? <PiqueDefi total={total} pique={pique} regle="" k={k2} fond="#fff" encre={encre} police={LILITA_E} /> : <div style={{marginTop: 30, background: '#fff', color: encre, fontWeight: 800, fontSize: 46, padding: '14px 36px', borderRadius: 999, opacity: k2, transform: `translateY(${(1 - k2) * 30}px)`}}>{total} devinettes · {reflexion} secondes chacune</div>}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

/** la fin : « Combien tu en as eu ? », avec le récapitulatif des devinettes (on revient en arrière pour revoir) */
export const FinEmojis: React.FC<{manches?: {emojis: string[]; reponse: string}[]; texte?: string; sous?: string; palette?: string}> = ({manches = [], texte = 'Combien tu en as eu ?', sous = 'Dis-le en commentaire', palette = 'nuit'}) => {
	usePoliceEmojis();
	const t = useT(), k = ressort(t, -0.1), k2 = ressort(t, 0.1), encre = choisir(palette)[3], tour = t > 1.4 && manches.length ? Math.floor((t - 1.4) / 0.6) % manches.length : -1;
	return (
		<AbsoluteFill>
			<FondEmojis palette={palette} centreY={400} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 300, fontFamily: INTER, textAlign: 'center'}}>
				<div style={{fontFamily: LILITA_E, fontSize: 112, lineHeight: 1.02, color: '#fff', width: 960, textWrap: 'balance', textShadow: `0 10px 0 ${encre}`, transform: `scale(${k})`} as React.CSSProperties}>{texte}</div>
				<div style={{marginTop: 28, display: 'inline-flex', alignItems: 'center', gap: 14, background: '#fff', color: encre, fontWeight: 900, fontSize: 50, padding: '14px 36px', borderRadius: 999, opacity: k2, transform: `translateY(${(1 - k2) * 30}px)`}}>
					{sous} <EmojiCouleur e="👇" taille={52} style={{transform: `translateY(${Math.sin(t * 7) * 5}px)`}} />
				</div>
				<div style={{marginTop: 50, display: 'flex', flexDirection: 'column', gap: 18, width: 830}}>
					{manches.map((m, i) => {
						const km = ressort(t, 0.15 + i * 0.16), vu = tour === i ? Math.sin(Math.PI * borne(((t - 1.4) % 0.6) / 0.6)) : 0;
						return (
							<div key={i} style={{display: 'flex', alignItems: 'center', gap: 22, background: `rgba(255,255,255,${(0.16 + 0.16 * vu).toFixed(3)})`, border: '3px solid rgba(255,255,255,.35)', borderRadius: 28, padding: '12px 24px', transform: `translateX(${((1 - km) * (i % 2 ? 300 : -300)).toFixed(1)}px) scale(${(1 + 0.045 * vu).toFixed(4)})`, opacity: Math.min(1, km * 1.5)}}>
								<div style={{width: 56, height: 56, borderRadius: 999, background: encre, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 30, flex: 'none'}}>{i + 1}</div>
								<div style={{flex: 'none', display: 'flex', gap: 6}}>{m.emojis.map((e, j) => <EmojiCouleur key={j} e={e} taille={70} />)}</div>
								<div style={{flex: 1, textAlign: 'right', fontWeight: 900, fontSize: m.reponse.length > 16 ? 38 : 46, color: '#fff'}}>{m.reponse}</div>
							</div>
						);
					})}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
