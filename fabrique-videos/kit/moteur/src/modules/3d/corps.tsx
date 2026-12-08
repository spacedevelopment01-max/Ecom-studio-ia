// Clap 3D, style « corps3d » (« Ce qui se passe dans ton corps si… ») : un corps humain stylisé en verre dépoli, sans
// visage, et ses organes procéduraux (cerveau et tronc cérébral, poumons et bronches, cœur et grands vaisseaux, diaphragme,
// foie, estomac, rate, reins, intestins, moelle épinière), plus les effets qui racontent un mécanisme : flux de particules
// le long d'un vaisseau (Flux), signal nerveux lumineux (Signal), halo sur un organe (Halo), jauge HTML (Jauge).
// Le monde est en mètres : le corps debout, pieds en y = 0, tête vers y = 1,75, face vers +z. Sa gauche est en +x (à
// droite de l'écran quand la caméra le regarde de face, comme sur une planche d'anatomie).
// Rendu logiciel comme toute la 3D : pas d'ombres portées ici (le verre n'en fait pas), ce qui garde le calcul raisonnable.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {L, H, V3, Cam, clamp, mix} from './index';

/* ---------- où sont les organes (pour viser la caméra et accrocher les étiquettes) ---------- */
export const ORGANES: Record<string, V3> = {
	tete: [0, 1.63, 0.0],
	cerveau: [0, 1.665, -0.005],
	bulbe: [0, 1.565, -0.03],          // le tronc cérébral, où sont les capteurs du gaz carbonique
	gorge: [0, 1.47, 0.02],
	poumons: [0, 1.25, 0.0],
	poumonG: [0.08, 1.26, 0.0],
	poumonD: [-0.08, 1.26, 0.0],
	coeur: [0.025, 1.215, 0.035],
	diaphragme: [0, 1.125, 0.0],
	foie: [-0.065, 1.085, 0.02],
	estomac: [0.06, 1.07, 0.035],
	rate: [0.115, 1.075, -0.035],
	reins: [0, 1.0, -0.055],
	intestins: [0, 0.94, 0.03],
	ventre: [0, 1.0, 0.0],
	corps: [0, 0.95, 0],
};

/* ---------- petites formes utiles ---------- */
const hash = (i: number, s = 1) => { const x = Math.sin(i * 12.9898 * s + 78.233) * 43758.5453; return x - Math.floor(x); };
/** une sphère déformée par une fonction (rayon multiplié selon la direction) */
function sphereDeformee(seg: number, f: (n: THREE.Vector3) => number): THREE.BufferGeometry {
	const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
	const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
	for (let i = 0; i < p.count; i++) {
		v.fromBufferAttribute(p, i); const n = v.clone().normalize();
		v.copy(n.multiplyScalar(f(n)));
		p.setXYZ(i, v.x, v.y, v.z);
	}
	g.computeVertexNormals();
	return g;
}
/** un tube le long de points, de rayon r (ou r0 → r1) */
function tube(points: V3[], r0: number, r1 = r0, seg = 40, rad = 10): THREE.BufferGeometry {
	const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
	const g = new THREE.TubeGeometry(c, seg, 1, rad, false);
	// rayon variable : on rapproche chaque anneau de l'axe
	const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
	for (let i = 0; i <= seg; i++) {
		const u = i / seg, ax = c.getPointAt(u), r = mix(r0, r1, u);
		for (let j = 0; j <= rad; j++) {
			const k = i * (rad + 1) + j;
			v.fromBufferAttribute(p, k).sub(ax).multiplyScalar(r).add(ax);
			p.setXYZ(k, v.x, v.y, v.z);
		}
	}
	g.computeVertexNormals();
	return g;
}
export const courbe = (points: V3[]) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));

