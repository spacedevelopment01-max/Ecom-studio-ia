// Le décor et les obstacles de la grande descente (descente.tsx) : huit mondes dessinés à la main, en vrai, sans aucun fichier.
// Tout est dessiné sur une toile, dans les coordonnées du parcours (1 unité = 1 pixel, les murs à 130 et 950).
import {borne, hasard, rgbDe} from './physique';

export type C2 = CanvasRenderingContext2D;
export type Monde = {
	clair: boolean;                    // un décor clair : les textes sont foncés
	mur: string; bord: string; reflet: string; rayures?: string; lueur?: string;   // les barres : le corps, le contour, le trait de lumière
	pic: [string, string]; plot: string; accent: string; danger: string; trainee: number;
	fond: string; dehors: string;      // la couleur du couloir et celle du dehors (sous les dessins)
	couloir: (c: C2) => void; cotes: (c: C2) => void;   // une tuile de 1080 x 1440, répétée le long du parcours
	grains: string; grain: string;
};
export const H_TUILE = 1440;
const TAU = Math.PI * 2;
const mele = (a: string, b: string, k: number) => { const x = rgbDe(a), y = rgbDe(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; };
export const voile = (h: string, o: number) => `rgba(${rgbDe(h).join(',')},${o})`;
export {mele};
/** une forme répétée dans la tuile, dessinée deux fois quand elle passe le bord (la répétition ne se voit pas) */
const semer = (c: C2, n: number, graine: number, un: (x: number, y: number, h: (k: number) => number) => void, x0 = 0, x1 = 1080) => {
	for (let i = 0; i < n; i++) { const h = (k: number) => hasard(graine + i * 17 + k * 131), x = x0 + h(1) * (x1 - x0), y = h(2) * H_TUILE; for (const d of [-H_TUILE, 0, H_TUILE]) if (y + d > -260 && y + d < H_TUILE + 260) { c.save(); un(x, y + d, h); c.restore(); } }
};
const trait = (c: C2, P: number[], l: number, col: string) => { c.strokeStyle = col; c.lineWidth = l; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < P.length; i += 2) i ? c.lineTo(P[i], P[i + 1]) : c.moveTo(P[i], P[i + 1]); c.stroke(); };
const etoile = (c: C2, x: number, y: number, r: number, n = 5, creux = 0.45, a0 = -Math.PI / 2) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const R = i % 2 ? r * creux : r, a = a0 + (i * Math.PI) / n; c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.closePath(); };
const feuille = (c: C2, x: number, y: number, r: number, a: number, col: string, nervure: string) => {
	c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(r * 0.34, -r * 0.2, r * 0.3, -r * 0.8, 0, -r); c.bezierCurveTo(-r * 0.3, -r * 0.8, -r * 0.34, -r * 0.2, 0, 0); c.fill();
	c.strokeStyle = nervure; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 0.92); for (let k = 1; k < 5; k++) { const yy = -r * k * 0.19; c.moveTo(0, yy); c.lineTo(r * 0.17, yy - r * 0.11); c.moveTo(0, yy); c.lineTo(-r * 0.17, yy - r * 0.11); } c.stroke();
};

