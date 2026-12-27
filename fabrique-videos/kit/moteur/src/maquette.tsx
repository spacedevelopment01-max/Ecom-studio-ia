// 3.34 : un lieu vu du ciel dont les vrais bâtiments sortent de terre, coulés dans le laiton : une maquette, avec ses murs, ses fenêtres et ses cours.
// Les données viennent de outils/lieu.py (photo aérienne, formes et hauteurs de l'IGN) : rien n'est dessiné à la main, rien n'est inventé.
// La photo est posée par la page (une fois peinte, elle ne fait que bouger) ; les bâtiments sont peints par-dessus, avec le même calcul de caméra.
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender} from 'remotion';
import {attendreImages, imagePrete} from './pate';
import {auHasard, uneToile, type Pinceau} from './papiers';
import {refletDe} from './metal';
import {Toile} from './toile';

export type Batiment = {/** hauteur, en mètres */ h: number; p: [number, number][]; t?: [number, number][][]; /** sans fenêtres (une tour, une église, un monument) */ n?: number};
export type LieuDuCiel = {cote: number; /** la photo des alentours couvre `loin` fois plus large */ loin?: number; /** points de la photo par mètre */ metre: number; rayon: number; batiments: Batiment[]; /** l'État floute ce lieu sur la photo : les toits sont en laiton uni */ flou?: number};
/** où est la caméra : grossissement, tour (degrés), pente (degrés), et la place du lieu sur l'écran */
export type VueDuCiel = {zoom: number; tour: number; pente: number; x: number; y: number};
const P = 1500, rad = (d: number) => (d * Math.PI) / 180, borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const fiches: Record<string, Promise<LieuDuCiel | null>> = {}, LUES: Record<string, LieuDuCiel | null> = {};
/** la fiche d'un lieu (medias/carte/<nom>.json) ; null tant qu'elle n'est pas là : le montage attend */
export const useLieu = (adresse: string | null): LieuDuCiel | null => {
	const [, vu] = useState(0);
	useLayoutEffect(() => {
		if (!adresse || LUES[adresse] !== undefined) return;
		const h = delayRender('la fiche du lieu'); fiches[adresse] = fiches[adresse] || fetch(adresse).then((r) => (r.ok ? r.json() : null)).catch(() => null);
		fiches[adresse].then((d) => { LUES[adresse] = d; vu((n) => n + 1); if (!d) console.error(`[clap] la fiche du lieu manque : ${adresse.split('/').slice(-1)[0]} (python3 outils/lieu.py <dossier> "<nom du lieu>")`); requestAnimationFrame(() => continueRender(h)); });
	}, [adresse]);
	return adresse ? LUES[adresse] || null : null;
};

