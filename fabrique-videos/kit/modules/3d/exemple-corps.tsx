// « Ce qui se passe dans ton corps quand tu retiens ta respiration » : style corps3d (nouveauté « Explications en 3D »).
// Le corps de verre et ses organes viennent de '../modules/3d' (SceneCorps, CorpsHumain…). Un plan par idée, la caméra
// bouge toujours ; les temps viennent de phrases.txt (T = début de chaque phrase).
import React from 'react';
import {AbsoluteFill, useCurrentFrame, Easing} from 'remotion';
import {SceneCorps, CorpsHumain, ORGANES, ARTERES, Flux, Signal, Halo, Jauge, Ecg, Pastille, Etiquette, Cam, V3, Teinte, Allume, kf, prog, mix, clamp, respire, courbe} from '../modules/3d';

/* les débuts des phrases (phrases.txt) */
const T = [0.0, 2.75, 4.82, 7.16, 11.31, 14.24, 16.95, 20.87, 23.42, 27.16, 27.96, 31.09, 33.64];
const FIN = 35.8;

/* l'histoire dans le temps */
const RESPIRE = 25.8; // le réflexe : on reprend son souffle (« reprendre ton souffle »)
const CO2 = (t: number) => 0.12 + 0.55 * prog(t, T[3], T[5]) + 0.28 * prog(t, T[6], T[8]) - 0.8 * prog(t, RESPIRE + 0.2, RESPIRE + 2.2);
const BPM = (t: number) => mix(74, 52, prog(t, T[5], T[5] + 2.2)) + 20 * prog(t, RESPIRE + 0.2, RESPIRE + 1.6);
const SERRE = (t: number) => prog(t, T[6] + 0.3, T[6] + 2.0) * (1 - prog(t, T[8], T[8] + 3));
const GONFLE = (t: number) => t < RESPIRE ? 0.9 - 0.25 * prog(t, 0, RESPIRE, (x) => x) : mix(0.4, 1, prog(t, RESPIRE, RESPIRE + 0.9));
const MONTE = (t: number) => t < RESPIRE ? 0.55 : 1 - prog(t, RESPIRE, RESPIRE + 0.9);
const CAPTEUR = (t: number) => t < T[3] ? 0 : clamp(prog(t, T[3], T[3] + 1) * (0.35 + CO2(t)));

/* les chemins des particules et des signaux */
const boucle = (c: V3, rx: number, ry: number, rz: number): V3[] => Array.from({length: 13}, (_, i) => { const a = (i / 12) * Math.PI * 2; return [c[0] + rx * Math.cos(a), c[1] + ry * Math.sin(a * 2) * 0.5 + ry * 0.4 * Math.sin(a), c[2] + rz * Math.sin(a)]; });
const AIR_G = courbe(boucle(ORGANES.poumonG, 0.04, 0.08, 0.04));
const AIR_D = courbe(boucle(ORGANES.poumonD, 0.045, 0.08, 0.045));
const CAROT_G = courbe(ARTERES.carotideG), CAROT_D = courbe(ARTERES.carotideD);
const NERF = courbe([ORGANES.bulbe, [0, 1.5, -0.045], [0.02, 1.46, -0.04], [0.06, 1.4, -0.0], [0.09, 1.3, 0.02], [0.1, 1.18, 0.01], [0.08, 1.115, 0.0]]);
const NERF_D = courbe([ORGANES.bulbe, [0, 1.5, -0.045], [-0.02, 1.46, -0.04], [-0.06, 1.4, -0.0], [-0.09, 1.3, 0.02], [-0.1, 1.18, 0.01], [-0.08, 1.115, 0.0]]);
const SANG_RATE = courbe([...ARTERES.rate].reverse());
const TRACHEE = courbe([[0, 1.6, 0.12], [0, 1.53, 0.05], [0, 1.47, 0.02], [0, 1.4, 0.015], [0, 1.34, 0.0], [0.05, 1.3, -0.004], [0.08, 1.26, 0.0]]);
const TRACHEE_D = courbe([[0, 1.6, 0.12], [0, 1.53, 0.05], [0, 1.47, 0.02], [0, 1.4, 0.015], [0, 1.34, 0.0], [-0.05, 1.3, -0.004], [-0.08, 1.26, 0.0]]);

