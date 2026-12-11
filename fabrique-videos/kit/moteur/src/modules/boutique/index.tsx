// « Pub de ma boutique » (copie personnelle du vendeur) : les briques d'une publicité pour une boutique en ligne, aux couleurs
// et aux polices de la boutique. La pub se construit avec les formats du plateau (scènes dessinées, chiffres, avant/après,
// classements, photos et vidéos des produits) ; le site filmé (captures de modules/boutique/visiter.py, dans un téléphone, un
// ordinateur ou une loupe) ne sert qu'à un ou deux plans. Les sous-titres sont ceux de la marque (config.json : "sousTitres":
// "aucun", et <SousTitres> dans chaque plan). Mode d'emploi : modules/boutique/consignes.md ; exemple : modules/boutique/exemple.tsx.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame, delayRender, continueRender, Easing, interpolate} from 'remotion';
import minutage from '../../courante/minutage.json';
import type {ThemeBh} from '../../formats/bonhommes';

const FPS = 30;
const src = (s: string) => staticFile('courante/' + s.replace(/^\/+/, ''));
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const doux = Easing.bezier(0.45, 0, 0.25, 1);
const sortie = Easing.out(Easing.back(1.7));
/** de 0 à 1 entre t0 et t0 + d (secondes), adouci */
export const vient = (t: number, t0: number, d = 0.4) => doux(cl((t - t0) / d));
const useT = () => useCurrentFrame() / FPS;

// ——— la marque : couleurs et polices de la boutique (lues dans medias/boutique/couleurs.json) ———
export type Marque = {
	fond: string; fond2: string;     // le fond (foncé ou clair) et sa lumière
	accent: string; surAccent: string; // la couleur des boutons du site, et celle du texte posé dessus
	texte: string; doux: string;     // le texte principal, et le texte secondaire
	titres: string; corps: string;   // les polices du site (avec `fichiers`), sinon : Bricolage Grotesque, Baloo 2, Caladea, Instrument Sans, Inter ou Lilita
	fichiers?: {famille: string; poids?: string; style?: string; fichier: string}[];   // les vraies polices du site : medias/boutique/polices.json
};
// Les polices du site prennent un nom à elles (« … site ») : si le site a une police du même nom que celle de Clap (Bricolage
// Grotesque…), les deux fichiers ne se disputent plus le même nom, sinon le texte change de largeur d'une image à l'autre et saute.
const SITE = ' site', nomSite = (f: string, fichiers?: Marque['fichiers']) => (fichiers || []).some((x) => x.famille === f) ? f + SITE : f;
export const marque = (m: Partial<Marque> = {}): Marque => {
	const r: Marque = {fond: '#0b0b10', fond2: '#1d2040', accent: '#ffd23f', surAccent: '#13152b', texte: '#ffffff', doux: '#a9abc4', titres: 'Bricolage Grotesque', corps: 'Instrument Sans', ...m};
	if (!r.fichiers?.length || r.fichiers.some((x) => x.famille.endsWith(SITE))) return r;
	return {...r, titres: nomSite(r.titres, r.fichiers), corps: nomSite(r.corps, r.fichiers), fichiers: r.fichiers.map((x) => ({...x, famille: x.famille + SITE}))};
};

const POLICES: [string, string, string, string?][] = [['Bricolage Grotesque', 'polices/Bricolage-600.ttf', '600'], ['Bricolage Grotesque', 'polices/Bricolage-800.ttf', '800'],
	['Baloo 2', 'polices/Baloo2-800.ttf', '800'], ['Caladea', 'polices/Caladea-700.ttf', '700'], ['Caladea', 'polices/Caladea-700-italique.ttf', '700', 'italic'],
	['Instrument Sans', 'polices/Instrument-400.ttf', '400'], ['Instrument Sans', 'polices/Instrument-700.ttf', '700']];
