// « A contre B » : l'écran partagé en deux, 3 ou 4 critères dont les barres se remplissent, de VRAIES valeurs vérifiées
// (recettes/faits.md), puis le vainqueur (ou « à toi de juger »). Un seul plan pour tout le duel : les critères arrivent
// aux temps donnés (temps du plan, 0 = début du plan), calés sur la voix (phrases.txt).
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, entre, media, nombreFr} from './base';
import {EmojiCouleur} from './emojis';
import {ACCENT, SUR_ACCENT} from '../identite';
import {pousse} from '../mouvement';

type Dessin = React.ReactNode | ((t: number) => React.ReactNode) | string;
/** un côté du duel. couleurs = [lumière, couleur, ombre] ; dessin : SVG centré sur 0,0 (environ ±220), ou le nom d'un
 *  dessin prêt (DESSINS_DUEL) ; src : une vraie image (dans medias/) ; emoji : en dernier recours */
export type Combattant = {nom: string; sous?: string; dessin?: Dessin; src?: string; emoji?: string; couleurs?: [string, string, string]};
/** un critère. gauche / droite : les vraies valeurs (nombres) ; texteGauche / texteDroite : ce qu'on écrit à la place du nombre
 *  (« 150 à 250 kg ») ou un critère sans nombre (« en groupe ») ; egal : une phrase au centre, sans barres (« les sources ne
 *  sont pas d'accord ») ; environ : « ≈ » devant ; gagnant : qui prend le point (rien = personne). */
export type CritereDuel = {nom: string; t: number; gauche?: number; droite?: number; unite?: string; environ?: boolean; decimales?: number;
	texteGauche?: string; texteDroite?: string; egal?: string; gagnant?: 'gauche' | 'droite' | null};
/** gagnant : 'juger' = « À TOI DE JUGER » (quand rien ne permet de trancher honnêtement), 'egal' = « ÉGALITÉ » */
export type VerdictDuel = {t: number; gagnant: 'gauche' | 'droite' | 'egal' | 'juger'; texte?: string; sous?: string};

const COULEURS_G: [string, string, string] = ['#ffcf5c', '#d9881c', '#5a2c06'];
const COULEURS_D: [string, string, string] = ['#ff9a3c', '#e2580c', '#4a1400'];

