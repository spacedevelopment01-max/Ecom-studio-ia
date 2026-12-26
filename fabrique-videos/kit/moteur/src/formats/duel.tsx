// « A contre B » : l'écran partagé en deux, 3 ou 4 critères dont les barres se remplissent, de VRAIES valeurs vérifiées
// (recettes/faits.md), puis le vainqueur (ou « à toi de juger »). Un seul plan pour tout le duel : les critères arrivent
// aux temps donnés (temps du plan, 0 = début du plan), calés sur la voix (phrases.txt).
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, entre, media, nombreFr} from './base';
import {EmojiCouleur} from './emojis';
import {ACCENT, SUR_ACCENT} from '../identite';
import {HAUT_PHOTO, pousse} from '../mouvement';
import {Decor, Eclat, Particules, Reflet, Trame, borne, doux, pose, rebond, secousse, tonsDe} from '../vie';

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
		const st: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO};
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
	// 3.34 : chaque point gagné est un coup : les deux se jettent l'un sur l'autre, l'image tremble, et la couleur du gagnant prend du terrain.
	// Entre deux coups, ils se tiennent en garde et feintent, chacun son tour. Rien ne dit qui gagne avant que la voix ne le dise
	const coups = criteres.filter((c) => c.gagnant).map((c) => ({t: c.t + 1.15, g: c.gagnant as 'gauche' | 'droite'})), points = (cote: 'gauche' | 'droite') => coups.filter((c) => c.g === cote && t >= c.t).length;
	const terrain = coups.reduce((s, c) => s + (c.g === 'gauche' ? 1 : -1) * 44 * pose((t - c.t) / 0.5), 0) + 7 * Math.sin(t * 1.4) + (attente ? 26 * Math.sin(t * 6) : 0);
	const dernier = coups.filter((c) => t >= c.t - 0.22).pop(), uc = dernier ? t - dernier.t : 9, assaut = uc < 0 ? doux((uc + 0.22) / 0.22) : uc < 0.5 ? 1 - pose(uc / 0.4) : 0;
	const garde = (cote: 'gauche' | 'droite') => { const h = (t * 0.42 + (cote === 'gauche' ? 0 : 0.5)) % 1, f = h < 0.1 ? doux(h / 0.1) : h < 0.3 ? 1 - doux((h - 0.1) / 0.2) : 0; return (cote === 'gauche' ? 1 : -1) * (24 * f * (fini ? 0 : 1) + 62 * assaut) + (uc >= 0 && uc < 0.6 && dernier!.g !== cote ? (cote === 'gauche' ? -1 : 1) * 46 * Math.sin(Math.PI * borne(uc / 0.6)) : 0); };
	const recul = 1.075 - 0.075 * doux(t / Math.max(1.2, criteres[0]?.t ?? 2)) + (attente || fini ? 0.05 * doux((t - (suspense ?? verdict!.t)) / 1.2) : 0);
	const impact = secousse(uc, 0.9) || (fini ? secousse(t - verdict!.t - 0.05, 1.3) : ''), score = coups.length > 0 && t >= coups[0].t;
	const g = gauche.nom.toUpperCase(), d = droite.nom.toUpperCase();
	const ft = Math.min(108, Math.floor(690 / (0.72 * (g.length + d.length))));
	const fn = (s: string) => Math.min(58, Math.floor(400 / (0.74 * s.length)));
	const tampon = fini ? (verdict!.texte || (verdict!.gagnant === 'juger' ? 'À TOI DE JUGER' : verdict!.gagnant === 'egal' ? 'ÉGALITÉ' : 'VAINQUEUR : ' + (verdict!.gagnant === 'gauche' ? g : d))) : 'VAINQUEUR ?';
	const ks = fini ? ressort(t, verdict!.t, 300, 14) : ressort(t, suspense ?? 0, 200, 10);
	return (
		<AbsoluteFill style={{background: '#140b05', overflow: 'hidden', transform: `translate(${choc}px, ${choc * 0.4}px) ${impact} scale(${recul.toFixed(5)})`, transformOrigin: '540px 190px'}}>
			{/* les deux moitiés, peintes une fois puis seulement déplacées. Celle de droite, penchée, recouvre le bord de celle de gauche (couper les deux
			    en biais avec `clipPath` doublait le temps de montage) */}
			<div style={{position: 'absolute', top: 0, left: -200, width: 745, height: 1920, overflow: 'hidden', willChange: 'transform', transform: `translateX(${((1 - kp) * -600 + terrain).toFixed(2)}px)`, filter: perd('gauche') ? 'grayscale(.8) brightness(.55)' : undefined,
				background: `radial-gradient(circle 1421px at 462px 576px, ${G[0]}, ${G[1]} 45%, ${G[2]} 100%)`}}>
				<Trame t={t} pas={[128 / Math.sin(65 * Math.PI / 180), 0.01]} vx={-26} style={{background: 'repeating-linear-gradient(65deg, transparent 0 90px, rgba(255,255,255,.07) 90px 128px)'}} />
			</div>
			<div style={{position: 'absolute', top: 0, left: 534, width: 746, height: 1920, overflow: 'hidden', willChange: 'transform', transform: `translateX(${((1 - kp) * 650 + terrain).toFixed(2)}px) skewX(-1.61deg)`, transformOrigin: '0 0', filter: perd('droite') ? 'grayscale(.8) brightness(.55)' : undefined,
				background: `radial-gradient(circle 1444px at 234px 576px, ${D[0]}, ${D[1]} 45%, ${D[2]} 100%)`}}>
				<Trame t={t} pas={[98 / Math.sin(115 * Math.PI / 180), 0.01]} vx={30} style={{background: 'repeating-linear-gradient(115deg, transparent 0 70px, rgba(0,0,0,.16) 70px 98px)'}} />
			</div>
			<AbsoluteFill style={{willChange: 'transform', background: 'linear-gradient(180deg, rgba(0,0,0,.35), transparent 18%, transparent 40%, rgba(10,5,2,.88) 47%, rgba(10,5,2,.93) 100%)'}} />
			<Decor tons={tonsDe(['#140b05', G[2], G[1]])} bas={140} />
			<Particules type="braises" t={t} nombre={26} couleur={ACCENT} />
			<div style={{position: 'absolute', top: 190, left: 0, width: 1080, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontStyle: 'italic', fontSize: ft, letterSpacing: -3, lineHeight: 1, color: '#fff',
				textShadow: '0 6px 0 rgba(0,0,0,.35)', transform: `translateY(${(1 - kt) * -80}px)`, opacity: Math.min(1, kt * 2), whiteSpace: 'nowrap'}}>
				{titre || <>{g}<span style={{fontSize: Math.round(ft * 0.48), letterSpacing: 0, fontWeight: 800, padding: '0 14px', verticalAlign: 'middle'}}>{mot.toUpperCase()}</span>{d}</>}
			</div>
			{([['gauche', gauche, 30, kg] as const, ['droite', droite, 525, kd] as const]).map(([cote, c, x, k]) => (
				<div key={cote} style={{position: 'absolute', left: x, top: 356, width: 440, height: 440, display: 'grid', placeItems: 'center',
					transform: `translate(${garde(cote).toFixed(2)}px, ${(-7 * Math.abs(Math.sin(t * 2.1 + (cote === 'gauche' ? 0 : 1.2)))).toFixed(2)}px) scale(${0.93 * Math.max(0, k) * (1 + saut(cote) + (gagne(cote) ? 0.06 : 0)) * (1 + 0.015 * Math.sin(t * 2.5 + (cote === 'gauche' ? 0 : 2)))}) rotate(${(1 - k) * (cote === 'gauche' ? -30 : 30) + tremble}deg)`,
					filter: perd(cote) ? 'grayscale(.9) brightness(.6)' : undefined}}>
					<Portrait c={c} t={t} />
					{gagne(cote) && <div style={{position: 'absolute', top: -52, left: 120, transform: `translateY(${(1 - ressort(t, verdict!.t + 0.3, 200, 9)) * -300 + Math.sin(t * 4) * 6}px) rotate(${cote === 'gauche' ? -8 : 8}deg)`}}><Couronne /></div>}
				</div>
			))}
			<Eclat t={uc} x={493} y={567} taille={0.55} couleurs={['#ffffff', ACCENT, G[0], D[0], '#ffffff']} />
			<div style={{position: 'absolute', left: 418, top: 492, width: 150, height: 150, borderRadius: 999, background: '#140b05', border: '7px solid #fff', display: 'grid', placeItems: 'center',
				fontFamily: INTER, fontWeight: 900, fontStyle: 'italic', fontSize: 60, letterSpacing: -2, color: '#fff', boxShadow: '0 10px 40px rgba(0,0,0,.6)', transform: `scale(${(1 + 2 * (1 - kv) + 0.05 * Math.sin(t * 3.2) + 0.45 * (uc >= 0 ? 1 - pose(uc / 0.4) : 0)).toFixed(4)}) rotate(${(1 - kv) * -30 + 4 * Math.sin(t * 1.7)}deg)`, opacity: Math.min(1, kv * 3)}}>VS</div>
			{/* le score, dès le premier point */}
			{score && <div style={{position: 'absolute', left: 393, top: 660, width: 200, display: 'flex', justifyContent: 'center', gap: 16, fontFamily: INTER, fontWeight: 900, fontSize: 64, color: '#fff', textShadow: '0 5px 0 rgba(0,0,0,.4)', transform: `scale(${rebond(borne((t - coups[0].t) / 0.4)).toFixed(4)})`}}>{(['gauche', 'droite'] as const).map((cote, i) => <React.Fragment key={cote}>{i > 0 && <span style={{opacity: 0.6}}>–</span>}<span style={{display: 'inline-block', color: dernier && dernier.g === cote && uc < 1 ? ACCENT : '#fff', transform: `scale(${(1 + (dernier && dernier.g === cote && uc >= 0 ? 0.7 * (1 - pose(uc / 0.6)) : 0)).toFixed(4)})`}}>{points(cote)}</span></React.Fragment>)}</div>}
			{([['gauche', gauche, 30] as const, ['droite', droite, 595] as const]).map(([cote, c, x]) => (
				<div key={cote} style={{position: 'absolute', left: x, top: 806, width: 455, textAlign: 'center', fontFamily: INTER, color: '#fff'}}>
					<div style={{fontWeight: 900, fontSize: fn(c.nom), letterSpacing: 4, textTransform: 'uppercase', lineHeight: 1.1}}>{c.nom}</div>
					{c.sous && <div style={{fontWeight: 600, fontSize: 28, opacity: 0.78, marginTop: 2}}>{c.sous}</div>}
				</div>
			))}
			{/* 3.33 : les valeurs de droite s'arrêtent avant les boutons des applications (x < 950) */}
			<div style={{position: 'absolute', top: 955, left: 76, width: 850}}>
				{criteres.map((c, i) => { const suite = criteres[i + 1]?.t ?? suspense ?? verdict?.t ?? 1e9; return <LigneCritere key={i} c={c} t={t} G={G} D={D} g={pose((t - c.t) / 0.45) * (1 - pose((t - suite) / 0.45))} petit={criteres.length > 3 ? 72 : 94} grand={criteres.length > 3 ? 216 : 250} />; })}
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

/** un critère. 3.34 : celui dont on parle prend toute la place (grandes valeurs, grosses barres), puis il se range en petit au-dessus
 *  ou au-dessous du suivant : on lit de loin, et l'image change à chaque critère. `g` : 0 = rangé, 1 = en grand */
const LigneCritere: React.FC<{c: CritereDuel; t: number; G: [string, string, string]; D: [string, string, string]; g: number; petit: number; grand: number}> = ({c, t, G, D, g, petit, grand}) => {
	const p = pose((t - c.t - 0.2) / 0.95), vu = t >= c.t - 0.05, H = petit + (grand - petit) * g, L = 850;
	const chiffres = c.gauche != null && c.droite != null, max = chiffres ? Math.max(c.gauche!, c.droite!) : 1;
	const val = (v?: number, txt?: string) => txt ? txt : v == null ? '' : `${c.environ ? '≈ ' : ''}${nombreFr(p >= 1 ? v : v * p, c.decimales || 0)}${c.unite ? ' ' + c.unite : ''}`;
	const point = (cote: 'gauche' | 'droite') => c.gagnant === cote && t > c.t + 1.15, kp = ressort(t, c.t + 1.15, 260, 10);
	// la place du nom (au milieu quand la ligne est rangée, au-dessus quand elle est en grand) et celle des valeurs
	const nomL = Math.min(330, 40 + c.nom.length * 17), corps = 30 + 8 * g, yv = petit * 0.12 + (grand * 0.3 - petit * 0.12) * g, barre = 10 + 26 * g, yb = petit * 0.74 + (grand * 0.74 - petit * 0.74) * g;
	const finale = (v?: number, txt?: string) => txt || (v == null ? '' : `${c.environ ? '≈ ' : ''}${nombreFr(v, c.decimales || 0)}${c.unite ? ' ' + c.unite : ''}`);
	const place = (cote: 'gauche' | 'droite') => L / 2 - 12 - (1 - g) * nomL / 2 - (c.gagnant === cote ? 40 + 34 * g : 0);
	const taille = (cote: 'gauche' | 'droite', s: string) => Math.min(petit * 0.44 + (92 - petit * 0.44) * g, place(cote) / Math.max(1, 0.58 * s.length));
	const valeur = (cote: 'gauche' | 'droite', v?: number, txt?: string) => { const s = finale(v, txt), f = taille(cote, s), perd = c.gagnant && t > c.t + 1.15 && c.gagnant !== cote; return (
		<div style={{position: 'absolute', top: yv, height: (grand * 0.38 - petit * 0.5) * g + petit * 0.5, [cote === 'gauche' ? 'left' : 'right']: 0, display: 'flex', alignItems: 'center', gap: 12, flexDirection: cote === 'gauche' ? 'row' : 'row-reverse', fontWeight: 900, fontSize: f, lineHeight: 1, letterSpacing: -1, color: '#fff', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
			opacity: (txt ? borne((t - c.t - 0.12) / 0.15) : 1) * (perd ? 0.55 : 1), transform: `translateX(${((txt ? 1 - pose((t - c.t - 0.1) / 0.5) : 0) * (cote === 'gauche' ? -90 : 90)).toFixed(2)}px) scale(${(1 + (point(cote) ? 0.16 * Math.sin(Math.PI * borne((t - c.t - 1.15) / 0.35)) : 0)).toFixed(4)})`, transformOrigin: cote === 'gauche' ? '0 50%' : '100% 50%'} as React.CSSProperties}>
			<span>{val(v, txt)}</span>
			{point(cote) && <span style={{background: ACCENT, color: SUR_ACCENT, fontSize: 24 + 14 * g, borderRadius: 999, padding: '3px 13px 5px', letterSpacing: 0, transform: `scale(${kp.toFixed(3)}) translateY(${((1 - kp) * 20).toFixed(1)}px)`}}>+1</span>}
		</div>); };
	const jauge = (cote: 'gauche' | 'droite', v: number, coul: [string, string, string]) => (
		<div style={{position: 'absolute', top: yb, [cote === 'gauche' ? 'left' : 'right']: 0, width: 420, height: barre, borderRadius: 99, background: 'rgba(255,255,255,.13)'} as React.CSSProperties}>
			<div style={{position: 'absolute', [cote === 'gauche' ? 'right' : 'left']: 0, top: 0, height: barre, borderRadius: 99, overflow: 'hidden', width: `${((100 * v * p) / max).toFixed(2)}%`, background: `linear-gradient(${cote === 'gauche' ? 270 : 90}deg, ${coul[1]}, ${coul[0]})`, boxShadow: point(cote) ? `0 0 ${(18 + 14 * g).toFixed(0)}px ${coul[0]}` : undefined} as React.CSSProperties}><Reflet t={t - c.t - 0.9} duree={0.6} force={0.7} /></div>
		</div>
	);
	return (
		<div style={{position: 'relative', height: H, fontFamily: INTER, opacity: vu ? 1 : 0.55}}>
			<div style={{position: 'absolute', inset: '-6px -26px 4px', borderRadius: 30, overflow: 'hidden', background: `rgba(255,255,255,${(0.1 * g + 0.02 * g * Math.sin(t * 4)).toFixed(3)})`, boxShadow: g > 0.05 ? `inset 0 0 0 3px ${ACCENT}${Math.round(90 * g).toString(16).padStart(2, '0')}` : undefined}}><Reflet t={t - c.t} duree={0.7} force={0.35} /></div>
			<div style={{position: 'absolute', top: petit * 0.2 + (grand * 0.1 - petit * 0.2) * g, left: 0, width: L, textAlign: 'center', fontWeight: 800, fontSize: corps, lineHeight: 1.1, letterSpacing: 3, textTransform: 'uppercase', color: '#f2dcc4', whiteSpace: 'nowrap'}}>{c.nom}</div>
			{!vu ? (['gauche', 'droite'] as const).map((cote, i) => <div key={cote} style={{position: 'absolute', top: petit * 0.1, [cote === 'gauche' ? 'left' : 'right']: 10, fontWeight: 900, fontSize: petit * 0.46, lineHeight: 1.1, color: '#fff', transform: `scale(${(1 + 0.1 * Math.sin(t * 4 + i)).toFixed(4)})`} as React.CSSProperties}>?</div>)
				: c.egal && !chiffres ? <div style={{position: 'absolute', top: petit * 0.55 + (grand * 0.42 - petit * 0.55) * g, left: 0, width: L, textAlign: 'center', fontWeight: 800, fontSize: Math.min(28 + 26 * g, L / (0.56 * c.egal.length)), lineHeight: 1.1, color: '#fff', opacity: borne((t - c.t - 0.15) / 0.2), transform: `scale(${(0.8 + 0.2 * pose((t - c.t - 0.15) / 0.4)).toFixed(4)})`}}>{c.egal}</div>
					: <>{valeur('gauche', c.gauche, c.texteGauche)}{valeur('droite', c.droite, c.texteDroite)}{chiffres && c.egal && g > 0.5 && <div style={{position: 'absolute', top: grand * 0.86, left: 0, width: L, textAlign: 'center', fontWeight: 800, fontSize: 28, color: '#fff', opacity: entre(t, c.t + 1.1, c.t + 1.4)}}>{c.egal}</div>}</>}
			{chiffres && <>{jauge('gauche', c.gauche!, G)}{jauge('droite', c.droite!, D)}</>}
		</div>
	);
};