const chargees = new Map<string, Promise<unknown>>();
const charger = (famille: string, url: string, poids = '400', style = 'normal') => {
	const k = [famille, url, poids, style].join('|');
	if (!chargees.has(k)) chargees.set(k, new FontFace(famille, `url(${url})`, {weight: poids, style}).load().then((ff) => { (document.fonts as any).add(ff); }).catch(() => {}));
	return chargees.get(k)!;
};
/** charge les polices de Clap et celles du site (m.fichiers) avant la première image ; déjà dans <Decor> */
export const PolicesMarque: React.FC<{m?: Marque}> = ({m}) => {
	const [h] = useState(() => delayRender('polices de la marque'));
	useEffect(() => {
		Promise.all([...POLICES.map(([n, f, w, st]) => charger(n, staticFile(f), w, st || 'normal')),
			...(m?.fichiers || []).map((x) => charger(x.famille, src(x.fichier), String(x.poids || '400'), x.style || 'normal'))]).then(() => continueRender(h));
	}, [h, m]);
	return null;
};
const clair = (c: string) => { const m = c.replace('#', ''); const v = parseInt(m.length === 3 ? m.split('').map((x) => x + x).join('') : m, 16); return ((v >> 16) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 1000 > 150; };

const melange = (a: string, b: string, k: number) => { const h = (c: string) => { const m = c.replace('#', ''); const v = parseInt(m.length === 3 ? m.split('').map((x) => x + x).join('') : m, 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
	const A = h(a), B = h(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join(''); };
/** les scènes dessinées du plateau (bonhommes, pictos, bulles : <PlanBh fond={themeBh(M)}>) aux couleurs de la boutique.
 *  Les dessins du plateau sont faits pour un papier clair : la scène se pose sur un papier teinté de la marque, l'encre est
 *  la couleur sombre de la marque. Les textes de la marque posés dessus prennent papierMarque(M). */
export const themeBh = (m: Marque, motif: ThemeBh['motif'] = 'points'): ThemeBh => {
	const sombre = clair(m.fond) ? m.texte : m.fond;
	return {papier: clair(m.fond) ? m.fond : melange('#ffffff', m.fond2, 0.07), encre: sombre, tete: '#ffffff', accent: m.accent, surligne: m.accent, doux: melange('#ffffff', sombre, 0.35), motif};
};
/** la marque pour les textes posés sur une scène dessinée (papier clair) */
export const papierMarque = (m: Marque): Marque => clair(m.fond) ? m : {...m, fond: themeBh(m).papier, fond2: themeBh(m).papier, texte: m.fond, doux: melange(m.fond, '#ffffff', 0.4)};

/** le fond de chaque plan : la couleur de la marque, une lumière douce, une grille très discrète qui glisse */
export const Decor: React.FC<{m: Marque; lumiere?: [number, number]}> = ({m, lumiere = [50, 32]}) => {
	const t = useT(), c = clair(m.fond) ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.04)';
	return (
		<AbsoluteFill style={{background: `radial-gradient(110% 65% at ${lumiere[0]}% ${lumiere[1]}%, ${m.fond2} 0%, ${m.fond} 62%)`}}>
			<PolicesMarque m={m} />
			<AbsoluteFill style={{backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: '90px 90px', backgroundPosition: `0 ${(t * 8) % 90}px`, maskImage: 'radial-gradient(85% 65% at 50% 40%, #000 30%, transparent 100%)'}} />
			<div style={{position: 'absolute', left: '50%', top: '38%', width: 900, height: 900, marginLeft: -450, marginTop: -450, borderRadius: 999, background: `radial-gradient(closest-side, ${m.accent}22, transparent)`, transform: `scale(${1 + 0.05 * Math.sin(t * 1.3)})`}} />
			{/* 3.18 : une vignette douce sur les bords (de la profondeur, l'œil revient au centre) */}
			<AbsoluteFill style={{background: `radial-gradient(130% 85% at 50% 42%, transparent 55%, ${clair(m.fond) ? 'rgba(0,0,0,.10)' : 'rgba(0,0,0,.45)'} 100%)`}} />
		</AbsoluteFill>
	);
};

/** le titre du plan : une petite étiquette, puis une ou deux lignes dont un mot est surligné à la couleur de la marque */
export const Titre: React.FC<{m: Marque; etiquette?: string; avant?: string; mot?: string; apres?: string; t0?: number; y?: number; taille?: number; centre?: boolean; retour?: boolean}> = ({m, etiquette, avant = '', mot, apres, t0 = 0, y = 110, taille = 70, centre, retour}) => {
	const t = useT(), a = vient(t, t0, 0.35);
	return (
		<div style={{position: 'absolute', left: 64, right: 64, top: y, textAlign: centre ? 'center' : 'left', opacity: a, transform: `translateY(${(1 - a) * 26}px)`}}>
			{etiquette ? <div style={{font: `700 24px '${m.corps}'`, letterSpacing: '0.24em', textTransform: 'uppercase', color: clair(m.fond) && clair(m.accent) ? m.doux : m.accent, marginBottom: 14}}>{etiquette}</div> : null}
			<div style={{font: `800 ${taille}px/1.06 '${m.titres}'`, color: m.texte, letterSpacing: '-0.02em'}}>
				{avant}{mot ? <>{retour ? <br /> : avant ? ' ' : ''}<span style={{background: m.accent, color: m.surAccent, padding: '0 14px', borderRadius: 12, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>{mot}</span></> : null}{apres ? ' ' + apres : ''}
			</div>
		</div>
	);
};

/** une grande phrase au centre de l'écran (l'accroche, une promesse) ; ses mots arrivent un à un */
export const Grand: React.FC<{m: Marque; texte: string; mot?: string; t0?: number; y?: number; taille?: number}> = ({m, texte, mot, t0 = 0, y = 620, taille = 112}) => {
	const t = useT(), mots = texte.split(' ');
	return (
		<div style={{position: 'absolute', left: 60, right: 60, top: y, textAlign: 'center', font: `800 ${taille}px/1.04 '${m.titres}'`, color: m.texte, letterSpacing: '-0.03em'}}>
			{mots.map((w, i) => { const a = vient(t, t0 + i * 0.07, 0.3), fort = mot && mot.split(' ').includes(w.replace(/[.,!?…]/g, ''));
				return <span key={i} style={{display: 'inline-block', margin: '0 0.12em', opacity: a, transform: `translateY(${(1 - a) * 40}px) scale(${0.9 + 0.1 * sortie(a)})`, ...(fort ? {background: m.accent, color: m.surAccent, padding: '0 0.14em', borderRadius: 14} : {})}}>{w}</span>; })}
		</div>
	);
};

/** un chiffre du site qui compte jusqu'à sa valeur, en très grand, avec ce qu'il compte dessous (seulement un chiffre écrit sur le site) */
export const Nombre: React.FC<{m: Marque; a: number; legende: string; t0?: number; duree?: number; x?: number; y?: number; taille?: number}> = ({m, a, legende, t0 = 0, duree = 0.9, x = 540, y = 560, taille = 260}) => {
	const t = useT(), p = doux(cl((t - t0) / duree)), e = vient(t, t0 - 0.1, 0.3), fini = t >= t0 + duree, k = fini ? 1 + 0.07 * Math.exp(-(t - t0 - duree) * 6) * Math.cos((t - t0 - duree) * 18) : 1;
	return (
		<div style={{position: 'absolute', left: x - 470, width: 940, top: y, textAlign: 'center', opacity: e, transform: `translateY(${(1 - e) * 40}px)`}}>
			<div style={{font: `800 ${taille}px/1 '${m.titres}'`, color: fini ? m.accent : m.texte, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', transform: `scale(${k})`}}>{Math.round(a * p)}</div>
			<div style={{marginTop: 10, font: `700 ${Math.round(taille * 0.24)}px/1.15 '${m.corps}'`, color: m.texte}}>{legende}</div>
		</div>
	);
};

type Defile = [number, number][];  // [temps du plan en secondes, position dans la page en pixels du site (une page de 390 px de large)]
const position = (d: Defile | undefined, t: number) => {
	if (!d || !d.length) return 0; if (t <= d[0][0]) return d[0][1];
	for (let i = 1; i < d.length; i++) if (t <= d[i][0]) { const [a, ya] = d[i - 1], [b, yb] = d[i]; return ya + (yb - ya) * doux(cl((t - a) / Math.max(0.01, b - a))); }
	return d[d.length - 1][1];
};
/** un téléphone qui montre le site : une capture (src), toute la page qui défile (src = page-entiere.jpg + defile), ou une vidéo du site.
 *  x, y = le milieu du haut du téléphone ; l = sa largeur. L'écran fait 390 × 844 pixels du site. */
export const Telephone: React.FC<{src?: string; video?: string; defile?: Defile; x?: number; y?: number; l?: number; t0?: number; incline?: number; reflet?: boolean}> = ({src: s, video, defile, x = 540, y = 330, l = 500, t0 = 0, incline = 0, reflet = true}) => {
	const t = useT(), a = vient(t, t0, 0.5), bord = l * 0.035, el = l - 2 * bord, eh = el * 844 / 390, k = el / 390;
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y, width: l, height: eh + 2 * bord, borderRadius: l * 0.13, background: 'linear-gradient(160deg, #2a2d3a, #07080d 40%)', padding: bord,
			boxShadow: '0 60px 120px -30px rgba(0,0,0,.85), 0 0 0 2px rgba(255,255,255,.13) inset', opacity: cl(a * 1.5), transform: `translateY(${(1 - a) * 90}px) rotate(${incline * (1 - 0.3 * a)}deg) scale(${0.94 + 0.06 * a})`}}>
			<div style={{position: 'relative', width: el, height: eh, borderRadius: l * 0.1, overflow: 'hidden', background: '#000'}}>
				{video ? <OffthreadVideo src={src(video)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
					: s ? <Img src={src(s)} style={{position: 'absolute', left: 0, top: -position(defile, t) * k, width: el, maxWidth: 'none'}} /> : null}
				<div style={{position: 'absolute', left: '50%', top: el * 0.025, width: el * 0.3, height: el * 0.08, marginLeft: -el * 0.15, borderRadius: 99, background: '#000'}} />
				{reflet ? <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,255,255,.10) 0%, transparent 28%)', pointerEvents: 'none'}} /> : null}
			</div>
		</div>
	);
};

/** un ordinateur portable qui montre le haut du site (ordinateur.jpg) ; x, y = le milieu du haut de l'écran, l = sa largeur */
export const Ordinateur: React.FC<{src?: string; video?: string; x?: number; y?: number; l?: number; t0?: number}> = ({src: s, video, x = 540, y = 520, l = 940, t0 = 0}) => {
	const t = useT(), a = vient(t, t0, 0.5), h = l * 0.625, z = 1 + 0.04 * cl((t - t0) / 6);
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y, width: l, opacity: cl(a * 1.5), transform: `translateY(${(1 - a) * 70}px)`}}>
			<div style={{width: l, height: h, borderRadius: 22, background: '#0b0c12', padding: 16, boxShadow: '0 50px 100px -30px rgba(0,0,0,.85), 0 0 0 2px rgba(255,255,255,.12) inset'}}>
				<div style={{width: '100%', height: '100%', borderRadius: 8, overflow: 'hidden'}}>{video
					? <OffthreadVideo src={src(video)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
					: <Img src={src(s || '')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', transform: `scale(${z})`, transformOrigin: '50% 0'}} />}</div>
			</div>
			<div style={{width: l * 1.12, height: 26, marginLeft: -l * 0.06, borderRadius: '0 0 30px 30px', background: 'linear-gradient(#3a3d4a, #15161d)'}} />
		</div>
	);
};

export type Cam = {x: number; y: number; k: number};  // le point regardé, en pixels du site (page de 390 px de large), et le grossissement
/** une loupe sur la page : un cadre arrondi où la caméra passe de A à B (puis C) dans la page entière (page-entiere.jpg) */
export const Loupe: React.FC<{m: Marque; src: string; A: Cam; B?: Cam; C?: Cam; tB?: number; tC?: number; x?: number; y?: number; l?: number; h?: number; t0?: number; titre?: string}> = ({m, src: s, A, B, C, tB = 3, tC, x = 60, y = 330, l = 960, h = 900, t0 = 0, titre}) => {
	const t = useT(), a = vient(t, t0, 0.45);
	let c = A; if (B) { const u = doux(cl((t - t0) / Math.max(0.1, tB - t0))); c = {x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u, k: A.k + (B.k - A.k) * u}; }
	if (B && C && tC !== undefined) { const v = doux(cl((t - tC) / 0.8)); c = {x: c.x + (C.x - c.x) * v, y: c.y + (C.y - c.y) * v, k: c.k + (C.k - c.k) * v}; }
	const barre = titre ? 58 : 0, vh = h - barre, K = c.k * (l / 390);
	return (
		<div style={{position: 'absolute', left: x, top: y, width: l, height: h, borderRadius: 30, overflow: 'hidden', background: m.fond, boxShadow: '0 50px 120px -30px rgba(0,0,0,.85), 0 0 0 1.5px rgba(255,255,255,.1)', opacity: cl(a * 1.6), transform: `translateY(${(1 - a) * 60}px) scale(${0.95 + 0.05 * a})`}}>
			{titre ? <div style={{height: barre, display: 'flex', alignItems: 'center', gap: 11, padding: '0 24px', background: 'rgba(255,255,255,.05)', font: `600 22px '${m.corps}'`, color: m.doux}}>{['#ff5f57', '#febc2e', '#28c840'].map((q) => <div key={q} style={{width: 14, height: 14, borderRadius: 8, background: q}} />)}<span style={{marginLeft: 12}}>{titre}</span></div> : null}
			<div style={{position: 'absolute', left: 0, top: barre, width: l, height: vh, overflow: 'hidden'}}>
				<Img src={src(s)} style={{position: 'absolute', left: l / 2 - c.x * K, top: vh / 2 - c.y * K, width: 390 * K, maxWidth: 'none'}} />
			</div>
		</div>
	);
};

const ETALONNAGE = 'saturate(1.1) contrast(1.05)';   // 3.18 : les photos du site un peu plus vivantes, sans les dénaturer
/** une image du site (produit, photo) en grande carte qui respire.
 *  entier (3.18) : le produit se voit en entier, jamais coupé ni déformé (objectFit contain), posé sur un fond flou de la même
 *  photo : à prendre pour toute photo de produit dont le cadre ne va pas à la carte (« les photos des produits restent entières »). */
export const Photo: React.FC<{src: string; video?: boolean; depuis?: number; x?: number; y?: number; l?: number; h?: number; t0?: number; legende?: string; m?: Marque; cadrage?: string; entier?: boolean}> = ({src: s, video, depuis = 0, x = 90, y = 360, l = 900, h = 900, t0 = 0, legende, m, cadrage = 'center', entier}) => {
	const t = useT(), a = vient(t, t0, 0.45), z = 1.04 + 0.06 * cl((t - t0) / 6);
	return (
		<div style={{position: 'absolute', left: x, top: y, width: l, height: h, borderRadius: 34, overflow: 'hidden', boxShadow: '0 50px 110px -30px rgba(0,0,0,.85), 0 0 0 1.5px rgba(255,255,255,.10) inset', opacity: cl(a * 1.5), transform: `translateY(${(1 - a) * 60}px)`}}>
			{entier && !video ? <>
				<Img src={src(s)} style={{position: 'absolute', inset: -40, width: l + 80, height: h + 80, objectFit: 'cover', filter: 'blur(36px) saturate(1.2) brightness(.75)'}} />
				<Img src={src(s)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', transform: `scale(${0.96 + 0.04 * cl((t - t0) / 6)})`, filter: `${ETALONNAGE} drop-shadow(0 30px 40px rgba(0,0,0,.45))`}} />
			</> : video ? <OffthreadVideo src={src(s)} muted startFrom={Math.round(depuis * FPS)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: cadrage, filter: ETALONNAGE}} />
				: <Img src={src(s)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: cadrage, transform: `scale(${z})`, filter: ETALONNAGE}} />}
			{/* un reflet de vitre très léger : la carte a l'air d'un objet, pas d'un rectangle collé */}
			<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,.12) 0%, transparent 30%)', pointerEvents: 'none'}} />
			{legende && m ? <div style={{position: 'absolute', left: 24, bottom: 24, padding: '12px 24px', borderRadius: 999, background: m.accent, color: m.surAccent, font: `800 38px '${m.titres}'`}}>{legende}</div> : null}
		</div>
	);
};

/** 3.18 : le produit en studio, comme une photo de catalogue haut de gamme : posé sur un socle, sous une lumière à la couleur
 *  de la marque, avec son ombre et son reflet, qui tourne doucement. src = la photo du produit : détourée (png sans fond,
 *  detoure = true) elle se pose sur le socle ; sinon, elle y est posée en cadre. x, y = le milieu du socle ; l = la largeur
 *  du produit. legende = un mot fort sous le socle (le nom du produit, jamais un prix), au-dessus des sous-titres (y ≤ 1120). */
export const Vitrine: React.FC<{m: Marque; src: string; detoure?: boolean; x?: number; y?: number; l?: number; t0?: number; legende?: string}> = ({m, src: s, detoure, x = 540, y = 1090, l = 620, t0 = 0, legende}) => {
	const t = useT(), a = vient(t, t0, 0.6), b = vient(t, t0 + 0.2, 0.5), flotte = Math.sin((t - t0) * 1.6) * 8, tourne = Math.sin((t - t0) * 0.7) * 4;
	const hp = l * 1.05, W = l * 1.3, E = W * 0.17, H = 70, nuit = !clair(m.fond);
	const haut = melange(m.fond2, '#ffffff', nuit ? 0.22 : 0.6), bord = melange(m.fond2, '#000000', nuit ? 0.35 : 0.12), cote = melange(m.fond2, '#000000', nuit ? 0.55 : 0.25);
	const produit = detoure
		? <Img src={src(s)} style={{width: l, height: hp, objectFit: 'contain', objectPosition: '50% 100%', filter: `${ETALONNAGE} drop-shadow(0 22px 26px rgba(0,0,0,.45))`}} />
		: <div style={{width: l, height: hp, borderRadius: 30, overflow: 'hidden', background: '#fff', boxShadow: '0 40px 80px -20px rgba(0,0,0,.7), 0 0 0 2px rgba(255,255,255,.18) inset'}}><Img src={src(s)} style={{width: '100%', height: '100%', objectFit: 'contain', filter: ETALONNAGE}} /></div>;
	return (
		<>
			{/* la lumière du studio : un faisceau doux qui tombe d'en haut sur le socle, et une flaque de lumière à la couleur de la marque */}
			<div style={{position: 'absolute', left: x - W * 0.75, top: y - hp * 1.6, width: W * 1.5, height: hp * 1.6 + E, opacity: a * (nuit ? 1 : 0.7), pointerEvents: 'none',
				clipPath: 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)', filter: 'blur(18px)',
				background: `linear-gradient(180deg, transparent 0%, ${nuit ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.55)'} 45%, ${nuit ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.7)'} 100%)`}} />
			<div style={{position: 'absolute', left: x - W, top: y - E * 2, width: W * 2, height: E * 4, borderRadius: '50%', background: `radial-gradient(closest-side, ${m.accent}44, transparent)`, opacity: b, pointerEvents: 'none'}} />
			{/* le socle : un cylindre éclairé (dessus clair, côté dans l'ombre), son liseré à la couleur de la marque, son ombre au sol */}
			<svg width={W + 120} height={E + H + 80} viewBox={`${-60} ${-E / 2 - 10} ${W + 120} ${E + H + 80}`} style={{position: 'absolute', left: x - W / 2 - 60, top: y - E / 2 - 10, opacity: b, transform: `translateY(${(1 - b) * 40}px)`, overflow: 'visible'}}>
				<defs>
					<linearGradient id="vitrine-cote" x1="0" x2="1"><stop offset="0" stopColor={cote} /><stop offset="0.45" stopColor={bord} /><stop offset="0.55" stopColor={bord} /><stop offset="1" stopColor={cote} /></linearGradient>
					<radialGradient id="vitrine-dessus" cx="0.5" cy="0.4" r="0.6"><stop offset="0" stopColor={melange(haut, '#ffffff', 0.25)} /><stop offset="1" stopColor={haut} /></radialGradient>
					<filter id="vitrine-ombre"><feGaussianBlur stdDeviation="14" /></filter>
				</defs>
				<ellipse cx={W / 2} cy={E / 2 + H + 18} rx={W * 0.56} ry={E * 0.55} fill="rgba(0,0,0,.5)" filter="url(#vitrine-ombre)" />
				<path d={`M0 ${E / 2} L0 ${E / 2 + H} A${W / 2} ${E / 2} 0 0 0 ${W} ${E / 2 + H} L${W} ${E / 2} Z`} fill="url(#vitrine-cote)" />
				<ellipse cx={W / 2} cy={E / 2} rx={W / 2} ry={E / 2} fill="url(#vitrine-dessus)" />
				<ellipse cx={W / 2} cy={E / 2} rx={W / 2 - 2} ry={E / 2 - 2} fill="none" stroke={m.accent} strokeOpacity={0.75} strokeWidth={4} />
			</svg>
			{/* le produit, qui flotte et tourne à peine, et son reflet sur le dessus du socle */}
			<div style={{position: 'absolute', left: x - l / 2, top: y - hp + E * 0.32, width: l, height: hp, opacity: cl(a * 1.4), transform: `translateY(${(1 - a) * 120}px) scale(${0.85 + 0.15 * sortie(a)})`, transformOrigin: '50% 100%'}}>
				<div style={{transform: `perspective(1400px) rotateY(${tourne}deg) translateY(${flotte - 6}px)`}}>{produit}</div>
			</div>
			<div style={{position: 'absolute', left: x - l / 2, top: y + E * 0.32, width: l, height: E * 0.5, overflow: 'hidden', opacity: a * 0.25, pointerEvents: 'none', WebkitMaskImage: 'linear-gradient(180deg, #000, transparent)', maskImage: 'linear-gradient(180deg, #000, transparent)'}}>
				<div style={{transform: `scaleY(-1) perspective(1400px) rotateY(${tourne}deg)`, transformOrigin: '50% 0', marginTop: hp}}>{produit}</div>
			</div>
			{legende ? <div style={{position: 'absolute', left: 0, right: 0, top: y + E / 2 + H + 74, textAlign: 'center', opacity: vient(t, t0 + 0.5, 0.35), transform: `translateY(${(1 - vient(t, t0 + 0.5, 0.35)) * 20}px)`}}>
				<span style={{display: 'inline-block', padding: '12px 30px', borderRadius: 999, background: m.accent, color: m.surAccent, font: `800 44px '${m.titres}'`, letterSpacing: '-0.01em', boxShadow: `0 16px 50px -10px ${m.accent}99`}}>{legende}</span>
			</div> : null}
		</>
	);
};

