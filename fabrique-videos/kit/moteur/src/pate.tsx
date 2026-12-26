// La pâte à modeler dans une vidéo (3.34) : <Argile> montre un dessin SVG refait en volume par le sculpteur (argile.js). Le dessin d'origine
// reste dans la page, invisible, à la même place : c'est lui que Clap relit (les textes coupés, cachés…). Un dessin que le sculpteur ne sait pas
// lire s'affiche tel quel : jamais un trou dans l'image.
import React, {useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {modeler} from './argile';
import {fichierEmo} from './relief';
import {MATIERE, type Matiere} from './identite';

// ---------- les images posées dans un dessin : le montage attend qu'elles soient là ----------
const IMAGES = new Map<string, HTMLImageElement | null>(), ATTENTE = new Map<string, Promise<void>>();
const demander = (u: string) => {
	let p = ATTENTE.get(u); if (p) return p;
	p = new Promise<void>((fini) => { const i = new Image(); i.onload = () => { (i.decode ? i.decode() : Promise.resolve()).catch(() => undefined).then(() => { IMAGES.set(u, i); fini(); }); }; i.onerror = () => { IMAGES.set(u, null); fini(); }; i.src = u; });
	ATTENTE.set(u, p); return p;
};
const objetDe = (e: string) => { const f = fichierEmo(e); return f ? staticFile(f) : null; };

/** un dessin qui garde des morceaux de page : ses formes se cachent, ses morceaux de page restent */
const regleTri = () => { if (document.getElementById('argile-tri')) return; const e = document.createElement('style'); e.id = 'argile-tri'; e.textContent = '[data-tri] :is(path,rect,circle,ellipse,line,polygon,polyline,text,image):not(foreignObject *){opacity:0!important}'; document.head.append(e); };

type Marge = number | [number, number, number, number];
export type {Matiere};
/**
 * Un dessin montré en pâte à modeler. Mêmes unités et même place qu'un `<svg viewBox width height>` ; le dessin se donne en enfants ou, tout
 * fait, dans `html`. `fond` : la couleur derrière un dessin plein écran. `marge` : ce qui peut dépasser du cadre (haut, droite, bas, gauche, en pixels). `gros` : l'épaisseur la plus grande.
 * `elan` : [agrandissement, x, y] que le dessin ne subit qu'un instant (l'arrivée et le départ d'un plan) : rien n'est resculpté pour lui.
 * Dans le dessin, `data-argile` sur un élément : "rien" (pas sculpté du tout), "plat" (peint à plat), "fin" (à peine en relief : un motif sur un mur, une affiche), "verre" (brillant).
 */
export const Argile: React.FC<{viewBox: string; largeur: number; hauteur: number; marge?: Marge; html?: string; gros?: number; ombre?: number; fond?: string; fixe?: boolean; elan?: [number, number, number] | null; matiere?: Matiere; style?: React.CSSProperties; styleToile?: React.CSSProperties; children?: React.ReactNode}> = ({viewBox, largeur, hauteur, marge = 0, html, gros, ombre, fond, fixe, elan, matiere, style, styleToile, children}) => {
	const dessin = useRef<SVGSVGElement>(null), toile = useRef<HTMLCanvasElement>(null), [, refaire] = useState(0); useCurrentFrame();
	const [h, d, b, g] = typeof marge === 'number' ? [marge, marge, marge, marge] : marge;
	const sculpter = useRef<() => void>(() => undefined), guet = useRef<MutationObserver | null>(null);
	// un morceau du dessin peut changer sans que <Argile> soit refait (une police qui arrive, une image chargée) : la toile suit toujours
	useLayoutEffect(() => { const s = dessin.current; if (!s) return undefined; const o = new MutationObserver(() => sculpter.current()); o.observe(s, {subtree: true, childList: true, attributes: true, characterData: true}); guet.current = o; return () => { guet.current = null; o.disconnect(); }; }, []);
	sculpter.current = () => {
		const s = dessin.current, c = toile.current; if (!s || !c) return;
		// la finesse suit la taille à l'écran (un gros plan reste net, un brouillon va plus vite), par paliers : la toile ne change pas à chaque image
		const m = s.getScreenCTM(), vb = viewBox.trim().split(/[\s,]+/).map(Number), vu = m && !fixe ? (Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * vb[2]) / largeur : 1;
		const dpr = window.devicePixelRatio || 1, res = fixe ? Math.min(2, dpr) : Math.max(0.35, Math.min(2.2, 1.2 ** Math.ceil(Math.log(Math.max(0.05, vu * dpr)) / Math.log(1.2) - 0.35)));
		const L = Math.round((largeur + g + d) * res), H = Math.round((hauteur + h + b) * res); if (c.width !== L || c.height !== H) { c.width = L; c.height = H; }
		const manque = new Set<string>(), prendre = (u: string | null) => { if (!u) return null; const i = IMAGES.get(u); if (i === undefined) manque.add(u); return i || null; };
		const k = (largeur / vb[2]) * res, ok = modeler(s, c, {res: k, dx: g * res - vb[0] * k, dy: h * res - vb[1] * k, gros, ombre, fond, elan, matiere: matiere || MATIERE, html: true, images: prendre, objet: (e) => prendre(objetDe(e))});
		// un morceau de page posé dans le dessin (`foreignObject`) reste à l'écran, par-dessus : seules les formes se cachent
		const page = ok && s.querySelector('foreignObject') !== null; if (page) regleTri(); s.toggleAttribute('data-tri', page); s.style.opacity = ok && !page ? '0' : '1'; s.style.filter = ok && !page ? '' : String(styleToile?.filter || ''); c.style.display = ok ? 'block' : 'none';
		if (manque.size) { const a = delayRender('les objets du dessin'); Promise.all([...manque].map(demander)).then(() => { refaire((n) => n + 1); requestAnimationFrame(() => continueRender(a)); }); }
		if (guet.current) guet.current.takeRecords();
	};
	useLayoutEffect(() => sculpter.current());
	return (
		<div style={{position: 'absolute', width: largeur, height: hauteur, ...style}}>
			<canvas ref={toile} style={{position: 'absolute', left: -g, top: -h, width: largeur + g + d, height: hauteur + h + b, ...styleToile}} />
			{html === undefined ? <svg ref={dessin} data-modele viewBox={viewBox} width={largeur} height={hauteur} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: 0}}>{children}</svg>
				: <svg ref={dessin} data-modele viewBox={viewBox} width={largeur} height={hauteur} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: 0}} dangerouslySetInnerHTML={{__html: html}} />}
		</div>
	);
};
/** un objet 3D de la réserve posé dans un dessin (un <Plan>, un <Argile>) : il a la même matière et la même lumière que la pâte. (`x`, `y`) = son milieu */
export const ObjetDessin: React.FC<{e: string; x: number; y: number; taille?: number; r?: number}> = ({e, x, y, taille = 200, r = 0}) => (
	<text x={0} y={taille * 0.36} textAnchor="middle" fontSize={taille} transform={`translate(${x} ${y})${r ? ` rotate(${r})` : ''}`}>{e}</text>
);