/* ---------- matières ---------- */
/** la matière d'un organe : douce, un peu lumineuse de l'intérieur ; eteint = 0..1 le grise (pour mettre un autre en avant) */
const matOrgane = (c: string, eteint = 0, lueur = 0.22) => {
	// éteint, un organe devient un fantôme bleuté et transparent : l'organe allumé ressort en couleur, comme dans un atlas
	const col = new THREE.Color(c).lerp(new THREE.Color('#86aee0'), eteint * 0.85);
	return new THREE.MeshStandardMaterial({color: col, roughness: 0.48, metalness: 0.0, emissive: col, emissiveIntensity: lueur * (1 - eteint * 0.5), transparent: eteint > 0.01, opacity: 1 - eteint * 0.8, depthWrite: eteint < 0.3});
};
/** le verre dépoli du corps : bords lumineux (effet de Fresnel), centre presque transparent */
const matVerre = (couleur: string, force: number) => new THREE.ShaderMaterial({
	transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
	uniforms: {c: {value: new THREE.Color(couleur)}, f: {value: force}},
	vertexShader: 'varying vec3 n; varying vec3 vv; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix * normal); vv = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
	fragmentShader: 'uniform vec3 c; uniform float f; varying vec3 n; varying vec3 vv; void main(){ float r = 1.0 - abs(dot(normalize(n), normalize(vv))); float a = (0.05 + 0.55 * pow(r, 2.4)) * f; gl_FragColor = vec4(c * (0.75 + 0.6 * pow(r, 3.0)), a); }',
});

/* ---------- la scène : fond sombre élégant, lumière de studio ---------- */
const Fond: React.FC<{haut: string; bas: string}> = ({haut, bas}) => {
	const mat = useMemo(() => new THREE.ShaderMaterial({
		side: THREE.BackSide, depthWrite: false, fog: false,
		uniforms: {h: {value: new THREE.Color(haut)}, b: {value: new THREE.Color(bas)}},
		vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
		fragmentShader: 'uniform vec3 h; uniform vec3 b; varying vec3 p; void main(){ float k = clamp(p.y*0.8+0.5,0.0,1.0); gl_FragColor = vec4(mix(b,h,k),1.0); }',
	}), [haut, bas]);
	return <mesh material={mat} renderOrder={-10}><sphereGeometry args={[60, 32, 16]} /></mesh>;
};
const RigCorps: React.FC<{cam: Cam}> = ({cam}) => {
	const {camera} = useThree();
	useLayoutEffect(() => {
		const c = camera as THREE.PerspectiveCamera;
		c.up.set(...(cam.haut || [0, 1, 0]));
		c.position.set(...cam.pos);
		c.fov = cam.fov || 35;
		c.near = 0.01; c.far = 200;
		c.lookAt(...cam.cible);
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
	});
	return null;
};
export type AmbianceCorps = {fondHaut?: string; fondBas?: string; lumiere?: number};
/** le canevas plein écran du style corps3d : fond bleu nuit dégradé, lumière de face douce, contre-jours froids */
export const SceneCorps: React.FC<{cam: Cam; ambiance?: AmbianceCorps; children: React.ReactNode}> = ({cam, ambiance = {}, children}) => {
	const {fondHaut = '#24548e', fondBas = '#0a1934', lumiere = 1} = ambiance;
	return (
		<AbsoluteFill>
			<ThreeCanvas width={L} height={H} gl={{antialias: true}} dpr={1} camera={{position: cam.pos, fov: cam.fov || 35}}>
				<RigCorps cam={cam} />
				<Fond haut={fondHaut} bas={fondBas} />
				<hemisphereLight args={['#cfe6ff', '#2a3550', 1.1 * lumiere]} />
				<ambientLight intensity={0.35 * lumiere} />
				<directionalLight position={[2, 4, 5]} intensity={2.2 * lumiere} color="#fff4e6" />
				<directionalLight position={[-4, 2, -3]} intensity={1.4 * lumiere} color="#7fc4ff" />
				<directionalLight position={[3, -1, -4]} intensity={0.9 * lumiere} color="#c79bff" />
				{children}
			</ThreeCanvas>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 70% 55% at 50% 45%, rgba(110,180,255,0.22) 0%, rgba(0,0,0,0) 62%, rgba(2,8,20,0.5) 100%)'}} />
		</AbsoluteFill>
	);
};

