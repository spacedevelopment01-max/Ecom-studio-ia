// « Tu préfères… ? » : deux choix illustrés, un petit temps pour choisir, puis « Réponds en commentaire ». Jamais de pourcentage de votes :
// on ne sait pas ce que les gens ont choisi. Les temps sont ceux du plan (0 = début du plan).
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : un vrai meuble à deux étages, une couleur par étage. Les deux choix sont
// de vrais objets posés sur leur étagère ; pendant qu'on hésite, l'étagère du milieu monte et descend comme une balance. Aucun halo.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, entre, media, TicTac, SonJeu} from './base';
import {EmojiCouleur} from './emojis';
import {ACCENT} from '../identite';
import {HAUT_PHOTO, pousse} from '../mouvement';
import {borne, doux, rebond, secousse} from '../vie';
import {Emo, OmbreSol, Piece, Plateau, Relief, TitreRelief, Touche, fichierEmo, lch, melange, ton, tailleQuiTient} from '../relief';
import {PIECES} from '../pieces';
import {Boite3D, Chrono, Confettis, Plaque, PlateauJeu, couleursJeu} from './jeu';
import {choisi} from '../absents';

/** les paires de couleurs : [clair, foncé, nom dit en commentaire] pour le haut puis pour le bas */
export const PAIRES_PREFERES: Record<string, {haut: [string, string, string]; bas: [string, string, string]}> = {
	rougebleu: {haut: ['#ff4d5e', '#e8132f', 'ROUGE'], bas: ['#3d86ff', '#1747d6', 'BLEU']},
	violetvert: {haut: ['#b368ff', '#7e22ce', 'VIOLET'], bas: ['#34d17a', '#11893f', 'VERT']},
	orangeturquoise: {haut: ['#ffa23a', '#f2620c', 'ORANGE'], bas: ['#1fd0c8', '#0a8c99', 'TURQUOISE']},
	rosenoir: {haut: ['#ff6fae', '#e0287a', 'ROSE'], bas: ['#3a3f4d', '#12141b', 'NOIR']},
};
const ORDRE = ['rougebleu', 'violetvert', 'orangeturquoise', 'rosenoir'];
const paire = (couleurs?: string, numero?: number) => choisi('palette', PAIRES_PREFERES, couleurs || ORDRE[((numero || 1) - 1) % ORDRE.length], 'rougebleu');

type Dessin = React.ReactNode | ((t: number) => React.ReactNode) | string;
/** un choix : le texte (court) et une illustration : un objet en 3D (`emoji`, ex. '🍔' ; deux objets : '🍕 🍟'), une vraie image (`src`, dans
 *  medias/, montrée dans un cadre), un objet prêt (DESSINS_PREFERES) ou un dessin SVG écrit pour la vidéo (centré sur 0,0, environ ±200) */
export type ChoixPreferes = {texte: string; dessin?: Dessin; src?: string; emoji?: string};
/** les objets prêts à l'emploi : un nom, son objet en 3D ; « 🚫 » en second = on s'en passe */
export const DESSINS_PREFERES: Record<string, string> = {soleil: '☀️', burger: '🍔', chat: '🐱', globe: '🌍', telephone: '📱 🚫', musique: '🎵 🚫'};