/** le calcul de la caméra : un point de la photo (x, y), à la hauteur z (en points de photo), sur l'écran ; `d` : plus c'est grand, plus c'est près */
export const regarder = (v: VueDuCiel, cx: number, cy: number) => {
	const ca = Math.cos(rad(v.tour)), sa = Math.sin(rad(v.tour)), cb = Math.cos(rad(v.pente)), sb = Math.sin(rad(v.pente));
	return (x: number, y: number, z = 0) => { const X = (x - cx) * v.zoom, Y = (y - cy) * v.zoom, Z = z * v.zoom, a = X * ca - Y * sa, b = X * sa + Y * ca, h = b * cb - Z * sb, q = b * sb + Z * cb, f = P / (P - q); return {x: 540 + (v.x - 540 + a) * f, y: 960 + (v.y - 960 + h) * f, d: b}; };
};
const aire = (p: [number, number][]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const sens = (p: [number, number][], positif: boolean) => (aire(p) > 0 === positif ? p : [...p].reverse());

const OR = [[26, 14, 3], [92, 58, 16], [170, 122, 46], [218, 174, 92], [242, 210, 142]];
/** la vraie photo des toits, coulée dans le laiton : ses détails deviennent la gravure du métal */
const toits = (im: HTMLImageElement, cle: string, x: number, y: number, l: number, h: number, contours: [number, number][][], uni: boolean) => uneToile(`toits|${cle}`, l, h, (g) => {
	const brosser = () => { const q = g.createLinearGradient(0, 0, l * 0.75, h); q.addColorStop(0, 'rgba(255,236,186,.20)'); q.addColorStop(0.5, 'rgba(255,220,150,0)'); q.addColorStop(1, 'rgba(58,30,4,.34)'); g.fillStyle = q; g.fillRect(0, 0, l, h); let n = 7; const R = () => auHasard(n++); g.lineWidth = 1; for (let i = 0; i < h * 1.4; i++) { const x0 = R() * l, y0 = R() * h; g.strokeStyle = R() > 0.5 ? 'rgba(255,240,200,.10)' : 'rgba(48,26,4,.12)'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + 40 + R() * 160, y0); g.stroke(); } };
	if (uni) { g.fillStyle = '#c3954a'; g.fillRect(0, 0, l, h); brosser(); return; }
	// les toits seuls (pas les cours ni les rues) disent ce qui est clair et ce qui est sombre : aucun toit blanc et plat
	const m = uneToile('toits-masque', 4, 4, () => undefined); m.width = l; m.height = h; const w = m.getContext('2d', {willReadFrequently: true})!; w.beginPath(); for (const p of contours) { p.forEach((q, j) => (j ? w.lineTo(q[0] - x, q[1] - y) : w.moveTo(q[0] - x, q[1] - y))); w.closePath(); } w.fill(); const M = w.getImageData(0, 0, l, h).data; m.width = m.height = 4;
	g.drawImage(im, -x, -y); const d = g.getImageData(0, 0, l, h), p = d.data, n = new Uint32Array(256), Y = new Uint8Array(l * h); let N = 0; for (let i = 0; i < Y.length; i++) { Y[i] = (p[i * 4] * 77 + p[i * 4 + 1] * 150 + p[i * 4 + 2] * 29) >> 8; if (M[i * 4 + 3] > 128) { n[Y[i]]++; N++; } }
	let bas = 0, haut = 255, s = 0; while (bas < 250 && (s += n[bas]) < N * 0.04) bas++; s = 0; while (haut > bas + 40 && (s += n[haut]) < N * 0.03) haut--;
	const T = new Uint8ClampedArray(768); for (let i = 0; i < 256; i++) { const k = Math.pow(borne((i - bas) / (haut - bas)), 1.15) * 3.5 + 0.5, a = Math.min(3, Math.floor(k)), f = k - a; for (let c = 0; c < 3; c++) T[i * 3 + c] = OR[a][c] + (OR[a + 1][c] - OR[a][c]) * f; }
	for (let i = 0; i < Y.length; i++) { const q = Y[i] * 3; p[i * 4] = T[q]; p[i * 4 + 1] = T[q + 1]; p[i * 4 + 2] = T[q + 2]; } g.putImageData(d, 0, 0); brosser();
});

/** le sol : la photo au milieu, ses alentours (une photo `k` fois plus large), le tout peint une fois ; assombri et refroidi pour que le laiton ressorte */
const SOL = 2800;
const sol = (g: Pinceau, im: HTMLImageElement, autour: HTMLImageElement | null, l: number, h: number, cx: number, cy: number, k: number) => {
	const D = SOL / 2, ton = 'saturate(.5) brightness(.70) contrast(1.16)'; g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, SOL, SOL); g.imageSmoothingQuality = 'high';
	if (autour) { g.filter = ton; g.drawImage(autour, autour.naturalWidth / 2 - D / k, autour.naturalHeight / 2 - D / k, SOL / k, SOL / k, 0, 0, SOL, SOL); g.filter = 'none'; }
	// la photo du milieu : ses bords fondent dans les alentours
	const m = uneToile('sol-milieu', 4, 4, () => undefined); m.width = l; m.height = h; const w = m.getContext('2d')!; w.filter = ton; w.drawImage(im, 0, 0, l, h); w.filter = 'none'; w.globalCompositeOperation = 'destination-in';
	for (const [x, y] of [[l, 0], [0, h]]) { const q = w.createLinearGradient(0, 0, x, y); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.1, '#000'); q.addColorStop(0.9, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); w.fillStyle = q; w.fillRect(0, 0, l, h); } g.drawImage(m, D - cx, D - cy); m.width = m.height = 4;
	g.globalCompositeOperation = 'multiply'; g.fillStyle = '#c9d3da'; g.fillRect(0, 0, SOL, SOL); g.globalCompositeOperation = 'source-over';
	// tout au loin, le sol se perd dans la nuit
	for (const [x0, y0, x1, y1] of [[0, 0, 260, 0], [SOL, 0, SOL - 260, 0], [0, 0, 0, 260], [0, SOL, 0, SOL - 260]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, '#0b0c0d'); q.addColorStop(1, 'rgba(11,12,13,0)'); g.fillStyle = q; g.fillRect(0, 0, SOL, SOL); }
};

