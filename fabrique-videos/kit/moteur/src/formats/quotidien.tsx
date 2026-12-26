// « Le pourquoi du quotidien » (`lepourquoi`, 3.18) : une chose que tout le monde a, vit ou connaît (la paupière qui saute, les
// doigts fripés dans le bain, le petit trou du capuchon de stylo…) et que presque personne ne sait expliquer. Un visage rond
// dessiné vit la chose, un titre fixe en haut dit la question pendant toute la vidéo, avec une barre qui avance jusqu'à la
// réponse ; des étiquettes de partie (« ÇA A UN NOM », « CE QUI SE PASSE », « POURQUOI ») rythment l'explication, et des tuiles
// d'icônes, une loupe et une chaîne de causes la montrent. Mode d'emploi : recettes/styles/lepourquoi.md ; exemple complet :
// exemples/styles/lepourquoi.tsx. Les couleurs suivent l'identité de la chaîne (fonds, couleur vive).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {useT, ressort, entre, INTER, LILITA} from './base';
import {ID, ACCENT, SUR_ACCENT, fondsChaine} from '../identite';
import {EmojiCouleur, usePoliceEmojis} from './emojis';
import {FondVivant, Rayons, Reflet, TitreVivant, borne, doux, mele, pose, repos, useDureeFilm} from '../vie';

const DEFAUT: [string, string, string] = ['#170d2e', '#3a2272', '#ffd23f'];
const POLICE = ID ? LILITA : INTER;
/** les tons des étiquettes : clair (blanc), vif (la couleur de la chaîne), alerte (rouge corail), ok (vert menthe) */
const TONS: Record<string, [string, string]> = {clair: ['#ffffff', '#1a1430'], vif: [ACCENT, SUR_ACCENT], alerte: ['#ff6b6b', '#ffffff'], ok: ['#2fd6a8', '#06261d']};
export type TonQuotidien = keyof typeof TONS;

/** le fond : la nuit violette (ou les fonds de la chaîne), une lumière qui bouge, et le monde du sujet au bas de l'image */
export const FondQuotidien: React.FC<{palette?: string}> = ({palette}) => {
	const [a, b, c] = (palette && fondsChaine(palette)) || (ID ? fondsChaine('') : null) || DEFAUT;
	return <FondVivant tons={[a, b, ID ? c : mele(b, '#8c6bff', 0.5)]} bas={70} />;
};

/** le titre fixe (la question de la vidéo : c'est l'accroche à l'écran, en grand, sur deux lignes au plus), sous les onglets des applications, et la barre qui avance de la question à la réponse.
 *  debut = le début du plan en secondes de la vidéo (pour la barre). Toujours le même titre, sur tous les plans. */
