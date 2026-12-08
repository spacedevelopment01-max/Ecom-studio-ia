// Clap 3D : les briques réutilisables d'une vidéo « explication en 3D » (Remotion + three.js + @react-three/fiber).
// Rendu obligatoire avec --gl=swangle (rendu logiciel) : outils/rendu.py le passe dès que plans.tsx importe '../modules/3d'.
// Contenu : Scene3D (canevas, ciel, soleil, ombres, reflets), Boite, Eau (eau transparente animée), ArbreBoule, Peuplier,
// Maison (toit de tuiles), Colline, Fleche, Gerbe (jet de particules), Ligne, la caméra animée (cam / kf / Cam),
// la projection d'un point 3D vers l'écran (projeter), et les textes à l'écran (Pastille, Etiquette).
// Le style corps3d (corps humain de verre et ses organes : SceneCorps, CorpsHumain, Flux, Signal, Halo, Jauge…) est dans corps.tsx.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

export const L = 1080, H = 1920;
export type V3 = [number, number, number];

/* ---------- temps et courbes ---------- */
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const doux = Easing.inOut(Easing.cubic);
/** de 0 à 1 entre a et b (adouci par défaut) */
export const prog = (t: number, a: number, b: number, e: (x: number) => number = doux) => e(clamp((t - a) / (b - a)));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** images clés : kf(t, [[t0, valeur0], [t1, valeur1], …]) adouci entre chaque clé */
export function kf(t: number, cles: [number, V3][], e: (x: number) => number = doux): V3 {
	if (t <= cles[0][0]) return cles[0][1];
	for (let i = 0; i < cles.length - 1; i++) {
		const [a, va] = cles[i], [b, vb] = cles[i + 1];
		if (t <= b) return mix3(va, vb, e((t - a) / (b - a)));
	}
	return cles[cles.length - 1][1];
}

/* ---------- la caméra ---------- */
export type Cam = {pos: V3; cible: V3; fov?: number; haut?: V3};
/** une caméra « tenue » : elle respire un peu, même pendant un plan fixe */
export const respire = (c: Cam, t: number, k = 1): Cam => ({
	...c,
	pos: [c.pos[0] + Math.sin(t * 0.7) * 0.25 * k, c.pos[1] + Math.sin(t * 0.9 + 1) * 0.15 * k, c.pos[2] + Math.cos(t * 0.6) * 0.25 * k],
});
const Rig: React.FC<{cam: Cam}> = ({cam}) => {
	const {camera} = useThree();
	useLayoutEffect(() => {
		const c = camera as THREE.PerspectiveCamera;
		c.up.set(...(cam.haut || [0, 1, 0]));
		c.position.set(...cam.pos);
		c.fov = cam.fov || 45;
		c.near = 0.1; c.far = 1200;
		c.lookAt(...cam.cible);
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
	});
	return null;
};
/** projette un point 3D sur l'écran 1080 × 1920 (pour poser un texte HTML sur la 3D) */
export function projeter(p: V3, cam: Cam): {x: number; y: number; devant: boolean} {
	const c = new THREE.PerspectiveCamera(cam.fov || 45, L / H, 0.1, 1200);
	c.up.set(...(cam.haut || [0, 1, 0]));
	c.position.set(...cam.pos);
	c.lookAt(...cam.cible);
	c.updateProjectionMatrix();
	c.updateMatrixWorld();
	const v = new THREE.Vector3(...p).project(c);
	return {x: (v.x + 1) / 2 * L, y: (1 - v.y) / 2 * H, devant: v.z < 1};
}

