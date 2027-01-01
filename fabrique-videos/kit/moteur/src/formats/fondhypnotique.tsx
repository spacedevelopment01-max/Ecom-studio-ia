// L'histoire racontée sur un fond hypnotique (style fondhypnotique). L'écran est coupé en deux :
//  - en haut (1080 × 960), l'histoire : des images réelles (<Media>) ou des plans de dessin animé (<Plan>, les mêmes décors et
//    personnages en pâte que le style dessin), posés dans <Haut>, plan par plan ;
//  - en bas (1080 × 960), <FondHypnotique /> : une vraie petite merveille mécanique posée sur une table ou devant un mur (billes, engrenages,
//    fils tendus, sable, papier, verre…). Trois sont calculées par outils/physique/fond.py (medias/fond.json), les cinquante autres se
//    dessinent à l'image (hypno/). Rien ne brille tout seul : de la laque, du marbre, du laiton, du papier, une seule lumière, de vraies ombres ;
//  - <SousTitresHaut mots={minutage.mots} /> : les sous-titres mot par mot, en bas de la moitié haute (config.json :
//    "sousTitres": "aucun", car ceux du film tomberaient sur l'animation), et la corde tendue entre les deux moitiés.
// Dans plans.tsx (les plans se superposent dans l'ordre : le fond d'abord, les sous-titres en dernier) :
//   import minutage from './minutage.json';
//   import {FondHypnotique, Haut, SousTitresHaut, Media} from '../formats';
//   import {Plan} from '../scene';
//   export const PLANS = [
//     [0, D, () => <FondHypnotique />],
//     [0, 6.2, () => <Haut><Media src="medias/gare.jpg" /></Haut>],
//     [6.2, 9.8, () => <Haut><Plan debut={6.2} fin={9.8}>{(t) => <>…</>}</Plan></Haut>],  …
//     [0, D, () => <SousTitresHaut mots={minutage.mots} titre="Le chien qui attendait le train" />],
//   ];
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {INTER} from './base';
import {useDonnees, useOctets, borne, typo, IPS} from './physique';
import {dessinerCalcule, dessinerMotif, imagesCalcule, imagesDe, type Calcule} from './hypno';
import {nuance} from './hypno/matieres';
import {tailleLigne} from './trait';
import {grouperMots, motsEcrits, LARGE} from '../groupes';
import {useImages} from '../relief';
import {BandeCtx, Plan} from '../scene';
import {TitreVivant, pose, useDureePlan, useTempsFilm} from '../vie';
import {ACCENT} from '../identite';

const MI = 960;   // la ligne qui coupe l'écran en deux

/** la moitié haute : tout ce qui est dedans est coupé à 960 px. Un `<Plan>` posé dedans se cadre tout seul (le sol, y = 1330, arrive au-dessus des
 *  sous-titres). `plein` : le contenu est dessiné en 1080 × 1920 et on en montre la bande qui commence à `decalage` px. Une image arrive
 *  avec un élan, puis avance doucement jusqu'à la suivante : la caméra n'est jamais posée. */