export const TitreQuotidien: React.FC<{texte: string; debut: number}> = ({texte, debut}) => {
	// 3.34 : la durée de toute la vidéo (elle prenait celle du plan : la barre était pleine dès le deuxième plan)
	const t = useT(), p = Math.min(1, Math.max(0, (debut + t) / useDureeFilm())), bat = 0.5 + 0.5 * Math.sin((debut + t) * 5), n = Math.max(1, texte.length);
	const taille = n <= 27 ? Math.min(66, 860 / (0.58 * n)) : Math.max(44, Math.min(60, 1560 / (0.58 * n)));   // une ligne si elle est courte, sinon deux, aussi grandes que la place le permet
	return (
		<div style={{position: 'absolute', top: 190, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
			<div style={{position: 'relative', background: 'rgba(10,6,24,.62)', border: '1.5px solid rgba(255,255,255,.14)', borderRadius: 34, padding: '8px 32px 15px', color: '#fff', fontFamily: INTER, fontWeight: 900, fontSize: taille, lineHeight: 1.06, letterSpacing: -0.8, boxShadow: '0 10px 30px rgba(0,0,0,.3)', maxWidth: 950, textAlign: 'center', textWrap: 'balance'} as React.CSSProperties}>{texte}
			<div style={{position: 'absolute', left: 34, right: 34, bottom: -5, height: 10, borderRadius: 99, background: '#4a3f70'}}>
				<div style={{width: `${p * 100}%`, height: '100%', borderRadius: 99, background: `linear-gradient(90deg, #2fd6a8, ${ACCENT})`, boxShadow: '0 0 14px rgba(47,214,168,.6)'}} />
				<div style={{position: 'absolute', left: `${p * 100}%`, top: 5, width: 0, height: 0}}><div style={{position: 'absolute', left: -11, top: -11, width: 22, height: 22, borderRadius: 99, background: '#fff', boxShadow: `0 0 0 ${(3 + 5 * bat).toFixed(1)}px ${ACCENT}55`}} /></div>
			</div>
			</div>
		</div>
	);
};

/** un plan du style : le fond, le titre fixe et sa barre, puis ce qu'on y montre */
export const PlanQuotidien: React.FC<{titre: string; debut: number; palette?: string; children?: React.ReactNode}> = ({titre, debut, palette, children}) => {
	// 3.34 : le titre ne bouge jamais ; dessous, chaque plan glisse à sa place (un coup à droite, un coup à gauche), puis la caméra s'approche lentement
	const t = useT(), sens = Math.round(debut * 10) % 2 ? -1 : 1, k = debut < 0.05 ? 1 : pose((t + 0.05) / 0.5);
	return (
		<AbsoluteFill>
			<FondQuotidien palette={palette} />
			<AbsoluteFill style={{transform: `translateX(${((1 - k) * 230 * sens).toFixed(2)}px) scale(${((0.9 + 0.1 * k) * (1 + 0.032 * (1 - Math.exp(-t / 2.6)))).toFixed(5)}) rotate(${((1 - k) * 2.4 * sens).toFixed(3)}deg)`, transformOrigin: '50% 44%', opacity: borne(0.25 + k)}}>{children}</AbsoluteFill>
			<TitreQuotidien texte={titre} debut={debut} />
		</AbsoluteFill>
	);
};

/** 3.34 : la toile d'un dessin à toi (SVG, 1080 × 1920), à poser dans le plan : la scène, l'organe en coupe, l'objet ouvert en deux */
export const DessinQuotidien: React.FC<{children?: React.ReactNode}> = ({children}) => <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>{children}</svg>;

/** 3.34 : la légende d'un mécanisme dessiné : une étape à la fois, avec son numéro ; elle change pile sur le mot. etapes = [[temps, 'L’eau touche ta peau'], …] */
export const Etapes: React.FC<{etapes: [number, string][]; y?: number; taille?: number}> = ({etapes, y = 1165, taille: voulu = 56}) => {
	const taille = Math.max(38, Math.min(voulu, 660 / (0.56 * Math.max(...etapes.map((e) => e[1].length)))));   // la plus longue tient sur une ligne
	const t = useT(), i = Math.max(0, etapes.filter(([t0]) => t >= t0).length - 1), parti = t >= etapes[0][0];
	return (
		<div style={{position: 'absolute', top: y, left: 0, right: 0, height: 120}}>
			{etapes.map(([t0, texte], j) => {
				const u = t - t0, k = pose(u / 0.4), s = etapes[j + 1] ? doux((t - etapes[j + 1][0] + 0.1) / 0.22) : 0;
				if (u < 0 || s >= 1) return null;
				return (
					<div key={j} style={{position: 'absolute', left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: Math.min(1, k * 2) * (1 - s), transform: `translateY(${((1 - k) * 70 - 60 * s).toFixed(2)}px) scale(${(0.86 + 0.14 * k).toFixed(4)})`}}>
						<div style={{display: 'flex', alignItems: 'center', gap: 22, maxWidth: 830, padding: '13px 34px 13px 14px', borderRadius: 60, background: 'rgba(12,7,30,.78)', border: '3px solid rgba(255,255,255,.2)', boxShadow: '0 20px 44px rgba(0,0,0,.4)'}}>
							<div style={{flex: 'none', width: taille * 1.4, height: taille * 1.4, borderRadius: 99, background: ACCENT, color: SUR_ACCENT, display: 'grid', placeItems: 'center', fontFamily: POLICE, fontWeight: 900, fontSize: taille * 0.95, lineHeight: 1, transform: `scale(${(1 + 0.3 * Math.sin(Math.PI * borne((u - 0.08) / 0.4))).toFixed(3)})`}}>{j + 1}</div>
							<div style={{fontFamily: POLICE, fontWeight: 900, fontSize: taille, lineHeight: 1.04, color: '#fff', textWrap: 'balance'} as React.CSSProperties}>{texte}</div>
						</div>
					</div>);
			})}
			{parti && <div style={{position: 'absolute', top: taille * 1.4 + 48, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 14}}>{etapes.map((_, j) => <div key={j} style={{width: j === i ? 52 : 16, height: 16, borderRadius: 99, background: j <= i ? ACCENT : 'rgba(255,255,255,.28)'}} />)}</div>}
		</div>
	);
};

/** un émoji, ou un dessin à toi (du SVG, dans un carré de -100 à 100 centré en 0, 0) */
const Vignette: React.FC<{e: React.ReactNode; taille: number}> = ({e, taille}) => typeof e === 'string' ? <EmojiCouleur e={e} taille={taille} /> : <svg width={taille} height={taille} viewBox="-100 -100 200 200" style={{display: 'block', overflow: 'visible'}}>{e}</svg>;

/** la place de ce qui n'est pas encore arrivé : on voit qu'il reste quelque chose à découvrir, et le plan n'est jamais vide */
const Attente: React.FC<{u: number; rayon: number}> = ({u, rayon}) => u < 0.14 ? <div style={{position: 'absolute', inset: 0, borderRadius: rayon, border: '3px dashed rgba(255,255,255,.2)', background: 'rgba(255,255,255,.035)', display: 'grid', placeItems: 'center', opacity: 1 - borne(u / 0.14)}}><svg width={44} height={44} viewBox="-22 -22 44 44">{[-14, 0, 14].map((c) => <circle key={c} cx={c} r={4.5} fill="rgba(255,255,255,.3)" />)}</svg></div> : null;

/** l'étiquette de la partie (« ÇA A UN NOM », « CE QUI SE PASSE », « POURQUOI ? », « LE DÉTAIL FOU ») : elle saute en arrivant */
export const Rubrique: React.FC<{texte: string; ton?: TonQuotidien; t0?: number; x?: number; y?: number; taille?: number}> = ({texte, ton = 'clair', t0 = 0, x = 540, y = 366, taille = 42}) => {
	const t = useT(), k = ressort(t, t0, 220, 12), [f, c] = TONS[ton] || TONS.clair;
	return (
		<div style={{position: 'absolute', top: y, left: x - 540, width: 1080, display: 'flex', justifyContent: 'center', opacity: Math.min(1, k * 2)}}>
			<div style={{background: f, color: c, fontFamily: POLICE, fontWeight: 900, fontSize: taille, letterSpacing: 1, textTransform: 'uppercase', padding: `${taille * 0.3}px ${taille * 0.75}px`, borderRadius: 999,
				position: 'relative', overflow: 'hidden', transform: `scale(${(0.6 + 0.4 * k).toFixed(4)}) rotate(${((1 - k) * -6 + 0.8 * Math.sin(t * 1.9)).toFixed(3)}deg)`, boxShadow: `0 12px 34px ${ton === 'clair' ? 'rgba(0,0,0,.35)' : f + '66'}`, whiteSpace: 'nowrap'}}>{texte}<Reflet t={(t - t0 - 0.35) % 3.4} duree={0.8} force={0.55} /></div>
		</div>
	);
};

/** un mot en très grand (le nom savant de la chose, « LA MYOKYMIE » ; un chiffre court) */
export const GrosMot: React.FC<{texte: string; t0?: number; y?: number; taille?: number; couleur?: string}> = ({texte, t0 = 0, y = 520, taille = 118, couleur = ACCENT}) => {
	const t = useT(), u = t - t0, k = pose(u / 0.45);
	return (
		<div style={{position: 'absolute', top: y, left: 40, right: 40, textAlign: 'center', fontFamily: POLICE, fontWeight: 900, fontSize: taille, lineHeight: 1.02, color: couleur, letterSpacing: -1,
			textShadow: `0 8px 0 rgba(0,0,0,.25), 0 0 50px ${couleur}55`, transform: `scale(${(0.86 + 0.14 * k + 0.012 * Math.sin(t * 2.2)).toFixed(4)})`, opacity: u < 0 ? 0 : 1, textWrap: 'balance'} as React.CSSProperties}><TitreVivant texte={texte} t={u} pas={0.07} couleur={couleur} /></div>
	);
};

type Humeur = 'neutre' | 'sourire' | 'surpris' | 'inquiet' | 'fatigue' | 'ravi' | 'grimace';
type Effet = 'aucun' | 'tic' | 'eclairs' | 'zzz' | 'sueur' | 'question' | 'idee' | 'frisson';
/** le visage rond qui vit la chose : sa peau, ses cheveux (coiffure : boucles, meche, longs, chignon), son humeur, et un effet
 *  (tic : l'œil droit qui saute ; eclairs ; zzz ; sueur ; question ; idee ; frisson : il tremble). x, y = le centre du visage ;
 *  s = la taille (1 = 400 px de large). t0 : il arrive en sautant (t0 négatif : déjà là à l'image 0). */
export const Tete: React.FC<{x?: number; y?: number; s?: number; humeur?: Humeur; effet?: Effet; peau?: string; cheveux?: string; coiffure?: 'boucles' | 'meche' | 'longs' | 'chignon'; t0?: number; regard?: number; buste?: boolean; habit?: string}> = ({
	buste, habit = ACCENT, x = 540, y = 800, s = 1, humeur = 'neutre', effet = 'aucun', peau = '#e0a878', cheveux = '#3a2418', coiffure = 'boucles', t0 = -1, regard = 0}) => {
	const t = useT(), k = ressort(t, t0, 170, 12), ombre = '#00000022';
	const cligne = humeur !== 'ravi' && (t % 3.7) > 3.55;   // un clignement toutes les 3,7 s
	// 3.34 : les yeux se promènent quand on ne leur dit pas où regarder ; la tête penche et respire ; à l'arrivée, elle s'écrase puis se redresse
	const pas = t / 1.15, vers = [0, 0.75, -0.6, 0.1, -0.85, 0.5], ancien = vers[Math.floor(pas + 5) % 6], nouveau = vers[Math.floor(pas + 6) % 6], oeilX = regard || (ancien + (nouveau - ancien) * pose((pas % 1) * 5));
	const saut = t0 > -0.6 ? Math.sin(Math.PI * borne((t - t0 - 0.16) / 0.34)) : 0, vit = humeur === 'ravi' ? 2 : humeur === 'fatigue' ? 0.45 : 1;
	const tic = effet === 'tic' && Math.sin(t * 38) > 0.2, tremble = effet === 'frisson' ? Math.sin(t * 50) * 4 : 0;
	const yeuxH = humeur === 'fatigue' ? 0.45 : humeur === 'surpris' ? 1.25 : 1;
	const oeil = (cx: number, droit: boolean) => {
		const h = cligne ? 0.1 : (droit && tic ? 0.35 : yeuxH);
		if (humeur === 'ravi') return <path d={`M${cx - 26} 10 Q${cx} -16 ${cx + 26} 10`} stroke="#2a1a14" strokeWidth={9} fill="none" strokeLinecap="round" />;
		return (
			<g>
				<ellipse cx={cx} cy={0} rx={30} ry={34 * h} fill="#fff" />
				{h > 0.2 && <circle cx={cx + oeilX * 8} cy={2} r={17 * Math.min(1, h + 0.2)} fill="#2a1a14" />}
				{h > 0.2 && <circle cx={cx + oeilX * 8 + 6} cy={-6} r={5} fill="#fff" />}
				{humeur === 'fatigue' && <path d={`M${cx - 34} -6 Q${cx} -22 ${cx + 34} -6`} stroke={peau} strokeWidth={22} fill="none" />}
			</g>
		);
	};
	const bouche = {
		neutre: <path d="M-34 86 Q0 108 34 86" stroke="#2a1a14" strokeWidth={9} fill="none" strokeLinecap="round" />,
		sourire: <path d="M-46 80 Q0 128 46 80 Z" fill="#7a2a26" />,
		ravi: <path d="M-50 76 Q0 136 50 76 Z" fill="#7a2a26" />,
		surpris: <ellipse cx={0} cy={96} rx={22} ry={28} fill="#7a2a26" />,
		inquiet: <path d="M-34 104 Q0 80 34 104" stroke="#2a1a14" strokeWidth={9} fill="none" strokeLinecap="round" />,
		fatigue: <path d="M-24 96 L24 96" stroke="#2a1a14" strokeWidth={9} strokeLinecap="round" />,
		grimace: <path d="M-40 96 Q-20 82 0 96 Q20 110 40 96" stroke="#2a1a14" strokeWidth={9} fill="none" strokeLinecap="round" />,
	}[humeur];
	const sourcils = humeur === 'inquiet' || humeur === 'surpris'
		? <><path d="M-110 -76 L-56 -90" stroke={cheveux} strokeWidth={12} strokeLinecap="round" /><path d="M110 -76 L56 -90" stroke={cheveux} strokeWidth={12} strokeLinecap="round" /></>
		: <><path d="M-108 -72 Q-82 -86 -56 -74" stroke={cheveux} strokeWidth={11} fill="none" strokeLinecap="round" /><path d="M108 -72 Q82 -86 56 -74" stroke={cheveux} strokeWidth={11} fill="none" strokeLinecap="round" /></>;
	const coif = {
		boucles: <g fill={cheveux}>{[[-130, -110, 70], [-60, -160, 78], [20, -170, 80], [100, -140, 72], [150, -80, 52], [-160, -50, 46]].map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} />)}</g>,
		meche: <path d="M-190 -30 Q-200 -200 0 -205 Q180 -205 195 -40 Q150 -120 40 -110 Q60 -150 -10 -150 Q-120 -130 -190 -30 Z" fill={cheveux} />,
		longs: <path d="M-200 120 Q-230 -190 0 -205 Q230 -190 200 120 L160 120 Q170 -60 60 -120 Q-40 -60 -160 -70 Q-170 40 -160 120 Z" fill={cheveux} />,
		chignon: <g fill={cheveux}><circle cx={0} cy={-210} r={62} /><path d="M-195 -20 Q-200 -200 0 -200 Q200 -200 195 -20 Q120 -130 0 -130 Q-120 -130 -195 -20 Z" /></g>,
	}[coiffure];
	return (
		<svg width={420 * s} height={460 * s} viewBox="-210 -260 420 460" style={{position: 'absolute', left: x - 210 * s + tremble, top: y - 260 * s + (1 - k) * 80, opacity: Math.min(1, k * 2), overflow: 'visible', transformOrigin: '50% 100%', transform: `translateY(${(-9 * vit * Math.abs(Math.sin(t * 1.7 * vit))).toFixed(2)}px) scale(${((0.7 + 0.3 * k) * (1 + 0.1 * saut)).toFixed(4)}, ${((0.7 + 0.3 * k) * (1 - 0.13 * saut + 0.012 * Math.sin(t * 2.4))).toFixed(4)}) rotate(${(3.4 * vit * Math.sin(t * 0.95) + (effet === 'question' ? 5 : 0)).toFixed(3)}deg)`}}>
			<defs>
				<radialGradient id="peau-q" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stopColor={peau} /><stop offset="1" stopColor={peau} stopOpacity={0.88} /></radialGradient>
			</defs>
			{!buste && <ellipse cx={0} cy={192} rx={130} ry={20} fill="rgba(0,0,0,.28)" />}
			{buste && <g><path d="M -210 470 C -206 300 -130 246 -50 236 L 50 236 C 130 246 206 300 210 470 Z" fill={habit} /><path d="M -210 470 C -206 300 -130 246 -50 236 L -20 236 C -110 262 -150 330 -150 470 Z" fill="#000000" opacity={0.12} /><path d="M -50 150 L -50 232 C -36 274 36 274 50 232 L 50 150 Z" fill={peau} /><path d="M -50 168 C -20 206 30 206 50 172 L 50 200 C 24 226 -26 226 -50 200 Z" fill="#000000" opacity={0.16} /></g>}
			{coiffure === 'longs' && coif}
			<circle cx={-186} cy={10} r={36} fill={peau} /><circle cx={186} cy={10} r={36} fill={peau} />
			<circle cx={0} cy={0} r={180} fill="url(#peau-q)" />
			<path d="M-150 90 A180 180 0 0 0 150 90 A200 200 0 0 1 -150 90 Z" fill={ombre} />
			<circle cx={-112} cy={52} r={30} fill="#ff7a7a" opacity={0.35} /><circle cx={112} cy={52} r={30} fill="#ff7a7a" opacity={0.35} />
			{coiffure !== 'longs' && coif}
			{sourcils}
			<g transform="translate(0 -20)">{oeil(-70, false)}{oeil(70, true)}</g>
			<path d="M-6 26 Q-14 52 4 54" stroke="#00000033" strokeWidth={7} fill="none" strokeLinecap="round" />
			{bouche}
			{effet === 'tic' && tic && <g stroke={ACCENT} strokeWidth={8} strokeLinecap="round" fill="none"><path d="M128 -60 q18 10 0 22" /><path d="M150 -72 q26 16 0 44" /></g>}
			{effet === 'eclairs' && [0, 1, 2].map((i) => <text key={i} x={[-200, 170, 150][i]} y={[-150, -170, 110][i]} fontSize={60 + 10 * Math.sin(t * 9 + i)} opacity={0.5 + 0.5 * Math.sin(t * 7 + i * 2)}>⚡</text>)}
			{effet === 'zzz' && [0, 1, 2].map((i) => { const u = (t * 0.6 + i / 3) % 1; return <text key={i} x={150 + u * 60} y={-150 - u * 120} fontSize={40 + i * 14} fill="#fff" opacity={1 - u} fontFamily={INTER} fontWeight={900}>z</text>; })}
			{effet === 'sueur' && <path d={`M150 ${-90 + ((t * 40) % 60)} q16 26 0 36 q-16 -10 0 -36 Z`} fill="#7fd3ff" />}
			{effet === 'question' && <g transform={`translate(150 -190) scale(${1 + 0.06 * Math.sin(t * 5)})`}><circle r={52} fill={ACCENT} /><text y={20} textAnchor="middle" fontSize={64} fontWeight={900} fontFamily={INTER} fill={SUR_ACCENT}>?</text></g>}
			{effet === 'idee' && <g transform="translate(160 -200)"><circle r={60} fill={ACCENT} opacity={0.25 + 0.15 * Math.sin(t * 6)} /><text y={22} textAnchor="middle" fontSize={70}>💡</text></g>}
		</svg>
	);
};