/* ---------- dessins prêts (repris de la maquette validée) ---------- */
export const DESSINS_DUEL: Record<string, (t: number) => React.ReactNode> = {
	lion: (t) => {
		const cl = (t % 3.1) < 0.12 ? 0.2 : 1;
		return (<g>
			<path d="M0 -205 L40 -170 L95 -185 L115 -135 L170 -125 L160 -70 L205 -40 L175 5 L200 55 L150 80 L155 135 L100 140 L80 190 L30 165 L0 210 L-30 165 L-80 190 L-100 140 L-155 135 L-150 80 L-200 55 L-175 5 L-205 -40 L-160 -70 L-170 -125 L-115 -135 L-95 -185 L-40 -170 Z" fill="#8a3e12" stroke="#8a3e12" strokeWidth={24} strokeLinejoin="round" transform={`rotate(${Math.sin(t * 1.3) * 3})`} />
			<path d="M0 -165 L35 -135 L80 -145 L95 -105 L140 -95 L132 -50 L165 -25 L140 10 L158 50 L118 70 L120 110 L78 112 L60 150 L22 132 L0 165 L-22 132 L-60 150 L-78 112 L-120 110 L-118 70 L-158 50 L-140 10 L-165 -25 L-132 -50 L-140 -95 L-95 -105 L-80 -145 L-35 -135 Z" fill="#b5541a" stroke="#b5541a" strokeWidth={18} strokeLinejoin="round" />
			<circle cx={-78} cy={-88} r={30} fill="#f2b04a" /><circle cx={78} cy={-88} r={30} fill="#f2b04a" /><circle cx={-78} cy={-88} r={15} fill="#c97a2a" /><circle cx={78} cy={-88} r={15} fill="#c97a2a" />
			<path d="M-105 -40 C-105 -110 105 -110 105 -40 C105 30 70 115 0 118 C-70 115 -105 30 -105 -40 Z" fill="#f2b04a" />
			<path d="M-30 -95 L0 -10 L30 -95 Z" fill="#e39c3a" opacity={0.6} />
			<ellipse cx={-30} cy={58} rx={40} ry={32} fill="#fde7bd" /><ellipse cx={30} cy={58} rx={40} ry={32} fill="#fde7bd" />
			<path d="M-26 18 L26 18 Q26 40 0 50 Q-26 40 -26 18 Z" fill="#4a2414" />
			<path d="M0 50 V72 M0 72 Q-18 88 -34 78 M0 72 Q18 88 34 78" stroke="#4a2414" strokeWidth={6} fill="none" strokeLinecap="round" />
			<g transform={`translate(0 -31) scale(1 ${cl}) translate(0 31)`}>
				<path d="M-68 -30 Q-45 -48 -20 -30 Q-45 -14 -68 -30 Z M68 -30 Q45 -48 20 -30 Q45 -14 68 -30 Z" fill="#2a160c" />
				<circle cx={-40} cy={-32} r={5} fill="#fff" /><circle cx={48} cy={-32} r={5} fill="#fff" />
			</g>
			<path d="M-78 -54 L-22 -44 M78 -54 L22 -44" stroke="#7a3510" strokeWidth={9} strokeLinecap="round" />
		</g>);
	},
	tigre: (t) => {
		const cl = ((t + 1.4) % 3.4) < 0.12 ? 0.2 : 1;
		return (<g>
			<g transform={`rotate(${Math.sin(t * 2) * 4} -108 -128)`}><circle cx={-108} cy={-128} r={44} fill="#1a0d06" /><circle cx={-108} cy={-126} r={36} fill="#ff8c1a" /><circle cx={-108} cy={-128} r={22} fill="#fff3e0" /></g>
			<g transform={`rotate(${-Math.sin(t * 2) * 4} 108 -128)`}><circle cx={108} cy={-128} r={44} fill="#1a0d06" /><circle cx={108} cy={-126} r={36} fill="#ff8c1a" /><circle cx={108} cy={-128} r={22} fill="#fff3e0" /></g>
			<path d="M-160 -20 C-160 -150 160 -150 160 -20 C160 40 190 70 175 100 C140 150 70 175 0 175 C-70 175 -140 150 -175 100 C-190 70 -160 40 -160 -20 Z" fill="#ff8c1a" />
			<path d="M-175 100 C-150 60 -110 50 -70 70 L-40 150 C-90 160 -150 140 -175 100 Z M175 100 C150 60 110 50 70 70 L40 150 C90 160 150 140 175 100 Z" fill="#fff3e0" />
			<ellipse cx={0} cy={105} rx={80} ry={62} fill="#fff3e0" />
			<g fill="#1a0d06">
				<path d="M-12 -150 L12 -150 L6 -90 L-6 -90 Z M-50 -142 L-28 -146 L-24 -100 Z M50 -142 L28 -146 L24 -100 Z" />
				<path d="M-160 -40 L-90 -25 L-160 -10 Z M-165 10 L-100 20 L-165 35 Z M160 -40 L90 -25 L160 -10 Z M165 10 L100 20 L165 35 Z" />
				<path d="M-75 -110 L-40 -95 L-80 -90 Z M75 -110 L40 -95 L80 -90 Z" />
			</g>
			<g transform={`translate(0 -29) scale(1 ${cl}) translate(0 29)`}>
				<path d="M-85 -28 Q-55 -52 -22 -28 Q-55 -8 -85 -28 Z M85 -28 Q55 -52 22 -28 Q55 -8 85 -28 Z" fill="#d9e85a" stroke="#1a0d06" strokeWidth={6} />
				<ellipse cx={-52} cy={-29} rx={6} ry={14} fill="#1a0d06" /><ellipse cx={52} cy={-29} rx={6} ry={14} fill="#1a0d06" />
			</g>
			<path d="M-95 -62 L-25 -46 L-30 -38 L-95 -50 Z M95 -62 L25 -46 L30 -38 L95 -50 Z" fill="#1a0d06" />
			<path d="M-30 50 L30 50 Q30 74 0 84 Q-30 74 -30 50 Z" fill="#e8737a" stroke="#1a0d06" strokeWidth={5} />
			<path d="M0 84 V104 M0 104 Q-20 122 -40 110 M0 104 Q20 122 40 110" stroke="#1a0d06" strokeWidth={6} fill="none" strokeLinecap="round" />
			<g fill="#1a0d06"><circle cx={-45} cy={95} r={4} /><circle cx={-60} cy={105} r={4} /><circle cx={45} cy={95} r={4} /><circle cx={60} cy={105} r={4} /></g>
		</g>);
	},
};
/** la couronne du vainqueur (dessin, pas d'émoji) */
const Couronne: React.FC = () => (
	<svg width={200} height={130} viewBox="-100 -70 200 130">
		<path d="M-80 40 L-90 -40 L-45 0 L0 -60 L45 0 L90 -40 L80 40 Z" fill="#ffd23f" stroke="#7a4a00" strokeWidth={7} strokeLinejoin="round" />
		<rect x={-82} y={36} width={164} height={22} rx={6} fill="#f2a900" stroke="#7a4a00" strokeWidth={7} />
		<circle cx={0} cy={-60} r={11} fill="#ff4d5e" stroke="#7a4a00" strokeWidth={5} /><circle cx={-90} cy={-40} r={9} fill="#3fd0e0" stroke="#7a4a00" strokeWidth={5} /><circle cx={90} cy={-40} r={9} fill="#3fd0e0" stroke="#7a4a00" strokeWidth={5} />
	</svg>
);

