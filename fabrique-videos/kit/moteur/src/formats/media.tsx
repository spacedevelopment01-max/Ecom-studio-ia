// Images réelles : une photo (avec un lent mouvement de caméra) ou une vidéo libre de droits, en plein écran.
// Les fichiers viennent de outils/medias.py (Pixabay) et sont dans le dossier « medias » de la vidéo.
// Une vidéo porte sa durée (`duree`, écrite par outils/medias.py) : un plan plus long qu'elle la reprend au début, au lieu de
// rester figé sur sa dernière image.
import React from 'react';
import {AbsoluteFill, Img, Loop, OffthreadVideo, staticFile} from 'remotion';
import {media, useT, INTER} from './base';
import {cadreur, pousse} from '../mouvement';
import {borne, doux, pose, rebond, repos, useDureePlan} from '../vie';
import {ACCENT, POLICE_TITRE, SUR_ACCENT} from '../identite';
import {Emo, Piece, TitreRelief, dedans, fichierEmo, lignesDe, tailleQuiTient} from '../relief';
import {OBJETS, REGLAGE, type FichePhoto} from '../univers';
import {Plaque} from './jeu';
import {Tirage} from './avantapres';

// 3.34 : `marche` = la caméra tenue à la main de quelqu'un qui avance (les « POV »). Sans `mouvement`, une photo a son cadreur (mouvement.ts)
type Mouvement = 'avant' | 'arriere' | 'gauche' | 'droite' | 'fixe' | 'marche';
export const ETALONNAGE = 'saturate(1.12) contrast(1.06)';
/** 3.34 : une photo est peinte UNE fois, avec ses couleurs, un peu plus grande que l'écran (elle reste nette quand on s'en approche) ; ensuite l'ordinateur
 *  ne fait que la déplacer. Avant, elle était recalculée en entier à chaque image, et c'est ce qui prenait le plus de temps au montage. */
const GRAND = 1.2;
/** la part d'une bande de l'écran (de `y1` à `y2`, large de `l`) que le sujet de la photo couvre quand il est grossi `S` fois ; `tete` : seulement le haut du sujet */
const cache = (P: FichePhoto, y1: number, y2: number, l: number, S: number, tete = false) => {
	let n = 0, pris = 0; const bas = tete ? P.b[1] + P.b[3] * 0.38 : 1;
	for (let y = y1 + 10; y < y2; y += 20) for (let x = 560 - l / 2; x < 540 + l / 2; x += 40) { n++; const u = (x - 540) / S / 1080 + 0.5, v = (y - 960) / S / 1920 + 0.5; if (v < bas && P.m[Math.min(47, Math.max(0, Math.floor(v * 48))) * 27 + Math.min(26, Math.max(0, Math.floor(u * 27)))] === '1') pris++; }
	return n ? pris / n : 0;
};
/** où poser un titre de `n` lignes hautes de `h`. Derrière le sujet, quand sa tête ne mord que sur le bas de la dernière ligne (le haut des lettres suffit pour
 *  lire) ; sinon devant, là où il ne couvre ni une tête ni le milieu du sujet : en haut, ou dans le bas de l'image, au-dessus des sous-titres */
const placeTitre = (P: FichePhoto | undefined, n: number, h: number, l: number): {y: number; derriere: boolean} => {
	if (!P) return {y: 230, derriere: false};
	const H = n * h * 1.1, libre = H - h * 0.5; let mieux = {y: 230, derriere: false}, note = -1;
	for (let y = 206; y <= 620; y += 14) {
		if (cache(P, y, y + libre, l, 1.07) > 0.006 || cache(P, y, y + libre, l, 1.13) > 0.03) continue;   // le temps de le lire
		const mord = cache(P, y + libre, y + H, l, 1.13); if (mord > 0.05 && mord < 0.7 && mord > note) { note = mord; mieux = {y, derriere: true}; }
	}
	if (note >= 0) return mieux;
	let moins = 9; for (let y = 212; y + H <= 1300; y += 24) { if (y > 420 && y < 900) continue; const c = 4 * cache(P, y, y + H, l, 1.12, true) + cache(P, y, y + H, l, 1.12) + (y > 420 ? 0.12 : 0); if (c < moins - 0.004) { moins = c; mieux = {y, derriere: false}; } }
	return mieux;
};
/** une vraie image (photo ou vidéo) en plein écran, avec sa caméra. Une photo dont le sujet a été détaché de son décor (outils/profondeur.py) a une vraie
 *  profondeur : le décor reste en arrière, le sujet avance. `titre` (3 à 6 mots), `sous`, `forts` : son titre, qui passe derrière le sujet quand il y a la place. */
