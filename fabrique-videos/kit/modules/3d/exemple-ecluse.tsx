// « Comment une écluse fait monter un bateau » : première vidéo de Clap en 3D.
// Le monde est en mètres. Le canal suit l'axe x (amont vers +x), sa largeur est z ∈ [-4, 4].
// Aval : eau à 0 m. Sas entre les portes (x = -21 et x = 21). Amont : eau à 3 m.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, Easing} from 'remotion';
import * as THREE from 'three';
import {Scene3D, Boite, Cylindre, Eau, ArbreBoule, Peuplier, Maison, Colline, Fleche, Ligne, Gerbe, Pastille, Etiquette, Cam, V3, Teinte, kf, prog, mix, clamp, respire} from '../modules/3d';

/* ---------- le temps de l'histoire (calé sur phrases.txt) ---------- */
const PORTE_BAS = (t: number) => 90 - 70 * prog(t, 14.4, 15.8);          // angle des battants (90 = ouverte, 20 = fermée)
const VIDANGE = 41.05; // après ce moment (ellipse) : porte du haut refermée, le sas se vide vers l'aval
const PORTE_HAUT = (t: number) => t >= VIDANGE ? 20 : 20 + 70 * prog(t, 38.2, 39.7);
const VANNES_BAS = (t: number) => t >= VIDANGE ? prog(t, 41.3, 41.8) : 0;
const VANNES = (t: number) => prog(t, 16.9, 18.2) * (1 - prog(t, 38.0, 38.6)); // 0 fermées, 1 ouvertes
const T0 = 18.7, T1 = 37.7;                                                // le sas se remplit
/** niveau du sas : l'eau arrive vite au début puis ralentit (le débit baisse avec la différence de niveau) */
const NIVEAU = (t: number) => {
	if (t >= VIDANGE) { const v = clamp((t - 41.6) / 3.4); return 3 * (1 - v) * (1 - v); } // il se vide vite puis ralentit
	const u = clamp((t - T0) / (T1 - T0)); return 3 * (1 - (1 - u) * (1 - u));
};
const BATEAU_X = (t: number) => t >= VIDANGE ? 62 + 3 * (t - VIDANGE) : t < 20 ? -58 * Math.pow(1 - clamp(t / 11.6), 1.5) : mix(0, 74, Easing.in(Easing.quad)(clamp((t - 39.2) / 6)));
const niveauA = (x: number, t: number) => (x < -21 ? 0 : x > 21 ? 3 : NIVEAU(t));

/* ---------- couleurs ---------- */
const PIERRE = '#d8cfbf', PIERRE2 = '#c7bba7', HERBE = '#86bb5b', HERBE2 = '#79ad50', TERRE = '#8a6a4a', BOIS = '#6e4b2e', BOIS2 = '#5a3c24';