/* ---------- la silhouette de verre ---------- */
/** le corps entier, en verre dépoli, sans visage ; op = opacité globale (0..1) */
export const Silhouette: React.FC<{op?: number; couleur?: string}> = ({op = 1, couleur = '#9fd4ff'}) => {
	const mat = useMemo(() => matVerre(couleur, op), [couleur, op]);
	const geos = useMemo(() => {
		// le tronc : un profil tourné (épaules, poitrine, taille, hanches), aplati d'avant en arrière
		const profil: [number, number][] = [[0.0, 0.86], [0.12, 0.865], [0.168, 0.9], [0.176, 0.96], [0.158, 1.02], [0.14, 1.08], [0.142, 1.14], [0.158, 1.22], [0.168, 1.3], [0.178, 1.37], [0.19, 1.415], [0.17, 1.445], [0.105, 1.465], [0.06, 1.475], [0.0, 1.478]];
		const tronc = new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), 48).scale(1, 1, 0.62);
		const tete = sphereDeformee(40, (n) => 1 + 0.06 * Math.max(0, -n.y) * Math.max(0, n.z) - 0.05 * Math.max(0, -n.y)).scale(0.082, 0.112, 0.098).translate(0, 1.635, 0.005);
		const cou = new THREE.CylinderGeometry(0.046, 0.054, 0.12, 24, 1, true).translate(0, 1.51, -0.005);
		const membres: THREE.BufferGeometry[] = [];
		const ovale = (p: V3, d: V3) => membres.push(new THREE.SphereGeometry(1, 24, 16).scale(...d).translate(...p));
		for (const s of [1, -1]) {
			membres.push(tube([[s * 0.17, 1.41, -0.01], [s * 0.215, 1.38, -0.01], [s * 0.245, 1.12, -0.012], [s * 0.262, 0.98, 0.01], [s * 0.272, 0.86, 0.03]], 0.046, 0.03, 48, 18)); // bras
			ovale([s * 0.276, 0.8, 0.036], [0.026, 0.06, 0.016]);  // main
			membres.push(tube([[s * 0.07, 0.95, 0.0], [s * 0.092, 0.82, 0.0], [s * 0.1, 0.5, 0.005], [s * 0.103, 0.3, -0.012], [s * 0.106, 0.07, -0.02]], 0.085, 0.042, 56, 20)); // jambe
			ovale([s * 0.108, 0.035, 0.03], [0.04, 0.03, 0.095]);  // pied
		}
		return {tronc, tete, cou, membres};
	}, []);
	if (op <= 0.01) return null;
	return (
		<group renderOrder={5}>
			<mesh geometry={geos.tronc} material={mat} renderOrder={5} />
			<mesh geometry={geos.tete} material={mat} renderOrder={5} />
			<mesh geometry={geos.cou} material={mat} renderOrder={5} />
			{geos.membres.map((g, i) => <mesh key={i} geometry={g} material={mat} renderOrder={5} />)}
		</group>
	);
};

