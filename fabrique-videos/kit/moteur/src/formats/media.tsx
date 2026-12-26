// Images réelles : une photo (avec un lent mouvement de caméra) ou une vidéo libre de droits, en plein écran.
// Les fichiers viennent de outils/medias.py (Pixabay) et sont dans le dossier « medias » de la vidéo.
// Une vidéo porte sa durée (`duree`, écrite par outils/medias.py) : un plan plus long qu'elle la reprend au début, au lieu de
// rester figé sur sa dernière image.
import React from 'react';
import {AbsoluteFill, Img, Loop, OffthreadVideo} from 'remotion';
import {media, useT, INTER, Etiquette} from './base';
import {cadreur, pousse} from '../mouvement';
import {FondVivant, Particules, Reflet, TitreVivant, borne, doux, pose, rebond, repos, useDureePlan, voile} from '../vie';
import {ACCENT, POLICE_TITRE} from '../identite';
import {UNIV} from '../univers';

// 3.34 : `marche` = la caméra tenue à la main de quelqu'un qui avance (les « POV »). Sans `mouvement`, une photo a son cadreur (mouvement.ts)
type Mouvement = 'avant' | 'arriere' | 'gauche' | 'droite' | 'fixe' | 'marche';
export const ETALONNAGE = 'saturate(1.12) contrast(1.06)';
/** 3.34 : une photo est peinte UNE fois, avec ses couleurs, un peu plus grande que l'écran (elle reste nette quand on s'en approche) ; ensuite l'ordinateur
 *  ne fait que la déplacer. Avant, elle était recalculée en entier à chaque image, et c'est ce qui prenait le plus de temps au montage. */