/** un grand émoji au centre (l'objet, l'organe, la scène), dans un halo ; effet : pulse (il bat), eclairs (des étincelles
 *  autour), tourne (il pivote doucement), zzz */
export const Icone: React.FC<{e: React.ReactNode; x?: number; y?: number; taille?: number; t0?: number; effet?: 'aucun' | 'pulse' | 'eclairs' | 'tourne' | 'zzz'; halo?: boolean}> = ({e, x = 540, y = 760, taille = 300, t0 = -1, effet = 'aucun', halo = true}) => {
	usePoliceEmojis();
	const t = useT(), k = ressort(t, t0, 190, 11), pulse = effet === 'pulse' ? 1 + 0.06 * Math.sin(t * 9) : 1, rot = effet === 'tourne' ? Math.sin(t * 1.4) * 10 : 0;
	return (
		<div style={{position: 'absolute', left: x - taille, top: y - taille, width: taille * 2, height: taille * 2, display: 'grid', placeItems: 'center', opacity: Math.min(1, k * 2)}}>
			{halo && <div style={{position: 'absolute', width: taille * 1.7, height: taille * 1.7, borderRadius: 999, background: `radial-gradient(closest-side, ${ACCENT}38, transparent)`, transform: `scale(${0.9 + 0.08 * Math.sin(t * 2)})`}} />}
			{t0 > -0.6 && t > t0 && t < t0 + 0.8 && <div style={{position: 'absolute', width: taille, height: taille, borderRadius: 999, border: `${(22 * (1 - (t - t0) / 0.8)).toFixed(1)}px solid ${ACCENT}`, opacity: 1 - (t - t0) / 0.8, transform: `scale(${(0.7 + 1.1 * pose((t - t0) / 0.7)).toFixed(3)})`}} />}
			<div style={{transform: `${repos(t, x, 1.6)} scale(${((0.4 + 0.6 * k) * pulse).toFixed(4)}) rotate(${(rot + (1 - k) * -28).toFixed(2)}deg)`, filter: 'drop-shadow(0 24px 30px rgba(0,0,0,.4))'}}><Vignette e={e} taille={taille} /></div>
			{effet === 'eclairs' && [0, 1, 2, 3].map((i) => { const a = i * 1.57 + 0.6, r = taille * 0.75, v = 0.6 + 0.4 * Math.sin(t * 12 + i * 2.1);
				return <div key={i} style={{position: 'absolute', left: taille + Math.cos(a) * r - 30, top: taille + Math.sin(a) * r - 30, transform: `scale(${v})`, opacity: v}}><EmojiCouleur e="✨" taille={60} /></div>; })}
			{effet === 'zzz' && [0, 1, 2].map((i) => { const u = (t * 0.6 + i / 3) % 1; return <div key={i} style={{position: 'absolute', left: taille * 1.5 + u * 60, top: taille * 0.5 - u * 120, opacity: 1 - u, color: '#fff', fontFamily: INTER, fontWeight: 900, fontSize: 40 + i * 14}}>z</div>; })}
		</div>
	);
};

