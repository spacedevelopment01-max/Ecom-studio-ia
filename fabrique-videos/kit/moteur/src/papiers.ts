// Ce qui se pose sur un tableau : du vrai papier (ses bords, son grain, son ombre qui se décolle), des punaises, du fil, du ruban, l'encre d'un
// tampon, le trait d'un feutre. Tout est peint sur une toile avec le pinceau ordinaire du navigateur : aucun filtre refait à chaque image.
// Les repères sont ceux de la pièce : (0, 0) = son milieu, à plat, à sa taille à l'écran. L'ombre part vers le bas et la droite, comme celle du sculpteur.
import {staticFile} from 'remotion';
import {colorer, toileDe} from './relief';
import {imagePrete} from './pate';
import {PIECES} from './pieces';

export type Pinceau = CanvasRenderingContext2D;
export type Point = [number, number];
export const auHasard = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** la même graine pour le même mot : un papier garde ses bords d'une image à l'autre */
export const graineDe = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 99991; return h; };

// ---------- les images de la réserve dont les papiers ont besoin ----------
export const PAPIERS = {note: 'objets/piece-pap_note.webp', vieux: 'objets/piece-pap_vieux.webp', carton: 'objets/piece-pap_carton.webp', photo: 'objets/piece-pap_photo.webp'};
export type NomPapier = keyof typeof PAPIERS;
/** les outils et les punaises (enquete.py), rangés dans la réserve : leur image, ce qui prend une couleur (-r), leur ombre (-o) */
export type NomOutil = 'punaise' | 'epingle' | 'tampon' | 'feutre' | 'loupe' | 'cles' | 'enveloppe' | 'ruban';
export const adressesOutil = (n: NomOutil) => ['', '-o', '-r'].map((x) => staticFile(`objets/ast-dos_${n}${x}.webp`));
export const adressePapier = (n: NomPapier) => staticFile(PAPIERS[n]);

// ---------- une toile peinte une seule fois ----------
const FAITES = new Map<string, HTMLCanvasElement>();
/** la toile de cette clé : peinte la première fois, reprise telle quelle ensuite (les 90 dernières sont gardées) */
export const uneToile = (cle: string, l: number, h: number, peindre: (g: Pinceau) => void): HTMLCanvasElement => {
	const deja = FAITES.get(cle); if (deja) { FAITES.delete(cle); FAITES.set(cle, deja); return deja; }
	const c = toileDe(l, h), g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; peindre(g); FAITES.set(cle, c);
	if (FAITES.size > 90) { const v = FAITES.keys().next().value as string; FAITES.delete(v); } return c;
};