/* ---------- les organes ---------- */
type Org = {eteint?: number; lueur?: number};
/** le cerveau (circonvolutions) et le tronc cérébral ; capteur = 0..1 fait briller le bulbe (capteurs du CO2) */
export const Cerveau: React.FC<Org & {capteur?: number; t?: number}> = ({eteint = 0, lueur = 0.2, capteur = 0, t = 0}) => {
	const geo = useMemo(() => sphereDeformee(72, (n) => {
		const plis = Math.sin(n.x * 38 + Math.sin(n.y * 21) * 2.2) * Math.sin(n.y * 31 + n.z * 17) * 0.5 + Math.sin(n.z * 44 + n.x * 9) * 0.5;
		const sillon = Math.exp(-Math.pow(n.x / 0.06, 2)) * 0.07 * Math.max(0, n.y + 0.3); // la séparation des deux hémisphères
		return 1 + 0.028 * plis - sillon - 0.12 * Math.max(0, -n.y - 0.35);
	}).scale(0.071, 0.06, 0.085).translate(0, 1.668, -0.004), []);
	const cervelet = useMemo(() => sphereDeformee(40, (n) => 1 + 0.02 * Math.sin(n.y * 60)).scale(0.042, 0.026, 0.032).translate(0, 1.612, -0.058), []);
	const tronc = useMemo(() => tube([[0, 1.64, -0.02], [0, 1.6, -0.028], [0, 1.555, -0.032], [0, 1.515, -0.04]], 0.016, 0.012, 20, 12), []);
	const m = useMemo(() => matOrgane('#f2b2bd', eteint, lueur), [eteint, lueur]);
	const mt = useMemo(() => matOrgane('#e7a0ae', eteint, lueur), [eteint, lueur]);
	const pulse = capteur > 0 ? capteur * (0.75 + 0.25 * Math.sin(t * (6 + capteur * 10))) : 0;
	return (
		<group>
			<mesh geometry={geo} material={m} renderOrder={2} />
			<mesh geometry={cervelet} material={mt} renderOrder={2} />
			<mesh geometry={tronc} material={mt} renderOrder={2} />
			{capteur > 0.01 && <Halo p={ORGANES.bulbe} r={0.016 + 0.022 * pulse} c="#ffcf4a" force={0.45 + 0.8 * pulse} />}
		</group>
	);
};
/** la moelle épinière, du tronc cérébral au bas du dos */
export const Moelle: React.FC<Org> = ({eteint = 0}) => {
	const g = useMemo(() => tube([[0, 1.515, -0.04], [0, 1.42, -0.075], [0, 1.25, -0.085], [0, 1.1, -0.08], [0, 0.98, -0.085]], 0.008, 0.006, 40, 8), []);
	const m = useMemo(() => matOrgane('#f4e3c7', eteint, 0.3), [eteint]);
	return <mesh geometry={g} material={m} renderOrder={2} />;
};
/** les deux poumons, la trachée et les bronches ; gonfle = 0 (vides) à 1 (pleins) */
export const Poumons: React.FC<Org & {gonfle?: number}> = ({eteint = 0, lueur = 0.22, gonfle = 0.7}) => {
	const lobe = (s: number) => sphereDeformee(48, (n) => {
		let r = 1 + 0.04 * Math.sin(n.y * 9 + n.x * 5) * Math.sin(n.z * 7);
		if (s > 0) r -= 0.28 * Math.exp(-(Math.pow((n.x + 0.75) / 0.45, 2) + Math.pow((n.y + 0.3) / 0.5, 2))) * Math.max(0, n.z + 0.3); // l'encoche du cœur (poumon gauche)
		r -= 0.25 * Math.max(0, -n.y - 0.55); // la base posée sur le diaphragme
		return r;
	});
	const geoG = useMemo(() => lobe(1).scale(0.066, 0.125, 0.072), []);
	const geoD = useMemo(() => lobe(-1).scale(0.072, 0.128, 0.074), []);
	const bronches = useMemo(() => {
		const gs: THREE.BufferGeometry[] = [tube([[0, 1.49, 0.02], [0, 1.42, 0.015], [0, 1.36, 0.005]], 0.011, 0.01, 16, 10)];
		for (const s of [1, -1]) {
			gs.push(tube([[0, 1.36, 0.005], [s * 0.03, 1.335, 0.0], [s * 0.06, 1.31, -0.005]], 0.0085, 0.006, 14, 8));
			for (let i = 0; i < 5; i++) {
				const a = -0.9 + i * 0.45;
				gs.push(tube([[s * 0.06, 1.31, -0.005], [s * (0.075 + 0.02 * Math.cos(a)), 1.29 + 0.04 * Math.sin(a), 0.01 * (i - 2)], [s * (0.085 + 0.035 * Math.cos(a)), 1.27 + 0.07 * Math.sin(a), 0.018 * (i - 2)]], 0.005, 0.0025, 10, 6));
			}
		}
		return gs;
	}, []);
	const m = useMemo(() => matOrgane('#f39aa8', eteint, lueur), [eteint, lueur]);
	const mb = useMemo(() => matOrgane('#f6d6c6', eteint, 0.3), [eteint]);
	const k = 0.86 + 0.14 * clamp(gonfle);
	return (
		<group>
			<group position={ORGANES.poumonG} scale={[k, 0.94 + 0.06 * gonfle, k]}><mesh geometry={geoG} material={m} renderOrder={2} /></group>
			<group position={ORGANES.poumonD} scale={[k, 0.94 + 0.06 * gonfle, k]}><mesh geometry={geoD} material={m} renderOrder={2} /></group>
			{bronches.map((g, i) => <mesh key={i} geometry={g} material={mb} renderOrder={3} />)}
		</group>
	);
};
/** le cœur, qui bat ; bpm = battements par minute ; t = temps (s) */
export const Coeur: React.FC<Org & {t: number; bpm?: number; echelle?: number}> = ({eteint = 0, lueur = 0.25, t, bpm = 70, echelle = 1}) => {
	const geo = useMemo(() => sphereDeformee(56, (n) => {
		// une forme de cœur : large en haut (oreillettes), une pointe nette en bas (l'apex), un sillon entre les ventricules
		const bas = Math.max(0, -n.y);
		const pointe = Math.pow(bas, 1.3) * 0.5;
		const sillon = 0.06 * Math.exp(-Math.pow((n.x - 0.15 * n.y) / 0.12, 2)) * Math.max(0, n.z);
		const oreillettes = 0.1 * Math.max(0, n.y - 0.35) * (1 + 0.6 * Math.sin(n.x * 4));
		return 1 - pointe - sillon + oreillettes;
	}).scale(0.05, 0.062, 0.045), []);
	const vaisseaux = useMemo(() => [
		tube([[0.012, 1.245, 0.03], [0.008, 1.29, 0.025], [-0.012, 1.315, 0.0], [-0.028, 1.29, -0.035], [-0.03, 1.2, -0.05], [-0.025, 1.0, -0.05]], 0.011, 0.009, 50, 12), // aorte
		tube([[-0.02, 1.235, 0.03], [-0.032, 1.29, 0.02], [-0.03, 1.36, 0.01]], 0.01, 0.009, 20, 10), // veine cave
		tube([[0.025, 1.245, 0.05], [0.045, 1.28, 0.04], [0.07, 1.285, 0.02]], 0.008, 0.007, 20, 10),  // artère pulmonaire
	], []);
	const m = useMemo(() => matOrgane('#d9474f', eteint, lueur), [eteint, lueur]);
	const mr = useMemo(() => matOrgane('#c8333d', eteint, 0.3), [eteint]);
	const mv = useMemo(() => matOrgane('#4f7fd6', eteint, 0.3), [eteint]);
	// le battement : deux temps (lub-dub) par cycle
	const ph = (t * bpm / 60) % 1;
	const b = Math.exp(-Math.pow((ph - 0.08) / 0.05, 2)) * 0.09 + Math.exp(-Math.pow((ph - 0.3) / 0.06, 2)) * 0.05;
	return (
		<group>
			<group position={ORGANES.coeur} rotation={[0.25, 0.2, 0.42]} scale={echelle * (1 + b)}>
				<mesh geometry={geo} material={m} renderOrder={2} />
			</group>
			<mesh geometry={vaisseaux[0]} material={mr} renderOrder={2} />
			<mesh geometry={vaisseaux[1]} material={mv} renderOrder={2} />
			<mesh geometry={vaisseaux[2]} material={mv} renderOrder={2} />
		</group>
	);
};
/** le diaphragme : un dôme fin sous les poumons ; monte = 0 (bas, inspiration) à 1 (haut) */
export const Diaphragme: React.FC<Org & {monte?: number}> = ({eteint = 0, monte = 0.5}) => {
	const geo = useMemo(() => new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI * 0.38).scale(0.15, 0.05, 0.095), []);
	const m = useMemo(() => { const x = matOrgane('#e9c0a8', eteint, 0.2); x.transparent = true; x.opacity = 0.32 * (1 - eteint * 0.6); x.depthWrite = false; x.side = THREE.DoubleSide; return x; }, [eteint]);
	return <mesh geometry={geo} material={m} position={[0, ORGANES.diaphragme[1] - 0.02 + 0.012 * monte, -0.005]} renderOrder={3} />;
};
/** le foie, l'estomac, la rate (serre = 0..1 la contracte), les reins et les intestins */
export const Ventre: React.FC<Org & {serre?: number; rateSeule?: boolean}> = ({eteint = 0, lueur = 0.22, serre = 0, rateSeule = false}) => {
	const foie = useMemo(() => sphereDeformee(40, (n) => 1 - 0.35 * Math.max(0, n.x) * Math.max(0, -n.y + 0.2) + 0.03 * Math.sin(n.y * 8)).scale(0.1, 0.055, 0.07), []);
	const estomac = useMemo(() => tube([[0.035, 1.12, 0.0], [0.065, 1.1, 0.02], [0.085, 1.065, 0.035], [0.07, 1.03, 0.045], [0.035, 1.025, 0.045], [0.0, 1.04, 0.04]], 0.024, 0.012, 40, 16), []);
	const haricot = (sx: number, sy: number, sz: number) => sphereDeformee(32, (n) => 1 - 0.3 * Math.exp(-Math.pow((n.x + 1) / 0.6, 2)) * Math.exp(-Math.pow(n.y / 0.5, 2))).scale(sx, sy, sz);
	const rate = useMemo(() => haricot(0.024, 0.05, 0.018).rotateZ(-0.35), []);
	const rein = useMemo(() => haricot(0.026, 0.045, 0.02), []);
	const intestins = useMemo(() => {
		const pts: V3[] = [];
		for (let i = 0; i <= 60; i++) {
			const u = i / 60, rang = Math.floor(u * 6), f = u * 6 - rang, sens = rang % 2 ? -1 : 1;
			pts.push([sens * (f - 0.5) * 0.15 + 0.012 * Math.sin(i * 1.7), 0.035 - rang * 0.014 + 0.006 * Math.sin(i * 2.3), 0.012 * Math.sin(i * 0.9)]);
		}
		return tube(pts, 0.0105, 0.0105, 240, 10);
	}, []);
	const colon = useMemo(() => tube([[-0.085, -0.06, 0.0], [-0.095, 0.0, 0.0], [-0.08, 0.06, 0.005], [0.0, 0.07, 0.015], [0.08, 0.06, 0.005], [0.095, 0.0, 0.0], [0.085, -0.06, 0.0], [0.03, -0.085, -0.01]], 0.019, 0.016, 80, 14), []);
	const mf = useMemo(() => matOrgane('#b8544a', eteint, lueur), [eteint, lueur]);
	const me = useMemo(() => matOrgane('#eea983', eteint, lueur), [eteint, lueur]);
	const mr = useMemo(() => matOrgane('#9b4fb0', 0, 0.3), []);
	const mre = useMemo(() => matOrgane('#a8463a', eteint, lueur), [eteint, lueur]);
	const mi = useMemo(() => matOrgane('#eab2a0', eteint, lueur * 0.8), [eteint, lueur]);
	const mc = useMemo(() => matOrgane('#d98f7a', eteint, lueur * 0.8), [eteint, lueur]);
	const kr = 1 - 0.22 * clamp(serre);
	const mrate = rateSeule ? mr : matOrgane('#9b4fb0', eteint, lueur);
	return (
		<group>
			{!rateSeule && <>
				<mesh geometry={foie} material={mf} position={ORGANES.foie} renderOrder={2} />
				<mesh geometry={estomac} material={me} renderOrder={2} />
				{[1, -1].map((s) => <mesh key={s} geometry={rein} material={mre} position={[s * 0.06, ORGANES.reins[1], ORGANES.reins[2]]} rotation={[0, 0, s > 0 ? Math.PI : 0]} renderOrder={2} />)}
				<mesh geometry={intestins} material={mi} position={ORGANES.intestins} renderOrder={2} />
				<mesh geometry={colon} material={mc} position={ORGANES.intestins} renderOrder={2} />
			</>}
			<mesh geometry={rate} material={mrate} position={ORGANES.rate} scale={[kr, 0.85 + 0.15 * kr, kr]} renderOrder={2} />
		</group>
	);
};

