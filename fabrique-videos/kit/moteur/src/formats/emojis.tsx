// « Devine avec des émojis » : 4 à 6 devinettes (un pays, un métier, un film, une expression…) écrites en grands émojis,
// un compte à rebours, des cases de lettres, puis la réponse. Les temps sont ceux du plan (0 = début du plan).
// Les émojis viennent de la police libre Noto Color Emoji fournie avec Clap (moteur/public/polices/NotoColorEmoji.ttf,
// licence OFL) : ils sont les mêmes sur Windows, Mac et Linux, quel que soit l'ordinateur qui fait le rendu.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile} from 'remotion';
import {INTER, useT, ressort, entre, SonJeu, PiqueDefi, BandeauDefi, Defi} from './base';
import {POLICE_TITRE, fondsChaine} from '../identite';
import {borne, doux, rebond, secousse} from '../vie';
import {Emo, OmbreSol, Piece, Relief, TitreRelief, fichierEmo, lch, ton} from '../relief';
import {Boite3D, Chrono, Confettis, Jeu, Plaque, PlateauJeu, SocleSeul, VERT, couleursJeu} from './jeu';
import {PIECES} from '../pieces';
import {choisi} from '../absents';

const LILITA_E = POLICE_TITRE;   // 3.17 : la police des titres de la chaîne
/** la famille à mettre sur tout texte qui contient des émojis (avant les polices du système, au cas où) */
export const POLICE_EMOJIS = "ClapEmoji, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
let promesseEmojis: Promise<void> | null = null;
/** charge une seule fois la police d'émojis du kit */
export const chargerEmojis = () => promesseEmojis || (promesseEmojis = new FontFace('ClapEmoji', `url(${staticFile('polices/NotoColorEmoji.ttf')})`)
	.load().then((f) => { (document.fonts as any).add(f); }).catch(() => {}));
/** à appeler dans un composant qui affiche des émojis : le rendu attend que la police soit prête */
export const usePoliceEmojis = () => {
	const [h] = useState(() => delayRender('police des émojis'));
	useEffect(() => { chargerEmojis().then(() => continueRender(h)); }, [h]);
};
/** un émoji (ou une suite d'émojis) : l'objet en vraie 3D quand il existe (26 décembre 2026), sinon le signe de la police du kit */
export const EmojiCouleur: React.FC<{e: string; taille?: number; style?: React.CSSProperties}> = ({e, taille = 120, style}) => {
	usePoliceEmojis();
	if (fichierEmo(e)) return <Emo e={e} taille={taille * 1.12} style={{display: 'inline-block', ...style}} />;
	return <span style={{fontFamily: POLICE_EMOJIS, fontSize: taille, lineHeight: 1, display: 'inline-block', fontWeight: 400, ...style}}>{e}</span>;
};

/** les couleurs des devinettes : [haut, milieu, bas, encre (ombres, compte à rebours)] ; sans palette, elles tournent d'une manche à l'autre */
export const PALETTES_EMOJIS: Record<string, [string, string, string, string]> = {
	braise: ['#ff3d7f', '#ff7a3d', '#ffb42b', '#2a0f4d'], lagon: ['#00c9a7', '#00a3c4', '#2f6bff', '#0b2150'],
	raisin: ['#8b3dff', '#c03bd8', '#ff4f9a', '#250b45'], citron: ['#ffcf24', '#ff9f1a', '#ff5a36', '#3b1306'],
	menthe: ['#3ddc84', '#16b39a', '#0f7ea8', '#062b33'], nuit: ['#3b3bff', '#6a2cf0', '#c02bd8', '#120a3a'],
};
const ORDRE = ['braise', 'lagon', 'raisin', 'citron', 'menthe', 'nuit'];
const choisir = (palette?: string, numero?: number): [string, string, string, string] => {
	// 3.17 : les couleurs de la chaîne (une de ses trois palettes par manche), sinon celles de Clap qui tournent
	const f = fondsChaine(palette || 'manche' + (numero || 1));
	if (f) return [f[1], f[1], f[0], f[0]];
	return choisi('palette', PALETTES_EMOJIS, palette || ORDRE[((numero || 1) - 1) % ORDRE.length], 'braise');
};

