// « Tu préfères… ? » : l'écran coupé en deux couleurs vives, deux choix illustrés, « OU » au centre, un petit temps pour
// choisir, puis « Réponds en commentaire ». Jamais de pourcentage de votes : on ne sait pas ce que les gens ont choisi.
// Les temps sont ceux du plan (0 = début du plan).
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, entre, media, TicTac, SonJeu} from './base';
import {EmojiCouleur} from './emojis';
import {ACCENT} from '../identite';
import {HAUT_PHOTO, pousse} from '../mouvement';
import {Eclat, Trame, doux, secousse} from '../vie';

/** les paires de couleurs : [clair, foncé, nom dit en commentaire] pour le haut puis pour le bas */
export const PAIRES_PREFERES: Record<string, {haut: [string, string, string]; bas: [string, string, string]}> = {
	rougebleu: {haut: ['#ff4d5e', '#e8132f', 'ROUGE'], bas: ['#3d86ff', '#1747d6', 'BLEU']},
	violetvert: {haut: ['#b368ff', '#7e22ce', 'VIOLET'], bas: ['#34d17a', '#11893f', 'VERT']},
	orangeturquoise: {haut: ['#ffa23a', '#f2620c', 'ORANGE'], bas: ['#1fd0c8', '#0a8c99', 'TURQUOISE']},
	rosenoir: {haut: ['#ff6fae', '#e0287a', 'ROSE'], bas: ['#3a3f4d', '#12141b', 'NOIR']},
};
const ORDRE = ['rougebleu', 'violetvert', 'orangeturquoise', 'rosenoir'];
const paire = (couleurs?: string, numero?: number) => PAIRES_PREFERES[couleurs || ORDRE[((numero || 1) - 1) % ORDRE.length]] || PAIRES_PREFERES.rougebleu;

type Dessin = React.ReactNode | ((t: number) => React.ReactNode) | string;
/** un choix : le texte (court, 2 lignes au plus) et une illustration : un dessin (SVG centré sur 0,0, environ ±200),
 *  le nom d'un dessin prêt (DESSINS_PREFERES), une vraie image (src, dans medias/) ou un émoji */
export type ChoixPreferes = {texte: string; dessin?: Dessin; src?: string; emoji?: string};