/* ---------- les effets qui racontent ---------- */
/** un halo lumineux (une sphère brillante et une auréole) */
export const Halo: React.FC<{p: V3; r: number; c?: string; force?: number}> = ({p, r, c = '#ffd23f', force = 1}) => (
	<group position={p}>
		<mesh renderOrder={9}><sphereGeometry args={[r * 0.45, 16, 12]} /><meshBasicMaterial color={c} transparent opacity={clamp(0.95 * force)} depthWrite={false} depthTest={false} /></mesh>
		<mesh renderOrder={9}><sphereGeometry args={[r, 20, 14]} /><meshBasicMaterial color={c} transparent opacity={clamp(0.3 * force)} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} /></mesh>
		<mesh renderOrder={9}><sphereGeometry args={[r * 1.9, 20, 14]} /><meshBasicMaterial color={c} transparent opacity={clamp(0.12 * force)} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} /></mesh>
	</group>
);
/** des particules qui suivent une courbe (globules, gaz carbonique, air) ; n particules, vitesse = tours par seconde ;
 *  densite = 0..1 (la part visible), taille en mètres, ecart = dispersion autour de la courbe */
export const Flux: React.FC<{c: THREE.CatmullRomCurve3; t: number; n?: number; vitesse?: number; densite?: number; taille?: number; ecart?: number; couleur?: string; lueur?: number; graine?: number}> = ({c, t, n = 60, vitesse = 0.25, densite = 1, taille = 0.004, ecart = 0.004, couleur = '#e23a3a', lueur = 0.6, graine = 1}) => {
	const ref = useRef<THREE.InstancedMesh>(null);
	const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
	useLayoutEffect(() => {
		const m = ref.current; if (!m) return;
		const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3();
		for (let i = 0; i < n; i++) {
			const u = (hash(i, graine) + t * vitesse * (0.85 + 0.3 * hash(i + 7, graine))) % 1;
			c.getPointAt(u, p);
			p.x += (hash(i + 3, graine) - 0.5) * 2 * ecart; p.y += (hash(i + 5, graine) - 0.5) * 2 * ecart; p.z += (hash(i + 9, graine) - 0.5) * 2 * ecart;
			const vis = hash(i + 11, graine) < densite ? 1 : 0;
			const bord = Math.min(1, u * 12, (1 - u) * 12);
			const s = taille * (0.7 + 0.6 * hash(i + 13, graine)) * vis * bord;
			M.compose(p, q, new THREE.Vector3(s, s * 0.75, s));
			m.setMatrixAt(i, M);
		}
		m.instanceMatrix.needsUpdate = true;
	});
	return <instancedMesh ref={ref} args={[geo, undefined, n]} renderOrder={6}><meshStandardMaterial color={couleur} emissive={couleur} emissiveIntensity={lueur} roughness={0.4} /></instancedMesh>;
};
/** un signal nerveux : une petite lumière qui file le long d'une courbe ; k = 0..1 sa position, traine = longueur de sa traînée */
export const Signal: React.FC<{c: THREE.CatmullRomCurve3; k: number; couleur?: string; r?: number; traine?: number}> = ({c, k, couleur = '#ffe26a', r = 0.01, traine = 0.12}) => {
	if (k <= 0 || k >= 1.0001) return null;
	const pts = [0, 0.25, 0.5, 0.75, 1].map((j) => { const u = clamp(k - traine * j); return {p: c.getPointAt(u).toArray() as V3, f: 1 - j}; });
	return <>{pts.map((x, i) => <Halo key={i} p={x.p} r={r * (0.5 + 0.5 * x.f)} c={couleur} force={x.f} />)}</>;
};

