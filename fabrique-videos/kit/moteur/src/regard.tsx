// 3.33 : pendant le rendu, Clap regarde lui-même les textes de l'image, toutes les demi-secondes : un texte qui sort de l'écran,
// caché par les sous-titres, écrit sur un autre texte, recouvert en partie par un dessin, ou posé là où TikTok, Shorts et Reels
// mettent leurs onglets, leurs boutons et leur légende. Avant, seul un œil sur des images
// de 240 pixels de large pouvait le voir, et il en passait (même dans les exemples de Clap). Chaque image regardée écrit ce
// qu'elle a trouvé dans le journal du rendu, sur une ligne que outils/rendu.py lit, range par moments et explique : un défaut ne
// compte que s'il dure (au moins deux images de suite), jamais pendant l'entrée ou la sortie d'un élément.
// Rien n'est dessiné : l'image de la vidéo ne change pas.
import React, {useLayoutEffect} from 'react';
import {getRemotionEnvironment, useCurrentFrame} from 'remotion';

export const PAS_REGARD = 15;
export const MARQUE_REGARD = '[clap-textes]';
const L = 1080, H = 1920;
/** un texte à moins de 20 pixels du bord a l'air coupé */
export const MARGE = 20;
/** « bord » : hors de l'écran ou collé au bord ; « application » : sous les onglets, les boutons ou la légende des applications ;
 *  « sous-titres » : dessous ; « texte » : sous un autre texte ; « dessin » : recouvert en partie */
export type Defaut = {q: 'bord' | 'application' | 'sous-titres' | 'texte' | 'dessin'; t: string; cote?: string; px?: number; par?: string; y: number};
type Boite = {x: number; y: number; x2: number; y2: number};
type Texte = {e: Element; t: string; b: Boite; st: boolean};

const LETTRE = /[\p{L}\p{N}]/u;
/** ce que les applications posent sur la vidéo, en pixels de l'image */
const CACHES: [string, Boite][] = [['en haut', {x: 0, y: 0, x2: L, y2: 176}], ['à droite', {x: 955, y: 900, x2: L, y2: 1650}], ['en bas', {x: 0, y: 1525, x2: L, y2: H}]];
const aire = (b: Boite) => Math.max(0, b.x2 - b.x) * Math.max(0, b.y2 - b.y);
const croise = (a: Boite, b: Boite): Boite => ({x: Math.max(a.x, b.x), y: Math.max(a.y, b.y), x2: Math.min(a.x2, b.x2), y2: Math.min(a.y2, b.y2)});

/** un point tourné de `deg` degrés autour de l'origine */
const tourner = (x: number, y: number, deg: number): [number, number] => { const t = deg * Math.PI / 180; return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]; };
/** la vraie boîte d'un texte penché, dans le repère penché comme lui. Celle que donne le navigateur est toujours droite : elle déborde
 *  des lettres, et ce qui est autour (la carte de l'étiquette, la ligne d'à côté) avait l'air posé dessus. Vers 45 degrés, on ne sait pas : null */
const redresser = (b: Boite, deg: number): Boite | null => {
	const t = deg * Math.PI / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), d = c * c - s * s; if (Math.abs(d) < 0.2) return null;
	const w = ((b.x2 - b.x) * c - (b.y2 - b.y) * s) / d, h = ((b.y2 - b.y) * c - (b.x2 - b.x) * s) / d, [x, y] = tourner((b.x + b.x2) / 2, (b.y + b.y2) / 2, -deg);
	return w > 0 && h > 0 ? {x: x - w / 2, y: y - h / 2, x2: x + w / 2, y2: y + h / 2} : null;
};

export function regarder(racine: Element): Defaut[] {
	// beaucoup de dessins sont « pointer-events: none » : sans cette règle (retirée aussitôt), le navigateur ne dirait pas qu'ils sont là
	const regle = document.createElement('style'); regle.textContent = '[data-film] * { pointer-events: auto !important; }'; document.head.appendChild(regle);
	try { return chercher(racine); } finally { regle.remove(); }
}

