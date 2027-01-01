// Le film : assemble les plans de la vidéo courante (src/courante/plans.tsx), la voix, les sous-titres mot par mot,
// la musique et les bruitages (src/courante/config.json). Ce fichier ne change pas d'une vidéo à l'autre.
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, delayRender, continueRender, interpolate, Easing, getInputProps} from 'remotion';
// 3.17 (essai « mary-celeste » : un bout de sous-titre collé sur la couverture) : la couverture se fait sans sous-titres
export const COUVERTURE = Boolean(((typeof window === 'undefined' ? {} : getInputProps()) as {couverture?: boolean})?.couverture);
import {PLANS} from './courante/plans';
import minutage from './courante/minutage.json';
import config from './courante/config.json';
import {NIVEAU_SONS, REGLAGE_MUSIQUE, REGLAGE_BRUITAGES} from './niveau-sons';
import {ID, POLICE_TITRE} from './identite';
import {Regard} from './regard';
import {Insecables} from './insecable';
import {Coupes, DUREE_ENCHAINE, DureeDuPlan, Elan, Enchaine, PASSAGE_APRES, PASSAGE_AVANT, SignaturePassage, liens, rebond} from './vie';
import {PALETTES} from './formats/base';
import {imageDe, Piece, useImages} from './relief';
import {Instant} from './absents';