/** les couleurs du théâtre d'une manche : le rideau, le parquet, les socles */
const scene = (palette?: string, numero?: number): Jeu & {bois: string; rideau: string} => {
	const [a, b, c, encre] = choisir(palette, numero), J = couleursJeu(palette || 'violet', true), jaune = (v: string) => { const [, C, H] = lch(v), d = ((H * 180) / Math.PI + 360) % 360; return C > 0.06 && d > 62 && d < 118; }, base = [a, b, c].find((v) => lch(v)[1] > 0.05 && !jaune(v)) || a;   // un jaune assombri vire au kaki : jamais pour un rideau
	return {...J, mur: ton(base, 0.5, 1.15), forme: ton(base, 0.6, 1.1), sol: ton(base, 0.4, 1.1), rideau: ton(base, 0.5, 1.08), bois: '#a87146', encre: ton(encre, Math.min(0.26, lch(encre)[0]), 1)};
};
/** le fond : un théâtre, son rideau de velours et son parquet */
export const FondEmojis: React.FC<{palette?: string; numero?: number; centreY?: number}> = ({palette, numero}) => { const S = scene(palette, numero); return <PlateauJeu nom="rideau" palette={palette || 'violet'} teintes={[S.rideau, S.bois, S.vif]} />; };

const estLettre = (ch: string) => /[0-9A-Za-zÀ-ÖØ-öø-ÿŒœ]/.test(ch);
/** la plus grande taille de tuile qui fait tenir la réponse dans sa place, mots entiers */
const rangerTuiles = (reponse: string, l = 826, h = 156, max = 108): {c: number; l: number; h: number} => { const mots = reponse.toUpperCase().split(/\s+/).filter(Boolean); for (let c = max; c >= 36; c -= 2) { let x = 0, L = 1, large = 0; for (const m of mots) { const w = [...m].length * (c + 6) - 6; if (x && x + c * 0.45 + w > l) { L++; x = w; } else x += (x ? c * 0.45 : 0) + w; large = Math.max(large, x); } if (large <= l && L * (c * 1.12 + 10) - 10 <= h) return {c, l: large, h: L * (c * 1.12 + 10) - 10}; } return {c: 36, l, h}; };
/** les tuiles de lettres, en vraie 3D : retournées pendant la devinette, la première lettre de chaque mot peut se montrer à mi-temps (indice),
 *  puis toutes se retournent l'une après l'autre au moment de la réponse */