// ---------- le papier ----------
export type Bord = {l: number; h: number; graine: number; dechire?: ('haut' | 'bas' | 'gauche' | 'droite')[]; coins?: number};
/** le contour d'une feuille : des bords coupés presque droits, ou déchirés */
export const contour = ({l, h, graine, dechire = [], coins = 0}: Bord): Path2D => {
	const p = new Path2D(), x0 = -l / 2, y0 = -h / 2; let n = graine;
	const cote = (ax: number, ay: number, bx: number, by: number, nom: 'haut' | 'bas' | 'gauche' | 'droite') => {
		const long = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / long, ny = (bx - ax) / long, d = dechire.includes(nom), pas = d ? 9 : 120, k = Math.max(2, Math.round(long / pas)); let v = 0;
		for (let i = 1; i < k; i++) { v = d ? v * 0.55 + (auHasard(n++) - 0.5) * 9 : (auHasard(n++) - 0.5) * 1.3; const q = i / k + (d ? (auHasard(n++) - 0.5) * 0.5 / k : 0); p.lineTo(ax + (bx - ax) * q + nx * v, ay + (by - ay) * q + ny * v); }
	};
	const c = coins; p.moveTo(x0 + c, y0); cote(x0 + c, y0, x0 + l - c, y0, 'haut'); if (c) p.quadraticCurveTo(x0 + l, y0, x0 + l, y0 + c); else p.lineTo(x0 + l, y0);
	cote(x0 + l, y0 + c, x0 + l, y0 + h - c, 'droite'); if (c) p.quadraticCurveTo(x0 + l, y0 + h, x0 + l - c, y0 + h); else p.lineTo(x0 + l, y0 + h);
	cote(x0 + l - c, y0 + h, x0 + c, y0 + h, 'bas'); if (c) p.quadraticCurveTo(x0, y0 + h, x0, y0 + h - c); else p.lineTo(x0, y0 + h);
	cote(x0, y0 + h - c, x0, y0 + c, 'gauche'); if (c) p.quadraticCurveTo(x0, y0, x0 + c, y0); p.closePath(); return p;
};
/** la feuille elle-même : sa matière, sa tranche claire en haut et sombre en bas, la fibre blanche d'un bord déchiré */
export const feuille = (g: Pinceau, b: Bord, papier: NomPapier = 'note', teinte?: string) => {
	const c = contour(b), im = imagePrete(adressePapier(papier)), {l, h, graine} = b; g.save(); g.fillStyle = '#efe4c8'; g.fill(c); g.clip(c);
	if (im) { const e = Math.max(1, (l + 40) / im.naturalWidth, (h + 40) / im.naturalHeight), jeu = Math.max(0, Math.min(im.naturalWidth * e - l, im.naturalHeight * e - h)) * auHasard(graine); g.drawImage(im, -l / 2 - jeu * 0.6, -h / 2 - jeu * 0.4, im.naturalWidth * e, im.naturalHeight * e); }
	if (teinte) { g.globalCompositeOperation = 'multiply'; g.fillStyle = teinte; g.fillRect(-l / 2 - 9, -h / 2 - 9, l + 18, h + 18); g.globalCompositeOperation = 'source-over'; }
	if (b.dechire?.length) { g.lineWidth = 9; g.strokeStyle = 'rgba(255,252,242,.75)'; g.stroke(c); }
	// la feuille n'est pas plate : elle s'éclaire en haut à gauche, elle s'assombrit à peine en bas
	const q = g.createLinearGradient(-l / 2, -h / 2, l * 0.16, h / 2); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(0.45, 'rgba(255,255,255,0)'); q.addColorStop(0.75, 'rgba(70,40,16,0)'); q.addColorStop(1, 'rgba(70,40,16,.10)'); g.fillStyle = q; g.fillRect(-l / 2 - 9, -h / 2 - 9, l + 18, h + 18);
	g.lineWidth = 2.6; g.translate(1.1, 1.3); g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke(c); g.translate(-2.2, -2.6); g.strokeStyle = 'rgba(74,44,18,.34)'; g.stroke(c); g.restore();
};
/** l'ombre d'une feuille punaisée par le haut : serrée en haut, elle s'écarte vers les coins du bas, qui se soulèvent. Peinte petite, puis agrandie : elle est floue */
export const ombreFeuille = (cle: string, l: number, h: number, souleve = 1): {c: HTMLCanvasElement; x: number; y: number; l: number; h: number} => {
	const m = 60, k = 0.25, L = l + 2 * m, H = h + 2 * m, c = uneToile(`ombre|${cle}|${Math.round(l)}|${Math.round(h)}|${souleve}`, L * k, H * k, (g) => {
		g.setTransform(k, 0, 0, k, (l / 2 + m) * k, (h / 2 + m) * k); const s = souleve;
		for (const [flou, force, dx, dy, bas] of [[2.2, 0.34, 4, 5, 3], [4.6, 0.34, 9 * s, 11 * s, 14 * s]] as const) {
			g.filter = `blur(${flou}px)`; g.fillStyle = `rgba(48,24,8,${force})`; g.beginPath(); g.moveTo(-l / 2 + dx, -h / 2 + dy); g.lineTo(l / 2 + dx, -h / 2 + dy); g.lineTo(l / 2 + dx + bas * 0.8, h / 2 + dy + bas); g.quadraticCurveTo(dx, h / 2 + dy + bas * 0.25, -l / 2 + dx + bas * 0.2, h / 2 + dy + bas); g.closePath(); g.fill();
		}
		g.filter = 'none';
	});
	return {c, x: -l / 2 - m, y: -h / 2 - m, l: L, h: H};
};
/** les plis d'une feuille qui a été pliée : `nx` et `ny` = le nombre de volets */
export const plis = (g: Pinceau, l: number, h: number, nx: number, ny: number, force = 1) => {
	for (let i = 1; i < nx; i++) { const x = -l / 2 + (l * i) / nx, q = g.createLinearGradient(x - 26, 0, x + 26, 0); q.addColorStop(0, 'rgba(70,40,16,0)'); q.addColorStop(0.47, `rgba(70,40,16,${0.17 * force})`); q.addColorStop(0.5, `rgba(255,255,255,${0.62 * force})`); q.addColorStop(0.56, `rgba(255,255,255,${0.16 * force})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - 26, -h / 2, 52, h); }
	for (let i = 1; i < ny; i++) { const y = -h / 2 + (h * i) / ny, q = g.createLinearGradient(0, y - 26, 0, y + 26); q.addColorStop(0, 'rgba(70,40,16,0)'); q.addColorStop(0.47, `rgba(70,40,16,${0.17 * force})`); q.addColorStop(0.5, `rgba(255,255,255,${0.62 * force})`); q.addColorStop(0.56, `rgba(255,255,255,${0.16 * force})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-l / 2, y - 26, l, 52); }
};
/** un morceau de ruban de papier (celui des peintres), à peine transparent, ses bouts coupés à la main */
export const ruban = (g: Pinceau, x: number, y: number, l: number, h: number, angle: number, graine = 1, couleur = '#eadcae') => {
	const p = new Path2D(), n = 7; p.moveTo(-l / 2, -h / 2); p.lineTo(l / 2, -h / 2); for (let i = 1; i <= n; i++) p.lineTo(l / 2 + (i % 2 ? 4 : -2) * (0.6 + auHasard(graine + i)), -h / 2 + (h * i) / n); p.lineTo(-l / 2, h / 2); for (let i = n - 1; i >= 0; i--) p.lineTo(-l / 2 - (i % 2 ? 4 : -2) * (0.6 + auHasard(graine + i + 9)), -h / 2 + (h * i) / n); p.closePath();
	g.save(); g.translate(x, y); g.rotate((angle * Math.PI) / 180); g.save(); g.translate(2.5, 4); g.fillStyle = 'rgba(48,24,8,.22)'; g.fill(p); g.restore(); g.globalAlpha *= 0.86; g.fillStyle = couleur; g.fill(p); g.clip(p);
	for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(120,86,36,.10)'; g.fillRect(-l / 2 - 6 + (l + 12) * auHasard(graine + i * 3), -h / 2, 1.5 + 6 * auHasard(graine + i * 5), h); }
	g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-l / 2 - 6, -h / 2, l + 12, 2); g.fillStyle = 'rgba(90,60,20,.2)'; g.fillRect(-l / 2 - 6, h / 2 - 2, l + 12, 2); g.restore();
};