/** une liste de points qui s'allument un à un (chaque point à son temps, en secondes du plan) */
export const Puces: React.FC<{m: Marque; points: [number, string][]; y?: number; taille?: number}> = ({m, points, y = 1060, taille = 52}) => {
	const t = useT();
	return (
		<div style={{position: 'absolute', left: 90, right: 90, top: y, display: 'flex', flexDirection: 'column', gap: 22}}>
			{points.map(([t0, texte], i) => { const a = vient(t, t0, 0.3); return (
				<div key={i} style={{display: 'flex', alignItems: 'center', gap: 24, opacity: a, transform: `translateX(${(1 - a) * -40}px)`}}>
					<div style={{width: taille * 1.2, height: taille * 1.2, flex: 'none', borderRadius: 999, background: m.accent, color: m.surAccent, display: 'grid', placeItems: 'center', font: `800 ${taille * 0.7}px '${m.titres}'`, transform: `scale(${0.6 + 0.4 * sortie(a)})`}}>✓</div>
					<div style={{font: `700 ${taille}px/1.12 '${m.corps}'`, color: m.texte}}>{texte}</div>
				</div>); })}
		</div>
	);
};

/** un tampon qui s'écrase sur l'image (« GRATUIT », « LIVRÉ ») : un mot fort, rarement */
export const Tampon: React.FC<{m: Marque; texte: string; t0: number; x?: number; y?: number}> = ({m, texte, t0, x = 540, y = 760}) => {
	const t = useT(), u = cl((t - t0) / 0.18); if (u <= 0) return null;
	return <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(-8deg) scale(${1.8 - 0.8 * sortie(u)})`, opacity: u, border: `8px solid ${m.accent}`, color: m.accent, borderRadius: 18, padding: '8px 32px', font: `800 80px '${m.titres}'`, whiteSpace: 'nowrap', background: 'rgba(0,0,0,.45)', boxShadow: `0 0 50px ${m.accent}55`}}>{texte}</div>;
};

/** la fin : le logo (capture ou fichier), une phrase, et le bouton qui dit où cliquer */
/** la fin : le logo, la promesse et l'appel. Par défaut, l'appel des publications : bouton = « Commente "JE VEUX" », avec
 *  une bulle de commentaire (icone = 'commentaire') ; icone = 'fleche' pour « Le lien est juste en dessous ». */
export const Fin: React.FC<{m: Marque; logo?: string; nom?: string; phrase?: string; bouton: string; icone?: 'commentaire' | 'fleche'; t0?: number; tBouton?: number}> = ({m, logo, nom, phrase, bouton, icone = 'commentaire', t0 = 0, tBouton = 0.8}) => {
	const t = useT(), a = vient(t, t0, 0.45), b = vient(t, t0 + tBouton, 0.35);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44, opacity: a, transform: `scale(${0.9 + 0.1 * sortie(a)})`}}>
			{logo ? <Img src={src(logo)} style={{maxWidth: 760, maxHeight: 260, objectFit: 'contain', mixBlendMode: clair(m.fond) ? 'darken' : 'lighten'}} /> : <div style={{font: `800 170px '${m.titres}'`, color: m.texte, letterSpacing: '-0.05em'}}>{nom}</div>}
			{phrase ? <div style={{font: `700 54px/1.15 '${m.corps}'`, color: m.doux, textAlign: 'center', maxWidth: 900}}>{phrase}</div> : null}
			<div style={{opacity: b, transform: `translateY(${(1 - b) * 30}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14}}>
				<div style={{padding: '28px 56px', borderRadius: 999, background: m.accent, color: m.surAccent, font: `800 62px '${m.titres}'`, letterSpacing: '-0.02em', boxShadow: `0 20px 70px -10px ${m.accent}88`, whiteSpace: 'nowrap'}}>{bouton}</div>
				{icone === 'fleche'
					? <svg width={100} height={100} viewBox="0 0 90 90" style={{transform: `translateY(${Math.abs(Math.sin(t * 5)) * 18}px)`}}><path d="M45 8 L45 70 M18 46 L45 74 L72 46" stroke={m.accent} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
					: <svg width={120} height={110} viewBox="0 0 100 92" style={{transform: `scale(${1 + 0.08 * Math.max(0, Math.sin(t * 6))}) rotate(${-6 + 4 * Math.sin(t * 3)}deg)`}}><path d="M14 10 H86 a10 10 0 0 1 10 10 V56 a10 10 0 0 1 -10 10 H46 L26 84 V66 H14 a10 10 0 0 1 -10 -10 V20 a10 10 0 0 1 10 -10 Z" fill={m.accent} /><circle cx={30} cy={38} r={6} fill={m.surAccent} /><circle cx={50} cy={38} r={6} fill={m.surAccent} /><circle cx={70} cy={38} r={6} fill={m.surAccent} /></svg>}
			</div>
		</div>
	);
};

