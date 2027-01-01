// L'échelle et les chiffres : un nombre qui monte, des colonnes qui comparent, deux tailles côte à côte.
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : un atelier de mesure en vraie 3D. Le nombre tourne sur un tableau à
// palettes, comme dans une gare ; un mètre ruban se déroule sur l'établi ; les comparaisons sont de vraies colonnes et de vrais objets. Aucun halo.
import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {ACCENT, ID, POLICE_TITRE, SUR_ACCENT} from '../identite';
import {Debout, Emo, OmbreSol, Piece, TitreRelief, dedans, fichierEmo, lch, tailleQuiTient, ton} from '../relief';
import {OBJETS, borne, doux, pose, rebond, secousse} from '../vie';
import {INTER, nombreFr, useT} from './base';
import {EmojiCouleur} from './emojis';
import {Jeu, PieceLibre, Plaque, PlateauJeu, couleursJeu} from './jeu';

const CHIFFRE = ID ? POLICE_TITRE : INTER, NUIT = '#1b1e26', RUBAN = '#ffc928';
/** la ligne où les choses touchent l'établi */
const POSE = 1150;
/** un établi laqué ivoire ; sous un mur orange ou jaune, un établi ardoise (sinon ils se confondraient) */
const laqueDe = (J: Jeu) => { const h = ((lch(J.mur)[2] * 180) / Math.PI + 360) % 360; return h > 35 && h < 118 && lch(J.mur)[1] > 0.05 ? '#3a4753' : '#e9e2d4'; };
/** l'atelier : le mur percé, l'établi laqué et ses tiroirs */
const Atelier: React.FC<{J: Jeu; children?: React.ReactNode}> = ({J, children}) => { const b = laqueDe(J); return <PlateauJeu nom="etabli" teintes={[J.mur, b, ton(b, lch(b)[0] - 0.2, 0.9)]}>{children}</PlateauJeu>; };
/** un objet : en 3D quand il existe, sinon son émoji */
const Objet: React.FC<{e: string; taille: number; style?: React.CSSProperties}> = ({e, taille, style}) => fichierEmo(e) ? <Emo e={e} taille={taille} style={style} /> : <div style={{position: 'relative', width: taille, height: taille, display: 'grid', placeItems: 'end center', ...style}}><EmojiCouleur e={e} taille={taille * 0.9} /></div>;

/** un nombre qui roule comme un compteur : chaque chiffre tourne dans sa case, les zéros de tête restent en veilleuse */
export const Rouleau: React.FC<{v: number; vers: number; decimales?: number}> = ({v, vers, decimales = 0}) => <>{roule(v, vers, decimales).map((c, i) => c.n === undefined ? <span key={i} style={{display: 'inline-block', opacity: c.tete ? 0.16 : 1, whiteSpace: 'pre'}}>{c.c}</span> : (
	<span key={i} style={{display: 'inline-block', position: 'relative', width: '0.66em', height: '1em', overflow: 'hidden', verticalAlign: 'bottom', opacity: c.tete ? 0.16 : 1}}>
		<span style={{position: 'absolute', inset: 0, textAlign: 'center', transform: `translateY(${(-100 * c.bas).toFixed(2)}%)`}}>{c.n}</span>
		{c.bas > 0.001 && <span style={{position: 'absolute', inset: 0, textAlign: 'center', transform: `translateY(${(100 - 100 * c.bas).toFixed(2)}%)`}}>{(c.n + 1) % 10}</span>}
	</span>))}</>;