/** les tuiles d'icônes (les causes, les exemples) : chacune arrive à son temps ; 2 colonnes, 4 tuiles au plus (6 en 3 colonnes) */
export const Tuiles: React.FC<{items: [number, React.ReactNode, string][]; y?: number; colonnes?: 2 | 3}> = ({items, y = 470, colonnes = 2}) => {
	usePoliceEmojis();
	const t = useT(), L = colonnes === 3 ? 290 : 420, H = colonnes === 3 ? 290 : 430, gap = 34, larg = colonnes * L + (colonnes - 1) * gap;
	return (
		<div style={{position: 'absolute', top: y, left: (1080 - larg) / 2, width: larg, display: 'grid', gridTemplateColumns: `repeat(${colonnes}, ${L}px)`, gap}}>
			{items.map(([t0, e, texte], i) => { const k = ressort(t, t0, 210, 12), suite = Math.min(...items.map((it) => it[0]).filter((x) => x > t0), 1e9), actif = t >= t0 ? 1 - doux((t - suite) / 0.35) : 0;
				return (
					<div key={i} style={{height: H, position: 'relative'}}><Attente u={t - t0} rayon={40} /><div style={{height: H, borderRadius: 40, position: 'relative', overflow: 'hidden', background: 'linear-gradient(160deg, rgba(255,255,255,.17), rgba(255,255,255,.05))', border: `3px solid ${actif > 0.02 ? mele('#5a4a86', ACCENT, actif) : 'rgba(255,255,255,.16)'}`, boxShadow: `0 24px 50px rgba(0,0,0,.35), 0 0 ${(46 * actif).toFixed(0)}px ${ACCENT}44`,
						display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, opacity: Math.min(1, k * 2), transform: `perspective(900px) translateY(${((1 - k) * 90).toFixed(2)}px) rotateX(${((1 - k) * 50).toFixed(2)}deg) scale(${(0.7 + 0.3 * k + 0.03 * actif).toFixed(4)})`}}>
						<Reflet t={t - t0 - 0.2} force={0.4} />
						<div style={{transform: `translateY(${(Math.sin(t * 2 + i) * 5 - 16 * Math.sin(Math.PI * borne((t - t0 - 0.2) / 0.4))).toFixed(2)}px) rotate(${(5 * actif * Math.sin(t * 5)).toFixed(2)}deg)`, filter: 'drop-shadow(0 12px 14px rgba(0,0,0,.35))'}}><Vignette e={e} taille={colonnes === 3 ? 120 : 236} /></div>
						<div style={{fontFamily: INTER, fontWeight: 900, fontSize: colonnes === 3 ? 32 : 42, letterSpacing: 0.5, textTransform: 'uppercase', color: ACCENT, textAlign: 'center', padding: '0 14px', lineHeight: 1.1}}>{texte}</div>
					</div></div>);
			})}
		</div>
	);
};