// ——— les sous-titres de la marque : les mots s'allument, celui qu'on dit est posé sur la couleur de la marque ———
type Mot = {w: string; s: number; e: number};
const MOTS: Mot[] = ((minutage as any).mots || []).filter((x: Mot) => x.w.trim());
const GROUPES = (() => {
	const G: {de: number; a: number; mots: number[]}[] = []; let cur: number[] = [];
	MOTS.forEach((x, i) => {
		cur.push(i); const long = cur.reduce((s, k) => s + MOTS[k].w.length + 1, 0), suiv = MOTS[i + 1];
		// des morceaux de phrase posés, d'une ou deux lignes (et non des paquets de 2 ou 3 mots qui changent toutes les demi-secondes :
		// « le texte qui saute », propriétaire, 6 décembre 2026) : coupés à la fin d'une phrase, à une virgule quand il y a déjà
		// assez de mots, ou au-delà de 8 mots (deux lignes au plus)
		if (/[.?!…]$/.test(x.w) || (/[,:;]$/.test(x.w) && long >= 14) || cur.length >= 8 || long > 42 || !suiv || suiv.s - x.e > 0.7) { G.push({de: MOTS[cur[0]].s, a: x.e, mots: cur}); cur = []; }
	});
	// un morceau reste à l'écran jusqu'au suivant quand il arrive vite : pas de trou ni de clignotement entre deux
	G.forEach((g, i) => { g.a = G[i + 1] ? (G[i + 1].de - g.a < 0.8 ? G[i + 1].de - 0.03 : g.a + 0.4) : g.a + 0.6; });
	return G;
})();
/** à mettre dans CHAQUE plan (« debut » = le début du plan en secondes de la vidéo, pour retrouver les mots) ; y = le haut des sous-titres */
export const SousTitres: React.FC<{m: Marque; debut: number; y?: number; taille?: number}> = ({m, debut, y = 1460, taille = 70}) => {
	// un plan ne montre que les morceaux dits pendant lui : la fin d'une phrase du plan d'avant ne réapparaît jamais en bas
	const t = useT() + debut, g = GROUPES.find((x) => t >= x.de - 0.03 && t < x.a && x.de >= debut - 0.35);
	if (!g) return null;
	const i = GROUPES.indexOf(g), colle = i > 0 && g.de - GROUPES[i - 1].a < 0.1 && GROUPES[i - 1].de >= debut - 0.35;
	const a = colle ? 1 : interpolate(t, [g.de - 0.03, g.de + 0.07], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<div style={{position: 'absolute', left: 50, width: 980, top: y, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: taille * 0.22, rowGap: 8,
			font: `800 ${taille}px/1.15 '${m.titres}'`, letterSpacing: '-0.02em', opacity: a}}>
			{g.mots.map((k) => { const x = MOTS[k], dit = t >= x.s - 0.02, actuel = dit && (MOTS[k + 1] ? t < MOTS[k + 1].s - 0.02 : true);
				return <span key={k} style={{display: 'inline-block', padding: '0 10px', borderRadius: 10, background: actuel ? m.accent : 'transparent', color: actuel ? m.surAccent : m.texte, opacity: dit ? 1 : 0.35, textShadow: actuel ? 'none' : '0 4px 18px rgba(0,0,0,.5)'}}>{x.w}</span>; })}
		</div>
	);
};
