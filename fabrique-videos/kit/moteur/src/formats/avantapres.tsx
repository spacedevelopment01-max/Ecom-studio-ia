// Avant / Après : deux images l'une au-dessus de l'autre, avec leur étiquette ; la seconde se dévoile en glissant.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, entre, Etiquette, media} from './base';
import {pousse} from '../mouvement';

type Cote = {src: string; etiquette: string; texte?: string};
const Image: React.FC<{src: string; z: number}> = ({src, z}) => /\.(mp4|webm|mov)$/i.test(src)
	? <OffthreadVideo src={media(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
	: <Img src={media(src)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z})`}} />;
/* 3.33 : le titre et les étiquettes restent entre y = 190 (dessous des onglets des applications) et y = 1340 (dessus des sous-titres) */
export const AvantApres: React.FC<{avant: Cote; apres: Cote; titre?: string; revele?: number}> = ({avant, apres, titre, revele = 1.6}) => {
	const t = useT(), p = entre(t, revele, revele + 0.9), ka = ressort(t, 0.1), kb = ressort(t, revele + 0.5);
	const moitie = (c: Cote, k: number, haut: boolean, z: number) => (
		<div style={{position: 'absolute', left: 0, right: 0, top: haut ? 0 : 960, height: 960, overflow: 'hidden'}}>
			<Image src={c.src} z={z} />
			<div style={{position: 'absolute', inset: 0, background: haut ? 'linear-gradient(180deg,rgba(0,0,0,.45),transparent 40%)' : 'linear-gradient(0deg,rgba(0,0,0,.55),transparent 45%)'}} />
			<div style={{position: 'absolute', left: 40, [haut ? 'top' : 'bottom']: haut ? (titre ? 320 : 190) : 590, transform: `scale(${k})`, transformOrigin: '0 50%'} as React.CSSProperties}>
				<Etiquette texte={c.etiquette} fond={haut ? '#fff' : undefined} couleur={haut ? '#0b1020' : undefined} taille={50} />
				{c.texte && <div style={{marginTop: 16, maxWidth: 900, display: 'inline-block', background: 'rgba(0,0,0,.62)', borderRadius: 22, padding: '12px 24px', fontFamily: INTER, fontWeight: 800, fontSize: 46, color: '#fff'}}>{c.texte}</div>}
			</div>
		</div>
	);
	return (
		<AbsoluteFill style={{background: '#000'}}>
			{moitie(avant, ka, true, 1.05 + pousse(t, 0.01))}
			<div style={{position: 'absolute', left: 0, right: 0, top: 960, height: 960, overflow: 'hidden', filter: 'blur(26px) brightness(.45)'}}><Image src={apres.src} z={1.2} /></div>
			<div style={{position: 'absolute', left: 0, right: 0, top: 960, height: 400, display: 'grid', placeItems: 'center', opacity: 1 - p}}><div style={{fontFamily: INTER, fontWeight: 900, fontSize: 96, color: '#fff', textShadow: '0 8px 30px rgba(0,0,0,.6)'}}>Et {apres.etiquette.toLowerCase().startsWith('auj') ? "aujourd'hui" : 'en ' + apres.etiquette} ?</div></div>
			<AbsoluteFill style={{clipPath: `inset(50% ${100 - p * 100}% 0 0)`}}>{moitie(apres, kb, false, 1.05 + pousse(t, 0.01))}</AbsoluteFill>
			<div style={{position: 'absolute', left: 0, right: 0, top: 952, height: 16, background: '#fff', boxShadow: '0 0 30px rgba(0,0,0,.6)'}} />
			{titre && <AbsoluteFill style={{alignItems: 'center', paddingTop: 190}}><div style={{background: 'rgba(0,0,0,.6)', borderRadius: 26, padding: '16px 34px', fontFamily: INTER, fontWeight: 900, fontSize: 56, color: '#fff', opacity: ka}}>{titre}</div></AbsoluteFill>}
		</AbsoluteFill>
	);
};