const Cases: React.FC<{reponse: string; indice?: number | null; revele: number; J: Jeu}> = ({reponse, indice, revele, J}) => {
	const t = useT(), mots = reponse.toUpperCase().split(/\s+/).filter(Boolean), {c} = rangerTuiles(reponse);
	let rang = 0;
	return (
		<div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: c * 0.45, rowGap: 10, width: 990}}>
			{mots.map((m, i) => (
				<div key={i} style={{display: 'flex', gap: 6, alignItems: 'flex-end'}}>
					{[...m].map((ch, j) => {
						if (!estLettre(ch)) return <div key={j} style={{fontFamily: LILITA_E, fontSize: c * 0.8, color: '#fff', lineHeight: 1.2, opacity: entre(t, revele, revele + 0.2), WebkitTextStroke: `${c * 0.1}px ${J.encre}`, paintOrder: 'stroke fill'}}>{ch}</div>;
						const r = rang++, debutLettre = revele + r * 0.045, premiere = j === 0, montre = t >= debutLettre || (indice != null && premiere && t >= indice);
						const quand = t >= debutLettre ? debutLettre : indice ?? debutLettre, v = montre ? borne((t - quand) / 0.32) : 0, face = v > 0.3, tour = v < 0.3 ? 90 * (v / 0.3) : -90 * (1 - rebond((v - 0.3) / 0.7)), haut = montre ? -34 * Math.sin(Math.PI * v) : 0;
						return (
							<div key={j} style={{position: 'relative', width: c, height: c * 1.12, transform: `perspective(700px) translateY(${haut.toFixed(1)}px) rotateY(${tour.toFixed(1)}deg)`}}>
								<Piece nom="tuile" l={c} h={c * 1.12} e={c / 190} teintes={[face ? '#fff3d6' : J.vif]} />
								<div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: LILITA_E, fontSize: c * 0.76, color: face ? J.encre : J.survif, lineHeight: 1, opacity: face ? 1 : 0.5}}>{face ? ch : '?'}</div>
							</div>
						);
					})}
				</div>
			))}
		</div>
	);
};
/** la rangée des objets sur la scène, chacun sur son socle */
const Scene3D: React.FC<{emojis: string[]; J: Jeu; y: number; deja: boolean; tour?: number; elan?: number; approche?: number; saut?: number}> = ({emojis, J, y, deja, tour = -1, elan = 0, approche = 0, saut = -1}) => {
	const t = useT(), n = emojis.length, k = n <= 2 ? 370 : n === 3 ? 310 : n === 4 ? 246 : 200, pas = Math.min(k * 1.08, 1000 / n), F = PIECES.socle, ks = (pas * 0.98) / (F.large![1] - F.large![0]), hs = (F.pied![1] - (F.dessus as number[])[1]) * ks;
	return <>{emojis.map((e, i) => {
		const u = borne((t - (deja ? -0.9 : 0.05) - i * (deja ? 0.08 : 0.26)) / 0.34), c = t - (deja ? -0.9 : 0.05) - i * (deja ? 0.08 : 0.26) - 0.34, tasse = u < 1 ? 0 : Math.exp(-c * 9) * Math.sin(c * 27), vif = tour === i ? elan : 0, b = saut < 0 ? 0 : Math.sin(Math.PI * borne((saut - i * 0.08) / 0.46)), haut = 620 * (1 - u * u) + 62 * vif + 120 * b, x = 540 + (i - (n - 1) / 2) * pas, en3d = fichierEmo(e);
		return (
			<React.Fragment key={i}>
				<SocleSeul x={x} y={y} k={ks} teintes={[J.forme, J.vif]} />
				<div style={{position: 'absolute', left: x, top: y - hs, width: 0, height: 0}}>
					<OmbreSol l={k * (0.8 - 0.3 * borne(haut / 200))} h={k * 0.14} force={u * (0.6 - 0.35 * borne(haut / 200))} />
					<div style={{position: 'absolute', left: -k / 2, top: -k * 0.955 - haut, width: k, height: k, transformOrigin: '50% 96%', opacity: borne(u * 6), transform: `perspective(900px) rotateY(${(12 * Math.sin(t * 1.5 + i * 1.7) + 26 * vif).toFixed(2)}deg) scale(${(1 + 0.1 * tasse + 0.06 * vif + 0.05 * approche).toFixed(4)}, ${(1 - 0.13 * tasse + 0.06 * vif + 0.05 * approche).toFixed(4)})`}}>{en3d ? <Emo e={e} taille={k} /> : <div style={{width: k, height: k, display: 'grid', placeItems: 'end center'}}><EmojiCouleur e={e} taille={k * 0.72} /></div>}</div>
				</div>
			</React.Fragment>
		);
	})}</>;
};

/** une devinette. Jamais le titre d'une œuvre ni un nom de marque à l'écran avant la réponse : seulement les émojis.
 *  emojis : 2 à 5 émojis (chaque élément du tableau = un bloc, ex. '🦁', '👑', '🌅').
 *  categorie : ce qu'on devine (« Un métier »), consigne : le titre (« Devine le métier ! »).
 *  compteA : la seconde du plan où commence le compte à rebours = le début de la pause de la voix (pauses.json).
 *  indice : true = la première lettre de chaque mot tombe à mi-temps (pour la devinette la plus dure). */