const FPS = 30;
/** entre 0,92 et 1,08, toujours la même pour un son à un moment donné (le rendu est le même à chaque fois) */
const variation = (n: string, t: number) => { let h = 2166136261; for (const c of n + '@' + t.toFixed(2)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return 0.96 + ((h >>> 0) % 801) / 10000; };
type Config = {duree: number; musique?: {fichier: string; volume: number} | null; sons: [number, string, number?, number?][]; sousTitres?: 'bas' | 'centre' | 'aucun'; sousTitresTaille?: 'grand' | 'petit'; serie?: {partie: number; total: number} | null; grain?: boolean};
const C = config as unknown as Config;
export const DUREE = Math.round(C.duree * FPS);
const fr = (s: number) => Math.round(s * FPS);
// 3.25 : le dernier plan tient jusqu'à la fin de la vidéo (outils/rendu.py règle la durée 1,5 à 2,5 s après le dernier mot) :
// jamais d'écran vide entre la fin du dernier plan et la fin de la vidéo
const FIN_PLANS = Math.max(0, ...(PLANS as [number, number, unknown][]).map((p) => p[1]));

import {grouperMots, motsEcrits, tailleGroupe, GRAND, LARGE, type Mot} from './groupes';
const MOTS0 = (minutage as {mots: Mot[]}).mots.map((m) => ({...m, w: m.w.replace(/[«»]/g, '')})).filter((m) => m.w.trim());
// la ponctuation seule (« : », « ? ») se colle au mot d'avant, et « 600 000 » ou « 15 % » reste en un seul mot
const MOTS: Mot[] = motsEcrits(MOTS0);
// la musique baisse pendant que la voix parle (« ducking ») et remonte dans les blancs : la voix passe toujours devant.
// Les moments de parole viennent du minutage (mots réunis quand le blanc entre eux fait moins de 0,35 s).
const PAROLE: [number, number][] = [];
MOTS0.forEach((m) => { const p = PAROLE[PAROLE.length - 1]; if (p && m.s - p[1] < 0.35) p[1] = Math.max(p[1], m.e); else PAROLE.push([m.s, m.e]); });
const SOUS_VOIX = 0.4, PENTE = 0.25;   // la musique à 40 % de son volume sous la voix (-8 dB), en 0,25 s
// 3.21 (audit des deux premières secondes) : sous les mots de l'accroche (une parole qui commence avant 2 s), la musique
// descend à 25 % (-12 dB) : le premier mot doit s'entendre d'un coup, même sur un téléphone au son bas
const SOUS_VOIX_DEBUT = 0.25, DEBUT_ACCROCHE = 2;
/** le facteur de la musique à l'instant t (secondes) : 1 dans les blancs, SOUS_VOIX pendant la parole, avec des pentes douces */
export const baisseMusique = (t: number) => {
	let k = 1;
	for (const [a, b] of PAROLE) {
		const deb = a - 0.1, fin = b + 0.15;
		if (t >= deb - PENTE && t <= fin + PENTE) {
			const x = t < deb ? (deb - t) / PENTE : t > fin ? (t - fin) / PENTE : 0;
			const sv = a < DEBUT_ACCROCHE ? SOUS_VOIX_DEBUT : SOUS_VOIX;
			k = Math.min(k, sv + (1 - sv) * Math.min(1, x));
		}
	}
	return k;
};
const MODE = C.sousTitres || 'bas';
const PETIT = C.sousTitresTaille === 'petit';
const PAR_GROUPE = MODE === 'centre' ? 7 : PETIT ? 4 : 3;
const GROUPES: Mot[][] = grouperMots(MOTS, MODE, PAR_GROUPE, PETIT ? 24 : 18);   // les petits sous-titres (54 px) portent 24 signes par ligne, les grands 18

// essai « Émojis » : la fin d'une phrase ne reste pas à l'écran sur l'image suivante (la réponse d'avant sous la question d'après)
const COUPES = (PLANS as [number, number, unknown][]).map((p) => p[0]).filter((x) => x > 0).sort((x, y) => x - y);
// 3.34 : comment on passe d'un plan au suivant (vie.tsx) : un élan à chaque coupe, la matière du sujet aux fins de phrase, rien dans les
// styles qui ont leurs propres passages. `passages: 'aucun'` dans config.json : des coupes sèches
const LIENS = liens(COUPES, MOTS0, C.duree);
const lienA = (t: number) => LIENS.find((l) => Math.abs(l.t - t) < 0.02);
const TONS_PASSAGE = (ID?.fonds[0] || PALETTES.nuit) as [string, string, string];
const coupeApres = (e: number) => COUPES.find((c) => c >= e - 0.02) ?? 1e9;
// la taille des grands sous-titres se mesure avec la vraie police (voir groupes.ts, tailleGroupe)
let regle: CanvasRenderingContext2D | null = null;
const tailles = new Map<number, number>();
const tailleSousTitres = (i: number, mots: string[], police: string) => {
	const vue = tailles.get(i); if (vue) return vue;
	regle = regle || document.createElement('canvas').getContext('2d'); if (!regle) return GRAND;
	regle.font = `${GRAND}px ${police}`;
	const k = tailleGroupe(mots.reduce((s, m) => s + regle!.measureText(m).width + 24, 0));
	if (policesPretes) tailles.set(i, k);   // une mesure faite avant les polices ne se garde pas
	return k;
};

/** 3.34 : le mot que la voix dit saute à l'œil, puis se repose. Il ne grandit que de ce que sa marge permet : il ne touche jamais son voisin */
// deux mots qui se suivent grandissent en même temps : chacun ne prend donc qu'un quart de l'espace qui les sépare (28 décembre : « Sansvote. »)
const MARGE_MOT = 0.15;
const motDit = (t: number, m: Mot, taille: number) => {
	const u = (t - m.s + 0.03) / 0.3; if (u <= 0 || u >= 1) return undefined;
	const k = u < 0.3 ? rebond(u / 0.3) : 1 - (u - 0.3) / 0.7, large = Math.max(1, m.w.length * taille * 0.52);
	return `translateY(${(-0.07 * taille * k).toFixed(2)}px) scale(${(1 + Math.min(0.12, (taille * MARGE_MOT) / large) * k).toFixed(4)})`;
};
/** 3.34, « Histoires à l'écran » : chaque phrase est écrite sur une vraie feuille de papier, qui tombe sur la précédente ; l'encre fonce sous la voix */
const PAGE = {l: 956, corps: 86, ligne: 103, police: 'Caladea, Georgia, serif'};
const lignesDePage = (gr: Mot[]) => {
	regle = regle || document.createElement('canvas').getContext('2d'); const L: Mot[][] = [[]]; let x = 0; if (!regle) return [gr];
	regle.font = `700 ${PAGE.corps}px ${PAGE.police}`; const larges = gr.map((m) => regle!.measureText(m.w).width), max = Math.max(PAGE.l - 132, ...larges);
	// le moins de lignes possible, puis la largeur la plus étroite qui garde ce nombre de lignes : des lignes de longueurs proches, jamais un mot seul de trop
	const combien = (v: number) => { let n = 1, q = 0; larges.forEach((w) => { if (q && q + 22 + w > v) { n++; q = 0; } q += (q ? 22 : 0) + w; }); return n; }, n = combien(max);
	let vise = max, bas = Math.max(...larges) - 1; for (let i = 0; i < 12; i++) { const m = (bas + vise) / 2; if (combien(m) <= n) vise = m; else bas = m; }
	gr.forEach((m, i) => { if (x && x + 22 + larges[i] > vise) { L.push([]); x = 0; } L[L.length - 1].push(m); x += (x ? 22 : 0) + larges[i]; });
	return L;
};
const Pages: React.FC<{t: number}> = ({t}) => {
	let n = GROUPES.length && GROUPES[0][0].s < 0.8 ? 0 : -1; GROUPES.forEach((gr, i) => { if (t >= gr[0].s - 0.12) n = i; }); if (n < 0) return null;   // la première phrase est là dès la première image
	const dernier = GROUPES[n], fin = dernier[dernier.length - 1].e + 2.4; if (t > fin) return null;
	return (
		<AbsoluteFill>
			{[n - 2, n - 1, n].filter((i) => i >= 0 && GROUPES[i][GROUPES[i].length - 1].e > t - 9).map((i) => {
				const gr = GROUPES[i], L = lignesDePage(gr), h = L.length * PAGE.ligne + 128, u = t - gr[0].s + 0.12, k = i === 0 ? 1 : rebond(Math.min(1, u / 0.32)), a = [-1.6, 1.3, -0.7, 2.1, -2.2, 0.8][i % 6], vieux = n - i;
				return <div key={i} {...(i === n ? {'data-sous-titres': true} : {'data-decor': true})} style={{position: 'absolute', left: 540 - PAGE.l / 2 + ((i * 37) % 23) - 11, top: 900 - h / 2 + ((i * 53) % 31) - 15, width: PAGE.l, height: h, willChange: 'transform', opacity: i ? Math.min(1, u / 0.06) : 1, transform: `translateY(${((1 - k) * -150).toFixed(1)}px) rotate(${(a + (1 - k) * 7).toFixed(3)}deg) scale(${(1 + (1 - k) * 0.22).toFixed(4)})`}}>
					<Piece nom="feuille" l={PAGE.l} h={h} e={0.86} teintes={[vieux ? '#e4d8bf' : '#f6eedd']} />
					<div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: vieux ? 0.5 : 1}}>{L.map((M, j) => <div key={j} style={{height: PAGE.ligne, lineHeight: `${PAGE.ligne}px`, whiteSpace: 'nowrap'}}>{M.map((m, q) => <span key={q} style={{fontFamily: PAGE.police, fontWeight: 700, fontSize: PAGE.corps, color: vieux || t >= m.s - 0.03 ? '#1d1812' : '#b3a68d', marginLeft: q ? 22 : 0, display: 'inline-block'}}>{m.w}</span>)}</div>)}</div>
				</div>;
			})}
		</AbsoluteFill>
	);
};
const SousTitres: React.FC = () => {
	const t = useCurrentFrame() / FPS;
	if (MODE === 'centre') return <Pages t={t} />;
	const idx = GROUPES.findIndex((gr, i) => t >= gr[0].s - 0.05 && t < Math.min(GROUPES[i + 1] ? GROUPES[i + 1][0].s - 0.05 : 1e9, gr[gr.length - 1].e + 0.6, coupeApres(gr[gr.length - 1].e)));
	if (idx < 0) return null;
	const gr = GROUPES[idx];
	if (PETIT) {
		// petits sous-titres en bas (style « explication en 3D ») : blanc, le mot dit passe en jaune ; pleins dès leur première image (3.33)
		const o = interpolate(t, [gr[0].s - 0.05, gr[0].s + 0.08], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
		return (
			// 3.17 (essai « eau-titanic ») : comme les grands, jamais sous 1510 px (la légende des applications est dessous)
			<AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 1920 - 1510}}>
				{/* 3.17 (essai « eau-titanic ») : sur un fond clair, le blanc se lisait gris ; une bande sombre derrière le rend lisible partout */}
				<div data-sous-titres style={{transform: `scale(${0.95 + 0.05 * o})`, textAlign: 'center', maxWidth: 830, lineHeight: 1.15, background: 'rgba(8,12,24,.62)', borderRadius: 22, padding: '10px 18px'}}>
					{gr.map((m, i) => (
						<span key={i} style={{fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: 54, color: t >= m.s - 0.03 ? '#FFD23F' : '#ffffff', transform: motDit(t, m, 54), margin: '0 8px', display: 'inline-block', textShadow: '0 3px 0 rgba(0,0,0,0.55), 0 0 18px rgba(0,0,0,0.45)'}}>
							{m.w.replace(/\s*[,:;]$/, '')}
						</span>
					))}
				</div>
			</AbsoluteFill>
		);
	}
	const k = interpolate(t, [gr[0].s - 0.05, gr[0].s + 0.12], [0.75, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2.5))});
	const police = ID?.sous_titres.police === 'titre' ? POLICE_TITRE : 'Lilita', mots = gr.map((m) => m.w.replace(/[.,:]$/, '')), taille = tailleSousTitres(idx, mots, police);
	return (
		// 3.17 : le bas du texte ne descend jamais sous 1510 px (79 % de la hauteur) et il garde 125 px de chaque côté : en dessous et
		// sur le bord droit, TikTok, Reels et Shorts posent le nom du compte, la légende et leurs boutons. Avant 3.17, un groupe
		// sur deux lignes descendait jusqu'à 84 % et touchait la légende.
		<AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 1920 - 1510}}>
			<div data-sous-titres style={{transform: `scale(${k})`, transformOrigin: '50% 100%', textAlign: 'center', maxWidth: LARGE + 8, lineHeight: 1.05}}>
				{gr.map((m, i) => (
					<span key={i} style={{fontFamily: police, fontSize: taille, color: t >= m.s - 0.03 ? (ID?.sous_titres.dit || '#FFD23F') : '#ffffff', transform: motDit(t, m, taille), WebkitTextStroke: `${Math.round((20 * taille) / GRAND)}px #1a0f08`, paintOrder: 'stroke fill', margin: `0 ${Math.floor((12 * taille) / GRAND)}px`, display: 'inline-block', textShadow: '0 10px 0 rgba(0,0,0,0.35)'}}>
						{mots[i]}
					</span>
				))}
			</div>
		</AbsoluteFill>
	);
};