/* ---------- ciel, lumière, reflets ---------- */
const Ciel: React.FC<{haut: string; bas: string}> = ({haut, bas}) => {
	const mat = useMemo(() => new THREE.ShaderMaterial({
		side: THREE.BackSide, depthWrite: false, fog: false,
		uniforms: {h: {value: new THREE.Color(haut)}, b: {value: new THREE.Color(bas)}},
		vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
		fragmentShader: 'uniform vec3 h; uniform vec3 b; varying vec3 p; void main(){ float k = pow(clamp(p.y*1.6+0.05,0.0,1.0),0.7); gl_FragColor = vec4(mix(b,h,k),1.0); }',
	}), [haut, bas]);
	return <mesh material={mat} renderOrder={-10}><sphereGeometry args={[900, 32, 16]} /></mesh>;
};
const Reflets: React.FC<{force: number}> = ({force}) => {
	const {gl, scene} = useThree();
	useLayoutEffect(() => {
		const pm = new THREE.PMREMGenerator(gl);
		const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
		scene.environment = env;
		(scene as any).environmentIntensity = force;
		return () => { env.dispose(); pm.dispose(); };
	}, [gl, scene, force]);
	return null;
};
/** le soleil suit ce que regarde la caméra : ombres nettes partout, sans carte d'ombre géante */
const Soleil: React.FC<{cible: V3; dir: V3; force: number; couleur: string; portee: number}> = ({cible, dir, force, couleur, portee}) => {
	const lum = useRef<THREE.DirectionalLight>(null);
	useLayoutEffect(() => {
		const l = lum.current; if (!l) return;
		l.position.set(cible[0] + dir[0], cible[1] + dir[1], cible[2] + dir[2]);
		l.target.position.set(...cible);
		l.target.updateMatrixWorld();
		const s = l.shadow.camera as THREE.OrthographicCamera;
		s.left = -portee; s.right = portee; s.top = portee; s.bottom = -portee; s.near = 1; s.far = 400;
		s.updateProjectionMatrix();
	});
	return <directionalLight ref={lum} castShadow intensity={force} color={couleur} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} />;
};

export type Ambiance = {cielHaut?: string; cielBas?: string; soleil?: V3; force?: number; brume?: [number, number]};
/** le canevas 3D plein écran : ciel dégradé, soleil avec ombres douces, lumière du ciel, reflets, brume au loin */
/** reflets = reflets d'une pièce neutre sur les matières : plus joli, mais le rendu logiciel devient 3 fois plus lent */
export const Scene3D: React.FC<{cam: Cam; ambiance?: Ambiance; portee?: number; reflets?: boolean; children: React.ReactNode}> = ({cam, ambiance = {}, portee = 40, reflets = false, children}) => {
	const {cielHaut = '#4f9be0', cielBas = '#e6f2fb', soleil = [-40, 70, 45], force = 2.6, brume = [120, 520]} = ambiance;
	return (
		<AbsoluteFill>
			<ThreeCanvas width={L} height={H} shadows gl={{antialias: true}} dpr={1} camera={{position: cam.pos, fov: cam.fov || 45}}>
				<Rig cam={cam} />
				<Ciel haut={cielHaut} bas={cielBas} />
				<fog attach="fog" args={[cielBas, brume[0], brume[1]]} />
				<hemisphereLight args={['#d6ebff', '#7f9a5e', reflets ? 0.9 : 1.55]} />
				<ambientLight intensity={reflets ? 0.25 : 0.5} />
				<Soleil cible={cam.cible} dir={soleil} force={force} couleur="#fff0d8" portee={portee} />
				{reflets && <Reflets force={0.35} />}
				{children}
			</ThreeCanvas>
		</AbsoluteFill>
	);
};

/* ---------- formes simples ---------- */
type MatP = {c: string; rug?: number; met?: number; op?: number; emis?: string; emisF?: number};
export const Mat: React.FC<MatP> = ({c, rug = 0.85, met = 0, op = 1, emis, emisF = 0}) => (
	<meshStandardMaterial color={c} roughness={rug} metalness={met} transparent={op < 1} opacity={op} depthWrite={op >= 0.999} emissive={emis || '#000'} emissiveIntensity={emisF} />
);
/** une boîte : p = centre, d = dimensions */
export const Boite: React.FC<MatP & {p: V3; d: V3; r?: V3; ombre?: boolean; recoit?: boolean; visible?: boolean}> = ({p, d, r, ombre = true, recoit = true, visible = true, ...m}) => (
	<mesh position={p} rotation={r || [0, 0, 0]} castShadow={ombre && (m.op ?? 1) > 0.5} receiveShadow={recoit} visible={visible && (m.op ?? 1) > 0.01}>
		<boxGeometry args={d} />
		<Mat {...m} />
	</mesh>
);
export const Cylindre: React.FC<MatP & {p: V3; rayon: number; h: number; r?: V3; seg?: number; ombre?: boolean}> = ({p, rayon, h, r, seg = 20, ombre = true, ...m}) => (
	<mesh position={p} rotation={r || [0, 0, 0]} castShadow={ombre} receiveShadow>
		<cylinderGeometry args={[rayon, rayon, h, seg]} />
		<Mat {...m} />
	</mesh>
);

