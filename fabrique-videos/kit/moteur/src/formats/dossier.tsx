// Le style « Le dossier d'enquête » (dossier), refait en 3.34 : un vrai tableau d'enquête, en plein jour. Du liège, de la feutrine ou des planches, et devant,
// le bureau de l'enquêteur. Chaque pièce y est posée d'un geste, punaisée, et pend vraiment à sa punaise : de vrais tirages de photos et de gravures, des notes
// tapées à la machine, un tampon de bois qui frappe, un feutre qui entoure, un fil rouge tendu d'un indice à l'autre, une loupe, la France découpée en relief.
// `TableauDossier` : la caméra glisse d'un indice au suivant sur un grand tableau, puis elle recule et le montre en entier, dans son cadre.
// Aucune lueur, aucun halo : la beauté vient des matières et des gestes. Une pièce au repos n'est peinte qu'une fois, sur sa propre toile.
// La carte : moteur/public/cartes/departements.geojson (IGN Admin Express, Licence Ouverte), propriétés {code, nom}. Les objets viennent de atelier3d/enquete.py.
import React, {useLayoutEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile} from 'remotion';
import {geoMercator, geoPath} from 'd3-geo';
import {media} from './base';
import {attendreImages, imagePrete} from '../pate';
import {CoupDeTampon, Mots, Regie, Toile, type Zone} from '../toile';
import {choisi} from '../absents';
import {ID} from '../identite';
import {PAYS_GEO} from './pays';
import {NOMS_PAYS} from './pays-noms';
import {PIECES} from '../pieces';
import {PUNAISES, adressePapier, adressesOutil, auHasard, contour, courbeFil, empreinte, feuille, fil, frappe, graineDe, lePas, lignes, ombreFeuille, outil, plis, ruban, trait, uneToile, type NomOutil, type NomPapier, type Pinceau, type Point} from '../papiers';

export const MACHINE_DOS = 'SpecialElite, Courier New, monospace';
export const SERRE_DOS = 'Oswald, Impact, sans-serif';
export const ROUGE_DOS = '#b3221b', PAPIER_DOS = '#efe3c8', ENCRE_DOS = '#2a1d12', CREME_DOS = '#f3e6c6';
const FEUTRE = '#d3241c';

