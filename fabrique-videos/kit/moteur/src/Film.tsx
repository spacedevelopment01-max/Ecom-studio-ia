// Le film : assemble les plans de la vidéo courante (src/courante/plans.tsx), la voix, les sous-titres mot par mot,
// la musique et les bruitages (src/courante/config.json). Ce fichier ne change pas d'une vidéo à l'autre.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, delayRender, continueRender, interpolate, Easing, getInputProps} from 'remotion';
// 3.17 (essai « mary-celeste » : un bout de sous-titre collé sur la couverture) : la couverture se fait sans sous-titres
export const COUVERTURE = Boolean(((typeof window === 'undefined' ? {} : getInputProps()) as {couverture?: boolean})?.couverture);
import {PLANS} from './courante/plans';
import minutage from './courante/minutage.json';
import config from './courante/config.json';
import {NIVEAU_SONS, REGLAGE_MUSIQUE, REGLAGE_BRUITAGES} from './niveau-sons';
import {ID, POLICE_TITRE} from './identite';

const FPS = 30;
/** entre 0,92 et 1,08, toujours la même pour un son à un moment donné (le rendu est le même à chaque fois) */
const variation = (n: string, t: number) => { let h = 2166136261; for (const c of n + '@' + t.toFixed(2)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return 0.96 + ((h >>> 0) % 801) / 10000; };
type Config = {duree: number; musique?: {fichier: string; volume: number} | null; sons: [number, string, number?, number?][]; sousTitres?: 'bas' | 'centre' | 'aucun'; sousTitresTaille?: 'grand' | 'petit'; serie?: {partie: number; total: number} | null};
const C = config as unknown as Config;
export const DUREE = Math.round(C.duree * FPS);
const fr = (s: number) => Math.round(s * FPS);

type Mot = {w: string; s: number; e: number};
const MOTS0 = (minutage as {mots: Mot[]}).mots.map((m) => ({...m, w: m.w.replace(/[«»]/g, '')})).filter((m) => m.w.trim());
// la ponctuation seule (« : », « ? ») se colle au mot d'avant, et « 600 000 » reste en un seul mot
const MOTS: Mot[] = [];
MOTS0.forEach((m) => {
	const p = MOTS[MOTS.length - 1];
	if (p && (/^[:;?!.,…]+$/.test(m.w) || (/^\d+$/.test(p.w) && /^\d{3}\b/.test(m.w)))) { p.w = p.w + (/^[.,…]/.test(m.w) ? '' : ' ') + m.w; p.e = m.e; }
	else MOTS.push({...m});
});
// la musique baisse pendant que la voix parle (« ducking ») et remonte dans les blancs : la voix passe toujours devant.
// Les moments de parole viennent du minutage (mots réunis quand le blanc entre eux fait moins de 0,35 s).
const PAROLE: [number, number][] = [];
MOTS0.forEach((m) => { const p = PAROLE[PAROLE.length - 1]; if (p && m.s - p[1] < 0.35) p[1] = Math.max(p[1], m.e); else PAROLE.push([m.s, m.e]); });
const SOUS_VOIX = 0.4, PENTE = 0.25;   // la musique à 40 % de son volume sous la voix (-8 dB), en 0,25 s
/** le facteur de la musique à l'instant t (secondes) : 1 dans les blancs, SOUS_VOIX pendant la parole, avec des pentes douces */
export const baisseMusique = (t: number) => {
	let k = 1;
	for (const [a, b] of PAROLE) {
		const deb = a - 0.1, fin = b + 0.15;
		if (t >= deb - PENTE && t <= fin + PENTE) {
			const x = t < deb ? (deb - t) / PENTE : t > fin ? (t - fin) / PENTE : 0;
			k = Math.min(k, SOUS_VOIX + (1 - SOUS_VOIX) * Math.min(1, x));
		}
	}
	return k;
};
const MODE = C.sousTitres || 'bas';
const PETIT = C.sousTitresTaille === 'petit';
const PAR_GROUPE = MODE === 'centre' ? 7 : PETIT ? 4 : 3;
const GROUPES: Mot[][] = [];
let g: Mot[] = [];
// 3.17 (essai « col-dyatlov ») : au centre, la phrase se coupe au sens, jamais sur un petit mot qui attend la suite
// (« sortent de » / « leur tente ») ni en laissant un bout seul (« En 2021, » seul 2 s) : on coupe à la ponctuation, à une
// virgule ou à un silence quand le groupe a déjà 3 mots, et un groupe plein ne finit jamais sur « de », « la », « leur »…
const PETITS_MOTS = /^(de|du|des|d'|d’|la|le|les|l'|l’|un|une|à|au|aux|en|et|ou|leur|leurs|son|sa|ses|sur|dans|par|pour|avec|sans|qui|que|qu'|qu’|ce|cette|ces|mon|ma|mes|ton|ta|tes|ne|n'|n’|se|s'|s’|il|elle|ils|elles|on|je|tu|nous|vous|plus|très|si|mais|car|comme)$/i;
MOTS.forEach((m, i) => {
	g.push(m);
	const pause = MOTS[i + 1] && MOTS[i + 1].s - m.e > 0.35;
	if (MODE === 'centre') {
		if (/[.!?…]$/.test(m.w) || (g.length >= 3 && (/[,:;]$/.test(m.w) || pause))) { GROUPES.push(g); g = []; }
		else if (g.length >= PAR_GROUPE) {
			let k = g.length;
			while (k > 3 && PETITS_MOTS.test(g[k - 1].w.replace(/[«»"]/g, ''))) k--;
			GROUPES.push(g.slice(0, k)); g = g.slice(k);
		}
		return;
	}
	// 3.17 (essai « napoleon-assiette » : des mots seuls en sous-titre) : en bas aussi, jamais un mot seul. Une virgule ou un
	// silence ne coupent qu'après 2 mots ; un groupe plein garde le dernier mot de sa phrase plutôt que de le laisser seul
	// (« … en 1810. ») ; et il ne finit pas sur un petit mot qui attend la suite (« de », « la »…).
	const suivant = MOTS[i + 1];
	if (/[.!?…]$/.test(m.w) || (g.length >= 2 && (/[,:;]$/.test(m.w) || pause))) { GROUPES.push(g); g = []; }
	else if (g.length >= PAR_GROUPE && !(suivant && /[.!?…]$/.test(suivant.w) && g.length === PAR_GROUPE)) {
		let k = g.length;
		while (k > 2 && PETITS_MOTS.test(g[k - 1].w.replace(/[«»"]/g, ''))) k--;
		GROUPES.push(g.slice(0, k)); g = g.slice(k);
	}
});
if (g.length) GROUPES.push(g);

// essai « Émojis » : la fin d'une phrase ne reste pas à l'écran sur l'image suivante (la réponse d'avant sous la question d'après)
const COUPES = (PLANS as [number, number, unknown][]).map((p) => p[0]).filter((x) => x > 0).sort((x, y) => x - y);
const coupeApres = (e: number) => COUPES.find((c) => c >= e - 0.02) ?? 1e9;
const SousTitres: React.FC = () => {
	const t = useCurrentFrame() / FPS;
	const idx = GROUPES.findIndex((gr, i) => t >= gr[0].s - 0.05 && t < Math.min(GROUPES[i + 1] ? GROUPES[i + 1][0].s - 0.05 : 1e9, gr[gr.length - 1].e + 0.6, coupeApres(gr[gr.length - 1].e)));
	if (idx < 0) return null;
	const gr = GROUPES[idx];
	if (MODE === 'centre') {
		// « Histoires à l'écran » : la phrase en gros au milieu, sur une carte claire
		const kc = interpolate(t, [gr[0].s - 0.05, gr[0].s + 0.15], [0.92, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
		return (
			<AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
				<div style={{transform: `scale(${kc})`, maxWidth: 940, background: 'rgba(255,255,255,.95)', borderRadius: 34, padding: '34px 44px', boxShadow: '0 24px 60px rgba(0,0,0,.45)', textAlign: 'center', lineHeight: 1.22}}>
					{gr.map((m, i) => (
						<span key={i} style={{fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 74, color: t >= m.s - 0.03 ? '#111' : '#9aa0aa', margin: '0 10px', display: 'inline-block'}}>{m.w}</span>
					))}
				</div>
			</AbsoluteFill>
		);
	}
	if (PETIT) {
		// petits sous-titres en bas (style « explication en 3D ») : blanc, le mot dit passe en jaune
		const o = interpolate(t, [gr[0].s - 0.05, gr[0].s + 0.08], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
		return (
			// 3.17 (essai « eau-titanic ») : comme les grands, jamais sous 1510 px (la légende des applications est dessous)
			<AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 1920 - 1510}}>
				{/* 3.17 (essai « eau-titanic ») : sur un fond clair, le blanc se lisait gris ; une bande sombre derrière le rend lisible partout */}
				<div style={{opacity: o, textAlign: 'center', maxWidth: 900, lineHeight: 1.15, background: 'rgba(8,12,24,.62)', borderRadius: 22, padding: '10px 18px'}}>
					{gr.map((m, i) => (
						<span key={i} style={{fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: 54, color: t >= m.s - 0.03 ? '#FFD23F' : '#ffffff', margin: '0 8px', display: 'inline-block', textShadow: '0 3px 0 rgba(0,0,0,0.55), 0 0 18px rgba(0,0,0,0.45)'}}>
							{m.w.replace(/\s*[,:;]$/, '')}
						</span>
					))}
				</div>
			</AbsoluteFill>
		);
	}
	const k = interpolate(t, [gr[0].s - 0.05, gr[0].s + 0.12], [0.75, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2.5))});
	return (
		// 3.17 : le bas du texte ne descend jamais sous 1510 px (79 % de la hauteur) et il garde 90 px de chaque côté : en dessous et
		// sur le bord droit, TikTok, Reels et Shorts posent le nom du compte, la légende et leurs boutons. Avant 3.17, un groupe
		// sur deux lignes descendait jusqu'à 84 % et touchait la légende.
		<AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 1920 - 1510}}>
			<div style={{transform: `scale(${k})`, transformOrigin: '50% 100%', textAlign: 'center', maxWidth: 900, lineHeight: 1.05}}>
				{gr.map((m, i) => (
					<span key={i} style={{fontFamily: ID?.sous_titres.police === 'titre' ? POLICE_TITRE : 'Lilita', fontSize: 104, color: t >= m.s - 0.03 ? (ID?.sous_titres.dit || '#FFD23F') : '#ffffff', WebkitTextStroke: '20px #1a0f08', paintOrder: 'stroke fill', margin: '0 12px', display: 'inline-block', textShadow: '0 10px 0 rgba(0,0,0,0.35)'}}>
						{m.w.replace(/[.,:]$/, '')}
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
let polices: Promise<void> | null = null;
export const chargerPolices = () => polices || (polices = Promise.all(([
	['Lilita', 'Lilita.woff2', '400'], ...(ID ? [['ClapTitre', ID.titre.fichier, ID.titre.graisse]] : []), ...['400', '600', '800', '900'].flatMap((w) => [['Inter', `polices/Inter-${w}.woff2`, w], ['Inter', `polices/Inter-ext-${w}.woff2`, w, LATIN_ETENDU]]),
] as string[][]).map(([nom, f, w, plage]) => new FontFace(nom, `url(${staticFile(f)})`, {weight: w, ...(plage ? {unicodeRange: plage} : {})}).load().catch(() => null)))
	.then((L) => { L.forEach((ff) => { if (ff) (document.fonts as any).add(ff); }); }));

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

export const Film: React.FC = () => {
	const [h] = useState(() => delayRender('police'));
	useEffect(() => {
		chargerPolices().then(() => continueRender(h));
	}, [h]);
	const mus0 = C.musique === undefined ? {fichier: 'sons/marche.wav', volume: 0.16} : C.musique;
	// avec une voix (réglée à -26 LUFS par outils/rendu.py), la musique (composée à -16 LUFS) est jouée à 34 % du volume
	// demandé, jamais plus de 0,16 demandé : environ 15 dB sous la voix dans les blancs, et 23 dB sous elle quand elle parle.
	// 40 % jusqu'au 2 décembre 2026 (« un peu plus, mais juste un peu » : 48 %), puis 34 % le 3 décembre (« les musiques dans
	// le fond avec une voix parlée sont encore trop fortes » : mesuré 11 dB sous la voix dans les blancs, 17 dB sous elle)
	const mus1 = mus0 && PAROLE.length ? {...mus0, volume: Math.min(mus0.volume, 0.16) * 0.34} : mus0;
	// le réglage du client (salle de montage, « Musique ») : 1 = normal, 0 = coupée
	const mus = mus1 && REGLAGE_MUSIQUE > 0 ? {...mus1, volume: mus1.volume * REGLAGE_MUSIQUE} : null;
	return (
		<AbsoluteFill style={{background: '#000'}}>
			{PLANS.map(([a, b, P], i) => (
				<Sequence key={i} from={fr(a)} durationInFrames={Math.max(1, fr(b) - fr(a))}>
					<P />
				</Sequence>
			))}
			{MODE !== 'aucun' && !COUVERTURE && <SousTitres />}
			{C.serie && C.serie.total > 1 && <Partie partie={C.serie.partie} total={C.serie.total} />}
			<Audio src={staticFile('courante/voix.wav')} />
			{mus && <Audio src={staticFile(mus.fichier)} volume={(f) => interpolate(f, [0, 15, DUREE - 60, DUREE], [0, mus.volume, mus.volume, 0], {extrapolateRight: 'clamp'}) * (PAROLE.length ? baisseMusique(f / FPS) : 1)} />}
			{C.sons.map(([s, n, v, d], i) => {
				// un son de la banque (« bruitages/<catégorie>/<id>.mp3 », voir outils/bruitages.py) ou l'un des 8 sons de base ;
				// chaque bruitage est joué un peu plus grave ou plus aigu selon son moment : jamais deux fois tout à fait le même
				const banque = n.startsWith('bruitages/'), long = /bruitages\/(vent|eau|orage|feu|nature|vehicule|applaudissements|horloge|tension)\//.test(n);
				return (
					<Sequence key={'s' + i} from={fr(s)} durationInFrames={fr(d ?? (long ? 30 : banque ? 6 : 1.5))}>
						{/* une ambiance (pluie, vent…) s'efface en une demi-seconde à la fin de son plan ; un petit son, en 4 images */}
						<Audio src={staticFile(banque ? n : `sons/${n}.wav`)} volume={(f) => (v ?? (banque ? 0.3 : 0.4)) * NIVEAU_SONS * REGLAGE_BRUITAGES * Math.min(1, Math.max(0, (fr(d ?? (long ? 30 : banque ? 6 : 1.5)) - f) / (long ? 15 : 4)))} playbackRate={banque ? variation(n, s) : 1} />
					</Sequence>
				);
			})}
		</AbsoluteFill>
	);
};