/* ---------- l'eau : légèrement transparente, avec de petites vagues ---------- */
const matEau = (c: string, op: number) => new THREE.MeshStandardMaterial({color: c, roughness: 0.12, metalness: 0.05, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide});
/** un volume d'eau entre x0..x1, z0..z1, du fond « bas » à la surface « haut » ; agite = force des remous (0 à 1) ;
 *  sansBout / sansFin = pas de face côté x0 / x1 (une porte ferme ce bout, ou un autre volume d'eau le prolonge) */
export const Eau: React.FC<{x0: number; x1: number; z0: number; z1: number; bas: number; haut: number; t: number; agite?: number; source?: number; c?: string; op?: number; pas?: number; sansBout?: boolean; sansFin?: boolean}> = ({x0, x1, z0, z1, bas, haut, t, agite = 0, source, c = '#3b9fc4', op = 0.74, pas = 0.6, sansBout = false, sansFin = false}) => {
	const lx = x1 - x0, lz = z1 - z0, hh = Math.max(0.02, haut - bas);
	const nx = Math.max(2, Math.min(140, Math.round(lx / pas))), nz = Math.max(2, Math.min(60, Math.round(lz / pas)));
	const geo = useMemo(() => new THREE.PlaneGeometry(lx, lz, nx, nz).rotateX(-Math.PI / 2), [lx, lz, nx, nz]);
	const mats = useMemo(() => ({surf: matEau(c, Math.min(0.9, op + 0.08)), cote: matEau(c, op), rien: new THREE.MeshBasicMaterial({visible: false})}), [c, op]);
	useLayoutEffect(() => {
		const a = geo.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < a.count; i++) {
			const x = a.getX(i) + x0 + lx / 2, z = a.getZ(i);
			let y = Math.sin(x * 0.9 + t * 2.1) * 0.025 + Math.sin(z * 1.7 - t * 1.6 + x * 0.3) * 0.02 + Math.sin((x + z) * 0.45 + t * 1.2) * 0.03;
			if (source !== undefined && agite > 0) {
				const d = Math.abs(x - source);
				y += agite * Math.exp(-d / 6) * (Math.sin(d * 2.2 - t * 7 + z * 0.8) * 0.12 + Math.sin(z * 3.1 + t * 5.3) * 0.05);
			}
			a.setY(i, y);
		}
		a.needsUpdate = true;
		geo.computeVertexNormals();
	});
	return (
		<group>
			<mesh geometry={geo} material={mats.surf} position={[x0 + lx / 2, haut, z0 + lz / 2]} receiveShadow renderOrder={2} />
			<mesh position={[x0 + lx / 2, bas + hh / 2, z0 + lz / 2]} material={[sansFin ? mats.rien : mats.cote, sansBout ? mats.rien : mats.cote, mats.rien, mats.rien, mats.cote, mats.cote]} renderOrder={1}>
				<boxGeometry args={[lx, hh, lz]} />
			</mesh>
		</group>
	);
};