export const Media: React.FC<{src: string; mouvement?: Mouvement; assombrir?: number; flou?: number; depart?: number; duree?: number; titre?: string; sous?: string; forts?: string[]; debutTitre?: number}> = ({src, mouvement, assombrir = 0.25, flou = 0, depart = 0, duree, titre, sous, forts, debutTitre = 0.15}) => {
	const t = useT(), long = useDureePlan(), main = mouvement === 'marche', c = mouvement !== 'fixe' && !main && long > (mouvement ? 3.4 : 2.7) ? cadreur(t, long) : null;
	const video = /\.(mp4|webm|mov)$/i.test(src), P = video || flou || mouvement === 'fixe' ? undefined : REGLAGE.profondeur?.[src];
	const z = c ? c.z : main ? 1.14 + pousse(t, 0.02, 0.1) : !mouvement || mouvement === 'avant' ? 1.06 + pousse(t, 0.03, 0.16) : mouvement === 'arriere' ? 1.22 - pousse(t, 0.018, 0.16) : 1.12;
	const x = mouvement === 'gauche' ? -pousse(t, 9, 50) : mouvement === 'droite' ? pousse(t, 9, 50) : main ? 11 * Math.sin(t * 3.3) + 6 * Math.sin(t * 1.27) : 0, y = main ? -15 * Math.abs(Math.sin(t * 3.3)) + 8 * Math.sin(t * 0.9) : 0;   // 57 px de marge de chaque côté
	// 3.18 (« améliore au maximum la qualité visuelle ») : un étalonnage léger, comme au cinéma : les photos et vidéos libres de
	// droits sortent souvent ternes ; un peu plus de couleur et de contraste les rend vivantes sans les dénaturer
	const filter = `${flou ? `blur(${flou}px) ` : ''}${ETALONNAGE}`, plein: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', filter};
	const cadre = (k: number, plus = 0, sens = 1): React.CSSProperties => {   // k : de combien cette couche suit la caméra ; plus : de combien elle s'en approche
		const ou = c ? `${(c.x * k * 100 / GRAND).toFixed(3)}%, ${(c.y * k * 100 / GRAND).toFixed(3)}%` : `${(x * k).toFixed(2)}px, ${(y * k).toFixed(2)}px`;
		return {position: 'absolute', width: `${GRAND * 100}%`, height: `${GRAND * 100}%`, left: `${50 - GRAND * 50}%`, top: `${50 - GRAND * 50}%`, willChange: 'transform', transform: `translate(${ou}) scale(${((z * (1 + plus)) / GRAND).toFixed(5)})${main ? ` rotate(${(0.5 * sens * Math.sin(t * 3.3 + 0.6)).toFixed(3)}deg)` : ''}`};
	};
	const vue = main ? `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(1.06)` : mouvement === 'fixe' ? undefined : `scale(${(1.01 + pousse(t, 0.014, 0.07)).toFixed(4)})`;
	const nom = src.replace(/\.\w+$/, ''), recul = mouvement === 'arriere', pas = pousse(t, 0.022, 0.12), avance = recul ? 0.1 - pas : pas;
	const h = titre ? tailleQuiTient(titre, 890, titre.length < 9 ? 230 : 150, 3) : 0, lignes = titre ? lignesDe(titre, h, 890) : 0, T = titre ? placeTitre(P, lignes, h, Math.min(900, lignes > 1 ? 860 : titre.length * h * 0.6)) : null;
	const ecrit = titre && T ? <Legende texte={titre} sous={T.derriere ? undefined : sous} forts={forts} debut={debutTitre} y={T.y} taille={h} derriere={T.derriere} /> : null;
	return (
		<AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
			{video ? (() => {
				const film = <OffthreadVideo src={media(src)} muted startFrom={Math.round(depart * 30)} style={{...plein, transform: vue}} />;
				const boucle = duree ? Math.floor((duree - depart) * 30) - 1 : 0;
				return boucle >= 30 ? <Loop durationInFrames={boucle}>{film}</Loop> : film;
			})() : <div style={cadre(P ? 0.6 : 1, P ? -avance * 0.15 : 0)}><Img src={media(P ? `${nom}-fond.webp` : src)} style={plein} /></div>}
			{/* 3.18 : le haut et le bas restent sombres (les titres et les sous-titres s'y lisent), le milieu reste plus clair qu'avant
			    (l'image du sujet ne paraît plus boueuse), et une vignette ramène l'œil au centre */}
			<AbsoluteFill style={{willChange: 'transform'}}>
				<AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,${Math.min(0.85, assombrir + 0.25)}) 0%, rgba(0,0,0,${assombrir * 0.25}) 32%, rgba(0,0,0,${assombrir * 0.25}) 58%, rgba(0,0,0,${P ? assombrir * 0.4 : Math.min(0.9, assombrir + 0.35)}) 100%)`}} />
				<AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 45%, transparent 55%, rgba(0,0,0,.35) 100%)'}} />
			</AbsoluteFill>
			{T?.derriere && ecrit}
			{P && <div style={cadre(1.25, avance, 1.4)}><Img src={media(`${nom}-sujet.webp`)} style={{position: 'absolute', left: `${P.b[0] * 100}%`, top: `${P.b[1] * 100}%`, width: `${P.b[2] * 100}%`, height: `${P.b[3] * 100}%`, filter}} /></div>}
			{P && <AbsoluteFill style={{willChange: 'transform', background: `linear-gradient(180deg, transparent 58%, rgba(0,0,0,${Math.min(0.85, assombrir + 0.3)}) 100%)`}} />}
			{!T?.derriere && ecrit}
			{T?.derriere && sous && <Sous texte={sous} u={t - debutTitre - 0.3} style={{position: 'absolute', left: 0, right: 0, top: 1290}} />}
		</AbsoluteFill>
	);
};
/** une phrase courte sur sa plaque, un peu de travers */
const Sous: React.FC<{texte: string; u: number; style?: React.CSSProperties}> = ({texte, u, style}) => {
	const k = rebond(borne(u / 0.4)); if (k <= 0.01) return null;
	return <div style={{display: 'flex', justifyContent: 'center', transform: `rotate(-1.6deg) scale(${k.toFixed(4)})`, ...style}}><Plaque teinte={ACCENT} contenu={{padding: '14px 40px 21px', maxWidth: 940, boxSizing: 'border-box', whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance', fontFamily: INTER, fontWeight: 800, fontSize: tailleQuiTient(texte, 850, 56, 2), lineHeight: 1.12, color: SUR_ACCENT} as React.CSSProperties}>{texte}</Plaque></div>;
};
/** titre posé sur l'image (une année, un lieu, un chiffre…) : de grandes lettres en relief qui se posent mot par mot, et `sous` sur sa plaque */
export const Legende: React.FC<{texte: string; sous?: string; debut?: number; y?: number; forts?: string[]; taille?: number; derriere?: boolean}> = ({texte, sous, debut = 0.15, y = 300, forts, taille, derriere}) => {
	const t = useT(), u = t - Math.min(debut, debut <= 0.15 ? -0.1 : debut);
	return (
		<AbsoluteFill data-derriere={derriere ? '1' : undefined} style={{alignItems: 'center', paddingTop: y - 14}}>
			<TitreRelief texte={texte} t={u} l={980} taille={taille || tailleQuiTient(texte, 940, texte.length < 9 ? 210 : 138, 3)} couleur="#ffffff" vive={ACCENT} forts={forts} cote="#16161c" police={INTER} />
			{sous && <Sous texte={sous} u={u - 0.3} style={{marginTop: 30}} />}
		</AbsoluteFill>
	);
};
/** « POV : … » : le panneau des vidéos à la première personne ; lisible dès la première image, et il bouge comme si on le portait */
export const POV: React.FC<{texte: string; debut?: number}> = ({texte, debut = 0.1}) => {
	const t = useT(), u = t - (debut <= 0.15 ? -0.12 : debut), k = rebond(borne(u / 0.4)), M = texte.split(/\s+/).filter(Boolean);
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 236}}>
			<div style={{position: 'relative', transform: `${repos(t, 1, 0.9)} scale(${(0.8 + 0.2 * k).toFixed(4)})`, opacity: borne(u / 0.12)}}>
				<Plaque teinte="#ffffff" contenu={{padding: '44px 46px 38px', maxWidth: 940, boxSizing: 'border-box', whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance', fontFamily: INTER, fontWeight: 800, fontSize: tailleQuiTient(texte, texte.length > 16 ? 690 : 840, 92, 3), lineHeight: 1.12, color: '#14141a'} as React.CSSProperties}>{M.map((m, i) => { const q = doux((u - 0.02 - i * 0.045) / 0.18); return <React.Fragment key={i}>{i ? ' ' : ''}<span style={{display: 'inline-block', opacity: q, transform: `translateY(${((1 - q) * 20).toFixed(1)}px)`}}>{m}</span></React.Fragment>; })}</Plaque>
				<div style={{position: 'absolute', left: 26, top: -50, transform: `rotate(${(-5 + 2 * Math.sin(t * 1.3)).toFixed(2)}deg)`}}><Plaque teinte={ACCENT} contenu={{padding: '7px 28px 13px', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 56, lineHeight: 1, letterSpacing: 2, color: SUR_ACCENT}}>POV</Plaque></div>
			</div>
		</AbsoluteFill>
	);
};
/** la loupe : une vraie loupe se pose sur un détail de l'image et le grossit. `x`, `y` : où est le détail à l'écran (0 à 1) ; `texte` : ce qu'il faut voir (5 mots au plus) */
export const SousLaLoupe: React.FC<{src: string; x: number; y: number; grossi?: number; texte?: string; debut?: number; taille?: number; assombrir?: number}> = ({src, x, y, grossi = 2.3, texte, debut = 0.5, taille = 900, assombrir = 0.25}) => {
	const t = useT(), u = t - debut, e = taille / 740, D = dedans('loupe', taille, taille, e), k = doux(u / 0.75), rx = D.x + D.l / 2, ry = D.y + D.h / 2, z = 1.04 + pousse(t, 0.012, 0.06), px = x * 1080, py = y * 1920;
	// elle arrive d'en bas à droite en décrivant une courbe, puis tremble un peu, comme tenue à la main ; elle montre toujours ce qu'elle a sous le verre
	const cx = px + (1 - k) * (1500 - px) + 5 * Math.sin(t * 1.7), cy = py + (1 - k) * (2300 - py) - 260 * Math.sin(Math.PI * k) + 6 * Math.sin(t * 1.3 + 1), ix = (cx - 540) / z + 540, iy = (cy - 960) / z + 960, g = z * (1 + (grossi - 1) * borne(k * 1.4)), video = /\.(mp4|webm|mov)$/i.test(src);
	const plein: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', filter: ETALONNAGE}, bas = cy + ry + 26, dessous = bas < 1330, tx = borne(cx, 330, 750);
	return (
		<AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
			<div style={{position: 'absolute', inset: 0, willChange: 'transform', transform: `scale(${z.toFixed(5)})`}}>{video ? <OffthreadVideo src={media(src)} muted style={plein} /> : <Img src={media(src)} style={plein} />}</div>
			<AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,${Math.min(0.85, assombrir + 0.25)}) 0%, rgba(0,0,0,${assombrir * 0.4}) 34%, rgba(0,0,0,${assombrir * 0.4}) 58%, rgba(0,0,0,${Math.min(0.9, assombrir + 0.35)}) 100%)`, opacity: 1}} />
			{u > 0 && <div data-loupe="1" style={{position: 'absolute', left: cx - rx, top: cy - ry, width: taille, height: taille, transformOrigin: `${rx}px ${ry}px`, transform: `rotate(${(16 * (1 - k) + 1.2 * Math.sin(t * 1.1)).toFixed(3)}deg) scale(${(1 + 0.22 * (1 - k)).toFixed(4)})`}}>
				<div style={{position: 'absolute', left: D.x - 2, top: D.y - 2, width: D.l + 4, height: D.h + 4, borderRadius: '50%', overflow: 'hidden', background: '#222'}}>
					<div style={{position: 'absolute', left: rx - D.x + 2 - ix * g, top: ry - D.y + 2 - iy * g, width: 1080 * g, height: 1920 * g, transformOrigin: `${ix * g}px ${iy * g}px`, transform: `rotate(${(-16 * (1 - k) - 1.2 * Math.sin(t * 1.1)).toFixed(3)}deg)`}}>{video ? <OffthreadVideo src={media(src)} muted style={plein} /> : <Img src={media(src)} style={plein} />}</div>
				</div>
				<Piece nom="loupe" l={taille} h={taille} teintes={['#2a2c34', '#e2b25a']} />
			</div>}
			{texte && u > 0.7 && <div style={{position: 'absolute', left: tx - 500, width: 1000, top: dessous ? bas : cy - ry - 30, display: 'flex', justifyContent: 'center', transform: `${dessous ? '' : 'translateY(-100%) '}scale(${rebond(borne((u - 0.72) / 0.38)).toFixed(4)})`}}><Plaque teinte={ACCENT} contenu={{padding: '14px 38px 21px', maxWidth: 640, boxSizing: 'border-box', whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance', fontFamily: INTER, fontWeight: 900, fontSize: tailleQuiTient(texte, 560, 60, 2), lineHeight: 1.1, color: SUR_ACCENT} as React.CSSProperties}>{texte}</Plaque></div>}
		</AbsoluteFill>
	);
};
/** des tirages photo jetés un par un sur une table : 2 à 4 images d'un même sujet. `t` : la seconde du plan où chacun tombe ; `texte` : 3 mots au plus, dans sa marge */
export const Tirages: React.FC<{images: {src: string; texte?: string; t?: number}[]; ecart?: number}> = ({images, ecart = 0.9}) => {
	const t = useT(), n = Math.min(4, images.length), P = ([[[540, 780, -2, 0.96]], [[366, 530, -5, 0.7], [708, 1040, 4, 0.7]], [[326, 494, -5, 0.63], [748, 742, 4, 0.63], [350, 1100, -3, 0.63]], [[296, 480, -5, 0.55], [772, 540, 4, 0.55], [310, 1056, 3, 0.55], [762, 1116, -4, 0.55]]] as number[][][])[Math.max(0, n - 1)];
	return (
		<AbsoluteFill style={{background: '#3a2413', overflow: 'hidden'}}>
			<Img src={staticFile('objets/decor-bois.webp')} style={{position: 'absolute', left: -21, top: -38, width: 1123, height: 1997}} />
			{OBJETS.filter((e) => fichierEmo(e)).slice(0, 2).map((e, i) => <Emo key={e} e={e} taille={[300, 330][i]} style={{position: 'absolute', left: [54, 714][i], top: [1580, 1536][i], transform: `rotate(${[-14, 11][i]}deg)`, filter: 'drop-shadow(12px 20px 11px rgba(26,10,0,.55))'}} />)}
			{images.slice(0, 4).map((im, i) => {
				const u = t - (im.t ?? i * ecart) + (i === 0 && !im.t ? 0.4 : 0); if (u <= 0) return null;
				const [x, y, a, s] = P[i], k = pose(u / 0.42), haut = (1 - k) * (1 - k), v = u - 0.36, tasse = v > 0 ? 1.8 * Math.exp(-v * 9) * Math.sin(v * 30) : 0, H = 1010;
				return <div key={i} style={{position: 'absolute', left: x - 470, top: y - H / 2, width: 940, height: H, willChange: 'transform', transform: `translate(${(haut * (i % 2 ? 700 : -700)).toFixed(1)}px, ${(haut * 900).toFixed(1)}px) rotate(${(a + haut * (i % 2 ? 40 : -40) + tasse).toFixed(3)}deg) scale(${(s * (1 + 0.7 * (1 - k))).toFixed(5)})`}}><Tirage c={{src: im.src, etiquette: im.texte || ''}} h={H} z={1.03 + pousse(u, 0.02, 0.1)} x={0} y={0} leve={1 - k} ecrit={u - 0.1} /></div>;
			})}
		</AbsoluteFill>
	);
};
/** 3.34 : les paupières. On ouvre les yeux dans la scène (au début), ou on cligne à `clins` (secondes du plan) : à mettre par-dessus un plan « POV » */
export const Paupieres: React.FC<{ouvre?: boolean; clins?: number[]}> = ({ouvre = true, clins = []}) => {
	const t = useT(); let f = ouvre ? 0.5 * (1 - doux(t / 0.5)) : 0;
	for (const c of clins) { const u = Math.abs(t - c); if (u < 0.16) f = Math.max(f, 1 - doux(u / 0.16)); }
	if (f <= 0.001) return null;
	const h = 1120 * f, r = 260 * (1 - f * 0.7);
	return (
		<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}}>
			<path d={`M-20 -20H1100V${h - r}Q540 ${h + r} -20 ${h - r}Z`} fill="#050305" /><path d={`M-20 1940H1100V${1920 - h + r}Q540 ${1920 - h - r} -20 ${1920 - h + r}Z`} fill="#050305" />
		</svg>
	);
};