const GRAND = 1.2;
export const Media: React.FC<{src: string; mouvement?: Mouvement; assombrir?: number; flou?: number; depart?: number; duree?: number}> = ({src, mouvement, assombrir = 0.25, flou = 0, depart = 0, duree}) => {
	const t = useT(), long = useDureePlan(), main = mouvement === 'marche', c = mouvement !== 'fixe' && !main && long > (mouvement ? 3.4 : 2.7) ? cadreur(t, long) : null;
	const video = /\.(mp4|webm|mov)$/i.test(src);
	const z = c ? c.z : main ? 1.14 + pousse(t, 0.02, 0.1) : !mouvement || mouvement === 'avant' ? 1.06 + pousse(t, 0.03, 0.16) : mouvement === 'arriere' ? 1.22 - pousse(t, 0.018, 0.16) : 1.12;
	const x = mouvement === 'gauche' ? -pousse(t, 9, 50) : mouvement === 'droite' ? pousse(t, 9, 50) : main ? 11 * Math.sin(t * 3.3) + 6 * Math.sin(t * 1.27) : 0, y = main ? -15 * Math.abs(Math.sin(t * 3.3)) + 8 * Math.sin(t * 0.9) : 0;   // 57 px de marge de chaque côté
	// 3.18 (« améliore au maximum la qualité visuelle ») : un étalonnage léger, comme au cinéma : les photos et vidéos libres de
	// droits sortent souvent ternes ; un peu plus de couleur et de contraste les rend vivantes sans les dénaturer
	const filter = `${flou ? `blur(${flou}px) ` : ''}${ETALONNAGE}`, plein: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', filter};
	const ou = c ? `${(c.x * 100 / GRAND).toFixed(3)}%, ${(c.y * 100 / GRAND).toFixed(3)}%` : `${x.toFixed(2)}px, ${y.toFixed(2)}px`, lx = 0.18 + 0.64 * (0.5 + 0.5 * Math.sin(t * 0.55 + src.length)), ly = 0.16 + 0.1 * Math.sin(t * 0.4);
	const vue = main ? `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(1.06)` : mouvement === 'fixe' ? undefined : `scale(${(1.01 + pousse(t, 0.014, 0.07)).toFixed(4)})`;
	return (
		<AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
			{video ? (() => {
				const film = <OffthreadVideo src={media(src)} muted startFrom={Math.round(depart * 30)} style={{...plein, transform: vue}} />;
				const boucle = duree ? Math.floor((duree - depart) * 30) - 1 : 0;
				return boucle >= 30 ? <Loop durationInFrames={boucle}>{film}</Loop> : film;
			})() : <div style={{position: 'absolute', width: `${GRAND * 100}%`, height: `${GRAND * 100}%`, left: `${50 - GRAND * 50}%`, top: `${50 - GRAND * 50}%`, willChange: 'transform', transform: `translate(${ou}) scale(${(z / GRAND).toFixed(5)})${main ? ` rotate(${(0.5 * Math.sin(t * 3.3 + 0.6)).toFixed(3)}deg)` : ''}`}}><Img src={media(src)} style={plein} /></div>}
			{/* 3.18 : le haut et le bas restent sombres (les titres et les sous-titres s'y lisent), le milieu reste plus clair qu'avant
			    (l'image du sujet ne paraît plus boueuse), et une vignette ramène l'œil au centre */}
			<AbsoluteFill style={{willChange: 'transform'}}>
				<AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,${Math.min(0.85, assombrir + 0.25)}) 0%, rgba(0,0,0,${assombrir * 0.25}) 32%, rgba(0,0,0,${assombrir * 0.25}) 58%, rgba(0,0,0,${Math.min(0.9, assombrir + 0.35)}) 100%)`}} />
				<AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 45%, transparent 55%, rgba(0,0,0,.35) 100%)'}} />
			</AbsoluteFill>
			{/* 3.34 : un souffle de lumière qui traverse lentement l'image, à la couleur du sujet, et quelques poussières devant l'objectif */}
			<div style={{position: 'absolute', left: '-46%', top: '-30%', width: '92%', height: '60%', willChange: 'transform', transform: `translate(${(lx / 0.0092).toFixed(2)}%, ${(ly / 0.006).toFixed(2)}%)`, background: `radial-gradient(50% 50% at 50% 50%, ${voile(UNIV.lumiere, 0.2)}, ${voile(UNIV.lumiere, 0)})`}} />
			<Particules type="poussiere" t={t + src.length} nombre={12} force={0.7} />
		</AbsoluteFill>
	);
};
/** titre posé sur l'image (une année, un lieu, un chiffre…) ; 3.34 : les mots montent un par un, un trait à la couleur de la chaîne se tire dessous */
export const Legende: React.FC<{texte: string; sous?: string; debut?: number; y?: number; forts?: string[]}> = ({texte, sous, debut = 0.15, y = 300, forts}) => {
	const t = useT(), u = t - Math.min(debut, debut <= 0.15 ? -0.1 : debut);
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y}}>
			<div style={{textAlign: 'center', width: 960, transform: `scale(${(1 + 0.03 * pose(borne(u / 6))).toFixed(4)})`}}>
				<div style={{fontFamily: INTER, fontWeight: 900, fontSize: 96, color: '#fff', lineHeight: 1.05, textWrap: 'balance', textShadow: '0 8px 30px rgba(0,0,0,.6)'} as React.CSSProperties}><TitreVivant texte={texte} t={u} forts={forts} /></div>
				<div style={{margin: '26px auto 0', height: 10, borderRadius: 5, width: 300 * pose((u - 0.25) / 0.6), background: ACCENT, boxShadow: `0 0 30px ${ACCENT}88`}} />
				{sous && <div style={{marginTop: 20, fontFamily: INTER, fontWeight: 600, fontSize: 46, color: 'rgba(255,255,255,.92)', textShadow: '0 4px 18px rgba(0,0,0,.6)'}}><TitreVivant texte={sous} t={u - 0.35} pas={0.03} couleur="rgba(255,255,255,.94)" /></div>}
			</div>
		</AbsoluteFill>
	);
};
/** « POV : … » : le bandeau des vidéos à la première personne ; 3.34 : lisible dès la première image, et il respire comme si on le portait */
export const POV: React.FC<{texte: string; debut?: number}> = ({texte, debut = 0.1}) => {
	const t = useT(), u = t - (debut <= 0.15 ? -0.12 : debut), k = rebond(borne(u / 0.4));
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 210}}>
			<div style={{transform: `${repos(t, 1, 0.9)} scale(${(0.8 + 0.2 * k).toFixed(4)})`, opacity: borne(u / 0.12), maxWidth: 940, position: 'relative', overflow: 'hidden', background: 'rgba(255,255,255,.96)', borderRadius: 30, padding: '26px 38px', boxShadow: '0 18px 50px rgba(0,0,0,.45)', fontFamily: INTER, fontSize: 56, fontWeight: 800, color: '#111', lineHeight: 1.18, textAlign: 'center'}}>
				<Reflet t={u - 0.4} force={0.9} />
				<span style={{fontWeight: 900}}>POV :</span> <TitreVivant texte={texte} t={u - 0.02} pas={0.045} couleur="#111" />
			</div>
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
/** l'origine d'une expression : la fiche de dictionnaire ; 3.34 : elle se pose sur la table, un surligneur passe sur l'expression, le sens s'écrit mot à mot */
export const Expression: React.FC<{expression: string; sens: string; nature?: string; debut?: number}> = ({expression, sens, nature = 'expression française', debut = 0}) => {
	const t = useT(), u = t - (debut <= 0 ? -0.1 : debut), k = pose(borne(u / 0.7)), pages = Array.from({length: 7}, (_, i) => i), dit = '«\u00a0' + expression.replace(/ (\S+)$/, '\u00a0$1') + '\u00a0»';
	const surligne = <span style={{backgroundImage: 'linear-gradient(transparent 58%, #ffd98a 58%, #ffd98a 92%, transparent 92%)', backgroundRepeat: 'no-repeat', backgroundSize: `${(100 * doux((u - 0.45) / 0.7)).toFixed(1)}% 100%`, WebkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone'} as React.CSSProperties}>{dit}</span>;
	// la loupe : elle arrive quand le sens est écrit (2,6 s), fait un aller, puis un retour, et repart
	const v = u - 2.6, aller = doux(borne(v / 2.4)) - doux(borne((v - 2.3) / 2.4)), loupe = v < 0 ? 0 : rebond(borne(v / 0.45)) * (1 - doux((v - 4.9) / 0.4)), lx = 13 + 48 * aller, ly = 50 + 21 * Math.sin(v * 1.7 - 1.2);
	return (
		<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: '#efdcc0'}}>
			<FondVivant tons={['#efdcc0', '#fff8ea', '#d9773b']} grains="papiers" />
			{/* les pages du dictionnaire, floues, derrière la fiche */}
			{pages.map((i) => <div key={i} style={{position: 'absolute', left: 90 + (i % 2) * 520 - 40, top: 60 + i * 290 - ((t * 26) % 290), width: 420, opacity: 0.17}}>{[1, 0.94, 0.98, 0.7, 1, 0.55].map((l, j) => <div key={j} style={{height: j === 0 ? 26 : 13, width: `${100 * l}%`, marginBottom: 22, borderRadius: 7, background: '#8a6238'}} />)}</div>)}
			<div style={{width: 900, transform: `perspective(1800px) ${repos(t, 3, 0.9)} translateY(${((1 - k) * 260).toFixed(2)}px) rotateX(${((1 - k) * 34).toFixed(3)}deg) rotate(${(-3.4 * (1 - k) - 1.2).toFixed(3)}deg) scale(${(0.9 + 0.1 * k + 0.02 * borne(u / 6)).toFixed(4)})`, position: 'relative', background: '#fffdf7', borderRadius: 26, padding: '64px 60px', boxShadow: `0 ${(18 + 34 * (1 - k)).toFixed(0)}px 90px rgba(80,50,20,.4)`, border: '2px solid #e6d3b3', overflow: 'hidden'}}>
				<Reflet t={u - 0.55} duree={1} force={0.9} />
				<Etiquette texte="L'origine" fond="#d9773b" couleur="#fff" taille={32} />
				<div style={{marginTop: 34, position: 'relative', fontFamily: LILITA_SAFE, fontSize: 104, lineHeight: 1.06, color: '#2a1a10'}}>{surligne}
					{/* une loupe relit l'expression pendant que la voix raconte : la fiche ne reste jamais figée */}
					{loupe > 0.01 && <div data-decor data-loupe style={{position: 'absolute', inset: '-40px -60px', padding: '40px 60px', background: '#fffdf7', clipPath: `circle(${(104 * loupe).toFixed(1)}px at ${lx.toFixed(2)}% ${ly.toFixed(2)}%)`, transform: 'scale(1.24)', transformOrigin: `${lx.toFixed(2)}% ${ly.toFixed(2)}%`}}>{surligne}</div>}
					{loupe > 0.01 && <div data-decor data-loupe style={{position: 'absolute', inset: '-40px -60px'}}><svg viewBox="-160 -160 400 400" style={{position: 'absolute', left: `${lx.toFixed(2)}%`, top: `${ly.toFixed(2)}%`, width: 400, height: 400, marginLeft: -160, marginTop: -160, overflow: 'visible', transform: `scale(${loupe.toFixed(3)})`, transformOrigin: '160px 160px', filter: 'drop-shadow(0 16px 18px rgba(80,45,10,.32))'}}>
						<path d="M98 98L186 186" stroke="#7a4a22" strokeWidth={34} strokeLinecap="round" /><path d="M104 96L184 176" stroke="#a56b3a" strokeWidth={9} strokeLinecap="round" />
						<circle r={130} fill="none" stroke="#d9773b" strokeWidth={15} /><circle r={121} fill="none" stroke="#fff" strokeWidth={4} opacity={0.75} /><path d="M-86 -62A106 106 0 0 1 -30 -102" fill="none" stroke="#fff" strokeWidth={13} strokeLinecap="round" opacity={0.7} />
					</svg></div>}
				</div>
				<div style={{marginTop: 14, fontFamily: INTER, fontStyle: 'italic', fontSize: 38, color: '#9a7a55'}}>{nature}</div>
				<div style={{marginTop: 34, height: 4, borderRadius: 2, background: '#e0c9a3', width: `${100 * pose((u - 0.3) / 0.7)}%`}} />
				<div style={{marginTop: 30, fontFamily: INTER, fontSize: 48, lineHeight: 1.3, color: '#3b2a1e'}}><TitreVivant texte={sens} t={u - 0.55} pas={0.05} couleur="#3b2a1e" /></div>
			</div>
		</AbsoluteFill>
	);
};
const LILITA_SAFE = POLICE_TITRE;