/* ---------- la nature et les maisons ---------- */
export const ArbreBoule: React.FC<{p: V3; s?: number; c?: string}> = ({p, s = 1, c = '#5f9e45'}) => (
	<group position={p} scale={s}>
		<Cylindre p={[0, 1.4, 0]} rayon={0.22} h={2.8} c="#7a5536" seg={8} />
		<mesh position={[0, 3.6, 0]} castShadow receiveShadow><sphereGeometry args={[1.9, 24, 16]} /><Mat c={c} rug={0.95} /></mesh>
		<mesh position={[0.9, 3.0, 0.5]} castShadow receiveShadow><sphereGeometry args={[1.2, 20, 14]} /><Mat c={c} rug={0.95} /></mesh>
		<mesh position={[-0.8, 3.2, -0.4]} castShadow receiveShadow><sphereGeometry args={[1.3, 20, 14]} /><Mat c={c} rug={0.95} /></mesh>
	</group>
);
export const Peuplier: React.FC<{p: V3; s?: number; c?: string}> = ({p, s = 1, c = '#6aa64c'}) => (
	<group position={p} scale={s}>
		<Cylindre p={[0, 1, 0]} rayon={0.18} h={2} c="#7a5536" seg={8} />
		<mesh position={[0, 4.6, 0]} scale={[1, 2.6, 1]} castShadow receiveShadow><sphereGeometry args={[1.25, 22, 16]} /><Mat c={c} rug={0.95} /></mesh>
	</group>
);
export const Colline: React.FC<{p: V3; r: number; h?: number; c?: string}> = ({p, r, h = 0.35, c = '#86b26a'}) => (
	<mesh position={p} scale={[1, h, 1]} receiveShadow><sphereGeometry args={[r, 32, 16]} /><Mat c={c} rug={1} /></mesh>
);
/** un toit à deux pans (prisme) : l = longueur (axe x), w = largeur, h = hauteur */
const Toit: React.FC<{l: number; w: number; h: number; c: string}> = ({l, w, h, c}) => {
	const geo = useMemo(() => {
		const s = new THREE.Shape();
		s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
		return new THREE.ExtrudeGeometry(s, {depth: l, bevelEnabled: false}).translate(0, 0, -l / 2).rotateY(Math.PI / 2);
	}, [l, w, h]);
	return <mesh geometry={geo} castShadow receiveShadow><Mat c={c} rug={0.8} /></mesh>;
};
/** une petite maison blanche à toit de tuiles rouges, volets colorés ; rot = rotation autour de la verticale */
export const Maison: React.FC<{p: V3; rot?: number; l?: number; w?: number; h?: number; volets?: string}> = ({p, rot = 0, l = 7, w = 5.5, h = 3.6, volets = '#3d78a8'}) => (
	<group position={p} rotation={[0, rot, 0]}>
		<Boite p={[0, h / 2, 0]} d={[l, h, w]} c="#f3ede2" />
		<group position={[0, h, 0]}><Toit l={l + 0.6} w={w + 0.8} h={2.4} c="#c4492f" /></group>
		{[-0.85, 0.85].map((k) => [0.5].map((u) => <Boite key={k + '' + u} p={[k * l * 0.3, h * 0.55, w / 2 + 0.03]} d={[1.0, 1.2, 0.08]} c="#2c3e50" rug={0.3} />))}
		{[-0.85, 0.85].map((k) => [-1, 1].map((s) => <Boite key={k + '' + s} p={[k * l * 0.3 + s * 0.75, h * 0.55, w / 2 + 0.06]} d={[0.45, 1.25, 0.08]} c={volets} />))}
		<Boite p={[0, 1.05, w / 2 + 0.04]} d={[1.1, 2.1, 0.08]} c="#7a4a2e" />
		<Boite p={[l * 0.28, h + 2.0, -w * 0.15]} d={[0.6, 1.6, 0.6]} c="#d9cdbb" />
	</group>
);

/* ---------- flèches, lignes, jets ---------- */
/** une flèche 3D de a vers b ; k = 0..1 la fait pousser */
export const Fleche: React.FC<{a: V3; b: V3; c?: string; e?: number; k?: number; emisF?: number}> = ({a, b, c = '#ffcc33', e = 0.22, k = 1, emisF = 0.35}) => {
	const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
	const dir = vb.clone().sub(va); const lt = dir.length() * clamp(k); if (lt < 0.05) return null;
	dir.normalize();
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
	const tete = Math.min(lt * 0.45, e * 4.2), corps = lt - tete;
	return (
		<group position={a} quaternion={q}>
			<mesh position={[0, corps / 2, 0]} castShadow><cylinderGeometry args={[e, e, corps, 14]} /><Mat c={c} rug={0.4} emis={c} emisF={emisF} /></mesh>
			<mesh position={[0, corps + tete / 2, 0]} castShadow><coneGeometry args={[e * 2.6, tete, 18]} /><Mat c={c} rug={0.4} emis={c} emisF={emisF} /></mesh>
		</group>
	);
};
/** un trait 3D (cylindre fin) de a vers b */
export const Ligne: React.FC<{a: V3; b: V3; c?: string; e?: number; emisF?: number}> = ({a, b, c = '#ffffff', e = 0.06, emisF = 0.6}) => {
	const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
	const dir = vb.clone().sub(va); const lt = dir.length(); if (lt < 0.01) return null;
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
	const m = va.clone().add(vb).multiplyScalar(0.5);
	return <mesh position={[m.x, m.y, m.z]} quaternion={q}><cylinderGeometry args={[e, e, lt, 10]} /><Mat c={c} rug={0.5} emis={c} emisF={emisF} /></mesh>;
};
/** une gerbe de gouttes : n gouttes partent de o avec la vitesse v, tombent avec la gravité, et deviennent écume sous « surface » */
export const Gerbe: React.FC<{o: V3; v: V3; t: number; n?: number; vie?: number; debit?: number; surface: number; ecart?: number; taille?: number; c?: string}> = ({o, v, t, n = 90, vie = 0.9, debit = 1, surface, ecart = 0.5, taille = 0.13, c = '#e9f7ff'}) => {
	const ref = useRef<THREE.InstancedMesh>(null);
	const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
	useLayoutEffect(() => {
		const m = ref.current; if (!m) return;
		const M = new THREE.Matrix4(), q = new THREE.Quaternion();
		for (let i = 0; i < n; i++) {
			const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1, r3 = Math.abs(Math.sin(i * 3.71) * 9876.5) % 1;
			const tau = ((t / vie + i / n) % 1) * vie;
			const vx = v[0] * (0.8 + r1 * 0.4), vy = v[1] + (r2 - 0.5) * ecart, vz = v[2] + (r3 - 0.5) * ecart * 2;
			let x = o[0] + vx * tau, y = o[1] + vy * tau - 4.9 * tau * tau, z = o[2] + vz * tau;
			let s = taille * (0.6 + r2 * 0.8) * debit;
			if (y < surface) { y = surface + 0.04; s *= 1.6 * (1 - tau / vie); }
			if (debit <= 0.01) s = 0;
			M.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s));
			m.setMatrixAt(i, M);
		}
		m.instanceMatrix.needsUpdate = true;
	});
	return <instancedMesh ref={ref} args={[geo, undefined, n]}><meshStandardMaterial color={c} roughness={0.3} emissive="#cfefff" emissiveIntensity={0.35} transparent opacity={0.9} /></instancedMesh>;
};