/* ---------- la péniche ---------- */
const Coque: React.FC<{l: number; w: number; h: number; c: string; y?: number}> = ({l, w, h, c, y = 0}) => {
	const geo = useMemo(() => {
		const s = new THREE.Shape(), a = l / 2, b = w / 2, n = 3.2;
		s.moveTo(-a + 0.8, -b); s.lineTo(a - n, -b); s.quadraticCurveTo(a, -b, a, 0); s.quadraticCurveTo(a, b, a - n, b);
		s.lineTo(-a + 0.8, b); s.quadraticCurveTo(-a, b, -a, 0); s.quadraticCurveTo(-a, -b, -a + 0.8, -b);
		return new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 16}).rotateX(-Math.PI / 2);
	}, [l, w, h]);
	return <mesh geometry={geo} position={[0, y, 0]} castShadow receiveShadow><meshStandardMaterial color={c} roughness={0.55} /></mesh>;
};
const Peniche: React.FC<{x: number; y: number; t: number}> = ({x, y, t}) => {
	const roulis = Math.sin(t * 1.3) * 0.006, tangage = Math.sin(t * 0.9 + 1) * 0.004;
	return (
		<group position={[x, y + Math.sin(t * 1.7) * 0.03, 0]} rotation={[roulis, 0, tangage]}>
			<Coque l={34} w={5.1} h={2.3} c="#23476e" y={-1.45} />
			<Coque l={34.2} w={5.22} h={0.32} c="#c9442d" y={0.62} />
			<Coque l={33.2} w={4.7} h={0.12} c="#3a3a3a" y={0.86} />
			{/* bâches des cales */}
			{[-6, 0.5, 7].map((k) => <group key={k}><Boite p={[k, 1.35, 0]} d={[6.2, 0.9, 4.1]} c="#2f6a4f" rug={0.9} /><mesh position={[k, 1.8, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1]} castShadow><cylinderGeometry args={[0.5, 0.5, 6.2, 3, 1, false, Math.PI / 6, Math.PI]} /><meshStandardMaterial color="#357556" roughness={0.9} /></mesh></group>)}
			{/* timonerie à l'arrière */}
			<Boite p={[-13.6, 1.9, 0]} d={[3.6, 2.0, 3.9]} c="#f4efe6" />
			{[-1, 1].map((s) => <Boite key={s} p={[-13.6, 2.25, s * 1.96]} d={[2.6, 0.75, 0.06]} c="#24364a" rug={0.2} met={0.2} />)}
			<Boite p={[-11.78, 2.25, 0]} d={[0.06, 0.75, 3.0]} c="#24364a" rug={0.2} met={0.2} />
			<Boite p={[-13.6, 3.0, 0]} d={[4.0, 0.22, 4.3]} c="#8a2f22" />
			<Cylindre p={[-15.1, 3.6, 1.2]} rayon={0.14} h={1.2} c="#333" />
			{/* fleurs sur le toit et petit drapeau */}
			{[-1.2, -0.4, 0.4, 1.2].map((z, i) => <mesh key={z} position={[-12.3, 3.25, z]} castShadow><sphereGeometry args={[0.22, 12, 8]} /><meshStandardMaterial color={['#e85d75', '#ffd23f', '#e85d75', '#ffffff'][i]} roughness={0.8} /></mesh>)}
			<Cylindre p={[-16.6, 2.4, 0]} rayon={0.05} h={2.4} c="#eee" seg={6} />
			{[0, 1, 2].map((i) => <Boite key={i} p={[-16.6 + 0.35 + i * 0.0, 3.25, 0]} d={[0.02, 0.01, 0.01]} c="#000" ombre={false} />)}
			<group position={[-16.6, 3.3, 0]} rotation={[0, Math.sin(t * 3) * 0.15, 0]}>
				<Boite p={[0.25, 0, 0]} d={[0.5, 0.6, 0.03]} c="#2b4ea2" ombre={false} /><Boite p={[0.75, 0, 0]} d={[0.5, 0.6, 0.03]} c="#ffffff" ombre={false} /><Boite p={[1.25, 0, 0]} d={[0.5, 0.6, 0.03]} c="#e2382f" ombre={false} />
			</group>
			{/* bittes d'amarrage à l'avant */}
			{[-1.6, 1.6].map((z) => <Cylindre key={z} p={[15.2, 1.15, z]} rayon={0.16} h={0.5} c="#222" seg={10} />)}
		</group>
	);
};