// Lilita (titres du dessin animé) et Inter (textes des autres formats), chargées une seule fois.
// Inter vient en deux fichiers par graisse (le latin, et le latin étendu : ā, ł, ő…) qui ont quelques signes en commun (A,
// l'espace…). Sans `unicodeRange`, et ajoutés dans l'ordre où ils finissaient de se charger, chaque fenêtre du rendu (4 en même
// temps) pouvait prendre ces signes dans un fichier différent : les lettres se plaçaient un peu autrement d'une image à
// l'autre et le texte tremblait (vu le 3 décembre 2026). Le latin étendu ne sert donc qu'à ses propres signes, et les polices
// s'ajoutent toujours dans le même ordre.
export const LATIN_ETENDU = 'U+0100-0130, U+0132-0148, U+014A-0151, U+0154-01C3, U+01C5-0254, U+0256-027B, U+027E-0284, U+0286-0290, U+0292-02A4, U+02A6-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9B, U+1E9D-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20AF, U+20B1-20B5, U+20B8-20BA, U+20BC-20BF, U+2113, U+2C7C, U+2C7F, U+A7FF';
let polices: Promise<void> | null = null, policesPretes = false;
export const chargerPolices = () => polices || (polices = Promise.all(([
	['Lilita', 'Lilita.woff2', '400'], ...(ID ? [['ClapTitre', ID.titre.fichier, ID.titre.graisse]] : []), ...(MODE === 'centre' ? [['Caladea', 'polices/Caladea-700.ttf', '700']] : []), ...['400', '600', '800', '900'].flatMap((w) => [['Inter', `polices/Inter-${w}.woff2`, w], ['Inter', `polices/Inter-ext-${w}.woff2`, w, LATIN_ETENDU]]),
] as string[][]).map(([nom, f, w, plage]) => new FontFace(nom, `url(${staticFile(f)})`, {weight: w, ...(plage ? {unicodeRange: plage} : {})}).load().catch(() => null)))
	.then((L) => { L.forEach((ff) => { if (ff) (document.fonts as any).add(ff); }); policesPretes = true; }));

