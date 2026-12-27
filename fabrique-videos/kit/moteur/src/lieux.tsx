// Les lieux en vraie 3D (fabriqués dans l'atelier), posés dans un dessin SVG : un phare, une maison abandonnée, des arbres, des sols, une
// route… Chaque image est mise à l'heure (la nuit, la neige, l'orage) une seule fois, puis ne fait que bouger. Les lumières (une fenêtre, une
// lanterne, une bougie) sont des images à part, ajoutées par-dessus : elles éclairent vraiment les murs et le sol, sans lueur dessinée.
import React, {createContext, useContext, useLayoutEffect, useMemo, useRef} from 'react';
import {LIEUX} from './lieux-liste';
import {imageDe, rvb, toileDe, useImages} from './relief';
import {mailles, type Mer} from './mer';
import {signaler} from './absents';

/** l'heure et le temps qu'il fait : `mul` = la couleur de la lumière, `sat` = ce qui reste des couleurs, `gam` > 1 = des ombres plus
 *  profondes, `air` = la couleur de la brume, `voile` = ce qu'elle mange (0 à 1) */
export type Heure = {mul: string; sat: number; gam: number; air: string; voile: number};
export type Temps = {heure: Heure; loin: Heure; eclair: number; neige: boolean; brume: string; mer?: Mer; astre?: [number, number, number] | null};
const NEUTRE: Heure = {mul: '#ffffff', sat: 1, gam: 1, air: '#000000', voile: 0};
export const TempsCtx = createContext<Temps>({heure: NEUTRE, loin: NEUTRE, eclair: 0, neige: false, brume: '#8ea0c0'});
export const useTemps = () => useContext(TempsCtx);
/** l'image pendant un éclair : le lieu en pleine lumière, froide */
export const ECLAIR: Heure = {mul: '#dfe9ff', sat: 0.55, gam: 0.72, air: '#000000', voile: 0};

const FAITS = new Map<string, HTMLCanvasElement>();
/** un lieu à cette heure-là (calculé une fois) ; `fond` = la brume mange davantage le haut de l'image (un sol qui s'éloigne) */
export const alHeure = (nom: string, h: Heure, fond = 0): HTMLCanvasElement | null => {
	const cle = [nom, h.mul, h.sat, h.gam, h.air, h.voile, fond].join('|'), deja = FAITS.get(cle); if (deja) return deja;
	const im = imageDe(`objets/lieu-${nom}.webp`); if (!im) return null;
	const l = im.naturalWidth, H = im.naturalHeight, c = toileDe(l, H), x = c.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0);
	if (h !== NEUTRE) {
		const d = x.getImageData(0, 0, l, H), p = d.data, m = rvb(h.mul).map((v) => v), a = rvb(h.air), T = new Float32Array(256); for (let i = 0; i < 256; i++) T[i] = (i / 255) ** h.gam;
		for (let j = 0, i = 0; j < H; j++) {
			const f = Math.min(1, h.voile + fond * Math.pow(Math.max(0, 1 - j / (H * 0.62)), 1.7)), g = (1 - f) * 255, a0 = a[0] * 255 * f, a1 = a[1] * 255 * f, a2 = a[2] * 255 * f;
			for (let q = 0; q < l; q++, i += 4) { if (!p[i + 3]) continue; const r = T[p[i]], v = T[p[i + 1]], b = T[p[i + 2]], y = (0.3 * r + 0.59 * v + 0.11 * b) * (1 - h.sat); p[i] = (y + r * h.sat) * m[0] * g + a0; p[i + 1] = (y + v * h.sat) * m[1] * g + a1; p[i + 2] = (y + b * h.sat) * m[2] * g + a2; }
		}
		x.putImageData(d, 0, 0);
	}
	FAITS.set(cle, c); if (FAITS.size > 60) FAITS.delete(FAITS.keys().next().value as string); return c;
};
const LUEURS = new Map<string, HTMLCanvasElement>();
/** l'image d'une lumière seule (sur fond noir) : transparente là où elle n'éclaire rien */
const lumiereDe = (nom: string) => {
	const deja = LUEURS.get(nom); if (deja) return deja; const im = imageDe(`objets/lieu-${nom}.webp`); if (!im) return null;
	const l = im.naturalWidth, H = im.naturalHeight, c = toileDe(l, H), x = c.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, l, H), p = d.data;
	for (let i = 0; i < p.length; i += 4) { const m = Math.max(p[i], p[i + 1], p[i + 2]), a = Math.max(0, (m - 4) * 1.016); p[i + 3] = a; if (a > 0) { const k = 255 / m; p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; } }
	x.putImageData(d, 0, 0); LUEURS.set(nom, c); if (LUEURS.size > 24) LUEURS.delete(LUEURS.keys().next().value as string); return c;
};
/** une lumière à ajouter sur un lieu : son image (`maison-fenetre`…) et sa force, de 0 à 1 */
export type Lumiere = {nom: string; force: number};
/**
 * un lieu dans un dessin SVG : son origine (le milieu, au sol) en `x`, `y`, à l'échelle `s`. `lumieres` = ce qui l'éclaire en plus ;
 * `dessus` = d'autres images posées sur lui avant les lumières (une porte entrouverte), avec leur opacité ; `loin` = noyé dans la brume du fond.
 */