/* ---------- textes à l'écran (HTML par-dessus la 3D) ---------- */
export const COULEURS = {
	blanc: {fond: 'rgba(255,255,255,0.96)', texte: '#17212c', rond: '#2f7fc1'},
	or: {fond: '#ffc83a', texte: '#2a1d00', rond: '#2a1d00'},
	rouge: {fond: '#e5533b', texte: '#ffffff', rond: '#ffffff'},
	vert: {fond: '#36a865', texte: '#ffffff', rond: '#ffffff'},
	bleu: {fond: '#2f86cf', texte: '#ffffff', rond: '#ffffff'},
};
export type Teinte = keyof typeof COULEURS;
/** l'étiquette en pastille, en haut de l'écran ; n = numéro d'étape (facultatif) ; t0 = moment d'apparition */
export const Pastille: React.FC<{t: number; t0: number; texte: string; teinte?: Teinte; n?: number; y?: number}> = ({t, t0, texte, teinte = 'blanc', n, y = 190}) => {
	const k = Easing.out(Easing.back(1.8))(clamp((t - t0) / 0.32));
	const C = COULEURS[teinte];
	return (
		<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
			<div style={{marginTop: y, transform: `translateY(${(1 - k) * -30}px) scale(${0.85 + 0.15 * k})`, opacity: clamp((t - t0) / 0.18), display: 'flex', alignItems: 'center', gap: 18, background: C.fond, borderRadius: 999, padding: n ? '16px 38px 16px 18px' : '18px 40px', boxShadow: '0 14px 36px rgba(10,30,50,0.28)', maxWidth: 980}}>
				{n !== undefined && <div style={{width: 58, height: 58, borderRadius: 29, background: C.rond, color: teinte === 'blanc' ? '#fff' : C.fond, fontFamily: 'Inter', fontWeight: 900, fontSize: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>{n}</div>}
				<div style={{fontFamily: 'Inter', fontWeight: 900, fontSize: 44, letterSpacing: 0.5, color: C.texte, textTransform: 'uppercase', lineHeight: 1.1, textAlign: 'center'}}>{texte}</div>
			</div>
		</AbsoluteFill>
	);
};
/** un petit texte accroché à un point 3D (cote, mesure) */
export const Etiquette: React.FC<{p: V3; cam: Cam; texte: string; k?: number; teinte?: Teinte; taille?: number; dx?: number; dy?: number}> = ({p, cam, texte, k = 1, teinte = 'blanc', taille = 40, dx = 0, dy = 0}) => {
	const s = projeter(p, cam); if (!s.devant || k <= 0.01) return null;
	const C = COULEURS[teinte];
	return (
		<div style={{position: 'absolute', left: s.x + dx, top: s.y + dy, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * Easing.out(Easing.back(2))(clamp(k))})`, opacity: clamp(k * 2), background: C.fond, color: C.texte, fontFamily: 'Inter', fontWeight: 900, fontSize: taille, padding: '8px 20px', borderRadius: 16, boxShadow: '0 8px 22px rgba(0,0,0,0.25)', whiteSpace: 'nowrap'}}>{texte}</div>
	);
};

export * from './corps';