/* le chrono de l'apnée, en haut à droite : il compte avec toi */
const Chrono: React.FC<{t: number}> = ({t}) => {
	const fini = t >= RESPIRE;
	const s = Math.floor(Math.min(t, RESPIRE));
	const k = clamp((t - 0.15) / 0.3);
	return (
		<div style={{position: 'absolute', right: 70, top: 330, opacity: k, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px', borderRadius: 999, background: fini ? '#36a865' : 'rgba(8,20,40,0.72)', border: '2px solid rgba(255,255,255,0.5)', fontFamily: 'Inter', fontWeight: 900, fontSize: 40, color: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,0.35)'}}>
			<span style={{width: 18, height: 18, borderRadius: 9, background: fini ? '#fff' : '#ff5a4a', opacity: fini ? 1 : 0.55 + 0.45 * Math.sin(t * 6)}} />
			{fini ? 'ON RESPIRE' : `APNÉE 0:${String(s).padStart(2, '0')}`}
		</div>
	);
};

/* un plan : une caméra, le corps, les textes */
type Texte = [number, string, Teinte?, number?];
type Opts = {allume?: (t: number) => Allume; extra?: (t: number) => React.ReactNode; html?: (t: number, c: Cam) => React.ReactNode; textes?: Texte[]; fondu?: [number, number]; jauge?: boolean; respire?: number};
const Plan = (debut: number, fin: number, cam: (t: number) => Cam, o: Opts = {}): React.FC => () => {
	const f = useCurrentFrame();
	const t = debut + f / 30;
	const c = respire(cam(t), t, o.respire ?? 0.04);
	const tx = (o.textes || []).filter(([a]) => a <= t + 0.001).pop();
	return (
		<AbsoluteFill style={{background: '#0a1934'}}>
			<SceneCorps cam={c}>
				<CorpsHumain t={t} allume={o.allume ? o.allume(t) : 'tout'} gonfle={GONFLE(t)} bpm={BPM(t)} serre={SERRE(t)} capteur={CAPTEUR(t)} monte={MONTE(t)} extra={o.extra ? o.extra(t) : null} />
			</SceneCorps>
			<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 72%, rgba(0,0,0,0.4) 100%)'}} />
			{o.html && o.html(t, c)}
			{o.jauge && <Jauge texte="CO₂ DANS LE SANG" v={CO2(t)} couleur={CO2(t) > 0.6 ? '#ff5a4a' : '#ffb13b'} x={70} y={336} />}
			<Chrono t={t} />
			{o.fondu && <AbsoluteFill style={{background: '#06101f', opacity: Math.max(o.fondu[0] ? 1 - clamp((t - debut) / o.fondu[0]) : 0, o.fondu[1] ? clamp((t - (fin - o.fondu[1])) / o.fondu[1]) : 0)}} />}
			{tx && <Pastille key={tx[0]} t={t} t0={tx[0] === 0 ? -1 : tx[0]} texte={tx[1]} teinte={tx[2]} n={tx[3]} />}
		</AbsoluteFill>
	);
};

/* 1. L'accroche : le corps entier, la caméra tourne lentement et s'approche de la poitrine */
const P1 = Plan(0, T[2], (t) => { const a = mix(0.55, 0.15, prog(t, 0, T[2])), d = mix(2.7, 1.9, prog(t, 0, T[2])); return {pos: [Math.sin(a) * d, mix(1.36, 1.32, prog(t, 0, T[2])), Math.cos(a) * d], cible: [0, mix(1.3, 1.17, prog(t, 0, T[2])), 0], fov: 35}; }, {
	textes: [[0, 'Retiens ta respiration'], [T[1], "Ce n'est pas l'oxygène", 'or']],
	extra: (t) => <><Flux c={AIR_G} t={t} n={50} vitesse={0.18} taille={0.009} ecart={0.014} couleur="#8fdcff" lueur={1.2} /><Flux c={AIR_D} t={t} n={50} vitesse={0.16} taille={0.009} ecart={0.014} couleur="#8fdcff" lueur={1.2} graine={3} /></>,
});
/* 2. Les poumons : on entre dans la poitrine, l'air tourne encore dedans */
const P2 = Plan(T[2], T[3], (t) => { const k = prog(t, T[2], T[3]); return {pos: [mix(0.55, 0.22, k), mix(1.42, 1.32, k), mix(1.25, 1.12, k)], cible: [0, mix(1.25, 1.23, k), 0], fov: 35}; }, {
	allume: () => 'poumons', fondu: [0.3, 0],
	textes: [[T[2], "De l'air en réserve", 'blanc', 1]],
	extra: (t) => <><Flux c={AIR_G} t={t} n={80} vitesse={0.2} taille={0.0075} ecart={0.018} couleur="#8fdcff" lueur={1.2} /><Flux c={AIR_D} t={t} n={80} vitesse={0.17} taille={0.0075} ecart={0.018} couleur="#8fdcff" lueur={1.2} graine={3} /></>,
	html: (t, c) => <><Etiquette p={[0.09, 1.33, 0.06]} cam={c} texte="poumon gauche" k={prog(t, T[2] + 0.5, T[2] + 0.9)} taille={32} /><Etiquette p={[-0.09, 1.33, 0.06]} cam={c} texte="poumon droit" k={prog(t, T[2] + 0.8, T[2] + 1.2)} taille={32} /></>,
});
/* 3. Le cerveau : la caméra monte vers la tête, le gaz carbonique monte par les carotides jusqu'au capteur */
const P3 = Plan(T[3], T[4], (t) => { const k = prog(t, T[3], T[4]); return {pos: kf(t, [[T[3], [0.95, 1.5, 0.6]], [T[4], [0.6, 1.6, 0.5]]]), cible: kf(t, [[T[3], [0, 1.47, 0]], [T[4], [0, 1.57, -0.02]]]), fov: mix(36, 34, k)}; }, {
	allume: () => 'cerveau', jauge: true, fondu: [0.3, 0],
	textes: [[T[3], 'Un capteur surveille le CO₂', 'blanc', 2]],
	extra: (t) => <><Flux c={CAROT_G} t={t} n={45} vitesse={0.35} taille={0.0055} ecart={0.003} couleur="#c79bff" lueur={1} /><Flux c={CAROT_D} t={t} n={45} vitesse={0.33} taille={0.0055} ecart={0.003} couleur="#c79bff" lueur={1} graine={5} /></>,
	html: (t, c) => <><Etiquette p={ORGANES.bulbe} cam={c} texte="le capteur" teinte="or" k={prog(t, T[3] + 1.2, T[3] + 1.6)} taille={36} dx={150} /><Etiquette p={[0.03, 1.45, 0.0]} cam={c} texte="CO₂" teinte="bleu" k={prog(t, T[3] + 2.4, T[3] + 2.8)} taille={36} dx={90} /></>,
});
/* 4. L'envie de respirer : tout près du capteur, il s'affole */
const P4 = Plan(T[4], T[5], (t) => { const a = mix(0.85, 1.35, prog(t, T[4], T[5])), d = mix(0.62, 0.5, prog(t, T[4], T[5])); return {pos: [Math.sin(a) * d, 1.6, Math.cos(a) * d - 0.03], cible: [0, 1.57, -0.03], fov: 34}; }, {
	allume: () => 'cerveau', jauge: true,
	textes: [[T[4], "L'envie de respirer monte", 'rouge', 3]],
	extra: (t) => { const p = ((t - T[4]) * 0.9) % 1; return <><Signal c={NERF} k={p} r={0.008} /><Signal c={NERF_D} k={(p + 0.5) % 1} r={0.008} /></>; },
});
/* 5. Le cœur ralentit */
const P5 = Plan(T[5], T[6], (t) => { const k = prog(t, T[5], T[6]); return {pos: [mix(0.5, 0.3, k), mix(1.32, 1.26, k), mix(0.55, 0.62, k)], cible: [0.015, 1.22, 0.02], fov: 34}; }, {
	allume: () => 'coeur', jauge: true, fondu: [0.25, 0],
	textes: [[T[5], 'Le cœur ralentit', 'blanc', 4]],
	html: (t, c) => <><Etiquette p={[0.06, 1.27, 0.06]} cam={c} texte="♥ plus lent" teinte="rouge" k={prog(t, T[5] + 1.0, T[5] + 1.4)} taille={38} dx={120} /><Ecg t={t} bpm={BPM(t)} x={90} y={1120} l={900} h={150} op={prog(t, T[5] + 0.2, T[5] + 0.6)} /></>,
});
/* 6. La rate se contracte et lâche ses globules rouges */
const P6 = Plan(T[6], T[7], (t) => { const k = prog(t, T[6], T[7]); return {pos: [mix(0.78, 0.62, k), mix(1.18, 1.12, k), mix(-0.2, -0.38, k)], cible: [0.07, 1.08, -0.03], fov: 34}; }, {
	allume: () => 'rate', jauge: true, fondu: [0.25, 0],
	textes: [[T[6], 'La rate se contracte', 'blanc', 5]],
	extra: (t) => <Flux c={SANG_RATE} t={t} n={90} vitesse={0.45} taille={0.0065} ecart={0.003} densite={prog(t, T[6] + 0.8, T[6] + 2)} couleur="#ff3b3b" lueur={0.9} />,
	html: (t, c) => <><Etiquette p={[0.12, 1.14, -0.035]} cam={c} texte="la rate" k={prog(t, T[6] + 0.4, T[6] + 0.8)} taille={36} /><Etiquette p={[0.05, 1.05, -0.05]} cam={c} texte="+ globules rouges" teinte="rouge" k={prog(t, T[6] + 2.2, T[6] + 2.6)} taille={36} /></>,
});
/* 7. La question : on recule, le corps tourne, la jauge est presque pleine */
const P7 = Plan(T[7], T[8], (t) => { const a = mix(-0.5, 0.4, prog(t, T[7], T[8])); return {pos: [Math.sin(a) * 2.5, 1.2, Math.cos(a) * 2.5], cible: [0, 1.0, 0], fov: 35}; }, {
	jauge: true, fondu: [0.25, 0],
	textes: [[T[7], 'Pourquoi tu ne peux pas tenir ?', 'rouge']],
});
/* 8. Le réflexe : le capteur s'allume, le signal descend jusqu'au diaphragme, l'air s'engouffre */
const P8 = Plan(T[8], T[9], (t) => { const k = prog(t, T[8], T[9]); return {pos: [mix(0.75, 1.0, k), mix(1.46, 1.32, k), mix(1.2, 1.45, k)], cible: [0, mix(1.36, 1.26, k), 0], fov: 35}; }, {
	allume: (t) => t < RESPIRE ? 'cerveau' : 'poumons', jauge: true,
	textes: [[T[8], 'Un réflexe plus fort que toi', 'or']],
	extra: (t) => { const k = prog(t, T[8] + 0.1, RESPIRE, (x) => x); return <>
		<Signal c={NERF} k={k} r={0.012} traine={0.2} /><Signal c={NERF_D} k={k} r={0.012} traine={0.2} />
		{t > RESPIRE - 0.1 && <><Flux c={TRACHEE} t={t} n={60} vitesse={0.9} taille={0.0042} ecart={0.004} couleur="#8fdcff" lueur={1} densite={1 - prog(t, RESPIRE + 1.4, RESPIRE + 2.4)} /><Flux c={TRACHEE_D} t={t} n={60} vitesse={0.85} taille={0.0042} ecart={0.004} couleur="#8fdcff" lueur={1} graine={4} densite={1 - prog(t, RESPIRE + 1.4, RESPIRE + 2.4)} /></>}
	</>; },
	html: (t, c) => <Etiquette p={[0.13, 1.12, 0.02]} cam={c} texte="diaphragme" k={prog(t, RESPIRE - 0.3, RESPIRE + 0.1)} taille={34} dx={110} />,
});
/* 9. Le record */
const Record: React.FC<{t: number}> = ({t}) => {
	const k = prog(t, T[10] - 0.2, T[10] + 1.4, Easing.out(Easing.cubic));
	const min = Math.floor(29 * k), sec = Math.floor(3 * k);
	return (
		<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', pointerEvents: 'none'}}>
			<div style={{marginTop: 120, opacity: prog(t, T[9], T[9] + 0.3), transform: `scale(${0.9 + 0.1 * prog(t, T[9], T[9] + 0.4)})`, textAlign: 'center', fontFamily: 'Inter', color: '#fff'}}>
				<div style={{fontWeight: 900, fontSize: 210, letterSpacing: 2, lineHeight: 1, textShadow: '0 10px 40px rgba(0,0,0,0.6), 0 0 60px rgba(120,190,255,0.5)'}}>{min}:{String(sec).padStart(2, '0')}</div>
				<div style={{marginTop: 22, display: 'inline-block', padding: '12px 30px', borderRadius: 18, background: 'rgba(8,20,40,0.78)', fontWeight: 800, fontSize: 38, opacity: prog(t, T[10] + 0.8, T[10] + 1.2)}}>après avoir respiré de l'oxygène pur</div>
			</div>
		</AbsoluteFill>
	);
};
const P9 = Plan(T[9], T[11], (t) => { const k = prog(t, T[9], T[11]); return {pos: [mix(-0.9, -1.4, k), mix(1.5, 1.35, k), mix(2.4, 2.9, k)], cible: [0, 1.05, 0], fov: 35}; }, {
	fondu: [0.25, 0],
	textes: [[T[9], 'Le record du monde', 'or']],
	html: (t) => <Record t={t} />,
});
/* 10. La chute : retour au capteur, le coupable s'allume */
const P10 = Plan(T[11], FIN, (t) => { const k = prog(t, T[11], FIN); return {pos: [mix(-0.62, -0.48, k), mix(1.62, 1.6, k), mix(0.4, 0.26, k)], cible: [0, 1.575, -0.03], fov: 34}; }, {
	allume: () => 'cerveau', fondu: [0.25, 0],
	textes: [[T[11], "Pas le manque d'oxygène…", 'blanc'], [T[12], 'Le coupable : le CO₂', 'rouge']],
	extra: (t) => <><Flux c={CAROT_G} t={t} n={45} vitesse={0.35} taille={0.0055} ecart={0.003} couleur="#c79bff" lueur={1} /><Flux c={CAROT_D} t={t} n={45} vitesse={0.33} taille={0.0055} ecart={0.003} couleur="#c79bff" lueur={1} graine={5} />{t > T[12] && <Halo p={ORGANES.bulbe} r={0.03 + 0.008 * Math.sin(t * 9)} c="#ff5a4a" force={0.9} />}</>,
	html: (t, c) => <Etiquette p={ORGANES.bulbe} cam={c} texte="CO₂" teinte="rouge" k={prog(t, T[12], T[12] + 0.4)} taille={52} dx={-140} />,
});

export const PLANS: [number, number, React.FC][] = [
	[0, T[2], P1], [T[2], T[3], P2], [T[3], T[4], P3], [T[4], T[5], P4], [T[5], T[6], P5], [T[6], T[7], P6],
	[T[7], T[8], P7], [T[8], T[9], P8], [T[9], T[11], P9], [T[11], FIN, P10],
];