/* ---------- les grands vaisseaux (artères rouges, veines bleues) ---------- */
export const ARTERES: Record<string, V3[]> = {
	aorte: [[0.012, 1.245, 0.03], [0.008, 1.29, 0.025], [-0.012, 1.315, 0.0], [-0.028, 1.29, -0.035], [-0.03, 1.2, -0.05], [-0.022, 1.05, -0.05], [-0.01, 0.93, -0.03]],
	carotideG: [[-0.005, 1.31, 0.0], [0.02, 1.4, 0.0], [0.024, 1.5, 0.0], [0.02, 1.58, -0.01], [0.012, 1.63, -0.01]],
	carotideD: [[-0.015, 1.31, 0.0], [-0.03, 1.4, 0.0], [-0.03, 1.5, 0.0], [-0.024, 1.58, -0.01], [-0.014, 1.63, -0.01]],
	brasG: [[0.0, 1.31, 0.0], [0.09, 1.38, -0.01], [0.2, 1.38, -0.01], [0.238, 1.14, -0.01], [0.262, 0.95, 0.015], [0.272, 0.84, 0.03]],
	brasD: [[-0.02, 1.31, 0.0], [-0.1, 1.38, -0.01], [-0.2, 1.38, -0.01], [-0.238, 1.14, -0.01], [-0.262, 0.95, 0.015], [-0.272, 0.84, 0.03]],
	jambeG: [[-0.01, 0.93, -0.03], [0.06, 0.87, 0.0], [0.092, 0.7, 0.01], [0.1, 0.45, 0.0], [0.104, 0.12, -0.015]],
	jambeD: [[-0.01, 0.93, -0.03], [-0.07, 0.87, 0.0], [-0.092, 0.7, 0.01], [-0.1, 0.45, 0.0], [-0.104, 0.12, -0.015]],
	rate: [[-0.022, 1.08, -0.05], [0.04, 1.085, -0.05], [0.09, 1.08, -0.045], [0.112, 1.075, -0.036]],
};
const decale = (pts: V3[], d: V3): V3[] => pts.map(([x, y, z]) => [x + d[0], y + d[1], z + d[2]]);
export const Vaisseaux: React.FC<Org> = ({eteint = 0}) => {
	const gs = useMemo(() => {
		const a: THREE.BufferGeometry[] = [], v: THREE.BufferGeometry[] = [];
		for (const k of ['carotideG', 'carotideD', 'brasG', 'brasD', 'jambeG', 'jambeD']) {
			a.push(tube(ARTERES[k], 0.0055, 0.0035, 60, 8));
			v.push(tube(decale(ARTERES[k], [ARTERES[k][2][0] > 0 ? 0.012 : -0.012, 0, 0.01]), 0.006, 0.004, 60, 8));
		}
		a.push(tube(ARTERES.rate, 0.004, 0.003, 30, 8));
		return {a, v};
	}, []);
	const ma = useMemo(() => matOrgane('#d93a44', eteint, 0.35), [eteint]);
	const mv = useMemo(() => matOrgane('#4a78d4', eteint, 0.35), [eteint]);
	return <group>{gs.a.map((g, i) => <mesh key={'a' + i} geometry={g} material={ma} renderOrder={2} />)}{gs.v.map((g, i) => <mesh key={'v' + i} geometry={g} material={mv} renderOrder={2} />)}</group>;
};