/** ce qu'on choisit, debout sur l'étagère (son pied en (0, 0)) : il tombe de haut, s'écrase un peu, se redresse */
const Choix: React.FC<{choix: ChoixPreferes; t: number; debut: number; taille: number; vif?: number; cadre: string}> = ({choix, t, debut, taille, vif = 0, cadre}) => {
	const u = borne((t - debut) / 0.3), c = t - debut - 0.3, tasse = u < 1 ? 0 : Math.exp(-c * 8) * Math.sin(c * 25), haut = 900 * (1 - u * u) + 46 * vif, nom = typeof choix.dessin === 'string' ? DESSINS_PREFERES[choix.dessin] : undefined;
	const objets = (choix.src || (choix.dessin && !nom) ? '' : nom || choix.emoji || '❓').trim(), interdit = / 🚫$/.test(objets), L = objets.replace(/ 🚫$/, '').split(/\s+/).filter(Boolean), n = L.length;
	const tr = `rotate(${(2.2 * Math.sin(t * 1.9 + debut * 3)).toFixed(2)}deg) scale(${(1 + 0.1 * tasse + 0.05 * vif).toFixed(4)}, ${(1 - 0.13 * tasse + 0.05 * vif).toFixed(4)})`;
	return (
		<>
			<OmbreSol l={taille * (0.84 - 0.24 * borne(haut / 300))} h={taille * 0.13} force={u * (0.62 - 0.4 * borne(haut / 300))} />
			<div style={{position: 'absolute', left: -taille / 2, top: -taille - haut, width: taille, height: taille, opacity: borne((t - debut) / 0.04), transformOrigin: '50% 97%', transform: tr}}>
				{choix.src || (choix.dessin && !nom) ? <Piece nom="vitrine" l={taille} h={taille * 0.94} e={0.62} teintes={['#ffffff', cadre]} style={{position: 'absolute', left: 0, top: taille * 0.05}} fond={
					choix.src ? <div style={{position: 'absolute', inset: 0, background: '#120d1c'}}>{/\.(mp4|webm|mov)$/i.test(choix.src) ? <OffthreadVideo src={media(choix.src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <Img src={media(choix.src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO, transform: `scale(${(1.06 + pousse(t, 0.014)).toFixed(5)})`}} />}</div>
						: <div style={{position: 'absolute', inset: 0, background: cadre}}><svg data-decor="1" width="100%" height="100%" viewBox="-235 -225 470 450" style={{overflow: 'visible'}}>{typeof choix.dessin === 'function' ? (choix.dessin as (t: number) => React.ReactNode)(t) : choix.dessin}</svg></div>} />
					: L.map((e, i) => { const k = n > 1 ? taille * (n > 2 ? 0.56 : 0.68) : taille, x = n > 1 ? (i - (n - 1) / 2) * taille * (n > 2 ? 0.4 : 0.48) : 0; return <div key={i} style={{position: 'absolute', left: taille / 2 - k / 2 + x, top: taille * 1.0 - k * 0.965 - (n > 2 && i === 1 ? k * 0.32 : 0), zIndex: n > 2 && i === 1 ? 0 : 1}}>{fichierEmo(e) ? <Emo e={e} taille={k} /> : <div style={{width: k, height: k, display: 'grid', placeItems: 'end center'}}><EmojiCouleur e={e} taille={k * 0.8} /></div>}</div>; })}
				{interdit && <div style={{position: 'absolute', left: taille * 0.56, top: taille * 0.5, zIndex: 3, transform: `scale(${rebond(borne((t - debut - 0.34) / 0.34)).toFixed(4)}) rotate(${(4 * Math.sin(t * 5)).toFixed(2)}deg)`, filter: 'drop-shadow(0 10px 8px rgba(10,5,24,.35))'}}><Emo e="🚫" taille={taille * 0.46} /></div>}
			</div>
		</>
	);
};
/** tant qu'un choix n'est pas dit, son étagère n'est pas vide : un grand point d'interrogation, qui saute quand l'objet arrive */
const Mystere: React.FC<{t: number; jusqua: number; taille: number}> = ({t, jusqua, taille}) => {
	if (jusqua < 0.3 || t > jusqua + 0.3) return null;
	const s = borne((t - jusqua + 0.06) / 0.3);
	return <div style={{position: 'absolute', left: -150, top: -taille * 0.98, width: 300, height: taille, display: 'grid', placeItems: 'end center', transformOrigin: '50% 100%', transform: `translate(${(s * 260).toFixed(1)}px, ${(-260 * Math.sin(Math.PI * Math.min(1, s * 1.2)) + 700 * s * s).toFixed(1)}px) rotate(${(6 * Math.sin(t * 3.2) + 120 * s).toFixed(1)}deg)`}}><OmbreSol l={210 * (1 - s)} h={40} style={{left: 150 - 105 * (1 - s), top: taille - 34}} /><Relief texte="?" taille={taille * 0.92} ep={34} ombre={20} /></div>;
};
/** la couleur d'un mur : assez foncée pour que les lettres blanches s'y lisent, sauf l'orange et le jaune, qui vireraient au brun */
const teinteMur = (cl: [string, string, string]) => { const [L, , H] = lch(cl[0]), d = ((H * 180) / Math.PI + 360) % 360; return ton(cl[0], Math.min(d > 38 && d < 112 ? 0.71 : 0.62, L), 1.08); };
/** l'étagère : une vraie planche, vue un peu d'en haut ; `y` = la ligne où les objets posent */
const Etagere: React.FC<{y: number; couleur: string}> = ({y, couleur}) => { const F = PIECES.planche, e = 0.92; return <Piece nom="planche" l={1240} h={F.face![3] * e} e={e} teintes={[couleur]} style={{position: 'absolute', left: -80, top: y - (F.pied![1] - F.face![1]) * e}} />; };
const EPAISSEUR = () => { const F = PIECES.planche; return (F.face![1] + F.face![3] - F.pied![1]) * 0.92; };
const tailleTexte = (s: string) => tailleQuiTient(s, 500, s.length > 30 ? 92 : 112, 4);
/** un dilemme. tHaut / tBas : quand la voix commence chaque choix ; compteA : début de la pause (pauses.json) pour choisir. */
export const Dilemme: React.FC<{haut: ChoixPreferes; bas: ChoixPreferes; numero?: number; total?: number; couleurs?: string; tHaut?: number; tBas?: number;
	compteA?: number; reflexion?: number; titre?: string; appel?: string}> = ({haut, bas, numero, total, couleurs, tHaut = 0, tBas = 1.6, compteA = 3, reflexion = 3, titre = 'Tu préfères…', appel = 'Réponds en commentaire'}) => {
	const t = useT(), P = paire(couleurs, numero), fin = compteA + reflexion, pendant = t >= compteA && t < fin;
	const haut0 = tHaut < 0.2 ? -0.8 : tHaut;   // 3.33 : un choix dit dès le début est déjà là à la première image (elle ne montrait qu'une moitié vide)
	const kt = ressort(t, -0.2, 200, 12), ko = ressort(t, Math.max(-0.4, tBas - 0.35), 160, 11), ka = ressort(t, fin, 200, 12);
	// le temps de choisir : la balance penche d'un côté puis de l'autre, de plus en plus vite
	const x = Math.max(0, t - compteA), ang = 2 * Math.PI * (0.9 * x + 0.45 * x * x), bal = pendant ? Math.sin(ang) : 0;
	const ombreH = pendant ? 0.34 * (0.5 - 0.5 * bal) : 0, ombreB = pendant ? 0.34 * (0.5 + 0.5 * bal) : 0;
	const ligne = 946 + (pendant ? 58 * bal * doux(x / 0.6) * (1 - doux((x - reflexion + 0.3) / 0.3)) : 5 * Math.sin(t * 1.3)), plancher = 1508;
	const etage = (cl: [string, string, string], h: boolean, ombre: number) => { const c = teinteMur(cl); return (
		<div style={{position: 'absolute', left: 0, width: 1080, top: h ? 0 : ligne, height: h ? ligne : 1920 - ligne, overflow: 'hidden', background: c}}>
			<Plateau nom="cannele" teintes={[c, c, c]} t={t} style={{top: h ? -330 : -200}} />
			<AbsoluteFill style={{background: '#0a0518', opacity: ombre}} />
		</div>); };
	const texte = (ch: ChoixPreferes, de: number, h: boolean) => { const T = tailleTexte(ch.texte), cl = h ? P.haut : P.bas; return (
		<div style={{position: 'absolute', left: h ? 556 : 24, width: 510, top: h ? 318 : ligne + 104, height: h ? ligne - 318 - 60 : plancher - ligne - 110, display: 'flex', alignItems: 'center', transform: `scale(${(1 + (pendant ? 0.05 * (h ? bal : -bal) : 0)).toFixed(4)})`}}>
			<TitreRelief texte={ch.texte} t={t - de} taille={T} l={510} pas={0.07} cote={ton(cl[1], 0.3, 1.1)} />
		</div>); };
	const surface = (h: boolean) => ({position: 'absolute', left: h ? 290 : 786, top: h ? ligne : plancher, width: 0, height: 0} as React.CSSProperties), couleurPlanche = '#f7ead2';
	return (
		<AbsoluteFill style={{background: '#111', transform: secousse(t - fin, 0.8) || (tBas > 0.3 ? secousse(t - tBas - 0.3, 0.5) : '') || undefined}}>
			<TicTac debut={compteA} duree={reflexion} />
			<SonJeu t={fin} son="fin" />
			{etage(P.haut, true, ombreH)}
			{etage(P.bas, false, ombreB)}
			<Etagere y={plancher} couleur={couleurPlanche} />
			<Etagere y={ligne} couleur={couleurPlanche} />
			<div style={surface(true)}><Mystere t={t} jusqua={haut0} taille={460} /><Choix choix={haut} t={t} debut={haut0} taille={548} vif={pendant ? Math.max(0, bal) : 0} cadre={melange(P.haut[0], '#ffffff', 0.62)} /></div>
			{texte(haut, haut0, true)}
			{/* l'objet du bas tombe de derrière l'étagère du milieu, jamais devant elle */}
			<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, clipPath: `inset(${(ligne + EPAISSEUR() - 6).toFixed(1)}px 0 0 0)`}}><div style={surface(false)}><Mystere t={t} jusqua={tBas} taille={390} /><Choix choix={bas} t={t} debut={tBas} taille={462} vif={pendant ? Math.max(0, -bal) : 0} cadre={melange(P.bas[0], '#ffffff', 0.62)} /></div></div>
			{texte(bas, tBas, false)}
			<div style={{position: 'absolute', top: 196, width: 1080, textAlign: 'center'}}>{/* 3.17 (audit) : sous les onglets de l'application */}
				<div style={{display: 'inline-block', transform: `scale(${kt.toFixed(4)})`}}><Plaque teinte="#ffffff" contenu={{padding: '10px 44px 16px'}}><span style={{fontFamily: INTER, fontWeight: 900, fontSize: 64, letterSpacing: -1, color: '#15101f'}}>{titre}</span></Plaque></div>
			</div>
			{numero && total ? <div style={{position: 'absolute', top: 214, right: 40, opacity: kt}}><Plaque teinte={ton(P.haut[1], 0.3, 1)} e={0.36} contenu={{padding: '8px 24px 11px'}}><span style={{fontFamily: INTER, fontWeight: 900, fontSize: 36, color: '#fff'}}>{numero}/{total}</span></Plaque></div> : null}
			{/* « OU », puis le chronomètre à la même place */}
			{t < compteA + 0.12 && <div style={{position: 'absolute', left: 540 - 82, top: ligne - 62, width: 164, height: 164, transform: `scale(${(Math.max(0, ko) * (1 + 0.03 * Math.sin(t * 4))).toFixed(4)}) rotateY(${(90 * borne((t - compteA + 0.06) / 0.16)).toFixed(1)}deg)`}}><Piece nom="pastille" l={164} h={164} e={0.8} teintes={['#ffffff']} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 66, color: '#15101f'}}>OU</div></div>}
			{t >= compteA + 0.06 && t < fin + 0.8 && <div style={{position: 'absolute', left: 540 - 105, top: ligne - 100, transform: `scaleX(${borne((t - compteA - 0.06) / 0.14).toFixed(3)})`}}><Chrono t={t} debut={compteA} duree={reflexion} J={{...couleursJeu(), vif: ACCENT, encre: '#15101f'}} taille={210} son={false} /></div>}
			<Confettis t={t - fin} y={930} couleurs={[P.haut[0], P.bas[0], '#ffffff', ACCENT]} />
			{t >= fin - 0.05 && (
				<div style={{position: 'absolute', top: ligne - 150, left: 0, width: 1080, display: 'flex', justifyContent: 'center', transform: `scale(${ka.toFixed(4)}) rotate(${(-1.4 + Math.sin(t * 3) * 0.5).toFixed(2)}deg)`}}>
					<Boite3D nom="enseigne" l={860} e={0.8} teintes={[ACCENT, '#fff6e2']} contenu={{padding: '30px 40px 34px', gap: 16}}>
						<div style={{display: 'flex', alignItems: 'center', gap: 22}}>{([[P.haut, 0], [P.bas, 1]] as const).map(([c, i]) => <React.Fragment key={i}>{i === 1 && <span style={{fontFamily: INTER, fontWeight: 900, fontSize: 46, color: '#15101f'}}>ou</span>}<Touche l={330} h={104} e={0.6} couleur={c[1]} appui={Math.max(0, Math.sin((t - fin) * 6 + i * Math.PI))}><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: c[2].length > 7 ? 46 : 56, color: '#fff'}}>{c[2]}</div></Touche></React.Fragment>)}</div>
						<div style={{fontFamily: INTER, fontWeight: 900, fontSize: 48, color: '#15101f', textAlign: 'center'}}>{appel}</div>
					</Boite3D>
				</div>
			)}
		</AbsoluteFill>
	);
};