export const Haut: React.FC<{children: React.ReactNode; plein?: boolean; decalage?: number; fond?: string}> = ({children, plein, decalage = 480, fond = '#000'}) => {
	const f = useCurrentFrame(), t = f / IPS, film = useTempsFilm(), d = Math.max(0.5, useDureePlan()), debut = film - t, premier = debut < 0.1, n = Math.round(debut * 7.3), cote = n % 2 ? 1 : -1;
	// un plan de dessin animé a déjà sa caméra et son arrivée
	const plan = !plein && React.isValidElement(children) && children.type === Plan;
	const e = premier ? 0 : 1 - pose(t / 0.42), z = 1.02 + 0.055 * Math.min(1, t / d) + 0.2 * e, x = 11 * Math.sin(t * 0.7 + n) + cote * 58 * e, y = 7 * Math.cos(t * 0.6 + n) + (n % 3 ? 0 : -40 * e);
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: MI, overflow: 'hidden', background: fond}}>
			<BandeCtx.Provider value={plein ? {y: 0, h: 1920} : {y: 640, h: MI}}>
				<div style={{position: 'absolute', left: 0, top: plein ? -decalage : 0, width: 1080, height: plein ? 1920 : MI, transformOrigin: `540px ${plein ? decalage + MI / 2 : MI / 2}px`, transform: plan ? undefined : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${z.toFixed(4)}) rotate(${(cote * 2.4 * e).toFixed(3)}deg)`}}>{children}</div>
			</BandeCtx.Provider>
			<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: 'linear-gradient(180deg, rgba(20,10,16,0), rgba(20,10,16,.42))'}} />
		</div>
	);
};

/** la corde tendue entre l'histoire et l'animation : une vraie corde à trois brins, qui vibre à chaque mot de la voix */
const Corde: React.FC<{mots: Mot[]; t: number}> = ({mots, t}) => {
	let force = 0.03; for (const m of mots) if (t >= m.s && t < m.s + 0.7) force += Math.exp(-(t - m.s) / 0.17) * Math.min(1, 0.35 + m.w.length * 0.07);
	const P: string[] = []; for (let i = 0; i <= 72; i++) { const u = i / 72, env = Math.pow(Math.sin(Math.PI * u), 0.9) * Math.min(1.2, force); P.push(`${i ? 'L' : 'M'}${(u * 1104 - 12).toFixed(0)},${(30 + env * (11 * Math.sin(u * 12.6 - t * 23) + 6 * Math.sin(u * 25.1 + t * 31))).toFixed(1)}`); }
	const d = P.join('');
	return (
		<svg data-derriere width={1080} height={74} style={{position: 'absolute', left: 0, top: MI - 30}} fill="none" strokeLinejoin="round">
			<path d={d} stroke="#0e080e" strokeOpacity={0.36} strokeWidth={17} transform="translate(5 10)" /><path d={d} stroke={nuance(ACCENT, -0.5)} strokeWidth={17} /><path d={d} stroke={ACCENT} strokeWidth={13} transform="translate(0 -1.4)" />
			<path d={d} stroke={nuance(ACCENT, -0.35)} strokeWidth={14} strokeDasharray="3 13" /><path d={d} stroke={nuance(ACCENT, 0.5)} strokeWidth={6} strokeDasharray="8 8" strokeDashoffset={5} transform="translate(0 -3)" />
		</svg>
	);
};

type Mot = {w: string; s: number; e: number};
/** le mot qu'on dit bondit, puis se repose */
const elanMot = (dt: number) => (dt < -0.03 || dt > 0.4 ? 0 : Math.sin(Math.min(1, (dt + 0.03) / 0.16) * Math.PI) * 0.75 + 0.25 * Math.exp(-(dt + 0.03) / 0.12));
/** les sous-titres mot par mot, en bas de la moitié haute (le mot dit passe en jaune), et le titre de l'histoire */
export const SousTitresHaut: React.FC<{mots: Mot[]; titre?: string; partie?: string; y?: number; parGroupe?: number}> = ({mots, titre, partie, y = 760, parGroupe = 4}) => {
	const t = useCurrentFrame() / IPS;
	// 3.33 : la même coupe que les autres sous-titres (au sens, jamais au milieu d'un nombre), sur une seule ligne
	const groupes = useMemo(() => grouperMots(motsEcrits(mots.map((m) => ({...m, w: m.w.replace(/[«»]/g, '')}))), 'bas', parGroupe, 20), [mots, parGroupe]);
	const i = groupes.findIndex((gr, k) => t >= gr[0].s - 0.05 && t < (groupes[k + 1] ? Math.min(groupes[k + 1][0].s - 0.05, gr[gr.length - 1].e + 0.7) : gr[gr.length - 1].e + 0.7));
	const gr = i >= 0 ? groupes[i] : null;
	const k = gr ? borne((t - gr[0].s + 0.05) / 0.12) : 0;
	const ecrits = gr ? gr.map((m) => m.w.replace(/[.,:;]$/, '')) : [], taille = tailleLigne(ecrits, INTER, 900, 76, 0.32, LARGE - 960);
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{titre && (
				<div style={{position: 'absolute', top: 185, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14}}>
					{partie && <div style={{padding: '8px 22px', borderRadius: 999, background: 'rgba(30,20,60,0.75)', fontFamily: INTER, fontWeight: 900, fontSize: 30, letterSpacing: 2, color: '#fff'}}>{partie}</div>}
					<div style={{width: 940, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 62, lineHeight: 1.1, color: '#fff', textShadow: '0 4px 18px rgba(0,0,0,0.55), 0 3px 0 rgba(0,0,0,0.35)', textWrap: 'balance'} as React.CSSProperties}><TitreVivant texte={typo(titre)} t={t} /></div>
				</div>
			)}
			{gr && (
				<div style={{position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center'}}>
					<div data-sous-titres style={{maxWidth: 980, textAlign: 'center', lineHeight: 1.08, transform: `translateY(${(26 * (1 - pose(k))).toFixed(1)}px) scale(${(0.9 + 0.1 * pose(k)).toFixed(3)})`}}>
						{gr.map((m, j) => (
							<span key={j} style={{transform: `translateY(${(-9 * elanMot(t - m.s)).toFixed(1)}px) scale(${(1 + 0.13 * elanMot(t - m.s)).toFixed(3)}) rotate(${((j % 2 ? 1.6 : -1.6) * elanMot(t - m.s)).toFixed(2)}deg)`, display: 'inline-block', margin: `0 ${taille * 0.16}px`, fontFamily: INTER, fontWeight: 900, fontSize: taille, color: t >= m.s - 0.03 ? '#FFD23F' : '#fff', WebkitTextStroke: '14px #0c0a14', paintOrder: 'stroke fill', textShadow: '0 6px 0 rgba(0,0,0,0.35)'} as React.CSSProperties}>{ecrits[j]}</span>
						))}
					</div>
				</div>
			)}
			<Corde mots={mots} t={t} />
		</AbsoluteFill>
	);
};

/* ---------- la moitié basse ---------- */
/** une des animations de hypno/ (une cinquantaine), dessinée directement à l'image : rien à précalculer */
type MotifFond = {mode: 'motif'; motif: string; graine: number};
type Fond = Calcule | MotifFond;

/** la moitié basse : l'animation choisie par outils/physique/fond.py, sur son plateau */
export const FondHypnotique: React.FC = () => {
	const S = useDonnees<Fond>('fond.json'), B = useOctets('fond.bin'), T = useMemo(() => (B ? new Float32Array(B) : null), [B]);
	const pret = useImages(useMemo(() => (!S ? [] : S.mode === 'motif' ? imagesDe(S.motif, S.graine) : imagesCalcule(S)), [S])), t = useCurrentFrame() / IPS;
	const toile = useRef<HTMLCanvasElement>(null), faite = useRef('');
	useLayoutEffect(() => {
		const cv = toile.current, cle = `${t}|${pret}`; if (!cv || !S || !T || faite.current === cle) return; faite.current = cle;
		const c = cv.getContext('2d', {alpha: false})!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
		if (S.mode === 'motif') dessinerMotif(c, S.motif, S.graine, t);
		else dessinerCalcule(c, S, T, t);
	});
	return <AbsoluteFill style={{background: '#2a2320'}}><canvas ref={toile} width={1080} height={MI} style={{position: 'absolute', left: 0, top: MI, width: 1080, height: MI}} /></AbsoluteFill>;
};
