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
// 3.34 : le même noir et or, mais tout y vit : la caméra arrive et avance dans chaque plan, une rosace gravée tourne au fond comme sur un billet,
// la poussière d'or flotte, les titres tombent mot à mot, les nombres frappent, les sièges s'allument un par un. Les visages ne sont jamais touchés.
import React, {useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Easing, Img, continueRender, delayRender, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {entre, media, ressort, useT} from './base';
import {motsEntiers} from '../insecable';
import {Eclat, Particules, Pellicule, Rayons, Reflet, TitreVivant, pose, secousse, useArrivee, useDureePlan, useTempsFilm} from '../vie';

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
const Grain = () => <Pellicule id="grainDec" teinte={[1, 0.9, 0.7]} dose={0.5} force={0.16} rythme={15} frequence={0.85} />;
const Coin: React.FC<{x: number; y: number; sx: number; sy: number; k?: number}> = ({x, y, sx, sy, k = 1}) => (
	<path d={`M ${x} ${y + 46 * sy * k} L ${x} ${y} L ${x + 46 * sx * k} ${y}`} stroke={OR} strokeWidth={3} fill="none" opacity={0.8} />
);
/** la rosace gravée des documents officiels et des billets de banque : dessinée une fois, elle tourne très lentement derrière les plans */
const Rosace: React.FC<{t: number; y?: number; taille?: number; force?: number}> = ({t, y = 800, taille = 1500, force = 0.13}) => (
	<div style={{position: 'absolute', left: 540 - taille / 2, top: y - taille / 2, width: taille, height: taille, opacity: force, transform: `rotate(${(t * 2.2).toFixed(2)}deg)`, willChange: 'transform'}}>
		<svg viewBox="-100 -100 200 200" width="100%" height="100%">
			{Array.from({length: 30}, (_, i) => <ellipse key={i} rx={92} ry={34} fill="none" stroke={OR} strokeWidth={0.22} transform={`rotate(${i * 6})`} />)}
			{Array.from({length: 24}, (_, i) => <ellipse key={'b' + i} rx={46} ry={15} fill="none" stroke={OR_VIF} strokeWidth={0.2} transform={`rotate(${i * 7.5})`} />)}
			{[20, 60, 94].map((q) => <circle key={q} r={q} fill="none" stroke={OR} strokeWidth={0.3} />)}
		</svg>
	</div>
);
/** le fond des plans dessinés : la salle noire, sa lueur, la rosace et deux faisceaux qui balaient lentement */
const Salle: React.FC<{y?: number; lueur?: string; force?: number}> = ({y = 860, lueur = '#241d10', force = 0.13}) => {
	const t = useTempsFilm();
	return <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% ${(y / 19.2).toFixed(1)}%, ${lueur} 0%, ${NUIT} 68%)`, overflow: 'hidden'}}>
		<Rosace t={t} y={y} force={force} />
		{[-1, 1].map((c) => <div key={c} style={{position: 'absolute', left: 540 - 170, top: -260, width: 340, height: 2100, transformOrigin: '50% 0', transform: `translateX(${c * 330}px) rotate(${(c * 13 + Math.sin(t * 0.32 + c) * 7).toFixed(2)}deg)`, background: 'linear-gradient(180deg, rgba(243,213,140,.15), rgba(243,213,140,.03) 62%, transparent)', clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)'}} />)}
	</AbsoluteFill>;
};
/** l'or qui prend la lumière : un reflet traverse le nombre ou le mot (le texte reste un vrai texte) */
const orVivant = (t: number, a = 0): React.CSSProperties => ({backgroundImage: `linear-gradient(104deg, ${OR_VIF} 40%, #fffdf4 50%, ${OR_VIF} 60%)`, backgroundSize: '320% 100%', backgroundPosition: `${(130 - 160 * clamp((t - a) / 1.3)).toFixed(1)}% 0`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'});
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
	const t = useT(), pret = usePret(), film = useTempsFilm(), d = useDureePlan(), {k, sens, premier, f} = useArrivee(0.6);
	if (!pret) return <AbsoluteFill style={{background: NUIT}} />;
	const e = 1 - k, avance = 0.035 * Math.min(1, t / Math.max(2.5, d));
	return (
		<AbsoluteFill style={{background: NUIT, overflow: 'hidden'}}>
			<AbsoluteFill style={{transform: `translate(${(sens * 70 * e).toFixed(1)}px, ${(26 * e).toFixed(1)}px) scale(${(1 + avance + 0.13 * e).toFixed(4)}) rotate(${(sens * 1.3 * e).toFixed(3)}deg)`}}>{children}</AbsoluteFill>
			<Particules type="poussiere" t={film} nombre={26} couleur={OR_VIF} force={0.8} />
			{!premier && f < 0.42 && <div style={{position: 'absolute', left: -300, top: -200, width: 900, height: 2400, transform: `translateX(${(sens > 0 ? -400 + 1900 * (f / 0.42) : 1300 - 1900 * (f / 0.42)).toFixed(0)}px) rotate(${sens * 12}deg)`, background: 'linear-gradient(90deg, transparent, rgba(255,226,160,.34) 45%, rgba(255,246,222,.55) 50%, rgba(255,226,160,.34) 55%, transparent)', opacity: 1 - f / 0.42}} />}
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 46%, transparent 52%, rgba(0,0,0,.72) 100%)'}} />
			<Grain />
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<Coin x={40} y={150} sx={1} sy={1} k={0.35 + 0.65 * k} /><Coin x={1040} y={150} sx={-1} sy={1} k={0.35 + 0.65 * k} />
				<Coin x={40} y={1660} sx={1} sy={-1} k={0.35 + 0.65 * k} /><Coin x={1040} y={1660} sx={-1} sy={-1} k={0.35 + 0.65 * k} />
			</svg>
			<div style={{position: 'absolute', left: 70, right: tag ? 330 : 70, top: 172, fontFamily: SERRE, fontWeight: 500, fontSize: 30, letterSpacing: 6, color: OR, whiteSpace: 'nowrap', overflow: 'hidden'}}>
				DÉCRYPTAGE <span style={{color: OR_SOMBRE}}>//</span> <span style={{color: CREME}}>{sujet}</span>
			</div>
			{tag && <div style={{position: 'absolute', right: 70, top: 166, fontFamily: SERRE, fontWeight: 500, fontSize: 26, letterSpacing: 5, color: NUIT, background: OR, padding: '6px 16px 7px', whiteSpace: 'nowrap', clipPath: `inset(0 0 0 ${(100 * (1 - pose(premier ? 1 : f / 0.4))).toFixed(1)}%)`}}>{tag}</div>}
			<div style={{position: 'absolute', left: 70, right: 70, top: 1548, display: 'flex', gap: 8}}>
				{chapitres.map((c, i) => (
					<div key={c} style={{flex: 1, minWidth: 0}}>
						<div style={{height: 5, background: i < chapitre ? OR_SOMBRE : i === chapitre ? `linear-gradient(90deg, ${OR_VIF} 35%, #fffdf2 50%, ${OR_VIF} 65%) ${(130 - ((film * 55) % 230)).toFixed(0)}% 0 / 300% 100%` : 'rgba(217,178,95,.22)', boxShadow: i === chapitre ? `0 0 14px ${OR}` : 'none'}} />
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
	const k = entre(t, a, a + 0.35) * (1 - entre(t, b, b + 0.25)), u = t - a, trait = 100 * pose(u / 0.5);
	if (k <= 0) return null;
	return (
		<div style={{position: 'absolute', left: 60, right: 60, top: y, textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * 18}px)`}}>
			<div style={{display: 'inline-block', position: 'relative', overflow: 'hidden', fontFamily: SERRE, fontWeight: 600, fontSize: taille, letterSpacing: 3, lineHeight: 1.05, color: CREME, textShadow: '0 4px 30px rgba(0,0,0,.9)', padding: '15px 26px 17px', background: 'rgba(6,6,7,.55)'}}>
				{['top', 'bottom'].map((c) => <div key={c} style={{position: 'absolute', [c]: 0, left: `${(50 - trait / 2).toFixed(1)}%`, width: `${trait.toFixed(1)}%`, height: 3, background: OR}} />)}
				<TitreVivant texte={texte} t={u} couleur={CREME} vive={OR_VIF} trait={false} />
				<Reflet t={u - 0.45} duree={0.9} force={0.3} />
			</div>
			{sous && <div style={{fontFamily: SERRE, fontSize: 30, letterSpacing: 5, color: OR_VIF, marginTop: 14, textShadow: '0 2px 16px rgba(0,0,0,.9)', opacity: clamp((u - 0.3) / 0.3), transform: `translateY(${(14 * (1 - pose((u - 0.3) / 0.4))).toFixed(1)}px)`}}>{sous}</div>}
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
	// la caméra plonge vers le lieu (sauf à la toute première image de la vidéo : on y est déjà), puis tourne autour
	const film = useTempsFilm(), plonge = film - t < 0.05 ? 0 : 1 - pose(t / 0.95), autour = Math.sin(t * 0.55) * 1.6;
	const zoom = 2.35 + 0.55 * k - 0.75 * plonge, rot = -6 + 9 * k - 12 * plonge + autour, pente = 32 + 10 * k - 16 * plonge;
	const monte = (0.25 + 0.75 * entre(t, 0, 1.2)) * (1 + 0.05 * Math.sin(t * 2.2));
	const lx = contour.map((p) => p[0]), ly = contour.map((p) => p[1]), cx = (Math.min(...lx) + Math.max(...lx)) / 2, cy = (Math.min(...ly) + Math.max(...ly)) / 2, rayon = Math.hypot(Math.max(...lx) - cx, Math.max(...ly) - cy);
	const etages = 14, demi = taille / 2;
	const pts = contour.map((p) => p.join(',')).join(' ');
	const o = entre(t, 0.3, 0.7);
	return (
		<AbsoluteFill style={{background: NUIT, perspective: 1300, overflow: 'hidden'}}>
			<div style={{position: 'absolute', left: 540 - demi, top: 1000 - demi, width: taille, height: taille, transformOrigin: `${centre[0]}px ${centre[1]}px`,
				transform: `translate(${demi - centre[0]}px, ${demi - centre[1]}px) rotateX(${pente}deg) rotateZ(${rot}deg) scale(${zoom})`, transformStyle: 'preserve-3d'}}>
				<Img src={media(image)} style={{position: 'absolute', left: 0, top: 0, width: taille, height: taille, filter: 'saturate(.35) brightness(.62) contrast(1.15) sepia(.35)'}} />
				{/* des ondes dorées partent du lieu, au sol */}
				<svg width={taille} height={taille} style={{position: 'absolute', left: 0, top: 0}}>{[0, 1].map((o2) => { const u = (t / 3.1 + o2 / 2) % 1; return <circle key={o2} cx={cx} cy={cy} r={rayon * (0.9 + 1.5 * u)} fill="none" stroke={OR_VIF} strokeWidth={5 * (1 - u) + 1} opacity={0.5 * (1 - u) * Math.min(1, u * 5)} />; })}</svg>
				{Array.from({length: etages}).map((_, i) => (
					<svg key={i} width={taille} height={taille} style={{position: 'absolute', left: 0, top: 0, transform: `translateZ(${i * 7 * monte}px)`}}>
						<polygon points={pts} fill={i === etages - 1 ? 'rgba(217,178,95,.16)' : 'none'} stroke={i === 0 || i === etages - 1 ? OR_VIF : OR}
							strokeWidth={i === 0 || i === etages - 1 ? 5 : 2} strokeOpacity={i === 0 || i === etages - 1 ? 1 : 0.35} />
						{/* une lumière court le long du contour, en haut */}
						{i === etages - 1 && <polygon points={pts} pathLength={100} fill="none" stroke="#fffdf2" strokeWidth={8} strokeLinecap="round" strokeDasharray="9 91" strokeDashoffset={(-t * 26).toFixed(1)} />}
					</svg>
				))}
			</div>
			{/* la brume au loin : le bord de l'image ne se voit jamais */}
			<div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 620, background: `linear-gradient(180deg, ${NUIT} 0%, rgba(6,6,7,.82) 30%, rgba(6,6,7,0) 100%)`}} />
			<div style={{position: 'absolute', left: 110, right: 110, top: 1180, opacity: o, transform: `translateY(${(1 - o) * 20}px)`}}>
				<div style={{fontFamily: SERRE, fontWeight: 600, fontSize: 50, letterSpacing: 4, color: CREME, lineHeight: 1, textShadow: '0 3px 20px #000'}}><TitreVivant texte={nom} t={t - 0.3} couleur={CREME} vive={OR_VIF} trait={false} /></div>
				{sous && <div style={{fontFamily: SERRE, fontWeight: 400, fontSize: 28, letterSpacing: 5, color: OR_VIF, marginTop: 10, textShadow: '0 3px 20px #000'}}>{sous}</div>}
			</div>
		</AbsoluteFill>
	);
};

/* ---------- le grand numéro (« 49.3 », « ARTICLE 16 ») ---------- */
export const GrandNumero: React.FC<{texte: string; sous?: string; sous2?: string; a?: number; taille?: number}> = ({texte, sous, sous2, a = 0.6, taille}) => {
	const t = useT();
	const u = t / 0.26, tombe = u < 1 ? 1 - Math.pow(u, 2.4) : 0, lueur = 0.5 + 0.5 * Math.sin(t * 3), dt = t - 0.26;
	const tt = taille || Math.min(330, Math.floor(1700 / Math.max(3, texte.length)));
	const mot: React.CSSProperties = {fontFamily: SERRE, fontWeight: 700, fontSize: tt, letterSpacing: 6, lineHeight: 1, whiteSpace: 'nowrap'};
	return (
		<AbsoluteFill>
			<Salle y={800} force={0.2} />
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 0.18}}>
				{Array.from({length: 24}).map((_, i) => <line key={i} x1={0} x2={1080} y1={i * 80 + ((t * 40) % 80)} y2={i * 80 + ((t * 40) % 80)} stroke={OR} strokeWidth={1} />)}
			</svg>
			<Rayons t={t} x={540} y={840} r={900} couleur={OR} force={0.5 * clamp(dt / 0.3)} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', transform: secousse(dt, 1.2)}}>
				{/* le même numéro, gravé en grand derrière, qui glisse moins vite */}
				{[1.75, 1.36].map((z, i) => <div key={z} aria-hidden style={{...mot, position: 'absolute', left: '50%', top: '50%', color: 'transparent', WebkitTextStroke: `${i ? 2 : 1.5}px ${OR}`, opacity: (i ? 0.26 : 0.14) * clamp(dt / 0.4), transform: `translate(calc(-50% + ${((i ? 26 : 60) * Math.sin(t * 0.5)).toFixed(1)}px), calc(-50% - 80px)) scale(${(z * (1 + 0.02 * t)).toFixed(3)})`}}>{texte}</div>)}
				<div style={{...mot, ...orVivant(t, 0.45), transform: `translateY(-80px) scale(${(1 + 1.5 * tombe + (dt > 0 ? 0.05 * Math.exp(-dt / 0.12) * Math.cos(dt * 30) : 0)).toFixed(4)})`, opacity: clamp(u * 2.2), filter: `drop-shadow(0 0 ${(22 + 16 * lueur).toFixed(0)}px rgba(217,178,95,.45))`}}>{texte}</div>
			</AbsoluteFill>
			<Eclat t={dt} x={540} y={880} taille={1.15} couleurs={[OR_VIF, OR, CREME]} confettis={false} />
			{(sous || sous2) && (
				<div style={{position: 'absolute', top: 1110, left: 60, right: 60, textAlign: 'center', opacity: entre(t, a, a + 0.35)}}>
					{sous && <div style={{fontFamily: SERRE, fontSize: 52, letterSpacing: 8, color: CREME}}><TitreVivant texte={sous} t={t - a} couleur={CREME} vive={OR_VIF} trait={false} /></div>}
					{sous2 && <div style={{fontFamily: SERRE, fontSize: 28, letterSpacing: 6, color: OR, marginTop: 14, opacity: clamp((t - a - 0.35) / 0.3)}}>{sous2}</div>}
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
	const z = 1 + 0.045 * entre(t, 0, 6), ecrit = pose(t / 1.05), penche = 1 - pose(t / 2.6);
	const dtT = tampon ? t - tampon.a - 0.13 : -9, kt = tampon ? clamp((t - tampon.a) / 0.13) : 0;
	// la lampe de lecture descend avec la voix : elle éclaire le passage surligné du moment
	const surlignes = morceaux.map((m, i) => ({i, a: m[1]})).filter((m) => m.a !== undefined && t >= (m.a as number)), ou = surlignes.length ? surlignes[surlignes.length - 1].i / Math.max(1, morceaux.length - 1) : 0, depuis = surlignes.length ? t - (surlignes[surlignes.length - 1].a as number) : 0;
	const lampe = 560 + 480 * (surlignes.length > 1 ? (surlignes[surlignes.length - 2].i / Math.max(1, morceaux.length - 1)) * (1 - pose(depuis / 0.8)) + ou * pose(depuis / 0.8) : ou * pose(depuis / 0.8));
	return (
		<AbsoluteFill style={{perspective: 1500}}>
			<Salle y={760} lueur="#1f1a11" force={0.09} />
			<div style={{position: 'absolute', left: -160, top: lampe - 420, width: 1400, height: 840, background: 'radial-gradient(closest-side, rgba(255,226,160,.14), transparent)'}} />
			<div style={{position: 'absolute', left: 80, right: 80, top: 300, opacity: Math.min(1, k * 1.4), transform: `${secousse(dtT, 0.8)} translateY(${(1 - k) * 60}px) rotateX(${(11 * penche).toFixed(2)}deg) rotateY(${(-7 * penche).toFixed(2)}deg) scale(${z})`, transformOrigin: '50% 60%', WebkitMaskImage: ecrit < 1 ? `linear-gradient(180deg, #000 ${(ecrit * 118 - 18).toFixed(1)}%, transparent ${(ecrit * 118).toFixed(1)}%)` : undefined} as React.CSSProperties}>
				<div style={{display: 'flex', alignItems: 'baseline', gap: 22, borderBottom: `2px solid ${OR_SOMBRE}`, paddingBottom: 18}}>
					<div style={{fontFamily: SERRE, fontWeight: 700, fontSize: 132, color: OR_VIF, lineHeight: 0.9}}>{numero}</div>
					<div style={{fontFamily: SERRE, fontWeight: 400, fontSize: 40, letterSpacing: 6, color: CREME}}>{titre}</div>
				</div>
				<div style={{fontFamily: SERIF, fontSize: taille, lineHeight: 1.42, color: 'rgba(239,230,210,.62)', marginTop: 30}}>
					{morceaux.map(([txt, a], i) => {
						if (a === undefined) return <span key={i}>{txt}</span>;
						const s = entre(t, a, a + 0.7);
						const vif = t > a ? Math.exp(-(t - a - 0.4) * (t - a - 0.4) / 0.18) : 0;
						return (
							<span key={i} style={{color: s > 0.5 ? NUIT : CREME, fontWeight: 700, boxShadow: vif > 0.03 ? `0 0 ${(34 * vif).toFixed(0)}px rgba(243,213,140,${(0.7 * vif).toFixed(2)})` : 'none', background: `linear-gradient(90deg, ${OR_VIF} ${s * 100}%, transparent ${s * 100}%)`, padding: '0 6px', borderRadius: 3,
								boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>{txt}</span>
						);
					})}
				</div>
			</div>
			{tampon && <Eclat t={dtT} x={540} y={880} taille={1.05} couleurs={[OR_VIF, OR, CREME]} confettis={false} />}
			{tampon && kt > 0 && (
				<div style={{position: 'absolute', left: 540, top: 880, transform: `translate(-50%, -50%) rotate(${(-6 - 9 * (1 - kt)).toFixed(2)}deg) scale(${(2.7 - 1.7 * kt * kt + (dtT > 0 ? 0.045 * Math.exp(-dtT / 0.1) * Math.cos(dtT * 34) : 0)).toFixed(4)})`, opacity: Math.min(1, kt * 2), border: `8px double ${OR_VIF}`, color: OR_VIF,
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
	const kc = compte ? entre(t, compte.a, compte.a + 0.3) : 0;
	const kv = verdict ? entre(t, verdict.a, verdict.a + 0.3) : 0;
	const moitie = ligneMilieu ? entre(t, 0, 0.6) : 0;
	// le rang de chaque siège dans l'ordre d'allumage : les derniers allumés sont plus gros et plus blancs, puis se calment
	const rang = useMemo(() => { const R = new Map<number, number>(); (ordre === 'balayage' ? S.balayage : S.melange).forEach((x, q) => R.set(x, q)); return R; }, [S, ordre]);
	const calme = Math.exp(-Math.max(0, t - remplir[1]) / 0.25), dtV = verdict ? t - verdict.a - 0.16 : -9, bat = n && n < allumes ? 0.5 + 0.5 * Math.sin(t * 40) : Math.exp(-Math.max(0, t - remplir[1]) / 0.16);
	return (
		<AbsoluteFill style={{perspective: 1700}}>
			<Salle y={900} lueur="#1d180f" force={0.08} />
			<div style={{position: 'absolute', left: -100, top: 480, width: 1280, height: 1000, background: 'radial-gradient(closest-side, rgba(243,213,140,.24), transparent)', opacity: 0.15 + 0.85 * (n / total)}} />
			{haut && <div style={{position: 'absolute', left: 60, right: 60, top: 290, textAlign: 'center', fontFamily: SERRE, fontSize: 34, letterSpacing: 6, color: OR}}>{haut}</div>}
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, transformOrigin: '540px 1000px', transform: `rotateX(${(34 * (1 - pose(t / 1.5)) + 3 * Math.sin(t * 0.6)).toFixed(2)}deg) scale(${(0.9 + 0.1 * pose(t / 1.2)).toFixed(4)})`}}>
				<g transform="translate(540 1000) scale(.92) translate(-540 -1000)">
					{[232, 612].map((q) => <path key={q} d={`M${540 - q},1012 A${q},${q} 0 0 1 ${540 + q},1012`} fill="none" stroke={OR_SOMBRE} strokeWidth={2} opacity={0.7} />)}
					<path d="M492,1012 L502,962 L578,962 L588,1012 Z" fill="#2a2215" stroke={OR_SOMBRE} strokeWidth={2} />
					{S.L.map((s, i) => { const q = rang.get(i) || 0, allume = q < n, neuf = allume ? Math.max(0, 1 - (n - q) / 30) * calme : 0; return <circle key={i} cx={s.x} cy={s.y} r={S.r * (1 + 0.75 * neuf)} fill={neuf > 0.35 ? '#fffdf0' : allume ? OR_VIF : 'rgba(239,230,210,.13)'} />; })}
				</g>
				{moitie > 0 && <line x1={540} y1={1010} x2={540} y2={1010 - 620 * moitie} stroke={CREME} strokeWidth={4} strokeDasharray="14 10" />}
			</svg>
			{titre && !compte && (
				<div style={{position: 'absolute', left: 60, right: 60, top: 1060, textAlign: 'center', opacity: entre(t, 0.8, 1.2)}}>
					<div style={{fontFamily: SERRE, fontWeight: 600, fontSize: 70, letterSpacing: 4, color: CREME}}><TitreVivant texte={titre} t={t - 0.8} couleur={CREME} vive={OR_VIF} trait={false} /></div>
					{sous && <div style={{fontFamily: SERRE, fontSize: 32, letterSpacing: 5, color: OR_VIF, marginTop: 10}}>{sous}</div>}
				</div>
			)}
			{compte && (
				<div style={{position: 'absolute', left: 0, right: 0, top: 990, textAlign: 'center'}}>
					<span style={{display: 'inline-block', fontFamily: SERRE, fontWeight: 700, fontSize: 190, color: OR_VIF, lineHeight: 1, transform: `scale(${(1 + 0.05 * bat).toFixed(4)})`, transformOrigin: '50% 80%'}}>{n}</span>
					<span style={{fontFamily: SERRE, fontWeight: 400 + 300 * kc, fontSize: 80 + 30 * kc, color: kc > 0.5 ? CREME : 'rgba(239,230,210,.5)'}}> / {compte.sur}</span>
					{compte.legende && <div style={{fontFamily: SERRE, fontSize: 32, letterSpacing: 6, color: OR_VIF, opacity: kc, marginTop: 6, padding: '0 60px'}}>{compte.legende}</div>}
				</div>
			)}
			{verdict && (
				<div style={{position: 'absolute', left: 0, right: 0, top: 1270, textAlign: 'center', opacity: Math.min(1, kv * 2), transform: `${secousse(dtV, 0.7)} scale(${(2 - pose((t - verdict.a) / 0.3)).toFixed(4)})`}}>
					<span style={{boxShadow: `0 0 ${(60 * Math.exp(-Math.max(0, dtV) / 0.5)).toFixed(0)}px rgba(243,213,140,.55)`, fontFamily: SERRE, fontWeight: 600, fontSize: 58, letterSpacing: 5, color: NUIT, background: OR_VIF, padding: '8px 28px 10px'}}>{verdict.texte}</span>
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
	const k = ressort(t, 0, 140, 17), z = 1.04 + 0.06 * entre(t, 0, 6), tourne = 1 - pose(t / 0.9);
	return (
		<AbsoluteFill style={{perspective: 1500}}>
			<Salle y={660} lueur="#231d12" force={0.17} />
			<Rayons t={t} x={540} y={660} r={980} couleur={OR} force={0.42 * clamp(t / 0.6)} />
			<div style={{position: 'absolute', left: 150, top: 270, width: 780, height: 780, border: `3px solid ${OR}`, padding: 14, opacity: Math.min(1, k * 1.5), transform: `translateY(${(5 * Math.sin(t * 1.1)).toFixed(1)}px) rotateY(${(-24 * tourne + 2.4 * Math.sin(t * 0.7)).toFixed(2)}deg) rotateX(${(8 * tourne).toFixed(2)}deg) scale(${(0.94 + 0.06 * k).toFixed(4)})`,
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
					{/* une lumière fait le tour du cadre (jamais sur la photo) */}
					<rect x={1} y={1} width={778} height={778} pathLength={100} fill="none" stroke="#fffdf2" strokeWidth={4} strokeDasharray="7 93" strokeDashoffset={(-t * 24).toFixed(1)} />
				</svg>
			</div>
			<div style={{position: 'absolute', left: 150, right: 150, top: 1085, opacity: entre(t, 0.3, 0.7)}}>
				<div style={{fontFamily: SERRE, fontWeight: 600, fontSize: 62, letterSpacing: 3, color: CREME, lineHeight: 1}}><TitreVivant texte={nom} t={t - 0.3} couleur={CREME} vive={CREME} trait={false} /></div>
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
	const v = vers === undefined ? de : Math.round(de + (vers - de) * entre(t, quand[0], quand[1])), dt = t - (vers === undefined ? 0.24 : quand[1] - 0.12);
	const k = ressort(t, 0, 140, 16), barre = clamp((t - quand[1]) / 0.35);
	const taille = String(v).length > 3 ? 260 : 380, frappe = dt > 0 ? 0.12 * Math.exp(-dt / 0.16) * Math.cos(dt * 22) : 0;
	return (
		<AbsoluteFill>
			<Salle y={760} lueur="#2a2113" force={0.2} />
			<Rayons t={t} x={540} y={760} r={940} couleur={OR} force={0.5 * clamp(t / 0.5)} />
			{haut && <div style={{position: 'absolute', left: 60, right: 60, top: 400, textAlign: 'center', fontFamily: SERRE, fontSize: 36, letterSpacing: 7, color: OR}}><TitreVivant texte={haut} t={t - 0.1} couleur={OR} vive={OR_VIF} trait={false} /></div>}
			<Eclat t={dt} x={540} y={760} taille={1.25} couleurs={[OR_VIF, OR, CREME]} confettis={false} />
			<div style={{position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', transform: `${secousse(dt, 0.9)} scale(${(0.85 + 0.15 * k + frappe).toFixed(4)})`}}>
				<span style={{fontFamily: SERRE, fontWeight: 700, fontSize: taille, lineHeight: 1, ...orVivant(t, Math.max(0.3, dt > 0 ? t - dt : 0.3)), filter: 'drop-shadow(0 0 26px rgba(217,178,95,.4))'}}>{v.toLocaleString('fr-FR')}</span>
				{unite && <span style={{fontFamily: SERRE, fontSize: 90, color: CREME}}> {unite}</span>}
			</div>
			{legende && (
				<div style={{position: 'absolute', left: 60, right: 60, top: 1040, textAlign: 'center', fontFamily: SERRE, fontSize: 44, letterSpacing: 6, color: CREME, opacity: entre(t, 0.4, 0.8), transform: `translateY(${(24 * (1 - pose((t - 0.4) / 0.5))).toFixed(1)}px)`}}>
					{legende}{vers !== undefined && <> · <span style={{position: 'relative', color: `rgba(239,230,210,${(1 - 0.55 * barre).toFixed(2)})`}}>{de.toLocaleString('fr-FR')}<span style={{position: 'absolute', left: -4, top: '54%', height: 5, width: `calc(${(100 * pose(barre)).toFixed(0)}% + ${barre > 0 ? 4 : 0}px)`, background: OR_VIF}} /></span> → <span style={{color: OR_VIF, opacity: vers === undefined ? 1 : clamp((t - quand[0]) / 0.3)}}>{vers.toLocaleString('fr-FR')}</span></>}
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
		<AbsoluteFill>
			<Salle y={820} lueur="#1f1a10" force={0.12} />
			<div style={{position: 'absolute', left: 60, right: 60, top: 330, textAlign: 'center', fontFamily: SERRE, fontSize: 36, letterSpacing: 7, color: OR}}><TitreVivant texte={titre} t={t} couleur={OR} vive={OR_VIF} trait={false} /></div>
			{lignes.map((l, j) => {
				const d = l.duree ?? 1.5;
				const vu = Math.round(l.n * entre(t, l.a, l.a + d)), roule = t > l.a && t < l.a + d, dt = t - l.a - d, saut = roule ? 0.04 + 0.04 * Math.sin(t * 46) : dt > 0 ? 0.13 * Math.exp(-dt / 0.14) * Math.cos(dt * 24) : 0;
				const plein = Math.round((vu / m) * cases), total = Math.round((l.n / m) * cases);
				const y = 520 + j * 380, couleur = j % 2 ? '#e7c27a' : OR_VIF;
				return (
					<div key={l.nom} style={{position: 'absolute', left: 90, right: 90, top: y, opacity: entre(t, l.a - 0.2, l.a)}}>
						<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20, marginBottom: 16}}>
							<span style={{fontFamily: SERRE, fontSize: 38, letterSpacing: 4, color: CREME}}>{l.nom}</span>
							<span style={{display: 'inline-block', fontFamily: SERRE, fontWeight: 700, fontSize: 84, color: couleur, lineHeight: 1, whiteSpace: 'nowrap', transformOrigin: '100% 80%', transform: `scale(${(1 + saut).toFixed(4)})`, textShadow: `0 0 ${(18 + 180 * Math.abs(saut)).toFixed(0)}px rgba(243,213,140,.45)`}}>{vu.toLocaleString('fr-FR')}{l.unite && <span style={{fontSize: 34, letterSpacing: 3}}> {l.unite}</span>}</span>
						</div>
						<div style={{display: 'flex', gap: cases > 30 ? 4 : 8, position: 'relative'}}>
							{Array.from({length: cases}).map((_, i) => {
								// la case qui vient de se remplir dépasse, toute blanche, puis se range ; une fois la ligne finie, une vague de lumière la parcourt
								const neuve = i < plein && roule ? Math.max(0, 1 - (plein - 1 - i) / 4) : 0, onde = dt > 0 ? Math.max(0, 1 - Math.abs(i - (dt * 34 - 3)) / 3) : 0, v = Math.max(neuve, 0.75 * onde);
								return <div key={i} style={{flex: 1, height: 120, transform: v ? `scaleY(${(1 + 0.2 * v).toFixed(3)})` : undefined, background: i < plein ? (v > 0.05 ? `color-mix(in srgb, #fffdf2 ${Math.round(90 * v)}%, ${couleur})` : couleur) : i < total ? 'rgba(239,230,210,.08)' : 'transparent', boxShadow: i < plein ? `0 0 ${12 + 26 * v}px ${couleur}66` : 'none'}} />;
							})}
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
		<AbsoluteFill>
			<Salle y={520} lueur="#251e12" force={0.17} />
			<Rayons t={t} x={540} y={470} r={760} couleur={OR} force={0.42 * clamp(t / 0.5)} />
			<div style={{position: 'absolute', left: 60, right: 60, top: 360, textAlign: 'center', opacity: clamp(t / 0.12), transform: `${secousse(t - 0.24, 0.8)} scale(${(2 - pose(t / 0.34)).toFixed(4)})`}}>
				<div style={{fontFamily: SERRE, fontWeight: 700, fontSize: grand.length > 6 ? 130 : 200, lineHeight: 1, ...orVivant(t, 0.4), filter: 'drop-shadow(0 0 22px rgba(217,178,95,.4))'}}>{grand}</div>
				{sous && <div style={{fontFamily: SERRE, fontSize: 34, letterSpacing: 6, color: OR, marginTop: 10}}>{sous}</div>}
			</div>
			{lignes.map(([txt, a], i) => {
				const o = entre(t, a, a + 0.35), coche = pose((t - a - 0.18) / 0.35), dt = t - a - 0.3;
				return (
					<div key={i} style={{position: 'absolute', left: 110, right: 110, top: 800 + i * 170, display: 'flex', gap: 26, alignItems: 'center', opacity: o, transform: `translateX(${((1 - pose((t - a) / 0.5)) * -90).toFixed(1)}px)`}}>
						<div style={{position: 'relative', flex: 'none', width: 64, height: 64, border: `3px solid ${OR_VIF}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: OR_VIF, fontFamily: SERRE, fontSize: 44, transform: `scale(${(1 + (dt > 0 ? 0.25 * Math.exp(-dt / 0.12) : 0)).toFixed(3)})`, boxShadow: `0 0 ${(12 + 40 * (dt > 0 ? Math.exp(-dt / 0.3) : 0)).toFixed(0)}px rgba(243,213,140,.5)`}}>
							{signe === '✓' ? <svg viewBox="0 0 64 64" width={64} height={64} style={{position: 'absolute', left: -3, top: -3}}><path d="M15,34 L28,47 L51,18" pathLength={100} fill="none" stroke={OR_VIF} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${(100 * coche).toFixed(0)} 200`} /></svg> : signe}
						</div>
						<div style={{fontFamily: SERRE, fontWeight: 500, fontSize: 48, letterSpacing: 3, color: CREME, lineHeight: 1.1}}><TitreVivant texte={txt} t={t - a - 0.1} couleur={CREME} vive={OR_VIF} trait={false} style={{display: 'block', textAlign: 'left'}} /></div>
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
		<AbsoluteFill>
			<Salle y={760} lueur="#211b12" force={0.12} />
			<div style={{position: 'absolute', left: 90, top: 340, fontFamily: SERIF, fontSize: 300, lineHeight: 1, color: OR_SOMBRE, opacity: Math.min(1, k * 1.4), transform: `translate(${(-60 * (1 - k)).toFixed(1)}px, ${(8 * Math.sin(t * 0.9)).toFixed(1)}px) rotate(${(-8 * (1 - k)).toFixed(2)}deg)`}}>«</div>
			<div style={{position: 'absolute', left: 76, top: 566, width: 5, height: `${(560 * pose((t - a) / 1.2)).toFixed(0)}px`, background: `linear-gradient(180deg, ${OR_VIF}, transparent)`}} />
			<div style={{position: 'absolute', left: 110, right: 110, top: 560, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 700, fontSize: texte.length > 90 ? 54 : 66, lineHeight: 1.3, color: CREME}}>
				{mots.map((m, i) => { const neuf = i < vus ? Math.max(0, 1 - (vus - 1 - i) / 3) * (vus < mots.length ? 1 : 0) : 0; return <span key={i} style={{opacity: i < vus ? 1 : 0.12, color: neuf > 0.05 ? `color-mix(in srgb, ${OR_VIF} ${Math.round(100 * neuf)}%, ${CREME})` : undefined, textShadow: neuf > 0.05 ? `0 0 ${(30 * neuf).toFixed(0)}px rgba(243,213,140,.6)` : undefined}}>{m} </span>; })}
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
const Rig: React.FC<{cam: Cam; t: number}> = ({cam, t}) => {
	const {camera} = useThree();
	useLayoutEffect(() => {
		const c = camera as THREE.PerspectiveCamera;
		c.position.set(cam.pos[0] + Math.sin(t * 0.7) * 0.05, cam.pos[1] + Math.sin(t * 0.93 + 1) * 0.045, cam.pos[2]); c.fov = cam.fov || 40; c.near = 0.1; c.far = 200;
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
const Canevas: React.FC<{cam: Cam; children: React.ReactNode; brume?: [number, number]}> = ({cam, children, brume = [7, 22]}) => { const t = useT(); return (
	<ThreeCanvas width={1080} height={1920} shadows gl={{antialias: true}} dpr={1} camera={{position: cam.pos, fov: cam.fov || 40}}>
		<Rig cam={cam} t={t} />
		<color attach="background" args={['#050505']} />
		<fog attach="fog" args={['#050505', brume[0], brume[1]]} />
		<ambientLight intensity={0.12} />
		{children}
	</ThreeCanvas>
); };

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
			<spotLight position={[0.6 + Math.sin(t * 0.8) * 0.9, 8, 1.2 + Math.cos(t * 0.6) * 0.5]} angle={0.3} penumbra={0.7} intensity={150} decay={1.6} color="#ffdca0" castShadow shadow-mapSize={[1024, 1024]} />
			{/* une lumière rase la couverture : l'or des lettres s'allume l'une après l'autre */}
			<pointLight position={[-1.6 + ((t * 0.9) % 4.2), 1.35, 1.1]} intensity={3.2} color="#ffe2a6" distance={2.6} decay={1.6} />
			<pointLight position={[-4, 3, -4]} intensity={14} color="#d9a24a" distance={14} />
			<pointLight position={[4, 2, 4]} intensity={4} color="#9fb4d8" distance={12} />
			<Faisceau haut={[0.6 + Math.sin(t * 0.8) * 0.35, 8, 1.2]} rayon={2.4} h={8} force={0.085} />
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
			{/* la porte s'ouvre : des lames de lumière entrent dans le couloir */}
			{k > 0 && [-1, 0, 1].map((q) => <mesh key={q} position={[q * 0.5, 2.3, -3.4]} rotation={[0, q * 0.34 + Math.sin(t * 0.7 + q) * 0.03, 0]}><planeGeometry args={[0.55 + 0.25 * k, 4.6]} /><meshBasicMaterial color="#ffd894" transparent opacity={0.055 * k} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
			<Poussiere t={t} centre={[0, 0, -3]} large={5} />
		</Canevas>
	);
};
