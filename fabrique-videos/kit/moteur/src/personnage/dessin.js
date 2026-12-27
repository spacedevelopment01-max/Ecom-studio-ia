// Le personnage-présentateur de Clap : un dessin animé fait de formes simples, entièrement réglable (espèce, âge, visage,
// coiffure, barbe, lunettes, tenue, chapeau, accessoire, couleurs). Une seule fonction, dessinerPersonnage(config, etat),
// rend le SVG (cadre 600 × 1000) : la page s'en sert pour l'atelier du personnage (aperçu en direct) et le moteur vidéo
// pour les vidéos du style « présentateur » (la bouche suit la voix, les yeux clignent, les bras montrent).
// Aucun personnage connu n'est reproduit : chaque client compose le sien.
import OPTIONS from './options.json';

export {OPTIONS};

export const PAR_DEFAUT = {
	espece: 'humain', silhouette: 'homme', age: 'age', peau: '#f6cba6', fourrure: '#f0a44a', visage: 'ovale', coiffure: 'couronne',
	cheveux: '#f2f2ee', sourcils: 'broussailleux', nez: 'rond', barbe: 'moustache', lunettes: 'demi_lune', tenue: 'blouse',
	couleur_tenue: '#2f5aa8', accessoire: 'noeud_papillon', chapeau: 'aucun', joues: 'oui', matiere: 'pate',
};

const TRAIT = '#221c2e';
const E = 6; // épaisseur du trait

/** une config complète et sûre : chaque réglage pris dans la liste des options, sinon la valeur par défaut */
export function completer(c) {
	const x = {...PAR_DEFAUT};
	for (const k of Object.keys(PAR_DEFAUT)) {
		const v = c && c[k];
		if (v !== undefined && OPTIONS[k] && OPTIONS[k].some((o) => o[0] === v)) x[k] = v;
	}
	return x;
}

/** les réglages demandés que Clap ne connaît pas, et ce qu'il dessine à leur place : [réglage, demandé, dessiné] */
export const ignores = (c) => Object.keys(c || {}).filter((k) => OPTIONS[k] && c[k] !== undefined && c[k] !== null && !OPTIONS[k].some((o) => o[0] === c[k])).map((k) => [k, String(c[k]), PAR_DEFAUT[k]]);

const r1 = (n) => Math.round(n * 10) / 10;
const pt = (x, y) => `${r1(x)} ${r1(y)}`;
function nuance(hex, k) {   // k < 0 : plus foncé, k > 0 : plus clair
	const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	const f = c.map((v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))));
	return '#' + f.map((v) => v.toString(16).padStart(2, '0')).join('');
}
let U = 'p';   // préfixe des identifiants SVG (plusieurs personnages sur une même page)
/** le volume : la même forme, remplie d'un dégradé de lumière (clair en haut à gauche, ombre en bas à droite) */
/** un morceau qui ne change pas d'une image à l'autre (la tête, la veste, une main) : le sculpteur de Clap ne le modèle qu'une fois. `ep` : son épaisseur, celle
 *  de l'ombre qu'il pose sur ce qu'il y a derrière lui */
const piece = (s, ep = 0) => (s ? `<g data-bloc="${ep || ''}">${s}</g>` : '');
const volume = (d, fort = 1) => `<path d="${d}" fill="url(#${U}vol)" opacity="${fort}" pointer-events="none" data-argile="rien"/>`;
function defs() {
	return `<defs><linearGradient id="${U}vol" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>`
		+ `<radialGradient id="${U}iris" cx=".5" cy=".45" r=".55"><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>`
		+ `<linearGradient id="${U}blanc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9c4d4"/><stop offset=".35" stop-color="#fff"/></linearGradient>`
		+ `<radialGradient id="${U}joue" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff6f7f" stop-opacity=".45"/><stop offset="1" stop-color="#ff6f7f" stop-opacity="0"/></radialGradient></defs>`;
}
const clair = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 170; };

/** dessin d'un « nuage » (touffe de cheveux, barbe, boucles) : une suite de bosses le long d'un contour */
/** quelques mèches (traits courbes plus sombres) et un reflet dans une masse de cheveux */
function meches(points, couleur, n = 6) {
	let s = '';
	const cx = points.reduce((a, p) => a + p[0], 0) / points.length, cy = points.reduce((a, p) => a + p[1], 0) / points.length;
	for (let i = 0; i < n; i++) {
		const p = points[Math.floor((i + 0.5) * points.length / n)];
		const mx = cx + (p[0] - cx) * 0.75, my = cy + (p[1] - cy) * 0.75, qx = cx + (p[0] - cx) * 0.35 + (i % 2 ? 10 : -10), qy = cy + (p[1] - cy) * 0.35;
		s += `<path d="M ${pt(mx, my)} Q ${pt(qx, qy)} ${pt(cx + (p[0] - cx) * 0.1, cy + (p[1] - cy) * 0.1)}" fill="none" stroke="${nuance(couleur, couleur > '#d' ? -0.28 : -0.4)}" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>`;
	}
	return s;
}
function nuage(points, bosse, fill, trait = true) {
	let d = `M ${pt(...points[0])}`;
	for (let i = 1; i < points.length; i++) {
		const [x0, y0] = points[i - 1], [x1, y1] = points[i];
		const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
		d += ` Q ${pt(mx - dy / L * bosse, my + dx / L * bosse)} ${pt(x1, y1)}`;
	}
	return `<path d="${d} Z" fill="${fill}" ${trait ? `stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"` : ''}/>` + (trait ? volume(d + ' Z', 0.9) + meches(points, fill) : '');
}
function cercleArc(cx, cy, rx, ry, a0, a1, n) {   // points sur une ellipse, de a0 à a1 (degrés, 0 = droite, 90 = bas)
	const L = [];
	for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; L.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
	return L;
}

// ——— la tête ———
function geomTete(c) {
	const enfant = c.silhouette === 'enfant';
	const f = {rond: [140, 140], ovale: [128, 150], carre: [138, 142], long: [118, 160]}[c.visage] || [130, 148];
	return {cx: 300, cy: 300, rx: f[0] * (enfant ? 1.04 : 1), ry: f[1] * (enfant ? 0.98 : 1)};
}
function formeVisage(c, T) {
	const {cx, cy, rx, ry} = T;
	if (c.visage === 'carre') {
		const r = 60;
		return `M ${pt(cx - rx, cy - ry + r)} Q ${pt(cx - rx, cy - ry)} ${pt(cx - rx + r, cy - ry)} L ${pt(cx + rx - r, cy - ry)} Q ${pt(cx + rx, cy - ry)} ${pt(cx + rx, cy - ry + r)} L ${pt(cx + rx - 6, cy + ry - r)} Q ${pt(cx + rx - 14, cy + ry)} ${pt(cx + rx - r - 10, cy + ry)} L ${pt(cx - rx + r + 10, cy + ry)} Q ${pt(cx - rx + 14, cy + ry)} ${pt(cx - rx + 6, cy + ry - r)} Z`;
	}
	// un œuf : un peu plus large aux tempes qu'au menton
	const b = ry * 0.56;
	return `M ${pt(cx, cy - ry)} C ${pt(cx + rx * 0.56, cy - ry)} ${pt(cx + rx, cy - ry * 0.58)} ${pt(cx + rx, cy - ry * 0.05)} C ${pt(cx + rx, cy + b)} ${pt(cx + rx * 0.5, cy + ry)} ${pt(cx, cy + ry)} C ${pt(cx - rx * 0.5, cy + ry)} ${pt(cx - rx, cy + b)} ${pt(cx - rx, cy - ry * 0.05)} C ${pt(cx - rx, cy - ry * 0.58)} ${pt(cx - rx * 0.56, cy - ry)} ${pt(cx, cy - ry)} Z`;
}

