// Clap, style « illusion » (illusions d'optique) : les briques de dessin du style, recopiées pour qu'il ne dépende de rien
// d'autre (la toile, la lecture des données préparées en Python, l'accroche et la phrase du défi).
// Tout est dessiné dans un <canvas> 2D (rapide, même sans carte graphique) : chaque image se calcule seule, à partir du
// temps et des données préparées en Python (medias/scene.json, medias/*.bin), car le rendu calcule les images dans le
// désordre, sur plusieurs onglets à la fois.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {TitreVivant, pose} from '../../vie';

export const L = 1080, H = 1920, FPS = 30;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- les données préparées en Python (dans <dossier>/medias/, copiées par outils/rendu.py) ---------- */
const cache: Record<string, Promise<any>> = {};
const charger = (fichier: string, binaire: boolean) =>
	cache[fichier] || (cache[fichier] = fetch(staticFile('courante/medias/' + fichier)).then((r) => {
		if (!r.ok) throw new Error('média introuvable : ' + fichier);
		return binaire ? r.arrayBuffer() : r.json();
	}));
/** lit medias/<fichier> (JSON) ; le rendu attend qu'il soit là */
export function useScene<T = any>(fichier = 'scene.json'): T | null {
	const [d, setD] = useState<T | null>(null);
	const [h] = useState(() => delayRender('scène ' + fichier));
	useEffect(() => { charger(fichier, false).then((x) => { setD(x); continueRender(h); }); }, [fichier, h]);
	return d;
}
/** lit medias/<fichier> (binaire) */
export function useBinaire(fichier: string): ArrayBuffer | null {
	const [d, setD] = useState<ArrayBuffer | null>(null);
	const [h] = useState(() => delayRender('binaire ' + fichier));
	useEffect(() => { charger(fichier, true).then((x) => { setD(x); continueRender(h); }); }, [fichier, h]);
	return d;
}

/* ---------- la toile : un canvas plein écran redessiné à chaque image ---------- */
export const Toile: React.FC<{dessiner: (c: CanvasRenderingContext2D, t: number, f: number) => void; fond?: string}> = ({dessiner, fond = '#000'}) => {
	const f = useCurrentFrame();
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const cv = ref.current; if (!cv) return;
		const c = cv.getContext('2d')!;
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
		c.fillStyle = fond; c.fillRect(0, 0, L, H);
		dessiner(c, f / FPS, f);
	});
	return <canvas ref={ref} width={L} height={H} style={{position: 'absolute', left: 0, top: 0, width: L, height: H}} />;
};

