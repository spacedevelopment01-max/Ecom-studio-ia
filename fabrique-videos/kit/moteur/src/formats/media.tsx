// Images réelles : une photo (avec un lent mouvement de caméra) ou une vidéo libre de droits, en plein écran.
// Les fichiers viennent de outils/medias.py (Pixabay) et sont dans le dossier « medias » de la vidéo.
// Une vidéo porte sa durée (`duree`, écrite par outils/medias.py) : un plan plus long qu'elle la reprend au début, au lieu de
// rester figé sur sa dernière image.
import React from 'react';
import {AbsoluteFill, Img, Loop, OffthreadVideo} from 'remotion';
import {media, useT, entre, INTER, Etiquette, ressort} from './base';
import {pousse} from '../mouvement';

type Mouvement = 'avant' | 'arriere' | 'gauche' | 'droite' | 'fixe';
export const ETALONNAGE = 'saturate(1.12) contrast(1.06)';
export const Media: React.FC<{src: string; mouvement?: Mouvement; assombrir?: number; flou?: number; depart?: number; duree?: number}> = ({src, mouvement = 'avant', assombrir = 0.25, flou = 0, depart = 0, duree}) => {
	const t = useT();
	const video = /\.(mp4|webm|mov)$/i.test(src);
	const z = mouvement === 'avant' ? 1.06 + pousse(t, 0.018, 0.16) : mouvement === 'arriere' ? 1.22 - pousse(t, 0.018, 0.16) : 1.12;
	const x = mouvement === 'gauche' ? -pousse(t, 9, 50) : mouvement === 'droite' ? pousse(t, 9, 50) : 0;   // 57 px de marge de chaque côté
	// 3.18 (« améliore au maximum la qualité visuelle ») : un étalonnage léger, comme au cinéma : les photos et vidéos libres de
	// droits sortent souvent ternes ; un peu plus de couleur et de contraste les rend vivantes sans les dénaturer
	const style: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', transform: video ? undefined : `scale(${z}) translateX(${x}px)`, filter: `${flou ? `blur(${flou}px) ` : ''}${ETALONNAGE}`};
	return (
		<AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
			{video ? (() => {
				const film = <OffthreadVideo src={media(src)} muted startFrom={Math.round(depart * 30)} style={style} />;
				const boucle = duree ? Math.floor((duree - depart) * 30) - 1 : 0;
				return boucle >= 30 ? <Loop durationInFrames={boucle}>{film}</Loop> : film;
			})() : <Img src={media(src)} style={style} />}
			{/* 3.18 : le haut et le bas restent sombres (les titres et les sous-titres s'y lisent), le milieu reste plus clair qu'avant
			    (l'image du sujet ne paraît plus boueuse), et une vignette ramène l'œil au centre */}
			<AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,${Math.min(0.85, assombrir + 0.25)}) 0%, rgba(0,0,0,${assombrir * 0.25}) 32%, rgba(0,0,0,${assombrir * 0.25}) 58%, rgba(0,0,0,${Math.min(0.9, assombrir + 0.35)}) 100%)`}} />
			<AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 45%, transparent 55%, rgba(0,0,0,.35) 100%)'}} />
		</AbsoluteFill>
	);
};
/** titre posé sur l'image (une année, un lieu, un chiffre…) */
export const Legende: React.FC<{texte: string; sous?: string; debut?: number; y?: number}> = ({texte, sous, debut = 0.15, y = 300}) => {
	const t = useT(), k = ressort(t, debut);
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y}}>
			<div style={{transform: `translateY(${(1 - k) * 40}px)`, opacity: Math.min(1, k * 1.5), textAlign: 'center', width: 960}}>
				<div style={{fontFamily: INTER, fontWeight: 900, fontSize: 96, color: '#fff', lineHeight: 1.05, textShadow: '0 8px 30px rgba(0,0,0,.6)'}}>{texte}</div>
				{sous && <div style={{marginTop: 18, fontFamily: INTER, fontWeight: 600, fontSize: 46, color: 'rgba(255,255,255,.92)', textShadow: '0 4px 18px rgba(0,0,0,.6)'}}>{sous}</div>}
			</div>
		</AbsoluteFill>
	);
};
/** « POV : … » : le bandeau des vidéos à la première personne */
export const POV: React.FC<{texte: string; debut?: number}> = ({texte, debut = 0.1}) => {
	const t = useT(), k = ressort(t, debut);
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 210}}>
			<div style={{transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5), maxWidth: 940, background: 'rgba(255,255,255,.96)', borderRadius: 30, padding: '26px 38px', boxShadow: '0 18px 50px rgba(0,0,0,.45)', fontFamily: INTER, fontSize: 56, fontWeight: 800, color: '#111', lineHeight: 1.18, textAlign: 'center'}}>
				<span style={{fontWeight: 900}}>POV :</span> {texte}
			</div>
		</AbsoluteFill>
	);
};
/** l'origine d'une expression : la fiche de dictionnaire */
export const Expression: React.FC<{expression: string; sens: string; nature?: string; debut?: number}> = ({expression, sens, nature = 'expression française', debut = 0}) => {
	const t = useT(), k = ressort(t, debut, 120, 13), k2 = ressort(t, debut + 0.6);
	return (
		<AbsoluteFill style={{background: 'radial-gradient(1200px 900px at 50% 30%, #fff8ea, #efdcc0)', alignItems: 'center', justifyContent: 'center'}}>
			<div style={{width: 900, transform: `rotate(${-2 + 2 * k}deg) scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.4), background: '#fffdf7', borderRadius: 26, padding: '64px 60px', boxShadow: '0 30px 80px rgba(80,50,20,.35)', border: '2px solid #e6d3b3'}}>
				<Etiquette texte="L'origine" fond="#d9773b" couleur="#fff" taille={32} />
				<div style={{marginTop: 34, fontFamily: LILITA_SAFE, fontSize: 104, lineHeight: 1.02, color: '#2a1a10'}}>{'«\u00a0' + expression.replace(/ (\S+)$/, '\u00a0$1') + '\u00a0»'}</div>
				<div style={{marginTop: 14, fontFamily: INTER, fontStyle: 'italic', fontSize: 38, color: '#9a7a55'}}>{nature}</div>
				<div style={{marginTop: 34, height: 3, background: '#ecdcc2', width: `${100 * k2}%`}} />
				<div style={{marginTop: 30, fontFamily: INTER, fontSize: 48, lineHeight: 1.3, color: '#3b2a1e', opacity: k2}}>{sens}</div>
			</div>
		</AbsoluteFill>
	);
};
const LILITA_SAFE = 'Lilita, Inter, sans-serif';