/** la chaîne des causes (ce qui se passe, dans l'ordre) : des étapes reliées par des flèches, qui s'allument une à une.
 *  Le cœur du style : c'est là qu'on comprend POURQUOI. 3 ou 4 étapes, chacune en 1 à 3 mots. */
export const Chaine: React.FC<{etapes: [number, React.ReactNode, string][]; y?: number}> = ({etapes, y = 460}) => {
	usePoliceEmojis();
	const t = useT(), g = etapes.length <= 3 ? 1.28 : 1, F = Math.round(64 * g), ecrit = Math.min(52 * (g > 1 ? 1.1 : 1), Math.max(44, 680 / (0.56 * Math.max(...etapes.map((e) => e[2].length)))));   // trois étapes : plus grandes, elles remplissent la même place que quatre
	return (
		<div style={{position: 'absolute', top: y, left: 90, right: 90, display: 'flex', flexDirection: 'column', alignItems: 'stretch'}}>
			{etapes.map(([t0, e, texte], i) => { const k = ressort(t, t0, 200, 13), f = entre(t, t0 - 0.35, t0), suite = etapes[i + 1]?.[0] ?? 1e9, actif = t >= t0 ? 1 - doux((t - suite + 0.15) / 0.35) : 0, bille = ((t - t0) % 1.5) / 0.75;
				return (
					<React.Fragment key={i}>
						{i > 0 && <div style={{height: F, display: 'flex', justifyContent: 'center'}}>
							<svg width={40 * g} height={F} viewBox="0 0 40 64"><path d="M20 6 L20 54 M8 40 L20 56 L32 40" stroke="rgba(255,255,255,.12)" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />{f > 0 && <path d={`M20 4 L20 ${4 + 46 * f}`} stroke={ACCENT} strokeWidth={8} strokeLinecap="round" />}{f > 0.95 && <path d="M8 40 L20 56 L32 40" stroke={ACCENT} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" />}{f > 0.95 && bille < 1 && <circle cx={20} cy={4 + 48 * bille} r={9} fill="#fff" opacity={Math.sin(Math.PI * bille)} />}</svg>
						</div>}
						<div style={{position: 'relative'}}><Attente u={t - t0} rayon={34} /><div style={{display: 'flex', alignItems: 'center', gap: 28, padding: `${18 * g}px 30px`, borderRadius: 34, background: i === etapes.length - 1 ? `linear-gradient(120deg, ${ACCENT}, ${ACCENT}cc)` : 'rgba(255,255,255,.1)', position: 'relative', overflow: 'hidden', border: `3px solid ${actif > 0.02 ? mele('#5a4a86', ACCENT, actif) : 'rgba(255,255,255,.16)'}`,
							boxShadow: `0 18px 40px rgba(0,0,0,.3), 0 0 ${(50 * actif).toFixed(0)}px ${ACCENT}44`, opacity: Math.min(1, k * 2), transform: `translateX(${((1 - k) * (i % 2 ? 260 : -260)).toFixed(2)}px) scale(${(0.97 + 0.055 * actif).toFixed(4)})`}}>
							<Reflet t={t - t0 - 0.25} force={0.4} />
							<div style={{transform: `scale(${(1 + 0.24 * Math.sin(Math.PI * borne((t - t0 - 0.15) / 0.45))).toFixed(4)}) rotate(${(6 * actif * Math.sin(t * 6)).toFixed(2)}deg)`}}><Vignette e={e} taille={92 * g} /></div>
							<div style={{fontFamily: POLICE, fontWeight: 900, fontSize: ecrit, lineHeight: 1.05, color: i === etapes.length - 1 ? SUR_ACCENT : '#fff'}}>{texte}</div>
						</div></div>
					</React.Fragment>);
			})}
		</div>
	);
};

/** la loupe : un rond qui grossit un détail (un émoji en grand, ou ton dessin en `children` : du SVG, centré en 0, 0), avec son trait vers la chose regardée */
export const LoupeQuotidien: React.FC<{e?: string; children?: React.ReactNode; x?: number; y?: number; r?: number; t0?: number; vers?: [number, number]; legende?: string}> = ({e, children, x = 700, y = 640, r = 190, t0 = 0, vers, legende}) => {
	usePoliceEmojis();
	const t = useT(), k = ressort(t, t0, 170, 12);
	return (
		<>
			{vers && <svg style={{position: 'absolute', inset: 0, overflow: 'visible'}} width={1080} height={1920}><line x1={vers[0]} y1={vers[1]} x2={vers[0] + (x - vers[0]) * k} y2={vers[1] + (y - vers[1]) * k} stroke="#fff" strokeWidth={5} strokeDasharray="4 12" strokeLinecap="round" opacity={0.8} /></svg>}
			<div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: 999, overflow: 'hidden', background: 'radial-gradient(circle at 40% 35%, #ffffff, #e8e2ff)', border: `10px solid ${ACCENT}`,
				boxShadow: `0 26px 60px rgba(0,0,0,.45), 0 0 0 6px rgba(255,255,255,.15)`, display: 'grid', placeItems: 'center', transform: `translate(${(vers ? (vers[0] - x) * (1 - k) : 0).toFixed(2)}px, ${((vers ? (vers[1] - y) * (1 - k) : 0) + 7 * Math.sin(t * 1.8)).toFixed(2)}px) scale(${k.toFixed(4)}) rotate(${(3 * Math.sin(t * 1.3)).toFixed(2)}deg)`}}>
				<div style={{transform: `scale(${(1 + 0.3 * pose((t - t0 - 0.3) / 1.6) + 0.03 * Math.sin(t * 3)).toFixed(4)})`}}>{children ? <svg width={r * 2} height={r * 2} viewBox={`${-r} ${-r} ${r * 2} ${r * 2}`} style={{display: 'block', overflow: 'visible'}}>{children}</svg> : <EmojiCouleur e={e || '🔍'} taille={r * 1.15} />}</div>
				<div style={{position: 'absolute', inset: 0, borderRadius: 999, background: 'linear-gradient(135deg, rgba(255,255,255,.55) 0%, transparent 35%)'}} />
			</div>
			{legende && <div style={{position: 'absolute', left: x - 300, width: 600, top: y + r + 24, textAlign: 'center', opacity: entre(t, t0 + 0.3, t0 + 0.6)}}>
				<span style={{background: '#fff', color: '#1a1430', fontFamily: INTER, fontWeight: 900, fontSize: 40, padding: '10px 26px', borderRadius: 999, textTransform: 'uppercase', letterSpacing: 0.5}}>{legende}</span></div>}
		</>
	);
};

