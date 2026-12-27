// Le décor commun des styles « decoupe » et « pixels » : une vraie cuisine derrière, floue comme sur une vraie photo (peinte une
// seule fois par onglet, jamais floutée pendant le montage), un plan de travail, une planche arrondie, une lame en acier où les
// reflets glissent quand elle bouge, le jus qui gicle à chaque coup. Rien d'importé : tout est dessiné ici.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {hasard, toile, uneFois} from './physique';

export type NomAmbiance = 'noyer' | 'ardoise' | 'lin';
type C2 = CanvasRenderingContext2D;
const PIECES: Record<NomAmbiance, {mur: [string, string]; joint: string; jour: boolean; ciel: [string, string]; bois: string; pots: string[]; vert: [string, string]; cuivre: [string, string]; ronds: string[]; table: [string, string, string]}> = {
	noyer: {mur: ['#3b2a21', '#5a3f2e'], joint: 'rgba(255,220,180,.05)', jour: false, ciel: ['#1d2338', '#3a2f45'], bois: '#23160f', pots: ['#8a4b22', '#c98a3a', '#5c6b3a', '#b85c34', '#e0c08a'], vert: ['#3f6236', '#6f8f4c'], cuivre: ['#c8743a', '#ffc48a'], ronds: ['#ffcf8a', '#ff9d4d', '#ffe9c4'], table: ['#6b4631', 'rgba(20,8,2,', 'rgba(255,205,150,']},
	ardoise: {mur: ['#22303c', '#3b5163'], joint: 'rgba(210,235,255,.06)', jour: false, ciel: ['#0f1c33', '#2b4a6b'], bois: '#111a21', pots: ['#4d7d99', '#a9c7d6', '#d08a4a', '#5a6f7c', '#dfe9ef'], vert: ['#2f6257', '#62998a'], cuivre: ['#b9663a', '#ffbd8f'], ronds: ['#bfe6ff', '#8fd3ff', '#ffe2b0'], table: ['#3f4e5b', 'rgba(5,10,16,', 'rgba(200,230,255,']},
	lin: {mur: ['#f3e6d3', '#e0ccb2'], joint: 'rgba(150,110,70,.10)', jour: true, ciel: ['#fffdf4', '#dff0ff'], bois: '#a98157', pots: ['#e9a96b', '#f4d9a8', '#8fb58d', '#d97b5b', '#fffaf0'], vert: ['#6f9c58', '#a9c97f'], cuivre: ['#d98a52', '#ffe0c2'], ronds: ['#ffffff', '#fff3cf', '#ffe0a6'], table: ['#e9e2d8', 'rgba(120,110,105,', 'rgba(255,255,255,']},
};