/* ---------- les portes busquées (deux battants en V pointé vers l'amont) ---------- */
const Porte: React.FC<{x: number; bas: number; haut: number; angle: number; vannes?: number; t: number}> = ({x, bas, haut, angle, vannes = 0, t}) => {
	const lb = 4 / Math.cos((20 * Math.PI) / 180) + 0.05, hh = haut - bas;
	return (
		<>
			{[1, -1].map((s) => (
				<group key={s} position={[x, 0, s * 4]} rotation={[0, (-s * angle * Math.PI) / 180, 0]}>
					<group position={[0, 0, -s * lb / 2]}>
						<Boite p={[0, bas + hh / 2, 0]} d={[0.42, hh, lb]} c={BOIS} rug={0.8} />
						{[0.25, 0.5, 0.75].map((k) => <Boite key={k} p={[0.24, bas + hh * k, 0]} d={[0.1, 0.22, lb - 0.2]} c={BOIS2} />)}
						{[-1, 1].map((e) => <Boite key={e} p={[0.24, bas + hh / 2, e * (lb / 2 - 0.15)]} d={[0.1, hh, 0.22]} c={BOIS2} />)}
						{/* passerelle et garde-corps */}
						<Boite p={[-0.45, haut + 0.05, 0]} d={[0.8, 0.12, lb]} c="#8b6a48" />
						<Boite p={[-0.82, haut + 0.6, 0]} d={[0.06, 0.06, lb]} c="#e9e4da" />
						{vannes >= 0 && <>
							{/* la vanne : une trappe métallique qui glisse vers le haut, sa tige et sa manivelle */}
							<Boite p={[-0.24, 1.45 + vannes * 1.1, 0]} d={[0.08, 0.9, 1.1]} c="#3d4a55" rug={0.4} met={0.6} />
							<Boite p={[-0.24, 1.45, 0]} d={[0.03, 0.8, 0.95]} c={vannes > 0.05 ? '#0f2a38' : BOIS2} ombre={false} />
							<Cylindre p={[-0.3, (1.9 + haut + 0.9) / 2 + vannes * 0.55, 0]} rayon={0.05} h={haut + 0.9 - 1.9} c="#2b3238" seg={8} />
							<group position={[-0.5, haut + 0.95, 0]} rotation={[vannes * 9, 0, 0]}>
								<mesh rotation={[0, 0, Math.PI / 2]} castShadow><torusGeometry args={[0.32, 0.04, 8, 20]} /><meshStandardMaterial color="#b8342a" roughness={0.5} /></mesh>
							</group>
						</>}
					</group>
					{/* la poutre d'équilibre, qui sert à pousser le battant depuis le bord */}
					<Boite p={[-0.6, haut + 0.45, s * 2.9]} d={[0.32, 0.32, 6.2]} r={[s * 0.07, 0, 0]} c="#efe9df" />
				</group>
			))}
		</>
	);
};