/** la grosse coche (ou la croix) : « c'est normal », « faux » */
export const Coche: React.FC<{ok?: boolean; t0?: number; x?: number; y?: number; taille?: number}> = ({ok = true, t0 = 0, x = 540, y = 600, taille = 220}) => {
	const t = useT(), k = ressort(t, t0, 240, 11), f = entre(t, t0 + 0.1, t0 + 0.45), c = ok ? '#2fd6a8' : '#ff6b6b';
	return (
		<svg width={taille} height={taille} viewBox="-110 -110 220 220" style={{position: 'absolute', left: x - taille / 2, top: y - taille / 2, transform: `scale(${k})`, overflow: 'visible', filter: `drop-shadow(0 18px 30px ${c}66)`}}>
			<circle r={100} fill={c} />
			{ok ? <path d="M-46 2 L-12 36 L50 -30" stroke="#06261d" strokeWidth={22} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={160} strokeDashoffset={160 * (1 - f)} />
				: <path d="M-38 -38 L38 38 M38 -38 L-38 38" stroke="#fff" strokeWidth={22} strokeLinecap="round" strokeDasharray={220} strokeDashoffset={220 * (1 - f)} />}
			{t > t0 && t < t0 + 0.7 && <circle r={100 + 130 * pose((t - t0) / 0.6)} fill="none" stroke={c} strokeWidth={26 * (1 - (t - t0) / 0.7)} opacity={1 - (t - t0) / 0.7} />}
		</svg>
	);
};