/** le mur du fond, en unités de la scène : x de -5 à 5, y de -0,2 à 5,3 (140 px par unité) */
function peindreMur(c: C2, W: number, H: number, n: NomAmbiance) {
	const P = PIECES[n], X = (x: number) => (x + 5) * 140, Y = (y: number) => (5.3 - y) * 140, U = 140;
	const net = toile(W, H), q = net.getContext('2d')!;
	const g = q.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.mur[0]); g.addColorStop(1, P.mur[1]); q.fillStyle = g; q.fillRect(0, 0, W, H);
	q.strokeStyle = P.joint; q.lineWidth = 5;
	for (let j = 0; j < 16; j++) { const y = Y(j * 0.36); q.beginPath(); q.moveTo(0, y); q.lineTo(W, y); q.stroke(); for (let i = 0; i < 16; i++) { const x = X(-5 + i * 0.72 + (j % 2) * 0.36); q.beginPath(); q.moveTo(x, y); q.lineTo(x, y - 0.36 * U); q.stroke(); } }
	// la fenêtre, à gauche : le jour, ou la ville la nuit
	const fx = X(-3.7), fy = Y(4.7), fw = 2.7 * U, fh = 3.6 * U, f = q.createLinearGradient(0, fy, 0, fy + fh); f.addColorStop(0, P.ciel[0]); f.addColorStop(1, P.ciel[1]); q.fillStyle = f; q.fillRect(fx, fy, fw, fh);
	if (P.jour) { q.fillStyle = 'rgba(140,180,110,.6)'; for (let i = 0; i < 9; i++) { q.beginPath(); q.arc(fx + (i / 8) * fw, fy + fh * (0.8 + 0.12 * hasard(i)), 60 + 40 * hasard(i * 3), 0, 7); q.fill(); } }
	else for (let i = 0; i < 46; i++) { q.fillStyle = P.ronds[i % 3]; q.globalAlpha = 0.35 + 0.6 * hasard(i * 7); q.beginPath(); q.arc(fx + hasard(i) * fw, fy + fh * (0.35 + 0.62 * hasard(i * 3)), 5 + 9 * hasard(i * 5), 0, 7); q.fill(); }
	q.globalAlpha = 1; q.strokeStyle = P.bois; q.lineWidth = 20; q.strokeRect(fx, fy, fw, fh); q.lineWidth = 12; q.beginPath(); q.moveTo(fx + fw / 2, fy); q.lineTo(fx + fw / 2, fy + fh); q.moveTo(fx, fy + fh * 0.48); q.lineTo(fx + fw, fy + fh * 0.48); q.stroke();
	// deux étagères à droite, avec leurs bocaux et leurs bouteilles
	for (const [ye, n0] of [[1.42, 0], [2.62, 20]] as [number, number][]) {
		let x = 0.95;
		for (let i = 0; x < 4.4; i++) {
			const k = n0 + i, w = 0.26 + 0.24 * hasard(k * 3.3), h = 0.42 + 0.5 * hasard(k * 5.1), coul = P.pots[(k * 7) % P.pots.length], px = X(x), py = Y(ye + h);
			q.fillStyle = coul; q.beginPath(); (q as any).roundRect(px, py, w * U, h * U, 14); q.fill();
			if (hasard(k * 2.7) > 0.5) q.fillRect(px + w * U * 0.34, py - 0.2 * U, w * U * 0.32, 0.22 * U); else { q.fillStyle = P.bois; q.fillRect(px + 4, py - 0.06 * U, w * U - 8, 0.1 * U); }
			q.fillStyle = 'rgba(255,255,255,.35)'; q.fillRect(px + w * U * 0.16, py + 0.08 * U, w * U * 0.12, h * U * 0.7);
			x += w + 0.08 + 0.14 * hasard(k * 9.1);
		}
		q.fillStyle = P.bois; q.fillRect(X(0.75), Y(ye), 4.2 * U, 0.12 * U); q.fillStyle = 'rgba(0,0,0,.25)'; q.fillRect(X(0.75), Y(ye) + 0.12 * U, 4.2 * U, 0.12 * U);
	}
	// des casseroles en cuivre pendues, et une plante au pied de la fenêtre
	for (let i = 0; i < 3; i++) { const x = X(-0.55 + i * 0.5), y = Y(3.35 - 0.16 * i), r = (0.2 + 0.04 * i) * U, h = q.createRadialGradient(x - r * 0.4, y - r * 0.4, 2, x, y, r); h.addColorStop(0, P.cuivre[1]); h.addColorStop(1, P.cuivre[0]); q.fillStyle = P.bois; q.fillRect(x - 5, y - 0.75 * U, 10, 0.75 * U); q.fillStyle = h; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); }
	q.fillStyle = P.pots[0]; q.beginPath(); q.moveTo(X(-1.55), Y(0.62)); q.lineTo(X(-0.85), Y(0.62)); q.lineTo(X(-0.98), Y(-0.1)); q.lineTo(X(-1.42), Y(-0.1)); q.fill();
	for (let i = 0; i < 26; i++) { const a = -Math.PI * (0.06 + 0.88 * hasard(i * 2.1)), l = (0.35 + 0.85 * hasard(i * 4.3)) * U; q.save(); q.translate(X(-1.2) + Math.cos(a) * l, Y(0.75) + Math.sin(a) * l); q.rotate(a + 1.57); q.fillStyle = P.vert[i % 2]; q.beginPath(); q.ellipse(0, 0, 0.11 * U, 0.24 * U, 0, 0, 7); q.fill(); q.restore(); }
	// un saladier de fruits, à droite
	for (let i = 0; i < 6; i++) { q.fillStyle = ['#e8553e', '#f6b13c', '#8fbf4a', '#f08a3c', '#d9382f', '#f4d03c'][i]; q.beginPath(); q.arc(X(1.32 + 0.22 * i), Y(0.62 + 0.1 * Math.sin(i * 1.4)), 0.17 * U, 0, 7); q.fill(); }
	q.fillStyle = P.pots[4]; q.beginPath(); q.moveTo(X(1.05), Y(0.56)); q.lineTo(X(2.7), Y(0.56)); q.quadraticCurveTo(X(2.45), Y(-0.05), X(1.88), Y(-0.05)); q.quadraticCurveTo(X(1.3), Y(-0.05), X(1.05), Y(0.56)); q.fill();
	// tout est flou, comme derrière un vrai objectif ; puis les ronds de lumière, nets
	c.filter = 'blur(11px)'; c.drawImage(net, -16, -16, W + 32, H + 32); c.filter = 'none';
	c.globalCompositeOperation = P.jour ? 'soft-light' : 'screen';
	const l = c.createRadialGradient(X(-2.3), Y(3), 10, X(-2.3), Y(3), 5 * U); l.addColorStop(0, P.jour ? 'rgba(255,255,255,.95)' : 'rgba(255,190,110,.35)'); l.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = l; c.fillRect(0, 0, W, H);
	c.globalCompositeOperation = P.jour ? 'source-over' : 'screen';
	for (let i = 0; i < 34; i++) { const x = X(-4.6 + 9.2 * hasard(i * 1.9)), y = Y(0.5 + 4.4 * hasard(i * 6.1)), r = (0.08 + 0.2 * hasard(i * 3.7)) * U; c.globalAlpha = P.jour ? 0.1 + 0.16 * hasard(i * 8) : 0.08 + 0.2 * hasard(i * 8); c.fillStyle = P.ronds[i % 3]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha *= 0.8; c.strokeStyle = P.ronds[(i + 1) % 3]; c.lineWidth = 3; c.stroke(); }
	c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