export const MONDES: Record<string, Monde> = {
	/* un cahier ouvert sur un tapis de découpe */
	cahier: {clair: true, mur: '#3757d8', bord: '#1c2f8a', reflet: 'rgba(255,255,255,.5)', pic: ['#ff5a5f', '#c81e3a'], plot: '#3757d8', accent: '#e5383b', danger: '#e5383b', trainee: 0.42, fond: '#fbf9f1', dehors: '#1f6b57', grains: 'carres', grain: '#e5383b',
		couloir: (c) => {
			for (let y = 0; y < H_TUILE; y += 48) trait(c, [0, y + 24, 1080, y + 24], 2.5, '#c4d8f0'); trait(c, [214, 0, 214, H_TUILE], 3, 'rgba(229,56,59,.5)');
			const g = 'rgba(55,87,216,.2)';
			semer(c, 9, 40, (x, y, h) => { c.translate(x, y); c.rotate((h(3) - 0.5) * 0.9); const s = 26 + h(4) * 22, k = Math.floor(h(5) * 5); c.strokeStyle = g; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
				if (k === 0) { etoile(c, 0, 0, s); c.stroke(); } else if (k === 1) { c.beginPath(); for (let a = 0; a < 15; a += 0.25) c.lineTo(Math.cos(a) * a * s * 0.07, Math.sin(a) * a * s * 0.07); c.stroke(); }
				else if (k === 2) { c.beginPath(); c.arc(0, 0, s, 0, TAU); c.moveTo(-s * 0.35, -s * 0.2); c.lineTo(-s * 0.35, -s * 0.05); c.moveTo(s * 0.35, -s * 0.2); c.lineTo(s * 0.35, -s * 0.05); c.moveTo(s * 0.5, s * 0.25); c.arc(0, s * 0.1, s * 0.52, 0.3, Math.PI - 0.3); c.stroke(); }
				else if (k === 3) { c.beginPath(); c.moveTo(-s, s * 0.5); c.lineTo(0, -s * 0.9); c.lineTo(s, s * 0.5); c.closePath(); c.stroke(); } else { c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.lineTo(s * 0.5, -s * 0.5); c.moveTo(s, 0); c.lineTo(s * 0.5, s * 0.5); c.stroke(); } }, 250, 900); },
		cotes: (c) => { for (let k = 0; k <= 1080; k += 36) trait(c, [k, 0, k, H_TUILE], k % 180 ? 1.2 : 3, 'rgba(214,255,240,.2)'); for (let k = 0; k < H_TUILE; k += 36) trait(c, [0, k, 1080, k], k % 180 ? 1.2 : 3, 'rgba(214,255,240,.2)'); }},
	/* une ville la nuit : grille et néons */
	neon: {clair: false, mur: '#24e3ff', bord: '#0a5d86', reflet: 'rgba(255,255,255,.85)', lueur: '#24e3ff', pic: ['#ff5be0', '#a3128f'], plot: '#ffe14a', accent: '#ff3fd8', danger: '#ff3d6e', trainee: 0.75, fond: '#0d0a26', dehors: '#05030f', grains: 'etincelles', grain: '#ff8bf0',
		couloir: (c) => { for (let x = 130; x <= 950; x += 82) trait(c, [x, 0, x, H_TUILE], 2, 'rgba(150,90,255,.3)'); for (let y = 0; y < H_TUILE; y += 80) trait(c, [0, y + 40, 1080, y + 40], 2, 'rgba(150,90,255,.3)');
			semer(c, 8, 71, (x, y, h) => { const g = c.createRadialGradient(x, y, 0, x, y, 210); g.addColorStop(0, h(3) > 0.5 ? 'rgba(255,63,216,.2)' : 'rgba(36,227,255,.17)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 210, y - 210, 420, 420); }); },
		cotes: (c) => semer(c, 70, 72, (x, y, h) => { c.fillStyle = h(3) > 0.6 ? 'rgba(255,63,216,.55)' : h(3) > 0.3 ? 'rgba(36,227,255,.5)' : 'rgba(255,225,74,.5)'; c.fillRect(x, y, 5 + h(4) * 6, 24 + h(5) * 90); })},
	/* un glacier */
	glace: {clair: true, mur: '#f4fcff', bord: '#1f74a8', reflet: 'rgba(255,255,255,1)', pic: ['#e8faff', '#5fb7e6'], plot: '#4c9fcb', accent: '#0a6fb0', danger: '#e0325a', trainee: 0.5, fond: '#cfeeff', dehors: '#0f4470', grains: 'neige', grain: '#ffffff',
		couloir: (c) => {
			semer(c, 14, 91, (x, y, h) => { const r = 110 + h(3) * 170; c.fillStyle = h(4) > 0.5 ? 'rgba(255,255,255,.42)' : 'rgba(110,190,232,.24)'; c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + h(5 + k) * 0.7, R = r * (0.55 + 0.45 * h(12 + k)); c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.closePath(); c.fill(); });
			semer(c, 12, 92, (x, y, h) => { c.translate(x, y); c.rotate(h(3)); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 4; const r = 20 + h(4) * 22; for (let k = 0; k < 6; k++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(0, -r * 0.6); c.lineTo(r * 0.25, -r * 0.85); c.moveTo(0, -r * 0.6); c.lineTo(-r * 0.25, -r * 0.85); c.stroke(); } }); },
		cotes: (c) => semer(c, 26, 93, (x, y, h) => { const l = 70 + h(3) * 90, H = 150 + h(4) * 220; c.fillStyle = h(5) > 0.5 ? 'rgba(76,159,203,.45)' : 'rgba(160,216,244,.28)'; c.beginPath(); c.moveTo(x - l / 2, y - H / 2); c.lineTo(x + l / 2, y - H / 2 + 30); c.lineTo(x + (h(6) - 0.5) * 40, y + H / 2); c.closePath(); c.fill(); })},
	/* l'intérieur d'un volcan */
	lave: {clair: false, mur: '#ffb14a', bord: '#7a1f05', reflet: 'rgba(255,248,205,.95)', lueur: '#ff5a14', pic: ['#ff7a2e', '#8f1206'], plot: '#ffd23f', accent: '#ffb01f', danger: '#ff3d1f', trainee: 0.7, fond: '#2b1614', dehors: '#c22f07', grains: 'braises', grain: '#ffb347',
		couloir: (c) => {
			semer(c, 26, 111, (x, y, h) => { const r = 70 + h(3) * 130; c.fillStyle = h(4) > 0.5 ? 'rgba(92,48,40,.55)' : 'rgba(16,7,7,.5)'; c.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU, R = r * (0.6 + 0.4 * h(9 + k)); c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.closePath(); c.fill(); });
			semer(c, 11, 112, (x, y, h) => { const P = [x, y]; let X = x, Y = y; for (let k = 0; k < 6; k++) { X += (h(4 + k) - 0.5) * 130; Y += 24 + h(14 + k) * 34; P.push(X, Y); } trait(c, P, 16, 'rgba(255,90,20,.2)'); trait(c, P, 6, 'rgba(255,120,30,.8)'); trait(c, P, 2.5, '#ffe07a'); }); },
		cotes: (c) => semer(c, 34, 113, (x, y, h) => { const r = 40 + h(3) * 90, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, h(4) > 0.45 ? 'rgba(255,214,74,.85)' : 'rgba(255,120,20,.8)'); g.addColorStop(1, 'rgba(255,90,10,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 0.7, r * 1.5, 0, 0, TAU); c.fill(); })},
	/* une jungle, des bambous */
	jungle: {clair: false, mur: '#b9cf58', bord: '#4e6419', reflet: 'rgba(255,255,220,.65)', rayures: 'rgba(78,100,25,.55)', pic: ['#e2703a', '#8c2f16'], plot: '#f2c14e', accent: '#ffd23f', danger: '#ff5a3c', trainee: 0.6, fond: '#17523c', dehors: '#0a2a20', grains: 'lucioles', grain: '#f7ffb0',
		couloir: (c) => { semer(c, 22, 131, (x, y, h) => feuille(c, x, y, 150 + h(3) * 150, h(4) * TAU, h(5) > 0.5 ? 'rgba(38,116,82,.62)' : 'rgba(12,64,46,.6)', 'rgba(140,210,140,.16)')); semer(c, 9, 132, (x, y, h) => { c.translate(x, y); for (let k = 0; k < 5; k++) { c.rotate(TAU / 5); c.fillStyle = h(3) > 0.5 ? 'rgba(255,120,150,.6)' : 'rgba(255,210,90,.6)'; c.beginPath(); c.ellipse(0, -15, 9, 15, 0, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,245,200,.85)'; c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill(); }); },
		cotes: (c) => semer(c, 46, 133, (x, y, h) => feuille(c, x, y, 130 + h(3) * 130, h(4) * TAU, h(5) > 0.6 ? '#1f7a4d' : h(5) > 0.3 ? '#12573a' : '#0c4530', 'rgba(170,230,150,.24)'))},
	/* une usine de bonbons */
	bonbon: {clair: true, mur: '#ffffff', bord: '#d12f63', reflet: 'rgba(255,255,255,.9)', rayures: '#ff4f83', pic: ['#8df0cf', '#1fae86'], plot: '#a06bff', accent: '#e0307a', danger: '#e0307a', trainee: 0.5, fond: '#ffe6f1', dehors: '#ff7fb4', grains: 'papiers', grain: '#a06bff',
		couloir: (c) => { c.save(); c.globalAlpha = 0.55; for (let k = -1440; k < 1440 + 1080; k += 144) { c.fillStyle = '#ffd3e6'; c.beginPath(); c.moveTo(0, k); c.lineTo(1080, k - 720); c.lineTo(1080, k - 648); c.lineTo(0, k + 72); c.fill(); } c.restore();
			semer(c, 60, 151, (x, y, h) => { c.translate(x, y); c.rotate(h(3) * TAU); c.fillStyle = ['#ff7fb4', '#7fd8ff', '#ffd45e', '#a06bff', '#7be0b8'][Math.floor(h(4) * 5)]; c.globalAlpha = 0.6; c.beginPath(); c.roundRect(-13, -4.5, 26, 9, 5); c.fill(); }); },
		cotes: (c) => semer(c, 30, 152, (x, y, h) => { const r = 26 + h(3) * 34; c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = ['#ff4f83', '#a06bff', '#38b6e8', '#ffb52e'][Math.floor(h(4) * 4)]; c.lineWidth = 8; c.beginPath(); for (let a = 0; a < 11; a += 0.2) c.lineTo(x + Math.cos(a) * a * r * 0.075, y + Math.sin(a) * a * r * 0.075); c.stroke(); })},
	/* l'espace */
	espace: {clair: false, mur: '#c3cbe0', bord: '#3b4468', reflet: 'rgba(255,255,255,.9)', pic: ['#d6a4ff', '#6a2fd0'], plot: '#6fe3ff', accent: '#ffd23f', danger: '#ff4d6d', trainee: 0.7, fond: '#101437', dehors: '#05071a', grains: 'etoiles', grain: '#ffffff',
		couloir: (c) => { semer(c, 7, 171, (x, y, h) => { const r = 250 + h(3) * 160, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, h(4) > 0.5 ? 'rgba(120,70,220,.34)' : 'rgba(30,130,200,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); });
			semer(c, 150, 172, (x, y, h) => { c.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * h(3)})`; c.beginPath(); c.arc(x, y, 1.2 + h(4) * 2.6, 0, TAU); c.fill(); });
			semer(c, 3, 173, (x, y, h) => { const r = 44 + h(3) * 46, t = ['#ff9d5c', '#5cc8ff', '#ff7fb4'][Math.floor(h(4) * 3)]; c.globalAlpha = 0.75; const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, t); g.addColorStop(1, mele(t, '#101437', 0.72)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); if (h(5) > 0.35) { c.strokeStyle = voile(t, 0.6); c.lineWidth = 8; c.beginPath(); c.ellipse(x, y, r * 1.75, r * 0.42, -0.35, -0.35, Math.PI + 0.35); c.stroke(); } }, 250, 830); },
		cotes: (c) => semer(c, 90, 174, (x, y, h) => { c.fillStyle = `rgba(255,255,255,${0.2 + 0.7 * h(3)})`; c.beginPath(); c.arc(x, y, 1 + h(4) * 3, 0, TAU); c.fill(); })},
	/* un chantier */
	chantier: {clair: true, mur: '#ffc71f', bord: '#2a2620', reflet: 'rgba(255,255,255,.5)', rayures: '#2a2620', pic: ['#ff8a3c', '#d1470b'], plot: '#7b7f87', accent: '#d1470b', danger: '#d1201f', trainee: 0.45, fond: '#dedad0', dehors: '#3c3f46', grains: 'poussiere', grain: '#ffffff',
		couloir: (c) => { for (let y = 0; y < H_TUILE; y += 360) for (let x = 130; x < 950; x += 410) { trait(c, [x, y, x + 410, y], 4, 'rgba(110,104,92,.34)'); trait(c, [x, y, x, y + 360], 4, 'rgba(110,104,92,.34)'); for (const [a, b] of [[34, 34], [376, 34], [34, 326], [376, 326]]) { c.fillStyle = 'rgba(110,104,92,.36)'; c.beginPath(); c.arc(x + a, y + b, 9, 0, TAU); c.fill(); } }
			semer(c, 120, 191, (x, y, h) => { c.fillStyle = h(3) > 0.5 ? 'rgba(255,255,255,.4)' : 'rgba(90,84,74,.22)'; c.beginPath(); c.arc(x, y, 1.5 + h(4) * 4, 0, TAU); c.fill(); }); },
		cotes: (c) => { for (let y = 0; y < H_TUILE; y += 240) { trait(c, [0, y + 20, 1080, y + 20], 15, 'rgba(255,199,31,.34)'); trait(c, [0, y + 20, 130, y + 260], 9, 'rgba(255,199,31,.2)'); trait(c, [950, y + 20, 1080, y + 260], 9, 'rgba(255,199,31,.2)'); } trait(c, [42, 0, 42, H_TUILE], 13, 'rgba(255,199,31,.26)'); trait(c, [1038, 0, 1038, H_TUILE], 13, 'rgba(255,199,31,.26)'); }},
};

const tuiles: Record<string, HTMLCanvasElement> = {};
function tuile(nom: string, m: Monde, cotes: boolean): HTMLCanvasElement {
	const k = nom + (cotes ? '-cotes' : ''); if (tuiles[k]) return tuiles[k];
	const cv = document.createElement('canvas'); cv.width = 1080; cv.height = H_TUILE; const c = cv.getContext('2d')!; c.fillStyle = cotes ? m.dehors : m.fond; c.fillRect(0, 0, 1080, H_TUILE); (cotes ? m.cotes : m.couloir)(c); return (tuiles[k] = cv);
}
/** le dehors (il défile un peu moins vite : on sent la profondeur), puis le couloir entre les deux murs */
export function fondDuMonde(c: C2, nom: string, m: Monde, haut: number, bas: number, bout: number, G: number, D: number) {
	const A = tuile(nom, m, true), B = tuile(nom, m, false), y0 = haut * 0.72;
	for (let y = haut - (((haut - y0) % H_TUILE) + H_TUILE) % H_TUILE; y < bas; y += H_TUILE) c.drawImage(A, -160, y, 1400, H_TUILE + 1);
	c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 46; c.fillStyle = m.fond; c.fillRect(G, Math.max(haut - 80, -1400), D - G, Math.min(bas + 80, bout) - Math.max(haut - 80, -1400)); c.restore();
	c.save(); c.beginPath(); c.rect(G, haut - 60, D - G, Math.min(bas + 60, bout) - haut + 60); c.clip(); for (let y = Math.floor(haut / H_TUILE) * H_TUILE; y < bas; y += H_TUILE) c.drawImage(B, 0, y, 1080, H_TUILE + 1);
	// l'ombre des murs sur le couloir
	for (const [x, s] of [[G, 1], [D, -1]]) { const g = c.createLinearGradient(x, 0, x + 90 * s, 0); g.addColorStop(0, 'rgba(0,0,0,.24)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(Math.min(x, x + 90 * s), haut - 60, 90, bas - haut + 120); }
	c.restore();
}

/** une barre à bouts ronds : son ombre, son contour, son corps, ses rayures, son trait de lumière */
export function barre(c: C2, m: Monde, x1: number, y1: number, x2: number, y2: number, r: number, corps = m.mur, bord = m.bord) {
	const L = Math.hypot(x2 - x1, y2 - y1), l = (a: number, b: number) => { c.beginPath(); c.moveTo(x1 + a, y1 + b); c.lineTo(x2 + a, y2 + b); c.stroke(); };
	c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,.24)'; c.lineWidth = 2 * r; l(7, 12);
	if (m.lueur) { c.strokeStyle = voile(m.lueur, 0.13); c.lineWidth = 2 * r + 34; l(0, 0); c.strokeStyle = voile(m.lueur, 0.24); c.lineWidth = 2 * r + 14; l(0, 0); }
	c.strokeStyle = bord; c.lineWidth = 2 * r + 2; l(0, 0); c.strokeStyle = corps; c.lineWidth = Math.max(3, 2 * r - 6); l(0, 0);
	if (m.rayures && corps === m.mur && L > 40) { c.save(); c.lineCap = 'butt'; c.strokeStyle = m.rayures; c.setLineDash([24, 26]); l(0, 0); c.restore(); }
	if (L > 24) { const nx = ((y2 - y1) / L) * r * 0.42, ny = (-(x2 - x1) / L) * r * 0.42, s = nx > 0 || (nx === 0 && ny > 0) ? -1 : 1; c.strokeStyle = m.reflet; c.lineWidth = Math.max(2, r * 0.26); l(nx * s, ny * s); }
}
/** des pointes qui sortent du mur */
export function pic(c: C2, m: Monde, x: number, y: number, l: number, h: number) {
	c.lineJoin = 'round'; c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.moveTo(x, y - h + 12); c.lineTo(x + l + 8 * Math.sign(l), y + 13); c.lineTo(x, y + h + 14); c.fill();
	if (m.lueur) { c.strokeStyle = voile(m.pic[0], 0.25); c.lineWidth = 26; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + l, y); c.lineTo(x, y + h); c.stroke(); }
	const g = c.createLinearGradient(x, 0, x + l, 0); g.addColorStop(0, m.pic[1]); g.addColorStop(1, m.pic[0]);
	c.fillStyle = g; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + l, y); c.lineTo(x, y + h); c.closePath(); c.fill();
	c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.lineTo(x, y + h); c.closePath(); c.fill();
	c.strokeStyle = mele(m.pic[1], '#000000', 0.42); c.lineWidth = 12; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + l, y); c.lineTo(x, y + h); c.stroke();
	c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + l * 0.16, y - h * 0.72); c.lineTo(x + l * 0.82, y - h * 0.1); c.stroke();
}
export function rond(c: C2, m: Monde, x: number, y: number, r: number, sorte: string, t: number, choc: number) {
	const k = 1 + 0.24 * Math.exp(-choc / 0.09) * Math.cos(choc * 34), R = r * k;
	c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x + 7, y + 12, R * 1.04, 0, TAU); c.fill();
	if (sorte === 'mine') {
		c.save(); c.translate(x, y); c.rotate(t * 0.7 + x); c.fillStyle = m.pic[1]; c.strokeStyle = mele(m.pic[1], '#000000', 0.45); c.lineWidth = 6; c.lineJoin = 'round'; etoile(c, 0, 0, R * 1.34, 9, 0.72); c.fill(); c.stroke();
		c.restore(); const g = c.createRadialGradient(x - R * 0.35, y - R * 0.4, 2, x, y, R * 0.92); g.addColorStop(0, m.pic[0]); g.addColorStop(1, m.pic[1]); c.fillStyle = g; c.beginPath(); c.arc(x, y, R * 0.86, 0, TAU); c.fill();
		c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - R * 0.34, y - R * 0.4, R * 0.2, R * 0.12, -0.7, 0, TAU); c.fill(); return;
	}
	if (sorte === 'champignon') {
		const vif = Math.exp(-choc / 0.22); if (vif > 0.05) { c.strokeStyle = voile(m.accent, vif * 0.8); c.lineWidth = 10 * vif; c.beginPath(); c.arc(x, y, R + 60 * (1 - vif), 0, TAU); c.stroke(); }
		c.fillStyle = m.bord; c.beginPath(); c.arc(x, y, R + 5, 0, TAU); c.fill(); c.fillStyle = mele(m.accent, '#ffffff', vif * 0.7); c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, R * 0.68, 0, TAU); c.fill();
		c.fillStyle = m.accent; etoile(c, x, y, R * 0.48, 5, 0.45, -Math.PI / 2 + Math.sin(t * 2 + x) * 0.2); c.fill(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, R * 0.86, -2.6, -1.3); c.stroke(); return;
	}
	if (m.lueur) { c.fillStyle = voile(m.plot, 0.2); c.beginPath(); c.arc(x, y, R + 15, 0, TAU); c.fill(); }
	c.fillStyle = mele(m.plot, '#000000', 0.45); c.beginPath(); c.arc(x, y, R + 3, 0, TAU); c.fill(); const g = c.createRadialGradient(x - R * 0.4, y - R * 0.45, 1, x, y, R); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, m.plot); g.addColorStop(1, mele(m.plot, '#000000', 0.25)); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
}
/** le plancher qui casse : il rougit, se fissure, compte ce qu'il lui reste, puis vole en éclats */
export function plancher(c: C2, m: Monde, p: any, t: number, coups: number[], casse: number | null, police: string) {
	const {x1, x2, y} = p, L = x2 - x1, H = 50, h0 = y - 13;
	if (casse !== null && t >= casse) {
		const d = t - casse; if (d > 1.5) return;
		for (let i = 0; i < 16; i++) { const h = (k: number) => hasard(i * 7 + k * 31 + y), l = L / 8, X = x1 + (i % 8) * l + l / 2, Y = h0 + (i < 8 ? 12 : 37), vx = (h(1) - 0.5) * 520, vy = -240 - h(2) * 420;
			c.save(); c.globalAlpha = borne(1.4 - d); c.translate(X + vx * d, Y + vy * d + 1150 * d * d); c.rotate((h(3) - 0.5) * 13 * d); c.fillStyle = i % 2 ? m.danger : mele(m.danger, '#000000', 0.28); c.beginPath(); c.moveTo(-l / 2, -13); c.lineTo(l * 0.42, -11); c.lineTo(l / 2, 12); c.lineTo(-l * 0.3, 14); c.closePath(); c.fill(); c.restore(); }
		if (d < 0.4) { c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - d / 0.4)})`; c.lineWidth = 16 * (1 - d / 0.4) + 1; c.beginPath(); c.ellipse((x1 + x2) / 2, y, 60 + d * 1300, 30 + d * 420, 0, 0, TAU); c.stroke(); }
		return;
	}
	let n = 0; while (n < coups.length && coups[n] <= t) n++; const reste = p.coups - n, k = n / p.coups, dt = n ? t - coups[n - 1] : 9, creux = 13 * Math.exp(-dt / 0.07) * Math.cos(dt * 40), tremble = k > 0.6 ? Math.sin(t * 70) * 2.4 * (k - 0.6) : 0;
	const col = mele(m.accent, m.danger, borne(k * 1.3)); c.save(); c.translate(tremble, creux);
	c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.roundRect(x1 + 6, h0 + 14, L, H, 12); c.fill(); c.fillStyle = 'rgba(20,14,20,.92)'; c.beginPath(); c.roundRect(x1 - 3, h0 - 3, L + 6, H + 6, 14); c.fill();
	c.fillStyle = col; c.beginPath(); c.roundRect(x1 + 3, h0 + 3, L - 6, H - 6, 9); c.fill(); c.fillStyle = 'rgba(255,255,255,.34)'; c.fillRect(x1 + 14, h0 + 7, L - 28, 7);
	c.strokeStyle = 'rgba(20,10,14,.8)'; c.lineWidth = 4; c.lineCap = 'round'; for (let i = 0; i < Math.round(k * 13); i++) { let X = x1 + 26 + hasard(i * 3 + y) * (L - 52), Y = h0 + 3; c.beginPath(); c.moveTo(X, Y); for (let j = 0; j < 4; j++) { X += (hasard(i * 9 + j) - 0.5) * 38; Y += H / 4.3; c.lineTo(X, Y); } c.stroke(); }
	// ce qu'il lui reste, sur une pancarte accrochée dessous
	const cx = (x1 + x2) / 2, s = 1 + 0.34 * Math.exp(-dt / 0.1), R = 58; c.translate(cx, h0 + H + 50); c.scale(s, s); c.fillStyle = 'rgba(20,14,20,.95)'; c.beginPath(); c.arc(0, 0, R + 6, 0, TAU); c.fill(); c.fillStyle = reste <= 5 ? m.danger : '#ffffff'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
	c.fillStyle = reste <= 5 ? '#ffffff' : '#17131c'; c.font = `900 76px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.max(0, reste)), 0, 5); c.restore();
}
/** une porte coulissante rayée */
export function trappe(c: C2, m: Monde, bord: number, s: number, L: number, y: number) {
	const x = s > 0 ? bord : bord - L, H = 26; if (L < 3) return;
	c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.roundRect(x + 6, y - 1, L, H, 13); c.fill(); c.fillStyle = '#17131c'; c.beginPath(); c.roundRect(x - 2, y - 15, L + 4, 30, 15); c.fill();
	c.save(); c.beginPath(); c.roundRect(x + 2, y - 11, Math.max(2, L - 4), 22, 11); c.clip(); c.fillStyle = m.accent; c.fillRect(x, y - 13, L, 26); c.fillStyle = 'rgba(255,255,255,.85)'; const d = s > 0 ? L % 44 : -(L % 44); for (let X = x - 88 + d; X < x + L + 60; X += 44) { c.beginPath(); c.moveTo(X, y + 13); c.lineTo(X + 20, y + 13); c.lineTo(X + 42, y - 13); c.lineTo(X + 22, y - 13); c.fill(); } c.restore();
}
/** un couloir qui accélère : des flèches qui filent vers le bas */
export function turbo(c: C2, m: Monde, p: any, t: number) {
	const {x1, x2, y1, y2} = p, g = c.createLinearGradient(0, y1, 0, y2); g.addColorStop(0, voile('#28c8ff', 0.08)); g.addColorStop(1, voile('#28c8ff', 0.42)); c.fillStyle = g; c.fillRect(x1, y1, x2 - x1, y2 - y1);
	c.save(); c.beginPath(); c.rect(x1, y1, x2 - x1, y2 - y1); c.clip(); const cx = (x1 + x2) / 2, l = (x2 - x1) * 0.3; c.lineJoin = 'round'; c.lineCap = 'round';
	for (let k = -1; k < 6; k++) { const y = y1 + k * 92 + ((t * 420) % 92), o = borne((y - y1) / 120) * 0.95; c.strokeStyle = `rgba(${m.clair ? '14,132,201' : '150,236,255'},${o})`; c.lineWidth = 19; c.beginPath(); c.moveTo(cx - l, y); c.lineTo(cx, y + 48); c.lineTo(cx + l, y); c.stroke(); } c.restore();
}
export const TEINTES = ['#22c7ff', '#ff9d2e', '#c06bff'];
export function portail(c: C2, x: number, y: number, r: number, teinte: number, t: number, pulse: number, sortie: boolean) {
	const col = TEINTES[teinte % 3], R = r * (sortie ? 0.72 : 1) * (1 + 0.35 * pulse) + Math.sin(t * 4 + x) * 3; const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, sortie ? voile('#ffffff', 0.9) : '#0c0820'); g.addColorStop(0.55, voile(col, 0.75)); g.addColorStop(1, voile(col, 0.1)); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
	c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.strokeStyle = k % 2 ? '#ffffff' : col; c.lineWidth = 9 - k * 2; const a = (sortie ? -1 : 1) * t * (3.4 + k) + k * 2.1; c.beginPath(); c.arc(x, y, R * (0.95 - k * 0.24), a, a + 3.6); c.stroke(); }
	if (pulse > 0.02) { c.strokeStyle = voile(col, pulse); c.lineWidth = 12 * pulse; c.beginPath(); c.arc(x, y, R + 90 * (1 - pulse), 0, TAU); c.stroke(); }
}
export function damier(c: C2, x: number, y: number, l: number, h: number, pas: number, a = '#ffffff', b = '#17131c') {
	for (let i = 0; i * pas < l; i++) for (let j = 0; j * pas < h; j++) { c.fillStyle = (i + j) % 2 ? a : b; c.fillRect(x + i * pas, y + j * pas, Math.min(pas, l - i * pas) + 0.5, Math.min(pas, h - j * pas) + 0.5); }
}