/** la fin : le visage qui se pose la question au spectateur, et l'appel à répondre en commentaire (jamais « abonne-toi », sauf
 *  dans une série) */
export const FinQuotidien: React.FC<{question?: string; sous?: string; tete?: React.ComponentProps<typeof Tete>}> = ({question = 'Ça t’arrive aussi ?', sous = 'Dis-le en commentaire', tete}) => {
	const t = useT(), k = ressort(t, 0.15, 200, 12);
	return (
		<>
			<Rayons t={t} y={840} r={760} force={0.8} />
			{[0, 1, 2, 3].map((i) => { const u = ((t + i * 0.8) % 3.2) / 3.2, cote = i % 2 ? 1 : -1; return <div key={i} style={{position: 'absolute', left: 540 + cote * (300 + 60 * (i > 1 ? 1 : 0)) - 70, top: 1080 - 560 * u, width: 140, height: 84, borderRadius: 42, background: 'rgba(255,255,255,.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, opacity: Math.sin(Math.PI * u), transform: `scale(${(0.6 + 0.5 * Math.sin(Math.PI * u)).toFixed(3)}) rotate(${(cote * 5).toFixed(1)}deg)`}}>{[0, 1, 2].map((j) => <div key={j} style={{width: 17, height: 17, borderRadius: 99, background: '#1a1430', transform: `translateY(${(-9 * Math.max(0, Math.sin(t * 9 - j * 0.9))).toFixed(1)}px)`}} />)}</div>; })}
			<Rubrique texte={question} ton="alerte" t0={-0.2} taille={48} />
			<Tete y={820} s={1.05} humeur="surpris" effet="question" {...tete} />
			<div style={{position: 'absolute', zIndex: 2, top: 1180, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: Math.min(1, k * 2)}}>
				<div style={{background: '#fff', color: '#1a1430', fontFamily: INTER, fontWeight: 900, fontSize: 46, padding: '18px 40px', borderRadius: 999, boxShadow: '0 16px 40px rgba(0,0,0,.35)', transform: `scale(${(0.7 + 0.3 * k) * (1 + 0.03 * Math.sin(t * 6))})`}}>💬 {sous}</div>
			</div>
		</>
	);
};