/** le plan de travail, vu de dessus : marbre clair, planches de noyer ou ardoise */
function peindreTable(c: C2, W: number, H: number, n: NomAmbiance) {
	const P = PIECES[n], [fond, ombre, clair] = P.table; c.fillStyle = fond; c.fillRect(0, 0, W, H);
	if (n === 'noyer') for (let i = 0; i < 9; i++) { const y = (i * H) / 9, h = H / 9; c.fillStyle = `${ombre}${0.06 + 0.2 * hasard(i * 3)})`; c.fillRect(0, y, W, h); for (let k = 0; k < 26; k++) { c.strokeStyle = hasard(i * 31 + k) < 0.55 ? `${ombre}${0.1 + 0.16 * hasard(k + i)})` : `${clair}${0.03 + 0.07 * hasard(k * 3 + i)})`; c.lineWidth = 1 + 2.4 * hasard(k * 7 + i); const v = y + h * hasard(k * 5 + i * 11); c.beginPath(); c.moveTo(0, v); c.bezierCurveTo(W * 0.3, v + 6, W * 0.6, v - 6, W, v + 3); c.stroke(); } c.fillStyle = `${ombre}.6)`; c.fillRect(0, y, W, 3); c.fillStyle = `${clair}.12)`; c.fillRect(0, y + 3, W, 2); }
	else { for (let i = 0; i < 26; i++) { let x = hasard(i * 2.2) * W, y = hasard(i * 5.2) * H, a = -0.6 + 0.7 * hasard(i * 9); c.strokeStyle = `${i % 3 ? ombre : clair}${(n === 'lin' ? 0.07 : 0.09) + 0.12 * hasard(i * 4)})`; c.lineWidth = 1 + 5 * hasard(i * 7) * hasard(i * 3); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 16; k++) { a += (hasard(i * 17 + k) - 0.5) * 0.9; x += Math.cos(a) * 46; y += Math.sin(a) * 46; c.lineTo(x, y); } c.stroke(); } for (let i = 0; i < 900; i++) { c.fillStyle = `${i % 2 ? ombre : clair}${0.04 + 0.08 * hasard(i)})`; c.fillRect(hasard(i * 3) * W, hasard(i * 5) * H, 2, 2); } }
}
const texture = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/** la cuisine : le mur flou (sans éclairage : il est déjà peint avec sa lumière) et le plan de travail, qui reçoit les ombres */
export const Cuisine: React.FC<{ambiance: NomAmbiance; mur?: boolean}> = ({ambiance, mur = true}) => {
	const T = useMemo(() => ({mur: mur ? texture(uneFois('cuisine-mur-' + ambiance, 1400, 770, (c) => peindreMur(c, 1400, 770, ambiance))) : null, table: texture(uneFois('cuisine-table-' + ambiance, 1024, 768, (c) => peindreTable(c, 1024, 768, ambiance)))}), [ambiance, mur]);
	return <>
		{T.mur && <mesh position={[0, 2.55, -4.5]}><planeGeometry args={[10, 5.5]} /><meshBasicMaterial map={T.mur} toneMapped={false} /></mesh>}
		<mesh position={[0, -0.115, mur ? 0 : 1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={mur ? [13, 9.2] : [18, 14]} /><meshLambertMaterial map={T.table} /></mesh>
	</>;
};

/** la planche : ses bords sont arrondis, une rainure en fait le tour */
export const Planche: React.FC<{larg: number; prof: number; bois: THREE.Texture; z?: number}> = ({larg, prof, bois, z = 0.1}) => {
	const g = useMemo(() => new RoundedBoxGeometry(larg, 0.14, prof, 3, 0.055), [larg, prof]);
	const tex = useMemo(() => {
		const im = bois.image as HTMLCanvasElement, cv = toile(1024, 512), c = cv.getContext('2d')!; c.drawImage(im, 0, 0, 1024, 512);
		for (const [d, coul, w] of [[0, 'rgba(60,30,10,.55)', 9], [5, 'rgba(255,225,180,.45)', 3]] as [number, string, number][]) { c.strokeStyle = coul; c.lineWidth = w; c.beginPath(); (c as any).roundRect(40 + d, 36 + d, 944 - 2 * d, 440 - 2 * d, 40); c.stroke(); }
		const o = c.createRadialGradient(512, 256, 120, 512, 256, 620); o.addColorStop(0, 'rgba(255,240,215,.16)'); o.addColorStop(1, 'rgba(40,16,4,.34)'); c.fillStyle = o; c.fillRect(0, 0, 1024, 512);
		return texture(cv);
	}, [bois]);
	return <mesh geometry={g} position={[0, -0.07, z]} receiveShadow castShadow><meshStandardMaterial map={tex} roughness={0.5} /></mesh>;
};

/** l'acier de la lame : poli en long, le fil plus clair, et des reflets que la lame fait glisser en bougeant (`glisse`) */
export function useAcier(long: number) {
	const tex = useMemo(() => {
		const t = texture(uneFois('acier', 1024, 256, (c) => {
			const g = c.createLinearGradient(0, 0, 1024, 0); [[0, '#7c8893'], [0.13, '#c3ccd4'], [0.22, '#ffffff'], [0.3, '#aab5bf'], [0.47, '#6f7b87'], [0.6, '#dfe6ec'], [0.66, '#ffffff'], [0.74, '#98a4af'], [0.88, '#66727d'], [1, '#7c8893']].forEach(([k, v]) => g.addColorStop(k as number, v as string)); c.fillStyle = g; c.fillRect(0, 0, 1024, 256);
			for (let i = 0; i < 320; i++) { c.fillStyle = hasard(i) < 0.5 ? `rgba(255,255,255,${0.03 + 0.08 * hasard(i * 3)})` : `rgba(20,30,40,${0.03 + 0.08 * hasard(i * 3)})`; c.fillRect(0, hasard(i * 7) * 256, 1024, 1); }
			const o = c.createLinearGradient(0, 0, 0, 256); o.addColorStop(0, 'rgba(20,28,36,.5)'); o.addColorStop(0.35, 'rgba(20,28,36,0)'); c.fillStyle = o; c.fillRect(0, 0, 1024, 256);
			c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, 206, 1024, 50); c.fillStyle = 'rgba(40,52,64,.55)'; c.fillRect(0, 203, 1024, 3);
		}));
		t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1 / long, 2); return t;
	}, [long]);
	return tex;
}
/** la lame et son manche. `trainee` : la même lame, à peine visible, là où elle était un instant plus tôt */
export const LameAcier: React.FC<{lame: THREE.BufferGeometry; long: number; glisse: number; trainee?: [number, number][]; manche?: string}> = ({lame, long, glisse, trainee, manche = '#3a2418'}) => {
	const acier = useAcier(long), poignee = useMemo(() => new RoundedBoxGeometry(1.15, 0.23, 0.17, 3, 0.06), []);
	acier.offset.x = glisse;
	return <group>
		<mesh geometry={lame} castShadow><meshBasicMaterial map={acier} toneMapped={false} side={THREE.DoubleSide} /></mesh>
		{(trainee || []).map(([dy, o], i) => <mesh key={i} geometry={lame} position={[0, dy, 0]}><meshBasicMaterial color="#eaf2f8" transparent opacity={o} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>)}
		<mesh position={[long + 0.02, 0.27, 0]} castShadow><boxGeometry args={[0.14, 0.42, 0.09]} /><meshStandardMaterial color="#c9ced3" metalness={0.3} roughness={0.3} /></mesh>
		<mesh geometry={poignee} position={[long + 0.62, 0.3, 0]} castShadow><meshStandardMaterial color={manche} roughness={0.38} /></mesh>
		{[0.32, 0.62, 0.92].map((x) => <mesh key={x} position={[long + x, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.03, 0.03, 0.185, 12]} /><meshStandardMaterial color="#e3c27a" metalness={0.2} roughness={0.3} /></mesh>)}
	</group>;
};

