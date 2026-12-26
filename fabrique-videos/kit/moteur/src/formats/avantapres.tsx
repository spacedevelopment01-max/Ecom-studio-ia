// Avant / Après : deux images l'une au-dessus de l'autre, avec leur étiquette ; la seconde se dévoile en glissant.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, Etiquette, media} from './base';
import {HAUT_PHOTO, cadreur} from '../mouvement';
import {Eclat, Particules, Rayons, Reflet, TitreVivant, borne, doux, pose, rebond, secousse, useDureePlan} from '../vie';
import {ACCENT} from '../identite';

type Cote = {src: string; etiquette: string; texte?: string};
const Image: React.FC<{src: string; z: number; x?: number; y?: number}> = ({src, z, x = 0, y = 0}) => /\.(mp4|webm|mov)$/i.test(src)
	? <OffthreadVideo src={media(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
	: <Img src={media(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO, transform: `translate(${(x * 100).toFixed(3)}%, ${(y * 100).toFixed(3)}%) scale(${z.toFixed(5)})`}} />;
/* 3.33 : le titre et les étiquettes restent entre y = 190 (dessous des onglets des applications) et y = 1340 (dessus des sous-titres) */
// 3.34 : l'image d'avant occupe d'abord presque tout l'écran ; à `revele`, un rideau de lumière traverse, la ligne remonte et
// « aujourd'hui » s'ouvre en grand. Les deux images gardent leur taille : seule la fenêtre bouge, rien ne se recadre
const HAUT0 = 1090, HAUT1 = 940;
export const AvantApres: React.FC<{avant: Cote; apres: Cote; titre?: string; revele?: number}> = ({avant, apres, titre, revele = 1.6}) => {
	const t = useT(), u = t - revele, p = doux(u / 0.75), ka = rebond(borne((t + 0.12) / 0.4)), kb = rebond(borne((u - 0.45) / 0.42)), ligne = HAUT0 + (HAUT1 - HAUT0) * pose(u / 0.8) + 5 * Math.sin(t * 1.1);
	const question = `Et ${apres.etiquette.toLowerCase().startsWith('auj') ? "aujourd'hui" : 'en ' + apres.etiquette} ?`;
	const long = useDureePlan(), ch = cadreur(t, long, 2.6), cb = cadreur(Math.max(0, u - 0.9), long - revele - 0.9, 2.6);
	const moitie = (c: Cote, k: number, haut: boolean, z: number) => (
		<div style={{position: 'absolute', left: 0, right: 0, top: haut ? 0 : ligne, height: haut ? ligne : 1920 - ligne, overflow: 'hidden'}}>
			<div style={{position: 'absolute', left: 0, right: 0, height: haut ? HAUT0 + 12 : 1920 - HAUT1 + 12, [haut ? 'top' : 'bottom']: 0} as React.CSSProperties}><Image src={c.src} z={z} x={(haut ? ch : cb).x * 0.6} y={(haut ? ch : cb).y * 0.5} /></div>
			<div style={{position: 'absolute', inset: 0, background: haut ? 'linear-gradient(180deg,rgba(0,0,0,.5),transparent 40%)' : 'linear-gradient(0deg,rgba(0,0,0,.55),transparent 45%)'}} />
			{haut && <Particules type="poussiere" t={t} nombre={16} force={1.2} couleur="#ffe9c4" />}
			{!haut && <Reflet t={u - 0.55} duree={1} force={0.45} />}
			<div style={{position: 'absolute', left: 40, [haut ? 'top' : 'bottom']: haut ? (titre ? 320 : 190) : 590, transform: `translateX(${((1 - k) * -220).toFixed(2)}px) scale(${(0.8 + 0.2 * k).toFixed(4)})`, opacity: borne(k * 2), transformOrigin: '0 50%'} as React.CSSProperties}>
				<Etiquette texte={c.etiquette} fond={haut ? '#fff' : undefined} couleur={haut ? '#0b1020' : undefined} taille={56} />
				{c.texte && <div style={{marginTop: 16, maxWidth: 900, display: 'inline-block', background: 'rgba(0,0,0,.62)', borderRadius: 22, padding: '12px 24px', fontFamily: INTER, fontWeight: 800, fontSize: 46, color: '#fff'}}><TitreVivant texte={c.texte} t={haut ? t - 0.05 : u - 0.6} pas={0.045} /></div>}
			</div>
		</div>
	);
	return (
		<AbsoluteFill style={{background: '#000', transform: secousse(u - 0.02, 0.7) || undefined}}>
			{moitie(avant, ka, true, ch.z)}
			{p < 1 && <>
				<div style={{position: 'absolute', left: 0, right: 0, top: ligne, height: 1920 - ligne, overflow: 'hidden'}}>
					<div style={{position: 'absolute', inset: -60, filter: 'blur(26px) brightness(.42)', transform: `scale(${(1.1 + 0.05 * Math.sin(t * 1.4)).toFixed(4)})`}}><Image src={apres.src} z={1.2} /></div>
					<div style={{position: 'absolute', left: 0, top: -ligne, width: 1080, height: 1920}}><Rayons t={t} y={ligne + 170} r={800} force={0.75} /></div>
				</div>
				<div style={{position: 'absolute', left: 0, right: 0, top: ligne, height: 1385 - ligne, display: 'grid', placeItems: 'center'}}><div style={{fontFamily: INTER, fontWeight: 900, fontSize: 100, color: '#fff', textShadow: '0 8px 30px rgba(0,0,0,.6)', transform: `scale(${(1 + 0.05 * Math.abs(Math.sin(t * 3.4))).toFixed(4)})`}}><TitreVivant texte={question} t={t + 0.05} /></div></div>
			</>}
			{p > 0 && <AbsoluteFill style={{clipPath: p < 1 ? `inset(0 ${(100 - p * 100).toFixed(3)}% 0 0)` : undefined}}>{moitie(apres, kb, false, cb.z + 0.2 * (1 - pose(u / 1.1)))}</AbsoluteFill>}
			{p > 0 && p < 1 && <div style={{position: 'absolute', left: `${(p * 100).toFixed(3)}%`, top: ligne, bottom: 0, width: 14, marginLeft: -7, background: '#fff', boxShadow: `0 0 60px 22px ${ACCENT}, 0 0 160px 60px ${ACCENT}66`}} />}
			<div style={{position: 'absolute', left: 0, right: 0, top: ligne - 8, height: 16, background: '#fff', boxShadow: `0 0 30px rgba(0,0,0,.6)${u > 0 ? `, 0 0 ${(70 * (1 - pose(borne(u / 1.5)))).toFixed(0)}px ${ACCENT}` : ''}`}} />
			<Eclat t={u - 0.55} y={ligne + 230} taille={0.8} />
			{titre && <AbsoluteFill style={{alignItems: 'center', paddingTop: 190}}><div style={{background: 'rgba(0,0,0,.6)', borderRadius: 26, padding: '16px 34px', fontFamily: INTER, fontWeight: 900, fontSize: 60, color: '#fff'}}><TitreVivant texte={titre} t={t + 0.2} /></div></AbsoluteFill>}
		</AbsoluteFill>
	);
};