/* ---------- le paysage ---------- */
const ARBRES: [number, number, number, number][] = [
	// x, z, taille, sorte (0 boule, 1 peuplier)
	[-95, 13, 1.1, 0], [-80, -12, 1.0, 0], [-66, 14, 0.9, 1], [-54, -13, 1.2, 0], [-44, 12, 1.0, 0], [-38, -20, 1.3, 1],
	[-17, 13.5, 1.0, 0], [-6, -13, 1.1, 0], [6, 14, 0.95, 0], [16, -12.5, 1.15, 1], [36, 13, 1.0, 0], [47, -24, 1.2, 0],
	[58, 12.5, 1.1, 1], [72, -13, 1.0, 0], [86, 13, 1.2, 0], [100, -12, 1.0, 1], [-70, 30, 1.6, 0], [-30, 34, 1.4, 1], [20, 32, 1.5, 0],
	[60, 34, 1.7, 0], [-50, -38, 1.5, 0], [10, -40, 1.6, 1], [70, -42, 1.4, 0], [28, -20, 0.8, 0], [-24, -26, 0.9, 0],
];
/** le canal, l'écluse et la campagne ; coupe = 1 retire le bord avant pour voir l'intérieur (vue en coupe) */
const Monde: React.FC<{t: number; coupe?: number; extra?: React.ReactNode}> = ({t, coupe = 0, extra}) => {
	const L = NIVEAU(t), bx = BATEAU_X(t);
	const opAvant = 1 - coupe;
	const debit = VANNES(t) * Math.sqrt(Math.max(0, 3 - L) / 3);
	const debitBas = VANNES_BAS(t) * Math.sqrt(Math.max(0, L) / 3);
	const sideBlocs = (s: number, avant: boolean) => {
		const op = avant ? opAvant : 1;
		const cache = avant && coupe > 0.98;
		return (
			<group>
				{/* aval : quai bas */}
				<Boite p={[-211.5, -1.15, s * 4.6]} d={[377, 4.7, 1.2]} c={PIERRE} />
				<Boite p={[-211.5, -1.3, s * 105.2]} d={[377, 5, 200]} c={HERBE} />
				{/* rampe d'herbe qui monte vers l'écluse */}
				<Boite p={[-29 + 0.24, 2.7 - 0.97, s * 105.2]} d={[12.4, 2, 200]} r={[0, 0, (14 * Math.PI) / 180]} c={HERBE2} />
				{/* écluse : murs de pierre et terre-plein (bloc qu'on enlève pour la coupe) */}
				<Boite p={[0, 0.85, s * 4.6]} d={[46, 6.7, 1.2]} c={PIERRE} op={op} visible={!cache} />
				<Boite p={[11, 4.28, s * 4.9]} d={[68, 0.16, 1.8]} c="#ece6da" op={op} visible={!cache} />
				<Boite p={[34, 1.85, s * 4.6]} d={[22, 4.7, 1.2]} c={PIERRE} op={op} visible={!cache} />
				<Boite p={[11, 0.5, s * (avant ? 17.6 : 105.2)]} d={[68, 7.4, avant ? 25.2 : 200]} c={HERBE} op={op} visible={!cache} />
				{avant && <Boite p={[11, 0.5, s * 117.6]} d={[68, 7.4, 175]} c={HERBE} />}
				{/* amont */}
				<Boite p={[222.5, 1.85, s * 4.6]} d={[355, 4.7, 1.2]} c={PIERRE} />
				<Boite p={[222.5, 4.28, s * 4.9]} d={[355, 0.16, 1.8]} c="#ece6da" />
				<Boite p={[222.5, 0.5, s * 105.2]} d={[355, 7.4, 200]} c={HERBE} />
				{/* chemin de halage */}
				<Boite p={[11, 4.22, s * 7.6]} d={[68, 0.06, 2.6]} c="#d9c9a3" ombre={false} op={op} visible={!cache} />
				<Boite p={[222.5, 4.22, s * 7.6]} d={[355, 0.06, 2.6]} c="#d9c9a3" ombre={false} />
				<Boite p={[-211.5, 1.22, s * 7.6]} d={[377, 0.06, 2.6]} c="#d9c9a3" ombre={false} />
			</group>
		);
	};
	return (
		<group>
			{/* fond du canal et section de terre */}
			<Boite p={[-210, -3.0, 0]} d={[380, 1, 8]} c={TERRE} />
			<Boite p={[0, -3.0, 0]} d={[42, 1, 8]} c="#9a8a74" />
			<Boite p={[22, -1.0, 0]} d={[2, 3, 8]} c={PIERRE2} />
			<Boite p={[211, 0.0, 0]} d={[378, 1, 8]} c={TERRE} />
			{sideBlocs(-1, false)}
			{sideBlocs(1, true)}
			{/* la tranche de la coupe : la terre sous le sas, vue de face */}
			{coupe > 0.02 && <><Boite p={[11, -7.5, 4.6]} d={[68, 8, 1.2]} c="#7d5f42" op={coupe} ombre={false} /><Boite p={[34, -2.0, 0]} d={[22, 3, 8]} c={TERRE} op={coupe} ombre={false} /></>}
			{/* échelle de niveau sur le mur du fond */}
			<Boite p={[19.3, 1.0, -3.93]} d={[0.5, 6.4, 0.06]} c="#ffffff" ombre={false} />
			{[0, 1, 2, 3, 4].map((k) => <Boite key={k} p={[19.3, -1.5 + k * 1.5 + 0.75 - 0.75, -3.89]} d={[0.5, 0.08, 0.03]} c="#c0392b" ombre={false} />)}
			{/* l'eau */}
			<Eau x0={-400} x1={-60} z0={-4} z1={4} bas={-2.5} haut={0} t={t} pas={1.2} sansFin />
			<Eau x0={-60} x1={-21} z0={-4} z1={4} bas={-2.5} haut={0} t={t} pas={0.45} agite={debitBas} source={-21} sansBout />
			<Eau x0={-21} x1={21} z0={-4} z1={4} bas={-2.5} haut={L} t={t} agite={Math.max(debit, debitBas)} source={debitBas > debit ? -21 : 21} pas={0.45} />
			<Eau x0={21.6} x1={400} z0={-4} z1={4} bas={0.5} haut={3} t={t} pas={1.2} sansBout />
			{/* les jets des vannes : l'eau du haut tombe dans le sas */}
			{[1, -1].map((s) => {
				const a = (20 * Math.PI) / 180, d = 2.1;
				const o: V3 = [21 + d * Math.sin(a) - 0.4, 1.45, s * (4 - d * Math.cos(a))];
				return <Gerbe key={s} o={o} v={[-5.2, 0.8, 0]} t={t + s * 0.3} n={200} vie={0.85} debit={debit > 0.12 ? 0.5 + 0.5 * debit : 0} surface={L} ecart={1.0} taille={0.11} />;
			})}
			{/* la vidange : l'eau du sas ressort en bouillonnant côté aval (les vannes du bas sont sous l'eau) */}
			{[1, -1].map((s) => <Gerbe key={'b' + s} o={[-21.9, -0.1, s * 2.0]} v={[-3.2, 2.6, 0]} t={t + s * 0.4} n={160} vie={0.9} debit={debitBas > 0.08 ? 0.5 + 0.5 * debitBas : 0} surface={0} ecart={1.4} taille={0.12} />)}
			<Porte x={-21} bas={-2.5} haut={4.4} angle={PORTE_BAS(t)} vannes={VANNES_BAS(t)} t={t} />
			<Porte x={21} bas={0.5} haut={4.4} angle={PORTE_HAUT(t)} vannes={VANNES(t)} t={t} />
			<Peniche x={bx} y={niveauA(bx, t)} t={t} />
			{/* la maison de l'éclusier et la campagne */}
			<Maison p={[33, 4.2, -15]} rot={0} />
			<Boite p={[33, 4.23, -10.2]} d={[1.4, 0.05, 4]} c="#d9c9a3" ombre={false} />
			{[[27, -12.5], [29, -12.5], [37, -12.6], [39, -12.4]].map(([x, z], i) => <mesh key={i} position={[x, 4.5, z]} castShadow><sphereGeometry args={[0.55, 14, 10]} /><meshStandardMaterial color={i % 2 ? '#e86a8a' : '#f2c94c'} roughness={0.9} /></mesh>)}
			{ARBRES.map(([x, z, s, k], i) => {
				const y = x < -35 ? 1.2 : x < -23 ? 1.2 + (x + 35) * 0.25 : 4.2;
				if (coupe > 0.98 && z > 0 && z < 31 && x > -23 && x < 45) return null;
				return k ? <Peuplier key={i} p={[x, y, z]} s={s} /> : <ArbreBoule key={i} p={[x, y, z]} s={s} c={i % 3 ? '#5f9e45' : '#6fae4f'} />;
			})}
			<Colline p={[-160, -10, -170]} r={120} c="#94bd78" />
			<Colline p={[60, -10, -220]} r={150} c="#8cb872" />
			<Colline p={[220, -10, -80]} r={110} c="#9cc382" />
			<Colline p={[-230, -10, 90]} r={130} c="#90bb76" />
			
			{extra}
		</group>
	);
};

