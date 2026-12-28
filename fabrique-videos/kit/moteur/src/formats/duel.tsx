// « A contre B » : une arène, deux colonnes, 3 ou 4 critères dont les jauges se remplissent, de VRAIES valeurs vérifiées
// (recettes/faits.md), puis le vainqueur (ou « à toi de juger »). Un seul plan pour tout le duel : les critères arrivent
// aux temps donnés (temps du plan, 0 = début du plan), calés sur la voix (phrases.txt).
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : une arène en vraie 3D. Chaque point gagné fait monter la colonne du
// gagnant et descendre l'autre : on voit d'un coup d'œil qui mène. Les valeurs sont sur un vrai tableau des scores. Aucun halo.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, entre, media, nombreFr} from './base';
import {EmojiCouleur} from './emojis';
import {ACCENT, SUR_ACCENT} from '../identite';
import {HAUT_PHOTO, pousse} from '../mouvement';
import {OBJETS, borne, doux, pose, rebond, secousse} from '../vie';
import {Emo, OmbreSol, Piece, Relief, TitreRelief, encreSur, fichierEmo, lch, melange, ton} from '../relief';
import {PIECES} from '../pieces';
import {Accessoires, Confettis, Plaque, PlateauJeu} from './jeu';

type Dessin = React.ReactNode | ((t: number) => React.ReactNode) | string;
/** un côté du duel. couleurs = [lumière, couleur, ombre] ; dessin : SVG centré sur 0,0 (environ ±220), ou le nom d'un
 *  dessin prêt (DESSINS_DUEL) ; src : une vraie image (dans medias/) ; emoji : un objet en relief (outils/objets.py --chercher) */
export type Combattant = {nom: string; sous?: string; dessin?: Dessin; src?: string; emoji?: string; couleurs?: [string, string, string]};
/** un critère. gauche / droite : les vraies valeurs (nombres) ; texteGauche / texteDroite : ce qu'on écrit à la place du nombre
 *  (« 150 à 250 kg ») ou un critère sans nombre (« en groupe ») ; egal : une phrase au centre, sans barres (« les sources ne
 *  sont pas d'accord ») ; environ : « ≈ » devant ; gagnant : qui prend le point (rien = personne). */
export type CritereDuel = {nom: string; t: number; gauche?: number; droite?: number; unite?: string; environ?: boolean; decimales?: number;
	texteGauche?: string; texteDroite?: string; egal?: string; gagnant?: 'gauche' | 'droite' | null};
/** gagnant : 'juger' = « À TOI DE JUGER » (quand rien ne permet de trancher honnêtement), 'egal' = « ÉGALITÉ » */
export type VerdictDuel = {t: number; gagnant: 'gauche' | 'droite' | 'egal' | 'juger'; texte?: string; sous?: string};

const COULEURS_G: [string, string, string] = ['#ffcf5c', '#d9881c', '#5a2c06'];
const COULEURS_D: [string, string, string] = ['#ff9a3c', '#e2580c', '#4a1400'];
/** les combattants prêts : un nom, son objet en 3D */
export const DESSINS_DUEL: Record<string, string> = {lion: '🦁', tigre: '🐯'};

