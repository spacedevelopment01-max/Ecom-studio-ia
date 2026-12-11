// « Devine l'image en pixels » (style pixels), sans voix. Une vraie photo posée sur un bloc, sur une planche en bois ; un
// couteau le coupe en carrés de plus en plus petits, et chaque carré prend la couleur moyenne de la photo à cet endroit :
// 1 carré, puis 4, 8, 16… jusqu'à 16 384. On devine de plus en plus, puis la photo nette apparaît avec la réponse.
// Deux compteurs justes (coupes et pixels) viennent de la même grille que outils/physique/pixels.py, qui calcule tout :
// medias/pixels.json (étapes, temps, question, réponse), medias/pixels.bin (les couleurs), medias/pixels.jpg (la photo).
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

type Etape = {nx: number; nz: number; o: number; coupes: number; pixels: number; t: number; d?: number; axe?: 'x' | 'z'; pos?: number};
export type ScenePixels = {format: 'pixels'; graine: number; ambiance: 'noyer' | 'ardoise' | 'lin'; question: string; reponse: string;
	duree: number; revele: number; balancement: number; etapes: Etape[]};
type Amb = typeof AMBIANCES.noyer;

/** l'étape visible au temps t : la grille change quand le couteau touche la planche */
const contact = (e: Etape) => e.t + (e.d || 0) * 0.55;
function etapeA(S: ScenePixels, t: number) { let i = 0; for (let k = 1; k < S.etapes.length; k++) if (t >= contact(S.etapes[k])) i = k; return i; }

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

const Camera: React.FC<{t: number; b: number}> = ({t, b}) => {
	const {camera} = useThree();
	useLayoutEffect(() => {
		const c = camera as THREE.PerspectiveCamera;
		c.position.set(Math.sin(t * 0.22 + b) * 0.35, 8.6 + Math.sin(t * 0.35 + b) * 0.08, 5.6); c.fov = 38; c.near = 0.1; c.far = 100;
		c.lookAt(0, 0, 0.25); c.updateProjectionMatrix(); c.updateMatrixWorld();
	});
	return null;
};

const Couteau: React.FC<{e: Etape; k: number}> = ({e, k}) => {
	const long = COTE + 0.8, lame = useMemo(() => geoLame(long), [long]);
	const aller = k < 0.55 ? Easing.in(Easing.quad)(k / 0.55) : 1 - Easing.out(Easing.quad)((k - 0.55) / 0.45);
	const y = mix(HAUT + 1.2, 0.0, aller), bascule = (1 - aller) * 0.12, v = (e.pos || 0) * COTE;
	const piece = <group>
		<mesh geometry={lame} castShadow><meshStandardMaterial color="#d7dce0" metalness={0.9} roughness={0.2} /></mesh>
		<mesh position={[long + 0.55, 0.3, 0]} castShadow><boxGeometry args={[1.1, 0.2, 0.16]} /><meshStandardMaterial color="#2a1d16" roughness={0.45} /></mesh>
		{[long + 0.3, long + 0.75].map((x) => <mesh key={x} position={[x, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.17, 10]} /><meshStandardMaterial color="#b8bcc0" metalness={0.9} roughness={0.25} /></mesh>)}
	</group>;
	return e.axe === 'x'
		? <group position={[v, y, COTE / 2 + 0.4]} rotation={[0, Math.PI / 2, bascule]}>{piece}</group>
		: <group position={[-COTE / 2 - 0.4, y, v]} rotation={[0, 0, bascule]}>{piece}</group>;
};