/* ---------- un plan = une caméra + le monde + les textes ---------- */
type Texte = [number, string, Teinte?, number?];
const Plan3D = (debut: number, fin: number, cam: (t: number) => Cam, opts: {fondu?: [number, number]; coupe?: (t: number) => number; extra?: (t: number, c: Cam) => React.ReactNode; html?: (t: number, c: Cam) => React.ReactNode; textes?: Texte[]; portee?: number} = {}): React.FC => () => {
	const f = useCurrentFrame();
	const t = debut + f / 30;
	const c = respire(cam(t), t);
	const tx = (opts.textes || []).filter(([a]) => a <= t + 0.001).pop();
	return (
		<AbsoluteFill style={{background: '#cfe6f7'}}>
			<Scene3D cam={c} portee={opts.portee || 40}>
				<Monde t={t} coupe={opts.coupe ? opts.coupe(t) : 0} extra={opts.extra ? opts.extra(t, c) : null} />
			</Scene3D>
			<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0) 18%, rgba(0,0,0,0) 74%, rgba(0,0,0,0.32) 100%)'}} />
			{opts.html && opts.html(t, c)}
			{opts.fondu && <AbsoluteFill style={{background: '#eef6fb', opacity: Math.max(opts.fondu[0] ? 1 - clamp((t - debut) / opts.fondu[0]) : 0, opts.fondu[1] ? clamp((t - (fin - opts.fondu[1])) / opts.fondu[1]) : 0)}} />}
			{tx && <Pastille key={tx[0]} t={t} t0={tx[0] === 0 ? -1 : tx[0]} texte={tx[1]} teinte={tx[2]} n={tx[3]} />}
		</AbsoluteFill>
	);
};