// ---------- les objets faits en 3D ----------
/** là où l'outil touche vraiment, dans son image : la pointe du feutre, la punaise des clés */
const POINTE: Partial<Record<NomOutil, [number, number]>> = {feutre: [12, 500], cles: [56, 15]};
/** un outil posé en (`x`, `y`) : `e` sa taille (1 = celle qu'il aurait à côté des papiers), `haut` = de combien il est encore en l'air (0 = il touche ; son ombre s'écarte), `teinte` = sa couleur */
export const outil = (g: Pinceau, nom: NomOutil, x: number, y: number, {e = 1, haut = 0, teinte, tourne = 0, force = 1}: {e?: number; haut?: number; teinte?: string; tourne?: number; force?: number} = {}) => {
	const [u, v, w] = adressesOutil(nom).map(imagePrete), f = PIECES[`ast-dos_${nom}`], n = PIECES[`ast-dos_${nom}-o`]; if (!u || !f) return;
	const c = POINTE[nom] || (f.o as [number, number]), dx = c[0] - f.o![0], dy = c[1] - f.o![1];
	const im = teinte && w ? colorer(u, w, teinte) : u, z = e * (1 + haut * 0.0009), a = (tourne * Math.PI) / 180, garde = g.globalAlpha;
	if (v && n && force > 0) { const q = (100 / n.k!) * z; g.save(); g.translate(x + haut * 0.5, y + haut * 0.7); g.rotate(a); g.scale(q, q); g.globalAlpha = garde * force * Math.max(0.3, 1 - haut * 0.0022); g.drawImage(v, -n.o![0] - dx, -n.o![1] - dy, n.l, n.h); g.restore(); }
	const q = (100 / f.k!) * z; g.save(); g.translate(x - haut * 0.16, y - haut * 0.42); g.rotate(a); g.scale(q, q); g.drawImage(im, -c[0], -c[1], f.l, f.h); g.restore();
};
export const PUNAISES = ['#d8231a', '#1f6fc0', '#f2b21c', '#2f9a57', '#f4efe4', '#e4602a'];