const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = (x: number) => { const k = borne(x); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const rad = (d: number) => (d * Math.PI) / 180;

// ---------- les polices et la carte ----------
let polices: Promise<void> | null = null, PRETES = false;
const chargerPolices = () => polices || (polices = Promise.all([
	new FontFace('SpecialElite', `url(${staticFile('polices/SpecialElite-400.ttf')})`).load(),
	new FontFace('Oswald', `url(${staticFile('polices/Oswald-variable.ttf')})`, {weight: '200 700'}).load(),
	new FontFace('Caladea', `url(${staticFile('polices/Caladea-700.ttf')})`, {weight: '700'}).load(),
].map((p) => p.then((f) => { (document.fonts as any).add(f); }).catch(() => {}))).then(() => { PRETES = true; }));
/** les lettres se peignent sur une toile : tout attend que les polices soient là */
const usePolicesDos = () => {
	const [ok, mettre] = useState(PRETES);
	useLayoutEffect(() => { if (ok) return; const h = delayRender('dossier : polices'); chargerPolices().then(() => { mettre(true); requestAnimationFrame(() => continueRender(h)); }); }, [ok]);
	return ok;
};
const cartes: Record<string, Promise<any>> = {};
/** le monde entier, pour une affaire hors de France : `code` d'un pays = son nom en français (« États-Unis »), ou ses deux lettres (« US ») */
const MONDE = () => ({monde: true, features: PAYS_GEO.map((f) => { const n = NOMS_PAYS[f.id] || ['', '']; return {...f, properties: {code: n[0] || f.properties.name, nom: n[1] || f.properties.name}}; }).filter((f) => f.properties.code !== 'AQ')});
/** à appeler en tête du film : attend les polices et la carte (null tant qu'elles ne sont pas là ; le rendu attend). Les départements français, ou `usePretDossier('monde')` pour tous les pays */
export const usePretDossier = (carte = 'cartes/departements.geojson') => {
	const [geo, setGeo] = useState<any>(null);
	const [h] = useState(() => delayRender('dossier : polices et carte'));
	useLayoutEffect(() => {
		cartes[carte] = cartes[carte] || (carte === 'monde' ? Promise.resolve().then(MONDE) : fetch(carte.includes('://') || carte.startsWith('/') ? carte : staticFile(carte)).then((r) => r.json()));
		Promise.all([chargerPolices(), cartes[carte]]).then(([, g]) => { setGeo(g); continueRender(h); }).catch(() => continueRender(h));
	}, [h, carte]);
	return geo;
};

// ---------- la toile : peinte une fois, reprise telle quelle tant que rien ne change ----------

// ---------- une pièce : elle arrive, on la punaise, elle se balance ; à la fin, on arrache la punaise et elle tombe ----------
type Pin = {x: number; y: number; nom?: 'punaise' | 'epingle'; teinte?: string; e?: number};
const teinteDe = (s: string) => PUNAISES[graineDe(s) % 5];
/** le milieu d'une pièce qui pend à sa punaise : `p` la punaise, `d` la distance de la punaise au milieu, l'angle en degrés */
const pendu = (px: number, py: number, d: number, angle: number): Point => [px - Math.sin(rad(angle)) * d, py + Math.cos(rad(angle)) * d];
type PropsPiece = {t: number; a: number; fin?: number; x: number; y: number; l: number; h: number; angle?: number; cle: string; images?: string[]; dessin: (g: Pinceau) => void; dessus?: (g: Pinceau, depuis: number) => void; suite?: number; punaises?: Pin[]; souleve?: number; coup?: number; ombre?: number; children?: React.ReactNode};
const SORTIE = 0.4;
/** (x, y) = son milieu, une fois posée ; `dessin` la peint à plat, autour de (0, 0) ; `dessus` = ce qui s'y ajoute (des lettres, l'encre d'un tampon) ; `coup` = la seconde où l'on frappe dessus */
const Piece: React.FC<PropsPiece> = ({t, a, fin = 999, x, y, l, h, angle = 0, cle, images = [], dessin, dessus, suite = 0, punaises = [], souleve = 1, coup = -9, ombre = 1, children}) => {
	const graine = graineDe(cle), u = t - a, w = t - fin - 0.05 * auHasard(graine); if (u < 0 || w > SORTIE) return null;
	const sens = auHasard(graine + 3) > 0.5 ? 1 : -1, k = 1 - Math.pow(1 - borne(u / 0.24), 3), tombe = w > 0 ? Math.pow(w / SORTIE, 2.2) : 0, v = u - 0.2, c = t - coup;
	const balance = (v > 0 && v < 0.6 ? (punaises.length === 1 ? Math.min(1.9, 900 / Math.max(l, h)) : 0.3) * Math.exp(-5.6 * v) * Math.sin(v * 18) * sens : 0) + (c > 0 && c < 0.4 ? 0.9 * Math.exp(-10 * c) * Math.sin(c * 46) : 0);
	const bouge = u < 0.8 || w > 0 || (c > 0 && c < 0.4), haut = 130 * (1 - k) + (w > 0 ? 70 * borne(w / 0.1) : 0), z = 1 + 0.3 * (1 - k) - (c > 0 && c < 0.2 ? 0.018 * (1 - c / 0.2) : 0), tourne = 6 * (1 - k) * sens + balance + 26 * tombe * sens;
	const p = borne((u - 0.12) / 0.12), ph = w > 0 ? 260 * borne(w / 0.13) : 260 * (1 - p) * (1 - p), po = w > 0 ? 1 - borne(w / 0.13) : borne((u - 0.1) / 0.05);
	const r = rad(angle), C = Math.abs(Math.cos(r)), S = Math.abs(Math.sin(r)), L = l * C + h * S, H = l * S + h * C, R = Math.hypot(l, h) * 0.65 + 150, P = punaises[0] || {x: 0, y: -h / 2};
	const x0 = bouge ? Math.max(-90, x - R) : x - L / 2 - 26, y0 = bouge ? Math.max(-60, y - R) : y - H / 2 - 84, x1 = bouge ? Math.min(1170, x + R) : x + L / 2 + 62, y1 = bouge ? (w > 0 ? 1960 : Math.min(1960, y + R)) : y + H / 2 + 72;
	const poser = (g: Pinceau) => { g.translate(x, y + 1900 * tombe); g.rotate(r); g.translate(P.x, P.y); g.rotate(rad(tourne)); g.scale(z, z); g.translate(-P.x, -P.y); };
	const teintes = punaises.map((q) => q.nom || 'punaise'), I = [...images, ...[...new Set(teintes)].flatMap((n) => adressesOutil(n as NomOutil))];
	return (
		<>
			<Toile x={x0} y={y0} l={x1 - x0} h={y1 - y0} images={I} cle={`${cle}|${x}|${y}|${angle}|${bouge ? t.toFixed(3) : 'repos'}`} suite={bouge ? 0 : suite} peindre={(g, depuis) => {
				if (depuis < 0) {
					if (ombre > 0) { const o = ombreFeuille(cle, l, h, souleve); g.save(); g.translate(haut * 0.5, haut * 0.7); poser(g); g.globalAlpha = ombre * (1 - 0.0035 * haut); g.drawImage(o.c, o.x, o.y, o.l, o.h); g.restore(); }
					g.save(); poser(g); g.globalAlpha = borne(0.3 + u / 0.06);
					if (bouge) { const f = uneToile(`feuille|${cle}`, l + 80, h + 80, (q) => { q.translate(l / 2 + 40, h / 2 + 40); dessin(q); }); g.drawImage(f, -l / 2 - 40, -h / 2 - 40, l + 80, h + 80); } else dessin(g);
					dessus?.(g, 0); g.restore();
					if (po > 0) for (const q of punaises) { g.save(); poser(g); g.translate(q.x, q.y); g.rotate(-rad(angle + tourne)); g.globalAlpha = po; outil(g, q.nom || 'punaise', 0, 0, {e: q.e || 0.92, haut: ph, teinte: q.teinte || PUNAISES[graine % 5]}); g.restore(); }
				} else { g.save(); poser(g); dessus?.(g, depuis); g.restore(); }
			}} />
			{children}
		</>
	);
};

// ---------- les notes, les tampons ----------
const encreLisible = (c: string) => { const m = /^#(..)(..)(..)$/.exec(c); if (!m) return c; const [r, v, b] = m.slice(1).map((q) => parseInt(q, 16)); return r * 0.3 + v * 0.59 + b * 0.11 > 150 ? ENCRE_DOS : c; };
const LETTRES = 38;   // lettres tapées par seconde
/** une note tapée à la machine : le papier est posé juste avant `a`, les lettres se frappent une à une à partir de `a` ; à `fin`, on l'arrache. `fond={false}` : sans feuille, chaque ligne sur son ruban de papier ; `tenue` : 'punaise', 'scotch' (une ligne large l'est d'office) ou 'rien' (tenue devant le tableau) */
export const TapeDossier: React.FC<{t: number; a: number; texte: string; x?: number; y: number; taille?: number; couleur?: string; fond?: boolean; largeur?: number; centre?: boolean; fin?: number; angle?: number; papier?: NomPapier; tenue?: 'punaise' | 'scotch' | 'rien'}> = ({t, a, texte, x = 70, y, taille = 46, couleur = ENCRE_DOS, fond = true, largeur, centre, fin = 999, angle, papier = 'note', tenue}) => {
	const pret = usePolicesDos(); if (!pret || t < a - 0.2) return null;
	const graine = graineDe(texte), L = lignes(texte, `${taille}px ${MACHINE_DOS}`, largeur || 960), lm = Math.max(...L.map((q) => q.l)), total = L.reduce((s, q) => s + [...q.texte].length, 0), n = Math.min(total, Math.floor(Math.max(0, t - a) * LETTRES));
	const bord = 30, scotch = fond && (tenue ? tenue === 'scotch' : L.length === 1 && lm > 380), marge = fond ? (scotch ? 18 : 40) : 12, pas = fond ? 1.2 : 1.5, l = Math.ceil(lm + 2 * bord), h = Math.ceil(L.length * taille * pas + marge + (fond ? 20 : 10));
	const cx = centre ? 540 : x + l / 2, cy = y + 14 - marge + h / 2, an = angle ?? (auHasard(graine) - 0.5) * 2.6, encre = encreLisible(couleur);
	let reste = n; const vu = L.map((q) => { const c = [...q.texte], v = c.slice(0, Math.max(0, reste)).join(''); reste -= c.length; return v; }).join('\n');
	return (
		<Piece t={t} a={a - 0.2} fin={fin} x={cx} y={cy} l={l} h={h} angle={an} cle={`note|${texte}|${taille}|${papier}|${fond}|${largeur || 0}|${encre}`} images={[adressePapier(papier)]} suite={n} souleve={fond ? 0.8 : 0} ombre={fond ? 1 : 0} punaises={fond && !scotch && tenue !== 'rien' ? [{x: 0, y: -h / 2 + 16}] : []}
			dessin={(g) => {
				if (!fond) { L.forEach((q, i) => ruban(g, centre ? 0 : -l / 2 + q.l / 2 + bord, -h / 2 + marge + taille * pas * (i + 0.5) - 5, q.l + 54, taille * 1.36, (auHasard(graine + i) - 0.5) * 1.2, graine + i, '#efe3bd')); return; }
				feuille(g, {l, h, graine, dechire: auHasard(graine + 5) > 0.45 ? ['bas'] : []}, papier); if (h > 190) plis(g, l, h, 1, 2, 0.5);
				if (scotch) { ruban(g, -l / 2 + 4, -h / 2 + 5, 92, 36, -40, graine); ruban(g, l / 2 - 4, -h / 2 + 5, 92, 36, 38, graine + 7); }
			}}
			dessus={(g, depuis) => frappe(g, L, n, {x: -l / 2 + bord, y: -h / 2 + marge + (fond ? 0 : taille * 0.1), taille, couleur: encre, centre, largeur: lm, pas}, Math.max(0, depuis))}>
			{t < fin && <Mots x={cx} y={cy + (marge - 20) / 2} texte={vu} police={MACHINE_DOS} taille={taille} pas={pas} angle={an} centre largeur={lm} />}
		</Piece>
	);
};
/** un tampon de bois tombe, frappe à `a` et repart : il laisse un double cadre d'encre (« AFFAIRE CLASSÉE », « NON RÉSOLU ») sur une fiche punaisée. `carte={false}` : l'encre directement sur ce qu'il y a dessous */
export const TamponDossier: React.FC<{t: number; a: number; texte: string; x?: number; y: number; couleur?: string; taille?: number; angle?: number; fin?: number; carte?: boolean}> = ({t, a, texte, x = 540, y, couleur = ROUGE_DOS, taille = 84, angle = -10, fin = 999, carte = true}) => {
	const pret = usePolicesDos(); if (!pret || t < a - 0.4) return null;
	const e = empreinte(texte, taille, couleur), encre = t - a >= 0.05, ac = angle * 0.35, d = rad(angle - ac), l = Math.ceil(e.l * Math.cos(d) + Math.abs(e.h * Math.sin(d)) + 60), h = Math.ceil(e.h * Math.cos(d) + Math.abs(e.l * Math.sin(d)) + 76);
	return (
		<>
			{carte && <Piece t={t} a={a - 0.4} fin={fin} x={x} y={y - 8} l={l} h={h} angle={ac} coup={a + 0.05} cle={`fiche|${texte}|${taille}|${couleur}`} images={[adressePapier('note')]} suite={encre ? 1 : 0} punaises={[{x: 0, y: -h / 2 + 18}]} souleve={0.7}
				dessin={(g) => { feuille(g, {l, h, graine: graineDe(texte), coins: 5}, 'note'); g.strokeStyle = 'rgba(150,60,50,.28)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-l / 2 + 4, -h / 2 + 38); g.lineTo(l / 2 - 4, -h / 2 + 38); g.stroke(); }}
				dessus={(g) => { if (!encre) return; g.translate(0, 12); g.save(); g.rotate(d); g.globalAlpha = 0.95; g.globalCompositeOperation = 'multiply'; g.drawImage(e.c, -e.c.width / 2, -e.c.height / 2); g.restore(); }} />}
			<CoupDeTampon t={t} a={a} texte={texte} x={x} y={y} couleur={couleur} taille={taille} angle={angle} fin={fin} encre={!carte} />
		</>
	);
};

// ---------- le feutre : il écrit pour de vrai, puis il s'en va ----------
const Marqueur: React.FC<{t: number; a: number; d: number; fin?: number; traits: Point[][]; couleur?: string; ep?: number; cle: string}> = ({t, a, d, fin = 999, traits, couleur = FEUTRE, ep = 13, cle}) => {
	if (t < a - 0.12 || t > fin + 0.2) return null;
	const P = traits.map((q) => lePas(q)), N = P.map((q) => q.length - 1), total = N.reduce((s, n) => s + n, 0), k = Math.round(doux((t - a) / d) * total), T = P.flat(), graine = graineDe(cle);
	const x0 = Math.min(...T.map((q) => q[0])) - 26, y0 = Math.min(...T.map((q) => q[1])) - 26, x1 = Math.max(...T.map((q) => q[0])) + 26, y1 = Math.max(...T.map((q) => q[1])) + 26;
	let reste = k, ici: Point = P[0][0]; for (let i = 0; i < P.length; i++) { if (reste <= 0 && i) break; ici = P[i][Math.min(N[i], Math.max(0, reste))]; reste -= N[i]; }
	const part = borne((t - a - d - 0.03) / 0.24), vient = 1 - borne((t - a + 0.12) / 0.12), px = ici[0] + part * part * 700 + vient * 160, py = ici[1] - part * part * 180 + vient * 90;
	return (
		<>
			{k > 0 && <Toile x={x0} y={y0} l={x1 - x0} h={y1 - y0} cle={`${cle}|${couleur}|${ep}|${k}`} style={t > fin ? {opacity: 1 - borne((t - fin) / 0.2)} : undefined} peindre={(g) => { let r = k; P.forEach((q, i) => { if (r > 0) trait(g, q, r / Math.max(1, N[i]), couleur, ep, graine + i * 5); r -= N[i]; }); }} />}
			{part < 1 && t < fin && <Toile local x={px - 90} y={py - 480} l={560} h={560} images={adressesOutil('feutre')} cle={`feutre|${couleur}|${part > 0 || vient > 0 ? 1 : 0}`} peindre={(g) => outil(g, 'feutre', 90, 480, {haut: part > 0 || vient > 0 ? 34 : 5, teinte: couleur})} />}
		</>
	);
};
/** une flèche au feutre, de (x1, y1) vers (x2, y2) : elle se courbe à peine */
export const FlecheDossier: React.FC<{t: number; a: number; x1: number; y1: number; x2: number; y2: number; fin?: number; couleur?: string}> = ({t, a, x1, y1, x2, y2, fin = 999, couleur}) => {
	const d = Math.hypot(x2 - x1, y2 - y1) || 1, s = x2 >= x1 ? -1 : 1, mx = (x1 + x2) / 2 - ((y2 - y1) / d) * d * 0.13 * s, my = (y1 + y2) / 2 + ((x2 - x1) / d) * d * 0.13 * s, q = Array.from({length: 25}, (_, i): Point => { const k = i / 24, j = 1 - k; return [j * j * x1 + 2 * j * k * mx + k * k * x2, j * j * y1 + 2 * j * k * my + k * k * y2]; });
	const an = Math.atan2(y2 - my, x2 - mx), pointe = (b: number): Point => [x2 - 52 * Math.cos(an + b), y2 - 52 * Math.sin(an + b)];
	return <Marqueur t={t} a={a} d={0.36} fin={fin} couleur={couleur} cle={`fleche|${x1}|${y1}|${x2}|${y2}`} traits={[q, [pointe(-0.55), [x2, y2], pointe(0.55)]]} />;
};
/** une rature au feutre en croix sur une zone (x, y, l, h) : un tampon qu'on dément */
export const RatureDossier: React.FC<{t: number; a: number; x: number; y: number; l: number; h: number; fin?: number}> = ({t, a, x, y, l, h, fin = 999}) => (
	<Marqueur t={t} a={a - 0.1} d={0.46} fin={fin} ep={19} cle={`rature|${x}|${y}|${l}|${h}`} traits={[[[x, y], [x + l * 0.5, y + h * 0.46], [x + l, y + h]], [[x, y + h], [x + l * 0.5, y + h * 0.52], [x + l, y]]]} />
);
/** un ovale au feutre autour d'un détail : (x, y) son milieu, `l` et `h` sa largeur et sa hauteur */
export const EntoureDossier: React.FC<{t: number; a: number; x: number; y: number; l: number; h: number; fin?: number; couleur?: string}> = ({t, a, x, y, l, h, fin = 999, couleur}) => (
	<Marqueur t={t} a={a} d={0.5} fin={fin} couleur={couleur} cle={`ovale|${x}|${y}|${l}|${h}`} traits={[Array.from({length: 61}, (_, i): Point => { const k = i / 60, w = -2 + k * 6.9, r = 1.02 - 0.06 * k + 0.02 * Math.sin(k * 9); return [x + (l / 2) * r * Math.cos(w), y + (h / 2) * r * Math.sin(w)]; })]} />
);
/** un mot souligné au feutre : de (x, y) sur `l` points */
export const SouligneDossier: React.FC<{t: number; a: number; x: number; y: number; l: number; fin?: number; couleur?: string}> = ({t, a, x, y, l, fin = 999, couleur}) => (
	<Marqueur t={t} a={a} d={0.26} fin={fin} couleur={couleur} cle={`souligne|${x}|${y}|${l}`} traits={[Array.from({length: 13}, (_, i): Point => [x + (l * i) / 12, y + 5 * Math.sin(i * 0.7) - 4 * (i / 12)])]} />
);
/** un fil rouge tendu de `de` à `vers` : il se tire en `duree` secondes, puis il tremble. Deux punaises rouges le tiennent, sauf `punaises={false}` ; `bouts` = les punaises qui y sont déjà (le fil se noue dessous) */
export const FilDossier: React.FC<{t: number; a: number; de: Point; vers: Point; duree?: number; mou?: number; couleur?: string; punaises?: boolean; bouts?: Pin[]; fin?: number; ep?: number}> = ({t, a, de, vers, duree = 0.6, mou = 0.045, couleur = '#c4211a', punaises = true, bouts, fin = 999, ep = 8}) => {
	if (t < a || t > fin) return null;
	const k = doux((t - a) / duree), v = t - a - duree, vit = v < 0.7, m = mou * (v < 0 ? 0.5 + 0.5 * k : 1 + 1.5 * Math.exp(-6 * v) * Math.sin(v * 30)), d = Math.hypot(vers[0] - de[0], vers[1] - de[1]), bas = d * mou * 2.6 + 40;
	const x0 = Math.min(de[0], vers[0]) - 60, x1 = Math.max(de[0], vers[0]) + 90, y0 = Math.min(de[1], vers[1]) - 100, y1 = Math.max(de[1], vers[1]) + bas, B: Pin[] = bouts || [{x: de[0], y: de[1]}, {x: vers[0], y: vers[1]}];
	return <Toile x={x0} y={y0} l={x1 - x0} h={y1 - y0} images={[...new Set(['punaise', ...B.map((b) => b.nom || 'punaise')])].flatMap((n) => adressesOutil(n as NomOutil))} cle={`fil|${de}|${vers}|${couleur}|${punaises}|${ep}|${B.map((b) => `${b.nom}${b.teinte}`)}|${vit ? t.toFixed(3) : 'tendu'}`} peindre={(g) => {
		fil(g, courbeFil(de, vers, m), k, ep, couleur); if (!punaises && !bouts) return;
		B.forEach((b, i) => { if (i && k < 0.96) return; const deja = Boolean(bouts && b.teinte); outil(g, b.nom || 'punaise', b.x, b.y, {e: b.e ?? 0.8, teinte: b.teinte || PUNAISES[0], haut: i && !deja ? 120 * (1 - borne((k - 0.96) / 0.04)) : 0, force: deja ? 0 : 1}); });
	}} />;
};

// ---------- les photos ----------
/** où est la photo dans son tirage : `L` × `H` le tirage, (ix, iy, il, ih) l'image dedans, `sh` la hauteur prise dans le fichier */
const cadreGravure = (im: HTMLImageElement, l: number, h: number, legende?: string) => {
	const petite = l < 600, bord = petite ? 16 : 20, R = im.naturalHeight / im.naturalWidth; let il = l - 2 * bord, ih = il * R, sh = im.naturalHeight;
	if (ih > h) { if (petite) { sh = im.naturalHeight * (h / ih); ih = h; } else { il = h / R; ih = h; } }
	const taille = petite ? 30 : 36, T = legende ? lignes(legende, `${taille}px ${MACHINE_DOS}`, Math.max(il, petite ? 0 : 460) - 8) : [], lt = Math.max(0, ...T.map((q) => q.l)), L = Math.ceil(Math.max(il, lt + 12) + 2 * bord), H = Math.ceil(ih + 2 * bord + (T.length ? T.length * taille * 1.16 + 12 : 0));
	return {L, H, bord, il, ih, sh, ix: -il / 2, iy: -H / 2 + bord, taille, T, lt};
};
type PropsGravure = {t: number; a: number; b?: number; image: string; x?: number; y?: number; l?: number; h?: number; angle?: number; legende?: string; loupe?: {a: number; b?: number; de: Point; vers?: Point; zoom?: number}; punaise?: string};
const adresseGravure = (image: string) => media(/\.(jpe?g|png|webp)$/i.test(image) ? image : `medias/gravures/${image}.jpg`);
/** une gravure, une photo ancienne ou une vraie photo libre (medias/gravures/<image>.jpg), tirée sur du papier et punaisée  : elle pend à sa punaise, en (`x`, `y`) ; `l` = sa largeur
 *  (petite, elle se pose à côté du lieu, sur la carte de l'ouverture), `h` = sa hauteur au plus : une image tout en hauteur ne descend jamais sur les sous-titres.
 *  `loupe` : une vraie loupe passe dessus et grossit un détail ; `de` et `vers` = le détail, en parts de l'image ([0, 0] en haut à gauche, [1, 1] en bas à droite) ; elle s'en va à `b` (3 secondes après, sinon) */
export const GravureDossier: React.FC<PropsGravure> & {ancre?: (p: PropsGravure) => Pin} = ({t, a, b = 999, image, x = 540, y = 470, l = 920, h = l < 600 ? l * 0.72 : 1270 - y, angle = -2.5, legende, loupe, punaise}) => {
	const pret = usePolicesDos(), u = adresseGravure(image), [, vue] = useState(0);
	useLayoutEffect(() => { if (t >= a - 0.4 && t < b + 1) attendreImages([u], () => vue((n) => n + 1)); });
	const im = imagePrete(u); if (!pret || !im || t < a) return null;
	const c = cadreGravure(im, l, h, legende), [cx, cy] = pendu(x, y, c.H / 2 - 20, angle), graine = graineDe(image + l), pin: Pin = {x: 0, y: -c.H / 2 + 20, teinte: punaise || teinteDe(image)};
	const photo = (g: Pinceau) => { g.save(); g.filter = 'sepia(.16) contrast(1.05)'; g.drawImage(im, 0, 0, im.naturalWidth, c.sh, c.ix, c.iy, c.il, c.ih); g.restore(); };
	const lp = loupe && t > loupe.a - 0.35 && t < Math.min(b, loupe.b ?? loupe.a + 3) + 0.35 ? loupe : null;
	return (
		<>
			<Piece t={t} a={a} fin={b} x={cx} y={cy} l={c.L} h={c.H} angle={angle} cle={`photo|${image}|${l}|${h}|${legende || ''}`} images={[u, adressePapier('photo')]} punaises={[pin]} souleve={1.25} dessin={(g) => {
				feuille(g, {l: c.L, h: c.H, graine, coins: 7}, 'photo'); photo(g); const q = g.createLinearGradient(c.ix, c.iy, c.ix + c.il, c.iy + c.ih); q.addColorStop(0, 'rgba(255,250,235,.17)'); q.addColorStop(0.34, 'rgba(255,250,235,.05)'); q.addColorStop(0.36, 'rgba(255,250,235,0)'); q.addColorStop(1, 'rgba(40,20,5,.10)'); g.fillStyle = q; g.fillRect(c.ix, c.iy, c.il, c.ih);
				g.lineWidth = 2; g.strokeStyle = 'rgba(40,22,10,.35)'; g.strokeRect(c.ix + 1, c.iy + 1, c.il - 2, c.ih - 2); g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(c.ix, c.iy + c.ih + 1); g.lineTo(c.ix + c.il + 1, c.iy + c.ih + 1); g.lineTo(c.ix + c.il + 1, c.iy); g.stroke();
				// le coin du bas se soulève : la lumière glisse dessus
				const k = Math.min(150, c.L * 0.22), e = g.createLinearGradient(c.L / 2 - k, c.H / 2 - k * 0.62, c.L / 2, c.H / 2); g.save(); g.beginPath(); g.moveTo(c.L / 2 - 2, c.H / 2 - k); g.lineTo(c.L / 2 - 2, c.H / 2 - 4); g.lineTo(c.L / 2 - k * 1.2, c.H / 2 - 2); g.closePath(); g.clip(); e.addColorStop(0.28, 'rgba(60,35,15,0)'); e.addColorStop(0.46, 'rgba(60,35,15,.20)'); e.addColorStop(0.6, 'rgba(255,255,255,.34)'); e.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = e; g.fillRect(-c.L / 2, -c.H / 2, c.L, c.H); g.restore();
				if (c.T.length) frappe(g, c.T, 999, {x: -c.lt / 2, y: c.iy + c.ih + 14, taille: c.taille, couleur: ENCRE_DOS, centre: true, largeur: c.lt, pas: 1.16});
			}}>
				{c.T.length > 0 && t < b && <Mots x={cx} y={cy + c.iy + c.ih + 14 + (c.T.length * c.taille * 1.16) / 2} texte={c.T.map((q) => q.texte).join('\n')} police={MACHINE_DOS} taille={c.taille} pas={1.16} angle={angle} />}
			</Piece>
			{lp && (() => {
				const fin = Math.min(b, lp.b ?? lp.a + 3), vient = 1 - Math.pow(borne((t - lp.a + 0.35) / 0.35), 0.6), part = borne((t - fin) / 0.3), k = lp.vers ? doux((t - lp.a - 0.15) / Math.max(0.6, Math.min(2.4, fin - lp.a - 0.5))) : 0, f: Point = [lp.de[0] + ((lp.vers || lp.de)[0] - lp.de[0]) * k, lp.de[1] + ((lp.vers || lp.de)[1] - lp.de[1]) * k];
				const px = c.ix + c.il * f[0], py = c.iy + c.ih * f[1], q = rad(angle), zo = lp.zoom || 1.9, E = 1.18, Rl = 146 * E, lx = cx + px * Math.cos(q) - py * Math.sin(q) + vient * 700 + part * part * 800, ly = cy + px * Math.sin(q) + py * Math.cos(q) + vient * 500 + part * part * 500;
				return <Toile x={lx - 260} y={ly - 260} l={760} h={860} images={[u, ...adressesOutil('loupe')]} cle={`loupe|${t.toFixed(3)}`} peindre={(g) => {
					g.save(); g.translate(lx, ly); g.beginPath(); g.arc(0, 0, Rl, 0, 7); g.clip(); g.fillStyle = '#efe6d2'; g.fillRect(-Rl, -Rl, 2 * Rl, 2 * Rl); g.rotate(q); g.scale(zo, zo); g.translate(-px, -py); photo(g); g.restore();
					g.save(); g.translate(lx, ly); g.lineWidth = 16; g.strokeStyle = 'rgba(30,16,6,.22)'; g.beginPath(); g.arc(3, 5, Rl - 7, 0, 7); g.stroke(); g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(0, 0, Rl - 26, -2.75, -2.1); g.stroke(); g.beginPath(); g.arc(0, 0, Rl - 26, -1.95, -1.84); g.stroke(); g.restore();
					outil(g, 'loupe', lx, ly, {e: E, haut: 26 + 240 * vient + 200 * part});
				}} />;
			})()}
		</>
	);
};
GravureDossier.ancre = ({x = 540, y = 470, image, punaise}) => ({x, y, teinte: punaise || teinteDe(image), e: 0.92});

type PropsSachet = {t: number; a: number; fin?: number; image: string; x?: number; y?: number; l?: number; h?: number; angle?: number; legende?: string};
/** une pièce à conviction dans son sachet transparent : une vraie chose détourée (outils/autocollant.py → medias/logos/<nom>.png) ; `x` = son milieu, `y` = son haut */
export const SachetDossier: React.FC<PropsSachet> & {ancre?: (p: PropsSachet) => Pin} = ({t, a, fin = 999, image, x = 540, y = 430, l = 560, h = 720, angle = 2, legende}) => {
	const pret = usePolicesDos(), u = media(/\.(png|webp|jpe?g)$/i.test(image) ? image : `medias/logos/${image}.png`), [, vue] = useState(0); useLayoutEffect(() => { if (t >= a - 0.4) attendreImages([u], () => vue((n) => n + 1)); });
	const im = imagePrete(u); if (!pret || !im || t < a) return null;
	const T = legende ? lignes(legende, `34px ${MACHINE_DOS}`, l - 100) : [], he = T.length ? T.length * 40 + 30 : 0, e = Math.min((l - 70) / im.naturalWidth, (h - 130 - he) / im.naturalHeight), iw = im.naturalWidth * e, ih = im.naturalHeight * e, [cx, cy] = pendu(x, y + 22, h / 2 - 22, angle), my = -h / 2 + 92 + (h - 122 - he) / 2;
	return (
		<Piece t={t} a={a} fin={fin} x={cx} y={cy} l={l} h={h} angle={angle} cle={`sachet|${image}|${l}|${h}|${legende || ''}`} images={[u, adressePapier('note')]} punaises={[{x: 0, y: -h / 2 + 22, teinte: teinteDe(image)}]} ombre={0.7} dessin={(g) => {
			const p = contour({l, h, graine: 5, coins: 16}); g.save(); g.fillStyle = 'rgba(236,241,244,.62)'; g.fill(p); g.clip(p); g.save(); g.filter = 'blur(9px)'; g.globalAlpha = 0.34; const o = uneToile(`noir|${image}`, 200, 200 * (ih / iw), (q) => { q.drawImage(im, 0, 0, 200, 200 * (ih / iw)); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#3a1c08'; q.fillRect(0, 0, 999, 999); }); g.drawImage(o, -iw / 2 + 12, my - ih / 2 + 18, iw, ih); g.restore();
			g.drawImage(im, -iw / 2, my - ih / 2, iw, ih);
			// le plastique : deux grands reflets francs et des plis fins, jamais une lueur
			for (const [q, w, f] of [[-0.42, 0.10, 0.30], [-0.27, 0.035, 0.34], [0.30, 0.05, 0.20]]) { g.fillStyle = `rgba(255,255,255,${f})`; g.beginPath(); g.moveTo(l * q, -h / 2); g.lineTo(l * (q + w), -h / 2); g.lineTo(l * (q + w - 0.13), h / 2); g.lineTo(l * (q - 0.13), h / 2); g.closePath(); g.fill(); }
			g.fillStyle = '#c5281f'; g.fillRect(-l / 2, -h / 2 + 46, l, 20); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-l / 2, -h / 2 + 48, l, 4); g.fillStyle = 'rgba(70,10,5,.4)'; g.fillRect(-l / 2, -h / 2 + 62, l, 4); g.restore(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke(p); g.save(); g.translate(1.5, 2); g.lineWidth = 1.6; g.strokeStyle = 'rgba(60,70,80,.5)'; g.stroke(p); g.restore();
			if (T.length) { g.save(); g.translate(0, h / 2 - he / 2 - 22); feuille(g, {l: l - 56, h: he, graine: 9, coins: 4}, 'note'); frappe(g, T, 999, {x: -(l - 100) / 2, y: -he / 2 + 14, taille: 34, couleur: ENCRE_DOS, centre: true, largeur: l - 100, pas: 40 / 34}); g.restore(); }
		}}>{T.length > 0 && t < fin && <Mots x={cx} y={cy + h / 2 - he / 2 - 22} texte={T.map((q) => q.texte).join('\n')} police={MACHINE_DOS} taille={34} pas={40 / 34} angle={angle} />}</Piece>
	);
};
SachetDossier.ancre = ({x = 540, y = 430, image}) => ({x, y: y + 22, teinte: teinteDe(image), e: 0.92});

type PropsCoupure = {t: number; a: number; fin?: number; journal: string; date: string; titre: string; x?: number; y?: number; l?: number; taille?: number; angle?: number};
/** une coupure de presse déchirée : le vrai titre d'un vrai journal, avec son nom et sa date (jamais inventés) ; dessous, des colonnes de lignes grises, illisibles exprès */
export const CoupureDossier: React.FC<PropsCoupure> & {ancre?: (p: PropsCoupure) => Pin} = ({t, a, fin = 999, journal, date, titre, x = 540, y = 460, l = 820, taille = 66, angle = 1.6}) => {
	const pret = usePolicesDos(); if (!pret || t < a) return null;
	const L = lignes(titre, `700 ${taille}px Caladea, Georgia, serif`, l - 90), ht = L.length * taille * 1.08, col = 132, h = Math.ceil(120 + ht + 34 + col + 34), [cx, cy] = pendu(x, y + 24, h / 2 - 24, angle), graine = graineDe(titre);
	return (
		<Piece t={t} a={a} fin={fin} x={cx} y={cy} l={l} h={h} angle={angle} cle={`coupure|${titre}|${journal}|${l}|${taille}`} images={[adressePapier('note')]} punaises={[{x: 0, y: -h / 2 + 24, teinte: teinteDe(titre)}]} dessin={(g) => {
			feuille(g, {l, h, graine, dechire: ['haut', 'bas', 'gauche', 'droite']}, 'note', '#ebe6da'); const X = -l / 2 + 45, W = l - 90; let yy = -h / 2 + 82; g.fillStyle = '#231a14'; g.textBaseline = 'alphabetic'; g.font = `700 36px Caladea, Georgia, serif`; g.textAlign = 'left'; g.fillText(journal, X, yy); g.font = `30px ${MACHINE_DOS}`; g.textAlign = 'right'; g.fillText(date, X + W, yy); g.fillRect(X, yy + 14, W, 4); g.fillRect(X, yy + 22, W, 1.5); yy += 22;
			g.textAlign = 'left'; g.font = `700 ${taille}px Caladea, Georgia, serif`; L.forEach((q, i) => g.fillText(q.texte.trimEnd(), X, yy + taille * (1 + 1.08 * i))); yy += ht + 34; g.fillStyle = 'rgba(50,38,28,.34)'; for (let c = 0; c < 3; c++) for (let i = 0; i < 8; i++) { const w = (W - 48) / 3; g.fillRect(X + c * (w + 24), yy + i * 17, w * (i === 7 ? 0.35 + 0.4 * auHasard(graine + c) : 0.93 + 0.07 * auHasard(graine + c * 9 + i)), 6.5); }
		}}>{t < fin && <Mots x={x} y={y + 104 + ht / 2} texte={L.map((q) => q.texte.trimEnd()).join('\n')} police="Caladea, Georgia, serif" taille={taille} pas={1.08} graisse={700} angle={angle} centre largeur={l - 90} />}</Piece>
	);
};
CoupureDossier.ancre = ({x = 540, y = 460, titre}) => ({x, y: y + 24, teinte: teinteDe(titre), e: 0.92});

/** une étiquette de carton au bout de sa ficelle : « PIÈCE N° 3 » ; (x, y) = son milieu */
export const EtiquetteDossier: React.FC<{t: number; a: number; texte: string; x: number; y: number; taille?: number; angle?: number; fin?: number}> = ({t, a, texte, x, y, taille = 40, angle = -7, fin = 999}) => {
	const pret = usePolicesDos(); if (!pret || t < a) return null; const L = lignes(texte, `${taille}px ${MACHINE_DOS}`), lm = Math.max(...L.map((q) => q.l)), l = Math.ceil(lm + 132), h = Math.ceil(L.length * taille * 1.2 + 38);
	return (
		<Piece t={t} a={a} fin={fin} x={x} y={y} l={l} h={h} angle={angle} cle={`etiquette|${texte}|${taille}`} images={[adressePapier('carton')]} punaises={[{x: -l / 2 + 34, y: 0, e: 0.72}]} souleve={0.7} dessin={(g) => {
			g.save(); feuille(g, {l, h, graine: graineDe(texte), coins: 12}, 'carton'); g.fillStyle = '#b5261d'; g.beginPath(); g.arc(-l / 2 + 34, 0, 19, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(-l / 2 + 34, 0, 18, 2.6, 5.2); g.stroke(); g.restore(); frappe(g, L, 999, {x: -l / 2 + 90, y: -h / 2 + 18, taille, couleur: ENCRE_DOS, centre: true, largeur: lm});
		}}>{t < fin && <Mots x={x + 28} y={y} texte={L.map((q) => q.texte).join('\n')} police={MACHINE_DOS} taille={taille} angle={angle} />}</Piece>
	);
};

/** un objet d'enquête, en vraie 3D, posé sur le tableau : `cles` (un trousseau punaisé), `enveloppe` (kraft, cachetée de cire), `ruban` (le ruban jaune et noir d'une zone fermée), `loupe`.
 *  (x, y) = son milieu (pour les clés, leur punaise) ; `e` = sa taille ; `fin` = il se décroche */
export const OBJETS_DOS = ['cles', 'enveloppe', 'ruban', 'loupe'] as const;
type PropsObjet = {t: number; a: number; nom: (typeof OBJETS_DOS)[number]; x: number; y: number; e?: number; angle?: number; fin?: number};
export const ObjetDossier: React.FC<PropsObjet> & {ancre?: (p: PropsObjet) => Pin | null} = ({t, a, nom, x, y, e = 1, angle = 0, fin = 999}) => {
	const n = choisi("l'objet du dossier (nom=…)", Object.fromEntries(OBJETS_DOS.map((q) => [q, q])), nom, 'cles') as NomOutil, f = PIECES[`ast-dos_${n}`], u = t - a, w = t - fin; if (!f || u < 0 || w > SORTIE) return null;
	const k = 1 - Math.pow(1 - borne(u / 0.22), 3), tombe = w > 0 ? Math.pow(w / SORTIE, 2.2) : 0, v = u - 0.2, balance = n === 'cles' && v > 0 && v < 0.9 ? 5 * Math.exp(-4.4 * v) * Math.sin(v * 15) : 0, bouge = u < 1.1 || w > 0, R = Math.ceil(Math.max(f.l, f.h) * (100 / f.k!) * e) + 60;
	return <Toile x={x - R} y={y - R} l={2 * R} h={bouge && w > 0 ? 2 * R + 1900 : 2 * R} images={adressesOutil(n)} cle={`objet|${n}|${e}|${angle}|${bouge ? t.toFixed(3) : 'pose'}`} peindre={(g) => outil(g, n, x, y + 1900 * tombe, {e, haut: 260 * (1 - k), tourne: angle + balance + 24 * tombe})} />;
};
ObjetDossier.ancre = ({nom, x, y, e = 1}) => (nom === 'cles' ? {x, y} : nom === 'enveloppe' ? {x, y: y - 130 * e} : null);

// ---------- la carte : la France découpée dans du papier fort, le département de l'histoire en relief ----------
/** une vue de la carte : centre (lon, lat) et échelle s (environ 4 300 pour la France entière, 17 000 pour un département) */
export type VueDossier = {lon: number; lat: number; s: number};
export const melangeVue = (a: VueDossier, b: VueDossier, k: number): VueDossier => ({lon: a.lon + (b.lon - a.lon) * k, lat: a.lat + (b.lat - a.lat) * k, s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * k)});
export type EpingleDossier = {lon: number; lat: number; nom: string; a: number; couleur?: string};
const projeter = (vue: VueDossier, cy: number) => geoMercator().center([vue.lon, vue.lat]).scale(vue.s).translate([540, cy]).clipExtent([[-260, -260], [1340, 2180]]);
const forme = (proj: any, f: any) => { const p = new Path2D(); geoPath(proj, p as any)(f); return p; };
const TEINTES = ['#fffdf5', '#efe0bf', '#fbf0d8', '#e6d3a9', '#f5e8cb'];
const papierDe = (g: Pinceau, nom: NomPapier, ox: number, oy: number) => { const im = imagePrete(adressePapier(nom)); if (!im) return '#e9d8b0'; const m = g.createPattern(im, 'repeat')!; m.setTransform(new DOMMatrix().translate(ox, oy)); return m; };
/** la grande feuille sous un gros plan de la carte : la mer imprimée, le cadre, les plis, quatre punaises. Elle dépasse de l'écran, pour que la caméra puisse glisser */
const FEUILLE = {x: -62, y: -52, l: 1204, h: 2024};
const peindreFeuille = (g: Pinceau, graine: number) => {
	const {x, y, l, h} = FEUILLE; g.save(); g.translate(x + l / 2, y + h / 2); const o = ombreFeuille(`carte|${graine}`, l, h, 1.1); g.drawImage(o.c, o.x, o.y, o.l, o.h); feuille(g, {l, h, graine, coins: 4}, 'note', '#a9c6c9'); g.lineWidth = 3; g.strokeStyle = 'rgba(60,92,98,.35)'; g.strokeRect(-l / 2 + 26, -h / 2 + 26, l - 52, h - 52); g.restore();
};
/** le plus grand morceau d'un pays (les États-Unis sans l'Alaska, la France sans la Guyane) : là où l'on écrit son nom */
const grandMorceau = (f: any) => { if (f.geometry?.type !== 'MultiPolygon') return f; const A = f.geometry.coordinates.map((c: any) => { let s = 0; const r = c[0]; for (let i = 1; i < r.length; i++) s += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return Math.abs(s); }); return {type: 'Feature', properties: f.properties, geometry: {type: 'Polygon', coordinates: f.geometry.coordinates[A.indexOf(Math.max(...A))]}}; };
const plat = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** les codes demandés, tels qu'ils sont dans la carte : un pays se dit aussi par son nom ; un nom qui n'existe pas se voit au montage */
const codesDe = (geo: any, code: string | string[]): string[] => (Array.isArray(code) ? code : [code]).filter(Boolean).map((c) => { const T: Record<string, string> = Object.fromEntries(geo.features.map((f: any) => [f.properties.nom, f.properties.code])), v = geo.features.find((f: any) => f.properties.code === c || plat(f.properties.nom) === plat(c)); return v ? v.properties.code : choisi(geo.monde ? 'le pays de la carte (code=…)' : 'le département de la carte (code=…)', T, c, ''); }).filter(Boolean);
const peindreTerre = (g: Pinceau, geo: any, vue: VueDossier, cy: number, codes: string[]) => {
	const proj = projeter(vue, cy), C = geo.features.map((f: any) => [f, forme(proj, f)]) as [any, Path2D][], tout = new Path2D(); for (const [, p] of C) tout.addPath(p);
	const o = uneToile('ombre-terre', 310, 520, () => undefined), q = o.getContext('2d')!; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 310, 520); q.setTransform(0.25, 0, 0, 0.25, 20, 20); q.filter = 'blur(3.2px)'; q.fillStyle = 'rgba(48,24,8,.55)'; q.fill(tout); q.filter = 'none'; g.drawImage(o, -70, -64, 1240, 2080);
	g.save(); for (let i = 7; i > 0; i -= 2) { g.setTransform(g.getTransform()); g.save(); g.translate(i * 0.45, i); g.fillStyle = i > 5 ? '#7d5a30' : '#a27e4b'; g.fill(tout); g.restore(); } g.restore();
	C.forEach(([f, p], i) => { g.fillStyle = TEINTES[(i * 7 + graineDe(String(f.properties.code))) % 5]; g.fill(p); }); const [ox, oy] = proj([2.6, 46.6]) as Point;
	g.globalCompositeOperation = 'multiply'; g.fillStyle = papierDe(g, 'note', ox, oy); g.fill(tout); g.globalCompositeOperation = 'source-over'; g.lineJoin = 'round';
	g.save(); g.translate(1.3, 1.7); g.lineWidth = 1.8; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke(tout); g.restore(); g.lineWidth = 2.1; g.strokeStyle = 'rgba(98,62,26,.52)'; g.stroke(tout);
	// les noms des voisins, imprimés : le numéro quand on voit toute la France, le nom quand on s'approche
	const pres = borne((vue.s - 7500) / 3500), loin = 1 - borne((vue.s - 5200) / 1500), G = geoPath(proj); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6b4622';
	if (geo.monde) {   // les pays voisins : leur nom, quand il tient dedans
		g.font = `600 27px ${SERRE_DOS}`; g.letterSpacing = '2px'; g.globalAlpha = 0.6;
		for (const [f] of C) { if (codes.includes(f.properties.code)) continue; const q = grandMorceau(f), [x, y] = G.centroid(q), [[a, b], [c, d]] = G.bounds(q), n = String(f.properties.nom).toUpperCase(); if (Number.isFinite(x) && x > 60 && x < 1020 && y > 20 && y < 1900 && d - b > 44 && g.measureText(n).width < 0.86 * (c - a)) g.fillText(n, x, y); }
		g.globalAlpha = 1; g.letterSpacing = '0px'; return;
	}
	for (const [f] of C) { if (codes.includes(f.properties.code)) continue; const [x, y] = G.centroid(f); if (!Number.isFinite(x) || x < -40 || x > 1120 || y < 0 || y > 1960) continue; if (loin > 0) { g.globalAlpha = 0.5 * loin; g.font = `500 21px ${SERRE_DOS}`; g.letterSpacing = '0px'; g.fillText(String(f.properties.code), x, y); } if (pres > 0) { g.globalAlpha = 0.55 * pres; g.font = `600 32px ${SERRE_DOS}`; g.letterSpacing = '3px'; g.fillText(String(f.properties.nom).toUpperCase(), x, y); } }
	g.globalAlpha = 1; g.letterSpacing = '0px';
};
type PropsCarte = {geo: any; vue: VueDossier; t: number; code: string | string[]; epingles?: EpingleDossier[]; fil?: {de: Point; vers: Point; a: number}; cy?: number; monte?: number; feuille?: boolean; a?: number; fin?: number};
/** la carte des départements, `code` (le département de l'histoire) découpé dans du carton rouge et posé par-dessus, avec des épingles étiquetées et un fil de `fil.de` à `fil.vers` ;
 *  `monte` = la seconde où le département rouge arrive (sans elle, il est là dès le début) ; `feuille` = la carte est imprimée sur une grande feuille qui remplit l'écran (un gros plan) ;
 *  `a` et `fin` = quand la carte se pose, quand elle s'en va */
export const CarteDossier: React.FC<PropsCarte> & {ancre?: (p: PropsCarte) => Pin} = ({geo, vue, t, code, epingles = [], fil: f, cy = 820, monte = -9, feuille: surFeuille = false, a = -9, fin = 999}) => {
	const pret = usePolicesDos(), pose = 1 - Math.pow(1 - borne((t - a) / 0.26), 3), tombe = Math.pow(borne((t - fin) / SORTIE), 2.2); if (!pret || !geo || t < a || t > fin + SORTIE) return null;
	const codes = codesDe(geo, code), proj = projeter(vue, cy), v = `${vue.lon.toFixed(4)}|${vue.lat.toFixed(4)}|${vue.s.toFixed(1)}|${cy}`, R = geo.features.filter((q: any) => codes.includes(q.properties.code)), B = R.map((q: any) => geoPath(proj).bounds(geo.monde ? grandMorceau(q) : q)), u = t - monte, k = 1 - Math.pow(1 - borne(u / 0.3), 3), haut = Math.round((14 + 150 * (1 - k)) * 2) / 2;
	const x0 = Math.max(-60, Math.min(...B.map((q: any) => q[0][0])) - 40), y0 = Math.max(-60, Math.min(...B.map((q: any) => q[0][1])) - 90), x1 = Math.min(1140, Math.max(...B.map((q: any) => q[1][0])) + 90), y1 = Math.min(1980, Math.max(...B.map((q: any) => q[1][1])) + 130);
	const A = f ? proj(f.de) as Point : null, Z = f ? proj(f.vers) as Point : null;
	const contenu = (
		<>
			{surFeuille ? <Toile x={FEUILLE.x - 30} y={FEUILLE.y - 30} l={FEUILLE.l + 100} h={FEUILLE.h + 110} images={[adressePapier('note'), ...adressesOutil('punaise')]} cle={`terre|${v}|${codes}|feuille`} peindre={(g) => {
				const {x, y, l, h} = FEUILLE, n = graineDe(codes.join()); peindreFeuille(g, n); g.save(); g.beginPath(); g.rect(x + 28, y + 28, l - 56, h - 56); g.clip(); peindreTerre(g, geo, vue, cy, codes); g.restore();
				g.save(); g.translate(x + l / 2, y + h / 2); plis(g, l, h, 2, 3, 0.8); g.restore(); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) outil(g, 'punaise', x + 34 + a * (l - 68), y + 34 + b * (h - 68), {e: 0.9, teinte: PUNAISES[(n + a + 2 * b) % 5]});
			}} /> : <Toile x={0} y={0} l={1080} h={1920} images={[adressePapier('note')]} cle={`terre|${v}|${codes}`} peindre={(g) => peindreTerre(g, geo, vue, cy, codes)} />}
			{u >= 0 && B.length > 0 && x1 > x0 && y1 > y0 && <Toile x={x0} y={y0} l={x1 - x0} h={y1 - y0} images={[adressePapier('note')]} cle={`rouge|${v}|${codes}|${haut}|${epingles.length}`} peindre={(g) => {
				const F = R.map((q: any) => forme(proj, q)) as Path2D[], [ox, oy] = proj([2.6, 46.6]) as Point, ep = 9; g.save(); g.filter = `blur(${5 + haut * 0.05}px)`; g.translate(4 + haut * 0.5, 8 + haut * 0.7); g.fillStyle = 'rgba(40,14,4,.5)'; F.forEach((p) => g.fill(p)); g.restore();
				g.save(); g.translate(-haut * 0.16, -haut * 0.42); for (let i = ep; i > 0; i--) { g.save(); g.translate(i * 0.42, i); g.fillStyle = i > ep - 2 ? '#5f0d08' : '#8c1710'; F.forEach((p) => g.fill(p)); g.restore(); }
				g.fillStyle = '#d42a20'; F.forEach((p) => g.fill(p)); g.globalCompositeOperation = 'multiply'; g.fillStyle = papierDe(g, 'note', ox + 300, oy + 90); F.forEach((p) => g.fill(p)); g.globalCompositeOperation = 'source-over'; g.lineJoin = 'round'; F.forEach((p) => { g.save(); g.clip(p); g.translate(1.6, 2.2); g.lineWidth = 5; g.strokeStyle = 'rgba(255,190,170,.75)'; g.stroke(p); g.restore(); });
				R.forEach((q: any, i: number) => { const nom = geo.monde ? String(q.properties.nom).toUpperCase() : String(q.properties.code), m = Math.min(B[i][1][0] - B[i][0][0], B[i][1][1] - B[i][0][1]), [x, y0] = geoPath(proj).centroid(geo.monde ? grandMorceau(q) : q); g.font = `700 100px ${SERRE_DOS}`;
					// un pays porte son nom (il tient dans sa largeur), un département son numéro
					const M = uneToile('mesure-pays', 1, 1, () => undefined).getContext('2d')!, cote = (s: number) => { let d = 0; while (d < 600 && M.isPointInPath(F[i], x + s * d, y0)) d += 8; return d; };
					const e = geo.monde ? borne((180 * Math.min(cote(1), cote(-1))) / g.measureText(nom).width, 34, Math.max(34, m * 0.3)) : borne(m * 0.42, 24, 150), pique = epingles.some((p) => { const [a, b] = proj([p.lon, p.lat]) as Point; return Math.abs(a - x) < m * 0.45 && Math.abs(b - y0) < m * 0.3; }), y = y0 - (pique ? m * 0.24 : 0); g.font = `700 ${e}px ${SERRE_DOS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (geo.monde) { g.lineJoin = 'round'; g.lineWidth = Math.max(7, e * 0.16); g.strokeStyle = '#a81c13'; g.strokeText(nom, x, y + e * 0.02); } g.fillStyle = 'rgba(80,6,2,.55)'; g.fillText(nom, x - 1, y + e * 0.02 - 1.5); g.fillStyle = '#ffeeda'; g.fillText(nom, x, y + e * 0.02); }); g.restore();
			}} />}
			{f && A && Z && <FilDossier t={t} a={f.a} de={A} vers={Z} duree={0.9} mou={0.05} punaises={false} />}
			{epingles.map((e) => {
				const w = t - e.a; if (w < 0) return null; const [x, y] = proj([e.lon, e.lat]) as Point, lt = lignes(e.nom, `36px ${MACHINE_DOS}`)[0].l, l = Math.ceil(lt + 44), h = 60, cx = borne(x, 34 + l / 2, 1046 - l / 2), p = borne(w / 0.14), s = 1 - Math.pow(1 - borne((w - 0.03) / 0.2), 3), fini = w > 0.3, an = (auHasard(graineDe(e.nom)) - 0.5) * 5;
				return (
					<React.Fragment key={e.nom}>
						<Toile local x={Math.round(x) - 330} y={Math.round(y) - 230} l={660} h={360} images={[adressePapier('note'), ...adressesOutil('epingle')]} cle={`epingle|${e.nom}|${e.couleur}|${Math.round(cx - x)}|${fini ? 'posee' : w.toFixed(3)}`} peindre={(g) => {
							g.translate(330, 230); g.save(); g.rotate(rad(an)); g.scale(s, s); g.translate(Math.round(cx - x), 30); if (s > 0.02) { const o = ombreFeuille(`etiq|${e.nom}`, l, h, 0.5); g.drawImage(o.c, o.x, o.y, o.l, o.h); feuille(g, {l, h, graine: graineDe(e.nom), coins: 4}, 'note'); g.font = `36px ${MACHINE_DOS}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = ENCRE_DOS; g.fillText(e.nom, 0, 16); } g.restore();
							outil(g, 'epingle', 0, 0, {e: 1.05, haut: 240 * (1 - p) * (1 - p), teinte: e.couleur || '#e8463b'});
						}} />
						{fini && <Mots x={cx} y={y + 32} texte={e.nom} police={MACHINE_DOS} taille={36} angle={an} />}
					</React.Fragment>
				);
			})}
		</>
	);
	return pose < 1 || tombe > 0 ? <AbsoluteFill style={{transformOrigin: '540px 900px', transform: `translateY(${(-60 * (1 - pose) + 2000 * tombe).toFixed(1)}px) rotate(${(9 * tombe).toFixed(2)}deg) scale(${(1 + 0.14 * (1 - pose)).toFixed(4)})`, opacity: a > 0 ? borne(0.3 + (t - a) / 0.06) : 1}}>{contenu}</AbsoluteFill> : contenu;
};
CarteDossier.ancre = ({geo, vue, code, epingles = [], cy = 820}) => {
	if (!geo) return {x: 540, y: 820}; const proj = projeter(vue, cy), e = epingles[0]; if (e) { const [x, y] = proj([e.lon, e.lat]) as Point; return {x: Math.round(x), y: Math.round(y), nom: 'epingle', teinte: e.couleur || '#e8463b', e: 1.05}; }
	const c = Array.isArray(code) ? code[0] : code, f = geo.features.find((q: any) => q.properties.code === c), [x, y] = f ? geoPath(proj).centroid(f) as Point : [540, cy]; return {x: Math.round(x), y: Math.round(y)};
};

/** le titre permanent, sur une étiquette d'archives : « DOSSIER <numéro> » en rouge, puis le sujet sur papier ; toujours en haut */
export const TitreDossier: React.FC<{numero: string; titre: string; y?: number}> = ({numero, titre, y = 190}) => {
	const pret = usePolicesDos(); if (!pret) return null;
	const taille = Math.round(Math.max(38, Math.min(58, 812 / (8 + numero.length + titre.length) / 0.47 - 4))), police = `700 ${taille}px ${SERRE_DOS}`, mesure = (s: string) => lignes(s, police)[0].l + 2 * s.length, n = `DOSSIER ${numero}`, l1 = Math.ceil(mesure(n) + 44), l2 = Math.ceil(mesure(titre) + 54), l = l1 + l2, h = Math.round(taille * 1.2 + 24), x = Math.round(540 - l / 2);
	return (
		<>
			<Toile x={x - 40} y={y - 30} l={l + 110} h={h + 110} images={[adressePapier('note')]} cle={`titre|${numero}|${titre}|${taille}`} peindre={(g) => {
				g.translate(540, y + h / 2); const o = ombreFeuille(`titre|${titre}`, l, h, 0.9); g.drawImage(o.c, o.x, o.y, o.l, o.h); feuille(g, {l, h, graine: graineDe(titre), coins: 5}, 'note');
				g.save(); g.beginPath(); g.rect(-l / 2, -h / 2, l1, h); g.clip(); feuille(g, {l, h, graine: graineDe(titre), coins: 5}, 'note', '#c9261c'); g.fillStyle = 'rgba(60,4,0,.4)'; g.fillRect(-l / 2 + l1 - 3, -h / 2, 3, h); g.restore();
				g.lineWidth = 1.6; g.strokeStyle = 'rgba(120,70,30,.5)'; g.strokeRect(-l / 2 + l1 + 7, -h / 2 + 7, l2 - 14, h - 14);
				g.font = police; g.letterSpacing = '2px'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const b = taille * 0.37; g.fillStyle = 'rgba(70,4,0,.5)'; g.fillText(n, -l / 2 + 22, b - 1.6); g.fillStyle = '#fff1dc'; g.fillText(n, -l / 2 + 22, b); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(titre, -l / 2 + l1 + 28, b + 1.8); g.fillStyle = ENCRE_DOS; g.fillText(titre, -l / 2 + l1 + 28, b);
			}} />
			<Mots x={x + l1 / 2} y={y + h / 2} texte={n} police={SERRE_DOS} taille={taille} graisse={700} /><Mots x={x + l1 + l2 / 2} y={y + h / 2} texte={titre} police={SERRE_DOS} taille={taille} graisse={700} />
		</>
	);
};

// ---------- le tableau, et le bureau devant lui ----------
const TABLEAUX: Record<string, {fond: string; mur: string}> = {liege: {fond: '#c8965c', mur: '#48636c'}, feutre: {fond: '#35705f', mur: '#c4b495'}, planches: {fond: '#5a4030', mur: '#5a6a57'}};
/** les tableaux possibles */
export const TABLEAUX_DOS = Object.keys(TABLEAUX);
export type MatiereDossier = 'liege' | 'feutre' | 'planches';
/** sans réglage, chaque chaîne garde le même tableau d'une vidéo à l'autre, et deux chaînes n'ont pas forcément le même */
const TABLEAU = ID ? TABLEAUX_DOS[graineDe(ID.palette + ID.police) % 3] : 'liege';
const matiereDe = (m?: string) => choisi('le tableau du dossier (tableau=…)', Object.fromEntries(TABLEAUX_DOS.map((q) => [q, q])), m, TABLEAU);
/** un morceau du tableau vu de près : l'image de la matière, retournée une fois sur deux pour que deux morceaux se touchent sans couture */
const Dalle: React.FC<{m: string; i: number; j: number}> = ({m, i, j}) => {
	const u = staticFile(`objets/bureau-dos_${m}.webp`), a = Math.abs(i % 2), b = Math.abs(j % 2);
	return <Toile local opaque x={i * 1160 - 40} y={j * 2062 - 71} l={1160} h={2062} images={[u]} cle={`dalle|${m}|${a}|${b}`} peindre={(g) => { g.imageSmoothingEnabled = false; g.transform(a ? -1 : 1, 0, 0, b ? -1 : 1, a ? 1160 : 0, b ? 2062 : 0); g.drawImage(imagePrete(u)!, 0, 0); }} />;
};
/** le cadre du tableau vu de près, là où la caméra en approche le bord : quatre baguettes autour de `b` (gauche, haut, droite, bas), avec l'ombre de celle du haut sur le tableau */
const Cadre: React.FC<{m: string; b: [number, number, number, number]; e: number; visible: (x: number, y: number, l: number, h: number) => boolean}> = ({m, b, e, visible}) => {
	const u = staticFile(`objets/piece-dos_cadre_${m}.webp`), R: React.ReactNode[] = [], [x0, y0, x1, y1] = b, ombre = Math.round(e * 0.42);
	const bois = (g: Pinceau, l: number, h: number, a: boolean) => { g.save(); if (a) g.transform(-1, 0, 0, 1, l, 0); g.drawImage(imagePrete(u)!, 0, 0, 1160, 260, 0, 0, l, h); g.restore(); };
	const n = Math.ceil((x1 - x0 + 2 * e) / 1160), hv = Math.ceil((y1 - y0) / 1160);
	for (let i = 0; i < n; i++) for (const haut of [true, false]) {
		const x = x0 - e + i * 1160, y = haut ? y0 - e : y1, l = 1160, h = e + ombre;
		if (visible(x, y, l, h)) R.push(<Toile key={`${haut}${i}`} local x={x} y={y} l={l} h={h} images={[u]} cle={`cadre|${m}|${e}|${i % 2}`} peindre={(g) => { const q = g.createLinearGradient(0, e, 0, h); q.addColorStop(0, 'rgba(28,14,4,.5)'); q.addColorStop(0.35, 'rgba(28,14,4,.2)'); q.addColorStop(1, 'rgba(28,14,4,0)'); g.fillStyle = q; g.fillRect(0, e, l, ombre); bois(g, l, e, i % 2 === 1); }} />);
	}
	for (let i = 0; i < hv; i++) for (const gauche of [true, false]) {
		const y = y0 + i * 1160, h = Math.min(1160, y1 - y), x = gauche ? x0 - e : x1;
		if (visible(x, y, e, h)) R.push(<Toile key={`v${gauche}${i}`} local x={x} y={y} l={e} h={h} images={[u]} cle={`montant|${m}|${e}|${i % 2}|${h}`} peindre={(g) => { g.save(); g.transform(0, 1, -1, 0, e, 0); g.beginPath(); g.rect(0, 0, h, e); g.clip(); bois(g, 1160, e, i % 2 === 1); g.restore(); }} />);
	}
	return <>{R}</>;
};
/** le bureau de l'enquêteur, au premier plan, sous les sous-titres : des dossiers, un stylo, un appareil photo. Il est plus près de nous que le tableau : `dx` le fait glisser (il se
 *  prolonge à droite et à gauche), `bas` = de combien il est descendu */
const Devant: React.FC<{dx?: number; bas?: number}> = ({dx = 0, bas = 371}) => {
	const f = PIECES['table-dos_devant'], u = staticFile('objets/table-dos_devant.webp'); if (!f) return null; const y = Math.round((f.y || 0) - 71 + bas); if (y >= 1920) return null;
	const X = Math.round(dx) - 40, un = Math.floor(-X / 1160);
	return <>{[un, un + 1].filter((i) => X + i * 1160 < 1080).map((i) => <Toile key={i} local x={X + i * 1160} y={y} l={1160} h={f.h} images={[u]} cle={`devant|${Math.abs(i % 2)}`} style={{zIndex: 2}} peindre={(g) => { g.imageSmoothingEnabled = false; if (i % 2) g.transform(-1, 0, 0, 1, 1160, 0); g.drawImage(imagePrete(u)!, 0, 0); }} />)}</>;
};
/** le décor d'un dossier dont les pièces se remplacent au même endroit : le tableau de près, et le bureau devant. Pour un grand tableau où la caméra voyage : `TableauDossier` */
export const BureauDossier: React.FC<{t: number; tableau?: MatiereDossier}> = ({t, tableau}) => {
	const m = matiereDe(tableau);
	return <AbsoluteFill data-decor="" style={{background: TABLEAUX[m].fond, overflow: 'hidden'}}><Dalle m={m} i={0} j={0} /><Devant dx={9 * Math.sin(t * 0.33)} /></AbsoluteFill>;
};

const PX = 1120, PY = 1330;
/** ce que la caméra regarde à partir de `a`. Avec `contenu` : une nouvelle place du tableau (ses pièces, aux mêmes coordonnées que sur l'écran). Sans `contenu` : on reste sur la même
 *  place et l'on s'approche d'un détail (`vise` = ce détail, `zoom`). `retour` = le numéro de la place où l'on revient (0 = la première). `tout` : la caméra recule et montre le tableau entier, dans son cadre. `ancre` = où le fil rouge s'attache (la
 *  première photo, sinon) ; `ancre: false` : aucun fil n'y mène */
export type VueTableau = {a: number; contenu?: React.ReactNode; retour?: number; vise?: Point; zoom?: number; ancre?: Point | false; tout?: boolean};
const ancreDe = (n: React.ReactNode): Pin | null => {
	let r: Pin | null = null; React.Children.forEach(n, (e) => { if (r || !React.isValidElement(e)) return; const p = e.props as any, T = e.type as any; r = typeof T?.ancre === 'function' ? T.ancre(p) : p?.children ? ancreDe(p.children) : null; }); return r;
};
/** la première place porte-t-elle une grande feuille de carte ? */
const aFeuille = (n: React.ReactNode): boolean => { let r = false; React.Children.forEach(n, (e) => { if (React.isValidElement(e)) { const p = e.props as any; r = r || Boolean(p.feuille) || aFeuille(p.children); } }); return r; };
/** combien de colonnes et de rangées pour que tout tienne, le plus grand possible, dans le cadre du tableau vu de loin (956 × 1230) */
const grille = (nombre: number, feuille: boolean) => {
	const haut = feuille ? -60 : 290, essai = (cols: number) => { const rangs = Math.ceil(nombre / cols); return {cols, rangs, haut, z: Math.min(956 / (cols * PX + 80), 1230 / ((rangs - 1) * PY + 1420 - haut), 0.62)}; };
	return [1, 2, 3, 4].map(essai).reduce((a, b) => (b.z > a.z + 0.001 ? b : a));
};
/** un grand tableau d'enquête : la caméra glisse d'un indice au suivant, un fil rouge les relie, et à la fin elle recule pour montrer le tableau entier. Rien ne s'efface : tout
 *  s'accumule. `children` = ce qui reste devant (la question finale, son tampon) */
export const TableauDossier: React.FC<{t: number; vues: VueTableau[]; tableau?: MatiereDossier; fils?: boolean; children?: React.ReactNode}> = ({t, vues, tableau, fils = true, children}) => {
	const m = matiereDe(tableau); let n = -1; let ici = 0; const PLACE = vues.map((v) => (ici = v.retour !== undefined ? v.retour : v.contenu !== undefined && !v.tout ? ++n : ici)), nombre = Math.max(1, n + 1), G = grille(nombre, aFeuille(vues[0]?.contenu)), {cols, rangs} = G;
	const place = (i: number): Point => { const r = Math.floor(i / cols), c = i % cols; return [(r % 2 ? cols - 1 - c : c) * PX, r * PY]; };
	const zf = G.z, M: Point = [(cols * PX - PX + 1080) / 2, (G.haut + (rangs - 1) * PY + 1420) / 2];
	// où est la caméra : le point (x, y) du tableau est en (sx, sy) sur l'écran, à l'échelle z
	const cam = vues.map((v, i) => { if (v.tout) return {x: M[0], y: M[1], z: zf, sx: 540, sy: 933}; const [px, py] = place(PLACE[i]), z = v.zoom || 1; return v.vise ? {x: px + v.vise[0], y: py + v.vise[1], z, sx: 540, sy: 800} : {x: px + 540, y: py + 960, z, sx: 540, sy: 960}; });
	const departs: number[] = [], fins: number[] = []; vues.forEach((v, i) => { departs[i] = i ? Math.max(v.a - (v.tout ? 0.25 : 0.42), fins[i - 1]) : -99; fins[i] = i ? departs[i] + (v.tout ? 1.15 : 0.64) : -99; });
	let i = 0; while (i < vues.length - 1 && t >= departs[i + 1]) i++;
	const A = cam[Math.max(0, i - 1)], Z = cam[i], k = i ? doux((t - departs[i]) / (fins[i] - departs[i])) : 1, z = Math.exp(Math.log(A.z) + (Math.log(Z.z) - Math.log(A.z)) * k), q = Math.abs(Z.z - A.z) < 0.001 ? k : (1 / z - 1 / A.z) / (1 / Z.z - 1 / A.z);
	const bouge = i > 0 && k < 1, droit = Math.abs(z - 1) < 0.0005, x = A.x + (Z.x - A.x) * q, y = A.y + (Z.y - A.y) * q, sx = A.sx + (Z.sx - A.sx) * k, sy = A.sy + (Z.sy - A.sy) * k, dx = 9 * Math.sin(t * 0.37), dy = 6 * Math.cos(t * 0.29) - 6;
	const X0 = sx - x * z + (vues[i].tout ? 0 : dx), Y0 = sy - y * z + (vues[i].tout ? 0 : dy), X = droit || !bouge ? Math.round(X0) : X0, Y = droit || !bouge ? Math.round(Y0) : Y0, ech = droit ? 1 : z;
	const res = z < 0.62 ? zf : Math.max(1, Z.z > 1 ? Z.z : A.z > 1 && bouge ? A.z : 1), rap = ech / zf, pres = borne((rap - 1.5) / 1.1), rx = X + M[0] * ech, ry = Y + M[1] * ech, dedans: Point = [478 / zf, 615 / zf];
	const visible = (px: number, py: number, l: number, h: number) => X + px * ech < 1100 && X + (px + l) * ech > -20 && Y + py * ech < 1940 && Y + (py + h) * ech > -20;
	const bords: [number, number, number, number] = [Math.round(M[0] - dedans[0]), Math.round(M[1] - dedans[1]), Math.round(M[0] + dedans[0]), Math.round(M[1] + dedans[1])];
	const ANCRES: (Pin | null)[] = [], QUAND: number[] = []; vues.forEach((v, j) => { if (v.contenu === undefined || v.tout) return; const [px, py] = place(PLACE[j]), o: Pin | null = v.ancre === false ? null : v.ancre ? {x: v.ancre[0], y: v.ancre[1]} : ancreDe(v.contenu) || {x: 540, y: 330}; ANCRES[PLACE[j]] = o && {...o, x: Math.round(px + o.x), y: Math.round(py + o.y)}; QUAND[PLACE[j]] = departs[j]; });
	const dalles: Point[] = []; if (pres > 0) for (let a = Math.floor((-X / ech + 40) / 1160); a * 1160 - 40 < (1080 - X) / ech; a++) for (let b = Math.floor((-Y / ech + 71) / 2062); b * 2062 - 71 < (1920 - Y) / ech; b++) dalles.push([a, b]);
	return (
		<AbsoluteFill style={{background: TABLEAUX[m].mur, overflow: 'hidden'}}>
			{pres < 1 && <Toile local opaque x={0} y={0} l={1160} h={2062} images={[staticFile(`objets/bureau-dos_${m}_loin.webp`)]} cle={`loin|${m}`} style={{transformOrigin: '0 0', transform: `translate(${(rx - 580 * rap).toFixed(2)}px, ${(ry - 1004 * rap).toFixed(2)}px) scale(${rap.toFixed(5)})`}} peindre={(g) => g.drawImage(imagePrete(staticFile(`objets/bureau-dos_${m}_loin.webp`))!, 0, 0)} />}
			<div style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transformOrigin: '0 0', transform: droit ? `translate(${X}px, ${Y}px)` : `translate(${X.toFixed(2)}px, ${Y.toFixed(2)}px) scale(${ech.toFixed(5)})`}}>
				{pres > 0 && <div style={{position: 'absolute', left: 0, top: 0, opacity: pres < 1 ? pres : undefined}}>
					<div style={{position: 'absolute', left: bords[0], top: bords[1], width: bords[2] - bords[0], height: bords[3] - bords[1], overflow: 'hidden', background: TABLEAUX[m].fond}}><div style={{position: 'absolute', left: -bords[0], top: -bords[1]}}>{dalles.map(([a, b]) => <Dalle key={`${a}|${b}`} m={m} i={a} j={b} />)}</div></div>
					<Cadre m={m} b={bords} e={Math.round(62 / zf)} visible={visible} />
				</div>}
				{/* les places voisines, qu'on aperçoit au bord, sortent de l'écran exprès (`data-gros-plan`, regard.tsx) : seuls les textes de l'indice regardé doivent se lire en entier */}
				<Regie.Provider value={{res}}>
					{vues.map((v, j) => { if (v.contenu === undefined || v.tout) return null; const [px, py] = place(PLACE[j]); return visible(px - 110, py - 80, 1300, 2100) ? <div key={j} data-gros-plan={bouge || z > 1.02 || PLACE[j] !== PLACE[i] ? '' : undefined} style={{position: 'absolute', left: px, top: py, width: 1080, height: 1920}}>{v.contenu}</div> : null; })}
					{fils && ANCRES.map((o, j) => { const p = j ? ANCRES[j - 1] : null; if (!o || !p) return null; return visible(Math.min(o.x, p.x) - 60, Math.min(o.y, p.y) - 100, Math.abs(o.x - p.x) + 150, Math.abs(o.y - p.y) + 280) ? <FilDossier key={`fil${j}`} t={t} a={QUAND[j] - 0.06} de={[p.x, p.y]} vers={[o.x, o.y]} bouts={[p, o]} duree={0.62} mou={0.035} ep={ech < 0.5 ? 13 : 8} /> : null; })}
				</Regie.Provider>
			</div>
			<Devant dx={-(vues[i].tout ? place(PLACE[i])[0] : x - 540) * (1160 / PX) + dx * 1.6} bas={371 + 470 * borne((((rangs - 1) * PY + 960 - y) / PY) * (1 - (vues[i].tout ? k : 0)) + Math.max(0, z - 1) * 1.6)} />
			{children}
		</AbsoluteFill>
	);
};
