// « Devine l'image en pixels » (style pixels), sans voix. Une vraie photo posée sur un bloc, sur une planche en bois ; chaque
// coup de couteau coupe UNE bande en deux, l'une après l'autre en avançant sur le bloc (les colonnes de gauche à droite, puis
// les lignes du haut vers le bas), et chaque carré prend la couleur moyenne de la photo à cet endroit : 1 carré, puis 2, 4,
// 6, 8, 12, 16, 20… jusqu'à 16 384 en 254 coups. On devine de plus en plus, puis la photo nette apparaît avec la réponse.
// Les compteurs (coupes et pixels) et les coupes viennent de outils/physique/pixels.py, qui calcule tout : medias/pixels.json
// (chaque coup : son axe, sa place en 128es, son temps), medias/pixels.bin (la photo en 128 × 128 carrés, d'où se tire la
// moyenne de chaque bande), medias/pixels.jpg (la photo nette).
// Dans plans.tsx :  import {Pixels} from '../formats/pixels';   export const PLANS = [[0, <duree>, () => <Pixels />]];
// Rendu 3D : outils/rendu.py passe --gl=swangle tout seul quand plans.tsx importe '../formats/pixels'.
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, useCurrentFrame, Easing, staticFile, delayRender, continueRender} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useDonnees, useOctets} from './physique';
import {AMBIANCES, texBois, Lumiere, geoLame} from './decoupe';

const L = 1080, H = 1920, IPS = 30;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const COTE = 3.2, HAUT = 0.42;   // le bloc : 3,2 de côté, 0,42 de haut
const FIN = 128;                 // la grille la plus fine : 128 × 128
// le geste d'un coup (mêmes valeurs que outils/physique/pixels.py) : la lame glisse jusqu'à la bande, descend sur le bloc, le
// traverse (TRAVERSE de son coup, le temps du son qui tranche), touche la planche à CONTACT, puis remonte
const GLISSE = 0.3, CONTACT = 0.65, TRAVERSE = 0.2;

type Etape = {nx: number; nz: number; coupes: number; pixels: number; t: number; d?: number; axe?: 'x' | 'z'; cut?: number};
export type ScenePixels = {format: 'pixels'; graine: number; ambiance: 'noyer' | 'ardoise' | 'lin'; question: string; reponse: string;
	chute?: string | null; duree: number; revele: number; balancement: number; etapes: Etape[]};
type Amb = typeof AMBIANCES.noyer;

/** l'étape visible au temps t : la bande se coupe quand la lame touche la planche */
const contact = (e: Etape) => e.t + (e.d || 0) * CONTACT;
function etapeA(S: ScenePixels, t: number) { let i = 0; for (let k = 1; k < S.etapes.length; k++) if (t >= contact(S.etapes[k])) i = k; else break; return i; }

/** les bords des bandes après i coups, en 128es (colonnes bx de gauche à droite, lignes bz du haut vers le bas) */
function bords(S: ScenePixels, i: number) {
	const bx = [0, FIN], bz = [0, FIN];
	for (let k = 1; k <= i; k++) {
		const e = S.etapes[k], b = e.axe === 'x' ? bx : bz, c = e.cut || 0;
		let j = 0; while (j < b.length && b[j] < c) j++;
		b.splice(j, 0, c);
	}
	return {bx, bz};
}

/** les sommes cumulées de la photo 128 × 128 : la moyenne de n'importe quelle bande en quatre lectures */
function sommes(oct: Uint8Array) {
	const W = FIN + 1, s = new Float64Array(W * W * 3);
	for (let z = 0; z < FIN; z++) for (let x = 0; x < FIN; x++) for (let c = 0; c < 3; c++) {
		const i = ((z + 1) * W + (x + 1)) * 3 + c;
		s[i] = oct[(z * FIN + x) * 3 + c] + s[(z * W + x + 1) * 3 + c] + s[((z + 1) * W + x) * 3 + c] - s[(z * W + x) * 3 + c];
	}
	return s;
}
function moyenne(s: Float64Array, x0: number, x1: number, z0: number, z1: number, c: number) {
	const W = FIN + 1, a = (x1 - x0) * (z1 - z0);
	return (s[(z1 * W + x1) * 3 + c] - s[(z0 * W + x1) * 3 + c] - s[(z1 * W + x0) * 3 + c] + s[(z0 * W + x0) * 3 + c]) / a;
}

