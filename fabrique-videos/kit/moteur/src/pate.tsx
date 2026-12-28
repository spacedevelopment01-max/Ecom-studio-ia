// La pâte à modeler dans une vidéo (3.34) : <Argile> montre un dessin SVG refait en volume par le sculpteur (argile.js). Le dessin d'origine
// reste dans la page, invisible, à la même place : c'est lui que Clap relit (les textes coupés, cachés…). Un dessin que le sculpteur ne sait pas
// lire s'affiche tel quel : jamais un trou dans l'image.
import React, {createContext, useContext, useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {modeler} from './argile';
import {croquis} from './croquis';
import {baigner, colorer, fichierEmo} from './relief';
import {signaler} from './absents';
import {MATIERE, type Matiere} from './identite';

// ---------- les images posées dans un dessin : le montage attend qu'elles soient là ----------
const IMAGES = new Map<string, HTMLImageElement | null>(), ATTENTE = new Map<string, Promise<void>>();
const demander = (u: string) => {
	let p = ATTENTE.get(u); if (p) return p;
	p = new Promise<void>((fini) => { const i = new Image(); i.onload = () => { (i.decode ? i.decode() : Promise.resolve()).catch(() => undefined).then(() => { IMAGES.set(u, i); fini(); }); }; i.onerror = () => { IMAGES.set(u, null); fini(); }; i.src = u; });
	ATTENTE.set(u, p); return p;
};
/** une image déjà arrivée (null : elle n'existe pas ; undefined : pas encore demandée, voir `attendreImages`) */
export const imagePrete = (u: string) => IMAGES.get(u);
/** le montage attend ces images, puis `suite` est appelée ; rend vrai si elles sont déjà toutes là */
export const attendreImages = (U: string[], suite: () => void): boolean => {
	const manque = U.filter((u) => IMAGES.get(u) === undefined); if (!manque.length) return true; const a = delayRender('images : ' + manque[0].slice(-60)); Promise.all(manque.map(demander)).then(() => { suite(); requestAnimationFrame(() => continueRender(a)); }); return false;
};
const objetDe = (e: string, plat: boolean) => { const f = fichierEmo(e, plat); return f ? staticFile(f) : null; };

/** un dessin qui garde des morceaux de page : ses formes se cachent, ses morceaux de page restent */
const regleTri = () => { if (document.getElementById('argile-tri')) return; const e = document.createElement('style'); e.id = 'argile-tri'; e.textContent = '[data-tri] :is(path,rect,circle,ellipse,line,polygon,polyline,text,image):not(foreignObject *){opacity:0!important}'; document.head.append(e); };

// ---------- la matière ----------
const MatiereCtx = createContext<Matiere | undefined>(undefined);
/** tout ce qui est modelé là-dedans prend cette matière (le personnage qui présente, son lieu et son tableau sont faits de la même) ; sans elle, celle de la chaîne */
export const EnMatiere: React.FC<{m?: Matiere; children?: React.ReactNode}> = ({m, children}) => { const deja = useContext(MatiereCtx); return <MatiereCtx.Provider value={m || deja}>{children}</MatiereCtx.Provider>; };

type Marge = number | [number, number, number, number];
export type {Matiere};
/** l'ombre de tout le dessin sur ce qui est derrière lui : [vers la droite, vers le bas, son flou, sa force]. Peinte dans la toile : le même effet demandé au navigateur (un filtre) se referait à chaque image, et prendrait un tiers du montage */
export type Portee = [number, number, number, number];
let OMBRE: HTMLCanvasElement | null = null;
const tomber = (c: HTMLCanvasElement, [dx, dy, flou, force]: Portee, res: number) => {
	const r = Math.min(1, 3 / Math.max(1, flou * res)), L = Math.max(1, Math.ceil(c.width * r)), H = Math.max(1, Math.ceil(c.height * r)), o = OMBRE || (OMBRE = document.createElement('canvas')); o.width = L; o.height = H;
	const g = o.getContext('2d')!; g.filter = `blur(${(flou * res * r).toFixed(2)}px)`; g.drawImage(c, 0, 0, L, H); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1a0a08'; g.fillRect(0, 0, L, H);
	const q = c.getContext('2d')!; q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-over'; q.globalAlpha = force; q.imageSmoothingEnabled = true; q.drawImage(o, dx * res, dy * res, c.width, c.height); q.restore();
};
/** tout le dessin passé une fois dans un bain de couleur (« sepia(.6) » : une vieille photo) : une seule fois par dessin, au lieu d'un filtre refait par le navigateur à chaque image */
const teindre = (c: HTMLCanvasElement, bain: string) => { const o = OMBRE || (OMBRE = document.createElement('canvas')); o.width = c.width; o.height = c.height; o.getContext('2d')!.drawImage(c, 0, 0); const q = c.getContext('2d')!; q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.filter = bain; q.drawImage(o, 0, 0); q.restore(); };
/**
 * Un dessin montré en pâte à modeler. Mêmes unités et même place qu'un `<svg viewBox width height>` ; le dessin se donne en enfants ou, tout
 * fait, dans `html`. `fond` : la couleur derrière un dessin plein écran. `marge` : ce qui peut dépasser du cadre (haut, droite, bas, gauche, en pixels). `gros` : l'épaisseur la plus grande.
 * `portee` : l'ombre de tout le dessin sur ce qui est derrière lui. `bain` : un filtre de couleur (« sepia(.6) »).
 * `elan` : [agrandissement, x, y] que le dessin ne subit qu'un instant (l'arrivée et le départ d'un plan) : rien n'est resculpté pour lui.
 * Dans le dessin, `data-argile` sur un élément : "rien" (pas sculpté du tout), "plat" (peint à plat), "fin" (à peine en relief : un motif sur un mur, une affiche), "verre" (brillant).
 * Une image de la réserve se pose avec `<image href={staticFile('objets/…webp')}>` ; `data-teinte="#couleur"` colore la partie que son repérage désigne ; `"ombre"` en fait la silhouette sombre et douce (une ombre à coucher sur une table), `"glace"` la couvre de givre.
 */
export const Argile: React.FC<{viewBox: string; largeur: number; hauteur: number; marge?: Marge; html?: string; gros?: number; ombre?: number; portee?: Portee; bain?: string; fond?: string; fixe?: boolean; elan?: [number, number, number] | null; matiere?: Matiere; style?: React.CSSProperties; styleToile?: React.CSSProperties; children?: React.ReactNode}> = ({viewBox, largeur, hauteur, marge = 0, html, gros, ombre, portee, bain, fond, fixe, elan, matiere: voulue, style, styleToile, children}) => {
	const donnee = useContext(MatiereCtx), autour = donnee || MATIERE, matiere = autour === 'plat' ? 'plat' : voulue || autour;   // en 2D, tout est à plat : une bulle ou une étiquette en papier aussi
	const dessin = useRef<SVGSVGElement>(null), toile = useRef<HTMLCanvasElement>(null), [, refaire] = useState(0); useCurrentFrame();
	const [h, d, b, g] = typeof marge === 'number' ? [marge, marge, marge, marge] : marge;
	const sculpter = useRef<() => void>(() => undefined), guet = useRef<MutationObserver | null>(null), fait = useRef('');
	// un morceau du dessin peut changer sans que <Argile> soit refait (une police qui arrive, une image chargée) : la toile suit toujours
	useLayoutEffect(() => { const s = dessin.current; if (!s) return undefined; const o = new MutationObserver(() => { fait.current = ''; sculpter.current(); }); o.observe(s, {subtree: true, childList: true, attributes: true, characterData: true}); guet.current = o; fait.current = ''; return () => { guet.current = null; o.disconnect(); }; }, []);
	sculpter.current = () => {
		const s = dessin.current, c = toile.current; if (!s || !c) return;
		// la finesse suit la taille à l'écran (un gros plan reste net, un brouillon va plus vite), par paliers : la toile ne change pas à chaque image
		const m = s.getScreenCTM(), vb = viewBox.trim().split(/[\s,]+/).map(Number), vu = m && !fixe ? (Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * vb[2]) / largeur : 1;
		const dpr = window.devicePixelRatio || 1, res = fixe ? Math.min(2, dpr) : Math.max(0.35, Math.min(2.2, 1.2 ** Math.ceil(Math.log(Math.max(0.05, vu * dpr)) / Math.log(1.2) - 0.35)));
		// une toile à la taille de l'écran ne couvre que ce qui est dessiné (un personnage, pas tout l'écran), par pas de 64 points : le navigateur en a deux fois moins à afficher
		const kk = largeur / vb[2]; let x0 = -g, y0 = -h, l = largeur + g + d, v = hauteur + h + b;
		if (fixe && !fond) { const q = s.getBBox(), bas = (a: number, m: number) => Math.max(m, Math.floor(a / 64) * 64), haut = (a: number, m: number) => Math.min(m, Math.ceil(a / 64) * 64); x0 = bas((q.x - vb[0]) * kk - 56, -g); y0 = bas((q.y - vb[1]) * kk - 56, -h); l = Math.max(64, haut((q.x + q.width - vb[0]) * kk + 56, largeur + d) - x0); v = Math.max(64, haut((q.y + q.height - vb[1]) * kk + 72, hauteur + b) - y0); }
		const L = Math.round(l * res), H = Math.round(v * res);
		// rien n'a bougé dans le dessin depuis la dernière fois (un titre posé, un décor immobile) : la toile est déjà bonne
		let polices = 0; document.fonts.forEach((f) => { if (f.status === 'loaded') polices++; });
		const cle = [L, H, x0, y0, polices, gros, ombre, portee, bain, fond, elan, matiere, viewBox].join('|'); if (guet.current && guet.current.takeRecords().length) fait.current = ''; if (fait.current === cle) return;
		if (c.width !== L || c.height !== H) { c.width = L; c.height = H; } c.style.left = `${x0}px`; c.style.top = `${y0}px`; c.style.width = `${l}px`; c.style.height = `${v}px`;
		const manque: Set<string> & {demandes?: number} = new Set<string>(), prendre = (u: string | null) => { if (!u) return null; const i = IMAGES.get(u); if (i === undefined) { manque.add(u); manque.demandes = (manque.demandes || 0) + 1; } return i || null; };
		// `data-teinte` : la partie marquée par le repérage de l'image (« …-r.webp ») prend cette couleur
		const peinte = (u: string, teinte?: string | null) => { const i = prendre(u); if (!teinte) return i; if (teinte === 'ombre' || teinte === 'glace') return i ? baigner(i, teinte) : null; const r = prendre(u.replace(/\.webp$/, '-r.webp')); return i && r ? colorer(i, r, teinte) : i; };
		const k = kk * res, ok = modeler(s, c, {res: k, dx: -x0 * res - vb[0] * k, dy: -y0 * res - vb[1] * k, gros, ombre, fond, elan, matiere, polices, manque, croquis, html: true, images: peinte, objet: (e) => prendre(objetDe(e, matiere === 'plat'))}); if (ok && bain) teindre(c, bain); if (ok && portee) tomber(c, portee, res);
		// un morceau de page posé dans le dessin (`foreignObject`) reste à l'écran, par-dessus : seules les formes se cachent
		const page = ok && s.querySelector('foreignObject') !== null; if (page) regleTri(); s.toggleAttribute('data-tri', page); s.style.opacity = ok && !page ? '0' : '1'; s.style.filter = ok && !page ? '' : String(styleToile?.filter || ''); c.style.display = ok ? 'block' : 'none';
		if (manque.size) { const a = delayRender('les objets du dessin'); Promise.all([...manque].map(demander)).then(() => { refaire((n) => n + 1); requestAnimationFrame(() => continueRender(a)); }); }
		if (guet.current) guet.current.takeRecords(); fait.current = manque.size ? '' : cle;
	};
	useLayoutEffect(() => sculpter.current());
	return (
		<div style={{position: 'absolute', width: largeur, height: hauteur, ...style}}>
			<canvas ref={toile} style={{position: 'absolute', ...styleToile}} />
			{html === undefined ? <svg ref={dessin} data-modele viewBox={viewBox} width={largeur} height={hauteur} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: 0}}>{children}</svg>
				: <svg ref={dessin} data-modele viewBox={viewBox} width={largeur} height={hauteur} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: 0}} dangerouslySetInnerHTML={{__html: html}} />}
		</div>
	);
};
/** un objet 3D de la réserve posé dans un dessin (un <Plan>, un <Argile>) : il a la même matière et la même lumière que la pâte. (`x`, `y`) = son milieu */
export const ObjetDessin: React.FC<{e: string; x: number; y: number; taille?: number; r?: number}> = ({e, x, y, taille = 200, r = 0}) => {
	if (!fichierEmo(e)) signaler('émoji', e, 'à plat');
	return <text x={0} y={taille * 0.36} textAnchor="middle" fontSize={taille} transform={`translate(${x} ${y})${r ? ` rotate(${r})` : ''}`}>{e}</text>;
};