// ---------- le fil ----------
/** les points d'un fil tendu entre deux punaises ; `mou` = de combien il pend */
export const courbeFil = ([ax, ay]: Point, [bx, by]: Point, mou = 0.05): Point[] => { const n = 42, d = Math.hypot(bx - ax, by - ay) * mou; return Array.from({length: n + 1}, (_, i) => { const q = i / n; return [ax + (bx - ax) * q, ay + (by - ay) * q + 4 * d * q * (1 - q)] as Point; }); };
/** un vrai fil tordu, avec son ombre ; `k` = jusqu'où il est tiré (0 à 1) */
export const fil = (g: Pinceau, pts: Point[], k = 1, ep = 8, couleur = '#c4211a') => {
	if (k <= 0) return; const lon = [0]; for (let i = 1; i < pts.length; i++) lon.push(lon[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const fin = lon[lon.length - 1] * Math.min(1, k), P: Point[] = [pts[0]];
	for (let i = 1; i < pts.length; i++) { if (lon[i] <= fin) P.push(pts[i]); else { const q = (fin - lon[i - 1]) / (lon[i] - lon[i - 1]); P.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q]); break; } }
	const c = new Path2D(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
	g.save(); g.translate(ep * 0.7, ep * 1.25); for (const [w, a] of [[2.1, 0.10], [1.5, 0.12], [1, 0.2]]) { g.lineWidth = ep * w; g.strokeStyle = `rgba(48,20,6,${a})`; g.stroke(c); } g.restore();
	g.lineWidth = ep; g.strokeStyle = '#6d0f0b'; g.stroke(c); g.lineWidth = ep * 0.76; g.strokeStyle = couleur; g.save(); g.translate(-ep * 0.05, -ep * 0.08); g.stroke(c); g.restore();
	// les brins : de petits traits en biais, tous les trois quarts d'épaisseur
	const t = new Path2D(), pas = ep * 0.95; for (let s = pas * 0.5; s < fin; s += pas) { let i = 1; while (i < lon.length - 1 && lon[i] < s) i++; const q = (s - lon[i - 1]) / Math.max(0.001, lon[i] - lon[i - 1]), x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q, n = Math.max(0.001, lon[i] - lon[i - 1]), dx = (pts[i][0] - pts[i - 1][0]) / n, dy = (pts[i][1] - pts[i - 1][1]) / n; t.moveTo(x - dx * ep * 0.34 - dy * ep * 0.32, y - dy * ep * 0.34 + dx * ep * 0.32); t.lineTo(x + dx * ep * 0.34 + dy * ep * 0.32, y + dy * ep * 0.34 - dx * ep * 0.32); }
	g.lineCap = 'butt'; g.lineWidth = Math.max(0.8, ep * 0.2); g.strokeStyle = 'rgba(255,176,160,.62)'; g.stroke(t); g.restore();
};

// ---------- le feutre ----------
/** des points tous les 7 points d'écran le long d'une courbe */
export const lePas = (pts: Point[], pas = 7): Point[] => { const R: Point[] = [pts[0]]; let reste = pas; for (let i = 1; i < pts.length; i++) { let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i]; let d = Math.hypot(bx - ax, by - ay); while (d >= reste) { const q = reste / d; ax += (bx - ax) * q; ay += (by - ay) * q; R.push([ax, ay]); d -= reste; reste = pas; } reste -= d; } R.push(pts[pts.length - 1]); return R; };
/** un trait de gros feutre, jusqu'à la part `k` ; rend l'endroit où est la pointe */
export const trait = (g: Pinceau, pts: Point[], k: number, couleur: string, ep = 13, graine = 1): Point => {
	const n = Math.max(1, Math.round((pts.length - 1) * Math.max(0, Math.min(1, k)))), ici = pts[Math.min(pts.length - 1, n)]; if (k <= 0) return pts[0]; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = couleur; g.fillStyle = couleur;
	for (let i = 1; i <= n && i < pts.length; i++) { g.lineWidth = ep * (0.9 + 0.16 * Math.sin(i * 0.31 + graine) + 0.1 * auHasard(i + graine)); g.beginPath(); g.moveTo(...pts[i - 1]); g.lineTo(...pts[i]); g.stroke(); }
	for (const q of [0, n]) { const p = pts[Math.min(q, pts.length - 1)]; g.beginPath(); g.arc(p[0], p[1], ep * 0.62, 0, 7); g.fill(); }   // la pointe s'attarde au départ et à l'arrivée
	g.globalAlpha *= 0.2; g.strokeStyle = '#ffffff'; for (const d of [-0.24, 0.1, 0.3]) { g.lineWidth = ep * 0.09; g.beginPath(); for (let i = 1; i < n && i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], w = Math.hypot(bx - ax, by - ay) || 1, x = bx - ((by - ay) / w) * ep * d, y = by + ((bx - ax) / w) * ep * d; if (i === 1 || auHasard(i * 3 + d * 50 + graine) > 0.86) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
	g.restore(); return ici;
};

// ---------- l'encre d'un tampon ----------
export const TITRES_DOS = 'Oswald, Impact, sans-serif', MACHINE = 'SpecialElite, "Courier New", monospace';
/** l'empreinte d'un tampon : un double cadre, des lettres serrées, l'encre qui manque par endroits ; sa toile, au milieu de laquelle est le tampon */
export const empreinte = (texte: string, taille: number, couleur: string): {c: HTMLCanvasElement; l: number; h: number} => {
	const m = uneToile('mesure', 4, 4, () => undefined).getContext('2d')!; m.font = `700 ${taille}px ${TITRES_DOS}`; m.letterSpacing = '4px'; const L = texte.split('\n'), larg = Math.max(...L.map((x) => m.measureText(x).width)), l = Math.round(larg + taille * 0.72 + 20), h = Math.round(taille * (1.02 * L.length + 0.34) + 20);
	const c = uneToile(`encre|${texte}|${taille}|${couleur}`, l + 24, h + 24, (g) => {
		g.translate(l / 2 + 12, h / 2 + 12); g.strokeStyle = couleur; g.fillStyle = couleur; g.lineJoin = 'round'; g.lineWidth = Math.max(6, taille * 0.085); g.strokeRect(-l / 2 + 5, -h / 2 + 5, l - 10, h - 10); g.lineWidth = Math.max(2.5, taille * 0.03); const b = Math.max(17, taille * 0.2); g.strokeRect(-l / 2 + b, -h / 2 + b, l - 2 * b, h - 2 * b);
		g.font = `700 ${taille}px ${TITRES_DOS}`; g.letterSpacing = '4px'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; L.forEach((x, i) => g.fillText(x, 2, taille * (0.36 + 1.02 * (i - (L.length - 1) / 2))));
		g.globalCompositeOperation = 'destination-out'; const s = graineDe(texte); for (let i = 0; i < (l * h) / 260; i++) { g.globalAlpha = 0.25 + 0.6 * auHasard(i * 7 + s); g.beginPath(); g.arc((auHasard(i * 3 + s) - 0.5) * l, (auHasard(i * 5 + s + 1) - 0.5) * h, 0.5 + 1.9 * auHasard(i * 11 + s) ** 2, 0, 7); g.fill(); }
		g.globalAlpha = 1; const q = g.createLinearGradient(-l / 2, h / 2, l / 2, -h / 2); q.addColorStop(0, 'rgba(0,0,0,.05)'); q.addColorStop(0.5, 'rgba(0,0,0,0)'); q.addColorStop(0.86, 'rgba(0,0,0,.12)'); q.addColorStop(1, 'rgba(0,0,0,.36)'); g.fillStyle = q; g.fillRect(-l, -h, 2 * l, 2 * h);
	});
	return {c, l, h};
};
/** la largeur de chaque ligne et les lignes d'un texte qui ne dépasse pas `largeur` */
export const lignes = (texte: string, police: string, largeur = Infinity): {texte: string; l: number}[] => {
	const g = uneToile('mesure', 4, 4, () => undefined).getContext('2d')!; g.font = police; g.letterSpacing = '0px'; const R: {texte: string; l: number}[] = [];
	for (const p of texte.split('\n')) { let q = ''; for (const mot of p.split(/(?<=[ ])/)) { if (q && g.measureText((q + mot).trimEnd()).width > largeur) { R.push({texte: q, l: g.measureText(q.trimEnd()).width}); q = ''; } q += mot; } R.push({texte: q, l: g.measureText(q.trimEnd()).width}); }
	return R;
};
/** des lettres frappées une à une : chacune un peu plus haute, un peu plus encrée que sa voisine ; `n` = combien sont déjà tapées, `depuis` = combien étaient déjà peintes */
export const frappe = (g: Pinceau, L: {texte: string; l: number}[], n: number, {x, y, taille, couleur, centre, largeur = 0, pas = 1.2}: {x: number; y: number; taille: number; couleur: string; centre?: boolean; largeur?: number; pas?: number}, depuis = 0) => {
	g.save(); g.font = `${taille}px ${MACHINE}`; g.letterSpacing = '0px'; g.fillStyle = couleur; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; let i = 0; const base = g.globalAlpha;
	L.forEach((q, j) => { let xx = x + (centre ? (largeur - q.l) / 2 : 0); for (const c of q.texte) { if (i++ >= n) return; const w = g.measureText(c).width; if (c !== ' ' && i > depuis) { g.globalAlpha = base * (0.82 + 0.18 * auHasard(i * 1.7 + j)); g.fillText(c, xx, y + taille * (0.86 + pas * j) + (auHasard(i * 3.1) - 0.5) * taille * 0.045); } xx += w; } });
	g.restore();
};
