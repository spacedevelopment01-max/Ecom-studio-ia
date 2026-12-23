// Clap 3.29 : le style « Le décryptage » (`decryptage`), noir et or : une règle, une institution ou un événement public
// expliqué comme un dossier d'archives. Un cadre fixe (le titre du sujet en haut, les chapitres et leur barre qui avance en
// bas, la source de chaque image écrite en dessous), et des plans qui montrent : la carte vue du ciel, le grand numéro, le
// texte officiel surligné avec son tampon, l'hémicycle qui se remplit, la fiche d'une personne publique (vraie photo sous
// licence libre, créditée), le grand chiffre, le compteur, la liste cochée, la citation de presse datée, et deux décors en
// 3D (le livre sur ses marches, la porte qui s'entrouvre).
// Dans plans.tsx :  import {PlanDecryptage, …} from '../formats/decryptage';   (jamais par '../formats' : ce format a de la 3D,
// et outils/rendu.py passe --gl=swangle dès que plans.tsx importe '../formats/decryptage').
// Recette : recettes/styles/decryptage.md. Exemple complet : exemples/styles/decryptage.tsx.
// Chaque composant prend son temps dans le plan (0 = début du plan), avec useT().
import React, {useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Easing, Img, continueRender, delayRender, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {entre, media, ressort, useT} from './base';
import {motsEntiers} from '../insecable';

/* ---------- les couleurs et les polices du style (toujours les mêmes : c'est la signature du décryptage) ---------- */
export const DEC = {or: '#d9b25f', orVif: '#f3d58c', orSombre: '#7a6230', nuit: '#060607', creme: '#efe6d2',
	serre: 'Oswald, Impact, sans-serif', serif: 'Caladea, Georgia, serif', texte: 'Inter, sans-serif'};
const {or: OR, orVif: OR_VIF, orSombre: OR_SOMBRE, nuit: NUIT, creme: CREME, serre: SERRE, serif: SERIF, texte: TEXTE} = DEC;

let polices: Promise<void> | null = null;
const chargerPolices = () => polices || (polices = Promise.all([
	new FontFace('Oswald', `url(${staticFile('polices/Oswald-variable.ttf')})`, {weight: '200 700'}).load(),
	new FontFace('Caladea', `url(${staticFile('polices/Caladea-700.ttf')})`, {weight: '700'}).load(),
	new FontFace('Caladea', `url(${staticFile('polices/Caladea-700-italique.ttf')})`, {weight: '700', style: 'italic'}).load(),
].map((p) => p.then((f) => { (document.fonts as any).add(f); }).catch(() => {}))).then(() => {}));
const usePret = () => {
	const [pret, setPret] = useState(false);
	const [h] = useState(() => delayRender('décryptage : polices'));
	useEffect(() => { chargerPolices().then(() => { setPret(true); continueRender(h); }); }, [h]);
	return pret;
};

/* ---------- temps : courbes et images clés (sans dépendre d'une nouveauté) ---------- */
export type V3 = [number, number, number];
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const doux = Easing.inOut(Easing.cubic);
/** de 0 à 1 entre a et b, adouci */
export const prog = (t: number, a: number, b: number) => doux(clamp((t - a) / (b - a)));
/** images clés de la caméra : kf(t, [[t0, [x,y,z]], [t1, [x,y,z]], …]) */
export function kf(t: number, cles: [number, V3][]): V3 {
	if (t <= cles[0][0]) return cles[0][1];
	for (let i = 0; i < cles.length - 1; i++) {
		const [a, va] = cles[i], [b, vb] = cles[i + 1];
		if (t <= b) { const k = doux((t - a) / (b - a)); return [va[0] + (vb[0] - va[0]) * k, va[1] + (vb[1] - va[1]) * k, va[2] + (vb[2] - va[2]) * k]; }
	}
	return cles[cles.length - 1][1];
}

/* ---------- le cadre (toujours là) ---------- */
const Grain: React.FC<{t: number}> = ({t}) => (
	<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 0.16, mixBlendMode: 'screen'}}>
		<filter id="grainDec"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={Math.floor(t * 15)} /><feColorMatrix values="0 0 0 0 1  0 0 0 0 0.9  0 0 0 0 0.7  0 0 0 0.5 0" /></filter>
		<rect width={1080} height={1920} filter="url(#grainDec)" />
	</svg>
);
const Coin: React.FC<{x: number; y: number; sx: number; sy: number}> = ({x, y, sx, sy}) => (
	<path d={`M ${x} ${y + 46 * sy} L ${x} ${y} L ${x + 46 * sx} ${y}`} stroke={OR} strokeWidth={3} fill="none" opacity={0.8} />
);
export type CadreDec = {
	/** le sujet, écrit en haut de la première à la dernière image (« L'ARTICLE 49.3 ») */
	sujet: string;
	/** les chapitres de la vidéo (3 à 6, deux mots au plus chacun) : leur barre avance en bas */
	chapitres: string[];
};
/**
 * Un plan du décryptage : le contenu, puis le cadre par-dessus (vignette, grain, coins dorés, le titre du sujet en haut,
 * l'étiquette du plan, les chapitres et leur barre, la source de l'image et le numéro d'image).
 * `credit` est obligatoire : la source de ce qu'on voit (« Photo : auteur, licence, Wikimedia Commons », « Source : … »,
 * « Image en 3D : Clap »).
 */