type Case = {c: string; n?: number; bas: number; tete: boolean};
/** chaque signe du nombre d'arrivée : pour un chiffre, celui qu'on lit, et où il en est de sa bascule vers le suivant (`bas`, 0 à 1) */
const roule = (v: number, vers: number, decimales = 0): Case[] => {
	const modele = nombreFr(vers, decimales).split(''), total = modele.filter((c) => /\d/.test(c)).length, brut = Math.max(0, v) * Math.pow(10, decimales); let rang = total;
	return modele.map((c) => {
		if (!/\d/.test(c)) return {c, bas: 0, tete: brut < Math.pow(10, rang) && rang > decimales};
		rang--; const p = Math.pow(10, rang);
		return {c, n: Math.floor(brut / p + 1e-9) % 10, bas: rang === 0 ? brut % 1 : borne(((brut / p) % 1 - 0.9) * 10), tete: brut < p && rang > decimales};
	});
};
/** une case du tableau : deux volets sur une charnière. Le volet du haut tombe et découvre le chiffre suivant */
const Volet: React.FC<{c: Case; l: number; h: number; encre: string}> = ({c, l, h, encre}) => {
	const n = c.n!, a = c.tete ? '' : String(n), b = String((n + 1) % 10), tourne = c.bas > 0.001 && !(c.tete && c.bas < 0.02), m = Math.round(l * 0.045), L = l - 2 * m, H = h - 2 * m, r = l * 0.075;
	const moitie = (texte: string, haut: boolean, st?: React.CSSProperties, ombre = 0): React.ReactNode => (
		<div style={{position: 'absolute', left: m, top: haut ? m : h / 2, width: L, height: H / 2, overflow: 'hidden', borderRadius: haut ? `${r}px ${r}px 0 0` : `0 0 ${r}px ${r}px`, background: haut ? 'linear-gradient(180deg, #3b404d, #2a2e39)' : 'linear-gradient(180deg, #22252e, #2d313c)', backfaceVisibility: 'hidden', ...st}}>
			<div style={{position: 'absolute', left: 0, top: haut ? 0 : -H / 2, width: L, height: H, display: 'grid', placeItems: 'center', fontFamily: CHIFFRE, fontWeight: 900, fontSize: h * 0.8, lineHeight: 1, color: encre, fontVariantNumeric: 'tabular-nums'}}>{texte}</div>
			{ombre > 0 && <div style={{position: 'absolute', inset: 0, background: `rgba(0,0,0,${ombre.toFixed(3)})`}} />}
		</div>);
	const v = c.bas;
	return (
		<div style={{position: 'relative', width: l, height: h, flex: 'none', perspective: h * 3.2}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: r * 1.5, background: '#0d0f14', boxShadow: 'inset 0 5px 9px rgba(0,0,0,.8), 0 2px 0 rgba(255,255,255,.13)'}} />
			{moitie(tourne ? b : a, true)}{moitie(a, false, undefined, tourne && v > 0.35 ? 0.4 * borne((v - 0.35) * 2) : 0)}
			{tourne && (v < 0.5 ? moitie(a, true, {transformOrigin: '50% 100%', transform: `rotateX(${(-180 * v).toFixed(1)}deg)`}, 0.6 * v) : moitie(b, false, {transformOrigin: '50% 0%', transform: `rotateX(${(180 - 180 * v).toFixed(1)}deg)`}, 0.7 * (1 - v)))}
			<div style={{position: 'absolute', left: m, right: m, top: h / 2 - 2, height: 4, background: '#0d0f14'}} />
			{[0, 1].map((k) => <div key={k} style={{position: 'absolute', left: k ? l - m - 3 : -2, top: h / 2 - h * 0.055, width: m + 5, height: h * 0.11, borderRadius: 4, background: 'linear-gradient(180deg, #f2f4f8, #9aa1ae 45%, #5d6470)'}} />)}
		</div>
	);
};
/** le mètre ruban : il se déroule de gauche à droite jusqu'à `l` points ; `reperes` : les nombres imprimés, à leur place (0 à 1) */
const Ruban: React.FC<{l: number; total: number; h?: number; reperes?: [number, string][]; boitier?: string; debout?: boolean}> = ({l, total, h = 46, reperes = [], boitier, debout}) => {
	const pas = total / 40;
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: debout ? 'rotate(-90deg)' : undefined}}>
			<div style={{position: 'absolute', left: 0, top: h - 2, width: Math.max(0, l), height: 12, background: 'linear-gradient(180deg, rgba(0,0,0,.42), rgba(0,0,0,0))', visibility: debout ? 'hidden' : 'visible'}} />
			<div style={{position: 'absolute', left: 0, top: 0, width: Math.max(0, l), height: h, overflow: 'hidden', background: `linear-gradient(180deg, #ffe07a 0, ${RUBAN} 22%, ${RUBAN} 60%, #dd9c10 100%)`}}>
				<svg width={total} height={h} style={{position: 'absolute', left: 0, top: 0}}><path d={Array.from({length: 41}, (_, i) => `M${(i * pas).toFixed(1)} 0v${(i % 10 ? (i % 5 ? 0.24 : 0.36) : 0.52) * h}`).join('')} stroke="#2a1d00" strokeWidth={3} /></svg>
				{reperes.map(([x, m], i) => <div key={i} style={{position: 'absolute', left: x * total + (x < 0.01 ? 8 : -8), bottom: 1, transform: x < 0.01 ? undefined : 'translateX(-100%)', fontFamily: INTER, fontWeight: 900, fontSize: h * 0.5, lineHeight: 1, color: '#2a1d00', whiteSpace: 'nowrap'}}>{m}</div>)}
			</div>
			<div style={{position: 'absolute', left: -7, top: -4, width: 11, height: h + 10, borderRadius: 3, background: 'linear-gradient(90deg, #eef0f4, #8b93a1)'}} />
			{boitier && <PieceLibre nom="metre" k={0.704} teintes={['#2a2f3a', boitier, '#6c7482']} style={{position: 'absolute', left: Math.max(0, l) + 14, top: h - 160}} />}
		</div>
	);
};
const rond = (v: number, a: number, decimales: number) => { const d = Math.abs(a) >= 40 || Number.isInteger(v) ? 0 : Math.max(1, decimales); return nombreFr(v, d); };