/** un combattant, debout sur sa colonne (ses pieds en (0, 0)) : son objet en 3D, sa vraie image dans un cadre, ou le dessin écrit pour la vidéo */
const Portrait: React.FC<{c: Combattant; t: number; taille: number; cadre: string}> = ({c, t, taille, cadre}) => {
	const pret = typeof c.dessin === 'string' ? DESSINS_DUEL[c.dessin] : undefined, d = pret ? undefined : c.dessin, st: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO}, e = pret || c.emoji || '❔';
	if (c.src) return (
		<Piece nom="vitrine" l={taille} h={taille} e={0.66} teintes={['#ffffff', cadre]} fond={<div style={{position: 'absolute', inset: 0, background: '#120d1c'}}>
			{/\.(mp4|webm|mov)$/i.test(c.src) ? <OffthreadVideo src={media(c.src)} muted style={st} /> : <Img src={media(c.src)} style={{...st, transform: `scale(${(1.08 + pousse(t, 0.01)).toFixed(5)})`}} />}</div>} />);
	if (d) return <svg width={taille} height={taille} viewBox="-230 -230 460 460" style={{overflow: 'visible', filter: 'drop-shadow(0 16px 8px rgba(10,5,24,.32))'}}>{typeof d === 'function' ? (d as (t: number) => React.ReactNode)(t) : d}</svg>;
	return fichierEmo(e) ? <Emo e={e} taille={taille} /> : <div style={{width: taille, height: taille, display: 'grid', placeItems: 'end center'}}><EmojiCouleur e={e} taille={taille * 0.82} /></div>;
};
/** la colonne d'un camp : elle monte et descend comme un piston, son pied caché derrière le tableau ; le nom est écrit dessus */
const COL = PIECES.colonne, KC = 0.95;
const Colonne: React.FC<{x: number; y: number; camp: string; nom: string; sous?: string; eteint: number}> = ({x, y, camp, nom, sous, eteint}) => {
	const c = melange(camp, '#3a3444', 0.8 * eteint), encre = encreSur(c), corps = Math.min(58, Math.floor(400 / (0.68 * nom.length)));
	return (
		<div style={{position: 'absolute', left: x - COL.pied![0] * KC, top: y - (COL.dessus as number[])[1] * KC, width: COL.l * KC, height: COL.h * KC}}>
			<Piece nom="colonne" l={COL.l * KC} h={COL.h * KC} teintes={[c, melange(c, '#ffffff', 0.55)]} />
			<div style={{position: 'absolute', left: 0, width: COL.l * KC, top: (COL.dessus as number[])[1] * KC + 52, textAlign: 'center', fontFamily: INTER, color: encre}}>
				<div style={{fontWeight: 900, fontSize: corps, letterSpacing: 2, textTransform: 'uppercase', lineHeight: 1.05, whiteSpace: 'nowrap'}}>{nom}</div>
				{sous && <div style={{fontWeight: 700, fontSize: 27, opacity: 0.86, marginTop: 1, whiteSpace: 'nowrap'}}>{sous}</div>}
			</div>
		</div>
	);
};