/** la photo nette (pour la fin) ; le rendu attend qu'elle soit chargée */
function usePhoto(): THREE.Texture | null {
	const [tex, setTex] = useState<THREE.Texture | null>(null);
	const [h] = useState(() => delayRender('photo pixels'));
	useEffect(() => {
		new THREE.TextureLoader().load(staticFile('courante/medias/pixels.jpg'), (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; setTex(t); continueRender(h); },
			undefined, () => continueRender(h));
	}, [h]);
	return tex;
}

/** saut est le saut de la version décalée (0 → 1 à la révélation) : la caméra fonce vers la photo et tremble un instant */
const Camera: React.FC<{t: number; b: number; saut?: number; secousse?: number}> = ({t, b, saut = 0, secousse = 0}) => {
	const {camera} = useThree();
	useLayoutEffect(() => {
		const c = camera as THREE.PerspectiveCamera, z = 1 - 0.1 * saut, tr = secousse * 0.06;
		c.position.set(Math.sin(t * 0.22 + b) * 0.35 * z + Math.sin(t * 61) * tr, (8.6 + Math.sin(t * 0.35 + b) * 0.08) * z + Math.sin(t * 47) * tr, 5.6 * z + 0.25 * (1 - z));
		c.fov = 38; c.near = 0.1; c.far = 100;
		// 3.33 : l'image monte de 70 px : le compteur tient au-dessus de la légende des applications
		c.lookAt(0, 0, 0.25); c.setViewOffset(L, H, 0, 70, L, H); c.updateProjectionMatrix(); c.updateMatrixWorld();
	});
	return null;
};

/** le couteau du coup c : il glisse jusqu'à sa bande, descend, traverse le bloc, touche la planche et remonte. Les colonnes se
 *  coupent lame de face vers le fond, manche vers soi ; les lignes, lame en travers, manche à gauche (comme la référence). */
const Couteau: React.FC<{S: ScenePixels; c: number; t: number}> = ({S, c, t}) => {
	const long = COTE + 0.9, lame = useMemo(() => geoLame(long), [long]);
	const e = S.etapes[c], d = e.d || 0.5, k = (t - e.t) / d;
	const v = ((e.cut || 0) / FIN - 0.5) * COTE;
	const p = S.etapes[c - 1], avant = c > 1 && p.axe === e.axe ? ((p.cut || 0) / FIN - 0.5) * COTE : -COTE / 2 - 0.5;
	const haut = HAUT + clamp(d * 1.3, 0.1, 1.2);   // la lame se lève moins quand les coups se serrent
	let x = v, y: number;
	if (k < GLISSE) { x = mix(avant, v, Easing.inOut(Easing.quad)(clamp(k / GLISSE))); y = haut; }
	else if (k < CONTACT - TRAVERSE) y = mix(haut, HAUT, Easing.in(Easing.quad)((k - GLISSE) / (CONTACT - TRAVERSE - GLISSE)));
	else if (k < CONTACT) y = mix(HAUT, 0, (k - CONTACT + TRAVERSE) / TRAVERSE);
	else if (k <= 1) y = mix(0, haut, Easing.out(Easing.quad)((k - CONTACT) / (1 - CONTACT)));
	else y = haut + (t - e.t - d) * 7;   // après le dernier coup, le couteau s'en va
	if (y > 6) return null;
	const piece = <group scale={1.25}>
		<mesh geometry={lame} castShadow><meshStandardMaterial color="#eef1f4" metalness={0.45} roughness={0.22} emissive="#3b4148" emissiveIntensity={0.35} side={THREE.DoubleSide} /></mesh>
		<mesh position={[long + 0.55, 0.3, 0]} castShadow><boxGeometry args={[1.1, 0.2, 0.16]} /><meshStandardMaterial color="#3a2418" roughness={0.45} /></mesh>
		{[long + 0.3, long + 0.75].map((q) => <mesh key={q} position={[q, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.17, 10]} /><meshStandardMaterial color="#b8bcc0" metalness={0.9} roughness={0.25} /></mesh>)}
	</group>;
	// la lame penche un peu autour de son fil (qui reste sur la ligne de coupe) : on voit sa face, qui prend la lumière
	return e.axe === 'x'
		? <group position={[x, y, -COTE / 2 - 0.45]} rotation={[0, -Math.PI / 2, 0]}><group rotation={[0.8, 0, 0]}>{piece}</group></group>
		: <group position={[COTE / 2 + 0.45, y, x]} rotation={[0, Math.PI, 0]}><group rotation={[0.75, 0, 0]}>{piece}</group></group>;
};

