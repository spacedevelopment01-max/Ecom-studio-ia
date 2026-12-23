// Clap, style « illusion » (illusions d'optique) : les briques de dessin du style, recopiées pour qu'il ne dépende de rien
// d'autre (la toile, la lecture des données préparées en Python, l'accroche et la phrase du défi).
// Tout est dessiné dans un <canvas> 2D (rapide, même sans carte graphique) : chaque image se calcule seule, à partir du
// temps et des données préparées en Python (medias/scene.json, medias/*.bin), car le rendu calcule les images dans le
// désordre, sur plusieurs onglets à la fois.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';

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
export const Accroche: React.FC<{texte: string; sous?: string; sousK?: number; sousCouleur?: string; y?: number; taille?: number; fondNoir?: boolean; sousTaille?: number}> = ({texte, sous, sousK = 1, sousCouleur = '#FFD23F', y = 184, taille = 74, fondNoir = true, sousTaille = 0.86}) => (
	<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
		<div style={{marginTop: y, maxWidth: 960, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
			<div style={{fontFamily: 'Inter', fontWeight: 900, fontSize: taille, lineHeight: 1.12, color: '#fff', letterSpacing: -0.5, background: fondNoir ? '#000' : 'transparent', padding: fondNoir ? '6px 18px' : 0, borderRadius: 10, textWrap: 'balance', textShadow: fondNoir ? 'none' : '0 4px 18px rgba(0,0,0,0.9)'}}>{fr(texte)}</div>
			{sous && <div style={{fontFamily: 'Inter', fontWeight: 900, fontSize: Math.round(taille * sousTaille), color: sousCouleur, transform: `scale(${sousK})`, lineHeight: 1.1, textWrap: 'balance'}}>{fr(sous)}</div>}
		</div>
	</AbsoluteFill>
);