const TABLEAU = {haut: 952, gauche: 40, large: 930};   // les valeurs de droite s'arrêtent avant les boutons des applications (x < 950)
/** le duel entier. suspense : le moment où « VAINQUEUR ? » arrive (pendant la pause de la voix « Alors, qui gagne ? »). */
export const Duel: React.FC<{gauche: Combattant; droite: Combattant; criteres: CritereDuel[]; titre?: string; mot?: string; suspense?: number; verdict?: VerdictDuel}> = ({gauche, droite, criteres, titre, mot = 'contre', suspense, verdict}) => {
	const t = useT(), G = gauche.couleurs || COULEURS_G, D = droite.couleurs || COULEURS_D, campG = ton(G[1], Math.min(0.68, Math.max(0.5, lch(G[1])[0])), 1.05), campD = ton(D[1], Math.min(0.64, Math.max(0.46, lch(D[1])[0])), 1.05);
	const kg = ressort(t, -0.5, 180, 16), kd = ressort(t, -0.45, 180, 16), kv = ressort(t, -0.35, 260, 18), kt = ressort(t, -0.6);
	// 3.33 : dès la première image, tout est là (les deux, le « VS », ce qui va être comparé) ; seul le choc bouge, pendant 0,4 s
	const choc = t < 0.4 ? Math.sin(t * 90) * 14 * (0.4 - t) / 0.4 : 0;
	const fini = verdict && t >= verdict.t, attente = suspense != null && t >= suspense && !fini;
	const gagne = (cote: 'gauche' | 'droite') => fini && verdict!.gagnant === cote, perd = (cote: 'gauche' | 'droite') => fini && (verdict!.gagnant === 'gauche' || verdict!.gagnant === 'droite') && verdict!.gagnant !== cote;
	// 3.34 : chaque point gagné est un coup : les deux se jettent l'un sur l'autre et l'image tremble. Entre deux coups, ils se tiennent en garde
	// et feintent, chacun son tour. Rien ne dit qui gagne avant que la voix ne le dise
	const coups = criteres.filter((c) => c.gagnant).map((c) => ({t: c.t + 1.15, g: c.gagnant as 'gauche' | 'droite'})), points = (cote: 'gauche' | 'droite') => coups.filter((c) => c.g === cote && t >= c.t).length;
	const dernier = coups.filter((c) => t >= c.t - 0.22).pop(), uc = dernier ? t - dernier.t : 9, assaut = uc < 0 ? doux((uc + 0.22) / 0.22) : uc < 0.5 ? 1 - pose(uc / 0.4) : 0;
	const garde = (cote: 'gauche' | 'droite') => { const h = (t * 0.42 + (cote === 'gauche' ? 0 : 0.5)) % 1, f = h < 0.1 ? doux(h / 0.1) : h < 0.3 ? 1 - doux((h - 0.1) / 0.2) : 0; return (cote === 'gauche' ? 1 : -1) * (20 * f * (fini ? 0 : 1) + 58 * assaut) + (uc >= 0 && uc < 0.6 && dernier!.g !== cote ? (cote === 'gauche' ? -1 : 1) * 46 * Math.sin(Math.PI * borne(uc / 0.6)) : 0); };
	// la hauteur des colonnes : un point fait monter la sienne et descendre l'autre ; pendant le suspense, elles hésitent ; au verdict, tout se joue
	const vf = fini ? rebond(borne((t - verdict!.t) / 0.55)) : 0, avance = coups.reduce((s, c) => s + (c.g === 'gauche' ? 1 : -1) * 19 * rebond(borne((t - c.t) / 0.45)), 0), hesite = attente ? 30 * Math.sin((t - suspense!) * 7) * doux((t - suspense!) / 0.4) : 0;
	const hauteur = (cote: 'gauche' | 'droite') => { const sg = cote === 'gauche' ? 1 : -1, base = Math.max(-38, Math.min(38, sg * avance)) + sg * hesite; return base * (1 - vf) + vf * (gagne(cote) ? 46 : perd(cote) ? -128 : 0); };
	const recul = 1.05 - 0.05 * doux(t / Math.max(1.2, criteres[0]?.t ?? 2)) + (attente || fini ? 0.025 * doux((t - (suspense ?? verdict!.t)) / 1.2) : 0);
	const impact = secousse(uc, 0.9) || (fini ? secousse(t - verdict!.t - 0.05, 1.3) : ''), score = coups.length > 0 && t >= coups[0].t;
	const g = gauche.nom.toUpperCase(), d = droite.nom.toUpperCase(), affiche = titre || `${g} ${mot.toLowerCase()} ${d}`;
	const tampon = fini ? (verdict!.texte || (verdict!.gagnant === 'juger' ? 'À TOI DE JUGER' : verdict!.gagnant === 'egal' ? 'ÉGALITÉ' : 'VAINQUEUR : ' + (verdict!.gagnant === 'gauche' ? g : d))) : 'VAINQUEUR ?';
	const ks = fini ? ressort(t, verdict!.t, 300, 14) : ressort(t, suspense ?? 0, 200, 10), H = 440, n = criteres.length;
	const place = H - 62 - 6 * n, G1 = criteres.map((c, i) => pose((t - c.t) / 0.45) * (1 - pose((t - (criteres[i + 1]?.t ?? suspense ?? verdict?.t ?? 1e9)) / 0.45))), libre = Math.max(0, 1 - G1.reduce((x, y) => x + y, 0));
	// le tableau est toujours plein : quand aucun critère n'est en grand, les lignes se partagent toute la hauteur
	const serre = n > 3 ? 64 : 84, petit = serre + libre * (place / n - serre), grand = place - (n - 1) * serre;
	const sol = ton(melange(campG, campD, 0.5), 0.44, 0.7), Y = 774, X = {gauche: 268, droite: 812} as const, fonce = ton(melange(campG, campD, 0.5), 0.33, 0.62);
	const chiffre = (cote: 'gauche' | 'droite', camp: string) => <div style={{position: 'relative', width: 92, height: 100, transform: `scale(${(1 + (dernier && dernier.g === cote && uc >= 0 ? 0.42 * (1 - pose(uc / 0.55)) : 0)).toFixed(4)})`}}><Piece nom="tuile" l={92} h={100} e={0.5} teintes={[camp]} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 66, color: encreSur(camp)}}>{points(cote)}</div></div>;
	return (
		<AbsoluteFill style={{background: '#140b05', overflow: 'hidden', transform: `translate(${choc}px, ${choc * 0.4}px) ${impact} scale(${recul.toFixed(5)})`, transformOrigin: '540px 190px'}}>
			<PlateauJeu nom="duel" teintes={[sol, ton(campG, lch(campG)[0] - 0.05, 1), ton(campD, lch(campD)[0] - 0.05, 1), '#f4e3b8']} />
			{([['gauche', gauche, campG, kg] as const, ['droite', droite, campD, kd] as const]).map(([cote, c, camp, k]) => {
				const y = Y - hauteur(cote) + (1 - Math.min(1, k)) * 420, eteint = perd(cote) ? borne((t - verdict!.t) / 0.3) : 0, T = 420, qui = cote === 'gauche' ? 0 : 1;
				return (
					<React.Fragment key={cote}>
						<Colonne x={X[cote]} y={y} camp={camp} nom={c.nom} sous={c.sous} eteint={eteint} />
						<div style={{position: 'absolute', left: X[cote], top: y, width: 0, height: 0}}>
							<OmbreSol l={T * 0.72} h={46} force={0.5} style={{top: -30}} />
							<div style={{position: 'absolute', left: -T / 2, top: -T + 12, width: T, height: T, transformOrigin: '50% 97%', filter: eteint ? `grayscale(${(0.9 * eteint).toFixed(2)}) brightness(${(1 - 0.4 * eteint).toFixed(2)})` : undefined,
								transform: `translate(${garde(cote).toFixed(2)}px, ${(-7 * Math.abs(Math.sin(t * 2.1 + qui * 1.2)) - (gagne(cote) ? 40 * Math.abs(Math.sin((t - verdict!.t) * 5)) * Math.exp(-(t - verdict!.t) * 1.2) : 0)).toFixed(2)}px) rotate(${((1 - k) * (qui ? 30 : -30) + (attente ? Math.sin(t * 40 + qui) * 1.6 : 0) + (qui ? -1 : 1) * 9 * assaut + (perd(cote) ? (qui ? 9 : -9) * eteint : 0)).toFixed(2)}deg) scale(${((1 + 0.015 * Math.sin(t * 2.5 + qui * 2)) * (1 + 0.05 * vf * (gagne(cote) ? 1 : 0))).toFixed(4)})`}}>
								<Portrait c={c} t={t} taille={T} cadre={melange(camp, '#ffffff', 0.6)} />
								{gagne(cote) && <div style={{position: 'absolute', left: T / 2 - 105, top: -72, transform: `translateY(${((1 - ressort(t, verdict!.t + 0.3, 200, 9)) * -420 + Math.sin(t * 4) * 5).toFixed(1)}px) rotate(${qui ? 8 : -8}deg)`}}><Emo e="👑" taille={210} /></div>}
							</div>
						</div>
					</React.Fragment>
				);
			})}
			{/* « VS » en métal, au milieu : il grossit à chaque coup */}
			{!fini && <div style={{position: 'absolute', left: 540, top: 590, width: 0, height: 0, opacity: Math.min(1, kv * 3), transform: `scale(${(1 + 1.6 * (1 - kv) + 0.03 * Math.sin(t * 3.2) + 0.4 * (uc >= 0 ? 1 - pose(uc / 0.4) : 0)).toFixed(4)}) rotate(${((1 - kv) * -30 - 6 + 3 * Math.sin(t * 1.7)).toFixed(2)}deg)`}}><div style={{position: 'absolute', left: -200, width: 400, top: -95, display: 'flex', justifyContent: 'center'}}><Relief texte="VS" taille={150} matiere="metal" couleur="#ffcf4a" ep={20} ombre={18} /></div></div>}
			{fini && verdict!.gagnant !== 'juger' && <Confettis t={t - verdict!.t} x={gagne('gauche') ? X.gauche : gagne('droite') ? X.droite : 540} y={470} n={86} force={1.15} couleurs={[campG, campD, '#ffffff', ACCENT]} />}
			{/* le tableau des scores */}
			<div style={{position: 'absolute', left: TABLEAU.gauche, top: TABLEAU.haut, width: TABLEAU.large, height: H}}>
				<Piece nom="vitrine" l={TABLEAU.large} h={H} e={0.62} teintes={['#ffffff', fonce]} fond={<div style={{position: 'absolute', inset: 0, background: ton(fonce, 0.27, 0.8)}} />} />
				<div style={{position: 'absolute', left: 42, right: 42, top: 30, height: H - 60}}>
					{criteres.map((c, i) => <LigneCritere key={i} c={c} t={t} G={campG} D={campD} fond={fonce} g={G1[i]} petit={petit} grand={grand} />)}
				</div>
				{/* le score, dès le premier point, posé sur le bord du tableau */}
				{score && <div style={{position: 'absolute', left: TABLEAU.large / 2 + 35 - 110, width: 220, top: -76, display: 'flex', justifyContent: 'center', gap: 16, transform: `scale(${rebond(borne((t - coups[0].t) / 0.4)).toFixed(4)})`}}>{chiffre('gauche', campG)}{chiffre('droite', campD)}</div>}
			</div>
			<Accessoires sol={1790} liste={OBJETS.filter((e) => ![gauche, droite].some((c) => e === (c.emoji || (typeof c.dessin === 'string' ? DESSINS_DUEL[c.dessin] : ''))))} />
			{/* le titre ; au suspense puis au verdict, il laisse la place à la réponse */}
			{!(attente || fini) ? <div style={{position: 'absolute', top: 196, left: 0, width: 1080, display: 'flex', justifyContent: 'center', transform: `translateY(${((1 - kt) * -90).toFixed(1)}px)`, opacity: Math.min(1, kt * 2)}}><TitreRelief texte={affiche} t={t + 1} taille={Math.min(118, Math.floor(1840 / Math.max(10, affiche.length)))} l={1010} pas={0} cote={fonce} forts={[]} /></div>
				: <div style={{position: 'absolute', top: fini ? 186 : 196, left: 0, width: 1080, display: 'flex', justifyContent: 'center', transform: `scale(${(fini ? 1.9 - 0.9 * ks : 0.6 + 0.4 * ks).toFixed(4)}) rotate(${(-2.4 + (attente ? 1.2 * Math.sin(t * 9) : 0)).toFixed(2)}deg)`, opacity: Math.min(1, ks * 2)}}>
					<Plaque teinte={fini ? ACCENT : '#ffffff'} e={0.62} contenu={{padding: '18px 48px 26px', flexDirection: 'column'}}>
						<span style={{fontFamily: INTER, fontWeight: 900, fontSize: Math.min(82, Math.floor(1420 / tampon.length)), letterSpacing: 0, lineHeight: 1.05, color: fini ? SUR_ACCENT : '#15101f', whiteSpace: 'nowrap', textAlign: 'center', display: 'block'}}>{tampon}</span>
						{fini && verdict!.sous && <span style={{fontFamily: INTER, fontWeight: 800, fontSize: 34, lineHeight: 1.15, color: SUR_ACCENT, display: 'block', textAlign: 'center', marginTop: 4}}>{verdict!.sous}</span>}
					</Plaque>
				</div>}
		</AbsoluteFill>
	);
};