export const PlanDecryptage: React.FC<CadreDec & {chapitre: number; image: number; tag?: string; credit: string; children: React.ReactNode}> = ({sujet, chapitres, chapitre, image, tag, credit, children}) => {
	const t = useT(); const pret = usePret();
	if (!pret) return <AbsoluteFill style={{background: NUIT}} />;
	return (
		<AbsoluteFill style={{background: NUIT}}>
			{children}
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 46%, transparent 52%, rgba(0,0,0,.72) 100%)'}} />
			<Grain t={t} />
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<Coin x={40} y={150} sx={1} sy={1} /><Coin x={1040} y={150} sx={-1} sy={1} />
				<Coin x={40} y={1660} sx={1} sy={-1} /><Coin x={1040} y={1660} sx={-1} sy={-1} />
			</svg>
			<div style={{position: 'absolute', left: 70, right: tag ? 330 : 70, top: 172, fontFamily: SERRE, fontWeight: 500, fontSize: 30, letterSpacing: 6, color: OR, whiteSpace: 'nowrap', overflow: 'hidden'}}>
				DÉCRYPTAGE <span style={{color: OR_SOMBRE}}>//</span> <span style={{color: CREME}}>{sujet}</span>
			</div>
			{tag && <div style={{position: 'absolute', right: 70, top: 166, fontFamily: SERRE, fontWeight: 500, fontSize: 26, letterSpacing: 5, color: NUIT, background: OR, padding: '6px 16px 7px', whiteSpace: 'nowrap'}}>{tag}</div>}
			<div style={{position: 'absolute', left: 70, right: 70, top: 1548, display: 'flex', gap: 8}}>
				{chapitres.map((c, i) => (
					<div key={c} style={{flex: 1, minWidth: 0}}>
						<div style={{height: 5, background: i < chapitre ? OR_SOMBRE : i === chapitre ? OR_VIF : 'rgba(217,178,95,.22)', boxShadow: i === chapitre ? `0 0 14px ${OR}` : 'none'}} />
						<div style={{fontFamily: SERRE, fontWeight: 500, fontSize: chapitres.length > 5 ? 15 : 18, letterSpacing: 2, marginTop: 8, color: i === chapitre ? OR_VIF : 'rgba(239,230,210,.42)', whiteSpace: 'nowrap', overflow: 'hidden'}}>{String(i + 1).padStart(2, '0')} · {c}</div>
					</div>
				))}
			</div>
			<div style={{position: 'absolute', left: 70, right: 70, top: 1606, display: 'flex', justifyContent: 'space-between', gap: 20, fontFamily: TEXTE, fontSize: 17, letterSpacing: 1.5, color: 'rgba(239,230,210,.5)'}}>
				<span style={{overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'}}>{credit}</span><span style={{fontFamily: SERRE, letterSpacing: 4, color: OR, whiteSpace: 'nowrap'}}>IMAGE {String(image).padStart(4, '0')}</span>
			</div>
		</AbsoluteFill>
	);
};

/** un grand titre doré qui arrive à `a` (et repart à `b`) : l'enjeu à l'écran */
export const TitreDec: React.FC<{a?: number; b?: number; texte: string; sous?: string; y?: number; taille?: number}> = ({a = 0, b = 999, texte, sous, y = 270, taille = 74}) => {
	const t = useT();
	const k = entre(t, a, a + 0.35) * (1 - entre(t, b, b + 0.25));
	if (k <= 0) return null;
	return (
		<div style={{position: 'absolute', left: 60, right: 60, top: y, textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * 18}px)`}}>
			<div style={{display: 'inline-block', fontFamily: SERRE, fontWeight: 600, fontSize: taille, letterSpacing: 3, lineHeight: 1.05, color: CREME, textShadow: '0 4px 30px rgba(0,0,0,.9)',
				borderTop: `3px solid ${OR}`, borderBottom: `3px solid ${OR}`, padding: '12px 26px 14px', background: 'rgba(6,6,7,.55)'}}>{texte}</div>
			{sous && <div style={{fontFamily: SERRE, fontSize: 30, letterSpacing: 5, color: OR_VIF, marginTop: 14, textShadow: '0 2px 16px rgba(0,0,0,.9)'}}>{sous}</div>}
		</div>
	);
};

/* ---------- la carte vue du ciel, penchée, un contour doré qui monte en relief ---------- */
/**
 * `image` : la vraie vue du ciel (outils/carte.py, dans medias/carte/), carrée, de `taille` pixels de côté ;
 * `contour` : les points du lieu sur cette image (en pixels de l'image) ; `centre` : le point que la caméra regarde.
 */
export const CarteDuCiel: React.FC<{image: string; contour: [number, number][]; centre: [number, number]; taille?: number; nom: string; sous?: string; d?: number}> = ({image, contour, centre, taille = 2048, nom, sous, d = 3}) => {
	const t = useT();
	const k = prog(t, 0, d + 0.5);
	const zoom = 2.35 + 0.55 * k, rot = -6 + 9 * k, pente = 32 + 10 * k;
	const monte = 0.25 + 0.75 * entre(t, 0, 1.2);
	const etages = 14, demi = taille / 2;
	const pts = contour.map((p) => p.join(',')).join(' ');
	const o = entre(t, 0.3, 0.7);
	return (
		<AbsoluteFill style={{background: NUIT, perspective: 1300, overflow: 'hidden'}}>
			<div style={{position: 'absolute', left: 540 - demi, top: 1000 - demi, width: taille, height: taille, transformOrigin: `${centre[0]}px ${centre[1]}px`,
				transform: `translate(${demi - centre[0]}px, ${demi - centre[1]}px) rotateX(${pente}deg) rotateZ(${rot}deg) scale(${zoom})`, transformStyle: 'preserve-3d'}}>
				<Img src={media(image)} style={{position: 'absolute', left: 0, top: 0, width: taille, height: taille, filter: 'saturate(.35) brightness(.62) contrast(1.15) sepia(.35)'}} />
				{Array.from({length: etages}).map((_, i) => (
					<svg key={i} width={taille} height={taille} style={{position: 'absolute', left: 0, top: 0, transform: `translateZ(${i * 7 * monte}px)`}}>
						<polygon points={pts} fill={i === etages - 1 ? 'rgba(217,178,95,.16)' : 'none'} stroke={i === 0 || i === etages - 1 ? OR_VIF : OR}
							strokeWidth={i === 0 || i === etages - 1 ? 5 : 2} strokeOpacity={i === 0 || i === etages - 1 ? 1 : 0.35} />
					</svg>
				))}
			</div>
			<div style={{position: 'absolute', left: 110, right: 110, top: 1180, opacity: o, transform: `translateY(${(1 - o) * 20}px)`}}>
				<div style={{fontFamily: SERRE, fontWeight: 600, fontSize: 50, letterSpacing: 4, color: CREME, lineHeight: 1, textShadow: '0 3px 20px #000'}}>{nom}</div>
				{sous && <div style={{fontFamily: SERRE, fontWeight: 400, fontSize: 28, letterSpacing: 5, color: OR_VIF, marginTop: 10, textShadow: '0 3px 20px #000'}}>{sous}</div>}
			</div>
		</AbsoluteFill>
	);
};

/* ---------- le grand numéro (« 49.3 », « ARTICLE 16 ») ---------- */
export const GrandNumero: React.FC<{texte: string; sous?: string; sous2?: string; a?: number; taille?: number}> = ({texte, sous, sous2, a = 0.6, taille}) => {
	const t = useT();
	const k = ressort(t, 0, 120, 15);
	const lueur = 0.5 + 0.5 * Math.sin(t * 3);
	const tt = taille || Math.min(330, Math.floor(1700 / Math.max(3, texte.length)));
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, #241d10 0%, ${NUIT} 62%)`, alignItems: 'center', justifyContent: 'center'}}>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 0.25}}>
				{Array.from({length: 24}).map((_, i) => <line key={i} x1={0} x2={1080} y1={i * 80 + ((t * 40) % 80)} y2={i * 80 + ((t * 40) % 80)} stroke={OR} strokeWidth={1} />)}
			</svg>
			<div style={{fontFamily: SERRE, fontWeight: 700, fontSize: tt, color: OR_VIF, letterSpacing: 6, lineHeight: 1, transform: `scale(${0.82 + 0.18 * k}) translateY(-80px)`, opacity: Math.min(1, k * 1.4),
				textShadow: `0 0 ${40 + 30 * lueur}px rgba(217,178,95,.45)`, whiteSpace: 'nowrap'}}>{texte}</div>
			{(sous || sous2) && (
				<div style={{position: 'absolute', top: 1110, left: 60, right: 60, textAlign: 'center', opacity: entre(t, a, a + 0.35)}}>
					{sous && <div style={{fontFamily: SERRE, fontSize: 52, letterSpacing: 8, color: CREME}}>{sous}</div>}
					{sous2 && <div style={{fontFamily: SERRE, fontSize: 28, letterSpacing: 6, color: OR, marginTop: 14}}>{sous2}</div>}
				</div>
			)}
		</AbsoluteFill>
	);
};