const Portrait: React.FC<{c: Combattant; t: number}> = ({c, t}) => {
	const d = typeof c.dessin === 'string' ? DESSINS_DUEL[c.dessin] : c.dessin;
	if (c.src) {
		const st: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover'};
		return <div style={{width: 400, height: 400, borderRadius: 999, overflow: 'hidden', border: `12px solid ${(c.couleurs || COULEURS_G)[0]}`, boxShadow: '0 20px 50px rgba(0,0,0,.5)'}}>
			{/\.(mp4|webm|mov)$/i.test(c.src) ? <OffthreadVideo src={media(c.src)} muted style={st} /> : <Img src={media(c.src)} style={{...st, transform: `scale(${1.08 + pousse(t, 0.01)})`}} />}
		</div>;
	}
	if (d) return <svg width={440} height={440} viewBox="-230 -230 460 460" style={{overflow: 'visible', filter: 'drop-shadow(0 14px 12px rgba(0,0,0,.45))'}}>{typeof d === 'function' ? (d as (t: number) => React.ReactNode)(t) : d}</svg>;
	return <EmojiCouleur e={c.emoji || '❔'} taille={230} />;
};

/** le duel entier. suspense : le moment où « VAINQUEUR ? » arrive (pendant la pause de la voix « Alors, qui gagne ? »). */
export const Duel: React.FC<{gauche: Combattant; droite: Combattant; criteres: CritereDuel[]; titre?: string; mot?: string; suspense?: number; verdict?: VerdictDuel}> = ({gauche, droite, criteres, titre, mot = 'contre', suspense, verdict}) => {
	const t = useT(), G = gauche.couleurs || COULEURS_G, D = droite.couleurs || COULEURS_D;
	const kp = ressort(t, -0.7, 140, 15), kg = ressort(t, -0.5, 180, 16), kd = ressort(t, -0.45, 180, 16), kv = ressort(t, -0.35, 260, 18), kt = ressort(t, -0.6);
	// 3.33 : dès la première image, tout est là (les deux, le « VS », ce qui va être comparé) ; seul le choc bouge, pendant 0,4 s
	const choc = t < 0.4 ? Math.sin(t * 90) * 14 * (0.4 - t) / 0.4 : 0;
	const fini = verdict && t >= verdict.t, attente = suspense != null && t >= suspense && !fini;
	const gagne = (cote: 'gauche' | 'droite') => fini && verdict!.gagnant === cote, perd = (cote: 'gauche' | 'droite') => fini && (verdict!.gagnant === 'gauche' || verdict!.gagnant === 'droite') && verdict!.gagnant !== cote;
	// le côté qui vient de prendre un point saute
	const saut = (cote: 'gauche' | 'droite') => criteres.reduce((s, c) => c.gagnant === cote && t > c.t + 1 ? s + 0.12 * Math.max(0, 1 - (t - c.t - 1) * 2.5) * Math.abs(Math.sin((t - c.t - 1) * 14)) : s, 0);
	const tremble = attente ? Math.sin(t * 40) * 3 : 0;
	const g = gauche.nom.toUpperCase(), d = droite.nom.toUpperCase();
	const ft = Math.min(108, Math.floor(690 / (0.72 * (g.length + d.length))));
	const fn = (s: string) => Math.min(58, Math.floor(400 / (0.74 * s.length)));
	const tampon = fini ? (verdict!.texte || (verdict!.gagnant === 'juger' ? 'À TOI DE JUGER' : verdict!.gagnant === 'egal' ? 'ÉGALITÉ' : 'VAINQUEUR : ' + (verdict!.gagnant === 'gauche' ? g : d))) : 'VAINQUEUR ?';
	const ks = fini ? ressort(t, verdict!.t, 300, 14) : ressort(t, suspense ?? 0, 200, 10);
	return (
		<AbsoluteFill style={{background: '#140b05', overflow: 'hidden', transform: `translate(${choc}px, ${choc * 0.4}px)`}}>
			<div style={{position: 'absolute', top: 0, left: 0, width: 545, height: 1920, transform: `translateX(${(1 - kp) * -600}px)`, filter: perd('gauche') ? 'grayscale(.8) brightness(.55)' : undefined,
				background: `radial-gradient(circle at 50% 30%, ${G[0]}, ${G[1]} 45%, ${G[2]} 100%)`, clipPath: 'polygon(0 0,100% 0,88% 100%,0 100%)'}} />
			<div style={{position: 'absolute', top: 0, right: 0, width: 600, height: 1920, transform: `translateX(${(1 - kp) * 650}px)`, filter: perd('droite') ? 'grayscale(.8) brightness(.55)' : undefined,
				background: `radial-gradient(circle at 45% 30%, ${D[0]}, ${D[1]} 45%, ${D[2]} 100%)`, clipPath: 'polygon(9% 0,100% 0,100% 100%,0 100%)'}}>
				<AbsoluteFill style={{background: 'repeating-linear-gradient(115deg, transparent 0 70px, rgba(0,0,0,.16) 70px 98px)', backgroundPosition: `${t * 30}px 0`}} />
			</div>
			<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,.35), transparent 18%, transparent 40%, rgba(10,5,2,.88) 47%, rgba(10,5,2,.93) 100%)'}} />
			<div style={{position: 'absolute', top: 190, left: 0, width: 1080, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontStyle: 'italic', fontSize: ft, letterSpacing: -3, lineHeight: 1, color: '#fff',
				textShadow: '0 6px 0 rgba(0,0,0,.35)', transform: `translateY(${(1 - kt) * -80}px)`, opacity: Math.min(1, kt * 2), whiteSpace: 'nowrap'}}>
				{titre || <>{g}<span style={{fontSize: Math.round(ft * 0.48), letterSpacing: 0, fontWeight: 800, padding: '0 14px', verticalAlign: 'middle'}}>{mot.toUpperCase()}</span>{d}</>}
			</div>
			{([['gauche', gauche, 30, kg] as const, ['droite', droite, 525, kd] as const]).map(([cote, c, x, k]) => (
				<div key={cote} style={{position: 'absolute', left: x, top: 356, width: 440, height: 440, display: 'grid', placeItems: 'center',
					transform: `scale(${0.93 * Math.max(0, k) * (1 + saut(cote) + (gagne(cote) ? 0.06 : 0)) * (1 + 0.015 * Math.sin(t * 2.5 + (cote === 'gauche' ? 0 : 2)))}) rotate(${(1 - k) * (cote === 'gauche' ? -30 : 30) + tremble}deg)`,
					filter: perd(cote) ? 'grayscale(.9) brightness(.6)' : undefined}}>
					<Portrait c={c} t={t} />
					{gagne(cote) && <div style={{position: 'absolute', top: -52, left: 120, transform: `translateY(${(1 - ressort(t, verdict!.t + 0.3, 200, 9)) * -300 + Math.sin(t * 4) * 6}px) rotate(${cote === 'gauche' ? -8 : 8}deg)`}}><Couronne /></div>}
				</div>
			))}
			<div style={{position: 'absolute', left: 418, top: 492, width: 150, height: 150, borderRadius: 999, background: '#140b05', border: '7px solid #fff', display: 'grid', placeItems: 'center',
				fontFamily: INTER, fontWeight: 900, fontStyle: 'italic', fontSize: 60, letterSpacing: -2, color: '#fff', boxShadow: '0 10px 40px rgba(0,0,0,.6)', transform: `scale(${1 + 2 * (1 - kv)}) rotate(${(1 - kv) * -30}deg)`, opacity: Math.min(1, kv * 3)}}>VS</div>
			{([['gauche', gauche, 30] as const, ['droite', droite, 595] as const]).map(([cote, c, x]) => (
				<div key={cote} style={{position: 'absolute', left: x, top: 806, width: 455, textAlign: 'center', fontFamily: INTER, color: '#fff'}}>
					<div style={{fontWeight: 900, fontSize: fn(c.nom), letterSpacing: 4, textTransform: 'uppercase', lineHeight: 1.1}}>{c.nom}</div>
					{c.sous && <div style={{fontWeight: 600, fontSize: 28, opacity: 0.78, marginTop: 2}}>{c.sous}</div>}
				</div>
			))}
			{/* 3.33 : les valeurs de droite s'arrêtent avant les boutons des applications (x < 950) */}
			<div style={{position: 'absolute', top: 955, left: 76, width: 870}}>
				{criteres.map((c, i) => <LigneCritere key={i} c={c} t={t} G={G} D={D} haut={criteres.length > 3 ? 140 : 170} actif={t >= c.t && t < (criteres[i + 1]?.t ?? (suspense ?? 1e9))} />)}
			</div>
			{(attente || fini) && (
				<div style={{position: 'absolute', top: fini ? 560 : 600, left: 0, width: 1080, display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
					<div style={{border: '10px solid #ff2d3d', borderRadius: 22, padding: '14px 40px', fontFamily: INTER, fontWeight: 900, fontSize: tampon.length > 16 ? 64 : 76, letterSpacing: 1, color: '#ff2d3d', textAlign: 'center',
						background: fini ? 'rgba(255,255,255,.95)' : 'rgba(20,11,5,.85)', boxShadow: 'inset 0 0 0 5px rgba(20,11,5,1), inset 0 0 0 9px #ff2d3d, 0 20px 50px rgba(0,0,0,.5)',
						transform: `rotate(-7deg) scale(${fini ? 2.4 - 1.4 * ks : (0.6 + 0.4 * ks) * (1 + 0.05 * Math.sin(t * 9))})`, opacity: Math.min(1, ks * 2), whiteSpace: 'nowrap'}}>
						{tampon}
						{fini && verdict!.sous && <div style={{fontSize: 36, fontWeight: 800, color: '#140b05', letterSpacing: 0, marginTop: 4}}>{verdict!.sous}</div>}
					</div>
				</div>
			)}
		</AbsoluteFill>
	);
};