/** le corps complet, organes compris ; allume = l'organe mis en avant (les autres s'éteignent un peu), eteint = 0..1 force */
export type Allume = 'tout' | 'cerveau' | 'poumons' | 'coeur' | 'ventre' | 'rate';
export const CorpsHumain: React.FC<{t: number; allume?: Allume; eteint?: number; verre?: number; gonfle?: number; bpm?: number; serre?: number; capteur?: number; monte?: number; extra?: React.ReactNode}> = ({t, allume = 'tout', eteint = 0.7, verre = 1, gonfle = 0.8, bpm = 70, serre = 0, capteur = 0, monte = 0.4, extra}) => {
	const e = (o: Allume) => (allume === 'tout' || allume === o ? 0 : eteint);
	return (
		<group>
			<Cerveau eteint={e('cerveau')} capteur={capteur} t={t} />
			<Moelle eteint={e('cerveau')} />
			<Vaisseaux eteint={allume === 'tout' ? 0 : eteint * 0.6} />
			<Poumons eteint={e('poumons')} gonfle={gonfle} />
			<Coeur eteint={e('coeur')} t={t} bpm={bpm} />
			<Diaphragme eteint={e('poumons')} monte={monte} />
			<Ventre eteint={allume === 'rate' ? eteint : e('ventre')} serre={serre} />
			{allume === 'rate' && <Ventre rateSeule serre={serre} />}
			{extra}
			<Silhouette op={verre} />
		</group>
	);
};