/**
 * La maquette : la photo, les alentours, et les bâtiments en laiton. `monte` (0 à 1) : à quel point ils sont sortis de terre. `forcer` : combien de fois leur vraie hauteur.
 * `centre`, `largeur`, `hauteur` : la photo (en points) ; `sommet` reçoit le milieu du toit le plus haut, sur l'écran.
 */
export const Maquette: React.FC<{image: string; loin?: string | null; largeur: number; hauteur: number; centre: [number, number]; lieu: Pick<LieuDuCiel, 'metre' | 'batiments' | 'loin' | 'flou'>; vue: VueDuCiel; monte: (rang: number) => number; forcer?: number; cle: string}> = ({image, loin, largeur, hauteur, centre: [cx, cy], lieu, vue, monte, forcer = 1, cle}) => {
	const voir = regarder(vue, cx, cy), U = loin ? [image, loin] : [image], [, fait] = useState(0), pret = imagePrete(image); useLayoutEffect(() => { if (!pret) attendreImages([image], () => fait((n) => n + 1)); });
	// chaque bâtiment, préparé une fois : ses anneaux dans le bon sens, son milieu, sa boîte
	const B = useMemo(() => lieu.batiments.map((b) => { const p = sens(b.p, true), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return {h: b.h * lieu.metre * forcer, brut: b.h, n: b.n, anneaux: [p, ...(b.t || []).map((t) => sens(t, false))], x0: Math.floor(Math.min(...xs)) - 1, y0: Math.floor(Math.min(...ys)) - 1, x1: Math.ceil(Math.max(...xs)) + 1, y1: Math.ceil(Math.max(...ys)) + 1, mx: xs.reduce((s, x) => s + x, 0) / p.length, my: ys.reduce((s, y) => s + y, 0) / p.length}; }), [lieu, forcer]);
	const boite = useMemo(() => (B.length ? {x: Math.min(...B.map((b) => b.x0)), y: Math.min(...B.map((b) => b.y0)), X: Math.max(...B.map((b) => b.x1)), Y: Math.max(...B.map((b) => b.y1))} : null), [B]);
	const D = SOL / 2;
	return (
		<AbsoluteFill style={{background: '#0b0c0d', overflow: 'hidden'}}>
			<AbsoluteFill style={{perspective: P}}><div style={{position: 'absolute', left: vue.x - D, top: vue.y - D, width: SOL, height: SOL, transformOrigin: `${D}px ${D}px`, transform: `rotateX(${vue.pente.toFixed(3)}deg) rotateZ(${vue.tour.toFixed(3)}deg) scale(${vue.zoom.toFixed(5)})`}}>
				<Toile local opaque x={0} y={0} l={SOL} h={SOL} cle={`sol|${cle}`} images={U} peindre={(g) => { const im = imagePrete(image), q = loin ? imagePrete(loin) : null; if (im && (!loin || q)) sol(g, im, q, largeur, hauteur, cx, cy, lieu.loin || 4); }} />
			</div></AbsoluteFill>
			{boite && <Toile x={0} y={180} l={1080} h={1020} cle={`maquette|${cle}|${vue.zoom.toFixed(4)}|${vue.tour.toFixed(3)}|${vue.pente.toFixed(3)}|${vue.x.toFixed(1)}|${vue.y.toFixed(1)}|${B.map((_, i) => monte(i).toFixed(3)).join()}`} images={U} peindre={(g) => {
				const im = imagePrete(image); if (!im) return; const m0 = g.getTransform(), K = m0.a, l = boite.X - boite.x, h = boite.Y - boite.y, or = toits(im, cle, boite.x, boite.y, l, h, B.flatMap((b) => b.anneaux), !!lieu.flou), H = B.map((b, i) => b.h * monte(i));
				// l'ombre portée de toute la maquette, d'un seul tenant, sur le sol
				const o = uneToile('ombre-maquette', 360, 400, () => undefined), w = o.getContext('2d')!, a = rad(-vue.tour), s = (v: number): [number, number] => { const q = v * 0.62, r = v * 0.34; return [q * Math.cos(a) - r * Math.sin(a), q * Math.sin(a) + r * Math.cos(a)]; }; w.setTransform(1, 0, 0, 1, 0, 0); w.clearRect(0, 0, 360, 400); w.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0); w.fillStyle = '#000';
				B.forEach((b, i) => { const [dx, dy] = s(H[i]), p = b.anneaux[0], A = p.map(([x, y]) => voir(x, y)), D = p.map(([x, y]) => voir(x + dx, y + dy)); w.beginPath(); D.forEach((q, j) => (j ? w.lineTo(q.x, q.y) : w.moveTo(q.x, q.y))); w.closePath(); w.fill(); w.beginPath(); A.forEach((q, j) => { const n = (j + 1) % A.length; w.moveTo(q.x, q.y); w.lineTo(A[n].x, A[n].y); w.lineTo(D[n].x, D[n].y); w.lineTo(D[j].x, D[j].y); w.closePath(); }); w.fill('nonzero'); });
				g.save(); g.globalAlpha = 0.58; g.drawImage(o, 0, 0, 1080, 1200); g.restore();
				// du plus loin au plus près ; à la même place, du plus bas au plus haut
				const ordre = B.map((_, i) => i).sort((i, j) => { const p = voir(B[i].mx, B[i].my).d, q = voir(B[j].mx, B[j].my).d; return Math.abs(p - q) < 6 * vue.zoom ? H[i] - H[j] : p - q; });
				for (const i of ordre) {
					const b = B[i], z = H[i]; if (z < 0.4) continue; const murs: {A: {x: number; y: number; d: number}; C: {x: number; y: number}; D: {x: number; y: number}; E: {x: number; y: number}; n: number; nx: number; d: number}[] = [];
					for (const p of b.anneaux) p.forEach((q, j) => { const r = p[(j + 1) % p.length], A = voir(q[0], q[1]), C = voir(r[0], r[1]), D = voir(r[0], r[1], z), E = voir(q[0], q[1], z); if ((C.x - A.x) * (E.y - A.y) - (C.y - A.y) * (E.x - A.x) >= 0) return; const dx = r[0] - q[0], dy = r[1] - q[1], n = Math.hypot(dx, dy) || 1, t = rad(vue.tour); murs.push({A, C, D, E, n, nx: (dy / n) * Math.cos(t) + (dx / n) * Math.sin(t), d: A.d + C.d}); });
					murs.sort((p, q) => p.d - q.d); const etages = Math.min(28, Math.max(1, Math.round(b.brut / 3.9))), noir = new Path2D(), jour = new Path2D(), rainure = new Path2D(); let vides = false;
					for (const m of murs) {
						// un mur : clair s'il regarde la lampe (à gauche), sombre s'il lui tourne le dos ; plus sombre au pied
						const v = borne(0.5 + 0.5 * m.nx), q = g.createLinearGradient(0, Math.min(m.D.y, m.E.y), 0, Math.max(m.A.y, m.C.y)); q.addColorStop(0, refletDe('laiton', 0.62 * v - 0.42, 0.52 - 0.72 * v)); q.addColorStop(0.55, refletDe('laiton', 0.5 * v - 0.3, 0.22 - 0.66 * v)); q.addColorStop(1, refletDe('laiton', 0.4 * v, -0.30 - 0.28 * v)); g.fillStyle = q;
						g.beginPath(); g.moveTo(m.A.x, m.A.y); g.lineTo(m.C.x, m.C.y); g.lineTo(m.D.x, m.D.y); g.lineTo(m.E.x, m.E.y); g.closePath(); g.fill(); g.strokeStyle = q; g.lineWidth = 0.8; g.stroke();
						const metres = m.n / lieu.metre, N = Math.min(40, Math.floor(metres / 4.1)), large = Math.hypot(m.C.x - m.A.x, m.C.y - m.A.y) / Math.max(1, N), haut = Math.hypot(m.E.x - m.A.x, m.E.y - m.A.y) / etages, ou = (s: number, r: number): [number, number] => { const x0 = m.A.x + (m.C.x - m.A.x) * s, y0 = m.A.y + (m.C.y - m.A.y) * s, x1 = m.E.x + (m.D.x - m.E.x) * s, y1 = m.E.y + (m.D.y - m.E.y) * s; return [x0 + (x1 - x0) * r, y0 + (y1 - y0) * r]; };
						if (b.n) { if (large > 5) for (let c = 1; c < N; c++) { const [x0, y0] = ou(c / N, 0.04), [x1, y1] = ou(c / N, 0.95); rainure.moveTo(x0, y0); rainure.lineTo(x1, y1); vides = true; } }
						else if (N > 0 && large > 4 && haut > 3.6) for (let e = 0; e < etages; e++) for (let c = 0; c < N; c++) { const s0 = (c + 0.29) / N, s1 = (c + 0.71) / N, r0 = (e + 0.2) / etages, r1 = (e + 0.74) / etages, F = [ou(s0, r0), ou(s1, r0), ou(s1, r1), ou(s0, r1)]; F.forEach(([x, y], f) => (f ? noir.lineTo(x, y) : noir.moveTo(x, y))); noir.closePath(); jour.moveTo(F[0][0], F[0][1]); jour.lineTo(F[1][0], F[1][1]); vides = true; }
					}
					if (vides) { g.fillStyle = 'rgba(34,18,4,.80)'; g.fill(noir); g.strokeStyle = 'rgba(255,238,190,.62)'; g.lineWidth = 1.1; g.stroke(jour); g.strokeStyle = 'rgba(40,22,5,.55)'; g.lineWidth = 2; g.stroke(rainure); }
					// le toit : la vraie photo, dorée, posée par petits carrés pour garder la perspective
					const R = b.anneaux.map((p) => p.map(([x, y]) => voir(x, y, z))), T = new Path2D(); R.forEach((p) => { p.forEach((q, j) => (j ? T.lineTo(q.x, q.y) : T.moveTo(q.x, q.y))); T.closePath(); });
					g.save(); g.clip(T, 'evenodd'); const c = 56; for (let y = b.y0; y < b.y1; y += c) for (let x = b.x0; x < b.x1; x += c) { const L = Math.min(c, b.x1 - x) + 1.5, M = Math.min(c, b.y1 - y) + 1.5, p = voir(x, y, z), q = voir(x + c, y, z), r = voir(x, y + c, z); g.setTransform(K * (q.x - p.x) / c, K * (q.y - p.y) / c, K * (r.x - p.x) / c, K * (r.y - p.y) / c, K * p.x + m0.e, K * p.y + m0.f); g.drawImage(or, x - boite.x, y - boite.y, L, M, 0, 0, L, M); } g.restore();
					// l'arête du toit : un fil d'ombre, puis le métal, puis le jour
					g.lineJoin = 'round'; g.strokeStyle = 'rgba(50,28,6,.8)'; g.lineWidth = 3.6; g.stroke(T); g.strokeStyle = '#d9ac55'; g.lineWidth = 2.2; g.stroke(T); g.save(); g.translate(-0.7, -0.8); g.strokeStyle = 'rgba(255,244,212,.85)'; g.lineWidth = 0.9; g.stroke(T); g.restore();
				}
			}} />}
		</AbsoluteFill>
	);
};
/** le milieu du toit le plus haut (là où se plante la tige de la plaque) : en points de la photo, et sa hauteur */
export const sommet = (lieu: Pick<LieuDuCiel, 'metre' | 'batiments'>, forcer = 1): {x: number; y: number; z: number} | null => {
	const L = lieu.batiments; if (!L.length) return null; const grand = Math.max(...L.map((b) => Math.abs(aire(b.p)))), b = [...L].sort((p, q) => (Math.abs(aire(q.p)) > grand * 0.12 ? q.h : 0) - (Math.abs(aire(p.p)) > grand * 0.12 ? p.h : 0))[0], A = aire(b.p); let x = 0, y = 0; b.p.forEach((p, i) => { const q = b.p[(i + 1) % b.p.length], c = p[0] * q[1] - q[0] * p[1]; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; });
	return {x: x / (6 * A), y: y / (6 * A), z: b.h * lieu.metre * forcer};
};