/* ---------- les textes : l'accroche en haut, en blanc sur noir, et une ligne jaune dessous ---------- */
/** typographie française : une espace fine insécable avant ? ! : ; (le signe ne part jamais seul à la ligne) */
export const fr = (s?: string) => s && s.replace(/ ([?!:;»])/g, '\u202f$1').replace(/(«) /g, '$1\u202f');
/** la phrase du défi : les mots arrivent l'un après l'autre ; « droite » et « gauche » entrent du bon côté, en grand, et respirent */
const Defi: React.FC<{texte: string; t: number}> = ({texte, t}) => (
	<>{texte.split(' ').map((m, i) => {
		const cote = /droite/i.test(m) ? -1 : /gauche/i.test(m) ? 1 : 0, u = pose((t - 0.055 * i) / (cote ? 0.5 : 0.32)), bat = cote ? 1 + 0.05 * Math.sin(t * 4.2) * Math.min(1, t) : 1;
		return <span key={i} style={{display: 'inline-block', opacity: Math.min(1, u * 1.6), whiteSpace: 'pre', marginLeft: cote ? '0.14em' : 0, color: cote ? '#fff' : undefined, transform: `translate(${(cote * 150 * (1 - u)).toFixed(1)}px, ${(cote ? 0 : 26 * (1 - u)).toFixed(1)}px) scale(${bat.toFixed(3)})`}}>{(i ? ' ' : '') + m}</span>;
	})}</>
);
export const Accroche: React.FC<{texte: string; sous?: string; sousK?: number; sousT?: number; sousCouleur?: string; y?: number; taille?: number; fondNoir?: boolean; sousTaille?: number}> = ({texte, sous, sousK = 1, sousT = 9, sousCouleur = '#FFD23F', y = 184, taille = 74, fondNoir = true, sousTaille = 0.86}) => {
	const t = useCurrentFrame() / FPS;
	return (
		<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
			<div style={{marginTop: y, maxWidth: 960, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
				<div style={{fontFamily: 'Inter', fontWeight: 900, fontSize: taille, lineHeight: 1.12, color: '#fff', letterSpacing: -0.5, padding: fondNoir ? '6px 18px' : 0, textWrap: 'balance', textShadow: '0 4px 18px rgba(0,0,0,0.9), 0 0 40px rgba(0,0,0,0.8)'}}><TitreVivant texte={fr(texte)!} t={t} /></div>
				{sous && <div style={{fontFamily: 'Inter', fontWeight: 900, fontSize: Math.round(taille * sousTaille), color: sousCouleur, transform: `scale(${sousK})`, lineHeight: 1.1, textWrap: 'balance', textShadow: `0 0 26px ${sousCouleur}55`}}><Defi texte={fr(sous)!} t={sousT} /></div>}
			</div>
		</AbsoluteFill>
	);
};

/* ---------- le ciel derrière le sujet : il monte et il scintille, il ne va jamais ni à droite ni à gauche ---------- */
const fixe = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
let petitCiel: CanvasRenderingContext2D | null = null;
export function Ciel(c: CanvasRenderingContext2D, t: number, couleur: string, foyer: {cx: number; cy: number; r: number}) {
	c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = couleur;
	for (let i = 0; i < 130; i++) {
		const v = 7 + 26 * fixe(i * 3.1), y = 1960 - ((fixe(i * 1.7) * 2000 + t * v) % 2000), x = fixe(i) * 1080, r = 1.1 + 2.6 * fixe(i * 5.3) * fixe(i * 2.3);
		c.globalAlpha = (0.1 + 0.34 * fixe(i * 9.1)) * (0.6 + 0.4 * Math.sin(t * (0.8 + 1.8 * fixe(i * 4.7)) + i));
		c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
	}
	// des rayons droits, pareils à gauche et à droite, qui respirent à tour de rôle et se perdent dans le noir (peints au quart de la
	// taille puis agrandis d'un coup : ce ne sont que des dégradés, on ne voit aucune différence et le montage va bien plus vite)
	if (!petitCiel) { const v2 = document.createElement('canvas'); v2.width = 270; v2.height = 480; petitCiel = v2.getContext('2d')!; }
	const grand = c; c = petitCiel; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 270, 480); c.setTransform(0.25, 0, 0, 0.25, 0, 0); c.globalCompositeOperation = 'lighter';
	const m = couleur.replace('#', ''), v = m.length === 6 ? [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16)).join(',') : '255,255,255', deg = c.createRadialGradient(foyer.cx, foyer.cy, 40, foyer.cx, foyer.cy, foyer.r * 1.25);
	deg.addColorStop(0, `rgba(${v},1)`); deg.addColorStop(0.45, `rgba(${v},.55)`); deg.addColorStop(1, `rgba(${v},0)`); c.fillStyle = deg;
	for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
		const a = -Math.PI / 2 + s * (0.16 + i * 0.32), k = 0.5 + 0.5 * Math.sin(t * 0.9 - i * 0.7), L1 = foyer.r * 1.3, w = 0.055;
		c.globalAlpha = 0.018 + 0.036 * k; c.beginPath(); c.moveTo(foyer.cx, foyer.cy); c.lineTo(foyer.cx + Math.cos(a - w) * L1, foyer.cy + Math.sin(a - w) * L1); c.lineTo(foyer.cx + Math.cos(a + w) * L1, foyer.cy + Math.sin(a + w) * L1); c.closePath(); c.fill();
	}
	c = grand; c.globalAlpha = 1; c.drawImage(petitCiel!.canvas, 0, 0, 1080, 1920);
	c.restore();
}