export const Devinette: React.FC<{emojis: string[]; reponse: string; categorie: string; consigne?: string; numero?: number; total?: number;
	reflexion?: number; compteA?: number; explication?: string; palette?: string; indice?: boolean; appel?: string; defi?: Defi}> = ({
	emojis, reponse, categorie, consigne = 'Devine !', numero, total, reflexion = 3, compteA = 1.4, explication, palette, indice, appel = 'Ta réponse en commentaire', defi}) => {
	usePoliceEmojis();
	const t = useT(), revele = compteA + reflexion, apres = t >= revele, J = scene(palette, numero), d = t - revele;
	const d0 = defi ? -0.4 : 0, kt = ressort(t, d0 - 0.2, 200, 14);
	// pendant qu'on cherche, chaque objet saute à son tour (on les lit l'un après l'autre) et la caméra s'approche ; à la réponse, tous sautent
	const u = t - compteA, cherche = u >= 0 && !apres, tour = cherche ? Math.floor(u / 0.55) % emojis.length : -1, elan = cherche ? Math.sin(Math.PI * borne((u % 0.55) / 0.55)) : 0;
	// les objets grossissent un peu pendant qu'on cherche ; eux seuls : un décor qui grossit se repeint à chaque image (le montage prenait deux fois plus de temps)
	const approche = cherche ? doux(u / reflexion) : apres ? 1 - borne(d / 0.4) : 0;
	// 3.17 (audit) : le défi « Tu fais N/N ? » est sous les onglets de l'application (190 px) et prend la place de l'étiquette ;
	// sans défi, l'étiquette est elle aussi sous les onglets (190)
	const dy = defi ? 70 : 40;
	const monte = apres ? rebond(borne((d - 0.05) / 0.5)) : 0, T = rangerTuiles(reponse), grandit = Math.min(1.42, 826 / T.l, 172 / T.h);
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="trouve" />
			<AbsoluteFill style={{transform: secousse(d, 0.7) || undefined, transformOrigin: '50% 38%'}}>
				<FondEmojis palette={palette} numero={numero} />
				<Scene3D emojis={emojis} J={J} y={836 + dy} deja={!!defi} tour={tour} elan={elan} approche={approche} saut={d} />
			</AbsoluteFill>
			{defi && <BandeauDefi defi={defi} encre={J.encre} />}
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER}}>
				{!defi && <div style={{position: 'absolute', top: 190, transform: `scale(${kt.toFixed(4)})`}}>
					<Plaque J={J} contenu={{padding: '9px 34px 12px'}}><span style={{fontFamily: LILITA_E, fontWeight: 900, fontSize: 38, letterSpacing: 2, color: '#fff', textTransform: 'uppercase'}}>{numero ? `${numero}${total ? '/' + total : ''} · ` : ''}{categorie}</span></Plaque>
				</div>}
				<div style={{position: 'absolute', top: 218 + dy, height: 150, display: 'grid', placeItems: 'center'}}><TitreRelief texte={consigne} t={t + (defi ? 0.7 : 0.3)} taille={consigne.length > 24 ? 84 : consigne.length > 16 ? 100 : 124} l={1000} cote={ton(J.mur, 0.32, 1.1)} /></div>
				<div style={{position: 'absolute', top: 852 + dy, zIndex: 3}}><Chrono t={t} debut={compteA} duree={reflexion} J={J} taille={224} /></div>
				{/* les tuiles : sous le chronomètre pendant qu'on cherche, elles montent et grandissent quand la réponse tombe */}
				<div style={{position: 'absolute', top: 1092 + dy, height: 160, display: 'grid', placeItems: 'center', transform: `translateY(${(-190 * monte).toFixed(1)}px) scale(${(1 + (grandit - 1) * monte).toFixed(4)})`, zIndex: 4}}><Cases reponse={reponse} indice={indice ? compteA + reflexion / 2 : null} revele={revele + 0.02} J={J} /></div>
				{/* l'explication, au-dessus des sous-titres (la voix la dit : en bas, les sous-titres la cachaient) */}
				{explication && apres && <div style={{position: 'absolute', top: 1080 + dy, opacity: borne((d - 0.55) / 0.12), transform: `translateY(${(70 * (1 - rebond(borne((d - 0.55) / 0.45)))).toFixed(1)}px)`}}>
					<Boite3D nom="enseigne" l={920} e={0.7} teintes={[J.vif, '#fff6e2']} minH={130} contenu={{padding: '22px 46px 28px'}}><span style={{color: J.encre, fontWeight: 900, fontSize: explication.length > 60 ? 40 : 48, lineHeight: 1.16, textAlign: 'center', textWrap: 'balance'} as React.CSSProperties}>{explication}</span></Boite3D>
				</div>}
				{!apres && <div style={{position: 'absolute', top: 1266 + dy,
					// 3.18 (audit : le sous-titre de la question se posait sur ce bouton) : il arrive après le dernier mot dit, une fois
					// les sous-titres partis (ils restent 0,6 s au plus après le dernier mot, moteur/src/Film.tsx)
					opacity: entre(t, compteA + 0.65, compteA + 0.95), transform: `scale(${(1 + 0.03 * Math.sin(t * 8)).toFixed(4)})`}}><Plaque J={J}><span style={{color: '#fff', fontWeight: 800, fontSize: 44}}>{appel}</span></Plaque></div>}
			</AbsoluteFill>
			<Confettis t={d} y={1000} couleurs={[J.vif, '#ffffff', J.second, VERT, '#ff5d73']} />
		</AbsoluteFill>
	);
};