/** la fin : les dilemmes de la vidéo en récapitulatif, et le « code » de couleurs à écrire en commentaire */
export const FinPreferes: React.FC<{dilemmes: {haut: string; bas: string; couleurs?: string}[]; texte?: string; sous?: string}> = ({dilemmes, texte = 'Et toi ?', sous = 'Écris tes couleurs en commentaire'}) => {
	const t = useT(), k2 = ressort(t, 0.1), J = couleursJeu('nuit'), n = dilemmes.length, h = Math.min(170, (560 - 22 * (n - 1)) / n);
	const cle = (c: [string, string, string], mot: string, i: number, j: number) => <Touche l={434} h={h} e={0.7} couleur={c[1]} appui={t > 1 ? borne(1.7 * Math.sin((t - 1) * 3.4 + i * 1.3 + j * Math.PI)) : 0}><div style={{position: 'absolute', inset: 0, padding: '0 20px', display: 'grid', placeItems: 'center', textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: mot.length > 24 ? 36 : 43, lineHeight: 1.08, color: '#fff', textWrap: 'balance'} as React.CSSProperties}>{mot}</div></Touche>;
	return (
		<AbsoluteFill>
			<PlateauJeu nom="cannele" palette="nuit" />
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER}}>
				<div style={{position: 'absolute', top: 190, height: 210, display: 'grid', placeItems: 'center'}}><TitreRelief texte={texte} t={t + 0.5} taille={texte.length > 12 ? 128 : 186} l={1000} cote={ton(J.mur, 0.62, 1)} /></div>
				<div style={{position: 'absolute', top: 422, opacity: Math.min(1, k2 * 1.4), transform: `translateY(${((1 - k2) * 30).toFixed(1)}px)`}}><Plaque teinte={ACCENT} contenu={{padding: '14px 40px 18px'}}><span style={{fontWeight: 900, fontSize: 48, color: '#15101f'}}>{sous}</span></Plaque></div>
				<div style={{position: 'absolute', top: 580, display: 'flex', flexDirection: 'column', gap: 22}}>
					{dilemmes.map((d, i) => {
						const P = paire(d.couleurs, i + 1), kd = ressort(t, 0.12 + i * 0.16);   // 3.34 : plus un écran presque vide à l'arrivée
						return <div key={i} style={{display: 'flex', alignItems: 'center', gap: 16, transform: `translateX(${((1 - kd) * (i % 2 ? 500 : -500)).toFixed(1)}px)`, opacity: Math.min(1, kd * 1.5)}}>{cle(P.haut, d.haut, i, 0)}<span style={{fontWeight: 900, fontSize: 38, color: '#fff'}}>OU</span>{cle(P.bas, d.bas, i, 1)}</div>;
					})}
				</div>
				<div style={{position: 'absolute', top: 1196, display: 'flex', alignItems: 'center', gap: 20, opacity: entre(t, 0.6 + n * 0.16, 0.9 + n * 0.16)}}>
					<div style={{fontWeight: 900, fontSize: 56, color: '#fff', marginRight: 10}}>Ton code :</div>
					{dilemmes.map((d, i) => {
						const P = paire(d.couleurs, i + 1), v = t * 0.95 + i * 0.43, u = v % 1, cote = Math.floor(v) % 2 ? P.haut : P.bas, avant = Math.floor(v) % 2 ? P.bas : P.haut, demi = u < 0.16;
						return <div key={i} style={{position: 'relative', width: 130, height: 130, transform: `perspective(600px) rotateY(${(u < 0.32 ? (demi ? 90 * (u / 0.16) : -90 * (1 - (u - 0.16) / 0.16)) : 0).toFixed(1)}deg)`}}><Piece nom="tuile" l={130} h={130} e={0.7} teintes={[(demi ? avant : cote)[1]]} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 72, color: '#fff'}}>?</div></div>;
					})}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