/* ---------- dessins prêts à l'emploi (SVG, centrés sur 0,0) ---------- */
const Rayons: React.FC<{t: number}> = ({t}) => <g fill="#ffb31a" transform={`rotate(${t * 20})`}>{Array.from({length: 12}, (_, i) => <rect key={i} x={-18} y={-210} width={36} height={70} rx={18} transform={`rotate(${i * 30})`} />)}</g>;
const Interdit: React.FC<{t: number}> = ({t}) => <g opacity={0.95} transform={`scale(${1 + 0.03 * Math.sin(t * 4)})`}><circle r={190} fill="none" stroke="#ff2d3d" strokeWidth={30} /><path d="M -134 134 L 134 -134" stroke="#ff2d3d" strokeWidth={30} strokeLinecap="round" /></g>;
export const DESSINS_PREFERES: Record<string, (t: number) => React.ReactNode> = {
	soleil: (t) => (<g>
		<Rayons t={t} /><circle r={125} fill="#ffd23f" /><circle r={125} fill="none" stroke="#ffe680" strokeWidth={10} opacity={0.7} strokeDasharray="120 900" transform="rotate(200)" />
		<path d="M-92 -28 h70 a8 8 0 0 1 8 8 v12 a36 36 0 0 1 -72 0 v-12 a8 8 0 0 1 8 -8 Z M22 -28 h70 a8 8 0 0 1 8 8 v12 a36 36 0 0 1 -72 0 v-12 a8 8 0 0 1 8 -8 Z" fill="#1b1b2e" />
		<path d="M-16 -18 h32" stroke="#1b1b2e" strokeWidth={10} /><path d="M-80 -20 l20 0 M34 -20 l20 0" stroke="#fff" strokeWidth={7} strokeLinecap="round" opacity={0.6} />
		<path d="M-48 45 Q0 95 48 45" fill="none" stroke="#1b1b2e" strokeWidth={12} strokeLinecap="round" /><circle cx={-80} cy={38} r={17} fill="#ff8a5c" opacity={0.7} /><circle cx={80} cy={38} r={17} fill="#ff8a5c" opacity={0.7} />
	</g>),
	burger: (t) => (<g transform={`translate(0 -20) scale(${1 + 0.02 * Math.sin(t * 5)} ${1 - 0.02 * Math.sin(t * 5)})`}>
		<ellipse cx={0} cy={150} rx={210} ry={22} fill="#000" opacity={0.18} />
		<path d="M-180 82 h360 a20 20 0 0 1 20 20 v6 a28 28 0 0 1 -28 28 h-344 a28 28 0 0 1 -28 -28 v-6 a20 20 0 0 1 20 -20Z" fill="#f2a33a" />
		<path d="M-195 40 h390 a20 20 0 0 1 0 40 h-390 a20 20 0 0 1 0 -40Z" fill="#6b3a1f" />
		<path d="M-200 30 L200 30 L170 70 L130 40 L80 82 L30 40 L-30 78 L-80 40 L-130 72 L-175 40 Z" fill="#ffd23f" />
		<path d="M-205 18 q25 -24 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 l0 18 h-400Z" fill="#3fc35a" />
		<path d="M-200 18 C-200 -120 200 -120 200 18 Z" fill="#f7b04a" /><path d="M-150 -20 C-130 -80 -60 -96 0 -98" stroke="#ffd58a" strokeWidth={14} fill="none" strokeLinecap="round" opacity={0.8} />
		<g fill="#fff4d6">{[[-110, -50], [-50, -78], [40, -80], [110, -52], [70, -30], [-20, -40]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={9} ry={5} transform={`rotate(${i * 13 - 20} ${x} ${y})`} />)}</g>
		<circle cx={-45} cy={-22} r={11} fill="#3a1e0e" /><circle cx={45} cy={-22} r={11} fill="#3a1e0e" /><path d="M-26 0 Q0 22 26 0" stroke="#3a1e0e" strokeWidth={9} fill="none" strokeLinecap="round" />
	</g>),
	chat: (t) => {
		const cligne = (t % 2.6) < 0.12 ? 0.15 : 1;
		return (<g transform="translate(-40 30)">
			<path d="M-130 -90 L-150 -215 L-50 -140 Z M130 -90 L150 -215 L50 -140 Z" fill="#f08a2c" stroke="#3a1e0e" strokeWidth={8} strokeLinejoin="round" />
			<path d="M-118 -110 L-132 -180 L-75 -135 Z M118 -110 L132 -180 L75 -135 Z" fill="#ffc2a8" />
			<ellipse rx={165} ry={145} fill="#f59a3a" stroke="#3a1e0e" strokeWidth={8} />
			<path d="M-40 -140 Q-30 -100 -45 -70 M0 -145 V-90 M40 -140 Q30 -100 45 -70" stroke="#c96a1a" strokeWidth={12} fill="none" strokeLinecap="round" />
			<ellipse cx={0} cy={55} rx={95} ry={65} fill="#fff1e0" />
			<ellipse cx={-58} cy={-15} rx={22} ry={28 * cligne} fill="#2d3b1a" /><ellipse cx={58} cy={-15} rx={22} ry={28 * cligne} fill="#2d3b1a" />
			<circle cx={-50} cy={-24} r={7} fill="#fff" opacity={cligne} /><circle cx={66} cy={-24} r={7} fill="#fff" opacity={cligne} />
			<path d="M-16 28 L16 28 L0 46 Z" fill="#ff7a8a" stroke="#3a1e0e" strokeWidth={5} strokeLinejoin="round" />
			<path d="M0 46 Q-20 72 -40 58 M0 46 Q20 72 40 58" stroke="#3a1e0e" strokeWidth={6} fill="none" strokeLinecap="round" />
			<path d="M-70 40 L-185 25 M-70 55 L-185 65 M70 40 L185 25 M70 55 L185 65" stroke="#3a1e0e" strokeWidth={5} strokeLinecap="round" />
			<g transform={`translate(190 -170) rotate(${Math.sin(t * 3) * 4}) scale(${1 + 0.04 * Math.sin(t * 6)})`}>
				<path d="M-110 -55 h220 a30 30 0 0 1 30 30 v60 a30 30 0 0 1 -30 30 h-150 l-45 40 l5 -40 h-30 a30 30 0 0 1 -30 -30 v-60 a30 30 0 0 1 30 -30 Z" fill="#fff" stroke="#3a1e0e" strokeWidth={7} />
				<text x={0} y={22} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={58} fill="#3a1e0e">Salut !</text>
			</g>
		</g>);
	},
	globe: (t) => (<g>
		<circle r={165} fill="#2f8cff" stroke="#0b2a6a" strokeWidth={8} />
		<defs><clipPath id="clipGlobePreferes"><circle r={160} /></clipPath></defs>
		<g clipPath="url(#clipGlobePreferes)">
			<g transform={`translate(${((t * 40) % 330) - 165} 0)`} fill="#3fd17a" stroke="#0b6a3a" strokeWidth={5}>
				{[0, 330].map((d) => <g key={d} transform={`translate(${d - 330} 0)`}><path d="M-60 -120 q60 -20 90 20 q20 40 -30 60 q-40 10 -40 50 q-10 40 -50 20 q-30 -40 -10 -80 q-30 -40 40 -70Z" /><path d="M80 10 q50 -10 60 40 q-10 50 -50 60 q-30 -20 -20 -50 q-20 -30 10 -50Z" /><path d="M150 -110 q40 10 30 40 q-30 10 -40 -10Z" /></g>)}
			</g>
		</g>
		<ellipse rx={165} ry={60} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={4} /><path d="M0 -165 V165" stroke="rgba(255,255,255,.35)" strokeWidth={4} />
		<path d="M-120 -90 Q-90 -130 -40 -140" stroke="#fff" strokeWidth={12} fill="none" strokeLinecap="round" opacity={0.6} />
		{[['Hola', -175, -150, '#ffd23f'], ['Ciao', 190, -120, '#ff6fae'], ['Olá', -190, 150, '#fff'], ['Hallo', 175, 160, '#7dffb0']].map(([m, x, y, c], i) => (
			<g key={i} transform={`translate(${x} ${(y as number) + Math.sin(t * 2.4 + i * 1.6) * 10})`}>
				<rect x={-78} y={-38} width={156} height={72} rx={30} fill={c as string} stroke="#0b2a6a" strokeWidth={6} />
				<text x={0} y={16} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={42} fill="#0b2a6a">{m}</text>
			</g>
		))}
	</g>),
	telephone: (t) => (<g>
		<g transform={`rotate(${-8 + Math.sin(t * 3) * 3})`}>
			<rect x={-100} y={-180} width={200} height={360} rx={36} fill="#1d2233" stroke="#0b0d14" strokeWidth={8} />
			<rect x={-84} y={-150} width={168} height={300} rx={18} fill="#4f7dff" />
			<rect x={-84} y={-150} width={168} height={300} rx={18} fill="url(#ecranTel)" />
			<defs><linearGradient id="ecranTel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8b5cff" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs>
			{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={-64 + (i % 3) * 48} y={-120 + Math.floor(i / 3) * 56} width={34} height={34} rx={10} fill={['#ffd23f', '#ff6fae', '#7dffb0', '#fff', '#ff9f43', '#fff'][i]} />)}
			<rect x={-30} y={-168} width={60} height={10} rx={5} fill="#0b0d14" />
		</g>
		<Interdit t={t} />
	</g>),
	musique: (t) => (<g>
		<g transform={`translate(0 10) rotate(${Math.sin(t * 2.5) * 4})`}>
			<path d="M-150 40 C-150 -150 150 -150 150 40" fill="none" stroke="#1d2233" strokeWidth={30} strokeLinecap="round" />
			<rect x={-185} y={10} width={75} height={140} rx={30} fill="#ff4d5e" stroke="#1d2233" strokeWidth={8} /><rect x={110} y={10} width={75} height={140} rx={30} fill="#ff4d5e" stroke="#1d2233" strokeWidth={8} />
			{[[-30, -40], [40, 20]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y + Math.sin(t * 4 + i * 2) * 12})`} fill="#fff" stroke="#1d2233" strokeWidth={5}><ellipse cx={0} cy={40} rx={24} ry={18} /><rect x={18} y={-40} width={10} height={80} /></g>)}
		</g>
		<Interdit t={t} />
	</g>),
};

const Illustration: React.FC<{choix: ChoixPreferes; t: number; debut: number; taille?: number; mis?: number}> = ({choix, t, debut, taille = 420, mis = 1}) => {
	const k = ressort(t, debut, 190, 10), vit = Math.sin(t * 2.2 + debut * 3);
	const tr = `scale(${Math.max(0, k) * mis}) rotate(${(1 - k) * -25 + vit * 2.5}deg) translateY(${vit * 8}px)`;
	const d = typeof choix.dessin === 'string' ? DESSINS_PREFERES[choix.dessin] : choix.dessin;
	if (choix.src) {
		const video = /\.(mp4|webm|mov)$/i.test(choix.src), st: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO};
		return (
			<div style={{width: taille, height: taille, borderRadius: 999, overflow: 'hidden', border: '12px solid #fff', boxShadow: '0 22px 50px rgba(0,0,0,.35)', transform: tr}}>
				{video ? <OffthreadVideo src={media(choix.src)} muted style={st} /> : <Img src={media(choix.src)} style={{...st, transform: `scale(${1.08 + pousse(t, 0.012)})`}} />}
			</div>
		);
	}
	if (d) return <svg data-decor="1" width={taille} height={taille} viewBox="-230 -230 460 460" style={{overflow: 'visible', transform: tr, filter: 'drop-shadow(0 16px 18px rgba(0,0,0,.25))'}}>{typeof d === 'function' ? (d as (t: number) => React.ReactNode)(t) : d}</svg>;
	return <div style={{transform: tr}}><EmojiCouleur e={choix.emoji || '❓'} taille={taille * 0.52} /></div>;
};

/** tant qu'un choix n'est pas dit, sa moitié n'est pas vide : un grand point d'interrogation qui se balance */
const Mystere: React.FC<{t: number; jusqua: number; y: number}> = ({t, jusqua, y}) => {
	if (jusqua < 0.3 || t > jusqua + 0.3) return null;
	const k = ressort(t, -0.2, 180, 11), sortie = entre(t, jusqua - 0.05, jusqua + 0.25);
	return <div style={{position: 'absolute', left: 540 - 150, top: y - 150, width: 300, height: 300, borderRadius: 999, background: 'rgba(255,255,255,.16)', border: '8px dashed rgba(255,255,255,.55)',
		display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 190, color: '#fff', opacity: 1 - sortie,
		transform: `scale(${k * (1 + 0.05 * Math.sin(t * 5)) * (1 - 0.5 * sortie)}) rotate(${Math.sin(t * 3) * 8}deg)`}}>?</div>;
};
const tailleTexte = (s: string) => (s.length > 40 ? 66 : s.length > 28 ? 76 : 88);
/** un dilemme. tHaut / tBas : quand la voix commence chaque choix ; compteA : début de la pause (pauses.json) pour choisir. */
export const Dilemme: React.FC<{haut: ChoixPreferes; bas: ChoixPreferes; numero?: number; total?: number; couleurs?: string; tHaut?: number; tBas?: number;
	compteA?: number; reflexion?: number; titre?: string; appel?: string}> = ({haut, bas, numero, total, couleurs, tHaut = 0, tBas = 1.6, compteA = 3, reflexion = 3, titre = 'Tu préfères…', appel = 'Réponds en commentaire'}) => {
	const t = useT(), P = paire(couleurs, numero), fin = compteA + reflexion, pendant = t >= compteA && t < fin;
	const haut0 = tHaut < 0.2 ? -0.8 : tHaut;   // 3.33 : un choix dit dès le début est déjà là à la première image (elle ne montrait qu'une moitié vide)
	const kt = ressort(t, -0.2, 200, 12), kh = ressort(t, haut0, 170, 13), kb = ressort(t, tBas, 170, 13), ko = ressort(t, tBas - 0.35, 160, 9), ka = ressort(t, fin, 200, 11);
	// le temps de choisir : la lumière passe d'un côté à l'autre, de plus en plus vite
	const x = Math.max(0, t - compteA), ang = 2 * Math.PI * (0.9 * x + 0.45 * x * x), bal = pendant ? Math.sin(ang) : 0;
	const ombreH = pendant ? 0.3 * (0.5 - 0.5 * bal) : 0, ombreB = pendant ? 0.3 * (0.5 + 0.5 * bal) : 0;
	const r = 92, c = 2 * Math.PI * r, p = Math.min(1, x / reflexion), battement = pendant ? 1 + 0.08 * Math.max(0, 1 - (x % 1) * 4) : 1 + 0.03 * Math.sin(t * 4);
	// 3.34 : le tir à la corde : pendant qu'on choisit, la moitié éclairée gagne du terrain sur l'autre, puis l'inverse, de plus en plus vite
	const ligne = 960 + (pendant ? 74 * bal * doux(x / 0.6) * (1 - doux((x - reflexion + 0.3) / 0.3)) : 6 * Math.sin(t * 1.3)), glisse = ligne - 960;
	const moitie = (cl: [string, string, string], h: boolean, ombre: number) => (
		<div style={{position: 'absolute', left: 0, width: 1080, top: h ? 0 : ligne, height: h ? ligne : 1920 - ligne, overflow: 'hidden', background: `radial-gradient(circle at 45% ${h ? 55 : 45}%, ${cl[0]}, ${cl[1]} 72%)`}}>
			<AbsoluteFill style={{WebkitMaskImage: 'linear-gradient(90deg,#000,transparent 45%,transparent 60%,#000)'} as React.CSSProperties}>
				<Trame t={t} pas={[34, 34]} vx={h ? 14 : -14} style={{backgroundImage: 'radial-gradient(rgba(255,255,255,.13) 3px, transparent 3.5px)', backgroundSize: '34px 34px'}} />
			</AbsoluteFill>
			<AbsoluteFill style={{background: '#000', opacity: ombre}} />
		</div>
	);
	const ecarte = ka * (t >= fin - 0.1 ? 1 : 0) * 34;
	const texte = (ch: ChoixPreferes, k: number, top: number) => (
		<div style={{position: 'absolute', left: 60, width: 960, top, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: tailleTexte(ch.texte), lineHeight: 1.0, letterSpacing: -2, color: '#fff',
			textShadow: '0 8px 0 rgba(0,0,0,.18)', textWrap: 'balance', transform: `translateY(${((1 - k) * 50 + (top < 960 ? -ecarte : ecarte) + glisse).toFixed(2)}px) scale(${(0.9 + 0.1 * k + (pendant ? 0.05 * (top < 960 ? bal : -bal) : 0.01 * Math.sin(t * 2.4 + top))).toFixed(4)})`, opacity: Math.min(1, Math.max(0, k) * 1.6)} as React.CSSProperties}>{ch.texte}</div>
	);
	return (
		<AbsoluteFill style={{background: '#111', transform: secousse(t - fin, 0.8) || (tBas > 0.3 ? secousse(t - tBas - 0.06, 0.45) : '') || undefined}}>
			<TicTac debut={compteA} duree={reflexion} />
			<SonJeu t={fin} son="fin" />
			{moitie(P.haut, true, ombreH)}{moitie(P.bas, false, ombreB)}
			<div style={{position: 'absolute', left: 0, right: 0, top: ligne - 5, height: 10, background: '#fff', boxShadow: pendant ? '0 0 40px rgba(255,255,255,.8)' : undefined}} />
			<div style={{position: 'absolute', top: 196, width: 1080, textAlign: 'center'}}>{/* 3.17 (audit) : sous les onglets de l'application */}
				<span style={{display: 'inline-block', padding: '10px 34px 16px', background: '#fff', color: P.haut[1], borderRadius: 22, fontFamily: INTER, fontWeight: 900, fontSize: 66, letterSpacing: -1,
					transform: `rotate(-2deg) scale(${kt})`, boxShadow: '0 10px 0 rgba(0,0,0,.18)'}}>{titre}</span>
			</div>
			{numero && total ? <div style={{position: 'absolute', top: 214, right: 40, fontFamily: INTER, fontWeight: 900, fontSize: 34, color: '#fff', background: 'rgba(0,0,0,.22)', borderRadius: 999, padding: '6px 20px', opacity: kt}}>{numero}/{total}</div> : null}
			<div style={{position: 'absolute', top: 302 + glisse * 0.6, left: 345, width: 390, height: 390}}><Illustration taille={390} choix={haut} t={t} debut={haut0 + 0.1} mis={pendant && bal > 0 ? 1 + 0.05 * bal : 1} /></div>
			<Mystere t={t} jusqua={haut0} y={480} />
			<Mystere t={t} jusqua={tBas} y={1300} />
			{texte(haut, kh, 700)}
			{texte(bas, kb, 1052)}
			{/* 3.33 : plus petite que celle du haut, pour finir avant la légende des applications (elle en cachait le tiers) */}
			<div style={{position: 'absolute', top: 1212 + glisse * 0.6, left: 375, width: 330, height: 330}}><Illustration taille={330} choix={bas} t={t} debut={tBas + 0.1} mis={pendant && bal < 0 ? 1 - 0.05 * bal : 1} /></div>
			<div style={{position: 'absolute', left: 540 - 105, top: ligne - 105, width: 210, height: 210, transform: `scale(${Math.max(0, ko) * battement * (1 - entre(t, fin - 0.1, fin + 0.15))}) rotate(${(1 - ko) * 200}deg)`}}>
				<svg width={210} height={210} style={{position: 'absolute', inset: 0}}>
					<circle cx={105} cy={105} r={r} fill="none" stroke="rgba(255,255,255,.3)" strokeWidth={14} />
					{t >= compteA - 0.1 && t < fin + 0.3 && <circle cx={105} cy={105} r={r} fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * p} transform="rotate(-90 105 105)" />}
				</svg>
				<div style={{position: 'absolute', left: 30, top: 30, width: 150, height: 150, borderRadius: 999, background: '#fff', display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 58, color: '#111', boxShadow: '0 14px 30px rgba(0,0,0,.3)'}}>OU</div>
			</div>
			<Eclat t={t - fin} y={960} taille={0.95} couleurs={['#ffffff', P.haut[0], P.bas[0], ACCENT, '#ffffff']} />
			{t >= fin - 0.1 && (
				<div style={{position: 'absolute', top: 960 - 95, left: 0, width: 1080, display: 'flex', justifyContent: 'center', transform: `scale(${(ka * (1 + 0.025 * Math.abs(Math.sin((t - fin) * 5)))).toFixed(4)}) rotate(${-2 + Math.sin(t * 4) * 0.8}deg)`}}>
					<div style={{background: '#fff', borderRadius: 40, padding: '18px 44px 22px', textAlign: 'center', boxShadow: '0 18px 40px rgba(0,0,0,.35)', fontFamily: INTER}}>
						<div style={{fontWeight: 900, fontSize: 62, color: '#111', letterSpacing: -1}}><span style={{color: P.haut[1]}}>{P.haut[2]}</span> ou <span style={{color: P.bas[1]}}>{P.bas[2]}</span> ?</div>
						<div style={{fontWeight: 800, fontSize: 38, color: '#333', marginTop: 2}}>{appel}</div>
					</div>
				</div>
			)}
		</AbsoluteFill>
	);
};

/** la fin : les dilemmes de la vidéo en récapitulatif, et le « code » de couleurs à écrire en commentaire */
export const FinPreferes: React.FC<{dilemmes: {haut: string; bas: string; couleurs?: string}[]; texte?: string; sous?: string}> = ({dilemmes, texte = 'Et toi ?', sous = 'Écris tes couleurs en commentaire'}) => {
	const t = useT(), k = ressort(t, -0.15), k2 = ressort(t, 0.1);
	return (
		<AbsoluteFill style={{background: 'radial-gradient(1200px 1000px at 50% 30%, #2a2f45, #0d0f17 75%)', alignItems: 'center', justifyContent: 'center', fontFamily: INTER, paddingBottom: 120}}>
			<Trame t={t} pas={[40, 40]} vy={12} opacity={0.12} style={{backgroundImage: 'radial-gradient(#fff 2px, transparent 2.5px)', backgroundSize: '40px 40px'}} />
			<div style={{fontWeight: 900, fontSize: 180, color: '#fff', letterSpacing: -4, transform: `scale(${k}) rotate(${(1 - k) * -6}deg)`}}>{texte}</div>
			<div style={{marginTop: 10, fontWeight: 800, fontSize: 58, color: ACCENT, width: 980, textAlign: 'center', opacity: k2, transform: `translateY(${(1 - k2) * 30}px)`}}>{sous}</div>
			<div style={{marginTop: 70, display: 'flex', flexDirection: 'column', gap: 34, width: 870}}>
				{dilemmes.map((d, i) => {
					const P = paire(d.couleurs, i + 1), kd = ressort(t, 0.12 + i * 0.2);   // 3.34 : plus un écran presque vide à l'arrivée
					return (
						<div key={i} style={{display: 'flex', alignItems: 'center', gap: 16, transform: `translate(${((1 - kd) * (i % 2 ? 400 : -400)).toFixed(2)}px, ${(5 * Math.sin(t * 2.2 + i)).toFixed(2)}px)`, opacity: Math.min(1, kd * 1.5)}}>
							<div style={{flex: 1, background: `linear-gradient(135deg, ${P.haut[0]}, ${P.haut[1]})`, borderRadius: 26, padding: '28px 22px', fontWeight: 900, fontSize: 42, color: '#fff', textAlign: 'center', lineHeight: 1.1}}>{d.haut}</div>
							<div style={{fontWeight: 900, fontSize: 38, color: '#fff'}}>OU</div>
							<div style={{flex: 1, background: `linear-gradient(135deg, ${P.bas[0]}, ${P.bas[1]})`, borderRadius: 26, padding: '28px 22px', fontWeight: 900, fontSize: 42, color: '#fff', textAlign: 'center', lineHeight: 1.1}}>{d.bas}</div>
						</div>
					);
				})}
			</div>
			<div style={{marginTop: 70, display: 'flex', alignItems: 'center', gap: 22, opacity: entre(t, 0.8 + dilemmes.length * 0.25, 1.2 + dilemmes.length * 0.25)}}>
				<div style={{fontWeight: 900, fontSize: 58, color: '#fff'}}>Ton code :</div>
				{dilemmes.map((d, i) => {
					const P = paire(d.couleurs, i + 1), cote = Math.sin(t * 3 + i * 1.3) > 0 ? P.haut : P.bas;
					return <div key={i} style={{width: 100, height: 100, borderRadius: 24, background: cote[1], border: '6px solid #fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 56, color: '#fff'}}>?</div>;
				})}
			</div>
		</AbsoluteFill>
	);
};