/** ce qui gicle à chaque coup : des gouttes qui partent du trait de coupe, montent, retombent et s'écrasent. `coups` : le moment, la place,
 *  et la longueur du trait en x et en z. Tout se calcule du temps : la même image sort sur tous les onglets. */
export type Coup = {t: number; x: number; y: number; z: number; lx: number; lz: number};
export const Eclabousses: React.FC<{coups: Coup[]; t: number; couleurs: string[]; parCoup?: number; taille?: number; force?: number; brillant?: boolean}> = ({coups, t, couleurs, parCoup = 12, taille = 0.035, force = 1, brillant = true}) => {
	const VIE = 0.62, MAX = 10, inst = useRef<THREE.InstancedMesh>(null), N = parCoup * MAX, teintes = useMemo(() => couleurs.map((c) => new THREE.Color(c)), [couleurs.join()]);
	useLayoutEffect(() => {
		const im = inst.current; if (!im) return;
		const vifs = coups.map((c, i) => ({c, i})).filter(({c}) => t >= c.t && t < c.t + VIE).slice(-MAX), ob = new THREE.Object3D(); let n = 0;
		for (const {c, i} of vifs) for (let k = 0; k < parCoup; k++, n++) {
			const h = (q: number) => hasard(i * 57.3 + k * 9.7 + q), dt = t - c.t, vx = (h(1) - 0.5) * 2.6 * force, vz = (h(2) - 0.35) * 2.4 * force, vy = (1.4 + 2.3 * h(3)) * force, y = c.y + vy * dt - 5.6 * dt * dt, r = taille * (0.45 + 0.9 * h(4)) * (1 - 0.5 * (dt / VIE)), sol = y < r;
			ob.position.set(c.x + (h(5) - 0.5) * c.lx + vx * dt, sol ? r * 0.3 : y, c.z + (h(6) - 0.5) * c.lz + vz * dt); ob.scale.set(sol ? r * 1.5 : r, sol ? r * 0.3 : r * 1.15, sol ? r * 1.5 : r); ob.updateMatrix(); im.setMatrixAt(n, ob.matrix); im.setColorAt(n, teintes[Math.floor(h(7) * teintes.length)]);
		}
		im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
	});
	return <instancedMesh ref={inst} args={[undefined as any, undefined as any, N]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={brillant ? 0.12 : 0.8} /></instancedMesh>;
};

/** la face d'un petit cube : des bords plus sombres, comme si la lumière s'y perdait, et (`grain`) la chair, très légèrement piquetée */
export const texCube = (grain = true) => texture(uneFois('face-cube' + grain, 96, 96, (c) => {
	c.fillStyle = '#fff'; c.fillRect(0, 0, 96, 96);
	if (grain) for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(90,60,30,${0.03 + 0.07 * hasard(i * 3)})`; c.beginPath(); c.arc(hasard(i) * 96, hasard(i * 7) * 96, 0.8 + 1.8 * hasard(i * 5), 0, 7); c.fill(); }
	c.strokeStyle = 'rgba(70,40,20,.30)'; c.lineWidth = 5; c.strokeRect(1, 1, 94, 94); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.strokeRect(6, 6, 84, 84);
}));

/* ---------- le plan de travail, la lumière et la lame de « Devine l'image en pixels » ---------- */
const alea = (graine: number) => { let s = graine; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
export const AMBIANCES = {
	noyer: {fond: '#1d1917', mur: '#3a302b', plan: '#2c2a2b', bois: ['#c99561', 'rgba(120,70,30,', 'rgba(240,200,150,'], texte: '#fff7ef', mot: '#f2b14a', voile: 'rgba(0,0,0,'},
	ardoise: {fond: '#171b20', mur: '#2b333b', plan: '#23282e', bois: ['#d9b285', 'rgba(130,85,40,', 'rgba(250,220,180,'], texte: '#f4f8ff', mot: '#8fd3ff', voile: 'rgba(0,0,0,'},
	lin: {fond: '#e8dfd3', mur: '#ddd2c4', plan: '#c9bcab', bois: ['#b98552', 'rgba(110,60,25,', 'rgba(235,190,140,'], texte: '#2b221c', mot: '#b5562b', voile: 'rgba(255,248,240,'},
};
export function texBois(a: typeof AMBIANCES.noyer): THREE.Texture {
	const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d')!;
	g.fillStyle = a.bois[0]; g.fillRect(0, 0, 1024, 512);
	const h = alea(11);
	for (let i = 0; i < 160; i++) { const y = h() * 512; g.strokeStyle = h() < 0.5 ? `${a.bois[1]}${0.08 + h() * 0.18})` : `${a.bois[2]}${0.08 + h() * 0.12})`; g.lineWidth = 1 + h() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x / 140 + i) * 4); g.stroke(); }
	const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const Lumiere: React.FC = () => {
	const l = useRef<THREE.DirectionalLight>(null);
	useLayoutEffect(() => {
		const d = l.current; if (!d) return; d.target.position.set(0, 0.5, 0); d.target.updateMatrixWorld();
		const s = d.shadow.camera as THREE.OrthographicCamera; s.left = -4; s.right = 4; s.top = 4; s.bottom = -4; s.near = 1; s.far = 30; s.updateProjectionMatrix();
	});
	return <directionalLight ref={l} position={[-4.5, 7.5, 4]} intensity={2.4} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={4} />;
};

export function geoLame(long: number): THREE.BufferGeometry {
	const f = new THREE.Shape();
	f.moveTo(0, 0.02); f.quadraticCurveTo(long * 0.27, -0.01, long, 0); f.lineTo(long, 0.5); f.quadraticCurveTo(long * 0.45, 0.48, 0, 0.02);
	return new THREE.ExtrudeGeometry(f, {depth: 0.014, bevelEnabled: false, curveSegments: 24}).translate(0, 0, -0.007);
}
