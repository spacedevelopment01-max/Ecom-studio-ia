// Le matériel des jeux (quiz, vrai ou faux, émojis, intrus, tops, duels…) : de vrais objets sur un vrai plateau, aux couleurs de la chaîne.
// Tout vient de ../relief (pièces en vraie 3D, lettres en relief, objets du sujet). Aucun halo, aucun rayon : la lumière est dans la matière.
import React, {useLayoutEffect, useRef, useState} from 'react';
import {INTER, PALETTES, TicTac, useT} from './base';
import {ACCENT, ID, POLICE_TITRE, SUR_ACCENT, fondsChaine} from '../identite';
import {Emo, OmbreSol, Piece, Plateau, Relief, TitreRelief, encreSur, fichierEmo, lch, melange, ombree, ton, dedans} from '../relief';
import type {NomPlateau} from '../relief';
import {PIECES} from '../pieces';
import {OBJETS, borne, doux, pose, rebond, useTempsFilm} from '../vie';
import {Media} from './media';
import {choisi} from '../absents';

/** les couleurs d'un plateau de jeu, tirées de la palette de la chaîne : le mur, le sol, les formes, les pièces claires, l'encre, la couleur vive ;
 *  `ailleurs` : la palette vient de la liste d'un autre jeu, qui l'a déjà vérifiée */