export const Lieu: React.FC<{nom: string; x?: number; y?: number; s?: number; miroir?: boolean; tourne?: number; loin?: boolean; heure?: Heure; fond?: number; lumieres?: Lumiere[]; dessus?: Lumiere[]; opacite?: number}> = ({nom, x = 540, y = 1240, s = 1, miroir, tourne = 0, loin, heure, fond = 0, lumieres = [], dessus = [], opacite = 1}) => {
	// un sol continue sous sa photo (en miroir) : posé plus haut ou plus petit, il descend quand même jusqu'au bas de l'écran
	for (const n of [nom, ...lumieres.map((v) => v.nom), ...dessus.map((v) => v.nom)]) if (!LIEUX[n]) signaler('Lieu', n);
	const T = useTemps(), h = heure || (loin ? T.loin : T.heure), F = LIEUX[nom], suite = /^(sol-|recif$|rive|route)/.test(nom) ? 640 : 0, ref = useRef<HTMLCanvasElement>(null), L = lumieres.filter((v) => v.force > 0.004 && LIEUX[v.nom]), D = dessus.filter((v) => v.force > 0.004 && LIEUX[v.nom]);
	const noms = useMemo(() => [...new Set([nom, ...lumieres.map((v) => v.nom), ...dessus.map((v) => v.nom)])].filter((n) => LIEUX[n]).map((n) => `objets/lieu-${n}.webp`), [nom, lumieres.map((v) => v.nom).join(), dessus.map((v) => v.nom).join()]), la = useImages(noms);
	// la boîte qui contient le lieu et toutes ses lumières (la lumière d'une porte déborde sur l'herbe)
	const B = useMemo(() => { const Q = [nom, ...lumieres.map((v) => v.nom), ...dessus.map((v) => v.nom)].map((n) => LIEUX[n]).filter(Boolean), x0 = Math.min(...Q.map((q) => q.x)), y0 = Math.min(...Q.map((q) => q.y)); return {x: x0, y: y0, l: Math.max(...Q.map((q) => q.x + q.l)) - x0, h: Math.max(...Q.map((q) => q.y + q.h)) - y0 + suite}; }, [noms.join()]);
	const cle = [L.map((v) => v.nom + v.force.toFixed(2)).join(), D.map((v) => v.nom + v.force.toFixed(2)).join(), T.eclair.toFixed(2), h.mul, h.voile].join('|');
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !la || !F) return; const im = imageDe(`objets/lieu-${nom}.webp`)!, k = im.naturalWidth / F.l, W = Math.round(B.l * k), H = Math.round(B.h * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
		const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
		const pose = (n: string, i: HTMLCanvasElement | HTMLImageElement | null) => { const f = LIEUX[n]; if (!i) return; g.drawImage(i, (f.x - B.x) * k, (f.y - B.y) * k, f.l * k, f.h * k); if (suite && n === nom) { const q = i.width / f.l, part = Math.min(suite, f.h * 0.72); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); for (let u = 0; u * part < suite; u++) { const b = (f.y + f.h - B.y + u * part) * k; if (u % 2 === 0) { g.save(); g.translate(0, b + part * k); g.scale(1, -1); g.drawImage(i, 0, i.height - part * q, i.width, part * q, (f.x - B.x) * k, -1, f.l * k, part * k + 1); g.restore(); } else g.drawImage(i, 0, i.height - part * q, i.width, part * q, (f.x - B.x) * k, b, f.l * k, part * k); } g.restore(); } };
		const tout = (e: Heure, a: number) => { g.globalAlpha = a; pose(nom, alHeure(nom, e, fond)); for (const v of D) { g.globalAlpha = a * v.force; pose(v.nom, alHeure(v.nom, e)); } };
		tout(h, 1); if (T.eclair > 0.01) tout(ECLAIR, Math.min(1, T.eclair));
		g.globalCompositeOperation = 'lighter'; for (const v of L) { g.globalAlpha = Math.min(1, v.force); pose(v.nom, lumiereDe(v.nom)); }
	}, [la, nom, cle, fond]);
	if (!F) return null;
	return (
		<g transform={`translate(${x} ${y}) rotate(${tourne}) scale(${miroir ? -s : s} ${s})`} opacity={opacite}>
			<foreignObject x={B.x} y={B.y} width={B.l} height={B.h}>{/* `data-lumiere` : ce qu'on ajoute ici est la vraie lumière du lieu (ses lampes, ses fenêtres), rendue avec lui dans l'atelier 3D ; ce n'est pas un halo */}<canvas ref={ref} data-lumiere="rendue" style={{display: 'block', width: B.l, height: B.h}} /></foreignObject>
		</g>
	);
};