/** un grand nombre qui monte de `de` à `a` entre `debut` et `debut + duree`, sur un tableau à palettes ; `objet` : la chose dont on parle (« ☁️ ») */
export const Compteur: React.FC<{de?: number; a: number; unite?: string; legende?: string; avant?: string; debut?: number; duree?: number; decimales?: number; palette?: string; couleur?: string; objet?: string}> = ({de = 0, a, unite = '', legende, avant, debut = 0.3, duree = 2.5, decimales = 0, palette = 'ocean', couleur, objet}) => {
	const t = useT(), J = couleursJeu(palette), p = interpolate(t, [debut, debut + duree], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
	const v = de + (a - de) * p, u = t - debut - duree, fini = u >= 0, vif = couleur || ACCENT, C = roule(fini ? a : v, a, decimales), nb = C.filter((c) => c.n !== undefined).length, nSep = C.length - nb;
	// l'unité tient dans une case à la suite des chiffres quand elle est courte ; sinon sur sa propre ligne
	const court = unite.length > 0 && unite.length <= 5, part = court ? 0.5 + 0.46 * unite.length : 0, dedansL = 872, hu = unite && !court ? 92 : 0, haut = avant ? 470 : 330;
	// l'objet se voit en entier : le tableau s'arrête au-dessus de lui (avec l'unité sur sa propre ligne, il le cachait à moitié)
	const T = objet ? Array.from(objet.trim().split(/\s+/)) : OBJETS.filter((e) => fichierEmo(e)).slice(0, 3), To = objet ? Math.min(hu ? 220 : 260, 620 / T.length) : 150, bas = objet ? POSE - To - 18 : 980;
	const l = Math.min(232, dedansL / (nb * 1.05 + nSep * 0.3 + (court ? part * 0.62 + 0.12 : 0)), (bas - haut - 96 - hu) / 1.52), h = Math.min(330, l * 1.52);
	const L = Math.min(980, Math.max(560, Math.round(l * (nb * 1.05 + nSep * 0.3 + (court ? part * 0.62 + 0.12 : 0)) + 108))), HB = Math.round(h + 96 + hu), D = dedans('vitrine', L, HB, 0.8);
	const yB = Math.round(haut + (bas - haut - HB) / 2), saut = (i: number) => (fini ? 70 * Math.max(0, Math.sin(Math.PI * borne((u - 0.04 * i) / 0.42))) : 0);
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', inset: 0, transform: secousse(u, 1) || undefined}}>
				<Atelier J={J}>
					{T.map((e, i) => { const x = objet ? 540 + (i - (T.length - 1) / 2) * To * 1.06 : [250, 470, 690][i]; return <React.Fragment key={i}><div style={{position: 'absolute', left: x, top: POSE}}><Debout e={e} h={To} l={To * 1.04} ombre={0.55} saut={saut(i)} secours={<EmojiCouleur e={e} taille={To * 0.9} />} style={{transform: `rotate(${(1.8 * Math.sin(t * 1.4 + i * 2)).toFixed(2)}deg)`}} /></div></React.Fragment>; })}
					<div style={{position: 'absolute', left: 540 - L / 2, top: yB, transformOrigin: '50% 0%', transform: `rotate(${(fini ? 1.1 * Math.exp(-u * 4) * Math.sin(u * 22) : 0).toFixed(3)}deg)`}}>
						<Piece nom="vitrine" l={L} h={HB} e={0.8} teintes={[vif, NUIT]} fond={<div style={{position: 'absolute', left: -D.x, top: -D.y, width: L, height: HB, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, background: `linear-gradient(180deg, #14161c, ${NUIT})`}}>
							<div style={{display: 'flex', alignItems: 'center', gap: l * 0.05}}>
								{C.map((c, i) => c.n !== undefined ? <Volet key={i} c={c} l={l} h={h} encre={fini ? vif : '#ffffff'} /> : <div key={i} style={{width: l * 0.25, height: h, display: 'grid', placeItems: 'end center', fontFamily: CHIFFRE, fontWeight: 900, fontSize: h * 0.56, lineHeight: 1, paddingBottom: h * 0.06, boxSizing: 'border-box', color: fini ? vif : '#fff', opacity: c.tete ? 0 : 1}}>{c.c.trim()}</div>)}
								{court && <div style={{marginLeft: l * 0.1, width: l * part * 0.62, height: h, display: 'grid', placeItems: 'end center', paddingBottom: h * 0.1, boxSizing: 'border-box', fontFamily: CHIFFRE, fontWeight: 900, fontSize: Math.min(h * 0.42, (l * part * 0.62) / (0.62 * unite.length)), lineHeight: 1, color: vif}}>{unite}</div>}
							</div>
							{hu > 0 && <div style={{fontFamily: CHIFFRE, fontWeight: 900, fontSize: Math.min(72, (L - 150) / (0.58 * unite.length)), lineHeight: 1, color: vif, whiteSpace: 'nowrap'}}>{unite}</div>}
						</div>} />
					</div>
					{/* le mètre ruban se déroule au bord de l'établi, à la même vitesse que le nombre */}
					<div style={{position: 'absolute', left: 62, top: 1160}}><Ruban l={p * 780} total={780} boitier={vif} reperes={[[0, '0'], ...[0.25, 0.5, 0.75].map((q): [number, string] => [q, rond(de + (a - de) * q, a, decimales)]), [1, rond(a, a, decimales)]]} /></div>
				</Atelier>
			</div>
			{avant && <div style={{position: 'absolute', left: 60, top: 200, width: 960, height: Math.max(150, yB - 230), display: 'grid', placeItems: 'center'}}><TitreRelief texte={avant} t={t + 0.45} l={960} taille={tailleQuiTient(avant, 950, yB - 230 > 240 ? 92 : 78, 3)} cote={ton(J.mur, 0.62, 1)} /></div>}
			{legende && <div style={{position: 'absolute', top: 1262, width: 1080, display: 'flex', justifyContent: 'center', opacity: borne((u + duree * 0.28) / 0.2), transform: `translateY(${((1 - rebond(borne((u + duree * 0.28) / 0.45))) * 60).toFixed(1)}px)`}}><Plaque teinte="#ffffff" contenu={{padding: '14px 40px 19px', maxWidth: 900, whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance', fontFamily: INTER, fontWeight: 900, fontSize: legende.length > 44 ? 38 : 46, lineHeight: 1.14, color: J.encre} as React.CSSProperties}>{legende}</Plaque></div>}
		</AbsoluteFill>
	);
};

const COULEURS = ['#5a7dff', '#1fb9cf', '#37bd74', '#ffb52e', '#ff7a50', '#b26bff', '#ff5d8f', '#8fa3b8'];
/** des colonnes qui sortent de l'établi l'une après l'autre, à la vraie proportion de leur valeur ; chacune porte son objet, et la plus haute saute à la fin */
export const Barres: React.FC<{titre?: string; elements: {nom: string; valeur: number; emoji?: string}[]; unite?: string; palette?: string; ecart?: number}> = ({titre, elements, unite = '', palette = 'nuit', ecart = 0.7}) => {
	const t = useT(), J = couleursJeu(palette), n = elements.length, max = Math.max(...elements.map((e) => e.valeur)), fin = 1.05 + (n - 1) * ecart, gap = n > 5 ? 14 : 24, w = Math.min(206, (880 - gap * (n - 1)) / n), To = Math.min(190, w * 0.96), H = 500, x0 = 500 - (n * w + (n - 1) * gap) / 2, gagne = pose((t - fin - 0.1) / 0.45);
	const brut = max / 8, dix = Math.pow(10, Math.floor(Math.log10(brut))), pas = dix * (brut / dix > 5 ? 10 : brut / dix > 2 ? 5 : brut / dix > 1 ? 2 : 1);   // les crans des colonnes : un nombre rond, une dizaine de crans au plus
	return (
		<AbsoluteFill>
			<Atelier J={J}>
				{elements.map((e, i) => {
					const u = t - 0.12 - i * ecart, q = u <= 0 ? 0 : 1 - Math.pow(1 - borne(u / 0.95), 3), h = Math.max(6, (H * e.valeur * q) / max), premier = e.valeur === max, x = x0 + i * (w + gap), v = t - fin - 0.1, saut = premier && v > 0 ? 58 * Math.max(0, Math.sin(Math.PI * ((v % 1.5) / 0.5 < 1 ? (v % 1.5) / 0.5 : 0))) : 0, court = q > 0.02 && q < 0.98, c = COULEURS[i % COULEURS.length], dec = Math.min(2, (String(e.valeur).split('.')[1] || '').length), ct = premier ? ACCENT : c;
					return (
						<React.Fragment key={i}>
							<OmbreSol l={w * 1.25} h={44} force={0.55} style={{left: x - w * 0.08, top: POSE - 24}} />
							<div style={{position: 'absolute', left: x - 40, top: POSE - H - 120, width: w + 110, height: H + 120, overflow: 'hidden'}}>
								<Piece nom="bloc" l={w} h={H + 60} e={0.5} teintes={[premier && gagne > 0.5 ? ct : c]} style={{position: 'absolute', left: 40, top: H + 120 - h}} />
								{Array.from({length: Math.floor(e.valeur / pas + 1e-6)}, (_, j) => <div key={j} style={{position: 'absolute', left: 40, top: H + 120 - h + (H * (e.valeur - (j + 1) * pas)) / max + 16, width: w * ((j + 1) % 5 ? 0.13 : 0.24), height: 5, borderRadius: '0 3px 3px 0', background: 'rgba(0,0,0,.34)', boxShadow: '0 2px 0 rgba(255,255,255,.34)'}} />)}
							</div>
							{e.emoji && <div style={{position: 'absolute', left: x + w / 2, top: POSE - h - 14, width: 0, height: 0}}><Debout e={e.emoji} h={To} l={w * 1.04} ombre={0.5} saut={saut} secours={<EmojiCouleur e={e.emoji} taille={To * 0.9} />} style={{transform: `rotate(${(court ? Math.sin(u * 18) * 3 : Math.sin(t * 1.5 + i) * 1.5).toFixed(2)}deg) scale(${(court ? 1.03 : 1).toFixed(3)}, ${(court ? 0.96 : 1).toFixed(3)})`}} /></div>}
							<div style={{position: 'absolute', left: x - 8, top: Math.min(POSE - 92, POSE - h + 26), width: w + 16, display: 'flex', justifyContent: 'center', opacity: borne((u + 0.05) / 0.15), transform: `scale(${(1 + (premier ? 0.12 * gagne : 0)).toFixed(4)})`}}>
								<Plaque teinte={premier && gagne > 0.5 ? '#15171d' : '#ffffff'} e={0.34} contenu={{padding: '7px 12px 10px', minWidth: w * 0.72, boxSizing: 'border-box', textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: Math.min(54, (w * 0.86) / (0.6 * Math.max(2, nombreFr(e.valeur, dec).length))), lineHeight: 1, color: premier && gagne > 0.5 ? ACCENT : '#15171d', fontVariantNumeric: 'tabular-nums'}}>{nombreFr(e.valeur * q, dec)}{unite && <div style={{marginTop: 3, fontSize: Math.min(28, (w * 0.8) / (0.6 * unite.length)), fontWeight: 800, opacity: 0.78}}>{unite}</div>}</Plaque>
							</div>
						</React.Fragment>
					);
				})}
			</Atelier>
			{titre && <div style={{position: 'absolute', left: 50, top: 196, width: 980, height: 200, display: 'grid', placeItems: 'center'}}><TitreRelief texte={titre} t={t + 0.45} l={980} taille={tailleQuiTient(titre, 960, 118, 2)} cote={ton(J.mur, 0.62, 1)} /></div>}
			{/* les noms, sur une seule règle vissée au bord de l'établi : chacun sous sa colonne */}
			<div style={{position: 'absolute', left: 24, top: 1256}}><Piece nom="panneau" l={952} h={118} e={0.5} teintes={['#ffffff']}>{elements.map((e, i) => <div key={i} style={{position: 'absolute', left: x0 + i * (w + gap) - 24 - gap / 2, top: 0, width: w + gap, height: 112, display: 'grid', placeItems: 'center', textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: tailleQuiTient(e.nom, w + gap - 14, 46, 2), lineHeight: 1.04, color: '#15171d'}}>{e.nom}</div>)}</Piece></div>
		</AbsoluteFill>
	);
};

/** deux choses côte à côte, à la bonne échelle (« si la Terre était une bille… ») : la petite est posée, la grande tombe et la fait sauter,
 *  puis un mètre ruban mesure chacune. La proportion est la vraie : une chose qui ne serait plus qu'un point reste un point, et une loupe la montre de près */
export const Comparaison: React.FC<{gauche: {nom: string; emoji: string; taille: number}; droite: {nom: string; emoji: string; taille: number}; titre?: string; palette?: string}> = ({gauche, droite, titre, palette = 'nuit'}) => {
	const t = useT(), J = couleursJeu(palette), max = Math.max(gauche.taille, droite.taille), G = titre ? 600 : 720, px = (v: number) => Math.max(64, (G * v) / max), quand = [-0.12, 0.75], chute = 0.34, chocs = [gauche, droite].map((o, i) => ({t: quand[i] + chute, f: o.taille / max})), pret = quand[1] + chute + 1.3;
	const bloc = (o: {nom: string; emoji: string; taille: number}, i: number) => {
		const u = t - quand[i], v = u - chute, vrai = (G * o.taille) / max, loupe = vrai < 64, s = loupe ? Math.max(8, vrai) : vrai, coupe = 90 + borne((900 * px(gauche.taille)) / (px(gauche.taille) + px(droite.taille)), 300, 600), large = i === 0 ? coupe - 60 : 1020 - coupe, x = i === 0 ? 60 + large / 2 : 1020 - large / 2;
		const y = u < 0 ? -1700 : v < 0 ? -1700 * (1 - Math.pow(u / chute, 2)) : 0, ecrase = v >= 0 && v < 0.5 ? 0.16 * Math.exp(-v * 9) * Math.cos(v * 26) : 0, w = t - chocs[1 - i].t, bond = o.taille < 0.8 * max && t > pret ? ((t - pret) % 1.7) / 0.62 : 2;   // l'autre arrive : le choc fait sauter celle-ci, d'autant plus haut qu'elle est petite
		const saut = v > 0 && w > 0 && w < 0.55 ? 4 * 150 * chocs[1 - i].f * (1 - (o.taille / max) * 0.85) * (w / 0.55) * (1 - w / 0.55) : bond < 1 ? 4 * (90 + 0.25 * s) * bond * (1 - bond) : 0, tourne = bond < 1 ? Math.sin(bond * 6.283) * 8 : saut ? Math.sin(w * 20) * 9 : Math.sin(t * 1.3 + i) * 1.6, tl = 330, k = rebond(borne((v - 0.2) / 0.5)), mesure = doux((v - 0.35) / 0.5), xm = i === 0 ? x - s / 2 - 34 : x + s / 2 - 10;
		return (
			<React.Fragment key={i}>
				{!loupe && v > 0.3 && mesure > 0 && <div style={{position: 'absolute', left: xm, top: POSE}}><Ruban debout l={mesure * s} total={s} h={40} /></div>}
				<div style={{position: 'absolute', left: x, top: POSE}}><Debout e={o.emoji} h={s} l={s} ombre={v >= 0 ? 0.6 : 0.001} saut={saut - y} secours={<EmojiCouleur e={o.emoji} taille={s * 0.9} />} style={{transform: `rotate(${tourne.toFixed(2)}deg) scale(${(1 + ecrase).toFixed(4)}, ${(1 - ecrase).toFixed(4)})`}} /></div>
				{loupe && v > 0.2 && <div style={{position: 'absolute', left: x - tl * 0.42, top: POSE - 96 - tl, width: tl, height: tl, transformOrigin: `42% ${100 + 9600 / tl}%`, transform: `translateY(${(3 * Math.sin(t * 2.2)).toFixed(1)}px) scale(${k.toFixed(4)})`}}>
					<Emo e="🔍" taille={tl} />
					<div style={{position: 'absolute', left: tl * 0.125, top: tl * 0.115, width: tl * 0.56, height: tl * 0.56, borderRadius: '50%', overflow: 'hidden', background: 'linear-gradient(145deg, #f4fbff, #bfe6fa)'}}><Objet e={o.emoji} taille={tl * 0.42} style={{position: 'absolute', left: tl * 0.07, top: tl * 0.1, transform: `translateY(${(-saut * 0.34).toFixed(1)}px) rotate(${tourne.toFixed(2)}deg)`}} /></div>
				</div>}
				<div style={{position: 'absolute', left: x - large / 2, top: 1262, width: large, display: 'flex', justifyContent: 'center', opacity: borne(v / 0.12), transform: `scale(${(0.8 + 0.2 * rebond(borne(v / 0.35))).toFixed(4)})`}}><Plaque teinte="#ffffff" contenu={{padding: '12px 22px 17px', width: large - 14, boxSizing: 'border-box', whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance', fontFamily: INTER, fontWeight: 900, fontSize: tailleQuiTient(o.nom, large - 70, 46, 2), lineHeight: 1.1, color: J.encre} as React.CSSProperties}>{o.nom}</Plaque></div>
			</React.Fragment>
		);
	};
	const gros = chocs.reduce((a, b) => (a.f > b.f ? a : b));
	return (
		<AbsoluteFill>
			<AbsoluteFill style={{transform: secousse(t - gros.t, 1.3) || undefined}}><Atelier J={J}>{px(gauche.taille) < px(droite.taille) ? <>{bloc(droite, 1)}{bloc(gauche, 0)}</> : <>{bloc(gauche, 0)}{bloc(droite, 1)}</>}</Atelier></AbsoluteFill>
			{titre && <div style={{position: 'absolute', left: 50, top: 200, width: 980, height: 240, display: 'grid', placeItems: 'center'}}><TitreRelief texte={titre} t={t + 0.5} l={980} taille={tailleQuiTient(titre, 960, 108, 2)} cote={ton(J.mur, 0.62, 1)} /></div>}
		</AbsoluteFill>
	);
};