/** l'ouverture obligatoire (comme un quiz) : « Tu fais 5/5 ? », avec le vrai nombre de devinettes, dès l'image 0.
 *  Les objets autour sont neutres : jamais ceux d'une devinette (ce serait un indice). */
export const IntroEmojis: React.FC<{total: number; defi?: string; theme?: string; reflexion?: number; palette?: string; decor?: string[]; pique?: string}> = ({total, defi, theme, reflexion = 3, palette = 'braise', pique, decor = ['🤔', '🧠', '⏱️', '🎯', '🔥', '✨', '😎', '🤯']}) => {
	usePoliceEmojis();
	// 3.12 : tout est déjà là à l'image 0 (recettes/accroche.md)
	const t = useT(), k = ressort(t, -0.4, 200, 12), k2 = ressort(t, -0.25), J = scene(palette), P: [number, number, number, boolean][] = [[170, 1770, 290, true], [914, 1774, 290, true], [372, 1640, 200, true], [716, 1636, 200, true], [132, 420, 190, false], [950, 410, 200, false]];
	const chute = (i: number) => { const v = borne((t + 0.24 - i * 0.05) / 0.5), e = v < 1 ? 0 : 0.07 * Math.exp(-(t - 0.26 - i * 0.05) * 9) * Math.sin((t - 0.26 - i * 0.05) * 26); return `translateY(${(-150 * (1 - v) * (1 - v)).toFixed(1)}px) scale(${(1 + e).toFixed(4)}, ${(1 - e).toFixed(4)}) rotate(${(1.5 * Math.sin(t * 1.7 + i)).toFixed(2)}deg)`; }, taille = total >= 10 ? 280 : 370;
	return (
		<AbsoluteFill>
			<FondEmojis palette={palette} />
			{decor.slice(0, P.length).map((e, i) => { const [x, y, c, sol] = P[i], b = sol ? 34 * Math.abs(Math.sin(t * 4.2 + i * 1.3)) * Math.exp(-t * 0.5) : 0; return <div key={i} style={{position: 'absolute', left: x, top: y, width: 0, height: 0}}>{sol && <OmbreSol l={c * 0.7} h={c * 0.12} force={0.55 - b / 120} />}<div style={{position: 'absolute', left: -c / 2, top: (sol ? -c * 0.955 - b : -c / 2 + 14 * Math.sin(t * 2 + i)), transform: `rotate(${(9 * Math.sin(t * 1.5 + i * 2)).toFixed(2)}deg)`}}><EmojiCouleur e={e} taille={c / 1.12} /></div></div>; })}
			<AbsoluteFill style={{alignItems: 'center', textAlign: 'center', fontFamily: INTER}}>
				{theme && <div style={{position: 'absolute', top: 196, transform: `scale(${k2.toFixed(3)})`}}><Plaque J={J} teinte={J.vif}><span style={{fontFamily: LILITA_E, fontWeight: 900, fontSize: 42, letterSpacing: 2, color: J.survif, textTransform: 'uppercase'}}>{theme}</span></Plaque></div>}
				<div style={{position: 'absolute', top: theme ? 340 : 300, transform: `scale(${(0.9 + 0.1 * k).toFixed(4)})`}}><Relief texte={defi || 'Tu fais'} taille={(defi || '').length > 12 ? 104 : 150} cote={ton(J.mur, 0.32, 1.1)} /></div>
				<div style={{position: 'absolute', top: theme ? 520 : 480, display: 'flex', alignItems: 'center'}}>{[String(total), '/', String(total), '?'].map((x, i) => <span key={i} style={{display: 'inline-block', transformOrigin: '50% 90%', transform: chute(i), margin: i === 3 ? '0 0 0 26px' : i === 1 ? '0 -22px 0 10px' : 0}}><Relief texte={x} taille={taille} couleur={i === 3 ? '#ffffff' : J.vif} cote={i === 3 ? ton(J.mur, 0.32, 1.1) : undefined} ep={Math.round(taille * 0.13)} ombre={42} /></span>)}</div>
				<div style={{position: 'absolute', top: 976}}>{pique ? <PiqueDefi total={total} pique={pique} regle="" k={k2} fond={J.vif} encre={J.encre} police={LILITA_E} /> : <PiqueDefi total={total} regle={`${total} devinettes · ${reflexion} secondes chacune`} k={k2} encre={J.encre} />}</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

/** la fin : « Combien tu en as eu ? », avec le récapitulatif des devinettes (on revient en arrière pour revoir) */
export const FinEmojis: React.FC<{manches?: {emojis: string[]; reponse: string}[]; texte?: string; sous?: string; palette?: string}> = ({manches = [], texte = 'Combien tu en as eu ?', sous = 'Dis-le en commentaire', palette = 'nuit'}) => {
	usePoliceEmojis();
	const t = useT(), k2 = ressort(t, 0.1), J = scene(palette), tour = t > 1.4 && manches.length ? Math.floor((t - 1.4) / 0.6) % manches.length : -1, h = Math.min(132, (640 - 14 * (manches.length - 1)) / Math.max(1, manches.length));
	return (
		<AbsoluteFill>
			<FondEmojis palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{position: 'absolute', top: 200, height: 260, display: 'grid', placeItems: 'center'}}><TitreRelief texte={texte} t={t + 0.5} taille={texte.length > 24 ? 104 : 122} cote={ton(J.mur, 0.32, 1.1)} /></div>
				<div style={{position: 'absolute', top: 486, opacity: k2, transform: `translateY(${((1 - k2) * 30).toFixed(1)}px)`}}><Plaque J={J} teinte={J.vif} contenu={{padding: '14px 46px 18px'}}><span style={{fontWeight: 900, fontSize: 52, color: J.survif}}>{sous}</span></Plaque></div>
				<div style={{position: 'absolute', top: 640, display: 'flex', flexDirection: 'column', gap: 14}}>
					{manches.map((m, i) => {
						const km = ressort(t, 0.15 + i * 0.14), vu = tour === i ? Math.sin(Math.PI * borne(((t - 1.4) % 0.6) / 0.6)) : 0, c = h * 0.76;
						return (
							<div key={i} style={{position: 'relative', width: 860, height: h, transform: `translateX(${((1 - km) * (i % 2 ? 300 : -300)).toFixed(1)}px) scale(${(1 + 0.035 * vu).toFixed(4)})`, opacity: Math.min(1, km * 1.5)}}>
								<Piece nom="panneau" l={860} h={h} e={0.5} teintes={['#fff6e2']} />
								<div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', gap: 16, padding: '0 30px 0 22px'}}>
									<div style={{position: 'relative', width: h * 0.56, height: h * 0.56, flex: 'none'}}><Piece nom="pastille" l={h * 0.56} h={h * 0.56} teintes={[J.vif]} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: J.survif, fontWeight: 900, fontSize: h * 0.3}}>{i + 1}</div></div>
									<div style={{flex: 'none', display: 'flex', gap: 4}}>{m.emojis.map((e, j) => <EmojiCouleur key={j} e={e} taille={(m.emojis.length > 4 ? c * 0.78 : c) / 1.12} />)}</div>
									<div style={{flex: 1, textAlign: 'right', fontWeight: 900, fontSize: m.reponse.length > 18 ? 38 : m.reponse.length > 12 ? 46 : 54, lineHeight: 1.05, color: J.encre}}>{m.reponse}</div>
								</div>
							</div>
						);
					})}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