const Monde: React.FC<{S: ScenePixels; t: number; som: Float64Array; photo: THREE.Texture | null; amb: Amb}> = ({S, t, som, photo, amb}) => {
	const i = etapeA(S, t), e = S.etapes[i];
	const bois = useMemo(() => texBois(amb), [amb]);
	const inst = useRef<THREE.InstancedMesh>(null);
	useLayoutEffect(() => {
		const im = inst.current; if (!im) return;
		const {bx, bz} = bords(S, i), ob = new THREE.Object3D(), c = new THREE.Color(), u = COTE / FIN;
		let n = 0;
		for (let j = 0; j + 1 < bz.length; j++) for (let k = 0; k + 1 < bx.length; k++, n++) {
			const cw = (bx[k + 1] - bx[k]) * u, cd = (bz[j + 1] - bz[j]) * u;
			const jx = Math.min(0.03, cw * 0.12), jz = Math.min(0.03, cd * 0.12);   // les rainures du couteau
			ob.position.set(-COTE / 2 + (bx[k] + bx[k + 1]) / 2 * u, HAUT / 2, -COTE / 2 + (bz[j] + bz[j + 1]) / 2 * u);
			ob.scale.set(cw - jx, HAUT, cd - jz); ob.updateMatrix(); im.setMatrixAt(n, ob.matrix);
			c.setRGB(moyenne(som, bx[k], bx[k + 1], bz[j], bz[j + 1], 0) / 255, moyenne(som, bx[k], bx[k + 1], bz[j], bz[j + 1], 1) / 255,
				moyenne(som, bx[k], bx[k + 1], bz[j], bz[j + 1], 2) / 255, THREE.SRGBColorSpace);
			im.setColorAt(n, c);
		}
		im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
	});
	// le coup en cours : le dernier commencé (avant le premier, le couteau attend au-dessus du bloc)
	let c = 1; for (let k = 1; k < S.etapes.length; k++) if (t >= S.etapes[k].t) c = k; else break;
	const net = clamp((t - S.revele) / 0.7) * 0.9;
	return <>
		<Camera t={t} b={S.balancement} saut={S.chute ? Easing.out(Easing.back(1.8))(clamp((t - S.revele) / 0.45)) : 0}
			secousse={S.chute ? clamp(1 - (t - S.revele) / 0.4) * (t >= S.revele ? 1 : 0) : 0} />
		<color attach="background" args={[amb.fond]} />
		<hemisphereLight args={['#fff3e6', '#3a2a20', 1.0]} />
		<ambientLight intensity={0.35} />
		<Lumiere />
		<pointLight position={[3, 2.5, 3]} intensity={5} distance={12} color="#ffd6b0" />
		<mesh position={[0, -0.16, 0]} receiveShadow><boxGeometry args={[40, 0.1, 40]} /><meshStandardMaterial color={amb.plan} roughness={0.7} /></mesh>
		<mesh position={[0, -0.06, 0.1]} receiveShadow castShadow><boxGeometry args={[5.2, 0.12, 4.6]} /><meshStandardMaterial map={bois} roughness={0.75} /></mesh>
		<instancedMesh key={i} ref={inst} args={[undefined as any, undefined as any, e.nx * e.nz]} castShadow receiveShadow frustumCulled={false}>
			<boxGeometry args={[1, 1, 1]} />
			<meshStandardMaterial roughness={0.62} />
		</instancedMesh>
		{photo && net > 0 && <mesh position={[0, HAUT + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[COTE, COTE]} /><meshBasicMaterial map={photo} transparent opacity={net} toneMapped={false} />
		</mesh>}
		<Couteau S={S} c={c} t={Math.max(t, S.etapes[1].t)} />
	</>;
};

const ombre = (a: Amb, f = 1) => a === AMBIANCES.lin ? `0 ${4 * f}px ${18 * f}px rgba(255,255,255,0.8)` : `0 ${6 * f}px ${26 * f}px rgba(0,0,0,0.7)`;
const nb = (v: number) => v.toLocaleString('fr-FR').replace(/ | /g, ' ');

/** La vidéo entière, en un seul plan (de 0 à la durée de config.json). question / reponse changent les textes du calcul. */
export const Pixels: React.FC<{question?: string; reponse?: string; chute?: string}> = ({question, reponse, chute}) => {
	const S = useDonnees<ScenePixels>('pixels.json');
	const bin = useOctets('pixels.bin');
	const photo = usePhoto();
	const t = useCurrentFrame() / IPS;
	const som = useMemo(() => (bin ? sommes(new Uint8Array(bin)) : null), [bin]);
	if (!S || !som) return null;
	const amb = AMBIANCES[S.ambiance] || AMBIANCES.noyer, e = S.etapes[etapeA(S, t)];
	// la question s'efface d'abord (0,12 s), puis la réponse saute à sa place : jamais les deux mêlées
	const efface = clamp((t - S.revele) / 0.12), r = clamp((t - S.revele - 0.12) / 0.35), saut = r < 1 ? Easing.out(Easing.back(2.2))(r) : 1;
	const q = (question || S.question).toUpperCase(), rep = (chute || S.chute || reponse || S.reponse).toUpperCase();
	const tf = rep.length <= 12 ? 124 : rep.length <= 20 ? 104 : rep.length <= 30 ? 88 : 76;   // une chute plus longue tient sur deux lignes
	return <AbsoluteFill style={{background: amb.fond}}>
		<AbsoluteFill>
			<ThreeCanvas width={L} height={H} shadows gl={{antialias: true} as any} dpr={1} camera={{position: [0, 8.6, 5.6], fov: 38}}
				onCreated={({gl}) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1; }}>
				<Monde S={S} t={t} som={som} photo={photo} amb={amb} />
			</ThreeCanvas>
		</AbsoluteFill>
		<AbsoluteFill style={{background: `linear-gradient(180deg, ${amb.voile}0.55) 0%, ${amb.voile}0) 24%, ${amb.voile}0) 66%, ${amb.voile}0.6) 100%)`}} />
		{/* la question, en haut, sous les onglets des applications ; la réponse prend sa place à la fin */}
		<div style={{position: 'absolute', top: 230, left: 60, width: L - 120, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 76, lineHeight: 1.08,
			color: amb.texte, letterSpacing: 1, textShadow: ombre(amb), opacity: 1 - efface}}>{q}</div>
		{r > 0 && <div style={{position: 'absolute', top: tf >= 124 ? 205 : 192, left: 40, width: L - 80, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: tf, lineHeight: 1.02,
			color: amb.mot, textShadow: ombre(amb, 1.3), transform: `scale(${0.4 + 0.6 * saut})`}}>{rep}</div>}
		{/* 3.33 : le compteur au-dessus de 1500 (la légende de TikTok le cachait), sur un fond sombre : il se lit sur tous les bois */}
		<div style={{position: 'absolute', top: 1296, width: L, display: 'flex', justifyContent: 'center', fontFamily: 'Inter, sans-serif'}}>
			<div style={{padding: '16px 44px 12px', borderRadius: 34, background: 'rgba(16,12,9,0.74)', textAlign: 'center'}}>
				<div style={{fontWeight: 800, fontSize: 40, color: '#fff', opacity: 0.9, letterSpacing: 6}}>{nb(e.coupes)} {e.coupes > 1 ? 'COUPES' : 'COUPE'}</div>
				<div style={{fontWeight: 900, fontSize: 100, color: '#fff', lineHeight: 1.08, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'}}>{nb(e.pixels)} <span style={{color: '#ffbe5c'}}>{e.pixels > 1 ? 'PIXELS' : 'PIXEL'}</span></div>
			</div>
		</div>
	</AbsoluteFill>;
};