function chercher(racine: Element): Defaut[] {
	const styles = new Map<Element, CSSStyleDeclaration>(), opacites = new Map<Element, number>();
	const style = (e: Element) => { let s = styles.get(e); if (!s) { s = getComputedStyle(e); styles.set(e, s); } return s; };
	/** ce qu'on voit vraiment d'un élément : son opacité et celle de tout ce qui le contient (0 = caché) */
	const opacite = (e: Element | null): number => {
		if (!e || e === racine.parentElement) return 1;
		const vu = opacites.get(e); if (vu !== undefined) return vu;
		const s = style(e), modele = e.closest('[data-modele]') !== null && e.closest('foreignObject') === null;   // le dessin que le sculpteur refait est caché, mais c'est lui qu'on voit
		const propre = !modele ? Number(s.opacity) : e.hasAttribute('data-modele') ? 1 : parseFloat((e as SVGElement).style.opacity || e.getAttribute('opacity') || '1');
		const o = s.visibility === 'hidden' || s.display === 'none' ? 0 : propre * opacite(e.parentElement);
		opacites.set(e, o); return o;
	};
	/** la partie d'un texte que ses boîtes laissent voir (un message qui défile dans un téléphone, un texte qui se découvre) */
	const cadre = (e: Element, b: Boite): Boite => {
		let v = b;
		for (let n: Element | null = e; n && n !== racine; n = n.parentElement) {
			const s = style(n);
			if (s.clipPath !== 'none') return {x: 0, y: 0, x2: 0, y2: 0};   // un texte qui se découvre : jamais jugé
			if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const r = n.getBoundingClientRect(); v = croise(v, {x: r.left, y: r.top, x2: r.right, y2: r.bottom}); }
		}
		return v;
	};
	/** true : on ne voit rien à travers ; false : on voit au travers (un voile, une vignette) ; null : on ne peut pas le savoir (une
	 * image découpée) */
	const opaque = (e: Element): boolean | null => {
		if (opacite(e) < 0.9) return false;
		for (let n: Element | null = e; n && n !== racine.parentElement; n = n.parentElement) if (style(n).mixBlendMode !== 'normal') return false;
		const s = style(e), plein = (c: string) => /^rgb\(/.test(c) || /^rgba\([^)]*,\s*(0?\.9\d*|1)\)$/.test(c), rien = (c: string) => c === 'none' || c === 'transparent' || /,\s*0\)$/.test(c);
		if (e instanceof HTMLImageElement) return /\.jpe?g(\?|$)/i.test(e.currentSrc || e.src) ? true : null;
		if (e instanceof HTMLVideoElement || e instanceof HTMLCanvasElement) return e instanceof HTMLVideoElement ? true : null;
		if (e instanceof SVGElement) {
			if (/^(svg|g|text|tspan)$/i.test(e.tagName)) return false;
			if (Number(s.fillOpacity) < 0.9) return false;
			const degrade = s.fill.match(/url\("?#([^")]+)"?\)/)?.[1];
			if (degrade) {   // un dégradé cache s'il est plein d'un bout à l'autre
				const S = [...(document.getElementById(degrade)?.querySelectorAll('stop') || [])].map((x) => getComputedStyle(x));
				return S.length ? S.every((x) => Number(x.stopOpacity) >= 0.9 && plein(x.stopColor)) : null;
			}
			return plein(s.fill);
		}
		if (plein(s.backgroundColor)) return true;
		if (/url\(/.test(s.backgroundImage)) return null;
		return s.backgroundImage !== 'none' && !/rgba|transparent/.test(s.backgroundImage);
	};
	/** un voile qui éteint ce qui est dessous (la scène d'avant s'assombrit, la suite s'écrit par-dessus) : le texte éteint n'est plus à lire */
	const voile = (e: Element): boolean => { const c = style(e).backgroundColor.match(/^rgba\([^)]*,\s*([\d.]+)\)$/); return !!c && Number(c[1]) * opacite(e) >= 0.5; };
	/** à cet endroit, l'élément n'est qu'un trait plus fin que le mot (une rature, une croix, une flèche) : posé exprès, il ne le recouvre pas */
	const trait = (e: Element, x: number, y: number, haut: number): boolean => {
		const m = e instanceof SVGGeometryElement ? e.getScreenCTM() : null; if (!m) return false;
		return !(e as SVGGeometryElement).isPointInFill(new DOMPoint(x, y).matrixTransform(m.inverse())) && parseFloat(style(e).strokeWidth) * Math.hypot(m.a, m.b) < haut * 0.5;
	};
	/** de combien un élément est tourné, en degrés, et dans quel sens */
	const penche = (e: Element): number => {
		if (e instanceof SVGGraphicsElement) { const m = e.getScreenCTM(); return m ? Math.atan2(m.b, m.a) * 180 / Math.PI : 0; }
		let a = 0; for (let n: Element | null = e; n && n !== racine.parentElement; n = n.parentElement) { const t = style(n).transform; if (t !== 'none') { const m = new DOMMatrix(t); a += Math.atan2(m.b, m.a) * 180 / Math.PI; } }
		return a;
	};
	/** (un tampon posé de travers sur un texte est voulu) */
	const angle = (e: Element) => Math.abs(penche(e));
	/** l'encre d'un texte : ses lettres, sans l'espace que la police garde au-dessus et au-dessous (deux lignes d'un même texte se touchent par là) */
	const encre = (b: Boite): Boite => ({x: b.x, x2: b.x2, y: b.y + (b.y2 - b.y) * 0.2, y2: b.y2 - (b.y2 - b.y) * 0.18});
	/** les mots entiers autour d'un bout de texte, pour que le message se comprenne */
	const phrase = (e: Element): string => {
		let n = e;
		if (e instanceof SVGElement) n = e.closest('text') || e;
		else while (n.parentElement && n !== racine && /^inline/.test(style(n).display)) n = n.parentElement;
		const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
		return (t.length > 70 ? (e.textContent || '').replace(/\s+/g, ' ').trim() : t).slice(0, 70);
	};
	const T: Texte[] = [], w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT), r = document.createRange();
	for (let n = w.nextNode(); n; n = w.nextNode()) {
		const t = (n.nodeValue || '').replace(/\s+/g, ' ').trim(), e = n.parentElement;
		if (!t || !e || !LETTRE.test(t) || /^(style|script|title|desc)$/i.test(e.tagName) || opacite(e) < 0.6) continue;
		r.selectNodeContents(n);
		const q = r.getBoundingClientRect(); if (q.width < 6 || q.height < 20) continue;   // un texte minuscule est un décor (un journal dessiné)
		const b = {x: q.left, y: q.top, x2: q.right, y2: q.bottom}, v = cadre(e, b);
		if (aire(v) < aire(b) * 0.98 && aire(v) < aire(b) * 0.5) continue;   // caché par sa propre boîte : on ne le voit pas
		T.push({e, t, b, st: !!e.closest('[data-sous-titres]')});
	}
	const D: Defaut[] = [], dit = new Set<string>();
	const noter = (x: Defaut) => { const k = x.q + '|' + x.t + '|' + (x.cote || x.par || ''); if (!dit.has(k)) { dit.add(k); D.push({...x, y: Math.round(x.y)}); } };
	for (const x of T) {
		const {b} = x;
		// 1. hors de l'écran, ou collé au bord
		const hors: [string, number][] = [['à gauche', MARGE - b.x], ['à droite', b.x2 - (L - MARGE)], ['en haut', -encre(b).y], ['en bas', encre(b).y2 - H]];
		const pire = hors.sort((p, q) => q[1] - p[1])[0];
		if (x.e.closest('[data-gros-plan]')) continue;   // la caméra s'est approchée d'un visage : le tableau sort de l'écran exprès
		if (pire[1] > 0 && b.x < L && b.x2 > 0 && b.y < H && b.y2 > 0) { noter({q: 'bord', t: phrase(x.e), cote: pire[0], px: Math.round(pire[1]), y: b.y}); continue; }
		// sous l'interface des applications ; jamais un petit texte (une source) ni un détail d'un dessin (`data-decor`)
		if (x.st || b.y2 - b.y < 40 || x.e.closest('[data-decor]')) continue;
		const A = encre(b), cache = CACHES.find(([, z]) => { const c = croise(A, z); return c.x2 - c.x > 14 && c.y2 - c.y > 8 && aire(c) > 0.03 * aire(A); });
		if (cache) noter({q: 'application', t: phrase(x.e), cote: cache[0], y: b.y});
	}
	// 2. un texte sur un autre (les sous-titres en premier) : les deux se voient, l'un sur l'autre
	for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
		const a = T[i], b = T[j]; if (a.t === b.t || (a.st && b.st) || a.e.contains(b.e) || b.e.contains(a.e)) continue;
		// deux lignes penchées pareil (une carte de travers) : leurs boîtes droites se touchent toujours, leurs vraies boîtes seulement si l'une est écrite sur l'autre
		const pe = aire(croise(a.b, b.b)) > 0 ? penche(a.e) : 0, inclinees = Math.abs(pe) >= 1.5 && Math.abs(pe - penche(b.e)) < 4, ra = inclinees ? redresser(a.b, pe) : a.b, rb = inclinees ? redresser(b.b, pe) : b.b; if (!ra || !rb) continue;
		const A = encre(ra), B = encre(rb), c = croise(A, B), s = aire(c); if (s <= 0 || c.x2 - c.x < 8 || c.y2 - c.y < 6 || s < 0.15 * Math.min(aire(A), aire(B))) continue;
		const pa = phrase(a.e), pb = phrase(b.e); if (pa === pb) continue;   // deux bouts de la même phrase
		const mx = (c.x + c.x2) / 2, my = (c.y + c.y2) / 2, P = document.elementsFromPoint(...(inclinees ? tourner(mx, my, pe) : [mx, my] as [number, number])), rang = (e: Element) => P.findIndex((p) => p === e || e.contains(p) || p.contains(e));
		const ia = rang(a.e), ib = rang(b.e);
		if (ia < 0 || ib < 0) continue;
		const entre = P.slice(Math.min(ia, ib), Math.max(ia, ib)).filter((p) => p !== a.e && p !== b.e && !p.contains(a.e) && !p.contains(b.e));
		if (entre.some((p) => opaque(p) !== false || voile(p))) continue;   // une carte ou un voile les sépare : celui du dessous est caché exprès
		if (!a.st && !b.st && angle(ia < ib ? a.e : b.e) >= 4 && Math.abs(angle(a.e) - angle(b.e)) >= 4) continue;   // un tampon
		const [dessous, dessus] = a.st || ia < ib ? [b, a] : [a, b];
		const cache = a.st ? b : b.st ? a : dessous, par = a.st ? a : b.st ? b : dessus;
		noter({q: par.st ? 'sous-titres' : 'texte', t: phrase(cache.e), par: par.st ? undefined : phrase(par.e), y: cache.b.y});
	}
	// 3. un texte recouvert en partie par un dessin ou une image posé par-dessus (recouvert en entier : c'est voulu ; une loupe,
	// `data-loupe`, remontre les mêmes mots en plus gros)
	for (const x of T) {
		if (x.st) continue;
		const a = penche(x.e), b = redresser(x.b, a); let caches = 0, vus = 0, par = ''; if (!b) continue;
		for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) {
			const colonne = [0.2, 0.35, 0.5, 0.65, 0.8].map((fy) => {
				const [px, py] = tourner(b.x + (b.x2 - b.x) * fx, b.y + (b.y2 - b.y) * fy, a); if (px < 0 || py < 0 || px >= L || py >= H) return null;
				const P = document.elementsFromPoint(px, py), k = P.indexOf(x.e); if (k < 0) return null;   // à côté des lettres : ce qu'on y voit n'est pas posé sur le texte
				const sur = P.slice(0, k), v = sur.findIndex(voile);
				return (v < 0 ? sur : sur.slice(v + 1)).find((p) => !x.e.contains(p) && !p.closest('[data-loupe]') && !x.e.closest('[data-derriere]') && opaque(p) === true && Math.abs(angle(p) - Math.abs(a)) < 4 && !trait(p, px, py, b.y2 - b.y)) || false;   // posé de travers : un tampon, voulu
			});
			const la = colonne.filter((p) => p !== null), pris = la.filter(Boolean) as Element[]; vus += la.length;
			// un mot barré d'une bande fine : elle traverse les lettres, le haut et le bas se voient toujours
			if (pris.length < 2 || !(la[0] || la[la.length - 1])) continue;
			caches += pris.length; const dessus = pris[pris.length - 1];
			par = dessus instanceof HTMLImageElement ? `l'image ${decodeURIComponent((dessus.currentSrc || dessus.src).split('/').pop() || '')}` : par || `${dessus.tagName.toLowerCase()} ${(dessus.textContent || '').trim().slice(0, 30)}`.trim();
		}
		if (vus >= 13 && caches >= 0.25 * vus && caches <= 0.9 * vus) noter({q: 'dessin', t: phrase(x.e), par, y: x.b.y});
	}
	return D;
}

/** posé tout en haut du film : regarde l'image une fois toutes les demi-secondes, seulement pendant un rendu */
export const Regard: React.FC<{pret: boolean}> = ({pret}) => {
	const f = useCurrentFrame();
	useLayoutEffect(() => {
		if (!pret || f % PAS_REGARD !== 0 || !getRemotionEnvironment().isRendering) return;
		// jamais une panne du rendu à cause de ce regard : au moindre souci, il se tait
		try {
			const e = document.querySelector('[data-film]'); if (!e) return;
			const D = regarder(e);
			if (D.length) console.error(`${MARQUE_REGARD} ${JSON.stringify({f, d: D.slice(0, 12)})}`);
		} catch { /* rien */ }
	}, [f, pret]);
	return null;
};