function cheveuxDerriere(c, T) {
	const {cx, cy, rx, ry} = T, h = c.cheveux;
	switch (c.coiffure) {
		case 'longs': return `<path d="M ${pt(cx - rx - 14, cy - 20)} Q ${pt(cx - rx - 40, cy + ry + 80)} ${pt(cx - rx + 10, cy + ry + 150)} L ${pt(cx + rx - 10, cy + ry + 150)} Q ${pt(cx + rx + 40, cy + ry + 80)} ${pt(cx + rx + 14, cy - 20)} Z" fill="${h}" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
		case 'afro': return nuage(cercleArc(cx, cy - 30, rx + 70, ry + 55, 150, 390, 14), 26, h);
		case 'queue': return `<path d="M ${pt(cx + rx - 20, cy - ry * 0.5)} Q ${pt(cx + rx + 90, cy - ry * 0.3)} ${pt(cx + rx + 60, cy + ry * 0.9)} Q ${pt(cx + rx + 30, cy + ry * 0.4)} ${pt(cx + rx - 10, cy - ry * 0.1)} Z" fill="${h}" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
		case 'chignon': return `<circle cx="${cx}" cy="${cy - ry - 34}" r="52" fill="${h}" stroke="${TRAIT}" stroke-width="${E}"/>`;
		case 'herisses': {
			const L = []; for (let i = 0; i <= 18; i++) { const a = (160 + i * 220 / 18) * Math.PI / 180, R = i % 2 ? 1.0 : 1.34; L.push([cx + (rx + 6) * R * Math.cos(a), cy - 10 + (ry + 6) * R * Math.sin(a)]); }
			return `<path d="M ${L.map((p) => pt(...p)).join(' L ')} Z" fill="${h}" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
		}
		case 'couronne': {   // les grosses touffes du savant, de chaque côté, au-dessus des oreilles
			const g = nuage([[cx - rx + 20, cy - ry * 0.55], [cx - rx - 70, cy - ry * 0.75], [cx - rx - 105, cy - ry * 0.2], [cx - rx - 80, cy + ry * 0.25], [cx - rx - 20, cy + ry * 0.2], [cx - rx + 10, cy - ry * 0.1]], 24, h);
			const d = nuage([[cx + rx - 20, cy - ry * 0.55], [cx + rx + 70, cy - ry * 0.75], [cx + rx + 105, cy - ry * 0.2], [cx + rx + 80, cy + ry * 0.25], [cx + rx + 20, cy + ry * 0.2], [cx + rx - 10, cy - ry * 0.1]], -24, h);
			return g + d;
		}
		default: return '';
	}
}

function cheveuxDevant(c, T) {
	const {cx, cy, rx, ry} = T, h = c.cheveux, o = `fill="${h}" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"`;
	const calotte = (bas, frange) => { const d = `M ${pt(cx - rx - 4, cy + bas)} Q ${pt(cx - rx - 10, cy - ry - 10)} ${pt(cx, cy - ry - 16)} Q ${pt(cx + rx + 10, cy - ry - 10)} ${pt(cx + rx + 4, cy + bas)} ${frange}`;
		const fo = nuance(h, h > '#d' ? -0.25 : -0.4);
		return `<path d="${d}" ${o}/>${volume(d)}<path d="M ${pt(cx - rx * 0.6, cy - ry * 0.72)} Q ${pt(cx - rx * 0.1, cy - ry * 1.02)} ${pt(cx + rx * 0.5, cy - ry * 0.82)} M ${pt(cx - rx * 0.3, cy - ry * 0.62)} Q ${pt(cx + rx * 0.1, cy - ry * 0.86)} ${pt(cx + rx * 0.7, cy - ry * 0.6)}" fill="none" stroke="${fo}" stroke-width="3.5" stroke-linecap="round" opacity=".7"/><path d="M ${pt(cx - rx * 0.55, cy - ry * 0.9)} Q ${pt(cx - rx * 0.2, cy - ry * 1.06)} ${pt(cx + rx * 0.15, cy - ry * 1.02)}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".35"/>`; };
	switch (c.coiffure) {
		case 'courts': return calotte(-20, `Q ${pt(cx + rx - 10, cy - ry * 0.55)} ${pt(cx + rx * 0.3, cy - ry * 0.68)} Q ${pt(cx, cy - ry * 0.6)} ${pt(cx - rx * 0.4, cy - ry * 0.66)} Q ${pt(cx - rx + 8, cy - ry * 0.55)} ${pt(cx - rx - 4, cy - 20)} Z`);
		case 'raie': return calotte(-10, `Q ${pt(cx + rx - 4, cy - ry * 0.5)} ${pt(cx + rx * 0.2, cy - ry * 0.62)} Q ${pt(cx - rx * 0.2, cy - ry * 0.75)} ${pt(cx - rx * 0.45, cy - ry * 0.92)} Q ${pt(cx - rx * 0.7, cy - ry * 0.55)} ${pt(cx - rx - 4, cy - 10)} Z`) + `<path d="M ${pt(cx - rx * 0.45, cy - ry * 0.92)} Q ${pt(cx - rx * 0.35, cy - ry * 1.0)} ${pt(cx - rx * 0.2, cy - ry * 1.05)}" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linecap="round"/>`;
		case 'frange': case 'longs': case 'queue': case 'chignon':
			return calotte(c.coiffure === 'longs' ? 40 : -6, `Q ${pt(cx + rx * 0.9, cy - ry * 0.35)} ${pt(cx + rx * 0.55, cy - ry * 0.42)} Q ${pt(cx + rx * 0.3, cy - ry * 0.3)} ${pt(cx + rx * 0.05, cy - ry * 0.45)} Q ${pt(cx - rx * 0.25, cy - ry * 0.3)} ${pt(cx - rx * 0.5, cy - ry * 0.44)} Q ${pt(cx - rx * 0.85, cy - ry * 0.35)} ${pt(cx - rx - 4, cy + (c.coiffure === 'longs' ? 40 : -6))} Z`);
		case 'boucles': return nuage(cercleArc(cx, cy - ry * 0.35, rx + 18, ry * 0.75, 180, 360, 10).concat([[cx + rx * 0.6, cy - ry * 0.5], [cx, cy - ry * 0.62], [cx - rx * 0.6, cy - ry * 0.5]]), 18, h);
		case 'afro': return nuage(cercleArc(cx, cy - ry * 0.42, rx + 10, ry * 0.7, 180, 360, 9).concat([[cx + rx * 0.5, cy - ry * 0.62], [cx - rx * 0.5, cy - ry * 0.62]]), 16, h);
		case 'herisses': return `<path d="M ${pt(cx - rx * 0.8, cy - ry * 0.55)} L ${pt(cx - rx * 0.55, cy - ry * 0.85)} L ${pt(cx - rx * 0.35, cy - ry * 0.52)} L ${pt(cx - rx * 0.05, cy - ry * 0.9)} L ${pt(cx + rx * 0.15, cy - ry * 0.5)} L ${pt(cx + rx * 0.45, cy - ry * 0.88)} L ${pt(cx + rx * 0.6, cy - ry * 0.5)} L ${pt(cx + rx * 0.85, cy - ry * 0.6)} Q ${pt(cx + rx * 0.6, cy - ry * 1.1)} ${pt(cx, cy - ry - 8)} Q ${pt(cx - rx * 0.7, cy - ry * 1.1)} ${pt(cx - rx * 0.8, cy - ry * 0.55)} Z" ${o}/>`;
		case 'couronne':   // le haut du crâne dégarni : trois cheveux rebelles
			return `<path d="M ${pt(cx - 18, cy - ry - 2)} q -14 -40 -42 -46 M ${pt(cx + 4, cy - ry - 2)} q 6 -50 36 -58 M ${pt(cx + 20, cy - ry + 2)} q 30 -30 62 -24" fill="none" stroke="${TRAIT}" stroke-width="${E + 4}" stroke-linecap="round"/><path d="M ${pt(cx - 18, cy - ry - 2)} q -14 -40 -42 -46 M ${pt(cx + 4, cy - ry - 2)} q 6 -50 36 -58 M ${pt(cx + 20, cy - ry + 2)} q 30 -30 62 -24" fill="none" stroke="${h}" stroke-width="${E - 1}" stroke-linecap="round"/>`;
		default: return '';
	}
}

function oreilles(c, T, peau) {
	const {cx, cy, rx} = T;
	const o = (s) => `<ellipse cx="${cx + s * (rx + 6)}" cy="${cy + 18}" rx="24" ry="34" fill="${peau}" stroke="${TRAIT}" stroke-width="${E}"/><path d="M ${pt(cx + s * (rx + 2), cy - 4)} q ${s * 18} -4 ${s * 16} 22 q ${s * -2} 16 ${s * -12} 18" fill="none" stroke="${nuance(peau, -0.3)}" stroke-width="5" stroke-linecap="round"/><ellipse cx="${cx + s * (rx + 4)}" cy="${cy + 22}" rx="7" ry="10" fill="${nuance(peau, -0.18)}"/>`;
	return o(-1) + o(1);
}

function sourcils(c, T, ex) {
	const {cx, cy} = T, couleur = c.espece === 'humain' ? (c.age === 'age' && c.cheveux !== '#f2f2ee' ? '#d8d6d0' : c.cheveux) : nuance(c.fourrure, -0.45);
	const ep = {fins: 7, epais: 13, broussailleux: 17}[c.sourcils] || 10;
	const lev = ex === 'etonne' ? -16 : ex === 'inquiet' ? -6 : ex === 'serieux' ? 6 : ex === 'rire' ? -6 : 0;
	const pente = ex === 'serieux' ? 10 : ex === 'inquiet' ? -12 : ex === 'malicieux' ? 0 : 0;
	let s = '';
	for (const k of [-1, 1]) {
		const x = cx + k * 52, y = cy - 58 + lev, malin = ex === 'malicieux' && k === 1 ? -14 : 0;
		const d = `M ${pt(x - k * 30, y + 6 - pente * 0.5)} Q ${pt(x, y - 10 + malin)} ${pt(x + k * 30, y + 4 + pente + malin * 0.3)}`;
		s += `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${ep}" stroke-linecap="round"/>`;
		if (c.sourcils === 'broussailleux') s += `<path d="${d}" fill="none" stroke="${TRAIT}" stroke-width="2" stroke-dasharray="3 7" stroke-linecap="round" opacity=".35"/>`;
	}
	return s;
}

function yeux(c, T, et) {
	const {cx, cy} = T, enfant = c.silhouette === 'enfant', vieux = c.age === 'age' && c.espece === 'humain';
	const rx = enfant ? 30 : vieux ? 24 : 26, ry = enfant ? 34 : vieux ? 27 : 30, ex = et.expression;
	let ouvert = Math.max(0, Math.min(1, et.yeux));
	if (ex === 'rire') ouvert = Math.min(ouvert, 0.12);
	if (ex === 'etonne') ouvert = Math.min(1, ouvert * 1.15);
	let s = '';
	for (const k of [-1, 1]) {
		const x = cx + k * 50, y = cy - 14;
		if (ouvert < 0.18) {   // fermé : un trait (heureux si rire)
			const d = ex === 'rire' || ex === 'sourire' ? `M ${pt(x - rx, y + 4)} Q ${pt(x, y - 16)} ${pt(x + rx, y + 4)}` : `M ${pt(x - rx, y)} Q ${pt(x, y + 10)} ${pt(x + rx, y)}`;
			s += `<path d="${d}" fill="none" stroke="${TRAIT}" stroke-width="${E + 1}" stroke-linecap="round" data-argile="creux"/>`;
			continue;
		}
		const ryo = ry * ouvert, px = x + et.regard * 9 + k * 1, py = y + 3 + (et.regardY || 0) * 6;
		s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${r1(ryo)}" fill="url(#${U}blanc)"/>`;
		s += `<clipPath id="${U}oeil${k}"><ellipse cx="${x}" cy="${y}" rx="${rx - 1}" ry="${r1(Math.max(1, ryo - 1))}"/></clipPath>`;
		const iris = c.espece === 'robot' ? '#39e0ff' : c.espece !== 'humain' ? '#7a4a1e' : (c.peau > '#c' ? '#5a7a3a' : '#5a3a22'), ri = enfant ? 16 : 14;
		s += `<g clip-path="url(#${U}oeil${k})"><circle cx="${r1(px)}" cy="${r1(py)}" r="${ri}" fill="${iris}"/><circle cx="${r1(px)}" cy="${r1(py)}" r="${ri}" fill="url(#${U}iris)"/><path d="M ${pt(px - ri * 0.6, py + ri * 0.3)} A ${ri * 0.7} ${ri * 0.7} 0 0 0 ${pt(px + ri * 0.6, py + ri * 0.3)}" fill="none" stroke="${nuance(iris, 0.45)}" stroke-width="3" opacity=".7"/><circle cx="${r1(px)}" cy="${r1(py)}" r="${enfant ? 8 : 7}" fill="#120d18"/><circle cx="${r1(px + 5)}" cy="${r1(py - 6)}" r="4.5" fill="#fff"/><circle cx="${r1(px - 5)}" cy="${r1(py + 5)}" r="2" fill="#fff" opacity=".8"/></g>`;
		s += `<path d="M ${pt(x - rx - 1, y + 2)} Q ${pt(x - rx * 0.6, y - ryo - 3)} ${pt(x, y - ryo - 2)} Q ${pt(x + rx * 0.6, y - ryo - 3)} ${pt(x + rx + 1, y + 2)}" fill="none" stroke="${TRAIT}" stroke-width="${E + 1}" stroke-linecap="round" data-argile="creux"/><path d="M ${pt(x - rx * 0.7, y + ryo * 0.8)} Q ${pt(x, y + ryo + 3)} ${pt(x + rx * 0.7, y + ryo * 0.8)}" fill="none" stroke="${TRAIT}" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>`;
		// la paupière du haut, plus basse quand il est malicieux ou sérieux : dessinée DANS l'œil, avec son bord
		const lourde = ex === 'malicieux' ? 0.42 : ex === 'serieux' ? 0.28 : vieux && ex !== 'etonne' ? 0.12 : 0;
		if (lourde) { const yl = y - ryo + 2 * ryo * lourde;
			s += `<g clip-path="url(#${U}oeil${k})"><path d="M ${pt(x - rx - 2, y - ryo - 4)} L ${pt(x + rx + 2, y - ryo - 4)} L ${pt(x + rx + 2, yl - 2)} Q ${pt(x, yl + 6)} ${pt(x - rx - 2, yl - 2)} Z" fill="${c.espece === 'humain' ? c.peau : c.fourrure}"/><path d="M ${pt(x - rx - 2, yl - 2)} Q ${pt(x, yl + 6)} ${pt(x + rx + 2, yl - 2)}" fill="none" stroke="${TRAIT}" stroke-width="5" data-argile="creux"/></g>`; }
		if (c.silhouette === 'femme' && c.espece === 'humain') s += `<path d="M ${pt(x + k * (rx - 1), y - ryo * 0.45)} q ${k * 8} -4 ${k * 14} -2 M ${pt(x + k * (rx - 6), y - ryo * 0.8)} q ${k * 6} -6 ${k * 12} -7" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linecap="round"/>`;
		if (vieux) s += `<path d="M ${pt(x - rx + 4, y + ryo + 9)} Q ${pt(x, y + ryo + 16)} ${pt(x + rx - 4, y + ryo + 9)}" fill="none" stroke="${nuance(c.peau, -0.3)}" stroke-width="3.5" stroke-linecap="round"/><path d="M ${pt(x + k * (rx + 8), y - 6)} l ${k * 12} -6 M ${pt(x + k * (rx + 9), y + 4)} l ${k * 13} 2" stroke="${nuance(c.peau, -0.3)}" stroke-width="3" stroke-linecap="round"/>`;
	}
	return s;
}

function nez(c, T) {
	const {cx, cy} = T, p = c.peau, o = `stroke="${TRAIT}" stroke-width="${E - 1}" stroke-linecap="round" stroke-linejoin="round"`;
	const narines = `<path d="M ${pt(cx - 12, cy + 47)} q 4 4 8 1 M ${pt(cx + 4, cy + 48)} q 4 3 8 -1" fill="none" stroke="${nuance(p, -0.45)}" stroke-width="3.5" stroke-linecap="round"/>`;
	if (c.nez === 'rond') return `<path d="M ${pt(cx - 8, cy - 10)} Q ${pt(cx - 14, cy + 14)} ${pt(cx - 16, cy + 22)}" fill="none" stroke="${nuance(p, -0.2)}" stroke-width="4" stroke-linecap="round"/><ellipse cx="${cx}" cy="${cy + 34}" rx="25" ry="21" fill="${nuance(p, -0.05)}" ${o}/>${volume(`M ${pt(cx - 25, cy + 34)} a 25 21 0 1 0 50 0 a 25 21 0 1 0 -50 0`)}<ellipse cx="${cx - 8}" cy="${cy + 26}" rx="8" ry="5" fill="#fff" opacity=".55"/>${narines}`;
	if (c.nez === 'long') return `<path d="M ${pt(cx - 4, cy - 4)} Q ${pt(cx + 4, cy + 30)} ${pt(cx + 22, cy + 46)} Q ${pt(cx + 8, cy + 56)} ${pt(cx - 8, cy + 48)}" fill="${nuance(p, -0.06)}" ${o}/><path d="M ${pt(cx + 2, cy + 6)} Q ${pt(cx + 8, cy + 28)} ${pt(cx + 16, cy + 40)}" fill="none" stroke="#fff" stroke-width="4" opacity=".45" stroke-linecap="round"/>`;
	return `<path d="M ${pt(cx - 4, cy + 4)} Q ${pt(cx - 10, cy + 26)} ${pt(cx - 12, cy + 34)}" fill="none" stroke="${nuance(p, -0.2)}" stroke-width="4" stroke-linecap="round"/><path d="M ${pt(cx - 14, cy + 40)} Q ${pt(cx, cy + 54)} ${pt(cx + 14, cy + 40)}" fill="none" ${o} data-argile="creux"/>${narines}`;
}

// les formes de bouche du dessin animé (les 9 lettres de Rhubarb Lip Sync, calculées sur la voix) : A fermée (m, b, p),
// B dents serrées (s, t, k, i), C ouverte (è), D grande ouverte (a), E arrondie (o), F en cul-de-poule (ou, w),
// G dents sur la lèvre (f, v), H langue levée (l), X au repos
function boucheForme(c, T, et, base, f) {
	const cx = T.cx, y = base, ex = et.expression;
	const large = ex === 'sourire' || ex === 'content' ? 44 : 38;
	if (f === 'X' || f === 'A') {
		const courbe = f === 'A' ? 0 : ex === 'sourire' || ex === 'content' || ex === 'malicieux' ? 14 : ex === 'serieux' || ex === 'inquiet' ? -5 : 5;
		const w = f === 'A' ? large * 0.8 : large;
		return `<path d="M ${pt(cx - w, y)} Q ${pt(cx, y + courbe)} ${pt(cx + w, y - 3)}" fill="none" stroke="${TRAIT}" stroke-width="${f === 'A' ? E + 2 : E}" stroke-linecap="round" data-argile="creux"/>` +
			(f === 'A' ? `<path d="M ${pt(cx - w * 0.5, y + 12)} Q ${pt(cx, y + 18)} ${pt(cx + w * 0.5, y + 12)}" fill="none" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round" opacity=".45"/>` : '');
	}
	// [demi-largeur, hauteur, ronde, part des dents en haut, dents en bas, langue levée]
	const F = {B: [large - 2, 16, 0, 0.55, 0.45, 0], C: [large - 4, 34, 0, 0.22, 0, 0], D: [large + 2, 58, 0, 0.16, 0, 0], E: [large * 0.66, 38, 1, 0.12, 0, 0],
		F: [large * 0.44, 30, 1, 0, 0, 0], G: [large - 8, 14, 0, 0.7, 0, 0], H: [large - 6, 32, 0, 0.18, 0, 1]}[f] || [large - 4, 30, 0, 0.2, 0, 0];
	const [w, h, rond, dh, db, lev] = F;
	const d = rond ? `M ${pt(cx - w, y + h / 2)} A ${r1(w)} ${r1(h / 2)} 0 1 0 ${pt(cx + w, y + h / 2)} A ${r1(w)} ${r1(h / 2)} 0 1 0 ${pt(cx - w, y + h / 2)} Z`
		: `M ${pt(cx - w, y)} Q ${pt(cx, y - 3)} ${pt(cx + w, y)} Q ${pt(cx + w * 0.94, y + h)} ${pt(cx, y + h + 2)} Q ${pt(cx - w * 0.94, y + h)} ${pt(cx - w, y)} Z`;
	const id = U + 'bf';
	return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#5a1f2b"/><g clip-path="url(#${id})">` +
		(lev ? `<ellipse cx="${cx}" cy="${r1(y + h * 0.42)}" rx="${r1(w * 0.55)}" ry="${r1(h * 0.32)}" fill="#e0687a"/>` : `<ellipse cx="${cx + 4}" cy="${r1(y + h + 2)}" rx="${r1(w * 0.62)}" ry="${r1(6 + h * 0.3)}" fill="#e0687a"/>`) +
		(dh ? `<rect x="${r1(cx - w)}" y="${r1(y - 4)}" width="${r1(w * 2)}" height="${r1(4 + h * dh)}" fill="#fff"/>` : '') +
		(db ? `<rect x="${r1(cx - w)}" y="${r1(y + h * (1 - db))}" width="${r1(w * 2)}" height="${r1(h * db + 4)}" fill="#fff"/>` : '') +
		`</g><path d="${d}" fill="none" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
}

function bouche(c, T, et, base) {
	if (et.forme) return boucheForme(c, T, et, base, et.forme);
	const cx = T.cx, y = base, o = Math.max(0, Math.min(1, et.bouche)), ex = et.expression;
	const large = ex === 'rire' ? 54 : ex === 'sourire' || ex === 'content' ? 46 : 38;
	if (o < 0.07 && ex !== 'rire' && ex !== 'etonne') {
		const courbe = ex === 'sourire' || ex === 'content' || ex === 'malicieux' ? 16 : ex === 'serieux' || ex === 'inquiet' ? -6 : 6;
		const coin = ex === 'malicieux' ? -8 : 0;
		return `<path d="M ${pt(cx - large, y + coin)} Q ${pt(cx, y + courbe)} ${pt(cx + large, y - 4)}" fill="none" stroke="${TRAIT}" stroke-width="${E}" stroke-linecap="round" data-argile="creux"/><path d="M ${pt(cx - large * 0.45, y + courbe * 0.7 + 12)} Q ${pt(cx, y + courbe + 18)} ${pt(cx + large * 0.45, y + courbe * 0.7 + 10)}" fill="none" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round" opacity=".35"/><path d="M ${pt(cx - large - 6, y + coin - 6)} q -4 6 0 12 M ${pt(cx + large + 6, y - 10)} q 4 6 0 12" fill="none" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round" opacity=".45"/>`;
	}
	const h = 10 + (ex === 'rire' ? 46 : ex === 'etonne' ? 36 : 0) * (ex === 'rire' || ex === 'etonne' ? 1 : 0) + 50 * o * (ex === 'rire' ? 0.4 : 1);
	const w = ex === 'etonne' ? 26 + 10 * o : large - 6 + 6 * o;
	const haut = ex === 'sourire' || ex === 'content' || ex === 'rire' ? 6 : 0;
	const d = `M ${pt(cx - w, y - haut)} Q ${pt(cx, y + haut * 0.4)} ${pt(cx + w, y - haut)} Q ${pt(cx + w * 0.92, y + h)} ${pt(cx, y + h + 2)} Q ${pt(cx - w * 0.92, y + h)} ${pt(cx - w, y - haut)} Z`;
	return `<clipPath id="${U}bouche"><path d="${d}"/></clipPath><path d="${d}" fill="#5a1f2b"/><g clip-path="url(#${U}bouche)"><rect x="${cx - w}" y="${y - haut - 4}" width="${w * 2}" height="${r1(8 + h * 0.18)}" fill="#fff"/><ellipse cx="${cx + 6}" cy="${r1(y + h + 4)}" rx="${r1(w * 0.6)}" ry="${r1(8 + h * 0.3)}" fill="#e0687a"/></g><path d="${d}" fill="none" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
}

function barbe(c, T, et, yb) {
	const {cx, cy, rx, ry} = T, h = c.cheveux, o = Math.max(0, Math.min(1, et.bouche));
	if (c.barbe === 'moustache') {
		return nuage([[cx - 4, yb - 18], [cx - 30, yb - 24], [cx - 62, yb - 12], [cx - 70, yb + 6], [cx - 40, yb], [cx, yb - 6], [cx + 40, yb], [cx + 70, yb + 6], [cx + 62, yb - 12], [cx + 30, yb - 24]], 7, h);
	}
	if (c.barbe === 'bouc') return nuage([[cx - 22, yb + 26 + o * 30], [cx + 22, yb + 26 + o * 30], [cx + 26, yb + 70 + o * 30], [cx, yb + 92 + o * 30], [cx - 26, yb + 70 + o * 30]], 8, h);
	if (c.barbe === 'barbe' || c.barbe === 'grande_barbe') {
		const bas = c.barbe === 'grande_barbe' ? cy + ry + 150 : cy + ry + 26;
		const tour = [[cx - rx + 6, cy + 10], [cx - rx + 14, cy + ry * 0.62], [cx - rx * 0.55, bas - 40], [cx, bas], [cx + rx * 0.55, bas - 40], [cx + rx - 14, cy + ry * 0.62], [cx + rx - 6, cy + 10], [cx + rx - 34, cy + 36], [cx + 64, yb - 4], [cx + 40, yb - 22], [cx, yb - 26], [cx - 40, yb - 22], [cx - 64, yb - 4], [cx - rx + 34, cy + 36]];
		// le trou de la bouche, pour qu'on la voie toujours parler
		const trou = `<ellipse cx="${cx}" cy="${yb + 8 + o * 22}" rx="${50}" ry="${r1(18 + o * 30)}" fill="${c.peau}"/>`;
		return nuage(tour, 10, h) + trou;
	}
	return '';
}

function lunettes(c, T) {
	const {cx, cy} = T, y = cy - 14, o = `stroke="${TRAIT}" stroke-width="${E - 1}" stroke-linejoin="round"`;
	switch (c.lunettes) {
		case 'rondes': return `<circle cx="${cx - 50}" cy="${y}" r="36" fill="#bfe6ff" fill-opacity=".22" ${o}/><circle cx="${cx + 50}" cy="${y}" r="36" fill="#bfe6ff" fill-opacity=".22" ${o}/><path d="M ${pt(cx - 14, y - 4)} Q ${pt(cx, y - 14)} ${pt(cx + 14, y - 4)}" fill="none" ${o}/>`;
		case 'carrees': return `<rect x="${cx - 92}" y="${y - 30}" width="80" height="58" rx="12" fill="#bfe6ff" fill-opacity=".2" ${o}/><rect x="${cx + 12}" y="${y - 30}" width="80" height="58" rx="12" fill="#bfe6ff" fill-opacity=".2" ${o}/><path d="M ${pt(cx - 12, y - 8)} L ${pt(cx + 12, y - 8)}" ${o}/>`;
		case 'demi_lune': return `<path d="M ${pt(cx - 88, y + 10)} Q ${pt(cx - 50, y + 54)} ${pt(cx - 12, y + 10)} Z M ${pt(cx + 12, y + 10)} Q ${pt(cx + 50, y + 54)} ${pt(cx + 88, y + 10)} Z" fill="#bfe6ff" fill-opacity=".25" ${o}/><path d="M ${pt(cx - 12, y + 12)} Q ${pt(cx, y + 4)} ${pt(cx + 12, y + 12)}" fill="none" ${o}/>`;
		case 'soleil': return `<path d="M ${pt(cx - 96, y - 24)} L ${pt(cx - 8, y - 24)} Q ${pt(cx - 12, y + 34)} ${pt(cx - 52, y + 32)} Q ${pt(cx - 92, y + 30)} ${pt(cx - 96, y - 24)} Z M ${pt(cx + 8, y - 24)} L ${pt(cx + 96, y - 24)} Q ${pt(cx + 92, y + 30)} ${pt(cx + 52, y + 32)} Q ${pt(cx + 12, y + 34)} ${pt(cx + 8, y - 24)} Z" fill="#1b1730" ${o}/><path d="M ${pt(cx - 80, y - 14)} l 22 0 M ${pt(cx + 24, y - 14)} l 22 0" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>`;
		default: return '';
	}
}

function chapeau(c, T) {
	const {cx, cy, rx, ry} = T, tc = c.couleur_tenue, o = `stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"`;
	const haut = cy - ry;
	switch (c.chapeau) {
		case 'chapeau': return `<ellipse cx="${cx}" cy="${haut + 30}" rx="${rx + 60}" ry="26" fill="${nuance(tc, -0.35)}" ${o}/><path d="M ${pt(cx - rx * 0.75, haut + 30)} L ${pt(cx - rx * 0.62, haut - 70)} Q ${pt(cx, haut - 96)} ${pt(cx + rx * 0.62, haut - 70)} L ${pt(cx + rx * 0.75, haut + 30)} Z" fill="${nuance(tc, -0.35)}" ${o}/><path d="M ${pt(cx - rx * 0.72, haut + 6)} L ${pt(cx + rx * 0.72, haut + 6)} L ${pt(cx + rx * 0.7, haut - 14)} L ${pt(cx - rx * 0.7, haut - 14)} Z" fill="${nuance(tc, 0.35)}" ${o}/>`;
		case 'casquette': return `<path d="M ${pt(cx - rx - 6, haut + 60)} Q ${pt(cx - rx, haut - 40)} ${pt(cx, haut - 44)} Q ${pt(cx + rx, haut - 40)} ${pt(cx + rx + 6, haut + 60)} Z" fill="${tc}" ${o}/><path d="M ${pt(cx - rx * 0.2, haut + 56)} Q ${pt(cx - rx - 60, haut + 54)} ${pt(cx - rx - 90, haut + 76)} Q ${pt(cx - rx * 0.4, haut + 86)} ${pt(cx + rx * 0.3, haut + 62)} Z" fill="${nuance(tc, -0.25)}" ${o}/><circle cx="${cx}" cy="${haut - 40}" r="10" fill="${nuance(tc, -0.25)}" ${o}/>`;
		case 'beret': return `<path d="M ${pt(cx - rx - 20, haut + 40)} Q ${pt(cx - rx - 30, haut - 50)} ${pt(cx + 20, haut - 46)} Q ${pt(cx + rx + 50, haut - 30)} ${pt(cx + rx + 10, haut + 40)} Q ${pt(cx, haut + 56)} ${pt(cx - rx - 20, haut + 40)} Z" fill="${nuance(tc, -0.3)}" ${o}/><path d="M ${pt(cx + 6, haut - 46)} l 4 -18" ${o} stroke-linecap="round"/>`;
		case 'toque': return `<rect x="${cx - rx * 0.8}" y="${haut - 10}" width="${rx * 1.6}" height="60" rx="8" fill="#fbfbf8" ${o}/>` + nuage([[cx - rx * 0.85, haut - 6], [cx - rx * 1.05, haut - 90], [cx - rx * 0.4, haut - 150], [cx + rx * 0.4, haut - 150], [cx + rx * 1.05, haut - 90], [cx + rx * 0.85, haut - 6]], 30, '#fbfbf8');
		case 'bonnet': return `<path d="M ${pt(cx - rx - 8, haut + 56)} Q ${pt(cx - rx, haut - 60)} ${pt(cx, haut - 66)} Q ${pt(cx + rx, haut - 60)} ${pt(cx + rx + 8, haut + 56)} Z" fill="${tc}" ${o}/><rect x="${cx - rx - 14}" y="${haut + 30}" width="${rx * 2 + 28}" height="44" rx="18" fill="${nuance(tc, -0.2)}" ${o}/><circle cx="${cx}" cy="${haut - 74}" r="28" fill="#fbfbf8" ${o}/>`;
		default: return '';
	}
}

// ——— les têtes d'animaux et de robot ———
function teteAnimal(c, T, et) {
	const {cx, cy, rx, ry} = T, f = c.fourrure, cl = nuance(f, 0.55), fo = nuance(f, -0.3), o = `stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"`;
	let s = '';
	const or = {
		chat: `<path d="M ${pt(cx - rx + 10, cy - ry * 0.45)} L ${pt(cx - rx + 10, cy - ry - 60)} L ${pt(cx - rx * 0.25, cy - ry * 0.8)} Z M ${pt(cx + rx - 10, cy - ry * 0.45)} L ${pt(cx + rx - 10, cy - ry - 60)} L ${pt(cx + rx * 0.25, cy - ry * 0.8)} Z" fill="${f}" ${o}/><path d="M ${pt(cx - rx + 24, cy - ry * 0.6)} L ${pt(cx - rx + 24, cy - ry - 26)} L ${pt(cx - rx * 0.4, cy - ry * 0.85)} Z M ${pt(cx + rx - 24, cy - ry * 0.6)} L ${pt(cx + rx - 24, cy - ry - 26)} L ${pt(cx + rx * 0.4, cy - ry * 0.85)} Z" fill="#f2a6b8"/>`,
		renard: `<path d="M ${pt(cx - rx + 6, cy - ry * 0.4)} L ${pt(cx - rx - 10, cy - ry - 90)} L ${pt(cx - rx * 0.15, cy - ry * 0.85)} Z M ${pt(cx + rx - 6, cy - ry * 0.4)} L ${pt(cx + rx + 10, cy - ry - 90)} L ${pt(cx + rx * 0.15, cy - ry * 0.85)} Z" fill="${f}" ${o}/><path d="M ${pt(cx - rx + 14, cy - ry * 0.55)} L ${pt(cx - rx + 2, cy - ry - 50)} L ${pt(cx - rx * 0.32, cy - ry * 0.85)} Z M ${pt(cx + rx - 14, cy - ry * 0.55)} L ${pt(cx + rx - 2, cy - ry - 50)} L ${pt(cx + rx * 0.32, cy - ry * 0.85)} Z" fill="${TRAIT}" opacity=".8"/>`,
		chien: `<path d="M ${pt(cx - rx + 10, cy - ry * 0.7)} Q ${pt(cx - rx - 70, cy - ry * 0.6)} ${pt(cx - rx - 40, cy + ry * 0.5)} Q ${pt(cx - rx - 6, cy + ry * 0.4)} ${pt(cx - rx + 14, cy - ry * 0.1)} Z M ${pt(cx + rx - 10, cy - ry * 0.7)} Q ${pt(cx + rx + 70, cy - ry * 0.6)} ${pt(cx + rx + 40, cy + ry * 0.5)} Q ${pt(cx + rx + 6, cy + ry * 0.4)} ${pt(cx + rx - 14, cy - ry * 0.1)} Z" fill="${fo}" ${o}/>`,
		ours: `<circle cx="${cx - rx * 0.78}" cy="${cy - ry * 0.82}" r="44" fill="${f}" ${o}/><circle cx="${cx + rx * 0.78}" cy="${cy - ry * 0.82}" r="44" fill="${f}" ${o}/><circle cx="${cx - rx * 0.78}" cy="${cy - ry * 0.82}" r="22" fill="${cl}"/><circle cx="${cx + rx * 0.78}" cy="${cy - ry * 0.82}" r="22" fill="${cl}"/>`,
		lapin: `<path d="M ${pt(cx - 60, cy - ry * 0.8)} Q ${pt(cx - 110, cy - ry - 210)} ${pt(cx - 40, cy - ry - 200)} Q ${pt(cx - 10, cy - ry - 120)} ${pt(cx - 18, cy - ry * 0.85)} Z M ${pt(cx + 60, cy - ry * 0.8)} Q ${pt(cx + 110, cy - ry - 210)} ${pt(cx + 40, cy - ry - 200)} Q ${pt(cx + 10, cy - ry - 120)} ${pt(cx + 18, cy - ry * 0.85)} Z" fill="${f}" ${o}/><path d="M ${pt(cx - 54, cy - ry * 0.95)} Q ${pt(cx - 86, cy - ry - 170)} ${pt(cx - 44, cy - ry - 168)} Q ${pt(cx - 28, cy - ry - 110)} ${pt(cx - 32, cy - ry * 0.95)} Z M ${pt(cx + 54, cy - ry * 0.95)} Q ${pt(cx + 86, cy - ry - 170)} ${pt(cx + 44, cy - ry - 168)} Q ${pt(cx + 28, cy - ry - 110)} ${pt(cx + 32, cy - ry * 0.95)} Z" fill="#f2b6c4"/>`,
	}[c.espece] || '';
	s += or;
	s += `<path d="${formeVisage({visage: 'rond'}, T)}" fill="${f}" ${o}/>`;
	if (c.espece === 'renard') s += `<path d="M ${pt(cx - rx + 4, cy + 10)} Q ${pt(cx - rx * 0.4, cy + ry * 0.3)} ${pt(cx, cy + ry)} Q ${pt(cx + rx * 0.4, cy + ry * 0.3)} ${pt(cx + rx - 4, cy + 10)} Q ${pt(cx + rx * 0.4, cy + ry * 0.95)} ${pt(cx, cy + ry - 2)} Q ${pt(cx - rx * 0.4, cy + ry * 0.95)} ${pt(cx - rx + 4, cy + 10)} Z" fill="#fbf6ee"/>`;
	s += `<ellipse cx="${cx}" cy="${cy + 58}" rx="${rx * 0.52}" ry="${ry * 0.4}" fill="${cl}" stroke="${TRAIT}" stroke-width="${E - 2}"/>`;
	s += `<path d="M ${pt(cx - 20, cy + 26)} Q ${pt(cx, cy + 20)} ${pt(cx + 20, cy + 26)} Q ${pt(cx + 4, cy + 50)} ${pt(cx, cy + 50)} Q ${pt(cx - 4, cy + 50)} ${pt(cx - 20, cy + 26)} Z" fill="${TRAIT}"/>`;
	if (c.espece === 'chat' || c.espece === 'renard') s += `<path d="M ${pt(cx - 70, cy + 50)} l -70 -10 M ${pt(cx - 70, cy + 64)} l -72 8 M ${pt(cx + 70, cy + 50)} l 70 -10 M ${pt(cx + 70, cy + 64)} l 72 8" stroke="${TRAIT}" stroke-width="3.5" stroke-linecap="round"/>`;
	s = piece(s, 30) + piece(sourcils(c, T, et.expression) + yeux(c, T, et), 7) + piece(bouche(c, T, et, cy + 86), 4);
	if (c.joues === 'oui') s += `<ellipse cx="${cx - 92}" cy="${cy + 52}" rx="22" ry="13" fill="#ff7a8a" opacity=".35"/><ellipse cx="${cx + 92}" cy="${cy + 52}" rx="22" ry="13" fill="#ff7a8a" opacity=".35"/>`;
	return s;
}
function teteRobot(c, T, et) {
	const {cx, cy, rx, ry} = T, m = '#b9c3cf', o = `stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"`;
	const ouvert = Math.max(0.15, Math.min(1, et.yeux)), b = Math.max(0, Math.min(1, et.bouche));
	let s = `<path d="M ${pt(cx, cy - ry - 10)} L ${pt(cx, cy - ry - 70)}" ${o}/><circle cx="${cx}" cy="${cy - ry - 78}" r="16" fill="${c.couleur_tenue}" ${o}/>`;
	s += `<rect x="${cx - rx - 26}" y="${cy - 20}" width="30" height="70" rx="10" fill="${nuance(m, -0.2)}" ${o}/><rect x="${cx + rx - 4}" y="${cy - 20}" width="30" height="70" rx="10" fill="${nuance(m, -0.2)}" ${o}/>`;
	s += `<rect x="${cx - rx}" y="${cy - ry}" width="${rx * 2}" height="${ry * 2}" rx="56" fill="${m}" ${o}/>`;
	s += `<rect x="${cx - rx + 24}" y="${cy - ry + 40}" width="${rx * 2 - 48}" height="${ry * 2 - 90}" rx="34" fill="#132033" ${o}/>`;
	s = piece(s, 30);
	for (const k of [-1, 1]) s += `<ellipse cx="${cx + k * 50}" cy="${cy - 20}" rx="22" ry="${r1(26 * ouvert)}" fill="#39e0ff"/><ellipse cx="${cx + k * 50 + 6}" cy="${cy - 28}" rx="6" ry="${r1(7 * ouvert)}" fill="#fff" opacity=".8"/>`;
	for (let i = 0; i < 7; i++) { const h = 6 + b * 44 * (0.5 + 0.5 * Math.abs(Math.sin(i * 1.7 + (et.t || 0) * 18))); s += `<rect x="${cx - 63 + i * 18}" y="${r1(cy + 60 - h / 2)}" width="12" height="${r1(h)}" rx="5" fill="#39e0ff"/>`; }
	return s;
}

// ——— le corps et la tenue ———
function corps(c) {
	const enfant = c.silhouette === 'enfant', femme = c.silhouette === 'femme';
	const ep = enfant ? 112 : femme ? 120 : 138, bas = enfant ? 760 : 800, hanche = femme ? 128 : enfant ? 108 : 130;
	return {ep, bas, hanche, epY: 486, cou: 450};
}
function torse(c, K) {
	const {ep, bas, hanche, epY} = K, cx = 300;
	return `M ${pt(cx - 34, epY - 22)} Q ${pt(cx - ep + 6, epY - 18)} ${pt(cx - ep, epY + 30)} L ${pt(cx - hanche, bas - 34)} Q ${pt(cx - hanche, bas + 4)} ${pt(cx - hanche + 38, bas + 7)} Q ${pt(cx, bas + 14)} ${pt(cx + hanche - 38, bas + 7)} Q ${pt(cx + hanche, bas + 4)} ${pt(cx + hanche, bas - 34)} L ${pt(cx + ep, epY + 30)} Q ${pt(cx + ep - 6, epY - 18)} ${pt(cx + 34, epY - 22)} Z`;
}
function tenue(c, K) {
	const cx = 300, tc = c.couleur_tenue, fo = nuance(tc, -0.25), o = `stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"`;
	const T0 = torse(c, K), {bas, epY, ep} = K;
	let s = '';
	const couture = (x, y, w, h) => `<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="4" fill="none" stroke="${TRAIT}" stroke-width="2.5" stroke-dasharray="6 5" opacity=".45"/>`;
	const v = (fill, prof = 70) => `<path d="M ${pt(cx - 36, epY - 22)} L ${pt(cx, epY + prof)} L ${pt(cx + 36, epY - 22)} Z" fill="${fill}" ${o}/>`;
	switch (c.tenue) {
		case 'blouse': {
			const sous = c.couleur_tenue === '#f4f1ea' ? '#7fa7d8' : tc;
			s += `<path d="${T0}" fill="${sous}" ${o}/>`;
			s += `<path d="M ${pt(cx - 36, epY - 22)} Q ${pt(cx - ep + 6, epY - 18)} ${pt(cx - ep, epY + 30)} L ${pt(cx - ep - 6, bas + 92)} Q ${pt(cx - ep - 6, bas + 122)} ${pt(cx - ep + 24, bas + 122)} L ${pt(cx - 34, bas + 122)} Q ${pt(cx - 18, bas + 122)} ${pt(cx - 18, bas + 104)} L ${pt(cx - 18, epY + 140)} L ${pt(cx - 30, epY + 20)} Z M ${pt(cx + 36, epY - 22)} Q ${pt(cx + ep - 6, epY - 18)} ${pt(cx + ep, epY + 30)} L ${pt(cx + ep + 6, bas + 92)} Q ${pt(cx + ep + 6, bas + 122)} ${pt(cx + ep - 24, bas + 122)} L ${pt(cx + 34, bas + 122)} Q ${pt(cx + 18, bas + 122)} ${pt(cx + 18, bas + 104)} L ${pt(cx + 18, epY + 140)} L ${pt(cx + 30, epY + 20)} Z" fill="#fbfbf8" ${o}/>`;
			s += `<path d="M ${pt(cx - 30, epY + 20)} L ${pt(cx - 56, epY + 80)} L ${pt(cx - 18, epY + 140)} M ${pt(cx + 30, epY + 20)} L ${pt(cx + 56, epY + 80)} L ${pt(cx + 18, epY + 140)}" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linejoin="round" data-argile="creux"/>`;
			s += volume(`M ${pt(cx - ep, epY + 30)} L ${pt(cx - ep - 6, bas + 120)} L ${pt(cx + ep + 6, bas + 120)} L ${pt(cx + ep, epY + 30)} Z`, 0.8);
			s += `<rect x="${cx - ep + 22}" y="${bas - 30}" width="58" height="46" rx="6" fill="#f0efe9" ${o}/>${couture(cx - ep + 22, bas - 30, 58, 46)}<rect x="${cx + ep - 80}" y="${bas - 30}" width="58" height="46" rx="6" fill="#f0efe9" ${o}/>${couture(cx + ep - 80, bas - 30, 58, 46)}`;
			s += `<rect x="${cx + 50}" y="${epY + 96}" width="44" height="34" rx="5" fill="#f0efe9" stroke="${TRAIT}" stroke-width="4"/>`;
			s += `<circle cx="${cx - 24}" cy="${epY + 200}" r="7" fill="#e6e4dc" stroke="${TRAIT}" stroke-width="3"/><circle cx="${cx - 24}" cy="${epY + 260}" r="7" fill="#e6e4dc" stroke="${TRAIT}" stroke-width="3"/>`;
			s += `<path d="M ${pt(cx - ep + 14, epY + 150)} q 14 40 4 90 M ${pt(cx + ep - 14, epY + 150)} q -14 40 -4 90" fill="none" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round" opacity=".35"/>`;
			break;
		}
		case 'costume':
			s += `<path d="${T0}" fill="${tc}" ${o}/>` + v('#fbfbf8', 110);
			s += `<path d="M ${pt(cx - 36, epY - 22)} L ${pt(cx - 64, epY + 50)} L ${pt(cx - 4, epY + 116)} M ${pt(cx + 36, epY - 22)} L ${pt(cx + 64, epY + 50)} L ${pt(cx + 4, epY + 116)}" fill="none" stroke="${TRAIT}" stroke-width="5" stroke-linejoin="round" data-argile="creux"/>`;
			s += `<circle cx="${cx}" cy="${epY + 170}" r="8" fill="${fo}" stroke="${TRAIT}" stroke-width="3"/><circle cx="${cx}" cy="${epY + 220}" r="8" fill="${fo}" stroke="${TRAIT}" stroke-width="3"/>`;
			break;
		case 'chemise':
			s += `<path d="${T0}" fill="${tc}" ${o}/><path d="M ${pt(cx - 38, epY - 24)} L ${pt(cx - 4, epY + 26)} L ${pt(cx - 30, epY + 36)} Z M ${pt(cx + 38, epY - 24)} L ${pt(cx + 4, epY + 26)} L ${pt(cx + 30, epY + 36)} Z" fill="${nuance(tc, 0.3)}" ${o}/>`;
			for (let i = 0; i < 4; i++) s += `<circle cx="${cx}" cy="${epY + 60 + i * 56}" r="6" fill="#fff" stroke="${TRAIT}" stroke-width="3"/>`;
			s += `<path d="M ${pt(cx, epY + 30)} L ${pt(cx, bas)}" stroke="${TRAIT}" stroke-width="3" data-argile="creux"/>`;
			break;
		case 'pull':
			s += `<path d="${T0}" fill="${tc}" ${o}/><path d="M ${pt(cx - 40, epY - 22)} Q ${pt(cx, epY + 20)} ${pt(cx + 40, epY - 22)}" fill="${nuance(tc, -0.2)}" ${o}/>`;
			s += `<path d="M ${pt(cx - K.hanche + 4, bas - 30)} L ${pt(cx + K.hanche - 4, bas - 30)}" stroke="${nuance(tc, -0.3)}" stroke-width="6" stroke-dasharray="4 8"/>`;
			s += `<path d="M ${pt(cx - 80, epY + 120)} q 40 -20 80 0 q 40 20 80 0" fill="none" stroke="${nuance(tc, 0.35)}" stroke-width="10" stroke-linecap="round"/>`;
			break;
		case 'sweat':
			s += `<path d="M ${pt(cx - 80, epY - 10)} Q ${pt(cx, epY - 70)} ${pt(cx + 80, epY - 10)} Q ${pt(cx, epY + 30)} ${pt(cx - 80, epY - 10)} Z" fill="${fo}" ${o}/>`;
			s += `<path d="${T0}" fill="${tc}" ${o}/><path d="M ${pt(cx - 70, bas - 110)} L ${pt(cx + 70, bas - 110)} L ${pt(cx + 90, bas - 30)} L ${pt(cx - 90, bas - 30)} Z" fill="${fo}" ${o}/>`;
			s += `<path d="M ${pt(cx - 16, epY - 4)} l -4 70 M ${pt(cx + 16, epY - 4)} l 4 70" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
			break;
		case 'tablier':
			s += `<path d="${T0}" fill="#fbfbf8" ${o}/><path d="M ${pt(cx - 70, epY + 20)} L ${pt(cx + 70, epY + 20)} L ${pt(cx + 92, bas + 110)} L ${pt(cx - 92, bas + 110)} Z" fill="${tc}" ${o}/><path d="M ${pt(cx - 70, epY + 20)} L ${pt(cx - 40, epY - 24)} M ${pt(cx + 70, epY + 20)} L ${pt(cx + 40, epY - 24)}" stroke="${tc}" stroke-width="10" stroke-linecap="round"/><rect x="${cx - 44}" y="${epY + 130}" width="88" height="60" rx="8" fill="${nuance(tc, -0.2)}" ${o}/>`;
			break;
		case 'robe':
			s += `<path d="M ${pt(cx - 34, epY - 22)} Q ${pt(cx - K.ep + 6, epY - 18)} ${pt(cx - K.ep, epY + 30)} L ${pt(cx - 92, epY + 200)} L ${pt(cx - 150, bas + 120)} Q ${pt(cx, bas + 150)} ${pt(cx + 150, bas + 120)} L ${pt(cx + 92, epY + 200)} L ${pt(cx + K.ep, epY + 30)} Q ${pt(cx + K.ep - 6, epY - 18)} ${pt(cx + 34, epY - 22)} Z" fill="${tc}" ${o}/>`;
			s += `<path d="M ${pt(cx - 92, epY + 200)} Q ${pt(cx, epY + 220)} ${pt(cx + 92, epY + 200)}" fill="none" stroke="${nuance(tc, -0.3)}" stroke-width="10"/><path d="M ${pt(cx - 40, epY - 22)} Q ${pt(cx, epY + 30)} ${pt(cx + 40, epY - 22)}" fill="${c.peau}" ${o}/>`;
			break;
		case 'salopette':
			s += `<path d="${T0}" fill="#fbfbf8" ${o}/><path d="M ${pt(cx - 76, epY + 90)} L ${pt(cx + 76, epY + 90)} L ${pt(cx + K.hanche + 4, bas + 120)} L ${pt(cx - K.hanche - 4, bas + 120)} Z" fill="${tc}" ${o}/><path d="M ${pt(cx - 64, epY + 94)} L ${pt(cx - 60, epY - 20)} M ${pt(cx + 64, epY + 94)} L ${pt(cx + 60, epY - 20)}" stroke="${tc}" stroke-width="16" stroke-linecap="round"/><circle cx="${cx - 62}" cy="${epY + 100}" r="9" fill="#e8c66a" stroke="${TRAIT}" stroke-width="3"/><circle cx="${cx + 62}" cy="${epY + 100}" r="9" fill="#e8c66a" stroke="${TRAIT}" stroke-width="3"/>`;
			break;
		case 'uniforme':
			s += `<path d="${T0}" fill="${tc}" ${o}/>` + v(nuance(tc, -0.35), 40);
			for (let i = 0; i < 4; i++) s += `<circle cx="${cx - 34}" cy="${epY + 70 + i * 54}" r="8" fill="#e8c66a" stroke="${TRAIT}" stroke-width="3"/><circle cx="${cx + 34}" cy="${epY + 70 + i * 54}" r="8" fill="#e8c66a" stroke="${TRAIT}" stroke-width="3"/>`;
			s += `<rect x="${cx - K.ep - 6}" y="${epY - 14}" width="70" height="22" rx="8" fill="#e8c66a" ${o}/><rect x="${cx + K.ep - 64}" y="${epY - 14}" width="70" height="22" rx="8" fill="#e8c66a" ${o}/>`;
			break;
		default:   // t-shirt
			s += `<path d="${T0}" fill="${tc}" ${o}/><path d="M ${pt(cx - 40, epY - 22)} Q ${pt(cx, epY + 26)} ${pt(cx + 40, epY - 22)}" fill="${c.espece === 'humain' ? c.peau : c.fourrure}" ${o}/>`;
	}
	if (c.tenue !== 'blouse') s += volume(T0, 0.9);
	return s;
}
function accessoire(c, K) {
	const cx = 300, y = K.epY, o = `stroke="${TRAIT}" stroke-width="${E - 1}" stroke-linejoin="round"`, a = c.couleur_tenue === '#c23b3b' ? '#2f5aa8' : '#c23b3b';
	switch (c.accessoire) {
		case 'noeud_papillon': return `<path d="M ${pt(cx, y + 6)} L ${pt(cx - 48, y - 18)} L ${pt(cx - 48, y + 32)} Z M ${pt(cx, y + 6)} L ${pt(cx + 48, y - 18)} L ${pt(cx + 48, y + 32)} Z" fill="${a}" ${o}/><circle cx="${cx}" cy="${y + 6}" r="12" fill="${nuance(a, -0.25)}" ${o}/>`;
		case 'cravate': return `<path d="M ${pt(cx - 16, y - 6)} L ${pt(cx + 16, y - 6)} L ${pt(cx + 10, y + 16)} L ${pt(cx + 26, y + 190)} L ${pt(cx, y + 222)} L ${pt(cx - 26, y + 190)} L ${pt(cx - 10, y + 16)} Z" fill="${a}" ${o}/>`;
		case 'foulard': return `<path d="M ${pt(cx - 70, y - 26)} Q ${pt(cx, y + 30)} ${pt(cx + 70, y - 26)} L ${pt(cx + 60, y + 6)} Q ${pt(cx, y + 60)} ${pt(cx - 60, y + 6)} Z" fill="${a}" ${o}/><path d="M ${pt(cx + 10, y + 30)} L ${pt(cx + 40, y + 120)} L ${pt(cx + 4, y + 100)} Z" fill="${a}" ${o}/>`;
		case 'stylo': return `<rect x="${cx + 62}" y="${y + 70}" width="12" height="58" rx="5" fill="#2f5aa8" ${o}/><rect x="${cx + 80}" y="${y + 76}" width="10" height="52" rx="4" fill="#c23b3b" ${o}/>`;
		case 'collier': return `<path d="M ${pt(cx - 60, y - 16)} Q ${pt(cx, y + 60)} ${pt(cx + 60, y - 16)}" fill="none" stroke="#e8c66a" stroke-width="6"/><circle cx="${cx}" cy="${y + 26}" r="14" fill="#7fd1e8" ${o}/>`;
		default: return '';
	}
}

// ——— les bras ———
// angles en degrés : 0 = pendant le long du corps, 90 = à l'horizontale vers l'extérieur, 180 = tout droit vers le haut
function bras(c, K, cote, haut, avant, main) {
	const ep = K.ep - 14, sx = 300 + cote * ep, sy = K.epY + 18, L1 = c.silhouette === 'enfant' ? 108 : 128, L2 = c.silhouette === 'enfant' ? 100 : 118;
	const a1 = haut * Math.PI / 180, a2 = avant * Math.PI / 180;
	const ex = sx + cote * Math.sin(a1) * L1, ey = sy + Math.cos(a1) * L1;
	const hx = ex + cote * Math.sin(a2) * L2, hy = ey + Math.cos(a2) * L2;
	const manche = c.tenue === 'blouse' ? '#fbfbf8' : c.tenue === 'tablier' || c.tenue === 'salopette' ? '#fbfbf8' : c.espece === 'robot' && c.tenue === 'tshirt' ? '#b9c3cf' : c.couleur_tenue;
	const peau = c.espece === 'humain' ? c.peau : c.espece === 'robot' ? '#b9c3cf' : c.fourrure;
	const court = c.tenue === 'tshirt' || c.tenue === 'robe' || c.tenue === 'tablier';
	const w = c.silhouette === 'enfant' ? 40 : 46;
	const reflet = (x0, y0, x1, y1, ww) => `<path d="M ${pt(x0 - ww * 0.22, y0)} L ${pt(x1 - ww * 0.22, y1)}" stroke="#fff" stroke-width="${ww * 0.18}" stroke-linecap="round" opacity=".22"/><path d="M ${pt(x0 + ww * 0.24, y0)} L ${pt(x1 + ww * 0.24, y1)}" stroke="#000" stroke-width="${ww * 0.16}" stroke-linecap="round" opacity=".14"/>`;
	let s = `<path d="M ${pt(sx, sy)} L ${pt(ex, ey)}" stroke="${TRAIT}" stroke-width="${w + 12}" stroke-linecap="round"/><path d="M ${pt(sx, sy)} L ${pt(ex, ey)}" stroke="${manche}" stroke-width="${w}" stroke-linecap="round"/>` + reflet(sx, sy, ex, ey, w);
	s += `<path d="M ${pt(ex, ey)} L ${pt(hx, hy)}" stroke="${TRAIT}" stroke-width="${w + 8}" stroke-linecap="round"/><path d="M ${pt(ex, ey)} L ${pt(hx, hy)}" stroke="${court ? peau : manche}" stroke-width="${w - 4}" stroke-linecap="round"/>` + reflet(ex, ey, hx, hy, w - 4);
	if (!court) s += `<circle cx="${r1(hx - cote * Math.sin(a2) * 10)}" cy="${r1(hy - Math.cos(a2) * 10)}" r="${w / 2 - 1}" fill="${nuance(manche, -0.12)}" stroke="${TRAIT}" stroke-width="4"/>`;
	// la main : paume, quatre doigts et un pouce, tournée dans le sens de l'avant-bras
	const ang = main === 'index' || main === 'pouce' ? 180 : Math.atan2(-cote * Math.sin(a2), Math.cos(a2)) * 180 / Math.PI;
	s += `<g transform="translate(${r1(hx)} ${r1(hy)}) rotate(${r1(ang)}) scale(${cote * 1.4} 1.4)" data-bloc="8">${dessinMain(main, peau)}</g>`;
	// la manche : un pli au coude et le poignet
	if (!court) s += `<path d="M ${pt(ex - 14, ey - 6)} q 10 8 22 2" fill="none" stroke="${TRAIT}" stroke-width="3.5" stroke-linecap="round" opacity=".5"/>`;
	return s;
}

/** une main de dessin animé dans son repère : le poignet en (0, 0), les doigts vers le bas (+y), le pouce vers +x */
export function dessinMain(type, peau) {
	const o = `fill="${peau}" stroke="${TRAIT}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
	const doigt = (x, y, ang, L, w = 13) => { const a = ang * Math.PI / 180, x2 = x + Math.sin(a) * L, y2 = y + Math.cos(a) * L;
		return `<path d="M ${pt(x, y)} L ${pt(x2, y2)}" stroke="${TRAIT}" stroke-width="${w + 9}" stroke-linecap="round"/><path d="M ${pt(x, y)} L ${pt(x2, y2)}" stroke="${peau}" stroke-width="${w}" stroke-linecap="round"/><path d="M ${pt(x2 - Math.sin(a) * 5 - 3, y2 - Math.cos(a) * 5)} l 5 0" stroke="${nuance(peau, -0.25)}" stroke-width="3" stroke-linecap="round"/>`; };
	const paume = `<path d="M -21 4 Q -26 30 -15 46 Q 0 54 17 46 Q 27 30 22 4 Q 0 -4 -21 4 Z" ${o}/>` + `<path d="M -21 4 Q -26 30 -15 46 Q 0 54 17 46 Q 27 30 22 4 Q 0 -4 -21 4 Z" fill="url(#${U}vol)"/>`;
	const pouceSur = `<path d="M 18 18 Q 4 30 -8 30" stroke="${TRAIT}" stroke-width="22" stroke-linecap="round" fill="none"/><path d="M 18 18 Q 4 30 -8 30" stroke="${peau}" stroke-width="13" stroke-linecap="round" fill="none"/>`;
	const replies = `<path d="M -14 40 q 7 7 14 0 q 7 7 14 0" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linecap="round" data-argile="creux"/>`;
	if (type === 'ouverte') return doigt(-14, 40, -16, 26, 14) + doigt(-5, 45, -5, 31, 14) + doigt(5, 45, 5, 30, 14) + doigt(14, 40, 16, 25, 14) + paume + doigt(20, 16, 42, 24, 15) + `<path d="M -8 24 q 9 7 18 0" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="3" stroke-linecap="round"/>`;
	if (type === 'pointe' || type === 'index') return paume + doigt(-8, 42, 0, 40, 14) + `<path d="M 0 42 q 6 6 12 0 q 4 4 8 -2" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linecap="round" data-argile="creux"/>` + pouceSur;
	if (type === 'pouce') return doigt(14, 34, 8, 26, 15) + paume + `<path d="M -18 20 q 8 -6 16 0 M -18 32 q 8 -6 16 0" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linecap="round" data-argile="creux"/>`;
	// le poing (ou la main au repos)
	return paume + replies + pouceSur;
}

/** les poses : [haut, avant, main] pour le bras gauche (de l'image) puis le droit ; `cote` = côté où il montre (-1 gauche, 1 droite) */
export function anglesPose(pose, cote = 1, t = 0) {
	const osc = Math.sin(t * 5.2) * 6, osc2 = Math.sin(t * 4.1 + 1) * 7;
	const repos = [10, 6, 'poing'], parle = [24 + osc, -60 + osc2, 'ouverte'];
	const P = {
		repos: [repos, repos],
		parle: [parle, [18 - osc, 30 + osc2 * 0.4, 'ouverte']],
		montre: [[100 + osc * 0.3, 118, 'pointe'], repos],
		explique: [[56 + osc, 108 + osc2, 'ouverte'], [22 - osc, -40 - osc2, 'ouverte']],
		bras_ouverts: [[78 + osc * 0.5, 112, 'ouverte'], [78 - osc * 0.5, 112, 'ouverte']],
		index: [[30 + osc * 0.4, 168, 'index'], repos],
		pouce: [[36, 150, 'pouce'], repos],
		reflechit: [[30, -128, 'poing'], [18, -50, 'poing']],
		haussement: [[60, -30, 'ouverte'], [60, -30, 'ouverte']],
	};
	const [montreur, autre] = P[pose] || P.parle;
	return cote > 0 ? {droit: montreur, gauche: autre} : {gauche: montreur, droit: autre};
}

// ——— les gestes du quotidien (depuis 3.01) ———
// Un geste dit où vont les mains (des points du cadre 600 × 1000 : le coude se plie tout seul), leur forme, les objets
// tenus (dessinés sous les mains), les jambes (debout, marche, course, assis), le mouvement du corps et, pour la cuisine,
// le bricolage ou la voiture, le meuble devant lui (comptoir, établi, tableau de bord). t = secondes.
const RAD = Math.PI / 180;
const ondule = (t, f, ph = 0) => Math.sin(t * f + ph);
const impulsion = (t, periode, haut = 0.45) => { const u = (t % periode) / periode; return u < haut ? Math.sin(u / haut * Math.PI) : 0; };
const lisser = (x) => x * x * (3 - 2 * x);
/** les angles [haut, avant] (ceux de bras()) qui amènent le poignet en (x, y) ; coude : 'bas', 'haut' ou 'dehors' */
function versPoignet(c, K, cote, x, y, coude = 'bas') {
	const ep = K.ep - 14, sx = 300 + cote * ep, sy = K.epY + 18, L1 = c.silhouette === 'enfant' ? 108 : 128, L2 = c.silhouette === 'enfant' ? 100 : 118;
	const dx = x - sx, dy = y - sy, d0 = Math.hypot(dx, dy) || 1;
	const d = Math.max(Math.abs(L1 - L2) + 2, Math.min(L1 + L2 - 2, d0));
	const base = Math.atan2(dx, dy), a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
	const L = [base + a, base - a].map((t1) => ({t1, ex: sx + Math.sin(t1) * L1, ey: sy + Math.cos(t1) * L1}));
	// le coude part vers l'extérieur (jamais les bras croisés) ; 'bas' le veut aussi plutôt bas, 'haut' plutôt haut
	const note = (u) => coude === 'haut' ? -u.ey + 0.6 * cote * u.ex : coude === 'dehors' ? cote * u.ex : u.ey + 0.9 * cote * u.ex;
	L.sort((u, v) => note(v) - note(u));
	const e = L[0], tx = sx + dx / d0 * d, ty = sy + dy / d0 * d, t2 = Math.atan2(tx - e.ex, ty - e.ey);
	const conv = (t) => Math.atan2(cote * Math.sin(t), Math.cos(t)) / RAD;
	return [conv(e.t1), conv(t2)];
}
/** le poignet et la direction de l'avant-bras pour des angles donnés (la même géométrie que bras()) */
function poignet(c, K, cote, haut, avant) {
	const ep = K.ep - 14, sx = 300 + cote * ep, sy = K.epY + 18, L1 = c.silhouette === 'enfant' ? 108 : 128, L2 = c.silhouette === 'enfant' ? 100 : 118;
	const a1 = haut * RAD, a2 = avant * RAD, ex = sx + cote * Math.sin(a1) * L1, ey = sy + Math.cos(a1) * L1;
	return {x: ex + cote * Math.sin(a2) * L2, y: ey + Math.cos(a2) * L2, dx: cote * Math.sin(a2), dy: Math.cos(a2)};
}
/** la main qui tient un point : on vise le poignet un peu avant la prise, dans le sens de l'avant-bras */
function prise(c, K, cote, x, y, coude, main) {
	const r = 42;
	let a = versPoignet(c, K, cote, x, y, coude);
	for (let i = 0; i < 4; i++) { const p = poignet(c, K, cote, a[0], a[1]); a = versPoignet(c, K, cote, x - p.dx * r, y - p.dy * r, coude); }
	return [...a, main];
}
const O = (w = 5) => `stroke="${TRAIT}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const baton = (x1, y1, x2, y2, w, coul) => `<path d="M ${pt(x1, y1)} L ${pt(x2, y2)}" stroke="${TRAIT}" stroke-width="${w + 10}" stroke-linecap="round"/><path d="M ${pt(x1, y1)} L ${pt(x2, y2)}" stroke="${coul}" stroke-width="${w}" stroke-linecap="round"/>`;
const tourne = (x, y, deg, s) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)})">${s}</g>`;
const vapeur = (x, y, t, n = 3) => Array.from({length: n}, (_, i) => { const u = (t * 0.6 + i / n) % 1;
	return `<path d="M ${pt(x - 30 + i * 30 + Math.sin(u * 7 + i) * 10, y - u * 120)} q 14 -20 0 -40 q -14 -20 0 -40" fill="none" stroke="#fff" stroke-width="${r1(9 - u * 5)}" stroke-linecap="round" opacity="${r1((1 - u) * 0.75)}"/>`; }).join('');
const bulles = (x, y, t, n = 5, r = 12) => Array.from({length: n}, (_, i) => { const u = (t * 0.7 + i / n) % 1, bx = x + Math.sin(i * 2.1 + t) * 40, by = y - u * 110;
	return `<circle cx="${r1(bx)}" cy="${r1(by)}" r="${r1(r * (0.5 + (i % 3) * 0.3))}" fill="#e8f6ff" fill-opacity=".55" stroke="#9cc9e6" stroke-width="3" opacity="${r1(1 - u)}"/><circle cx="${r1(bx - 3)}" cy="${r1(by - 4)}" r="3" fill="#fff" opacity="${r1(1 - u)}"/>`; }).join('');
const etoile = (x, y, r, coul = '#ffd23f', op = 1) => `<path d="M ${pt(x, y - r)} L ${pt(x + r * 0.28, y - r * 0.28)} L ${pt(x + r, y)} L ${pt(x + r * 0.28, y + r * 0.28)} L ${pt(x, y + r)} L ${pt(x - r * 0.28, y + r * 0.28)} L ${pt(x - r, y)} L ${pt(x - r * 0.28, y - r * 0.28)} Z" fill="${coul}" ${O(3)} opacity="${r1(op)}"/>`;
// ——— les meubles devant le personnage (ils cachent ses jambes) ———
const COMPTOIR = 760;
function comptoir(sorte) {
	if (sorte === 'bord') {   // le tableau de bord d'une voiture
		return `<path d="M -40 ${COMPTOIR + 10} Q 300 ${COMPTOIR - 40} 640 ${COMPTOIR + 10} L 640 1040 L -40 1040 Z" fill="#2f3440" ${O(6)}/><path d="M -40 ${COMPTOIR + 30} Q 300 ${COMPTOIR - 18} 640 ${COMPTOIR + 30}" fill="none" stroke="#4a5162" stroke-width="10"/>`
			+ `<rect x="70" y="${COMPTOIR + 40}" width="90" height="40" rx="10" fill="#1d2129" ${O(4)}/><rect x="440" y="${COMPTOIR + 40}" width="90" height="40" rx="10" fill="#1d2129" ${O(4)}/><circle cx="485" cy="${COMPTOIR + 60}" r="9" fill="#39e0ff"/>`;
	}
	const bois = sorte === 'etabli', dessus = bois ? '#c98f56' : '#efe8dc', face = bois ? '#a8713f' : '#86a993';
	let s = `<rect x="-40" y="${COMPTOIR}" width="680" height="300" fill="${face}" ${O(6)}/><rect x="-40" y="${COMPTOIR - 8}" width="680" height="30" rx="8" fill="${dessus}" ${O(6)}/>`;
	if (!bois) s += `<rect x="40" y="${COMPTOIR + 50}" width="230" height="200" rx="12" fill="none" stroke="${nuance(face, -0.25)}" stroke-width="6"/><rect x="330" y="${COMPTOIR + 50}" width="230" height="200" rx="12" fill="none" stroke="${nuance(face, -0.25)}" stroke-width="6"/><rect x="240" y="${COMPTOIR + 130}" width="14" height="50" rx="6" fill="#d9d2c8" ${O(3)}/><rect x="346" y="${COMPTOIR + 130}" width="14" height="50" rx="6" fill="#d9d2c8" ${O(3)}/>`;
	else for (let i = 0; i < 5; i++) s += `<path d="M -40 ${COMPTOIR + 50 + i * 40} L 640 ${COMPTOIR + 50 + i * 40}" stroke="${nuance(face, -0.2)}" stroke-width="4"/>`;
	return s;
}
// ——— les objets ———
const OBJ = {
	poele: (x, y, inc = 0) => tourne(x, y, inc, `<rect x="-200" y="-10" width="130" height="20" rx="9" fill="#5a3a24" ${O()}/><ellipse cx="0" cy="6" rx="92" ry="30" fill="#2b2c30" ${O()}/><ellipse cx="0" cy="0" rx="80" ry="22" fill="#3d3f46"/><ellipse cx="-20" cy="-6" rx="30" ry="6" fill="#fff" opacity=".18"/>`),
	feu: (x, y, t) => `<ellipse cx="${x}" cy="${y}" rx="96" ry="14" fill="#18181b" ${O(4)}/>` + [-50, -20, 10, 40].map((k, i) => `<path d="M ${pt(x + k, y)} q 6 ${r1(-18 - 8 * ondule(t, 17, i))} 12 0 Z" fill="#ff7a2a" stroke="#ffb347" stroke-width="2"/>`).join(''),
	spatule: (x1, y1, x2, y2) => baton(x1, y1, x2, y2, 10, '#c99a62') + tourne(x2, y2, Math.atan2(y2 - y1, x2 - x1) / RAD - 90, `<rect x="-22" y="-6" width="44" height="34" rx="8" fill="#d9a86c" ${O(4)}/>`),
	casserole: (x, y) => `<rect x="${x - 150}" y="${y - 8}" width="60" height="18" rx="8" fill="#2b2c30" ${O()}/><path d="M ${x - 96} ${y - 30} L ${x + 96} ${y - 30} L ${x + 86} ${y + 40} Q ${x} ${y + 54} ${x - 86} ${y + 40} Z" fill="#c23b3b" ${O()}/>${volume(`M ${x - 96} ${y - 30} L ${x + 96} ${y - 30} L ${x + 86} ${y + 40} Q ${x} ${y + 54} ${x - 86} ${y + 40} Z`)}<ellipse cx="${x}" cy="${y - 30}" rx="96" ry="20" fill="#e0533f" ${O()}/><ellipse cx="${x}" cy="${y - 28}" rx="80" ry="13" fill="#f0a63a"/>`,
	louche: (x1, y1, x2, y2) => baton(x1, y1, x2, y2, 10, '#b9c3cf'),
	planche: (x, y) => `<rect x="${x - 140}" y="${y - 16}" width="280" height="22" rx="10" fill="#d9a86c" ${O()}/><circle cx="${x + 120}" cy="${y - 5}" r="6" fill="#a8713f"/>`,
	carotte: (x, y, L) => `<path d="M ${pt(x, y - 14)} L ${pt(x + L, y - 4)} L ${pt(x, y + 6)} Z" fill="#f07f22" ${O(4)}/><path d="M ${pt(x - 4, y - 8)} l -26 -16 M ${pt(x - 4, y - 4)} l -30 -2 M ${pt(x - 4, y)} l -24 12" stroke="#3f7a3a" stroke-width="7" stroke-linecap="round"/>`,
	rondelles: (x, y, n) => Array.from({length: n}, (_, i) => `<ellipse cx="${x + i * 22}" cy="${y}" rx="10" ry="6" fill="#f59a3a" ${O(3)}/>`).join(''),
	couteau: (x, y, deg) => tourne(x, y, deg, `<rect x="-9" y="-10" width="18" height="46" rx="6" fill="#3a2a24" ${O(4)}/><path d="M -10 36 L 10 36 L 8 120 Q -2 128 -10 116 Z" fill="#dfe4ea" ${O(4)}/>`),
	cuillere: (x, y, deg) => tourne(x, y, deg, `<rect x="-6" y="-10" width="12" height="90" rx="6" fill="#b9c3cf" ${O(4)}/><ellipse cx="0" cy="92" rx="16" ry="22" fill="#d4dae1" ${O(4)}/>`),
	balai: (xh, yh, xb, yb) => baton(xh, yh, xb, yb, 12, '#c99a62') + tourne(xb, yb, Math.atan2(yb - yh, xb - xh) / RAD - 90, `<path d="M -16 -6 L 16 -6 L 50 62 L -50 62 Z" fill="#e3c26a" ${O()}/><path d="M -30 30 L -36 60 M -10 30 L -12 60 M 10 30 L 12 60 M 30 30 L 36 60" stroke="#b8963c" stroke-width="4"/><rect x="-20" y="-14" width="40" height="18" rx="6" fill="#c23b3b" ${O(4)}/>`),
	poussiere: (x, y, t) => Array.from({length: 4}, (_, i) => { const u = (t * 0.9 + i / 4) % 1; return `<circle cx="${r1(x + (i - 1.5) * 26 + u * 30 * (i % 2 ? 1 : -1))}" cy="${r1(y - u * 50)}" r="${r1(8 + u * 14)}" fill="#cbbfae" opacity="${r1((1 - u) * 0.6)}"/>`; }).join(''),
	aspirateur: (xh, yh, xn, yn, t) => `<path d="M ${pt(xh - 10, yh + 60)} C ${pt(xh - 120, yh + 260)} ${pt(120, 900)} ${pt(110, 920)}" fill="none" stroke="${TRAIT}" stroke-width="24"/><path d="M ${pt(xh - 10, yh + 60)} C ${pt(xh - 120, yh + 260)} ${pt(120, 900)} ${pt(110, 920)}" fill="none" stroke="#5a6372" stroke-width="14" stroke-dasharray="10 6"/>`
		+ `<rect x="20" y="880" width="150" height="90" rx="40" fill="#e0533f" ${O()}/><circle cx="60" cy="970" r="16" fill="#2b2c30" ${O(4)}/><circle cx="135" cy="970" r="16" fill="#2b2c30" ${O(4)}/><rect x="50" y="895" width="60" height="18" rx="8" fill="#fff" opacity=".35"/>`
		+ baton(xh, yh, xn, yn - 20, 12, '#b9c3cf') + `<rect x="${xn - 60}" y="${yn - 24}" width="120" height="30" rx="10" fill="#3a3f4b" ${O()}/>`,
	chiffon: (x, y) => `<path d="M ${pt(x - 34, y - 26)} q 34 -14 68 0 q 8 28 -2 54 q -34 12 -66 0 q -8 -28 0 -54 Z" fill="#4aa3ff" ${O(4)}/><path d="M ${pt(x - 20, y - 4)} q 20 8 40 0" stroke="#fff" stroke-width="4" fill="none" opacity=".5"/>`,
	pulverisateur: (x, y) => `<rect x="${x - 26}" y="${y - 20}" width="52" height="90" rx="14" fill="#5ad1a0" ${O()}/><path d="M ${x - 14} ${y - 20} L ${x - 14} ${y - 46} L ${x + 30} ${y - 46} L ${x + 40} ${y - 34} L ${x + 14} ${y - 34} L ${x + 14} ${y - 20} Z" fill="#f4f1ea" ${O(4)}/><rect x="${x - 16}" y="${y + 10}" width="32" height="34" rx="6" fill="#fff" opacity=".6"/>`,
	assiette: (x, y, deg = 0, plat = false) => tourne(x, y, deg, plat ? `<ellipse cx="0" cy="0" rx="86" ry="26" fill="#fbfbf8" ${O()}/><ellipse cx="0" cy="-2" rx="58" ry="15" fill="#efeae0"/><circle cx="-14" cy="-6" r="13" fill="#7cc46a" ${O(3)}/><circle cx="12" cy="-4" r="11" fill="#e0533f" ${O(3)}/>`
		: `<ellipse cx="0" cy="0" rx="30" ry="80" fill="#fbfbf8" ${O()}/><ellipse cx="0" cy="0" rx="20" ry="56" fill="#efeae0"/>`),
	eponge: (x, y) => `<rect x="${x - 30}" y="${y - 20}" width="60" height="40" rx="8" fill="#ffd23f" ${O(4)}/><rect x="${x - 30}" y="${y - 20}" width="60" height="14" rx="6" fill="#5ad1a0" ${O(4)}/>`,
	livre: (x, y, t) => { const tour = (t % 4) / 4, k = tour > 0.8 ? Math.cos((tour - 0.8) / 0.2 * Math.PI) : 1;
		return `<path d="M ${x} ${y - 70} Q ${x - 60} ${y - 84} ${x - 130} ${y - 70} L ${x - 130} ${y + 76} Q ${x - 60} ${y + 62} ${x} ${y + 76} Q ${x + 60} ${y + 62} ${x + 130} ${y + 76} L ${x + 130} ${y - 70} Q ${x + 60} ${y - 84} ${x} ${y - 70} Z" fill="#2f5aa8" ${O()}/>`
			+ `<path d="M ${x} ${y - 62} Q ${x - 56} ${y - 74} ${x - 118} ${y - 62} L ${x - 118} ${y + 66} Q ${x - 56} ${y + 54} ${x} ${y + 66} Z" fill="#fbf6e8" ${O(4)}/><path d="M ${x} ${y - 62} Q ${x + 56} ${y - 74} ${x + 118} ${y - 62} L ${x + 118} ${y + 66} Q ${x + 56} ${y + 54} ${x} ${y + 66} Z" fill="#fbf6e8" ${O(4)}/>`
			+ [0, 1, 2, 3, 4].map((i) => `<path d="M ${x - 100} ${y - 36 + i * 22} l 80 -4 M ${x + 20} ${y - 40 + i * 22} l 80 4" stroke="#b9b2a0" stroke-width="4" stroke-linecap="round"/>`).join('')
			+ (k < 1 ? `<path d="M ${x} ${y - 62} Q ${r1(x + 56 * k)} ${y - 74} ${r1(x + 118 * k)} ${y - 62} L ${r1(x + 118 * k)} ${y + 66} Q ${r1(x + 56 * k)} ${y + 54} ${x} ${y + 66} Z" fill="#fffdf6" ${O(4)}/>` : ''); },
	carnet: (x, y, n) => `<rect x="${x - 70}" y="${y - 90}" width="140" height="180" rx="10" fill="#fffdf6" ${O()}/><path d="M ${x - 70} ${y - 90} L ${x + 70} ${y - 90}" stroke="#c23b3b" stroke-width="12"/>` + Array.from({length: n}, (_, i) => `<path d="M ${x - 52} ${y - 56 + i * 24} q 20 -8 40 0 t 40 0 t 24 0" fill="none" stroke="#2f5aa8" stroke-width="4" stroke-linecap="round"/>`).join(''),
	stylo: (x, y, deg) => tourne(x, y, deg, `<rect x="-7" y="-20" width="14" height="80" rx="6" fill="#2f5aa8" ${O(4)}/><path d="M -7 60 L 7 60 L 0 78 Z" fill="#e8d1a8" ${O(3)}/>`),
	telephone: (x, y, deg) => tourne(x, y, deg, `<rect x="-24" y="-46" width="48" height="92" rx="10" fill="#2b2c30" ${O()}/><rect x="-17" y="-36" width="34" height="68" rx="5" fill="#39a0e0"/>`),
	smartphone: (x, y, t) => `<rect x="${x - 40}" y="${y - 70}" width="80" height="140" rx="14" fill="#2b2c30" ${O()}/><rect x="${x - 32}" y="${y - 58}" width="64" height="112" rx="6" fill="#bfe6ff"/>` + [0, 1, 2].map((i) => `<rect x="${x - 26}" y="${r1(y - 50 + i * 34 - ((t * 30) % 34))}" width="52" height="26" rx="5" fill="${['#ff8fc0', '#5ad1a0', '#ffd23f'][i]}" opacity=".85"/>`).join(''),
	ordinateur: (x, y) => `<path d="M ${x - 130} ${y} L ${x + 130} ${y} L ${x + 120} ${y - 150} L ${x - 120} ${y - 150} Z" fill="#c9ced6" ${O()}/>${volume(`M ${x - 130} ${y} L ${x + 130} ${y} L ${x + 120} ${y - 150} L ${x - 120} ${y - 150} Z`)}<circle cx="${x}" cy="${y - 76}" r="16" fill="#f4f1ea" ${O(3)}/><rect x="${x - 150}" y="${y - 2}" width="300" height="16" rx="6" fill="#9aa1ac" ${O(4)}/>`,
	tasse: (x, y, deg) => tourne(x, y, deg, `<path d="M 30 -14 q 34 0 30 26 q -4 22 -32 18" fill="none" stroke="${TRAIT}" stroke-width="16"/><path d="M 30 -14 q 34 0 30 26 q -4 22 -32 18" fill="none" stroke="#fbfbf8" stroke-width="8"/><path d="M -36 -40 L 36 -40 L 30 40 Q 0 50 -30 40 Z" fill="#fbfbf8" ${O()}/><path d="M -36 -24 L 36 -24" stroke="#c23b3b" stroke-width="10"/><ellipse cx="0" cy="-40" rx="36" ry="9" fill="#6b3f22" ${O(4)}/>`),
	fourchette: (x, y, deg) => tourne(x, y, deg, `<rect x="-6" y="-10" width="12" height="80" rx="6" fill="#b9c3cf" ${O(4)}/><path d="M -16 70 L 16 70 L 16 104 M -16 70 L -16 104 M -5 70 L -5 104 M 5 70 L 5 104" fill="none" ${O(4)}/><circle cx="0" cy="112" r="11" fill="#7cc46a" ${O(3)}/>`),
	brosse: (x, y) => `<rect x="${x - 70}" y="${y - 8}" width="100" height="16" rx="8" fill="#4aa3ff" ${O(4)}/><rect x="${x - 98}" y="${y - 20}" width="30" height="16" rx="4" fill="#fbfbf8" ${O(3)}/>`,
	arrosoir: (x, y) => `<path d="M ${x - 10} ${y + 20} L ${x + 90} ${y + 20} L ${x + 80} ${y + 120} L ${x} ${y + 120} Z" fill="#2f8a5b" ${O()}/>${volume(`M ${x - 10} ${y + 20} L ${x + 90} ${y + 20} L ${x + 80} ${y + 120} L ${x} ${y + 120} Z`)}<path d="M ${x + 86} ${y + 50} L ${x + 160} ${y - 6}" stroke="${TRAIT}" stroke-width="22" stroke-linecap="round"/><path d="M ${x + 86} ${y + 50} L ${x + 160} ${y - 6}" stroke="#2f8a5b" stroke-width="12" stroke-linecap="round"/><ellipse cx="${x + 166}" cy="${y - 10}" rx="12" ry="18" transform="rotate(-37 ${x + 166} ${y - 10})" fill="#3aa36b" ${O(4)}/><path d="M ${x - 4} ${y + 22} Q ${x + 40} ${y - 50} ${x + 84} ${y + 22}" fill="none" stroke="${TRAIT}" stroke-width="18"/><path d="M ${x - 4} ${y + 22} Q ${x + 40} ${y - 50} ${x + 84} ${y + 22}" fill="none" stroke="#2f8a5b" stroke-width="9"/>`,
	gouttes: (x, y, t, bas) => Array.from({length: 7}, (_, i) => { const u = (t * 1.6 + i / 7) % 1; return `<path d="M ${pt(x + 10 + u * 30 + (i % 3) * 8, y + u * (bas - y))} q 5 9 0 14 q -5 -5 0 -14 Z" fill="#7cc6ff" stroke="#3b8fd0" stroke-width="2"/>`; }).join(''),
	plante: (x, y, t) => `<path d="M ${x - 40} ${y - 50} L ${x + 40} ${y - 50} L ${x + 32} ${y + 20} L ${x - 32} ${y + 20} Z" fill="#c9724a" ${O()}/>` + [-1, 0, 1].map((k) => `<path d="M ${x} ${y - 50} q ${r1(k * 40 + ondule(t, 2, k) * 4)} -50 ${r1(k * 50)} -90" fill="none" stroke="#3f7a3a" stroke-width="8" stroke-linecap="round"/><ellipse cx="${r1(x + k * 50)}" cy="${y - 140}" rx="22" ry="12" transform="rotate(${k * 30 - 20} ${r1(x + k * 50)} ${y - 140})" fill="#5aa84f" ${O(3)}/>`).join(''),
	carton: (x, y) => `<rect x="${x - 120}" y="${y - 86}" width="240" height="172" rx="6" fill="#c99a62" ${O()}/>${volume(`M ${x - 120} ${y - 86} h 240 v 172 h -240 Z`)}<path d="M ${x - 120} ${y - 40} L ${x + 120} ${y - 40}" stroke="#a87a4c" stroke-width="5"/><rect x="${x - 24}" y="${y - 86}" width="48" height="172" fill="#e8d1a8" opacity=".7"/><path d="M ${x + 40} ${y + 10} l 30 0 l -15 -20 Z" fill="none" stroke="#5a3a20" stroke-width="4"/>`,
	volant: (x, y, deg) => tourne(x, y, deg, `<circle cx="0" cy="0" r="112" fill="none" stroke="${TRAIT}" stroke-width="34"/><circle cx="0" cy="0" r="112" fill="none" stroke="#3a3f4b" stroke-width="22"/><path d="M -104 10 L 104 10 M 0 10 L 0 104" stroke="${TRAIT}" stroke-width="24"/><path d="M -104 10 L 104 10 M 0 10 L 0 104" stroke="#3a3f4b" stroke-width="14"/><circle cx="0" cy="8" r="30" fill="#2b2c30" ${O()}/><path d="M -60 -96 q 60 -26 120 0" fill="none" stroke="#fff" stroke-width="5" opacity=".25"/>`),
	halteres: (x, y) => `<rect x="${x - 50}" y="${y - 8}" width="100" height="16" rx="6" fill="#9aa1ac" ${O(4)}/><rect x="${x - 62}" y="${y - 28}" width="24" height="56" rx="6" fill="#2b2c30" ${O(4)}/><rect x="${x + 38}" y="${y - 28}" width="24" height="56" rx="6" fill="#2b2c30" ${O(4)}/>`,
	marteau: (x, y, deg) => tourne(x, y, deg, `<rect x="-8" y="-20" width="16" height="110" rx="6" fill="#c99a62" ${O(4)}/><rect x="-36" y="86" width="72" height="30" rx="6" fill="#5d6675" ${O(4)}/>`),
	clou: (x, y, enfonce) => `<rect x="${x - 4}" y="${r1(y - 40 + enfonce * 30)}" width="8" height="${r1(40 - enfonce * 30)}" fill="#b9c3cf" ${O(3)}/><rect x="${x - 12}" y="${r1(y - 46 + enfonce * 30)}" width="24" height="7" rx="3" fill="#9aa1ac" ${O(3)}/><rect x="${x - 120}" y="${y}" width="240" height="26" rx="4" fill="#e3c08a" ${O(4)}/>`,
	appareil: (x, y, flash) => `<rect x="${x - 90}" y="${y - 50}" width="180" height="110" rx="16" fill="#2b2c30" ${O()}/><rect x="${x - 70}" y="${y - 70}" width="50" height="26" rx="6" fill="#2b2c30" ${O(4)}/><circle cx="${x}" cy="${y + 6}" r="40" fill="#5d6675" ${O()}/><circle cx="${x}" cy="${y + 6}" r="24" fill="#1d2129"/><circle cx="${x - 8}" cy="${y - 4}" r="8" fill="#fff" opacity=".5"/><rect x="${x + 44}" y="${y - 40}" width="30" height="18" rx="4" fill="${flash > 0.1 ? '#fffbe0' : '#d9d2c8'}" ${O(3)}/>`
		+ (flash > 0.05 ? `<circle cx="${x + 59}" cy="${y - 31}" r="${r1(40 + flash * 160)}" fill="#fffbe0" opacity="${r1(flash * 0.8)}"/>` : ''),
	zzz: (x, y, t) => [0, 1, 2].map((i) => { const u = (t * 0.45 + i / 3) % 1; return `<text x="${r1(x + u * 60 + i * 10)}" y="${r1(y - u * 140)}" font-family="Arial Black, sans-serif" font-weight="900" font-size="${r1(30 + u * 34)}" fill="#fff" stroke="${TRAIT}" stroke-width="4" paint-order="stroke" opacity="${r1(Math.sin(u * Math.PI))}">Z</text>`; }).join(''),
};

/** les gestes : chacun rend {G, D, derriere, devant, jambes, corps, meuble, yeux, bouche, regardY, tete}. G et D sont les mains
 * de gauche et de droite de l'image : soit des angles [haut, avant, main], soit une prise {x, y, main, coude}. */
const GESTES = {
	cuisiner: { nom: 'Cuisine à la poêle', f: (t) => { const saute = impulsion(t, 1.1, 0.35), px = 330, py = 712 - saute * 26, inc = -saute * 6, sx = px + 40 + ondule(t, 3) * 24, sy = py - 10;
		return {meuble: 'comptoir', G: {x: px - 150, y: py - 4 - saute * 6, main: 'poing'}, D: {x: sx + 36, y: sy - 96, main: 'poing'},
			derriere: OBJ.feu(330, COMPTOIR - 6, t) + OBJ.poele(px, py, inc) + [0, 1, 2].map((i) => { const h = impulsion(t + i * 0.12, 1.1, 0.5) * 70;
				return `<ellipse cx="${px - 30 + i * 28}" cy="${r1(py - 8 - h)}" rx="${12 - i * 2}" ry="7" fill="${['#f2cf8e', '#7cc46a', '#e0533f'][i]}" ${O(3)}/>`; }).join('') + OBJ.spatule(sx + 36, sy - 96, sx, sy),
			devant: vapeur(px, py - 40, t), regardY: 0.5}; } },
	remuer: { nom: 'Remue une casserole', f: (t) => { const a = t * 3.2, lx = 330 + Math.cos(a) * 40, ly = 700 + Math.sin(a) * 8;
		return {meuble: 'comptoir', G: {x: 186, y: 718, main: 'poing'}, D: {x: lx + 30, y: ly - 120, main: 'poing'},
			derriere: OBJ.feu(330, COMPTOIR - 6, t) + OBJ.casserole(330, 726) + OBJ.louche(lx + 30, ly - 120, lx, ly), devant: vapeur(330, 670, t, 4), regardY: 0.5}; } },
	couper: { nom: 'Coupe des légumes', f: (t) => { const ch = impulsion(t, 0.42, 0.5), n = Math.floor((t / 0.42) % 6), L = 140 - n * 18;
		return {meuble: 'comptoir', G: {x: 200, y: 738, main: 'poing'}, D: {x: 372, y: 650 - ch * 40, main: 'poing'},
			derriere: OBJ.planche(300, COMPTOIR - 4) + OBJ.carotte(214, 738, L) + OBJ.rondelles(214 + L + 30, 744, n) + OBJ.couteau(372, 650 - ch * 40, -6), regardY: 0.6}; } },
	gouter: { nom: 'Goûte avec une cuillère', f: (t) => { const k = lisser(impulsion(t, 2.6, 0.6));
		return {G: [10, 6, 'poing'], D: {x: 400 - k * 70, y: 690 - k * 300, main: 'poing'}, derriere: OBJ.cuillere(400 - k * 70, 690 - k * 300, 160 + k * 40),
			bouche: k > 0.7 ? 0.6 : 0, yeux: k > 0.85 ? 0.1 : 1}; } },
	balayer: { nom: 'Balaie', f: (t) => { const b = ondule(t, 3.2) * 70, hx = 250 + b * 0.25, hy = 560, bx = 340 + b, by = 930;
		const at = (u) => [hx + (bx - hx) * u, hy + (by - hy) * u];
		return {G: {x: at(0.08)[0], y: at(0.08)[1], main: 'poing', coude: 'dehors'}, D: {x: at(0.36)[0], y: at(0.36)[1], main: 'poing'}, corps: {x: b * 0.1, r: b * 0.03},
			derriere: OBJ.balai(hx, hy, bx, by), devant: OBJ.poussiere(bx, 980, t), regardY: 0.6}; } },
	aspirateur: { nom: "Passe l'aspirateur", f: (t) => { const b = ondule(t, 2.4) * 90, xn = 430 + b, hx = 410 + b * 0.35, hy = 690;
		return {G: [10, 6, 'poing'], D: {x: hx, y: hy, main: 'poing'}, corps: {x: b * 0.06}, derriere: OBJ.aspirateur(hx, hy, xn, 975, t), regardY: 0.5}; } },
	essuyer: { nom: 'Essuie une vitre', f: (t) => { const x = 446 + Math.cos(t * 5) * 44, y = 626 + Math.sin(t * 5) * 38;
		return {G: {x: 196, y: 650, main: 'poing'}, D: {x, y, main: 'ouverte', coude: 'dehors'}, derriere: OBJ.pulverisateur(196, 650),
			devant: OBJ.chiffon(x, y) + etoile(470, 470, 16 + 6 * ondule(t, 6), '#fff', 0.5 + 0.5 * ondule(t, 6)) + etoile(350, 620, 12, '#fff', 0.5 - 0.5 * ondule(t, 6))}; } },
	vaisselle: { nom: 'Fait la vaisselle', f: (t) => { const x = 270 + Math.cos(t * 6) * 26, y = 640 + Math.sin(t * 6) * 40;
		return {meuble: 'comptoir', G: {x: 236, y: 660, main: 'poing'}, D: {x: x + 40, y, main: 'poing'}, derriere: OBJ.assiette(250, 650, -10),
			devant: OBJ.eponge(x + 40, y) + bulles(300, 700, t, 6), regardY: 0.5}; } },
	lire: { nom: 'Lit un livre', f: (t) => ({G: {x: 176, y: 668, main: 'poing'}, D: {x: 424, y: 668, main: 'poing'}, derriere: OBJ.livre(300, 650, t), regardY: 0.7}) },
	ecrire: { nom: 'Écrit', f: (t) => { const n = 1 + Math.floor((t / 1.4) % 5), u = (t % 1.4) / 1.4, x = 248 + u * 100, y = 600 + (n - 1) * 24 + ondule(t, 30) * 4;
		return {G: {x: 214, y: 690, main: 'poing'}, D: {x: x + 20, y: y - 70, main: 'poing'}, derriere: OBJ.carnet(270, 650, n) + OBJ.stylo(x + 20, y - 70, -20), regardY: 0.7}; } },
	telephoner: { nom: 'Téléphone', f: (t) => ({G: [24 + ondule(t, 5.2) * 6, -60 + ondule(t, 4.1, 1) * 7, 'ouverte'], D: {x: 446, y: 330, main: 'poing', coude: 'bas'}, derriere: OBJ.telephone(424, 300, -12)}) },
	smartphone: { nom: 'Regarde son téléphone', f: (t) => { const tape = impulsion(t, 0.5, 0.3) * 8;
		return {G: {x: 262, y: 676, main: 'poing'}, D: {x: 340, y: 670 - tape, main: 'pouce'}, derriere: OBJ.smartphone(300, 640, t), regardY: 0.7, lueur: '#bfe6ff'}; } },
	ordinateur: { nom: "Travaille à l'ordinateur", f: (t) => ({meuble: 'bureau', G: {x: 230, y: 744 - impulsion(t, 0.3, 0.4) * 10, main: 'poing'}, D: {x: 370, y: 744 - impulsion(t + 0.15, 0.3, 0.4) * 10, main: 'poing'},
		devant: OBJ.ordinateur(300, COMPTOIR - 8), regardY: 0.5}) },
	boire: { nom: 'Boit un café', f: (t) => { const k = lisser(impulsion(t, 3.2, 0.55));
		return {G: [10, 6, 'poing'], D: {x: 396 - k * 52, y: 680 - k * 300, main: 'poing'}, derriere: OBJ.tasse(380 - k * 40, 660 - k * 290, -k * 40),
			devant: k < 0.3 ? vapeur(380, 600, t, 2) : '', yeux: k > 0.8 ? 0.1 : 1}; } },
	manger: { nom: 'Mange', f: (t) => { const k = lisser(impulsion(t, 2.4, 0.5));
		return {G: {x: 216, y: 690, main: 'poing'}, D: {x: 300 + k * 24, y: 640 - k * 175, main: 'poing'}, derriere: OBJ.assiette(250, 690, 0, true) + OBJ.fourchette(300 + k * 24, 640 - k * 175, 200 - k * 25),
			bouche: k > 0.75 ? 0.7 : 0}; } },
	dents: { nom: 'Se brosse les dents', f: (t) => { const x = 372 + ondule(t, 13) * 14;
		return {G: [10, 6, 'poing'], D: {x: x + 30, y: 396, main: 'poing'}, derriere: '', devant: OBJ.brosse(x + 30, 392) + bulles(320, 400, t, 4, 8), bouche: 0.4}; } },
	arroser: { nom: 'Arrose une plante', f: (t) => ({G: [10, 6, 'poing'], D: {x: 430, y: 600, main: 'poing'}, corps: {r: 2}, derriere: OBJ.arrosoir(400, 590) + OBJ.plante(560, 940, t),
		devant: OBJ.gouttes(560, 590, t, 880), regardY: 0.5}) },
	porter: { nom: 'Porte un carton', f: (t) => { const b = -Math.abs(ondule(t, 6)) * 8;
		return {jambes: 'marche', G: {x: 186, y: 700 + b, main: 'ouverte'}, D: {x: 414, y: 700 + b, main: 'ouverte'}, derriere: OBJ.carton(300, 690 + b), corps: {y: b}}; } },
	conduire: { nom: 'Conduit', f: (t) => { const w = ondule(t, 0.9) * 22 + ondule(t, 2.3) * 5, cx = 300, cy = 690, at = (deg) => [cx + 112 * Math.sin((deg + w) * RAD), cy - 112 * Math.cos((deg + w) * RAD)];
		const g = at(-62), d = at(62);
		return {jambes: 'assis', meuble: 'bord', G: {x: g[0], y: g[1], main: 'poing', coude: 'bas'}, D: {x: d[0], y: d[1], main: 'poing', coude: 'bas'}, derriere: OBJ.volant(cx, cy, w), corps: {r: w * 0.04}}; } },
	marcher: { nom: 'Marche', f: (t) => { const p = ondule(t, 6);
		return {jambes: 'marche', G: [12 + p * 22, 8 + p * 26, 'poing'], D: [12 - p * 22, 8 - p * 26, 'poing'], corps: {y: -Math.abs(p) * 10}}; } },
	courir: { nom: 'Court', f: (t) => { const p = ondule(t, 11);
		return {jambes: 'course', G: [30 + p * 40, -70 + p * 30, 'poing'], D: [30 - p * 40, -70 - p * 30, 'poing'], corps: {y: -Math.abs(p) * 22}, bouche: 0.5}; } },
	assis: { nom: 'Assis', f: () => ({jambes: 'assis', G: {x: 214, y: 792, main: 'ouverte'}, D: {x: 386, y: 792, main: 'ouverte'}}) },
	dormir: { nom: 'Dort', f: (t) => ({jambes: 'assis', G: {x: 270, y: 770, main: 'poing'}, D: {x: 330, y: 770, main: 'poing'}, yeux: 0, tete: 9 + ondule(t, 1.4) * 2, devant: OBJ.zzz(390, 250, t), corps: {y: ondule(t, 1.4) * 4}}) },
	etirer: { nom: "S'étire", f: (t) => { const k = lisser(impulsion(t, 3, 0.7)), a = [10 + k * 140, 6 + k * 160, k > 0.5 ? 'ouverte' : 'poing'];
		return {G: a, D: a, bouche: k * 0.9, yeux: 1 - k * 0.9, corps: {y: -k * 12}, tete: k * -3}; } },
	saluer: { nom: 'Fait coucou', f: (t) => ({G: [10, 6, 'poing'], D: [150, 168 + ondule(t, 9) * 24, 'ouverte']}) },
	applaudir: { nom: 'Applaudit', f: (t) => { const e = Math.abs(ondule(t, 8)) * 46, choc = e < 8;
		return {G: {x: 300 - 26 - e, y: 600, main: 'ouverte', coude: 'bas'}, D: {x: 300 + 26 + e, y: 600, main: 'ouverte', coude: 'bas'}, devant: choc ? etoile(300, 520, 22) + etoile(250, 560, 12) + etoile(352, 556, 14) : ''}; } },
	danser: { nom: 'Danse', f: (t) => { const p = ondule(t, 4);
		return {jambes: 'marche', vitesseJambes: 4, G: [115 + p * 25, 172 + p * 6, 'ouverte'], D: [115 - p * 25, 172 - p * 6, 'ouverte'], corps: {x: p * 14, r: p * 4, y: -Math.abs(ondule(t, 8)) * 10}}; } },
	sport: { nom: 'Fait du sport', f: (t) => { const g = lisser((ondule(t, 3) + 1) / 2), d = lisser((ondule(t, 3, Math.PI) + 1) / 2);
		const yg = 780 - g * 190, yd = 780 - d * 190;
		return {G: {x: 196, y: yg, main: 'poing', coude: 'bas'}, D: {x: 404, y: yd, main: 'poing', coude: 'bas'}, derriere: OBJ.halteres(196, yg) + OBJ.halteres(404, yd), bouche: 0.3}; } },
	bricoler: { nom: 'Bricole', f: (t) => { const k = impulsion(t, 0.7, 0.55), n = Math.min(1, (t % 4.2) / 4.2);
		return {meuble: 'etabli', G: {x: 270, y: 724, main: 'poing'}, D: {x: 420, y: 640 - k * 120, main: 'poing'}, derriere: OBJ.clou(300, COMPTOIR - 26, n) + OBJ.marteau(420, 640 - k * 120, 60 - k * 50),
			devant: k < 0.08 ? etoile(312, COMPTOIR - 56, 16) : '', regardY: 0.6}; } },
	photo: { nom: 'Prend une photo', f: (t) => ({G: {x: 214, y: 376, main: 'poing', coude: 'bas'}, D: {x: 386, y: 376, main: 'poing', coude: 'bas'}, devant: OBJ.appareil(300, 330, impulsion(t, 2.6, 0.12))}) },
};
export const GESTES_LISTE = Object.entries(GESTES).map(([id, g]) => [id, g.nom]);
export const estGeste = (p) => !!GESTES[p];
/** l'état d'un geste à l'instant t, avec les angles de ses deux bras (pour passer en douceur d'une pose à un geste) */
export function etatGeste(config, geste, t = 0) {
	const c = completer(config), K = corps(c), g = GESTES[geste].f(t);
	const assis = g.jambes === 'assis' ? ASSIS : 0, dx = g.corps?.x || 0, dy = (g.corps?.y || 0) + assis;
	// les cibles sont dans le cadre ; le corps peut avoir bougé (assis, pas de marche) : on vise dans son repère à lui
	const main = (m, cote) => Array.isArray(m) ? m : prise(c, K, cote, m.x - dx, m.y - dy, m.coude || 'bas', m.main || 'poing');
	return {...g, decalage: {x: dx, y: dy, r: g.corps?.r || 0}, bras: {gauche: main(g.G, -1), droit: main(g.D, 1)}};
}
const ASSIS = 70;   // assis, le haut du corps descend d'autant
function chaussure(k, dx = 0, dy = 0) {
	const ch = `M ${pt(300 + k * 30, 950)} Q ${pt(300 + k * 62, 918)} ${pt(300 + k * 110, 948)} Q ${pt(300 + k * 120, 975)} ${pt(300 + k * 92, 978)} L ${pt(300 + k * 30, 978)} Z`;
	return `<g transform="translate(${r1(dx)} ${r1(dy)})"><path d="${ch}" fill="#3a2a24" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>${volume(ch)}<path d="M ${pt(300 + k * 32, 972)} L ${pt(300 + k * 108, 972)}" stroke="#d9d2c8" stroke-width="6" stroke-linecap="round"/><path d="M ${pt(300 + k * 52, 940)} l ${k * 14} 4 M ${pt(300 + k * 50, 950)} l ${k * 16} 2" stroke="#d9d2c8" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="${300 + k * 84}" cy="944" rx="10" ry="4" fill="#fff" opacity=".35"/></g>`;
}
/** les jambes d'un geste : debout, marche, course (le pied se lève, le genou se plie) ou assis sur une chaise */
function jambes(c, K, sorte, t, peau, vitesse = 6, force = 1) {
	const pantalon = c.tenue === 'robe' ? peau : c.tenue === 'salopette' ? c.couleur_tenue : c.espece === 'robot' ? '#8e99a6' : '#33384a';
	let s = `<ellipse cx="300" cy="985" rx="170" ry="18" fill="#000" opacity=".18"/>`;
	const jambe = (pts) => { const d = `M ${pts.map((p) => pt(...p)).join(' L ')}`;
		return `<path d="${d}" stroke="${TRAIT}" stroke-width="72" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${d}" stroke="${pantalon}" stroke-width="60" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${d}" stroke="#fff" stroke-width="8" opacity=".12" stroke-linecap="round" fill="none" transform="translate(-20 0)"/>`; };
	if (sorte === 'assis') {
		s += `<rect x="130" y="${K.bas + ASSIS - 34}" width="340" height="40" rx="12" fill="#a8713f" ${O()}/><rect x="146" y="${K.bas + ASSIS + 6}" width="24" height="${r1(980 - K.bas - ASSIS - 6)}" fill="#8a5a3a" ${O(4)}/><rect x="430" y="${K.bas + ASSIS + 6}" width="24" height="${r1(980 - K.bas - ASSIS - 6)}" fill="#8a5a3a" ${O(4)}/>`;
		for (const k of [-1, 1]) s += jambe([[300 + k * 52, K.bas + ASSIS - 30], [300 + k * 70, K.bas + ASSIS + 30], [300 + k * 64, 950]]) + chaussure(k, 4 * k, 0);
		return s;
	}
	for (const k of [-1, 1]) {
		const ph = sorte === 'marche' || sorte === 'course' ? Math.sin(t * vitesse + (k > 0 ? Math.PI : 0)) : 0;
		const leve = Math.max(0, ph) * (sorte === 'course' ? 80 : 40) * force, hx = 300 + k * 52, hy = K.bas - 30, fx = 300 + k * 60, fy = 950 - leve;
		const gx = (hx + fx) / 2 + k * leve * 0.45, gy = (hy + fy) / 2 - leve * 0.15;
		s += jambe([[hx, hy], [gx, gy], [fx, fy]]) + chaussure(k, 0, -leve);
	}
	return s;
}

/**
 * Le personnage en SVG (à mettre dans <svg viewBox="0 0 600 1000">).
 * etat : {bouche 0-1, yeux 0-1, expression, regard -1..1, regardY, pose, cote, t (secondes), bras?: {gauche, droit}}
 */
export function dessinerPersonnage(config, etat = {}) {
	const c = completer(config);
	const et = {bouche: 0, yeux: 1, expression: 'sourire', regard: 0, regardY: 0, pose: 'parle', cote: 1, t: 0, ...etat};
	const T = geomTete(c), K = corps(c);
	const peau = c.espece === 'humain' ? c.peau : c.espece === 'robot' ? '#b9c3cf' : c.fourrure;
	// un geste du quotidien (et.geste) : ses mains, ses objets, ses jambes ; gesteK = 0 à 1 pendant qu'il arrive
	const G = et.geste && GESTES[et.geste] ? etatGeste(c, et.geste, et.t) : null, gk = G ? Math.max(0, Math.min(1, et.gesteK ?? 1)) : 0;
	if (G) {
		if (G.yeux != null) et.yeux = Math.min(et.yeux, 1 + (G.yeux - 1) * gk);
		if (G.bouche) et.bouche = Math.max(et.bouche || 0, G.bouche * gk);
		if (G.regardY != null) et.regardY = et.regardY + (G.regardY - et.regardY) * gk;
	}
	const B = et.bras || (G ? G.bras : anglesPose(et.pose, et.cote, et.t));
	const vieux = c.age === 'age' && c.espece === 'humain';
	const souffle = Math.sin(et.t * 2.2) * 3, penche = (vieux ? 3 : 0) + (G?.tete || 0) * gk, hoche = (et.bouche || 0) * 4 + Math.sin(et.t * 1.3) * 2;
	U = (etat.id || 'p').replace(/[^a-z0-9]/gi, '');
	let s = defs() + `<g transform="translate(0 ${r1(souffle * 0.4)})">`;
	const tg = `<g transform="rotate(${r1(penche + Math.sin(et.t * 0.9) * 1.6)} 300 ${K.cou}) translate(0 ${r1(hoche)})">`;
	const D = G ? G.decalage : {x: 0, y: 0, r: 0};
	const corpsG = `<g transform="translate(${r1(D.x * gk)} ${r1(D.y * gk)}) rotate(${r1(D.r * gk)} 300 ${K.bas})">`;
	// l'ombre au sol, les jambes et les chaussures
	if (G) s += jambes(c, K, gk > 0.5 ? G.jambes || 'debout' : 'debout', et.t, peau, G.vitesseJambes || 6, gk);
	else {
	s += `<ellipse cx="300" cy="985" rx="170" ry="18" fill="#000" opacity=".18"/>`;
	const pantalon = c.tenue === 'robe' ? peau : c.tenue === 'salopette' ? c.couleur_tenue : c.espece === 'robot' ? '#8e99a6' : '#33384a';
	s += '<g data-bloc="">';
	for (const k of [-1, 1]) {
		s += `<path d="M ${pt(300 + k * 52, K.bas - 30)} L ${pt(300 + k * 60, 950)}" stroke="${TRAIT}" stroke-width="72" stroke-linecap="round"/><path d="M ${pt(300 + k * 52, K.bas - 30)} L ${pt(300 + k * 60, 950)}" stroke="${pantalon}" stroke-width="60" stroke-linecap="round"/>`;
		s += `<path d="M ${pt(300 + k * 56, K.bas - 10)} L ${pt(300 + k * 62, 930)}" stroke="#000" stroke-width="3" opacity=".18" data-argile="rien"/><path d="M ${pt(300 + k * 30, K.bas - 20)} L ${pt(300 + k * 36, 930)}" stroke="#fff" stroke-width="8" opacity=".12" stroke-linecap="round"/>`;
		const ch = `M ${pt(300 + k * 30, 950)} Q ${pt(300 + k * 62, 918)} ${pt(300 + k * 110, 948)} Q ${pt(300 + k * 120, 975)} ${pt(300 + k * 92, 978)} L ${pt(300 + k * 30, 978)} Z`;
		s += `<path d="${ch}" fill="#3a2a24" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>${volume(ch)}<path d="M ${pt(300 + k * 32, 972)} L ${pt(300 + k * 108, 972)}" stroke="#d9d2c8" stroke-width="6" stroke-linecap="round"/><path d="M ${pt(300 + k * 52, 940)} l ${k * 14} 4 M ${pt(300 + k * 50, 950)} l ${k * 16} 2" stroke="#d9d2c8" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="${300 + k * 84}" cy="944" rx="10" ry="4" fill="#fff" opacity=".35"/>`;
	}
	s += '</g>';
	}
	s += corpsG;
	// les cheveux de derrière (longs, queue de cheval, touffes) passent derrière le corps
	if (c.espece === 'humain') s += tg + piece(cheveuxDerriere(c, T)) + '</g>';
	if (c.tenue !== 'robe' && c.tenue !== 'salopette') s += `<rect x="${300 - K.hanche + 4}" y="${K.bas - 24}" width="${(K.hanche - 4) * 2}" height="22" rx="6" fill="#2b2026" stroke="${TRAIT}" stroke-width="4"/><rect x="282" y="${K.bas - 28}" width="36" height="30" rx="5" fill="#d8b45a" stroke="${TRAIT}" stroke-width="4"/>`;
	// les bras derrière le corps quand ils pendent ; devant quand ils montrent
	const tient = (m) => G && gk > 0.5 && !Array.isArray(m);
	const devant = (b, m) => b[0] > 40 || tient(m);
	if (!devant(B.gauche, G?.G)) s += bras(c, K, -1, ...B.gauche);
	if (!devant(B.droit, G?.D)) s += bras(c, K, 1, ...B.droit);
	let buste = `<rect x="${300 - 34}" y="${K.cou - 30}" width="68" height="70" fill="${peau}" stroke="${TRAIT}" stroke-width="${E}"/><path d="M ${pt(266, K.cou + 10)} Q 300 ${K.cou + 26} 334 ${K.cou + 10}" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="10" opacity=".7"/>`;
	buste += tenue(c, K) + accessoire(c, K);
	if (c.espece === 'robot' && c.tenue === 'tshirt') buste += `<rect x="250" y="${K.epY + 60}" width="100" height="70" rx="12" fill="#132033" stroke="${TRAIT}" stroke-width="4"/><circle cx="276" cy="${K.epY + 95}" r="10" fill="#39e0ff"/><circle cx="324" cy="${K.epY + 95}" r="10" fill="${c.couleur_tenue}"/>`;
	s += piece(buste, 24);
	// sans geste, les bras levés passent devant le corps puis la tête ; avec un geste, ils passent aussi devant la tête et le meuble
	const brasDevant = (devant(B.gauche, G?.G) ? bras(c, K, -1, ...B.gauche) : '') + (devant(B.droit, G?.D) ? bras(c, K, 1, ...B.droit) : '');
	if (!G) s += brasDevant;
	// la tête, qui hoche un peu quand il parle
	s += tg;
	if (c.espece === 'robot') s += teteRobot(c, T, et);
	else if (c.espece !== 'humain') s += teteAnimal(c, T, et);
	else {
		let v = oreilles(c, T, peau);
		v += `<path d="${formeVisage(c, T)}" fill="${peau}" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
		v += volume(formeVisage(c, T), 0.9);
		v += `<path d="M ${pt(T.cx - T.rx * 0.55, T.cy + T.ry * 0.86)} Q ${pt(T.cx, T.cy + T.ry * 1.02)} ${pt(T.cx + T.rx * 0.55, T.cy + T.ry * 0.86)}" fill="none" stroke="${nuance(peau, -0.2)}" stroke-width="8" stroke-linecap="round" opacity=".5" data-argile="rien"/>`;
		if (vieux) v += `<path d="M ${pt(T.cx - 50, T.cy - 96)} q 50 -12 100 0 M ${pt(T.cx - 36, T.cy - 112)} q 36 -9 72 0" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="4" stroke-linecap="round"/><path d="M ${pt(T.cx - 78, T.cy + 50)} q -6 30 10 52 M ${pt(T.cx + 78, T.cy + 50)} q 6 30 -10 52" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="4" stroke-linecap="round"/>`;
		if (c.joues === 'oui') v += `<ellipse cx="${T.cx - 80}" cy="${T.cy + 42}" rx="34" ry="22" fill="url(#${U}joue)"/><ellipse cx="${T.cx + 80}" cy="${T.cy + 42}" rx="34" ry="22" fill="url(#${U}joue)"/>`;
		s += piece(v, 30) + piece(yeux(c, T, et) + sourcils(c, T, et.expression), 7) + piece(nez(c, T), 9);
		const yb = T.cy + (c.nez === 'long' ? 92 : 84);
		s += piece(bouche(c, T, et, yb), 4);
		s += piece(barbe(c, T, et, yb), 12);
		if (c.barbe === 'barbe' || c.barbe === 'grande_barbe') s += piece(bouche(c, T, et, yb + 6), 4);
		s += piece(cheveuxDevant(c, T) + lunettes(c, T) + chapeau(c, T), 13);
	}
	if (c.espece !== 'humain' && c.chapeau !== 'aucun') s += piece(chapeau(c, T), 14);
	s += '</g></g>';   // la tête, puis le corps
	if (G) {
		const op = gk < 1 ? ` opacity="${r1(gk)}"` : '';
		s += `<g${op}>${G.meuble ? piece(comptoir(G.meuble), 20) : ''}${G.derriere || ''}</g>` + corpsG + brasDevant + '</g>' + `<g${op}>${G.devant || ''}</g>`;
	}
	s += '</g>';
	return s;
}

/** les cheveux du savant n'ont pas besoin de couleur claire pour rester lisibles : un contraste minimal est garanti par le trait */
export const estClair = clair;