// une série : « PARTIE 2/4 » en grand au début, puis en petit dans un coin pendant toute la vidéo
const Partie: React.FC<{partie: number; total: number}> = ({partie, total}) => {
	const t = useCurrentFrame() / FPS;
	const k = interpolate(t, [2.2, 2.8], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
	const entree = interpolate(t, [0, 0.25], [0, 1], {extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<div style={{position: 'absolute', top: 200, left: 48 + (540 - 48) * k, transform: `translateX(${-50 * k}%) scale(${(1 + 0.45 * k) * entree})`, transformOrigin: `${50 * k}% 0`,
				background: '#FFD23F', color: '#1a1a1a', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 34, letterSpacing: 1.5,
				padding: '10px 22px', borderRadius: 999, boxShadow: '0 6px 18px rgba(0,0,0,0.35)', whiteSpace: 'nowrap'}}>
				PARTIE {partie}/{total}
			</div>
		</AbsoluteFill>
	);
};

// Le grain (3.18, « améliore au maximum la qualité visuelle ») : un voile de grain très fin, différent à chaque image, posé
// sur toute l'image sous les sous-titres. Il casse les « marches d'escalier » des dégradés sombres (vignettes, ciels, fonds
// de nuit) que la compression de TikTok et d'Instagram fait apparaître, et donne la matière d'une vraie image filmée.
// L'image est plus grande que l'écran et glisse d'une image à l'autre (jamais un bord visible). Pas sur une illusion
// d'optique (outils/rendu.py écrit "grain": false), dont les motifs fins doivent rester purs.
// 3.34 : c'est un calque transparent (`grain.png` : des points sombres, et des points clairs bien plus légers) qu'on fait glisser, et non plus un
// mélange « overlay » : ce mélange obligeait l'ordinateur à recomposer toute l'image à chaque fois, et prenait à lui seul un tiers du temps de
// montage. Sa force est la même qu'avant dans le noir et dans les couleurs ; sur un fond clair (`siClair`, vie.tsx), il est quatre fois plus léger.
// Et sa force est peinte dedans, une fois pour toute la vidéo : posé à 5 % par le navigateur, il coûtait à chaque image six fois plus cher.
export const GRAIN = 0.05;
export const Grain: React.FC = () => {
	const f = useCurrentFrame(), h = Math.imul(f + 1, 2654435761) >>> 0, la = useImages(['grain.png']), place = {position: 'absolute', left: 0, top: 0, pointerEvents: 'none', willChange: 'transform', transform: `translate(${-(h % 190)}px, ${-((h >>> 9) % 120)}px)`} as const;
	const peint = (force: number) => (c: HTMLCanvasElement | null) => { if (!c || !la || c.dataset.peint) return; const g = c.getContext('2d')!; g.globalAlpha = force; g.drawImage(imageDe('grain.png')!, 0, 0, 1280, 2048); c.dataset.peint = '1'; };
	const sombre = useMemo(() => peint(GRAIN), [la]), clair = useMemo(() => peint(GRAIN / 4), [la]);
	return (
		<>
			<style>{'[data-grain="clair"]{display:none}div:has([data-clair])>[data-grain="clair"]{display:block}div:has([data-clair])>[data-grain="sombre"]{display:none}'}</style>
			<canvas data-grain="sombre" ref={sombre} width={1280} height={2048} style={place} /><canvas data-grain="clair" ref={clair} width={1280} height={2048} style={place} />
		</>
	);
};

export const Film: React.FC = () => {
	// 3.33 : l'image n'est prise qu'une fois redessinée avec les vraies polices (la taille des sous-titres se mesure avec elles)
	const [h] = useState(() => delayRender('police')), [pret, setPret] = useState(false);
	useEffect(() => { chargerPolices().then(() => setPret(true)); }, []);
	useEffect(() => { if (pret) continueRender(h); }, [pret, h]);
	const mus0 = C.musique === undefined ? {fichier: 'sons/marche.wav', volume: 0.16} : C.musique;
	// avec une voix (réglée à -26 LUFS par outils/rendu.py), la musique (composée à -16 LUFS) est jouée à 34 % du volume
	// demandé, jamais plus de 0,16 demandé : environ 15 dB sous la voix dans les blancs, et 23 dB sous elle quand elle parle.
	// 40 % jusqu'au 2 décembre 2026 (« un peu plus, mais juste un peu » : 48 %), puis 34 % le 3 décembre (« les musiques dans
	// le fond avec une voix parlée sont encore trop fortes » : mesuré 11 dB sous la voix dans les blancs, 17 dB sous elle)
	const mus1 = mus0 && PAROLE.length ? {...mus0, volume: Math.min(mus0.volume, 0.16) * 0.34} : mus0;
	// le réglage du client (salle de montage, « Musique ») : 1 = normal, 0 = coupée
	const mus = mus1 && REGLAGE_MUSIQUE > 0 ? {...mus1, volume: mus1.volume * REGLAGE_MUSIQUE} : null;
	return (
		<AbsoluteFill data-film style={{background: '#000'}}>
			<Instant />
			<Coupes.Provider value={COUPES}>
			{PLANS.map(([a, b, P], i) => {
				const d = Math.max(1, (b >= FIN_PLANS - 0.05 ? Math.max(fr(b), DUREE) : fr(b)) - fr(a));
				return <Sequence key={i} from={fr(a)} durationInFrames={d}><DureeDuPlan.Provider value={d / 30}>
					<Elan avant={lienA(a)} apres={lienA(b)} duree={fr(b) - fr(a)}><P /></Elan>
				</DureeDuPlan.Provider></Sequence>;
			})}
			{!COUVERTURE && LIENS.filter((l) => l.genre === 'signature').map((l) => (
				<Sequence key={'p' + l.t} from={fr(l.t) - PASSAGE_AVANT} durationInFrames={PASSAGE_AVANT + PASSAGE_APRES}><SignaturePassage sens={l.sens} tons={TONS_PASSAGE} /></Sequence>
			))}
			{!COUVERTURE && LIENS.filter((l) => l.genre === 'enchaine').map((l) => {
				const p = (PLANS as [number, number, React.FC][]).find((x) => Math.abs(x[1] - l.t) < 0.02); if (!p) return null;
				const [a, b, P] = p, d = fr(b) - fr(a);
				return <Sequence key={'e' + l.t} from={fr(a)} durationInFrames={d + DUREE_ENCHAINE}><DureeDuPlan.Provider value={d / 30}><Enchaine duree={d}><P /></Enchaine></DureeDuPlan.Provider></Sequence>;
			})}
			</Coupes.Provider>
			{C.grain !== false && <Grain />}
			{MODE !== 'aucun' && !COUVERTURE && <SousTitres />}
			{C.serie && C.serie.total > 1 && <Partie partie={C.serie.partie} total={C.serie.total} />}
			<Audio src={staticFile('courante/voix.wav')} />
			{mus && <Audio src={staticFile(mus.fichier)} volume={(f) => interpolate(f, [0, 15, DUREE - 60, DUREE], [0, mus.volume, mus.volume, 0], {extrapolateRight: 'clamp'}) * (PAROLE.length ? baisseMusique(f / FPS) : 1)} />}
			{C.sons.map(([s, n, v, d], i) => {
				// un son de la banque (« bruitages/<catégorie>/<id>.mp3 », voir outils/bruitages.py) ou l'un des 8 sons de base ;
				// chaque bruitage est joué un peu plus grave ou plus aigu selon son moment : jamais deux fois tout à fait le même
				const banque = n.startsWith('bruitages/'), long = /bruitages\/(ambiance|vent|eau|orage|feu|nature|vehicule|applaudissements|horloge|tension)\//.test(n);
				return (
					<Sequence key={'s' + i} from={fr(s)} durationInFrames={fr(d ?? (long ? 30 : banque ? 6 : 1.5))}>
						{/* une ambiance (pluie, vent…) s'efface en une demi-seconde à la fin de son plan ; un petit son, en 4 images */}
						<Audio src={staticFile(banque ? n : `sons/${n}.wav`)} volume={(f) => (v ?? (banque ? 0.3 : 0.4)) * NIVEAU_SONS * REGLAGE_BRUITAGES * Math.min(1, Math.max(0, (fr(d ?? (long ? 30 : banque ? 6 : 1.5)) - f) / (long ? 15 : 4)))} playbackRate={banque ? variation(n, s) : 1} />
					</Sequence>
				);
			})}
			<Insecables />
			{!COUVERTURE && <Regard pret={pret} />}
		</AbsoluteFill>
	);
};