const Monde: React.FC<{S: ScenePixels; t: number; couleurs: Uint8Array; photo: THREE.Texture | null; amb: Amb}> = ({S, t, couleurs, photo, amb}) => {
	const i = etapeA(S, t), e = S.etapes[i];
	const bois = useMemo(() => texBois(amb), [amb]);
	const inst = useRef<THREE.InstancedMesh>(null);
	useLayoutEffect(() => {
		const im = inst.current; if (!im) return;
		const ob = new THREE.Object3D(), c = new THREE.Color(), cw = COTE / e.nx, cd = COTE / e.nz;
		const jx = Math.min(0.03, cw * 0.12), jz = Math.min(0.03, cd * 0.12);   // les rainures du couteau
		let n = 0;
		for (let j = 0; j < e.nz; j++) for (let k = 0; k < e.nx; k++, n++) {
			ob.position.set(-COTE / 2 + cw * (k + 0.5), HAUT / 2, -COTE / 2 + cd * (j + 0.5)); ob.scale.set(cw - jx, HAUT, cd - jz); ob.updateMatrix();
			im.setMatrixAt(n, ob.matrix);
			const p = e.o + n * 3; c.setRGB(couleurs[p] / 255, couleurs[p + 1] / 255, couleurs[p + 2] / 255, THREE.SRGBColorSpace); im.setColorAt(n, c);
		}
		im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
	});
	const enCours = S.etapes.find((x, k) => k > 0 && x.d && t >= x.t && t < x.t + x.d);
	const net = clamp((t - S.revele) / 0.7) * 0.9;
	return <>
		<Camera t={t} b={S.balancement} />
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
		{enCours && <Couteau e={enCours} k={(t - enCours.t) / (enCours.d || 1)} />}
	</>;
};

const ombre = (a: Amb, f = 1) => a === AMBIANCES.lin ? `0 ${4 * f}px ${18 * f}px rgba(255,255,255,0.8)` : `0 ${6 * f}px ${26 * f}px rgba(0,0,0,0.7)`;
const nb = (v: number) => v.toLocaleString('fr-FR').replace(/ | /g, ' ');

/** La vidéo entière, en un seul plan (de 0 à la durée de config.json). question / reponse changent les textes du calcul. */
export const Pixels: React.FC<{question?: string; reponse?: string}> = ({question, reponse}) => {
	const S = useDonnees<ScenePixels>('pixels.json');
	const bin = useOctets('pixels.bin');
	const photo = usePhoto();
	const t = useCurrentFrame() / IPS;
	const couleurs = useMemo(() => (bin ? new Uint8Array(bin) : null), [bin]);
	if (!S || !couleurs) return null;
	const amb = AMBIANCES[S.ambiance] || AMBIANCES.noyer, e = S.etapes[etapeA(S, t)];
	const r = clamp((t - S.revele) / 0.35), saut = r < 1 ? Easing.out(Easing.back(2.2))(r) : 1;
	const q = (question || S.question).toUpperCase(), rep = (reponse || S.reponse).toUpperCase();
	return <AbsoluteFill style={{background: amb.fond}}>
		<AbsoluteFill>
			<ThreeCanvas width={L} height={H} shadows gl={{antialias: true} as any} dpr={1} camera={{position: [0, 8.6, 5.6], fov: 38}}
				onCreated={({gl}) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1; }}>
				<Monde S={S} t={t} couleurs={couleurs} photo={photo} amb={amb} />
			</ThreeCanvas>
		</AbsoluteFill>
		<AbsoluteFill style={{background: `linear-gradient(180deg, ${amb.voile}0.55) 0%, ${amb.voile}0) 24%, ${amb.voile}0) 66%, ${amb.voile}0.6) 100%)`}} />
		{/* la question, en haut, sous les onglets des applications ; la réponse prend sa place à la fin */}
		<div style={{position: 'absolute', top: 230, left: 60, width: L - 120, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 76, lineHeight: 1.08,
			color: amb.texte, letterSpacing: 1, textShadow: ombre(amb), opacity: 1 - r}}>{q}</div>
		{r > 0 && <div style={{position: 'absolute', top: 205, left: 40, width: L - 80, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 124, lineHeight: 1,
			color: amb.mot, textShadow: ombre(amb, 1.3), transform: `scale(${0.4 + 0.6 * saut})`}}>{rep}</div>}
		<div style={{position: 'absolute', top: 1440, width: L, textAlign: 'center', fontFamily: 'Inter, sans-serif', textShadow: ombre(amb)}}>
			<div style={{fontWeight: 800, fontSize: 40, color: amb.texte, opacity: 0.85, letterSpacing: 6}}>{nb(e.coupes)} {e.coupes > 1 ? 'COUPES' : 'COUPE'}</div>
			<div style={{fontWeight: 900, fontSize: 104, color: amb.texte, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums'}}>{nb(e.pixels)} <span style={{color: amb.mot}}>{e.pixels > 1 ? 'PIXELS' : 'PIXEL'}</span></div>
		</div>
	</AbsoluteFill>;
};