/* ---------- le texte officiel, ses mots surlignés, puis le tampon ---------- */
/** un morceau du texte : [texte] (lu en gris) ou [texte, a] (surligné en or à `a` secondes) */
export type Morceau = [string, number?];
/**
 * Le texte exact (loi, article, décision), recopié mot pour mot de sa source officielle ; seuls quelques mots se surlignent,
 * au moment où la voix les dit. `tampon` : un mot qui tombe comme un coup de tampon (« SANS VOTE »), à poser avec le son
 * `tampon` au même instant.
 */
export const TexteOfficiel: React.FC<{numero: string; titre: string; morceaux: Morceau[]; tampon?: {texte: string; a: number}; taille?: number}> = ({numero, titre, morceaux, tampon, taille = 47}) => {
	const t = useT();
	const k = ressort(t, 0, 120, 16);
	const z = 1 + 0.05 * entre(t, 0, 6);
	const kt = tampon ? entre(t, tampon.a, tampon.a + 0.14) : 0;
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 40%, #1a1610 0%, ${NUIT} 70%)`}}>
			<div style={{position: 'absolute', left: 80, right: 80, top: 300, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 60}px) scale(${z})`, transformOrigin: '50% 60%'}}>
				<div style={{display: 'flex', alignItems: 'baseline', gap: 22, borderBottom: `2px solid ${OR_SOMBRE}`, paddingBottom: 18}}>
					<div style={{fontFamily: SERRE, fontWeight: 700, fontSize: 132, color: OR_VIF, lineHeight: 0.9}}>{numero}</div>
					<div style={{fontFamily: SERRE, fontWeight: 400, fontSize: 40, letterSpacing: 6, color: CREME}}>{titre}</div>
				</div>
				<div style={{fontFamily: SERIF, fontSize: taille, lineHeight: 1.42, color: 'rgba(239,230,210,.62)', marginTop: 30}}>
					{morceaux.map(([txt, a], i) => {
						if (a === undefined) return <span key={i}>{txt}</span>;
						const s = entre(t, a, a + 0.7);
						return (
							<span key={i} style={{color: s > 0.5 ? NUIT : CREME, fontWeight: 700, background: `linear-gradient(90deg, ${OR_VIF} ${s * 100}%, transparent ${s * 100}%)`, padding: '0 6px', borderRadius: 3,
								boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>{txt}</span>
						);
					})}
				</div>
			</div>
			{tampon && kt > 0 && (
				<div style={{position: 'absolute', left: 540, top: 880, transform: `translate(-50%, -50%) rotate(-6deg) scale(${2 - kt})`, opacity: kt, border: `8px double ${OR_VIF}`, color: OR_VIF,
					fontFamily: SERRE, fontWeight: 700, fontSize: 96, letterSpacing: 10, padding: '6px 34px 10px', background: 'rgba(6,6,7,.86)', boxShadow: '0 0 40px rgba(217,178,95,.35)', whiteSpace: 'nowrap'}}>{tampon.texte}</div>
			)}
		</AbsoluteFill>
	);
};

/* ---------- l'hémicycle (une assemblée, ses sièges qui s'allument) ---------- */
const placerSieges = (total: number) => {
	const rangs = total > 400 ? 11 : total > 150 ? 8 : 5;
	const L: {x: number; y: number; ang: number}[] = [];
	const rayons = Array.from({length: rangs}, (_, i) => 250 + i * (340 / rangs));
	const somme = rayons.reduce((s, r) => s + r, 0);
	rayons.forEach((r, i) => {
		const n = i === rangs - 1 ? total - L.length : Math.round((total * r) / somme);
		for (let j = 0; j < n; j++) { const ang = Math.PI * (j + 0.5) / n; L.push({x: 540 - Math.cos(ang) * r, y: 1000 - Math.sin(ang) * r, ang}); }
	});
	// « melange » : toujours le même ordre, sans dire qui (le dessin ne montre jamais un groupe politique) ; « balayage » : de gauche à droite
	const melange = L.map((_, i) => i).sort((p, q) => ((p * 2654435761) % 997) - ((q * 2654435761) % 997));
	const balayage = L.map((_, i) => i).sort((p, q) => L[p].ang - L[q].ang);
	return {L, melange, balayage, r: Math.max(5, Math.min(14, 6000 / total))};
};
/**
 * Une assemblée en demi-cercle : `allumes` sièges s'allument entre `remplir[0]` et `remplir[1]` (secondes du plan).
 * `ligneMilieu` : la ligne de la moitié. `compte` : le nombre qui défile sous l'hémicycle, sur `sur` (« 278 / 287 »).
 * `verdict` : le bandeau qui tombe à la fin (« IL A MANQUÉ 9 VOIX »). Les sièges ne disent jamais qui a voté quoi.
 */
export const Hemicycle: React.FC<{total?: number; allumes: number; remplir?: [number, number]; ordre?: 'melange' | 'balayage'; ligneMilieu?: boolean;
	haut?: string; titre?: string; sous?: string; compte?: {sur: number; legende?: string; a: number}; verdict?: {texte: string; a: number}}> = ({total = 577, allumes, remplir = [0.2, 1.8], ordre = 'melange', ligneMilieu, haut, titre, sous, compte, verdict}) => {
	const t = useT();
	const S = useMemo(() => placerSieges(total), [total]);
	const n = Math.round(allumes * entre(t, remplir[0], remplir[1]));
	const on = new Set((ordre === 'balayage' ? S.balayage : S.melange).slice(0, n));
	const kc = compte ? entre(t, compte.a, compte.a + 0.3) : 0;
	const kv = verdict ? entre(t, verdict.a, verdict.a + 0.3) : 0;
	const moitie = ligneMilieu ? entre(t, 0, 0.6) : 0;
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 50%, #17140e 0%, ${NUIT} 70%)`}}>
			{haut && <div style={{position: 'absolute', left: 60, right: 60, top: 290, textAlign: 'center', fontFamily: SERRE, fontSize: 34, letterSpacing: 6, color: OR}}>{haut}</div>}
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<g transform="translate(540 1000) scale(.92) translate(-540 -1000)">{S.L.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={S.r} fill={on.has(i) ? OR_VIF : 'rgba(239,230,210,.13)'} />)}</g>
				{moitie > 0 && <line x1={540} y1={1010} x2={540} y2={1010 - 620 * moitie} stroke={CREME} strokeWidth={4} strokeDasharray="14 10" />}
			</svg>
			{titre && !compte && (
				<div style={{position: 'absolute', left: 60, right: 60, top: 1060, textAlign: 'center', opacity: entre(t, 0.8, 1.2)}}>
					<div style={{fontFamily: SERRE, fontWeight: 600, fontSize: 70, letterSpacing: 4, color: CREME}}>{titre}</div>
					{sous && <div style={{fontFamily: SERRE, fontSize: 32, letterSpacing: 5, color: OR_VIF, marginTop: 10}}>{sous}</div>}
				</div>
			)}
			{compte && (
				<div style={{position: 'absolute', left: 0, right: 0, top: 990, textAlign: 'center'}}>
					<span style={{fontFamily: SERRE, fontWeight: 700, fontSize: 190, color: OR_VIF, lineHeight: 1}}>{n}</span>
					<span style={{fontFamily: SERRE, fontWeight: 400 + 300 * kc, fontSize: 80 + 30 * kc, color: kc > 0.5 ? CREME : 'rgba(239,230,210,.5)'}}> / {compte.sur}</span>
					{compte.legende && <div style={{fontFamily: SERRE, fontSize: 32, letterSpacing: 6, color: OR_VIF, opacity: kc, marginTop: 6, padding: '0 60px'}}>{compte.legende}</div>}
				</div>
			)}
			{verdict && (
				<div style={{position: 'absolute', left: 0, right: 0, top: 1270, textAlign: 'center', opacity: kv, transform: `scale(${1.3 - 0.3 * kv})`}}>
					<span style={{fontFamily: SERRE, fontWeight: 600, fontSize: 58, letterSpacing: 5, color: NUIT, background: OR_VIF, padding: '8px 28px 10px'}}>{verdict.texte}</span>
				</div>
			)}
		</AbsoluteFill>
	);
};

