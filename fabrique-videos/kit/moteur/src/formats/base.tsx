// Les briques communes des formats « hors dessin animé » : polices, ressorts, fonds, étiquettes, compte à rebours.
// Chaque format est un composant à placer dans un plan (plans.tsx) ; son temps est celui du plan (0 = début du plan).
import React, {useContext} from 'react';
import {AbsoluteFill, Audio, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {NIVEAU_SONS, REGLAGE_BRUITAGES} from '../niveau-sons';
import {ID, POLICE_TITRE, fondsChaine, arrondiEtiquette} from '../identite';
import {FondVivant, Muet, Reflet, TitreVivant, Trame, borne, pose, rebond, useTempsFilm} from '../vie';
import type {Grains} from '../univers';
import {Boite3D, Plaque} from './jeu';
import {enRoute} from '../mouvement';
import {choisi} from '../absents';

export const FPS = 30;
export const INTER = 'Inter, system-ui, sans-serif';
export const LILITA = POLICE_TITRE;   // 3.17 : la police des titres de la chaîne (Lilita sans identité)
export const media = (src: string) => staticFile('courante/' + src.replace(/^\/+/, ''));
// 3.34 : un plan ne s'ouvre plus jamais sur un fond vide. Son temps part avec un dixième de seconde d'avance, rattrapé en 0,6 s : à la
// première image, ce qui entre est déjà en route, et tout ce qui est calé sur la voix ensuite l'est à la bonne seconde
export const useT = () => enRoute(useCurrentFrame() / FPS);
/** un ressort de 0 à 1 qui démarre à `debut` secondes (rebond léger) */
export const ressort = (t: number, debut = 0, raideur = 150, amorti = 14) =>
	spring({frame: Math.round((t - debut) * FPS), fps: FPS, config: {stiffness: raideur, damping: amorti}});
export const entre = (t: number, a: number, b: number, de = 0, vers = 1) =>
	interpolate(t, [a, b], [de, vers], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
/** une année ne s'écrit pas comme un nombre : « 1889 », et non « 1 889 ». Un entier seul de 1000 à 2100, sans rien devant ni derrière, en est une */
export const estAnnee = (n: number, avant = '', apres = '') => Number.isInteger(n) && n >= 1000 && n <= 2100 && !avant.trim() && !apres.trim();
export const nombreFr = (n: number, decimales = 0) => n.toLocaleString('fr-FR', {minimumFractionDigits: decimales, maximumFractionDigits: decimales});

export const PALETTES: Record<string, [string, string, string]> = {
	nuit: ['#0f1535', '#1c2560', '#7c8cff'], feu: ['#2a0c10', '#6b1424', '#ff5d5d'], ocean: ['#04202e', '#0b4a63', '#3fd0e0'],
	foret: ['#0c2216', '#1d4d32', '#5fd38d'], soleil: ['#3a1d05', '#8a4708', '#ffc23f'], violet: ['#1d0b2e', '#4a1a6e', '#c27cff'],
	creme: ['#f7efe1', '#f1dcc0', '#d9773b'],
};
/** 3.17 : le motif du fond, selon l'identité de la chaîne (des points par défaut) */
export const MOTIF: Record<string, (c: string, t: number, o: number) => React.ReactNode> = {
	points: (c, t, o) => <Trame t={t} pas={[54, 54]} vy={12} opacity={o} style={{backgroundImage: `radial-gradient(${c} 2px, transparent 2.5px)`, backgroundSize: '54px 54px'}} />,
	lignes: (c, t, o) => <Trame t={t} pas={[46 * Math.SQRT2, 0.01]} vx={10} opacity={o} style={{backgroundImage: `repeating-linear-gradient(135deg, ${c} 0 3px, transparent 3px 46px)`}} />,
	grille: (c, t, o) => <Trame t={t} pas={[72, 72]} vy={10} opacity={o} style={{backgroundImage: `linear-gradient(${c} 2px, transparent 2px), linear-gradient(90deg, ${c} 2px, transparent 2px)`, backgroundSize: '72px 72px'}} />,
	grain: (c, t, o) => <><Trame t={t} pas={[23, 23]} vy={6} opacity={o} style={{backgroundImage: `radial-gradient(${c} 1px, transparent 1.4px)`, backgroundSize: '23px 23px'}} /><Trame t={t} pas={[37, 37]} vy={-4} opacity={o} style={{backgroundImage: `radial-gradient(${c} 1px, transparent 1.4px)`, backgroundSize: '37px 37px'}} /></>,
	aucun: () => null,
};
export const Fond: React.FC<{palette?: string; motif?: boolean; decor?: string | false; grains?: Grains | false; bas?: number}> = ({palette = 'nuit', motif = true, decor, grains, bas}) => {
	const [a, b, c] = fondsChaine(palette) || choisi('palette', PALETTES, palette, 'nuit');
	// 3.34 : le fond a sa lumière, le décor et les particules du sujet (univers.tsx) ; il suit le temps du film, sans saut d'un plan à l'autre
	const t = useTempsFilm();
	return <FondVivant tons={[a, b, c]} motif={motif ? MOTIF[ID?.motif || 'points'](c, t, 0.1) : null} decor={decor} grains={grains} bas={bas} />;
};
/** petite étiquette arrondie (« QUESTION 2/5 », « POV », « 1925 »…) */
export const Etiquette: React.FC<{texte: string; couleur?: string; fond?: string; taille?: number; style?: React.CSSProperties}> = ({texte, couleur = ID?.sur_accent || '#0b1020', fond = ID?.accent || '#ffd23f', taille = 38, style}) => (
	<div style={{display: 'inline-block', position: 'relative', overflow: 'hidden', background: fond, color: couleur, fontFamily: ID ? POLICE_TITRE : INTER, fontWeight: 900, fontSize: taille, letterSpacing: 2, textTransform: 'uppercase', padding: `${taille * 0.32}px ${taille * 0.75}px`, borderRadius: arrondiEtiquette(taille), transform: ID?.etiquette === 'biseau' ? 'skewX(-8deg)' : undefined, boxShadow: '0 10px 30px rgba(0,0,0,.35)', ...style}}>{texte}<Reflet t={useT() - 0.45} force={0.55} /></div>
);
/** 3.12 (recettes/accroche.md) : la vraie chance d'avoir tout bon en répondant au hasard, calculée et jamais inventée.
 *  `chances` = le nombre de réponses possibles, un pour toutes les questions ou un par question (3 choix, 2 pour vrai ou faux,
 *  le nombre de cases d'une grille). outils/verifier.py refait le même calcul à partir des questions de la vidéo. */
export const chanceAuHasard = (total: number, chances: number | number[]): string => {
	const L = Array.isArray(chances) ? chances : Array.from({length: total}, () => chances);
	const n = L.reduce((a, b) => a * b, 1), p = 100 / n;
	if (p >= 1) return `${Math.round(p)} %`;
	if (p >= 0.1) return `${p.toFixed(1).replace('.', ',')} %`;
	if (p >= 0.01) return `${p.toFixed(2).replace('.', ',')} %`;
	return `1 chance sur ${n.toLocaleString('fr-FR')}`;
};
/** ce qui pique sous le défi « N/N ? » : la vraie chance au hasard (`chances`), ou une phrase vraie qui pique (`pique` : une
 *  vraie enquête rangée dans les faits, un piège annoncé, un pari) ; sinon la règle du jeu, en petit */
export const PiqueDefi: React.FC<{total: number; chances?: number | number[]; pique?: string; regle: string; k: number; fond?: string; encre?: string; police?: string}> = ({total, chances, pique, regle, k, fond = '#ffd23f', encre = '#0b1020', police = INTER}) => {
	const c = chances ? chanceAuHasard(total, chances) : null, st: React.CSSProperties = {marginTop: 34, opacity: Math.max(0.3, k), transform: `translateY(${(1 - k) * 30}px)`, fontFamily: INTER, textAlign: 'center'};
	if (!c && !pique) return <div style={st}><Plaque teinte={encre}><span style={{fontWeight: 800, fontSize: 44, color: '#fff'}}>{regle}</span></Plaque></div>;
	// 26 décembre 2026 : une vraie enseigne au cadre épais, plus un carton plat
	return (
		<div style={st}>
			<Boite3D nom="enseigne" l={860} teintes={[fond, '#fff6e2']} e={0.8} contenu={{padding: '26px 40px 34px'}}>
				{c && <div style={{fontWeight: 800, fontSize: 42, color: encre}}>Au hasard, tu as</div>}
				<div style={{fontFamily: police, fontWeight: 900, fontSize: c ? 88 : (pique!.length > 26 ? 52 : 64), lineHeight: 1.08, color: encre, textWrap: 'balance'} as React.CSSProperties}>{c ? (c.startsWith('1 chance') ? c : `${c} de chances`) : pique}</div>
				{c && <div style={{fontWeight: 800, fontSize: 42, color: encre}}>d’avoir {total}/{total}</div>}
			</Boite3D>
		</div>
	);
};
/** 3.17 : le défi « Tu fais N/N ? » qui reste écrit en haut pendant la première question (la première question arrive avant
 *  1,5 s : l'ouverture ne dure que le temps de dire le défi, et le défi ne quitte pas l'écran). Déjà en entier à la première
 *  image du plan. `chances` : la vraie chance au hasard (calculée) ; sinon `pique` (une phrase vraie). */
export type Defi = {total: number; texte?: string; chances?: number | number[]; pique?: string};
// 3.17 (audit) : à 190 px du haut, sous les onglets « Suivis / Pour toi » de TikTok et les boutons du haut de YouTube et
// d'Instagram (avant : 40 à 52 px, caché par eux sur un téléphone)
export const BANDEAU_DEFI_HAUT = 190;
export const BandeauDefi: React.FC<{defi: Defi; top?: number; encre?: string}> = ({defi, top = BANDEAU_DEFI_HAUT, encre = '#1a1030'}) => {
	const c = defi.chances ? chanceAuHasard(defi.total, defi.chances) : null;
	const sous = c ? (c.startsWith('1 chance') ? `${c} au hasard` : `${c} de chances au hasard`) : defi.pique;
	// 26 décembre 2026 : une vraie plaque vissée en haut du décor (formats/jeu.tsx), plus une pastille plate
	return (
		<div style={{position: 'absolute', top, left: 0, width: 1080, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 5}}>
			<Plaque teinte={encre} contenu={{display: 'flex', alignItems: 'center', gap: 22, padding: '8px 40px 12px'}}>
				<span style={{fontFamily: INTER, fontWeight: 900, fontSize: 52, color: '#fff'}}>{defi.texte || 'Tu fais'} <span style={{color: ID?.accent || '#ffd23f'}}>{defi.total}/{defi.total} ?</span></span>
				{/* la phrase qui pique rapetisse pour tenir sur la ligne, jamais coupée (essai « Émojis ») ; 40 caractères au plus */}
				{sous && <span style={{fontFamily: INTER, fontWeight: 800, fontSize: Math.max(24, Math.min(33, Math.floor(560 / (sous.length * 0.56)))), color: '#fff', opacity: 0.88}}>{sous}</span>}
			</Plaque>
		</div>
	);
};
/** compte à rebours en anneau : de `duree` à 0, à partir de `debut` (secondes du plan) */
/** le tic-tac d'un compte à rebours : un coup de bois par seconde (tic, tac, tic…), à partir de `debut` (secondes du plan),
 *  calé sur le chiffre qui change. Tous les comptes à rebours de Clap le jouent eux-mêmes : jamais un compte à rebours muet. */
export const TicTac: React.FC<{debut: number; duree: number; volume?: number}> = ({debut, duree, volume = 0.32}) => {
	const {fps, durationInFrames} = useVideoConfig(), muet = useContext(Muet);
	if (muet || durationInFrames <= 1) return null;
	return <>{Array.from({length: Math.max(1, Math.ceil(duree))}, (_, i) => (
		<Sequence key={'tt' + i} from={Math.max(0, Math.round((debut + i) * fps))} durationInFrames={Math.round(0.3 * fps)} layout="none">
			<Audio src={staticFile(`sons/${i % 2 ? 'tac' : 'tic'}.wav`)} volume={volume * NIVEAU_SONS * REGLAGE_BRUITAGES} />
		</Sequence>))}</>;
};
/** les sons des jeux, intégrés aux formats (comme le tic-tac) : toujours là, toujours au même niveau, sans que Clap ait à les
 *  écrire dans config.json. Sons de la banque choisis par les deux modèles d'écoute (vendeur/situations.py), volume × gain. */
export const SONS_JEU = {
	juste: {f: 'bruitages/clochette/clochette-s17.mp3', v: 0.3 * 0.507},     // une bonne réponse (quiz)
	trouve: {f: 'bruitages/clochette/clochette-s15.mp3', v: 0.3 * 0.495},    // une devinette trouvée (émojis)
	fin: {f: 'bruitages/clochette/clochette-s11.mp3', v: 0.25 * 0.501},      // la fin du temps (« Tu préfères »)
	bulleLui: {f: 'bruitages/bulle/bulle-s11.mp3', v: 0.25 * 0.412},        // un message reçu (SMS)
	bulleMoi: {f: 'bruitages/bulle/bulle-s19.mp3', v: 0.22 * 0.447},        // un message envoyé (SMS)
	tampon: {f: 'sons/tampon.wav', v: 0.35},                                 // le tampon du vrai ou faux
} as const;
/** un son de jeu à `t` secondes du plan */
export const SonJeu: React.FC<{t: number; son: keyof typeof SONS_JEU}> = ({t, son}) => {
	const {fps, durationInFrames} = useVideoConfig(), s = SONS_JEU[son], muet = useContext(Muet);
	if (muet || durationInFrames <= 1) return null;   // une image fixe (aperçu, couverture) : pas de son
	return <Sequence from={Math.max(0, Math.round(t * fps))} durationInFrames={Math.round(1.6 * fps)} layout="none"><Audio src={staticFile(s.f)} volume={s.v * NIVEAU_SONS * REGLAGE_BRUITAGES} /></Sequence>;
};
// Il joue son propre tic-tac (TicTac) : jamais un compte à rebours muet.
export const CompteARebours: React.FC<{debut: number; duree: number; taille?: number; couleur?: string; son?: boolean}> = ({debut, duree, taille = 210, couleur = '#ffd23f', son = true}) => {
	const t = useT();
	const tictac = son ? <TicTac debut={debut} duree={duree} /> : null;
	if (t < debut - 0.2 || t > debut + duree + 0.4) return <>{tictac}</>;
	const reste = Math.max(0, debut + duree - t), p = Math.min(1, Math.max(0, (t - debut) / duree));
	const r = taille / 2 - 14, c = 2 * Math.PI * r, k = ressort(t, debut - 0.2);
	const n = Math.min(Math.ceil(duree), Math.ceil(reste)), pulse = 1 + 0.08 * Math.max(0, 1 - ((t - debut) % 1) * 4);
	// 3.34 : à chaque seconde, le chiffre tombe et se pose, une onde part de l'anneau, et une perle de lumière mène le tour
	const u = t < debut ? 1 : (t - debut) % 1, trait = n <= 1 ? '#ff5d5d' : couleur, an = -Math.PI / 2 + p * 2 * Math.PI, m = taille / 2;
	return (
		<div style={{width: taille, height: taille, position: 'relative', transform: `scale(${k * (reste > 0 ? pulse : 1)})`}}>
			{tictac}
			<svg width={taille} height={taille} style={{overflow: 'visible'}}>
				{t >= debut && reste > 0 && u < 0.6 && <circle cx={m} cy={m} r={r + taille * 0.34 * pose(u / 0.6)} fill="none" stroke={trait} strokeWidth={10 * (1 - u / 0.6)} opacity={0.75 * (1 - u / 0.6)} />}
				<circle cx={taille / 2} cy={taille / 2} r={r} fill="rgba(0,0,0,.62)" stroke="rgba(255,255,255,.18)" strokeWidth={14} />
				<circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke={trait} strokeWidth={14} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * p} transform={`rotate(-90 ${taille / 2} ${taille / 2})`} />
				{reste > 0 && <circle cx={m + r * Math.cos(an)} cy={m + r * Math.sin(an)} r={11} fill="#fff" />}
			</svg>
			<div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: taille * 0.42, color: '#fff'}}><span style={{display: 'inline-block', transform: reste > 0 && u < 0.26 ? `translateY(${(-0.2 * taille * (1 - rebond(u / 0.26))).toFixed(2)}px) scale(${(1.5 - 0.5 * rebond(u / 0.26)).toFixed(4)})` : undefined}}>{reste > 0 ? n : '⏱'}</span></div>
		</div>
	);
};
/** grand titre moderne (blanc, ombre), centré ; 3.34 : ses mots arrivent un par un, d'en bas, et se posent */
export const GrosTitre: React.FC<{texte: string; debut?: number; taille?: number; couleur?: string; y?: number; police?: string; forts?: string[]}> = ({texte, debut = 0, taille = 92, couleur = '#fff', y = 330, police = ID ? POLICE_TITRE : INTER, forts}) => {
	const t = useT(), v = 1 + 0.02 * pose(borne((t - debut) / 5));
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, pointerEvents: 'none'}}>
			<div style={{width: 960, textAlign: 'center', textWrap: 'balance', fontFamily: police, fontWeight: 900, fontSize: taille, lineHeight: 1.08, color: couleur, textShadow: '0 6px 0 rgba(0,0,0,.35), 0 18px 40px rgba(0,0,0,.45)', transform: `scale(${v.toFixed(4)})`} as React.CSSProperties}><TitreVivant texte={texte} t={t - debut} couleur={couleur} forts={forts} /></div>
		</AbsoluteFill>
	);
};