/* ---------- l'électrocardiogramme (bande HTML qui défile) : bpm = le rythme du moment ---------- */
export const Ecg: React.FC<{t: number; bpm: number; x?: number; y?: number; l?: number; h?: number; couleur?: string; op?: number}> = ({t, bpm, x = 90, y = 1330, l = 900, h = 170, couleur = '#5cf2a0', op = 1}) => {
	const n = 160, pts: string[] = [];
	for (let i = 0; i <= n; i++) {
		const u = i / n, tt = t - (1 - u) * 3; // les 3 dernières secondes
		const ph = ((tt * bpm) / 60) % 1;
		const v = Math.exp(-Math.pow((ph - 0.3) / 0.012, 2)) * 1 - Math.exp(-Math.pow((ph - 0.33) / 0.012, 2)) * 0.35 + Math.exp(-Math.pow((ph - 0.55) / 0.05, 2)) * 0.22 + Math.exp(-Math.pow((ph - 0.18) / 0.03, 2)) * 0.12;
		pts.push(`${(u * l).toFixed(1)},${(h * 0.62 - v * h * 0.55).toFixed(1)}`);
	}
	return (
		<svg style={{position: 'absolute', left: x, top: y, opacity: op}} width={l} height={h}>
			<rect x={0} y={0} width={l} height={h} rx={22} fill="rgba(6,16,32,0.6)" stroke="rgba(255,255,255,0.25)" strokeWidth={2} />
			<polyline points={pts.join(' ')} fill="none" stroke={couleur} strokeWidth={6} strokeLinejoin="round" style={{filter: `drop-shadow(0 0 8px ${couleur})`}} />
		</svg>
	);
};

/* ---------- une jauge HTML (ex. le gaz carbonique qui monte) ---------- */
export const Jauge: React.FC<{texte: string; v: number; couleur?: string; x?: number; y?: number; op?: number}> = ({texte, v, couleur = '#ffb13b', x = 90, y = 330, op = 1}) => (
	<div style={{position: 'absolute', left: x, top: y, width: 330, opacity: op, fontFamily: 'Inter'}}>
		<div style={{color: '#fff', fontWeight: 900, fontSize: 30, letterSpacing: 0.5, textShadow: '0 3px 10px rgba(0,0,0,0.5)', marginBottom: 10, whiteSpace: 'nowrap'}}>{texte}</div>
		<div style={{height: 26, borderRadius: 13, background: 'rgba(255,255,255,0.16)', border: '2px solid rgba(255,255,255,0.45)', overflow: 'hidden'}}>
			<div style={{width: `${clamp(v) * 100}%`, height: '100%', borderRadius: 13, background: `linear-gradient(90deg, #ffe08a, ${couleur})`, boxShadow: `0 0 18px ${couleur}`}} />
		</div>
	</div>
);