// ---------- le ciel ----------
const CIELS_FAITS = new Map<string, HTMLCanvasElement>();
/** où se trouve, dans chaque ciel, l'endroit le plus clair (là où était la vraie lune), en part de sa largeur et de sa hauteur */
const CLARTE: Record<string, [number, number]> = {'nuit-lune': [0.8, 0.285], 'nuit-voile': [0.33, 0.37], 'nuit-orage': [0.5, 0.25]};
/** un vrai ciel de nuit coloré : `bas` = l'ombre des nuages, `haut` = leurs bords éclairés ; `lune` = [x, y, rayon] dans cette image : le ciel
 *  se range pour que son endroit clair soit derrière elle. `sorte` : 'ciel' (tout le ciel), 'eclaire' (les nuages proches d'elle prennent sa
 *  lumière) ou 'devant' (seulement les nuages épais, ceux qui passent devant elle) */
export const nuages = (nom: string, bas: string, haut: string, lune: [number, number, number] | null, sorte: 'ciel' | 'eclaire' | 'devant' = 'ciel'): HTMLCanvasElement | null => {
	const cle = [nom, bas, haut, lune && lune.map(Math.round), sorte].join('|'), deja = CIELS_FAITS.get(cle); if (deja) return deja;
	const im = imageDe(`objets/ciel-${nom}.webp`); if (!im) return null;
	const l = im.naturalWidth, H = im.naturalHeight, c = toileDe(l, H), x = c.getContext('2d', {willReadFrequently: true})!, C = CLARTE[nom] || [0.5, 0.4];
	if (lune) {
		// retourné, agrandi et décalé juste ce qu'il faut pour couvrir tout le ciel
		const mx = lune[0] / l, my = lune[1] / H, tourne = mx > 0.5 !== C[0] > 0.5, cx = tourne ? 1 - C[0] : C[0], z = Math.min(1.8, Math.max(1, mx / cx, (1 - mx) / (1 - cx), my / C[1], (1 - my) / (1 - C[1])));
		x.translate(Math.max(l - l * z, Math.min(0, lune[0] - cx * l * z)), Math.max(H - H * z, Math.min(0, lune[1] - C[1] * H * z))); x.scale(z, z); if (tourne) { x.translate(l, 0); x.scale(-1, 1); }
	}
	x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0);
	const d = x.getImageData(0, 0, l, H), p = d.data, A = rvb(bas), B = rvb(haut);
	for (let j = 0, i = 0; j < H; j++) for (let q = 0; q < l; q++, i += 4) {
		let v = p[i] / 255, o = 1;
		if (lune && sorte !== 'ciel') { const dx = (q - lune[0]) / lune[2], dy = (j - lune[1]) / lune[2], r2 = dx * dx + dy * dy; if (sorte === 'devant') { if (r2 > 4) { p[i + 3] = 0; continue; } const w = Math.min(1, Math.max(0, (v - 0.22) / 0.34)); o = 1 - w * w * (3 - 2 * w) * 0.96; } if (r2 < 60) v *= 1 + 0.42 * Math.exp(-r2 * 0.11); }
		v = v ** 1.22; v = (v / (1 + 0.22 * v * v)) * 1.08;
		p[i] = (A[0] + (B[0] - A[0]) * v) * 255; p[i + 1] = (A[1] + (B[1] - A[1]) * v) * 255; p[i + 2] = (A[2] + (B[2] - A[2]) * v) * 255; p[i + 3] = o * 255;
	}
	x.putImageData(d, 0, 0); CIELS_FAITS.set(cle, c); if (CIELS_FAITS.size > 12) CIELS_FAITS.delete(CIELS_FAITS.keys().next().value as string); return c;
};
/** une toile peinte une fois, puis seulement déplacée */
export const Toile: React.FC<{l: number; h: number; peindre: (g: CanvasRenderingContext2D) => void; cle: unknown; pret?: unknown; style?: React.CSSProperties; res?: number; opaque?: boolean}> = ({l, h, peindre, cle, pret = true, style, res = 1, opaque}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => { const c = ref.current; if (!c || !pret) return; c.width = Math.round(l * res); c.height = Math.round(h * res); const g = c.getContext('2d', opaque ? {alpha: false} : undefined) as CanvasRenderingContext2D; g.setTransform(res, 0, 0, res, 0, 0); peindre(g); }, [cle, pret, l, h, res]);
	return <canvas ref={ref} style={{position: 'absolute', left: 0, top: 0, width: l, height: h, willChange: 'transform', ...style}} />;
};