/* ---------- la fiche d'une personne publique (vraie photo sous licence libre, créditée dans le cadre) ---------- */
/**
 * `photo` : un fichier de medias/ pris par outils/medias.py --commons (licence libre, auteur et licence dans medias.json,
 * recopiés dans le `credit` du plan). Seulement une personne publique dans son rôle public ; jamais une photo retouchée.
 * `archive` : une étiquette (« ARCHIVE ») et la photo en noir et blanc, pour une personne d'une autre époque.
 * `lignes` : [ce que c'est, la valeur, le moment où elle arrive].
 */
export const FichePersonne: React.FC<{photo: string; nom: string; fonction: string; lignes?: [string, string, number][]; archive?: string; cadrage?: string}> = ({photo, nom, fonction, lignes = [], archive, cadrage = '50% 22%'}) => {
	const t = useT();
	const k = ressort(t, 0, 140, 17), z = 1.04 + 0.06 * entre(t, 0, 6);
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 34%, #1c1811 0%, ${NUIT} 72%)`}}>
			<div style={{position: 'absolute', left: 150, top: 270, width: 780, height: 780, border: `3px solid ${OR}`, padding: 14, opacity: Math.min(1, k * 1.5), transform: `scale(${0.94 + 0.06 * k})`,
				boxShadow: '0 0 60px rgba(217,178,95,.18), 0 30px 80px rgba(0,0,0,.8)'}}>
				<div style={{width: '100%', height: '100%', overflow: 'hidden', position: 'relative'}}>
					<Img src={media(photo.startsWith('medias/') ? photo : `medias/${photo}`)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: cadrage, transform: `scale(${z})`, filter: archive ? 'grayscale(1) contrast(1.1) sepia(.25)' : 'contrast(1.05) saturate(.8)'}} />
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 55%, rgba(6,6,7,.85) 100%)'}} />
					{archive && <div style={{position: 'absolute', left: 22, top: 20, fontFamily: SERRE, fontSize: 26, letterSpacing: 5, color: NUIT, background: OR, padding: '4px 14px'}}>{archive}</div>}
				</div>
				<svg width={780} height={780} style={{position: 'absolute', left: 0, top: 0}}>
					{[[0, 0, 1, 1], [780, 0, -1, 1], [0, 780, 1, -1], [780, 780, -1, -1]].map(([x, y, sx, sy], i) => (
						<path key={i} d={`M ${x + 8 * sx} ${y + 70 * sy} L ${x + 8 * sx} ${y + 8 * sy} L ${x + 70 * sx} ${y + 8 * sy}`} stroke={OR_VIF} strokeWidth={7} fill="none" />
					))}
				</svg>
			</div>
			<div style={{position: 'absolute', left: 150, right: 150, top: 1085, opacity: entre(t, 0.3, 0.7)}}>
				<div style={{fontFamily: SERRE, fontWeight: 600, fontSize: 62, letterSpacing: 3, color: CREME, lineHeight: 1}}>{nom}</div>
				<div style={{fontFamily: SERRE, fontWeight: 400, fontSize: 30, letterSpacing: 5, color: OR, marginTop: 12}}>{fonction}</div>
			</div>
			<div style={{position: 'absolute', left: 150, right: 150, top: 1230}}>
				{lignes.map(([cle, valeur, a]) => {
					const o = entre(t, a, a + 0.35);
					return (
						<div key={cle} style={{display: 'flex', justifyContent: 'space-between', gap: 20, borderTop: '1px solid rgba(217,178,95,.3)', padding: '10px 0', opacity: o, transform: `translateX(${(1 - o) * -30}px)`}}>
							<span style={{fontFamily: SERRE, fontSize: 28, letterSpacing: 4, color: 'rgba(239,230,210,.55)', whiteSpace: 'nowrap'}}>{cle}</span>
							<span style={{fontFamily: SERRE, fontWeight: 600, fontSize: 32, letterSpacing: 2, color: OR_VIF, textAlign: 'right'}}>{valeur}</span>
						</div>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

/* ---------- le grand chiffre qui change (62 → 64) ---------- */
/** `de` devient `vers` entre `quand[0]` et `quand[1]` ; `legende` dit ce que c'est, l'ancien chiffre barré. */
export const GrandChiffre: React.FC<{de: number; vers?: number; quand?: [number, number]; unite?: string; haut?: string; legende?: string}> = ({de, vers, quand = [0.5, 1.3], unite, haut, legende}) => {
	const t = useT();
	const v = vers === undefined ? de : Math.round(de + (vers - de) * entre(t, quand[0], quand[1]));
	const k = ressort(t, 0, 140, 16);
	const taille = String(v).length > 3 ? 260 : 380;
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, #211a0f 0%, ${NUIT} 65%)`}}>
			{haut && <div style={{position: 'absolute', left: 60, right: 60, top: 400, textAlign: 'center', fontFamily: SERRE, fontSize: 36, letterSpacing: 7, color: OR}}>{haut}</div>}
			<div style={{position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', transform: `scale(${0.85 + 0.15 * k})`}}>
				<span style={{fontFamily: SERRE, fontWeight: 700, fontSize: taille, color: OR_VIF, lineHeight: 1, textShadow: '0 0 50px rgba(217,178,95,.35)'}}>{v.toLocaleString('fr-FR')}</span>
				{unite && <span style={{fontFamily: SERRE, fontSize: 90, color: CREME}}> {unite}</span>}
			</div>
			{legende && (
				<div style={{position: 'absolute', left: 60, right: 60, top: 1040, textAlign: 'center', fontFamily: SERRE, fontSize: 44, letterSpacing: 6, color: CREME, opacity: entre(t, 0.4, 0.8)}}>
					{legende}{vers !== undefined && <> · <span style={{color: 'rgba(239,230,210,.45)', textDecoration: 'line-through'}}>{de.toLocaleString('fr-FR')}</span> → <span style={{color: OR_VIF}}>{vers.toLocaleString('fr-FR')}</span></>}
				</div>
			)}
		</AbsoluteFill>
	);
};

/* ---------- le compteur (des cases qui se remplissent, ligne par ligne) ---------- */
export type LigneCompteur = {nom: string; n: number; unite?: string; a: number; duree?: number; note?: string};
/**
 * Chaque ligne : `n` cases dorées qui se remplissent à partir de `a` (une ligne déjà remplie au début du plan : `a` négatif,
 * pour reprendre le compteur du plan d'avant). `max` : le nombre de cases d'une ligne (la plus grande valeur).
 */
export const Compteur: React.FC<{titre: string; lignes: LigneCompteur[]; max?: number}> = ({titre, lignes, max}) => {
	const t = useT();
	const m = max || Math.max(...lignes.map((l) => l.n));
	const cases = Math.min(m, 40);
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, #1a160e 0%, ${NUIT} 68%)`}}>
			<div style={{position: 'absolute', left: 60, right: 60, top: 330, textAlign: 'center', fontFamily: SERRE, fontSize: 36, letterSpacing: 7, color: OR}}>{titre}</div>
			{lignes.map((l, j) => {
				const d = l.duree ?? 1.5;
				const vu = Math.round(l.n * entre(t, l.a, l.a + d));
				const plein = Math.round((vu / m) * cases), total = Math.round((l.n / m) * cases);
				const y = 520 + j * 380, couleur = j % 2 ? '#e7c27a' : OR_VIF;
				return (
					<div key={l.nom} style={{position: 'absolute', left: 90, right: 90, top: y, opacity: entre(t, l.a - 0.2, l.a)}}>
						<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20, marginBottom: 16}}>
							<span style={{fontFamily: SERRE, fontSize: 38, letterSpacing: 4, color: CREME}}>{l.nom}</span>
							<span style={{fontFamily: SERRE, fontWeight: 700, fontSize: 84, color: couleur, lineHeight: 1, whiteSpace: 'nowrap'}}>{vu.toLocaleString('fr-FR')}{l.unite && <span style={{fontSize: 34, letterSpacing: 3}}> {l.unite}</span>}</span>
						</div>
						<div style={{display: 'flex', gap: cases > 30 ? 4 : 8}}>
							{Array.from({length: cases}).map((_, i) => (
								<div key={i} style={{flex: 1, height: 120, background: i < plein ? couleur : i < total ? 'rgba(239,230,210,.08)' : 'transparent', boxShadow: i < plein ? `0 0 12px ${couleur}66` : 'none'}} />
							))}
						</div>
						{l.note && <div style={{fontFamily: SERRE, fontSize: 28, letterSpacing: 4, color: 'rgba(239,230,210,.55)', marginTop: 14, opacity: entre(t, l.a + d - 0.4, l.a + d)}}>{l.note}</div>}
					</div>
				);
			})}
		</AbsoluteFill>
	);
};

/* ---------- une date et ce qu'elle a changé, en lignes cochées ---------- */
export const ListeCoches: React.FC<{grand: string; sous?: string; lignes: [string, number][]; signe?: string}> = ({grand, sous, lignes, signe = '✓'}) => {
	const t = useT();
	const k = ressort(t, 0, 130, 16);
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 40%, #1a1610 0%, ${NUIT} 70%)`}}>
			<div style={{position: 'absolute', left: 60, right: 60, top: 360, textAlign: 'center', opacity: Math.min(1, k * 1.4), transform: `scale(${0.9 + 0.1 * k})`}}>
				<div style={{fontFamily: SERRE, fontWeight: 700, fontSize: grand.length > 6 ? 130 : 200, color: OR_VIF, lineHeight: 1}}>{grand}</div>
				{sous && <div style={{fontFamily: SERRE, fontSize: 34, letterSpacing: 6, color: OR, marginTop: 10}}>{sous}</div>}
			</div>
			{lignes.map(([txt, a], i) => {
				const o = entre(t, a, a + 0.35);
				return (
					<div key={i} style={{position: 'absolute', left: 110, right: 110, top: 800 + i * 170, display: 'flex', gap: 26, alignItems: 'center', opacity: o, transform: `translateX(${(1 - o) * -40}px)`}}>
						<div style={{flex: 'none', width: 64, height: 64, border: `3px solid ${OR_VIF}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: OR_VIF, fontFamily: SERRE, fontSize: 44}}>{signe}</div>
						<div style={{fontFamily: SERRE, fontWeight: 500, fontSize: 48, letterSpacing: 3, color: CREME, lineHeight: 1.1}}>{txt}</div>
					</div>
				);
			})}
		</AbsoluteFill>
	);
};

/* ---------- une citation de presse (ou d'un discours), toujours avec sa source et sa date ---------- */
/** `texte` : les mots exacts, recopiés de la source ; `source` et `date` sont obligatoires (« Le Monde », « 20 mars 2023 »). */
export const Citation: React.FC<{texte: string; qui?: string; source: string; date: string; a?: number}> = ({texte, qui, source, date, a = 0}) => {
	const t = useT();
	const k = ressort(t, a, 120, 16);
	const mots = motsEntiers(texte);
	const vus = Math.round(mots.length * entre(t, a + 0.1, a + 0.1 + mots.length * 0.09));
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 42%, #1c1710 0%, ${NUIT} 70%)`}}>
			<div style={{position: 'absolute', left: 90, top: 340, fontFamily: SERIF, fontSize: 300, lineHeight: 1, color: OR_SOMBRE, opacity: Math.min(1, k * 1.4)}}>«</div>
			<div style={{position: 'absolute', left: 110, right: 110, top: 560, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 700, fontSize: texte.length > 90 ? 54 : 66, lineHeight: 1.3, color: CREME}}>
				{mots.map((m, i) => <span key={i} style={{opacity: i < vus ? 1 : 0.12}}>{m} </span>)}
			</div>
			<div style={{position: 'absolute', left: 110, right: 110, top: 1190, borderTop: `2px solid ${OR}`, paddingTop: 18, opacity: entre(t, a + 0.4, a + 0.8)}}>
				{qui && <div style={{fontFamily: SERRE, fontWeight: 600, fontSize: 40, letterSpacing: 3, color: CREME}}>{qui}</div>}
				<div style={{fontFamily: SERRE, fontSize: 30, letterSpacing: 5, color: OR_VIF, marginTop: 8}}>{source.toUpperCase()} · {date.toUpperCase()}</div>
			</div>
		</AbsoluteFill>
	);
};

/* ---------- la 3D : une salle sombre, un projecteur, de la poussière d'or ---------- */
type Cam = {pos: V3; cible: V3; fov?: number};
const Rig: React.FC<{cam: Cam}> = ({cam}) => {
	const {camera} = useThree();
	useLayoutEffect(() => {
		const c = camera as THREE.PerspectiveCamera;
		c.position.set(...cam.pos); c.fov = cam.fov || 40; c.near = 0.1; c.far = 200;
		c.lookAt(...cam.cible); c.updateProjectionMatrix(); c.updateMatrixWorld();
	});
	return null;
};
const toile = (l: number, h: number, dessin: (g: CanvasRenderingContext2D) => void) => {
	const c = document.createElement('canvas'); c.width = l; c.height = h;
	dessin(c.getContext('2d')!);
	const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
	return tx;
};
const Poussiere: React.FC<{t: number; centre?: V3; large?: number}> = ({t, centre = [0, 0, 0], large = 4}) => {
	const P = useMemo(() => Array.from({length: 90}, (_, i) => ({x: (((i * 37) % 100) / 100 - 0.5) * large, y: ((i * 53) % 100) / 100 * 6, z: (((i * 71) % 100) / 100 - 0.5) * large, v: 0.04 + ((i * 13) % 10) / 120, r: 0.012 + ((i * 7) % 5) / 300})), [large]);
	return <>{P.map((p, i) => (
		<mesh key={i} position={[centre[0] + p.x + Math.sin(t * 0.3 + i) * 0.15, centre[1] + ((p.y + t * p.v) % 6), centre[2] + p.z]}>
			<sphereGeometry args={[p.r, 6, 6]} /><meshBasicMaterial color="#f3d58c" transparent opacity={0.75} />
		</mesh>
	))}</>;
};
/** un faisceau de lumière visible (faux volume : un cône transparent en addition) */
const Faisceau: React.FC<{haut: V3; rayon: number; h: number; force?: number}> = ({haut, rayon, h, force = 0.07}) => (
	<mesh position={[haut[0], haut[1] - h / 2, haut[2]]}>
		<coneGeometry args={[rayon, h, 48, 1, true]} />
		<meshBasicMaterial color="#ffd894" transparent opacity={force} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
	</mesh>
);
const Canevas: React.FC<{cam: Cam; children: React.ReactNode; brume?: [number, number]}> = ({cam, children, brume = [7, 22]}) => (
	<ThreeCanvas width={1080} height={1920} shadows gl={{antialias: true}} dpr={1} camera={{position: cam.pos, fov: cam.fov || 40}}>
		<Rig cam={cam} />
		<color attach="background" args={['#050505']} />
		<fog attach="fog" args={['#050505', brume[0], brume[1]]} />
		<ambientLight intensity={0.12} />
		{children}
	</ThreeCanvas>
);

/**
 * Le livre du texte fondateur (une constitution, un code, un traité), posé sur des marches dans une salle à colonnes.
 * `titre`, `sous`, `grand` (le numéro en grand sur la couverture), `bas` (la date). `cles` : la caméra (images clés), `cible` : ce qu'elle regarde.
 */
export const LivreSalle: React.FC<{titre: string; sous?: string; grand?: string; bas?: string; couverture?: string; cles?: [number, V3][]; cible?: V3}> = ({titre, sous, grand, bas, couverture = '#14213a', cles = [[0, [3.6, 3.2, 4.6]], [4, [2.3, 2.5, 3.2]]], cible = [0, 0.5, 0]}) => {
	const t = useT();
	const tx = useMemo(() => toile(1024, 1400, (g) => {
		g.fillStyle = couverture; g.fillRect(0, 0, 1024, 1400);
		g.strokeStyle = '#d9b25f'; g.lineWidth = 10; g.strokeRect(50, 50, 924, 1300); g.lineWidth = 3; g.strokeRect(80, 80, 864, 1240);
		g.fillStyle = '#e8c878'; g.textAlign = 'center';
		g.font = `600 ${titre.length > 12 ? 72 : 92}px Oswald`; g.fillText(titre.toUpperCase(), 512, 420);
		if (sous) { g.font = '400 44px Oswald'; g.fillText(sous.toUpperCase(), 512, 500); }
		if (bas) { g.font = '400 40px Oswald'; g.fillText(bas.toUpperCase(), 512, 1180); }
		g.beginPath(); g.moveTo(300, 610); g.lineTo(724, 610); g.stroke();
		if (grand) { g.font = `700 ${grand.length > 4 ? 150 : 200}px Oswald`; g.fillText(grand, 512, 870); }
	}), [titre, sous, grand, bas, couverture]);
	const cam: Cam = {pos: kf(t, cles), cible, fov: 38};
	const marbre = '#15120d';
	return (
		<Canevas cam={cam} brume={[6, 20]}>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[60, 60]} /><meshStandardMaterial color="#0b0a08" roughness={0.32} metalness={0.25} /></mesh>
			{[[4.2, 0.22, 3.4], [3.4, 0.44, 2.7], [2.6, 0.66, 2.1]].map(([l, y, p], i) => (
				<group key={i}>
					<mesh position={[0, y - 0.11, 0]} castShadow receiveShadow><boxGeometry args={[l, 0.22, p]} /><meshStandardMaterial color={marbre} roughness={0.4} metalness={0.2} /></mesh>
					<mesh position={[0, y + 0.002, p / 2 + 0.001]}><boxGeometry args={[l, 0.02, 0.02]} /><meshStandardMaterial color="#c9a14f" roughness={0.25} metalness={1} /></mesh>
				</group>
			))}
			<group position={[0, 0.79, 0]} rotation={[0, -0.25, 0]}>
				<mesh castShadow receiveShadow><boxGeometry args={[1.62, 0.26, 2.14]} /><meshStandardMaterial color="#efe4c8" roughness={0.9} /></mesh>
				<mesh position={[0, 0.135, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow><planeGeometry args={[1.7, 2.24]} /><meshStandardMaterial map={tx} roughness={0.5} metalness={0.15} /></mesh>
				<mesh position={[0, 0, -1.1]} castShadow><boxGeometry args={[1.7, 0.3, 0.05]} /><meshStandardMaterial color={couverture} roughness={0.6} /></mesh>
			</group>
			{[-6, -3.6, 3.6, 6].map((x) => (
				<group key={x}>
					<mesh position={[x, 4, -5.5]} castShadow receiveShadow><cylinderGeometry args={[0.45, 0.5, 8, 24]} /><meshStandardMaterial color="#1b1712" roughness={0.55} /></mesh>
					<mesh position={[x, 0.15, -5.5]}><boxGeometry args={[1.3, 0.3, 1.3]} /><meshStandardMaterial color="#1b1712" roughness={0.55} /></mesh>
				</group>
			))}
			<spotLight position={[0.6, 8, 1.2]} angle={0.3} penumbra={0.7} intensity={140} decay={1.6} color="#ffdca0" castShadow shadow-mapSize={[1024, 1024]} />
			<pointLight position={[-4, 3, -4]} intensity={14} color="#d9a24a" distance={14} />
			<pointLight position={[4, 2, 4]} intensity={4} color="#9fb4d8" distance={12} />
			<Faisceau haut={[0.6, 8, 1.2]} rayon={2.4} h={8} />
			<Poussiere t={t} centre={[0.3, 0.6, 0.6]} large={3.2} />
		</Canevas>
	);
};

/** Un couloir sombre, une porte immense qui s'entrouvre à `ouvre` secondes, la lumière qui passe ; une plaque dorée au-dessus. */
export const PorteSalle: React.FC<{plaque: string; ouvre?: number}> = ({plaque, ouvre = 1}) => {
	const t = useT();
	const tx = useMemo(() => toile(1024, 200, (g) => {
		g.fillStyle = '#1a140b'; g.fillRect(0, 0, 1024, 200);
		g.strokeStyle = '#d9b25f'; g.lineWidth = 6; g.strokeRect(10, 10, 1004, 180);
		g.fillStyle = '#f0cf7d'; g.textAlign = 'center'; g.font = `600 ${plaque.length > 18 ? 72 : 96}px Oswald`; g.fillText(plaque.toUpperCase(), 512, 135);
	}), [plaque]);
	const cam: Cam = {pos: kf(t, [[0, [0.9, 1.5, 9]], [5, [0.2, 1.7, 3.2]]]), cible: [0, 2.6, -6], fov: 42};
	const k = prog(t, ouvre, ouvre + 1.6);
	const bois = '#4a3220';
	return (
		<Canevas cam={cam} brume={[5, 24]}>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[30, 40]} /><meshStandardMaterial color="#0c0a08" roughness={0.3} metalness={0.3} /></mesh>
			{[-3.2, 3.2].map((x) => <mesh key={x} position={[x, 3.5, 0]} receiveShadow><boxGeometry args={[0.3, 7, 30]} /><meshStandardMaterial color="#14110d" roughness={0.7} /></mesh>)}
			{[-2, 2, 6].map((z) => [-2.9, 2.9].map((x) => (
				<mesh key={`${x}${z}`} position={[x, 3.3, z]}><boxGeometry args={[0.35, 6.6, 0.5]} /><meshStandardMaterial color="#1e1912" roughness={0.6} /></mesh>
			)))}
			<mesh position={[0, 3.5, -6.2]}><boxGeometry args={[6.4, 7, 0.3]} /><meshStandardMaterial color="#14110d" roughness={0.7} /></mesh>
			<mesh position={[0, 2.6, -6]}><boxGeometry args={[3.2, 5.4, 0.2]} /><meshStandardMaterial color="#b8913f" roughness={0.3} metalness={1} /></mesh>
			<mesh position={[0, 2.5, -6.05]}><planeGeometry args={[2.7, 5]} /><meshBasicMaterial color="#ffd98f" /></mesh>
			<pointLight position={[0, 1.2, -5.2]} intensity={8 + 30 * k} color="#ffcf7a" distance={14} decay={1.5} />
			{[-1, 1].map((s) => (
				<group key={s} position={[s * 1.33, 0, -5.88]} rotation={[0, s * k * 0.42, 0]}>
					<mesh position={[-s * 0.665, 2.5, 0]} castShadow><boxGeometry args={[1.3, 5, 0.14]} /><meshStandardMaterial color={bois} roughness={0.55} /></mesh>
					{[1.3, 3.5].map((y) => <mesh key={y} position={[-s * 0.665, y, 0.08]}><boxGeometry args={[0.95, 1.6, 0.04]} /><meshStandardMaterial color="#5c4129" roughness={0.45} /></mesh>)}
					<mesh position={[-s * 1.12, 2.5, 0.12]}><sphereGeometry args={[0.07, 16, 16]} /><meshStandardMaterial color="#d9b25f" metalness={1} roughness={0.25} /></mesh>
				</group>
			))}
			<mesh position={[0, 5.75, -5.85]}><planeGeometry args={[3.6, 0.7]} /><meshStandardMaterial map={tx} emissiveMap={tx} roughness={0.4} metalness={0.2} emissive="#ffffff" emissiveIntensity={0.9} /></mesh>
			<pointLight position={[0, 4.2, -2.6]} intensity={30} color="#ffd9a0" distance={9} decay={1.4} />
			<pointLight position={[1.6, 2.2, -1]} intensity={8} color="#d9a24a" distance={9} decay={1.4} />
			<Faisceau haut={[0, 7.4, -3.4]} rayon={2.2} h={7.4} force={0.05} />
			<Poussiere t={t} centre={[0, 0, -3]} large={5} />
		</Canevas>
	);
};
