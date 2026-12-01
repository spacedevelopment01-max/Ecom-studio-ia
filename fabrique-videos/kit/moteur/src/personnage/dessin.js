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
	couleur_tenue: '#2f5aa8', accessoire: 'noeud_papillon', chapeau: 'aucun', joues: 'oui',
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

const r1 = (n) => Math.round(n * 10) / 10;
const pt = (x, y) => `${r1(x)} ${r1(y)}`;
function nuance(hex, k) {   // k < 0 : plus foncé, k > 0 : plus clair
	const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	const f = c.map((v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))));
	return '#' + f.map((v) => v.toString(16).padStart(2, '0')).join('');
}
const clair = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 170; };

/** dessin d'un « nuage » (touffe de cheveux, barbe, boucles) : une suite de bosses le long d'un contour */
function nuage(points, bosse, fill, trait = true) {
	let d = `M ${pt(...points[0])}`;
	for (let i = 1; i < points.length; i++) {
		const [x0, y0] = points[i - 1], [x1, y1] = points[i];
		const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
		d += ` Q ${pt(mx - dy / L * bosse, my + dx / L * bosse)} ${pt(x1, y1)}`;
	}
	return `<path d="${d} Z" fill="${fill}" ${trait ? `stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"` : ''}/>`;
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
	const calotte = (bas, frange) => `<path d="M ${pt(cx - rx - 4, cy + bas)} Q ${pt(cx - rx - 10, cy - ry - 10)} ${pt(cx, cy - ry - 16)} Q ${pt(cx + rx + 10, cy - ry - 10)} ${pt(cx + rx + 4, cy + bas)} ${frange}" ${o}/>`;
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
	const o = (s) => `<ellipse cx="${cx + s * (rx + 6)}" cy="${cy + 18}" rx="24" ry="34" fill="${peau}" stroke="${TRAIT}" stroke-width="${E}"/><path d="M ${pt(cx + s * (rx + 10), cy + 6)} q ${s * 8} 12 0 26" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="4" stroke-linecap="round"/>`;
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
	const rx = enfant ? 27 : vieux ? 20 : 23, ry = enfant ? 31 : vieux ? 23 : 27, ex = et.expression;
	let ouvert = Math.max(0, Math.min(1, et.yeux));
	if (ex === 'rire') ouvert = Math.min(ouvert, 0.12);
	if (ex === 'etonne') ouvert = Math.min(1, ouvert * 1.15);
	let s = '';
	for (const k of [-1, 1]) {
		const x = cx + k * 50, y = cy - 14;
		if (ouvert < 0.18) {   // fermé : un trait (heureux si rire)
			const d = ex === 'rire' || ex === 'sourire' ? `M ${pt(x - rx, y + 4)} Q ${pt(x, y - 16)} ${pt(x + rx, y + 4)}` : `M ${pt(x - rx, y)} Q ${pt(x, y + 10)} ${pt(x + rx, y)}`;
			s += `<path d="${d}" fill="none" stroke="${TRAIT}" stroke-width="${E}" stroke-linecap="round"/>`;
			continue;
		}
		const ryo = ry * ouvert, px = x + et.regard * 9 + k * 1, py = y + 3 + (et.regardY || 0) * 6;
		s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${r1(ryo)}" fill="#fff" stroke="${TRAIT}" stroke-width="${E - 1}"/>`;
		s += `<clipPath id="oeil${k}"><ellipse cx="${x}" cy="${y}" rx="${rx - 2}" ry="${r1(Math.max(1, ryo - 2))}"/></clipPath>`;
		const iris = c.espece === 'robot' ? '#39e0ff' : c.espece !== 'humain' ? '#3a2a1a' : '#3b2a20';
		s += `<g clip-path="url(#oeil${k})"><circle cx="${r1(px)}" cy="${r1(py)}" r="${enfant ? 15 : 13}" fill="${iris}"/><circle cx="${r1(px)}" cy="${r1(py)}" r="${enfant ? 8 : 7}" fill="#140f1c"/><circle cx="${r1(px + 5)}" cy="${r1(py - 6)}" r="4.5" fill="#fff"/></g>`;
		// la paupière du haut, plus basse quand il est malicieux ou sérieux
		const lourde = ex === 'malicieux' ? 0.42 : ex === 'serieux' ? 0.25 : vieux ? 0.18 : 0;
		if (lourde) s += `<path d="M ${pt(x - rx - 2, y - ryo * (1 - 2 * lourde))} Q ${pt(x, y - ryo - 4)} ${pt(x + rx + 2, y - ryo * (1 - 2 * lourde))} L ${pt(x + rx + 2, y - ryo - 6)} L ${pt(x - rx - 2, y - ryo - 6)} Z" fill="${c.espece === 'humain' ? c.peau : c.fourrure}" stroke="${TRAIT}" stroke-width="${E - 2}" stroke-linejoin="round"/>`;
		if (c.silhouette === 'femme' && c.espece === 'humain') s += `<path d="M ${pt(x + k * (rx - 2), y - ryo * 0.6)} l ${k * 12} -8 M ${pt(x + k * (rx - 9), y - ryo * 0.86)} l ${k * 9} -10" stroke="${TRAIT}" stroke-width="4" stroke-linecap="round"/>`;
		if (vieux) s += `<path d="M ${pt(x - rx + 4, y + ryo + 9)} Q ${pt(x, y + ryo + 16)} ${pt(x + rx - 4, y + ryo + 9)}" fill="none" stroke="${nuance(c.peau, -0.3)}" stroke-width="3.5" stroke-linecap="round"/><path d="M ${pt(x + k * (rx + 8), y - 6)} l ${k * 12} -6 M ${pt(x + k * (rx + 9), y + 4)} l ${k * 13} 2" stroke="${nuance(c.peau, -0.3)}" stroke-width="3" stroke-linecap="round"/>`;
	}
	return s;
}