// ---------- la brume, la pluie, la neige, les éclairs ----------
const al = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const BRUMES = new Map<string, HTMLCanvasElement>();
/** un morceau de vraie brume (sans couture en largeur), dans cette couleur */
export const brumeDe = (couleur: string): HTMLCanvasElement | null => {
	const deja = BRUMES.get(couleur); if (deja) return deja; const im = imageDe('objets/brume.webp'); if (!im) return null;
	const c = toileDe(im.naturalWidth, im.naturalHeight), x = c.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data, [r, v, b] = rvb(couleur).map((q) => q * 255); for (let i = 0; i < p.length; i += 4) { p[i + 3] = p[i]; p[i] = r; p[i + 1] = v; p[i + 2] = b; }
	x.putImageData(d, 0, 0); BRUMES.set(couleur, c); return c;
};
/** une nappe de vraie brume qui dérive (`y` = son milieu ; `v` = sa vitesse en pixels par seconde) */
export const NappeBrume: React.FC<{t: number; y: number; h?: number; force: number; v: number; couleur: string; depart?: number; miroir?: boolean}> = ({t, y, h = 420, force, v, couleur, depart = 0, miroir}) => {
	const la = useImages(['objets/brume.webp']), L = 1400 * (h / 420) * 1.25, x = (((depart + t * v) % L) + L) % L;
	return <Toile l={L * 2 + 60} h={h} res={0.5} pret={la} cle={couleur + h} peindre={(g) => { const b = brumeDe(couleur); if (b) for (let i = 0; i < 3; i++) g.drawImage(b, i * L, 0, L + 0.5, h); }} style={{top: y - h / 2, opacity: Math.min(1, force), transform: `translateX(${(x - L).toFixed(1)}px)${miroir ? ' scaleY(-1)' : ''}`}} />;
};
/** la même brume dans un dessin SVG, entre deux rangées d'arbres ou au pied d'une maison */
export const BrumeSVG: React.FC<{t: number; y: number; h?: number; force: number; v: number; couleur: string; depart?: number}> = ({y, h = 420, ...a}) => <foreignObject x={-200} y={y - h / 2} width={1480} height={h} style={{overflow: 'hidden'}}><div style={{position: 'relative', width: 1480, height: h, overflow: 'hidden'}}><NappeBrume y={h / 2} h={h} {...a} /></div></foreignObject>;
/** la pluie sur trois profondeurs : fine et lente au loin, longue et rapide tout près */
export const Pluie: React.FC<{t: number; force?: number; sol?: number; couleur?: string}> = ({t, force = 1, sol = 1380, couleur = '196,212,240'}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const g = ref.current!.getContext('2d')!; g.clearRect(0, 0, 1080, 1920); g.lineCap = 'round';
		for (const [n, l, v, e, a, k] of [[190, 34, 1500, 1.1, 0.2, 0], [90, 78, 2300, 1.9, 0.26, 1], [26, 170, 3300, 3.4, 0.2, 2]] as const) {
			g.strokeStyle = `rgba(${couleur},${(a * force).toFixed(3)})`; g.lineWidth = e; g.beginPath();
			for (let i = 0; i < n; i++) { const q = i + k * 400, H = 2100 + l, tour = Math.floor((t * v * (0.9 + 0.2 * al(q + 7)) + al(q) * H) / H), y = ((t * v * (0.9 + 0.2 * al(q + 7)) + al(q) * H) % H) - l, x = al(q + 31 + tour * 13) * 1240 - 60 - y * 0.12; g.moveTo(x, y); g.lineTo(x - l * 0.12, y + l); }
			g.stroke();
		}
		// les gouttes qui éclatent par terre
		g.lineWidth = 1.6; for (let i = 0; i < 46; i++) { const T = t * 3.1 + al(i + 900), u = T % 1, n = Math.floor(T), z = al(i + n * 17 + 5), y = sol + z * z * (1900 - sol), k = 0.35 + z; g.strokeStyle = `rgba(${couleur},${(0.42 * (1 - u) * force).toFixed(3)})`; g.beginPath(); g.ellipse(al(i * 3 + n * 29) * 1080, y, (5 + 20 * u) * k, (1.6 + 5.5 * u) * k, 0, Math.PI, Math.PI * 2); g.stroke(); }
	});
	return <canvas ref={ref} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, willChange: 'transform'}} />;
};
let FLOCONS: HTMLCanvasElement[] | null = null;
const flocons = () => { if (FLOCONS) return FLOCONS; FLOCONS = [0.55, 0.3, 0.12].map((net) => { const c = toileDe(54, 54), x = c.getContext('2d')!, g = x.createRadialGradient(27, 27, 0, 27, 27, 26); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(net, 'rgba(250,252,255,.92)'); g.addColorStop(1, 'rgba(240,246,255,0)'); x.fillStyle = g; x.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * 6.283, r = 23 + 4 * Math.sin(i * 2.4); x.lineTo(27 + Math.cos(a) * r, 27 + Math.sin(a) * r); } x.fill(); return c; }); return FLOCONS; };
/** la neige qui tombe, du fond jusque devant l'objectif (les flocons tout près sont flous) */
export const Neige: React.FC<{t: number; n?: number; force?: number}> = ({t, n = 1, force = 1}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const g = ref.current!.getContext('2d')!, S = flocons(); g.clearRect(0, 0, 1080, 1920);
		for (const [q, r0, r1, v, a, s, k] of [[150, 1.6, 3.4, 95, 0.75, 0, 0], [60, 4, 8, 170, 0.85, 0, 1], [15, 13, 26, 300, 0.42, 2, 2]] as const) for (let i = 0; i < q * n; i++) {
			const j = i + k * 500, vv = v * (0.75 + 0.5 * al(j + 3)), y = ((al(j) * 2000 + t * vv) % 2000) - 40, x = ((((al(j + 9) * 1240 + Math.sin(t * (0.5 + al(j + 4)) + j) * (14 + r1 * 3) - t * vv * 0.22) % 1240) + 1240) % 1240) - 80, r = r0 + (r1 - r0) * al(j + 6);
			g.globalAlpha = a * force * (0.6 + 0.4 * al(j + 2)); g.drawImage(S[s], x - r, y - r, r * 2, r * 2);
		}
		g.globalAlpha = 1;
	});
	return <canvas ref={ref} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, willChange: 'transform'}} />;
};
/** un éclair dans les nuages : un trait qui se ramifie, dessiné pendant qu'il frappe */
export const Foudre: React.FC<{graine: number; k: number; x?: number; bas?: number}> = ({graine, k, x = 300, bas = 1050}) => {
	const T = useMemo(() => {
		const R: [string, number][] = [], branche = (px: number, py: number, fin: number, e: number, n: number, pente: number) => { let d = `M ${px.toFixed(1)} ${py.toFixed(1)}`, i = 0, a = px, b = py; while (b < fin && i < 60) { i++; const s = 18 + al(graine * 31 + n * 97 + i) * 34; a += (al(graine * 7 + n * 53 + i * 3) - 0.5 + pente) * 62; b += s; d += ` L ${a.toFixed(1)} ${b.toFixed(1)}`; if (n < 4 && al(graine * 11 + n * 41 + i * 5) > 0.8) branche(a, b, b + (fin - b) * (0.25 + 0.4 * al(i + graine)), e * 0.5, n + 1 + (i % 3), (al(i * 9 + graine) - 0.5) * 1.5); } R.push([d, e]); };
		branche(x, -40, bas, 7, 0, 0.02); return R;
	}, [graine, x, bas]);
	if (k <= 0.02) return null;
	return <g fill="none" strokeLinejoin="bevel" strokeLinecap="round" opacity={Math.min(1, k * 1.3)}>{T.map(([d, e], i) => <path key={i} d={d} stroke="#9db8ff" strokeWidth={e * 2.1} opacity={0.35} />)}{T.map(([d, e], i) => <path key={'c' + i} d={d} stroke="#f7faff" strokeWidth={e} />)}</g>;
};
/** le pied d'un rocher dans l'eau : une vraie écume, dentelée, qui monte et redescend avec les vagues le long de son contour */
export const Ecume: React.FC<{nom: string; t: number; force?: number; couleur?: string}> = ({nom, t, force = 1, couleur = '#d6e2f2'}) => {
	const F = LIEUX[nom], la = useImages([`objets/lieu-${nom}.webp`]), ref = useRef<HTMLCanvasElement>(null), T = useTemps(), H = 150, R = 0.62;
	const C = useMemo(() => { const im = la && F && imageDe(`objets/lieu-${nom}.webp`); if (!im) return null; const n = Math.round(F.l * R), h = Math.round(F.h * R), c = toileDe(n, h), x = c.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0, n, h); const p = x.getImageData(0, 0, n, h).data, b = Array.from({length: n}, (_, i) => { for (let j = h - 1; j > 0; j--) if (p[(j * n + i) * 4 + 3] > 110) return j + 1; return -1; }); return b.map((v, i) => { let q = 0, k = 0; for (let e = -5; e <= 5; e++) if (b[i + e] > 0) { q += b[i + e]; k++; } return v < 0 || k < 6 ? -1 : q / k; }); }, [la, nom]);
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !C || !F) return; const n = C.length, m = Math.round(H * R), V = mailles(), M = 255, g = c.getContext('2d')!, D = g.createImageData(n, m), o = D.data, col = rvb(couleur).map((v, i) => v * 255 * (0.55 + 0.45 * (T.eclair > 0.02 ? 1 : rvb(T.heure.mul)[i]))), b0 = F.h * R - m + 34 * R;
		for (let i = 0; i < n; i++) {
			if (C[i] < 0) continue; const u = Math.sin(i * 0.031 + t * 1.15) * 0.5 + Math.sin(i * 0.0117 - t * 0.75 + 2) * 0.5, y = C[i] - b0 - 3 - 5 * u, bord = Math.min(1, i / 26, (n - i) / 26), e1 = (4.5 + 3.5 * u) * bord, e2 = (15 + 9 * u) * bord;
			for (let j = Math.max(0, Math.floor(y - 9)); j < Math.min(m, y + e2 + 6); j++) { const d = j - y, a = V[(((Math.floor(j * 2.6 + t * 5) & M) * 256) + (Math.floor(i * 0.9 + t * 7) & M))], b = V[(((Math.floor(j * 1.1 + 70 - t * 3) & M) * 256) + (Math.floor(i * 0.42 + 90) & M))], pres = d < 0 ? 1 + d / 7 : 1 - d / Math.max(1, e1), large = d < 0 ? 0 : 1 - d / Math.max(1, e2); let f = Math.max(pres * 1.25 - 0.45 * a, (large - 0.18) * (1.25 - 1.9 * b)); f = f < 0 ? 0 : f > 1 ? 1 : f; const q = (j * n + i) * 4; o[q] = col[0]; o[q + 1] = col[1]; o[q + 2] = col[2]; o[q + 3] = f * 255 * 0.86 * force; }
		}
		g.putImageData(D, 0, 0);
	});
	if (!F || !C) return null;
	return <foreignObject x={F.x} y={F.y + F.h - H + 34} width={F.l} height={H}><canvas ref={ref} width={C.length} height={Math.round(H * R)} style={{display: 'block', width: F.l, height: H}} /></foreignObject>;
};