export type Jeu = {mur: string; sol: string; forme: string; clair: string; encre: string; vif: string; survif: string; cadre: string; fond: string; second: string};
export const VERT = '#16b364', ROUGE = '#ef3b46';
export const couleursJeu = (palette = 'violet', ailleurs = false): Jeu => {
	const [a, b, c] = fondsChaine(palette) || (ailleurs ? PALETTES[palette] || PALETTES.violet : choisi('palette', PALETTES, palette, 'violet')), clair = lch(a)[0] > 0.7, Lm = clair ? 0.8 : Math.min(0.5, Math.max(0.36, lch(b)[0] + 0.1)), base = clair ? c : b;
	const vif = ACCENT, second = lch(c)[1] > 0.05 ? ton(c, 0.72, 1.05) : vif;
	return {mur: ton(base, Lm, 1.2), sol: ton(base, Lm - 0.1, 1.15), forme: ton(base, Lm + 0.09, 1.15), clair: ton(vif, 0.965, 0.16), encre: ton(base, 0.24, 0.9), vif, survif: SUR_ACCENT, cadre: vif, fond: ton(vif, 0.87, 0.62), second};
};
/** le plateau entier : le décor en 3D et, au sol, les objets du sujet de la vidéo */
export const PlateauJeu: React.FC<{nom?: NomPlateau; palette?: string; objets?: boolean; sol?: number; teintes?: string[]; children?: React.ReactNode}> = ({nom = 'cannele', palette, objets = false, sol = 1770, teintes, children}) => {
	const t = useTempsFilm(), J = couleursJeu(palette, !!teintes);
	return <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: J.mur}}><Plateau nom={nom} teintes={teintes || (nom === 'cannele' ? [J.mur, J.forme, J.sol] : nom === 'arches' ? [J.mur, J.forme, J.sol] : nom === 'escalier' ? [J.mur, J.forme, ton(J.mur, lch(J.mur)[0] + 0.02, 1), ton(J.mur, lch(J.mur)[0] - 0.14, 1.05)] : nom === 'rideau' ? [J.mur, J.sol, J.vif] : nom === 'table' ? [J.mur, J.forme] : nom === 'nuages' ? [J.mur, '#ffffff'] : [J.mur, J.forme, J.sol, J.vif])} t={t} />{objets && <Accessoires sol={sol} />}{children}</div>;
};
/** les objets du sujet, posés au sol de chaque côté, du plus loin au plus près */
export const Accessoires: React.FC<{sol?: number; liste?: string[]; taille?: number; tour?: number; style?: React.CSSProperties}> = ({sol = 1770, liste = OBJETS, taille = 1, tour = 0, style}) => {
	const L = liste.filter((e) => fichierEmo(e)), P = RANGS[Math.abs(tour) % RANGS.length];
	return <div style={{position: 'absolute', inset: 0, pointerEvents: 'none', ...style}}>{P.map(([x, y, k], i) => { const e = L[(i + 2 + tour * 3) % (tour ? Math.max(1, L.length) : 4)]; return e ? <Emo key={i} e={e} taille={k * taille} pose style={{position: 'absolute', left: x - (k * taille) / 2, top: sol + y - k * taille}} /> : null; })}</div>;
};
/** comment les objets sont rangés : [milieu, plus haut ou plus bas, taille] ; `tour` choisit le rangement et les objets */
const RANGS: [number, number, number][][] = [
	[[352, -118, 168], [730, -122, 168], [164, 0, 290], [918, 4, 290]],
	[[884, 0, 330], [640, -70, 190]],
	[[150, -6, 300], [385, -86, 180], [936, -30, 230]],
	[[196, 6, 340], [905, -40, 215], [742, -112, 150]],
	[[930, 8, 350], [180, -60, 200], [360, -116, 140]],
];
/** une pièce qui prend la hauteur de ce qu'elle contient */
export const Boite3D: React.FC<{nom: string; l: number; teintes: string[]; e?: number; style?: React.CSSProperties; contenu?: React.CSSProperties; minH?: number; children: React.ReactNode}> = ({nom, l, teintes, e = 1, style, contenu, minH = 80, children}) => {
	const ref = useRef<HTMLDivElement>(null), [h, dit] = useState(minH);
	useLayoutEffect(() => { const v = ref.current ? ref.current.offsetHeight : 0; if (v && Math.abs(v - h) > 0.5) dit(v); });
	return <div style={{position: 'relative', width: l, flex: 'none', ...style}}><Piece nom={nom} l={l} h={h} teintes={teintes} e={e} style={{position: 'absolute', left: 0, top: 0}} /><div ref={ref} style={{position: 'relative', boxSizing: 'border-box', width: l, minHeight: minH, display: 'grid', placeItems: 'center', ...contenu}}>{children}</div></div>;
};
/** l'enseigne du jeu : la question d'un côté ; quand la réponse tombe (`retourne`, en secondes depuis la réponse), elle bascule et montre l'explication */
export const Enseigne: React.FC<{texte: string; verso?: string; retourne?: number; J: Jeu; l?: number; taille?: number; arrive?: number; style?: React.CSSProperties; minH?: number}> = ({texte, verso, retourne = -1, J, l = 990, taille = 62, arrive = 1, style, minH = 190}) => {
	const u = verso ? retourne : -1, demi = u < 0 ? 0 : borne(u / 0.17), fin = u < 0.17 ? 0 : borne((u - 0.17) / 0.34), dos = u >= 0.17, angle = dos ? 90 * (1 - rebond(fin)) : -90 * demi * demi, enc: React.CSSProperties = {gridArea: '1 / 1', width: '100%', textAlign: 'center', textWrap: 'balance' as never, color: J.encre};
	return (
		<div style={{perspective: 1500, flex: 'none', ...style}}>
			<div style={{transform: `translateY(${((1 - arrive) * -46).toFixed(1)}px) rotate(${((1 - arrive) * -2.2).toFixed(2)}deg) rotateX(${angle.toFixed(2)}deg)`}}>
				<Boite3D nom="enseigne" l={l} teintes={dos ? [J.second, J.clair] : [J.cadre, J.clair]} e={0.86} minH={minH} contenu={{padding: '38px 62px 44px'}}>
					<div style={{...enc, visibility: dos ? 'hidden' : 'visible', fontFamily: ID ? POLICE_TITRE : INTER, fontWeight: 900, fontSize: taille, lineHeight: 1.1}}>{texte}</div>
					{verso && <div style={{...enc, visibility: dos ? 'visible' : 'hidden', fontFamily: INTER, fontWeight: 800, fontSize: verso.length > 96 ? 40 : verso.length > 60 ? 44 : 50, lineHeight: 1.2}}>{verso}</div>}
				</Boite3D>
			</div>
		</div>
	);
};
const ILLU_OBJET = /^[^./<>\w]{1,16}$/u;
/** vrai quand l'illustration est un objet (« 🗼 ») et pas un fichier */
export const estObjet = (v: unknown): v is string => typeof v === 'string' && ILLU_OBJET.test(v.trim());
/** un objet du sujet posé sur son socle, dans la vitrine : il se balance un peu, et saute quand la réponse tombe */
export const SceneObjet: React.FC<{e: string; l: number; h: number; J: Jeu; t: number; saut?: number}> = ({e, l, h, J, t, saut = -1}) => {
	const L = Array.from(e.trim().split(/\s+/)), n = L.length, k = Math.min(h * 0.74, (l * 0.86) / n), sol = h * 0.86, sl = Math.min(k * 1.02, 480), u = saut < 0 ? 0 : saut, haut = saut < 0 ? 0 : Math.max(0, Math.sin(borne(u / 0.5) * Math.PI)) * h * 0.13, F = PIECES.socle, ks = sl / (F.large![1] - F.large![0]), hs = (F.pied![1] - (F.dessus as number[])[1]) * ks;
	return (
		<div style={{position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${ton(J.fond, 0.83, 1.05)} 0%, ${ton(J.fond, 0.9, 0.95)} 66%, ${ton(J.fond, 0.78, 1.1)} 76%, ${ton(J.fond, 0.88, 1)} 100%)`}}>
			{L.map((x, i) => { const cx = l / 2 + (i - (n - 1) / 2) * k * 1.04, ec = saut < 0 ? 1 : 1 + 0.12 * Math.sin(borne((u - 0.5) / 0.3) * Math.PI) * -1; return (
				<React.Fragment key={i}>
					<SocleSeul x={cx} y={sol} k={ks} teintes={[J.mur, J.vif]} />
					<div style={{position: 'absolute', left: cx, top: sol - hs, width: 0, height: 0}}>
						<OmbreSol l={k * (0.74 - 0.24 * (haut / h))} h={k * 0.13} force={0.55 - 0.9 * (haut / h)} />
						<Emo e={x} taille={k} style={{position: 'absolute', left: -k / 2, top: -k * 0.955 - haut, transformOrigin: '50% 96%', transform: `perspective(900px) rotateY(${(11 * Math.sin(t * 1.5 + i)).toFixed(2)}deg) rotate(${(1.6 * Math.sin(t * 1.1 + i * 2)).toFixed(2)}deg) scale(${(2 - ec).toFixed(3)}, ${ec.toFixed(3)})`}} />
					</div>
				</React.Fragment>); })}
		</div>
	);
};
/** un socle rond, son dessus au point (x, y - hauteur) */
export const SocleSeul: React.FC<{x: number; y: number; k?: number; teintes: string[]}> = ({x, y, k = 1, teintes}) => { const F = PIECES.socle; return <div style={{position: 'absolute', left: x - F.pied![0] * k, top: y - F.pied![1] * k}}><PieceLibre nom="socle" k={k} teintes={teintes} /></div>; };
/** une pièce qui n'a pas de face à étirer : à sa taille, ou agrandie de `k` */
export const PieceLibre: React.FC<{nom: string; k?: number; teintes: string[]; style?: React.CSSProperties}> = ({nom, k = 1, teintes, style}) => { const F = PIECES[nom]; return <Piece nom={nom} l={(F.face ? F.face[2] : F.l) * k} h={(F.face ? F.face[3] : F.h) * k} teintes={teintes} style={style} />; };

type Vue = string | React.ReactNode;
export type Illustration = {illustration?: Vue; illustrationApres?: Vue; illustrationDuree?: number};
const FILM = /\.(mp4|webm|mov)$/i;
/** la vitrine du jeu : ce qu'on voit de la question, en grand, au fond d'un vrai creux */
export const VitrineJeu: React.FC<Illustration & {l?: number; h: number; J: Jeu; t: number; revele: number; juste?: string; arrive?: number; children?: React.ReactNode}> = ({illustration, illustrationApres, illustrationDuree, l = 990, h, J, t, revele, juste = VERT, arrive = 1, children}) => {
	const u = t - revele, apres = u >= 0, k = illustrationApres ? borne(u / 0.25) : 0, D = dedans('vitrine', l, h, 0.9), zoom = apres ? 1.02 + 0.14 * (1 - pose(u / 0.5)) + 0.03 * borne(u / 4) : 1 + 0.07 * borne(t / Math.max(1, revele));
	const Contenu = ({v}: {v: Vue}) => estObjet(v) ? <SceneObjet e={v} l={D.l} h={D.h} J={J} t={t} saut={u} /> : (
		<div style={{position: 'absolute', inset: 0, background: J.encre, transform: `scale(${zoom.toFixed(4)})`}}>{typeof v === 'string' ? <Media src={v} duree={FILM.test(v) ? illustrationDuree : undefined} assombrir={0} /> : <svg viewBox="0 0 940 440" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{display: 'block'}}>{v}</svg>}</div>);
	return (
		<div style={{position: 'relative', flex: 'none', transform: `scale(${((0.94 + 0.06 * arrive) * (apres ? 1 + 0.03 * Math.max(0, 1 - u * 3.4) : 1)).toFixed(4)})`}}>
			<Piece nom="vitrine" l={l} h={h} e={0.9} teintes={[apres ? melange(J.vif, juste, pose(u / 0.25)) : J.vif, J.fond]} fond={<>{k < 1 && <Contenu v={illustration} />}{k > 0 && <div style={{position: 'absolute', inset: 0, opacity: k}}><Contenu v={illustrationApres} /></div>}</>} />
			{children}
		</div>
	);
};
/** le chronomètre : un vrai, avec son aiguille ; il joue son tic-tac, saute à chaque seconde et sonne à la fin */
export const Chrono: React.FC<{t: number; debut: number; duree: number; J: Jeu; taille?: number; son?: boolean; style?: React.CSSProperties}> = ({t, debut, duree, J, taille = 170, son = true, style}) => {
	const F = PIECES.chrono, k = taille / F.face![2], [cx, cy, cl, ch] = [(F.cadran![0] - F.face![0]) * k, (F.cadran![1] - F.face![1]) * k, F.cadran![2] * k, F.cadran![3] * k], p = borne((t - debut) / duree), reste = Math.max(0, debut + duree - t), n = Math.max(1, Math.min(Math.ceil(duree), Math.ceil(reste - 1e-6))), sec = t < debut ? 1 : (t - debut) % 1, fin = t - debut - duree, vif = n <= 1 ? ROUGE : J.vif, bat = t >= debut && reste > 0 ? 1 + 0.07 * Math.max(0, 1 - sec * 5) : 1;
	const a = -Math.PI / 2 + p * 2 * Math.PI, m = 50, r = 43, arc = p >= 0.999 ? '' : `M50 50L${(m + r * Math.cos(a)).toFixed(2)} ${(m + r * Math.sin(a)).toFixed(2)}A${r} ${r} 0 ${p < 0.5 ? 1 : 0} 1 50 ${m - r}Z`, sonne = fin > 0 && fin < 0.5 ? 9 * Math.sin(fin * 75) * (1 - fin / 0.5) : 0, part = doux((fin - 0.42) / 0.3);
	return (
		<div style={{position: 'relative', width: taille, height: F.face![3] * k, transform: `translateY(${(part * 900).toFixed(1)}px) rotate(${(sonne + part * 40).toFixed(2)}deg) scale(${bat.toFixed(4)})`, visibility: part >= 1 ? 'hidden' : 'visible', ...style}}>
			{son && <TicTac debut={debut} duree={duree} />}
			<PieceLibre nom="chrono" k={k} teintes={[vif, '#ffffff', J.encre]} />
			<svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', left: cx, top: cy, width: cl, height: ch}}>
				{p <= 0 ? <circle cx={50} cy={50} r={r} fill={vif} opacity={0.9} /> : arc && <path d={arc} fill={vif} opacity={0.9} />}
				{Array.from({length: 12}, (_, i) => <path key={i} d={`M50 ${i % 3 ? 5.5 : 4.5}V${i % 3 ? 10 : 13}`} stroke={J.encre} strokeWidth={i % 3 ? 1.8 : 3} transform={`rotate(${i * 30} 50 50)`} />)}
				<path d={`M${(50 - 9 * Math.cos(a)).toFixed(2)} ${(50 - 9 * Math.sin(a)).toFixed(2)}L${(50 + 38 * Math.cos(a)).toFixed(2)} ${(50 + 38 * Math.sin(a)).toFixed(2)}`} stroke={J.encre} strokeWidth={3.4} strokeLinecap="round" />
			</svg>
			<div style={{position: 'absolute', left: cx, top: cy, width: cl, height: ch, display: 'grid', placeItems: 'center'}}><div style={{width: cl * 0.5, height: cl * 0.5, borderRadius: '50%', background: '#fff', boxShadow: '0 3px 6px rgba(10,5,24,.35)', display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: cl * 0.36, lineHeight: 1, color: n <= 1 && t >= debut ? ROUGE : '#1a1230'}}>{reste > 0 ? n : 0}</div></div>
		</div>
	);
};
/** des confettis en papier, qui montent, tournent sur eux-mêmes et retombent (aucun éclair, aucune lueur) */
export const Confettis: React.FC<{t: number; x?: number; y?: number; n?: number; force?: number; couleurs: string[]}> = ({t, x = 540, y = 900, n = 64, force = 1, couleurs}) => {
	const ref = useRef<HTMLCanvasElement>(null), vit = t >= 0 && t < 2.6;
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !vit) return; c.width = 1080; c.height = 1920; const g = c.getContext('2d')!;
		for (let i = 0; i < n; i++) {
			const h = (q: number) => { const s = Math.sin(i * 127.1 + q * 311.7) * 43758.5453; return s - Math.floor(s); }, a = -Math.PI / 2 + (h(1) - 0.5) * 2.5, v = (900 + 1500 * h(2)) * force, f = 1 - Math.exp(-t * 2.3), px = x + Math.cos(a) * v * f * 0.62 + 40 * Math.sin(t * 5 + i), py = y + Math.sin(a) * v * f * 0.62 + 760 * t * t * (0.45 + 0.4 * h(3)), l = 16 + 22 * h(4), k = Math.cos(t * (7 + 9 * h(5)) + i), r = t * (3 + 6 * h(6)) * (i % 2 ? 1 : -1) + i;
			if (py > 1960) continue; g.save(); g.translate(px, py); g.rotate(r); g.scale(1, Math.max(0.08, Math.abs(k))); g.fillStyle = ton(couleurs[i % couleurs.length], Math.min(0.97, lch(couleurs[i % couleurs.length])[0] * (k > 0 ? 1.04 : 0.74)), 1); if (i % 5 === 0) { g.beginPath(); g.arc(0, 0, l * 0.42, 0, 7); g.fill(); } else g.fillRect(-l / 2, -l * 0.3, l, l * 0.6); g.restore();
		}
	});
	return vit ? <canvas ref={ref} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, pointerEvents: 'none', zIndex: 6}} /> : null;
};
/** une plaque vissée au mur (le défi « Tu fais 4/4 ? », le numéro de la question, le thème) */
export const Plaque: React.FC<{J?: Jeu; children: React.ReactNode; e?: number; teinte?: string; style?: React.CSSProperties; contenu?: React.CSSProperties; l?: number}> = ({J, children, e = 0.42, teinte, style, contenu, l}) => {
	const ref = useRef<HTMLDivElement>(null), [d, dit] = useState({l: l || 300, h: 80});
	useLayoutEffect(() => { const v = ref.current; if (v && (Math.abs(v.offsetWidth - d.l) > 0.5 || Math.abs(v.offsetHeight - d.h) > 0.5)) dit({l: v.offsetWidth, h: v.offsetHeight}); });
	return <div style={{position: 'relative', flex: 'none', ...style}}><Piece nom="panneau" l={d.l} h={d.h} teintes={[teinte || J?.encre || '#1a1030']} e={e} style={{position: 'absolute', left: 0, top: 0}} /><div ref={ref} style={{position: 'relative', width: l || 'max-content', boxSizing: 'border-box', padding: '12px 40px 15px', whiteSpace: 'nowrap', ...contenu}}>{children}</div></div>;
};
/** un grand mot en relief, qui claque (« VRAI ! », « FAUX ! ») */
export const Claque: React.FC<{texte: string; t: number; couleur: string; taille?: number; style?: React.CSSProperties}> = ({texte, t, couleur, taille = 210, style}) => (t < 0 ? null : <div style={{display: 'grid', placeItems: 'center', transform: `rotate(${(-7 + 5 * (1 - pose(t / 0.3))).toFixed(2)}deg) scale(${(1 + 1.5 * (1 - rebond(borne(t / 0.36)))).toFixed(4)})`, opacity: borne(t / 0.07), ...style}}><Relief texte={texte} taille={taille} couleur={couleur} ep={Math.round(taille * 0.13)} ombre={34} style={{filter: 'none'}} /></div>);
export {Relief, TitreRelief, Emo, encreSur, ombree};