function nez(c, T) {
	const {cx, cy} = T, p = c.peau, o = `stroke="${TRAIT}" stroke-width="${E - 1}" stroke-linecap="round" stroke-linejoin="round"`;
	if (c.nez === 'rond') return `<ellipse cx="${cx}" cy="${cy + 34}" rx="24" ry="20" fill="${nuance(p, -0.06)}" ${o}/><ellipse cx="${cx - 7}" cy="${cy + 27}" rx="7" ry="5" fill="#fff" opacity=".45"/>`;
	if (c.nez === 'long') return `<path d="M ${pt(cx - 4, cy - 4)} Q ${pt(cx + 4, cy + 30)} ${pt(cx + 22, cy + 46)} Q ${pt(cx + 8, cy + 56)} ${pt(cx - 8, cy + 48)}" fill="${nuance(p, -0.06)}" ${o}/>`;
	return `<path d="M ${pt(cx - 10, cy + 40)} Q ${pt(cx, cy + 50)} ${pt(cx + 12, cy + 38)}" fill="none" ${o}/>`;
}

function bouche(c, T, et, base) {
	const cx = T.cx, y = base, o = Math.max(0, Math.min(1, et.bouche)), ex = et.expression;
	const large = ex === 'rire' ? 54 : ex === 'sourire' || ex === 'content' ? 46 : 38;
	if (o < 0.07 && ex !== 'rire' && ex !== 'etonne') {
		const courbe = ex === 'sourire' || ex === 'content' || ex === 'malicieux' ? 16 : ex === 'serieux' || ex === 'inquiet' ? -6 : 6;
		const coin = ex === 'malicieux' ? -8 : 0;
		return `<path d="M ${pt(cx - large, y + coin)} Q ${pt(cx, y + courbe)} ${pt(cx + large, y - 4)}" fill="none" stroke="${TRAIT}" stroke-width="${E}" stroke-linecap="round"/>`;
	}
	const h = 10 + (ex === 'rire' ? 46 : ex === 'etonne' ? 36 : 0) * (ex === 'rire' || ex === 'etonne' ? 1 : 0) + 50 * o * (ex === 'rire' ? 0.4 : 1);
	const w = ex === 'etonne' ? 26 + 10 * o : large - 6 + 6 * o;
	const haut = ex === 'sourire' || ex === 'content' || ex === 'rire' ? 6 : 0;
	const d = `M ${pt(cx - w, y - haut)} Q ${pt(cx, y + haut * 0.4)} ${pt(cx + w, y - haut)} Q ${pt(cx + w * 0.92, y + h)} ${pt(cx, y + h + 2)} Q ${pt(cx - w * 0.92, y + h)} ${pt(cx - w, y - haut)} Z`;
	return `<clipPath id="bouche"><path d="${d}"/></clipPath><path d="${d}" fill="#5a1f2b"/><g clip-path="url(#bouche)"><rect x="${cx - w}" y="${y - haut - 4}" width="${w * 2}" height="${r1(8 + h * 0.18)}" fill="#fff"/><ellipse cx="${cx + 6}" cy="${r1(y + h + 4)}" rx="${r1(w * 0.6)}" ry="${r1(8 + h * 0.3)}" fill="#e0687a"/></g><path d="${d}" fill="none" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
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
	s += sourcils(c, T, et.expression) + yeux(c, T, et) + bouche(c, T, et, cy + 86);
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
	return `M ${pt(cx - 34, epY - 22)} Q ${pt(cx - ep + 6, epY - 18)} ${pt(cx - ep, epY + 30)} L ${pt(cx - hanche, bas)} Q ${pt(cx, bas + 18)} ${pt(cx + hanche, bas)} L ${pt(cx + ep, epY + 30)} Q ${pt(cx + ep - 6, epY - 18)} ${pt(cx + 34, epY - 22)} Z`;
}
function tenue(c, K) {
	const cx = 300, tc = c.couleur_tenue, fo = nuance(tc, -0.25), o = `stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"`;
	const T0 = torse(c, K), {bas, epY, ep} = K;
	let s = '';
	const v = (fill, prof = 70) => `<path d="M ${pt(cx - 36, epY - 22)} L ${pt(cx, epY + prof)} L ${pt(cx + 36, epY - 22)} Z" fill="${fill}" ${o}/>`;
	switch (c.tenue) {
		case 'blouse': {
			const sous = c.couleur_tenue === '#f4f1ea' ? '#7fa7d8' : tc;
			s += `<path d="${T0}" fill="${sous}" ${o}/>`;
			s += `<path d="M ${pt(cx - 36, epY - 22)} Q ${pt(cx - ep + 6, epY - 18)} ${pt(cx - ep, epY + 30)} L ${pt(cx - ep - 6, bas + 120)} L ${pt(cx - 18, bas + 120)} L ${pt(cx - 18, epY + 140)} L ${pt(cx - 30, epY + 20)} Z M ${pt(cx + 36, epY - 22)} Q ${pt(cx + ep - 6, epY - 18)} ${pt(cx + ep, epY + 30)} L ${pt(cx + ep + 6, bas + 120)} L ${pt(cx + 18, bas + 120)} L ${pt(cx + 18, epY + 140)} L ${pt(cx + 30, epY + 20)} Z" fill="#fbfbf8" ${o}/>`;
			s += `<path d="M ${pt(cx - 30, epY + 20)} L ${pt(cx - 56, epY + 80)} L ${pt(cx - 18, epY + 140)} M ${pt(cx + 30, epY + 20)} L ${pt(cx + 56, epY + 80)} L ${pt(cx + 18, epY + 140)}" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linejoin="round"/>`;
			s += `<rect x="${cx - ep + 22}" y="${bas - 30}" width="58" height="46" rx="6" fill="#f0efe9" ${o}/><rect x="${cx + ep - 80}" y="${bas - 30}" width="58" height="46" rx="6" fill="#f0efe9" ${o}/>`;
			s += `<rect x="${cx + 50}" y="${epY + 96}" width="44" height="34" rx="5" fill="#f0efe9" stroke="${TRAIT}" stroke-width="4"/>`;
			break;
		}
		case 'costume':
			s += `<path d="${T0}" fill="${tc}" ${o}/>` + v('#fbfbf8', 110);
			s += `<path d="M ${pt(cx - 36, epY - 22)} L ${pt(cx - 64, epY + 50)} L ${pt(cx - 4, epY + 116)} M ${pt(cx + 36, epY - 22)} L ${pt(cx + 64, epY + 50)} L ${pt(cx + 4, epY + 116)}" fill="none" stroke="${TRAIT}" stroke-width="5" stroke-linejoin="round"/>`;
			s += `<circle cx="${cx}" cy="${epY + 170}" r="8" fill="${fo}" stroke="${TRAIT}" stroke-width="3"/><circle cx="${cx}" cy="${epY + 220}" r="8" fill="${fo}" stroke="${TRAIT}" stroke-width="3"/>`;
			break;
		case 'chemise':
			s += `<path d="${T0}" fill="${tc}" ${o}/><path d="M ${pt(cx - 38, epY - 24)} L ${pt(cx - 4, epY + 26)} L ${pt(cx - 30, epY + 36)} Z M ${pt(cx + 38, epY - 24)} L ${pt(cx + 4, epY + 26)} L ${pt(cx + 30, epY + 36)} Z" fill="${nuance(tc, 0.3)}" ${o}/>`;
			for (let i = 0; i < 4; i++) s += `<circle cx="${cx}" cy="${epY + 60 + i * 56}" r="6" fill="#fff" stroke="${TRAIT}" stroke-width="3"/>`;
			s += `<path d="M ${pt(cx, epY + 30)} L ${pt(cx, bas)}" stroke="${TRAIT}" stroke-width="3"/>`;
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
	let s = `<path d="M ${pt(sx, sy)} L ${pt(ex, ey)}" stroke="${TRAIT}" stroke-width="${w + 12}" stroke-linecap="round"/><path d="M ${pt(sx, sy)} L ${pt(ex, ey)}" stroke="${manche}" stroke-width="${w}" stroke-linecap="round"/>`;
	s += `<path d="M ${pt(ex, ey)} L ${pt(hx, hy)}" stroke="${TRAIT}" stroke-width="${w + 8}" stroke-linecap="round"/><path d="M ${pt(ex, ey)} L ${pt(hx, hy)}" stroke="${court ? peau : manche}" stroke-width="${w - 4}" stroke-linecap="round"/>`;
	if (!court) s += `<circle cx="${r1(hx - cote * Math.sin(a2) * 10)}" cy="${r1(hy - Math.cos(a2) * 10)}" r="${w / 2 - 1}" fill="${nuance(manche, -0.12)}" stroke="${TRAIT}" stroke-width="4"/>`;
	// la main : ronde, avec un pouce ; tendue vers ce qu'elle montre, ou l'index levé
	const dx = cote * Math.sin(a2), dy = Math.cos(a2), mx = hx + dx * 14, my = hy + dy * 14;
	if (main === 'pointe' || main === 'index') {
		const fx = main === 'index' ? 0 : dx, fy = main === 'index' ? -1 : dy;
		s += `<path d="M ${pt(mx, my)} L ${pt(mx + fx * 46, my + fy * 46)}" stroke="${TRAIT}" stroke-width="22" stroke-linecap="round"/><path d="M ${pt(mx, my)} L ${pt(mx + fx * 46, my + fy * 46)}" stroke="${peau}" stroke-width="12" stroke-linecap="round"/>`;
	}
	s += `<circle cx="${r1(mx)}" cy="${r1(my)}" r="25" fill="${peau}" stroke="${TRAIT}" stroke-width="${E}"/>`;
	if (main === 'pouce') s += `<path d="M ${pt(mx, my - 14)} L ${pt(mx, my - 48)}" stroke="${TRAIT}" stroke-width="24" stroke-linecap="round"/><path d="M ${pt(mx, my - 14)} L ${pt(mx, my - 48)}" stroke="${peau}" stroke-width="13" stroke-linecap="round"/>`;
	else s += `<path d="M ${pt(mx - cote * 18, my - 10)} q ${-cote * 14} -6 ${-cote * 16} 6" fill="none" stroke="${TRAIT}" stroke-width="4" stroke-linecap="round"/>`;
	return s;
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

/**
 * Le personnage en SVG (à mettre dans <svg viewBox="0 0 600 1000">).
 * etat : {bouche 0-1, yeux 0-1, expression, regard -1..1, regardY, pose, cote, t (secondes), bras?: {gauche, droit}}
 */
export function dessinerPersonnage(config, etat = {}) {
	const c = completer(config);
	const et = {bouche: 0, yeux: 1, expression: 'sourire', regard: 0, regardY: 0, pose: 'parle', cote: 1, t: 0, ...etat};
	const T = geomTete(c), K = corps(c);
	const peau = c.espece === 'humain' ? c.peau : c.espece === 'robot' ? '#b9c3cf' : c.fourrure;
	const B = et.bras || anglesPose(et.pose, et.cote, et.t);
	const vieux = c.age === 'age' && c.espece === 'humain';
	const souffle = Math.sin(et.t * 2.2) * 3, penche = vieux ? 3 : 0, hoche = (et.bouche || 0) * 4 + Math.sin(et.t * 1.3) * 2;
	let s = `<g transform="translate(0 ${r1(souffle * 0.4)})">`;
	const tg = `<g transform="rotate(${r1(penche + Math.sin(et.t * 0.9) * 1.6)} 300 ${K.cou}) translate(0 ${r1(hoche)})">`;
	// l'ombre au sol, les jambes et les chaussures
	s += `<ellipse cx="300" cy="985" rx="170" ry="18" fill="#000" opacity=".18"/>`;
	const pantalon = c.tenue === 'robe' ? peau : c.tenue === 'salopette' ? c.couleur_tenue : c.espece === 'robot' ? '#8e99a6' : '#33384a';
	for (const k of [-1, 1]) {
		s += `<path d="M ${pt(300 + k * 52, K.bas - 30)} L ${pt(300 + k * 60, 950)}" stroke="${TRAIT}" stroke-width="72" stroke-linecap="round"/><path d="M ${pt(300 + k * 52, K.bas - 30)} L ${pt(300 + k * 60, 950)}" stroke="${pantalon}" stroke-width="60" stroke-linecap="round"/>`;
		s += `<path d="M ${pt(300 + k * 30, 950)} Q ${pt(300 + k * 62, 918)} ${pt(300 + k * 110, 948)} Q ${pt(300 + k * 120, 975)} ${pt(300 + k * 92, 978)} L ${pt(300 + k * 30, 978)} Z" fill="#2a2230" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
	}
	// les cheveux de derrière (longs, queue de cheval, touffes) passent derrière le corps
	if (c.espece === 'humain') s += tg + cheveuxDerriere(c, T) + '</g>';
	// les bras derrière le corps quand ils pendent ; devant quand ils montrent
	const devant = (b) => b[0] > 40;
	if (!devant(B.gauche)) s += bras(c, K, -1, ...B.gauche);
	if (!devant(B.droit)) s += bras(c, K, 1, ...B.droit);
	s += `<rect x="${300 - 34}" y="${K.cou - 30}" width="68" height="70" fill="${peau}" stroke="${TRAIT}" stroke-width="${E}"/><path d="M ${pt(266, K.cou + 10)} Q 300 ${K.cou + 26} 334 ${K.cou + 10}" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="10" opacity=".7"/>`;
	s += tenue(c, K) + accessoire(c, K);
	if (c.espece === 'robot' && c.tenue === 'tshirt') s += `<rect x="250" y="${K.epY + 60}" width="100" height="70" rx="12" fill="#132033" stroke="${TRAIT}" stroke-width="4"/><circle cx="276" cy="${K.epY + 95}" r="10" fill="#39e0ff"/><circle cx="324" cy="${K.epY + 95}" r="10" fill="${c.couleur_tenue}"/>`;
	if (devant(B.gauche)) s += bras(c, K, -1, ...B.gauche);
	if (devant(B.droit)) s += bras(c, K, 1, ...B.droit);
	// la tête, qui hoche un peu quand il parle
	s += tg;
	if (c.espece === 'robot') s += teteRobot(c, T, et);
	else if (c.espece !== 'humain') s += teteAnimal(c, T, et);
	else {
		s += oreilles(c, T, peau);
		s += `<path d="${formeVisage(c, T)}" fill="${peau}" stroke="${TRAIT}" stroke-width="${E}" stroke-linejoin="round"/>`;
		s += `<path d="${formeVisage(c, {...T, rx: T.rx - 10, ry: T.ry - 10, cx: T.cx + 14, cy: T.cy + 8})}" fill="${nuance(peau, -0.08)}" opacity=".45" style="mix-blend-mode:multiply"/>`;
		if (vieux) s += `<path d="M ${pt(T.cx - 50, T.cy - 96)} q 50 -12 100 0 M ${pt(T.cx - 36, T.cy - 112)} q 36 -9 72 0" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="4" stroke-linecap="round"/><path d="M ${pt(T.cx - 78, T.cy + 50)} q -6 30 10 52 M ${pt(T.cx + 78, T.cy + 50)} q 6 30 -10 52" fill="none" stroke="${nuance(peau, -0.25)}" stroke-width="4" stroke-linecap="round"/>`;
		if (c.joues === 'oui') s += `<ellipse cx="${T.cx - 84}" cy="${T.cy + 44}" rx="26" ry="15" fill="#ff7a8a" opacity=".32"/><ellipse cx="${T.cx + 84}" cy="${T.cy + 44}" rx="26" ry="15" fill="#ff7a8a" opacity=".32"/>`;
		s += yeux(c, T, et) + sourcils(c, T, et.expression) + nez(c, T);
		const yb = T.cy + (c.nez === 'long' ? 92 : 84);
		s += bouche(c, T, et, yb);
		s += barbe(c, T, et, yb);
		if (c.barbe === 'barbe' || c.barbe === 'grande_barbe') s += bouche(c, T, et, yb + 6);
		s += cheveuxDevant(c, T);
		s += lunettes(c, T);
	}
	if (c.espece !== 'robot') s += chapeau(c, T);
	else if (c.chapeau !== 'aucun') s += chapeau(c, T);
	s += '</g></g>';
	return s;
}

/** les cheveux du savant n'ont pas besoin de couleur claire pour rester lisibles : un contraste minimal est garanti par le trait */
export const estClair = clair;