/** un critère, sur le tableau. 3.34 : celui dont on parle prend toute la place (grandes valeurs, grosses jauges), puis il se range en petit
 *  au-dessus ou au-dessous du suivant : on lit de loin, et l'image change à chaque critère. `g` : 0 = rangé, 1 = en grand */
const LigneCritere: React.FC<{c: CritereDuel; t: number; G: string; D: string; fond: string; g: number; petit: number; grand: number}> = ({c, t, G, D, fond, g, petit, grand}) => {
	const p = pose((t - c.t - 0.2) / 0.95), vu = t >= c.t - 0.05, H = petit + (grand - petit) * g, L = TABLEAU.large - 84, clair = '#ffffff';
	const chiffres = c.gauche != null && c.droite != null, max = chiffres ? Math.max(c.gauche!, c.droite!) : 1;
	const val = (v?: number, txt?: string) => txt ? txt : v == null ? '' : `${c.environ ? '≈ ' : ''}${nombreFr(p >= 1 ? v : v * p, c.decimales || 0)}${c.unite ? ' ' + c.unite : ''}`;
	const point = (cote: 'gauche' | 'droite') => c.gagnant === cote && t > c.t + 1.15, kp = ressort(t, c.t + 1.15, 260, 10);
	// la place du nom (au milieu quand la ligne est rangée, au-dessus quand elle est en grand) et celle des valeurs
	const nomL = Math.min(330, 40 + c.nom.length * 17), corps = 30 + 8 * g, yv = petit * 0.12 + (grand * 0.27 - petit * 0.12) * g, barre = 14 + 34 * g, yb = petit * 0.7 + (grand * 0.72 - petit * 0.7) * g;
	const finale = (v?: number, txt?: string) => txt || (v == null ? '' : `${c.environ ? '≈ ' : ''}${nombreFr(v, c.decimales || 0)}${c.unite ? ' ' + c.unite : ''}`);
	const place = (cote: 'gauche' | 'droite') => L / 2 - 12 - (1 - g) * nomL / 2 - (c.gagnant === cote ? 40 + 34 * g : 0);
	const taille = (cote: 'gauche' | 'droite', s: string) => Math.min(petit * 0.44 + (92 - petit * 0.44) * g, place(cote) / Math.max(1, 0.58 * s.length));
	const valeur = (cote: 'gauche' | 'droite', v?: number, txt?: string) => { const s = finale(v, txt), f = taille(cote, s), perd = c.gagnant && t > c.t + 1.15 && c.gagnant !== cote; return (
		<div style={{position: 'absolute', top: yv, height: (grand * 0.38 - petit * 0.5) * g + petit * 0.5, [cote === 'gauche' ? 'left' : 'right']: 0, display: 'flex', alignItems: 'center', gap: 12, flexDirection: cote === 'gauche' ? 'row' : 'row-reverse', fontWeight: 900, fontSize: f, lineHeight: 1, letterSpacing: -1, color: clair, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
			opacity: (txt ? borne((t - c.t - 0.12) / 0.15) : 1) * (perd ? 0.55 : 1), transform: `translateX(${((txt ? 1 - pose((t - c.t - 0.1) / 0.5) : 0) * (cote === 'gauche' ? -90 : 90)).toFixed(2)}px) scale(${(1 + (point(cote) ? 0.16 * Math.sin(Math.PI * borne((t - c.t - 1.15) / 0.35)) : 0)).toFixed(4)})`, transformOrigin: cote === 'gauche' ? '0 50%' : '100% 50%'} as React.CSSProperties}>
			<span>{val(v, txt)}</span>
			{point(cote) && <span style={{background: ACCENT, color: SUR_ACCENT, fontSize: 24 + 14 * g, borderRadius: 12 + 4 * g, padding: '3px 13px 5px', letterSpacing: 0, boxShadow: `0 ${(3 + 3 * g).toFixed(0)}px 0 ${ton(ACCENT, lch(ACCENT)[0] - 0.2, 0.9)}`, transform: `scale(${kp.toFixed(3)}) translateY(${((1 - kp) * 20).toFixed(1)}px)`}}>+1</span>}
		</div>); };
	// la jauge : une rainure creusée dans le tableau, un tube brillant qui y glisse depuis le milieu. Peint une fois (en grand), puis seulement étiré en hauteur
	const LJ = L / 2 - 8, HJ = 48, jauge = (cote: 'gauche' | 'droite', v: number, camp: string) => (
		<div style={{position: 'absolute', top: yb, [cote === 'gauche' ? 'left' : 'right']: 0, width: LJ, height: HJ, transformOrigin: '50% 0', transform: `scaleY(${(barre / HJ).toFixed(4)})`, borderRadius: 24, overflow: 'hidden', background: ton(fond, 0.17, 0.7), boxShadow: `inset 0 5px 8px rgba(0,0,0,.55), 0 2px 0 ${ton(fond, 0.5, 0.8)}`} as React.CSSProperties}>
			<div style={{position: 'absolute', left: 0, top: 0, transform: `translateX(${((cote === 'gauche' ? 1 : -1) * LJ * (1 - (v * p) / max)).toFixed(2)}px)`}}><Piece nom="tube" l={LJ} h={HJ} e={0.58} teintes={[camp]} /></div>
		</div>
	);
	return (
		<div style={{position: 'relative', height: H, marginBottom: 6, fontFamily: INTER, opacity: vu ? 1 : 0.55}}>
			<div style={{position: 'absolute', inset: '-2px -18px 0', borderRadius: 24, background: ton(fond, 0.4, 0.85), opacity: g, boxShadow: `inset 0 2px 0 ${ton(fond, 0.52, 0.8)}, 0 6px 0 rgba(0,0,0,.28)`}} />
			<div style={{position: 'absolute', top: petit * 0.18 + (grand * 0.07 - petit * 0.18) * g, left: 0, width: L, textAlign: 'center', fontWeight: 800, fontSize: corps, lineHeight: 1.1, letterSpacing: 3, textTransform: 'uppercase', color: '#f6e6cf', whiteSpace: 'nowrap'}}>{c.nom}</div>
			{!vu ? (['gauche', 'droite'] as const).map((cote, i) => <div key={cote} style={{position: 'absolute', top: petit * 0.1, [cote === 'gauche' ? 'left' : 'right']: 10, fontWeight: 900, fontSize: petit * 0.46, lineHeight: 1.1, color: clair, transform: `scale(${(1 + 0.1 * Math.sin(t * 4 + i)).toFixed(4)})`} as React.CSSProperties}>?</div>)
				: c.egal && !chiffres ? <div style={{position: 'absolute', top: petit * 0.5 + (grand * 0.42 - petit * 0.5) * g, left: 0, width: L, textAlign: 'center', fontWeight: 800, fontSize: Math.min(28 + 26 * g, L / (0.56 * c.egal.length)), lineHeight: 1.1, color: clair, opacity: borne((t - c.t - 0.15) / 0.2), transform: `scale(${(0.8 + 0.2 * pose((t - c.t - 0.15) / 0.4)).toFixed(4)})`}}>{c.egal}</div>
					: <>{valeur('gauche', c.gauche, c.texteGauche)}{valeur('droite', c.droite, c.texteDroite)}{chiffres && c.egal && g > 0.5 && <div style={{position: 'absolute', top: grand * 0.61, left: 0, width: L, textAlign: 'center', fontWeight: 800, fontSize: 24, color: clair, opacity: entre(t, c.t + 1.1, c.t + 1.4)}}>{c.egal}</div>}</>}
			{chiffres && <>{jauge('gauche', c.gauche!, G)}{jauge('droite', c.droite!, D)}</>}
		</div>
	);
};