/* 1. L'accroche : la péniche arrive devant l'écluse, on voit déjà la marche d'eau */
const P1 = Plan3D(0, 4.1, (t) => ({pos: kf(t, [[0, [-112, 24, 34]], [4.1, [-96, 17, 27]]]), cible: kf(t, [[0, [-55, 0, 0]], [4.1, [-36, 1, 0]]]), fov: 42}), {
	textes: [[0, '300 tonnes, 3 mètres, zéro pompe']], portee: 60,
});
/* 2. La marche : vue basse le long du canal */
const P2 = Plan3D(4.1, 6.9, (t) => ({pos: kf(t, [[4.1, [39, 21, -7]], [6.9, [34, 18, -5]]]), cible: kf(t, [[4.1, [9, -1, 0]], [6.9, [6, -1.5, 0]]]), fov: 46}), {
	textes: [[4.1, 'Le canal fait une marche']], portee: 45,
	extra: (t) => { const k = prog(t, 4.9, 5.7); return k > 0 ? <><Ligne a={[14.5, 0.02, -2.8]} b={[14.5, 3 * k, -2.8]} c="#ffd23f" e={0.14} /><Ligne a={[13.6, 0.02, -2.8]} b={[15.4, 0.02, -2.8]} c="#ffd23f" e={0.12} /><Ligne a={[mix(20.8, 13.6, k), 3, -2.8]} b={[20.8, 3, -2.8]} c="#ffd23f" e={0.09} /></> : null; },
	html: (t, c) => <Etiquette p={[14.5, 1.5, -2.8]} cam={c} texte="3 m" teinte="or" k={prog(t, 5.5, 5.9)} dx={-80} taille={46} />,
});
/* 3. Elle entre dans le sas : caméra haute qui suit le bateau */
const P3 = Plan3D(6.9, 9.2, (t) => { const b = BATEAU_X(t); return {pos: [b - 12, 25, -11], cible: [b + 9, 0, 0], fov: 44}; }, {
	textes: [[6.9, 'Le sas : un bassin, deux portes']],
	html: (t, c) => <><Etiquette p={[-21, 5.6, 0]} cam={c} texte="porte du bas" k={prog(t, 7.5, 7.8)} taille={34} /><Etiquette p={[21, 5.6, 0]} cam={c} texte="porte du haut" k={prog(t, 7.9, 8.2)} taille={34} /></>,
});
/* 4. Vue de dessus : 39 mètres, à peine plus que la péniche */
const P4 = Plan3D(9.2, 14.3, (t) => { const a = mix(-0.35, 0.25, prog(t, 9.2, 14.3)); return {pos: kf(t, [[9.2, [0, 66, 2]], [14.3, [2, 56, 1]]]), cible: [0, 0, 0], fov: 42, haut: [Math.cos(a), 0, Math.sin(a)]}; }, {
	textes: [[9.2, '39 mètres, fixés par une loi de 1879']], portee: 34,
	extra: (t) => { const k = prog(t, 9.4, 10.4); return k > 0 ? <><Ligne a={[-19.5, 4.6, -6.2]} b={[mix(-19.5, 19.5, k), 4.6, -6.2]} c="#ffd23f" e={0.22} />{[-19.5, 19.5].map((x) => <Ligne key={x} a={[x, 4.6, -5.4]} b={[x, 4.6, -7]} c="#ffd23f" e={0.18} />)}</> : null; },
	html: (t, c) => <><Etiquette p={[0, 4.6, -6.2]} cam={c} texte="39 m" teinte="or" k={prog(t, 10.2, 10.6)} taille={52} /><Etiquette p={[0, 3, 0]} cam={c} texte="péniche : 38,5 m" k={prog(t, 11.8, 12.2)} taille={36} dy={120} /></>,
});
/* 5. La porte du bas se referme derrière elle */
const P5 = Plan3D(14.3, 16.1, (t) => ({pos: kf(t, [[14.3, [-40, 12, 7]], [16.1, [-36, 10.5, 5.5]]]), cible: [-18, 0.5, 0], fov: 46}), {
	textes: [[14.3, 'La porte du bas se ferme', 'blanc', 1]],
});
/* 6. L'éclusier ouvre les vannes de la porte du haut */
const P6 = Plan3D(16.1, 18.55, (t) => ({pos: kf(t, [[16.1, [12.5, 14, -7.5]], [18.55, [14.5, 11.5, -6]]]), cible: [20.5, 1.2, 1.5], fov: 44}), {
	fondu: [0, 0.3],
	textes: [[16.1, 'On ouvre les vannes du haut', 'blanc', 2]],
	extra: (t) => { const k = prog(t, 16.8, 17.4); return k > 0 ? <Fleche a={[20.2, 2.3, 2.3]} b={[20.2, 3.6, 2.3]} c="#ffd23f" e={0.1} k={k} /> : null; },
});
/* 7. La gravité : la caméra traverse le mur, vue en coupe, l'eau se jette dans le sas */
const P7 = Plan3D(18.55, 23.25, (t) => ({pos: kf(t, [[18.55, [10, 7.5, 19]], [20.4, [9.2, 4.4, 19]], [23.25, [9.5, 4.0, 18]]]), cible: kf(t, [[18.55, [17.5, 2.6, 0]], [23.25, [18.5, 1.2, 0]]]), fov: 44}), {
	coupe: () => 1, portee: 30, fondu: [0.35, 0],
	textes: [[18.55, 'La gravité fait tout', 'or', 3]],
	extra: (t) => { const k = prog(t, 20.2, 21.0); const p = (t * 0.9) % 1; return k > 0 ? <>
		<Fleche a={[30, 2.0, 3]} b={[23.6, 2.0, 3]} c="#ffd23f" e={0.18} k={k} />
		<Fleche a={[19.6, 1.2, 3]} b={[13.5, -0.8, 3]} c="#ffd23f" e={0.18} k={prog(t, 20.6, 21.4)} />
		<mesh position={[mix(30, 24, p), 2.0, 3]}><sphereGeometry args={[0.32, 12, 8]} /><meshStandardMaterial color="#fff6c8" emissive="#ffd23f" emissiveIntensity={0.8} /></mesh>
	</> : null; },
});
/* 8. 600 000 litres : la caméra monte avec le bateau */
const P8 = Plan3D(23.25, 28.35, (t) => { const L = NIVEAU(t); return {pos: [mix(7, 9.5, prog(t, 23.25, 28.35)), L + 3.6, 26], cible: [15.5, L + 0.6, 0], fov: 46}; }, {
	coupe: () => 1, portee: 30,
	textes: [[23.25, '+ 600 000 litres', 'bleu'], [24.69, "Le bateau monte avec l'eau", 'blanc', 4]],
	html: (t, c) => { const L = NIVEAU(t); return <Etiquette p={[19.3, L, -3.8]} cam={c} texte={`+${L.toFixed(1).replace('.', ',')} m`} teinte="bleu" taille={44} dx={95} />; },
});
/* 9. La question : pourquoi la porte du haut tient ? */
const P9 = Plan3D(28.35, 30.76, (t) => ({pos: kf(t, [[28.35, [42, 17, 9]], [30.76, [34, 13.5, 5.5]]]), cible: [21.5, 2.2, 0], fov: 44}), {
	textes: [[28.35, 'Pourquoi elle ne cède pas ?', 'rouge']],
});
/* 10. Vue de dessus du V : l'eau plaque les battants l'un contre l'autre */
const P10 = Plan3D(30.76, 35.85, (t) => { const a = mix(0.15, -0.2, prog(t, 30.76, 35.85)); return {pos: kf(t, [[30.76, [25.5, 30, 0.5]], [35.85, [23.5, 23, 0.3]]]), cible: [21.6, 3, 0], fov: 42, haut: [Math.cos(a), 0, Math.sin(a)]}; }, {
	portee: 20,
	textes: [[30.76, "Porte en V : l'eau la plaque", 'rouge'], [34.38, "Jusqu'à 3 tonnes par m²", 'rouge']],
	extra: (t) => {
		const k = prog(t, 31.3, 32.0), d = Math.max(0, 3 - NIVEAU(t)) / 3, a = (20 * Math.PI) / 180, lg = 1.6 + 2.2 * d, p = (t * 1.4) % 1;
		return <>
			{prog(t, 30.9, 31.6) > 0 && [1, -1].map((s) => <Ligne key={s} a={[21, 4.75, s * 4]} b={[21 + mix(0, 4 * Math.tan(a), prog(t, 30.9, 31.6)), 4.75, s * mix(4, 0, prog(t, 30.9, 31.6))]} c="#ffd23f" e={0.16} />)}
			{k > 0 && [1, -1].flatMap((s) => [0.25, 0.5, 0.75].map((u) => {
				const px = 21 + 4 * u * Math.tan(a), pz = s * 4 * (1 - u);
				const nx = Math.cos(a), nz = s * Math.sin(a); // normale côté amont (vers +x)
				const off = 0.35 + p * 0.4;
				return <Fleche key={s + '' + u} a={[px + nx * (lg + off), 3.6, pz + nz * (lg + off)]} b={[px + nx * off, 3.6, pz + nz * off]} c="#e5533b" e={0.2} k={k} emisF={0.25} />;
			}))}
		</>;
	},
});
/* 11. Niveaux égaux : la porte s'ouvre */
const P11 = Plan3D(35.85, 38.05, (t) => ({pos: kf(t, [[35.85, [19.6, 3.4, 26]], [38.05, [21.6, 3.6, 23.5]]]), cible: kf(t, [[35.85, [20.6, 2.3, 0]], [38.05, [21.2, 2.5, 0]]]), fov: 32}), {
	coupe: () => 1, portee: 18,
	textes: [[35.85, "Niveaux égaux : elle s'ouvre", 'vert', 5]],
	extra: (t) => { const L = NIVEAU(t), k = prog(t, 36.1, 36.6); return k > 0 ? <><Ligne a={[16, L + 0.04, 4.05]} b={[mix(16, 20.75, k), L + 0.04, 4.05]} c="#ffffff" e={0.06} /><Ligne a={[22.6, 3.04, 4.05]} b={[mix(22.6, 27, k), 3.04, 4.05]} c="#ffffff" e={0.06} /></> : null; },
	html: (t, c) => <Etiquette p={[21.6, 5.6, 4.05]} cam={c} texte="= même niveau" teinte="vert" k={prog(t, 36.9, 37.3)} taille={46} />,
});
/* 11 bis. Vue de dessus : plus rien ne pousse, les deux battants s'ouvrent */
const P11b = Plan3D(38.05, 39.1, (t) => { const a = mix(0.1, -0.1, prog(t, 38.05, 39.1)); return {pos: kf(t, [[38.05, [24.5, 27, 0.3]], [39.1, [24, 24, 0.3]]]), cible: [22.2, 3, 0], fov: 44, haut: [Math.cos(a), 0, Math.sin(a)]}; }, {
	portee: 20,
	textes: [[38.05, "Niveaux égaux : elle s'ouvre", 'vert', 5]],
});
/* 12. La péniche repart, trois mètres plus haut */
const P12 = Plan3D(39.1, 41.05, (t) => { const b = BATEAU_X(t); return {pos: [b - 22, 9.5, 11], cible: [b + 14, 3, 0], fov: 46}; }, {
	fondu: [0, 0.3],
	textes: [[39.1, 'Elle repart, 3 m plus haut', 'vert']],
});
/* 13. Pour redescendre : on vide le sas vers le bas — la caméra s'envole */
const P13 = Plan3D(41.05, 45.3, (t) => ({pos: kf(t, [[41.05, [-47, 14, 17]], [45.3, [-55, 23, 27]]]), cible: kf(t, [[41.05, [-17, -0.5, 0]], [45.3, [-13, 0, 0]]]), fov: 44}), {
	portee: 40, fondu: [0.35, 0],
	extra: (t) => { const k = prog(t, 41.7, 42.3), p = (t * 0.8) % 1; return k > 0 ? <>
		<Fleche a={[-6, 7.6 - p * 0.6, 0]} b={[-6, 5.0 - p * 0.6, 0]} c="#2f86cf" e={0.3} k={k} />
	</> : null; },
	textes: [[41.05, 'Pour descendre : on vide le sas', 'bleu'], [43.2, 'Toujours sans pompe', 'or']],
});

export const PLANS: [number, number, React.FC][] = [
	[0, 4.1, P1], [4.1, 6.9, P2], [6.9, 9.2, P3], [9.2, 14.3, P4], [14.3, 16.1, P5], [16.1, 18.55, P6], [18.55, 23.25, P7],
	[23.25, 28.35, P8], [28.35, 30.76, P9], [30.76, 35.85, P10], [35.85, 38.05, P11], [38.05, 39.1, P11b], [39.1, 41.05, P12], [41.05, 45.3, P13],
];