const LigneCritere: React.FC<{c: CritereDuel; t: number; G: [string, string, string]; D: [string, string, string]; haut: number; actif: boolean}> = ({c, t, G, D, haut, actif}) => {
	const kl = ressort(t, c.t, 200, 13), p = entre(t, c.t + 0.25, c.t + 1.15), vu = t >= c.t - 0.05;
	const chiffres = c.gauche != null && c.droite != null, max = chiffres ? Math.max(c.gauche!, c.droite!) : 1;
	const val = (v?: number, txt?: string) => txt ? txt : v == null ? '' : `${c.environ ? '≈ ' : ''}${nombreFr(p >= 1 ? v : v * p, c.decimales || 0)}${c.unite ? ' ' + c.unite : ''}`;
	const point = (cote: 'gauche' | 'droite') => c.gagnant === cote && t > c.t + 1.15;
	const kp = ressort(t, c.t + 1.15, 260, 10);
	const badge = (cote: 'gauche' | 'droite') => point(cote) ? <span style={{display: 'inline-block', margin: '0 14px', background: ACCENT, color: SUR_ACCENT, fontSize: 30, borderRadius: 999, padding: '2px 14px', verticalAlign: 'middle',
		transform: `scale(${kp}) translateY(${(1 - kp) * 20}px)`}}>+1</span> : null;
	const valeur = (cote: 'gauche' | 'droite', v?: number, txt?: string) => (
		<div style={{position: 'absolute', top: 44, [cote === 'gauche' ? 'left' : 'right']: 0, fontWeight: 900, fontSize: 46, color: '#fff', whiteSpace: 'nowrap',
			opacity: (txt ? entre(t, c.t + 0.2, c.t + 0.6) : 1) * (c.gagnant && t > c.t + 1.15 && c.gagnant !== cote ? 0.6 : 1), fontVariantNumeric: 'tabular-nums', textAlign: cote === 'gauche' ? 'left' : 'right'} as React.CSSProperties}>
			{cote === 'droite' && badge(cote)}{val(v, txt)}{cote === 'gauche' && badge(cote)}
		</div>
	);
	if (!vu) return (
		// le critère qui va venir : déjà là, en attente (rien de vide, et on a envie de savoir)
		<div style={{position: 'relative', height: haut, fontFamily: INTER, opacity: 0.5}}>
			<div style={{position: 'absolute', top: 0, left: 0, width: 870, textAlign: 'center', fontWeight: 700, fontSize: 32, letterSpacing: 3, textTransform: 'uppercase', color: '#f2dcc4'}}>{c.nom}</div>
			<div style={{position: 'absolute', top: 44, left: 0, fontWeight: 900, fontSize: 46, color: '#fff', transform: `scale(${1 + 0.06 * Math.sin(t * 4)})`}}>?</div>
			<div style={{position: 'absolute', top: 44, right: 0, fontWeight: 900, fontSize: 46, color: '#fff', transform: `scale(${1 + 0.06 * Math.sin(t * 4 + 1)})`}}>?</div>
			<div style={{position: 'absolute', top: 110, left: 0, width: 420, height: 26, borderRadius: 13, background: 'rgba(255,255,255,.12)'}} />
			<div style={{position: 'absolute', top: 110, right: 0, width: 420, height: 26, borderRadius: 13, background: 'rgba(255,255,255,.12)'}} />
		</div>
	);
	return (
		<div style={{position: 'relative', height: haut, opacity: Math.min(1, 0.5 + kl), transform: `translateY(${(1 - kl) * 12}px)`, fontFamily: INTER}}>
			<div style={{position: 'absolute', inset: '-8px -24px 6px', borderRadius: 26, background: '#fff', opacity: actif ? 0.07 : 0}} />
			<div style={{position: 'absolute', top: 0, left: 0, width: 870, textAlign: 'center', fontWeight: 700, fontSize: 32, letterSpacing: 3, textTransform: 'uppercase', color: '#f2dcc4'}}>{c.nom}</div>
			{c.egal && !chiffres ? (
				<div style={{position: 'absolute', top: 48, left: 0, width: 870, textAlign: 'center', fontWeight: 800, fontSize: 40, color: '#fff', opacity: entre(t, c.t + 0.3, c.t + 0.7)}}>{c.egal}</div>
			) : (<>
				{valeur('gauche', c.gauche, c.texteGauche)}
				{valeur('droite', c.droite, c.texteDroite)}
				{chiffres && c.egal && <div style={{position: 'absolute', top: 52, left: 0, width: 870, textAlign: 'center', fontWeight: 800, fontSize: 32, color: '#fff', opacity: entre(t, c.t + 1.1, c.t + 1.4)}}>{c.egal}</div>}
			</>)}
			{chiffres && <>
				<div style={{position: 'absolute', top: 110, left: 0, width: 420, height: 26, borderRadius: 13, background: 'rgba(255,255,255,.12)'}}>
					<div style={{position: 'absolute', right: 0, top: 0, height: 26, borderRadius: 13, width: `${(100 * c.gauche! * p) / max}%`, background: `linear-gradient(90deg, ${G[0]}, ${G[1]})`, boxShadow: point('gauche') ? `0 0 24px ${G[0]}` : undefined}} />
				</div>
				<div style={{position: 'absolute', top: 110, right: 0, width: 420, height: 26, borderRadius: 13, background: 'rgba(255,255,255,.12)'}}>
					<div style={{position: 'absolute', left: 0, top: 0, height: 26, borderRadius: 13, width: `${(100 * c.droite! * p) / max}%`, background: `linear-gradient(90deg, ${D[1]}, ${D[0]})`, boxShadow: point('droite') ? `0 0 24px ${D[0]}` : undefined}} />
				</div>
			</>}
		</div>
	);
};
